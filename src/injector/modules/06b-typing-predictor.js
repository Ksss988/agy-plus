// Dual-layer non-polluting inline typing predictor for the Lexical composer.
// Layer 1 (<5ms): local engineering phrases + active conversation identifiers/filenames.
// Layer 2 (>=650ms pause, opt-in): local LS /api/host/model-response continuation with
// secret redaction, 15-minute 429 cooldown, and strict per-conversation isolation.
// Ghost text is rendered in an external pointer-events:none overlay outside Lexical DOM.

const PREDICTOR_GHOST_ATTR = 'typing-predictor-ghost';
const PREDICTOR_AI_DEBOUNCE_MS = 650;
const PREDICTOR_429_COOLDOWN_MS = 15 * 60 * 1000;
const PREDICTOR_VOCAB_TTL_MS = 4000;

if (typeof window.__AGYPLUS_TYPING_PREDICTOR_CLEANUP__ === 'function') {
  try {
    window.__AGYPLUS_TYPING_PREDICTOR_CLEANUP__();
  } catch {}
  delete window.__AGYPLUS_TYPING_PREDICTOR_CLEANUP__;
}

document
  .querySelectorAll(`[data-agyplus-ext="${PREDICTOR_GHOST_ATTR}"]`)
  .forEach((el) => el.remove());

const PREDICTOR_LOCAL_PHRASES = [
  // Chinese software engineering directives
  '请帮我排查这个报错的根因并给出最小改动修复方案',
  '请帮我重构这段代码，提升可读性和可维护性，保持原有行为不变',
  '请帮我编写单元测试覆盖核心路径和边界条件',
  '请帮我检查当前改动是否存在潜在竞态、内存泄漏或兼容性问题',
  '请先阅读相关源码并分析架构设计，再给出分步实现方案',
  '请帮我优化这段逻辑的性能并说明改动前后的复杂度差异',
  '请帮我补充类型定义、错误处理和边界校验',
  '请帮我检查样式在深色和浅色主题下的对比度与布局适配',
  '请总结本次修改涉及的文件、关键改动与验证结果',
  '请帮我定位为什么这个测试失败，并修复后重新运行验证',
  '请不要修改现有公共接口签名，保持向后兼容',
  '请运行完整语法检查和单元测试确认全部通过',
  '请帮我排查网络请求超时或鉴权失败的原因',
  '请帮我清理未使用的变量、重复逻辑和调试日志',
  '请按照项目规范完成实现并执行回归测试',
  '请先不要改代码，帮我解释一下这个模块的数据流和执行时序',
  '请对比这两种实现方案的优缺点并给出推荐结论',
  // English software engineering directives
  'Please investigate the root cause of this error and propose a minimal fix',
  'Please refactor this module for readability while keeping behavior unchanged',
  'Please write unit tests covering the happy path and edge cases',
  'Please review these changes for regressions, race conditions, and edge cases',
  'Please inspect the existing implementation first and outline a step-by-step plan',
  'Please optimize the performance of this hot path without changing public APIs',
  'Please check dark and light theme styling and responsive layout behavior',
  'Please add proper error handling, input validation, and graceful fallbacks',
  'Please run syntax checks and tests to verify everything passes cleanly',
  'Please summarize the modified files, key changes, and verification steps',
  'Please explain how this module works before making any edits',
  'Please keep backward compatibility and avoid touching unrelated files'
];

const PREDICTOR_AI_SYSTEM_PROMPT = [
  'You are an inline autocomplete engine for a software engineering IDE chat box.',
  'Continue the user draft inside <USER_DRAFT> naturally by outputting ONLY the short remaining continuation suffix (at most 1 concise sentence or clause, <= 80 characters).',
  'Rules:',
  '1. Output ONLY the text to append right after the user draft. NEVER repeat the draft text itself.',
  '2. Match the exact language (Chinese or English) and technical tone of the draft.',
  '3. Plain text only — NO quotes, NO markdown formatting, NO explanations, NO leading/trailing newlines.',
  '4. If the draft already looks complete or ambiguous, output an empty string.'
].join('\n');

const predictorState = {
  activeEditor: null,
  activeCard: null,
  activeSuffix: '',
  activeDraftSnapshot: '',
  activeLayer: 0,
  activeConvoId: '',
  isComposing: false,
  aiTimer: null,
  aiAbort: null,
  aiSeq: 0,
  aiCooldownUntil: 0,
  vocabCache: { convoId: '', at: 0, tokens: [] },
  ghostEl: null
};

function isTypingPredictorEnabled() {
  if (!ctx.state) return false;
  if (ctx.state.nativePreviewMode) return false;
  return (ctx.state.typingPredictorEnabled ?? false) === true;
}

function isTypingPredictorAiEnabled() {
  if (!isTypingPredictorEnabled()) return false;
  return (ctx.state.typingPredictorAiEnabled ?? false) === true;
}

function getPredictorConvoId() {
  try {
    const m = String(location.pathname || '').match(/\/(?:c|conversation|chat)\/([a-zA-Z0-9_-]{8,})/i);
    if (m) return m[1];
  } catch {}
  try {
    const svc = typeof ctx.getHostServices === 'function' ? ctx.getHostServices() : null;
    const st = svc?.store?.getState?.() || ctx._cachedStore?.getState?.() || null;
    const cid =
      (typeof ctx.getActiveCascadeId === 'function' ? ctx.getActiveCascadeId(st) : '') ||
      st?.conversation?.convoState?.cascadeId ||
      '';
    if (cid) return String(cid);
  } catch {}
  return '__home__';
}

function hasBlockingHostPopup() {
  if (typeof document === 'undefined' || typeof document.querySelector !== 'function') return false;
  return Boolean(
    document.querySelector(
      '[role="listbox"], [data-testid*="typeahead"], [data-testid*="autocomplete"], [data-testid*="slash-menu"]'
    )
  );
}

function resolvePredictorEditor(targetNode) {
  const node = targetNode || (typeof document !== 'undefined' ? document.activeElement : null);
  if (!node) return null;
  const el = node.nodeType === 1 ? node : node.parentElement;
  if (!el || typeof el.closest !== 'function') return null;
  if (typeof ctx.isInsideExt === 'function' && ctx.isInsideExt(el)) return null;
  if (el.closest('.monaco-editor, .xterm, .terminal')) return null;
  const ed = el.closest('[data-lexical-editor="true"]');
  if (!ed) return null;
  const card = ed.closest('.surface-composer-card');
  if (!card) return null;
  if (typeof ctx.isCollapsedFloatingComposerCard === 'function' && ctx.isCollapsedFloatingComposerCard(card)) {
    return null;
  }
  if (card.closest('[data-testid="aux-pane-floating-composer"][data-mode="collapsed"]')) {
    return null;
  }
  if (card.closest('[data-testid="aux-pane-floating-composer-presence"][data-visible="false"]')) {
    return null;
  }
  return { ed, card };
}

function readPredictorEditorText(ed) {
  if (!ed) return '';
  return String(ed.innerText || ed.textContent || '')
    .replace(/\u200B/g, '')
    .replace(/\r\n/g, '\n');
}

function redactSensitiveDraftForPredictor(text) {
  return String(text || '')
    .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, '[REDACTED_PRIVATE_KEY]')
    .replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, '[REDACTED_KEY]')
    .replace(/\bsk-(?:ant-)?[A-Za-z0-9_-]{16,}\b/g, '[REDACTED_KEY]')
    .replace(/\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g, '[REDACTED_TOKEN]')
    .replace(/\bAKIA[0-9A-Z]{16}\b/g, '[REDACTED_AWS_KEY]')
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]{16,}\b/gi, 'Bearer [REDACTED_TOKEN]')
    .replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, '[REDACTED_JWT]')
    .replace(
      /\b(password|passwd|secret|api[_-]?key|access[_-]?token|refresh[_-]?token|client[_-]?secret)\s*([:=])\s*['"]?[^\s'"]{6,}['"]?/gi,
      '$1$2[REDACTED]'
    );
}

function getSessionVocabularyTokens(convoId) {
  const now = Date.now();
  if (
    predictorState.vocabCache.convoId === convoId &&
    now - predictorState.vocabCache.at < PREDICTOR_VOCAB_TTL_MS
  ) {
    return predictorState.vocabCache.tokens;
  }

  const freq = new Map();
  const bump = (tok, weight = 1) => {
    const t = String(tok || '').trim();
    if (t.length < 4 || t.length > 72) return;
    if (/^\d+$/.test(t)) return;
    freq.set(t, (freq.get(t) || 0) + weight);
  };

  try {
    const view = document.querySelector('[data-testid="conversation-view"]');
    if (view) {
      const codeEls = [...view.querySelectorAll('code, [data-testid="user-input-step"]')].slice(-24);
      let budget = 10000;
      for (let i = codeEls.length - 1; i >= 0 && budget > 0; i -= 1) {
        const chunk = String(codeEls[i].textContent || '').slice(0, Math.min(1200, budget));
        budget -= chunk.length;
        // File paths & filenames
        const files = chunk.match(
          /[A-Za-z0-9_./-]+\.(?:js|ts|tsx|jsx|mjs|cjs|py|go|rs|java|css|scss|html|json|md|yml|yaml|toml|sql|sh)\b/g
        );
        if (files) {
          for (const f of files) {
            const cleaned = f.replace(/^[./]+/, '');
            bump(cleaned, 3);
            const base = cleaned.split('/').pop();
            if (base && base !== cleaned) bump(base, 4);
          }
        }
        // Identifiers (camelCase, snake_case, kebab-case, PascalCase)
        const idents = chunk.match(/\b[A-Za-z_$][A-Za-z0-9_$-]{3,48}\b/g);
        if (idents) {
          for (const id of idents) {
            if (/[A-Z_-]/.test(id) || id.length >= 6) {
              bump(id, 1);
            }
          }
        }
      }
    }
  } catch {}

  const tokens = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1] || a[0].length - b[0].length)
    .slice(0, 120)
    .map((entry) => entry[0]);

  predictorState.vocabCache = { convoId, at: now, tokens };
  return tokens;
}

function computeLayer1Prediction(fullText, convoId) {
  const raw = String(fullText || '');
  if (!raw || raw.endsWith('\n')) return '';
  const lastLine = raw.split('\n').pop() || '';
  if (!lastLine || lastLine.length < 2) return '';

  // Priority 1: trailing identifier / filename prefix match against active conversation vocabulary
  const tokenMatch = lastLine.match(/([A-Za-z0-9_./-]{2,64})$/);
  if (tokenMatch) {
    const needle = tokenMatch[1];
    const needleLower = needle.toLowerCase();
    const vocab = getSessionVocabularyTokens(convoId);
    for (const candidate of vocab) {
      if (candidate.length <= needle.length + 1) continue;
      if (candidate.startsWith(needle)) {
        return candidate.slice(needle.length);
      }
      if (candidate.toLowerCase().startsWith(needleLower)) {
        return candidate.slice(needle.length);
      }
    }
  }

  // Priority 2: current clause prefix match against bilingual engineering phrases
  const clause = lastLine.split(/[。！？.!?;；]/).pop().trimStart();
  if (!clause) return '';
  const hasCjk = /[\u4e00-\u9fff]/.test(clause);
  const minLen = hasCjk ? 2 : 4;
  if (clause.length < minLen || clause.length > 48) return '';
  const clauseLower = clause.toLowerCase();

  for (const phrase of PREDICTOR_LOCAL_PHRASES) {
    if (phrase.length <= clause.length + 1) continue;
    if (hasCjk) {
      if (phrase.startsWith(clause)) {
        return phrase.slice(clause.length);
      }
    } else if (phrase.toLowerCase().startsWith(clauseLower)) {
      return phrase.slice(clause.length);
    }
  }

  return '';
}

function cleanAiPredictorSuffix(rawReply, draftText) {
  let out = String(rawReply || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/\r\n/g, '\n')
    .split('\n')[0]
    .replace(/^["'`]+|["'`]+$/g, '');
  if (!out.trim()) return '';
  const tail = String(draftText || '').slice(-40);
  if (tail && out.startsWith(tail)) {
    out = out.slice(tail.length);
  }
  if (out.length > 96) {
    out = out.slice(0, 96).trimEnd();
  }
  return out.trim().length >= 2 ? out : '';
}

function cancelAiPredictorRequest() {
  if (predictorState.aiTimer) {
    clearTimeout(predictorState.aiTimer);
    predictorState.aiTimer = null;
  }
  if (predictorState.aiAbort) {
    try {
      predictorState.aiAbort.abort();
    } catch {}
    predictorState.aiAbort = null;
  }
}

function ensureGhostOverlayEl() {
  if (predictorState.ghostEl && predictorState.ghostEl.isConnected) {
    return predictorState.ghostEl;
  }
  const el = document.createElement('div');
  el.setAttribute('data-agyplus-ext', PREDICTOR_GHOST_ATTR);
  el.setAttribute('data-agyplus-ignore', '1');
  el.setAttribute('aria-hidden', 'true');
  el.setAttribute('translate', 'no');
  el.style.cssText =
    'position:fixed;display:none;align-items:baseline;gap:6px;pointer-events:none;user-select:none;z-index:5040;white-space:pre;overflow:hidden;color:var(--muted-foreground, #94a3b8);opacity:0.58;box-sizing:border-box;';

  const textSpan = document.createElement('span');
  textSpan.setAttribute('data-agyplus-role', 'typing-predictor-text');
  textSpan.style.cssText = 'overflow:hidden;text-overflow:ellipsis;white-space:pre;min-width:0;';

  const kbdSpan = document.createElement('span');
  kbdSpan.setAttribute('data-agyplus-role', 'typing-predictor-kbd');
  kbdSpan.style.cssText =
    'flex-shrink:0;font-size:10px;line-height:14px;padding:0 4px;border-radius:4px;border:1px solid var(--border, rgba(148,163,184,0.34));background:color-mix(in srgb, var(--secondary, rgba(148,163,184,0.16)) 75%, transparent);color:var(--muted-foreground, #94a3b8);font-family:ui-monospace,SFMono-Regular,Menlo,monospace;opacity:0.85;';
  kbdSpan.textContent = 'Tab';

  el.appendChild(textSpan);
  el.appendChild(kbdSpan);
  (document.body || document.documentElement).appendChild(el);
  predictorState.ghostEl = el;
  return el;
}

function hideGhostOverlay() {
  predictorState.activeSuffix = '';
  predictorState.activeDraftSnapshot = '';
  predictorState.activeLayer = 0;
  if (predictorState.ghostEl) {
    predictorState.ghostEl.style.display = 'none';
  }
}

function dismissPrediction(abortAi = true) {
  if (abortAi) cancelAiPredictorRequest();
  hideGhostOverlay();
}

function isCaretAtEndOfLine(ed, sel) {
  if (!ed || !sel || sel.rangeCount === 0 || !sel.isCollapsed) return false;
  const anchorNode = sel.anchorNode;
  if (!anchorNode || !ed.contains(anchorNode)) return false;

  if (anchorNode.nodeType === 3) {
    const afterInNode = String(anchorNode.nodeValue || '').slice(sel.anchorOffset);
    if (afterInNode.replace(/\u200B/g, '').length > 0) return false;
    let cur = anchorNode;
    while (cur && cur !== ed) {
      let sib = cur.nextSibling;
      while (sib) {
        if (sib.nodeType === 1 && sib.tagName === 'BR') break;
        const txt = String(sib.textContent || '').replace(/\u200B/g, '');
        if (txt.length > 0) return false;
        sib = sib.nextSibling;
      }
      const parent = cur.parentNode;
      if (parent && parent !== ed && parent.nodeType === 1) {
        const tag = parent.tagName;
        if (tag === 'P' || tag === 'DIV' || tag === 'LI') break;
      }
      cur = parent;
    }
    return true;
  }

  if (anchorNode.nodeType === 1) {
    const children = anchorNode.childNodes;
    for (let i = sel.anchorOffset; i < children.length; i += 1) {
      const child = children[i];
      if (child.nodeType === 1 && child.tagName === 'BR') break;
      const txt = String(child.textContent || '').replace(/\u200B/g, '');
      if (txt.length > 0) return false;
    }
    return true;
  }
  return false;
}

function measureCaretAtEndOfLine(ed) {
  if (!ed || !ed.isConnected || typeof window.getSelection !== 'function') return null;
  const sel = window.getSelection();
  if (!sel || !isCaretAtEndOfLine(ed, sel)) return null;

  let caretRect = null;
  try {
    const range = sel.getRangeAt(0).cloneRange();
    const rects = typeof range.getClientRects === 'function' ? range.getClientRects() : [];
    if (rects && rects.length > 0) {
      const last = rects[rects.length - 1];
      if (last && (last.height > 0 || last.left > 0 || last.top > 0)) {
        caretRect = { left: last.right, top: last.top, height: last.height };
      }
    }
    if (!caretRect) {
      const br = range.getBoundingClientRect();
      if (br && (br.height > 0 || br.left > 0 || br.top > 0)) {
        caretRect = { left: br.right, top: br.top, height: br.height };
      }
    }
    // Chromium quirk: collapsed range at end of text node can report 0x0 rect; measure the preceding char without touching DOM
    if (!caretRect && sel.anchorNode && sel.anchorNode.nodeType === 3 && sel.anchorOffset > 0) {
      const prevRange = document.createRange();
      prevRange.setStart(sel.anchorNode, sel.anchorOffset - 1);
      prevRange.setEnd(sel.anchorNode, sel.anchorOffset);
      const pr = prevRange.getBoundingClientRect();
      if (pr && pr.height > 0) {
        caretRect = { left: pr.right, top: pr.top, height: pr.height };
      }
    }
  } catch {
    return null;
  }

  if (!caretRect || caretRect.height <= 0) return null;
  const edRect = ed.getBoundingClientRect();
  if (!edRect || edRect.width <= 0 || edRect.height <= 0) return null;
  if (caretRect.top < edRect.top - 4 || caretRect.top > edRect.bottom + 4) return null;
  const availableWidth = edRect.right - caretRect.left - 12;
  if (availableWidth < 36) return null;

  return {
    left: caretRect.left,
    top: caretRect.top,
    height: caretRect.height,
    maxWidth: availableWidth
  };
}

function renderGhostPrediction(ed, card, suffix, draftSnapshot, layer) {
  if (!ed || !suffix || !isTypingPredictorEnabled() || predictorState.isComposing || hasBlockingHostPopup()) {
    hideGhostOverlay();
    return false;
  }
  const pos = measureCaretAtEndOfLine(ed);
  if (!pos) {
    hideGhostOverlay();
    return false;
  }

  const overlay = ensureGhostOverlayEl();
  const cs = window.getComputedStyle ? window.getComputedStyle(ed) : null;
  if (cs) {
    overlay.style.fontFamily = cs.fontFamily;
    overlay.style.fontSize = cs.fontSize;
    overlay.style.fontWeight = cs.fontWeight;
    overlay.style.letterSpacing = cs.letterSpacing;
  }
  overlay.style.left = `${Math.round(pos.left)}px`;
  overlay.style.top = `${Math.round(pos.top)}px`;
  overlay.style.height = `${Math.round(pos.height)}px`;
  overlay.style.lineHeight = `${Math.round(pos.height)}px`;
  overlay.style.maxWidth = `${Math.floor(pos.maxWidth)}px`;

  const textSpan = overlay.querySelector('[data-agyplus-role="typing-predictor-text"]');
  if (textSpan) textSpan.textContent = suffix;
  overlay.style.display = 'inline-flex';

  predictorState.activeEditor = ed;
  predictorState.activeCard = card;
  predictorState.activeSuffix = suffix;
  predictorState.activeDraftSnapshot = draftSnapshot;
  predictorState.activeLayer = layer;
  predictorState.activeConvoId = getPredictorConvoId();
  return true;
}

function scheduleLayer2AiPrediction(ed, card, draftText, convoId) {
  cancelAiPredictorRequest();
  if (!isTypingPredictorAiEnabled()) return;
  if (ctx.hostMode === 'web' || Boolean(window.__AGYPLUS_GATEWAY_ACTIVE__)) return;
  if (!ctx.state?.bridgePort || typeof ctx.bridgeFetch !== 'function') return;
  if (Date.now() < predictorState.aiCooldownUntil) return;
  const trimmed = String(draftText || '').trim();
  if (trimmed.length < 6 || trimmed.length > 1500) return;

  const reqSeq = ++predictorState.aiSeq;
  predictorState.aiTimer = setTimeout(async () => {
    predictorState.aiTimer = null;
    if (reqSeq !== predictorState.aiSeq) return;
    if (!isTypingPredictorAiEnabled() || predictorState.isComposing || hasBlockingHostPopup()) return;
    if (!ed || !ed.isConnected || document.activeElement !== ed) return;
    if (getPredictorConvoId() !== convoId) return;
    if (Date.now() < predictorState.aiCooldownUntil) return;

    const latestDraft = readPredictorEditorText(ed);
    if (latestDraft !== draftText) return;

    const ac = typeof AbortController === 'function' ? new AbortController() : null;
    predictorState.aiAbort = ac;
    const redactedDraft = redactSensitiveDraftForPredictor(draftText.slice(-600));

    try {
      const res = await ctx.bridgeFetch('/api/host/model-response', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: `<USER_DRAFT>\n${redactedDraft}\n</USER_DRAFT>`,
          systemPrompt: PREDICTOR_AI_SYSTEM_PROMPT,
          model: '',
          maxTokens: 48,
          purpose: 'typing-predictor'
        }),
        ...(ac ? { signal: ac.signal } : {})
      });

      if (!res) return;
      const data = await res.json().catch(() => null);
      const errText = String(data?.error || '');
      if (
        res.status === 429 ||
        Number(data?.status) === 429 ||
        /\b429\b|rate[\s_-]*limit|too many requests|quota/i.test(errText)
      ) {
        predictorState.aiCooldownUntil = Date.now() + PREDICTOR_429_COOLDOWN_MS;
        return;
      }
      if (!res.ok || !data || data.ok === false || data.fallbackRequired) return;

      if (reqSeq !== predictorState.aiSeq) return;
      if (!isTypingPredictorAiEnabled() || predictorState.isComposing || hasBlockingHostPopup()) return;
      if (!ed.isConnected || document.activeElement !== ed) return;
      if (getPredictorConvoId() !== convoId) return;

      const rawReply =
        typeof data.text === 'string'
          ? data.text
          : typeof data.response === 'string'
          ? data.response
          : typeof data.content === 'string'
          ? data.content
          : '';
      let suffix = cleanAiPredictorSuffix(rawReply, draftText);
      if (!suffix) return;

      const currentNow = readPredictorEditorText(ed);
      if (currentNow !== draftText) {
        // Reconcile smoothly if user kept typing matching prefix while request was in flight
        if (currentNow.startsWith(draftText)) {
          const typedDelta = currentNow.slice(draftText.length);
          if (suffix.startsWith(typedDelta) && suffix.length > typedDelta.length + 1) {
            suffix = suffix.slice(typedDelta.length);
          } else {
            return;
          }
        } else {
          return;
        }
      }

      renderGhostPrediction(ed, card, suffix, currentNow, 2);
    } catch {
      // Silent fail — never interrupt typing flow
    } finally {
      if (predictorState.aiAbort === ac) {
        predictorState.aiAbort = null;
      }
    }
  }, PREDICTOR_AI_DEBOUNCE_MS);
}

function acceptActivePrediction(ed) {
  const suffix = predictorState.activeSuffix;
  if (!ed || !suffix) return false;
  dismissPrediction(true);

  const beforeText = readPredictorEditorText(ed);
  ed.focus();

  // Primary atomic insertion path: execCommand('insertText') integrates cleanly with Lexical undo history (single Ctrl+Z)
  let inserted = false;
  try {
    if (typeof document.execCommand === 'function') {
      inserted = Boolean(document.execCommand('insertText', false, suffix));
    }
  } catch {
    inserted = false;
  }

  const afterExec = readPredictorEditorText(ed);
  if (inserted && afterExec !== beforeText) {
    return true;
  }

  // Fallback 1: synthetic beforeinput insertText event for Lexical listeners
  try {
    ed.dispatchEvent(
      new InputEvent('beforeinput', {
        inputType: 'insertText',
        data: suffix,
        bubbles: true,
        cancelable: true
      })
    );
  } catch {}

  if (readPredictorEditorText(ed) !== beforeText) {
    return true;
  }

  // Fallback 2: atomic Lexical editor update transaction (single undo entry)
  const lex = ed.__lexicalEditor;
  if (lex && typeof lex.update === 'function') {
    try {
      lex.update(() => {
        const sel = typeof lex._editorState?.read === 'function' ? null : null;
        if (sel) return;
        const activeState = lex._pendingEditorState || lex._editorState;
        const lexSel = activeState && activeState._selection;
        if (lexSel && typeof lexSel.insertText === 'function') {
          lexSel.insertText(suffix);
        }
      });
    } catch {}
  }
  return true;
}

function evaluatePredictionForEditor(ed, card) {
  if (!isTypingPredictorEnabled() || predictorState.isComposing || hasBlockingHostPopup()) {
    dismissPrediction(true);
    return;
  }
  const convoId = getPredictorConvoId();
  const fullText = readPredictorEditorText(ed);
  if (!fullText.trim()) {
    dismissPrediction(true);
    return;
  }

  // If user typed characters that match the start of the active ghost prediction, advance smoothly
  if (
    predictorState.activeSuffix &&
    predictorState.activeEditor === ed &&
    predictorState.activeConvoId === convoId &&
    fullText.startsWith(predictorState.activeDraftSnapshot)
  ) {
    const typedDelta = fullText.slice(predictorState.activeDraftSnapshot.length);
    if (typedDelta.length > 0 && predictorState.activeSuffix.startsWith(typedDelta)) {
      const remaining = predictorState.activeSuffix.slice(typedDelta.length);
      if (remaining.length >= 2) {
        renderGhostPrediction(ed, card, remaining, fullText, predictorState.activeLayer);
        return;
      }
      dismissPrediction(true);
      return;
    }
  }

  // Layer 1 (<5ms): instant local phrase + session vocabulary match
  const layer1Suffix = computeLayer1Prediction(fullText, convoId);
  if (layer1Suffix) {
    renderGhostPrediction(ed, card, layer1Suffix, fullText, 1);
  } else {
    hideGhostOverlay();
  }

  // Layer 2 (>=650ms pause): optional AI continuation when enabled (even if Layer 1 had no match)
  if (!layer1Suffix) {
    scheduleLayer2AiPrediction(ed, card, fullText, convoId);
  } else {
    cancelAiPredictorRequest();
  }
}

function syncTypingPredictor() {
  if (!isTypingPredictorEnabled()) {
    dismissPrediction(true);
    return;
  }
  const resolved = resolvePredictorEditor();
  if (!resolved) {
    dismissPrediction(true);
    return;
  }
  if (predictorState.activeSuffix && predictorState.activeEditor === resolved.ed) {
    renderGhostPrediction(
      resolved.ed,
      resolved.card,
      predictorState.activeSuffix,
      predictorState.activeDraftSnapshot,
      predictorState.activeLayer
    );
  }
}

const onPredictorKeyDown = (e) => {
  if (!e) return;
  if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyN') {
    setTimeout(syncTypingPredictor, 20);
    return;
  }
  if (!isTypingPredictorEnabled()) {
    if (predictorState.activeSuffix) dismissPrediction(true);
    return;
  }
  const resolved = resolvePredictorEditor(e.target);
  if (!resolved) {
    if (predictorState.activeSuffix) dismissPrediction(true);
    return;
  }

  if (predictorState.activeSuffix && predictorState.activeEditor === resolved.ed) {
    if (
      e.key === 'Tab' &&
      !e.shiftKey &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      !e.isComposing &&
      !predictorState.isComposing &&
      !hasBlockingHostPopup()
    ) {
      e.preventDefault();
      e.stopPropagation();
      acceptActivePrediction(resolved.ed);
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      dismissPrediction(true);
      return;
    }
    if (
      e.key === 'ArrowLeft' ||
      e.key === 'ArrowRight' ||
      e.key === 'ArrowUp' ||
      e.key === 'ArrowDown' ||
      e.key === 'Enter' ||
      e.key === 'Home' ||
      e.key === 'End'
    ) {
      dismissPrediction(true);
    }
  }
};

const onPredictorInput = (e) => {
  if (!isTypingPredictorEnabled()) {
    if (predictorState.activeSuffix) dismissPrediction(true);
    return;
  }
  const resolved = resolvePredictorEditor(e?.target);
  if (!resolved) {
    dismissPrediction(true);
    return;
  }
  requestAnimationFrame(() => {
    if (!resolved.ed.isConnected || document.activeElement !== resolved.ed) {
      dismissPrediction(true);
      return;
    }
    evaluatePredictionForEditor(resolved.ed, resolved.card);
  });
};

const onPredictorCompStart = () => {
  predictorState.isComposing = true;
  dismissPrediction(true);
};

const onPredictorCompEnd = (e) => {
  predictorState.isComposing = false;
  onPredictorInput(e);
};

const onPredictorFocusOut = () => {
  dismissPrediction(true);
};

const onPredictorSelectionOrLayout = () => {
  if (!predictorState.activeSuffix || !predictorState.activeEditor) return;
  if (!isTypingPredictorEnabled() || document.activeElement !== predictorState.activeEditor) {
    dismissPrediction(true);
    return;
  }
  const pos = measureCaretAtEndOfLine(predictorState.activeEditor);
  if (!pos) {
    hideGhostOverlay();
    return;
  }
  renderGhostPrediction(
    predictorState.activeEditor,
    predictorState.activeCard,
    predictorState.activeSuffix,
    predictorState.activeDraftSnapshot,
    predictorState.activeLayer
  );
};

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  window.addEventListener('keydown', onPredictorKeyDown, true);
  document.addEventListener('input', onPredictorInput, true);
  document.addEventListener('compositionstart', onPredictorCompStart, true);
  document.addEventListener('compositionend', onPredictorCompEnd, true);
  document.addEventListener('focusout', onPredictorFocusOut, true);
  document.addEventListener('selectionchange', onPredictorSelectionOrLayout);
  window.addEventListener('resize', onPredictorSelectionOrLayout);
  document.addEventListener('scroll', onPredictorSelectionOrLayout, true);

  const cleanupTypingPredictor = () => {
    dismissPrediction(true);
    try {
      window.removeEventListener('keydown', onPredictorKeyDown, true);
      document.removeEventListener('input', onPredictorInput, true);
      document.removeEventListener('compositionstart', onPredictorCompStart, true);
      document.removeEventListener('compositionend', onPredictorCompEnd, true);
      document.removeEventListener('focusout', onPredictorFocusOut, true);
      document.removeEventListener('selectionchange', onPredictorSelectionOrLayout);
      window.removeEventListener('resize', onPredictorSelectionOrLayout);
      document.removeEventListener('scroll', onPredictorSelectionOrLayout, true);
    } catch {}
    if (predictorState.ghostEl) {
      try {
        predictorState.ghostEl.remove();
      } catch {}
      predictorState.ghostEl = null;
    }
    document
      .querySelectorAll(`[data-agyplus-ext="${PREDICTOR_GHOST_ATTR}"]`)
      .forEach((el) => el.remove());
  };

  window.__AGYPLUS_TYPING_PREDICTOR_CLEANUP__ = cleanupTypingPredictor;
  window.__AGYPLUS_OPT_CLEANUPS__ = window.__AGYPLUS_OPT_CLEANUPS__ || [];
  window.__AGYPLUS_OPT_CLEANUPS__.push(cleanupTypingPredictor);
}

ctx.syncTypingPredictor = syncTypingPredictor;
ctx.dismissTypingPrediction = dismissPrediction;
ctx.redactSensitiveDraftForPredictor = redactSensitiveDraftForPredictor;
ctx.computeTypingPredictorLayer1 = computeLayer1Prediction;
ctx.getTypingPredictorStatus = function getTypingPredictorStatus() {
  return {
    enabled: isTypingPredictorEnabled(),
    aiEnabled: isTypingPredictorAiEnabled(),
    activeSuffix: predictorState.activeSuffix,
    activeLayer: predictorState.activeLayer,
    aiCooldownUntil: predictorState.aiCooldownUntil
  };
};

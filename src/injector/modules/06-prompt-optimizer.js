const OPTIMIZER_BAR_ATTR = 'prompt-optimizer-bar';
const OPTIMIZER_TOAST_ATTR = 'prompt-optimizer-toast';
const OPT_COMPOSER_RIGHT_SLOT_ATTR = 'composer-right-slot';

if (window.__AGYPLUS_OPT_SHORTCUT_KEYDOWN__) {
  try {
    window.removeEventListener('keydown', window.__AGYPLUS_OPT_SHORTCUT_KEYDOWN__, true);
  } catch {}
  delete window.__AGYPLUS_OPT_SHORTCUT_KEYDOWN__;
}

function isOptimizerColorful() {
  return Boolean(ctx.state && !ctx.state.nativePreviewMode && (ctx.state.colorMode || 'off') !== 'off');
}

function getSparkleWandSvg(colorful) {
  if (colorful) {
    return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" stroke="url(#agyplus-g4-stroke)"/><path d="M20 3v4M22 5h-4" stroke="var(--agyplus-accent, #4285F4)"/></svg>`;
  }
  return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4M22 5h-4"/></svg>`;
}

function getSpinnerSvg(colorful) {
  const strokeAttr = colorful ? 'url(#agyplus-g4-stroke)' : 'currentColor';
  return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="${strokeAttr}" stroke-width="2.2" stroke-linecap="round" class="animate-spin"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>`;
}

const RESTORE_UNDO_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/></svg>`;
const TOAST_ALERT_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`;
const TOAST_INFO_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;
const TOAST_CLOSE_SVG = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;

function applyOptTooltip(el, text) {
  if (!el) return;
  const next = String(text || '');
  if (el.getAttribute('data-agyplus-tip-text') === next) return;
  el.setAttribute('data-agyplus-tip-text', next);
  if (next) el.setAttribute('aria-label', next);
  if (ctx.panelUi && typeof ctx.panelUi.attachTooltip === 'function') {
    ctx.panelUi.attachTooltip(el, next);
    if (el.hasAttribute('title')) el.removeAttribute('title');
  } else if (el.title !== next) {
    el.title = next;
  }
}

function isOptCollapsedFloatingCard(cardEl) {
  if (!cardEl) return false;
  if (typeof ctx.isCollapsedFloatingComposerCard === 'function') {
    return ctx.isCollapsedFloatingComposerCard(cardEl);
  }
  return Boolean(
    typeof cardEl.closest === 'function' &&
      cardEl.closest('[data-testid="aux-pane-floating-composer"][data-mode="collapsed"]')
  );
}

function isOptCompactComposerFooter(cardEl, footerEl) {
  const inFloating = Boolean(
    (typeof ctx.isFloatingComposerCard === 'function' && ctx.isFloatingComposerCard(cardEl)) ||
      (cardEl &&
        typeof cardEl.closest === 'function' &&
        cardEl.closest('[data-testid="aux-pane-floating-composer"]'))
  );
  const w =
    footerEl && typeof footerEl.getBoundingClientRect === 'function'
      ? Math.round(footerEl.getBoundingClientRect().width || 0)
      : 0;
  return inFloating || (w > 0 && w < 580);
}

function resolveOptComposerCard(preferredCard) {
  if (preferredCard && !isOptCollapsedFloatingCard(preferredCard)) return preferredCard;
  if (typeof ctx.getActiveComposerCard === 'function') {
    const active = ctx.getActiveComposerCard(preferredCard);
    if (active) return active;
  }
  const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
  const focused =
    activeEl && typeof activeEl.closest === 'function'
      ? activeEl.closest('.surface-composer-card')
      : null;
  if (focused && !isOptCollapsedFloatingCard(focused) && focused.querySelector('[data-lexical-editor="true"]')) {
    return focused;
  }
  const cards =
    typeof document !== 'undefined' && typeof document.querySelectorAll === 'function'
      ? Array.from(document.querySelectorAll('.surface-composer-card'))
      : [];
  return (
    cards.find((c) => !isOptCollapsedFloatingCard(c) && c.querySelector('[data-lexical-editor="true"]')) ||
    null
  );
}

function ensureOptComposerRightSlot(rightGroup, compact = false) {
  if (!rightGroup) return null;
  let slot = rightGroup.querySelector(`[data-agyplus-ext="${OPT_COMPOSER_RIGHT_SLOT_ATTR}"]`);
  const nextCls = compact
    ? 'inline-flex items-center gap-0.5 shrink-0'
    : 'inline-flex items-center gap-1 shrink-0';
  if (!slot) {
    slot = document.createElement('div');
    slot.setAttribute('data-agyplus-ext', OPT_COMPOSER_RIGHT_SLOT_ATTR);
    slot.setAttribute('translate', 'no');
    slot.className = nextCls;
    const sendCluster = rightGroup.lastElementChild;
    if (sendCluster) {
      rightGroup.insertBefore(slot, sendCluster);
    } else {
      rightGroup.appendChild(slot);
    }
  } else if (slot.className !== nextCls) {
    slot.className = nextCls;
  }
  return slot;
}

const NATIVE_OPTIMIZER_PROMPT_HEADER = [
  'You are an expert Prompt Refinement Engine integrated into an AI software engineering IDE.',
  'Your ONLY task is to rewrite the user draft inside <DRAFT_TO_OPTIMIZE> into a clear, natural, plain-text prompt ready to send to an autonomous AI coding agent.',
  '',
  'Strict rules:',
  '1. Your tools are disabled. NEVER answer, solve, or execute the user request. Output ONLY the rewritten prompt text itself — no preambles (such as "Here is the refined prompt:" or "优化后的提示词："), no explanations, and no surrounding quotes.',
  '2. Output in PURE PLAIN TEXT ONLY. Strictly FORBID any Markdown formatting syntax: NO headings (#, ##, ###), NO bold or italic asterisks (** or *), NO markdown bullet symbols (- or *), NO blockquotes (>), and NO backticks or code fences. Write natural plain paragraphs, or use simple numbered lines (1. 2. 3.) when listing points.',
  '3. Keep the EXACT same language as the user draft (Chinese draft -> Chinese output; English draft -> English output).',
  '4. Preserve ALL file paths, @mentions, symbol names, slash commands, URLs, CLI flags, and error messages verbatim.',
  '5. Keep length proportional to complexity: clarify the objective, expected behavior, and compatibility/verification constraints concisely without inventing unrequested features.'
].join('\n');

const editorSnapshots = new WeakMap();
const editorCleanupFns = new WeakMap();
let cachedAgentService = null;
let cachedFastPlanModel = null;
let cachedFastPlanModelAt = 0;

function optT(zh, en) {
  return ctx.state.language === 'en-US' ? en : zh;
}

function stripMarkdownFormatting(text) {
  return String(text || '')
    .replace(/^\s*```[^\n]*$/gm, '')
    .replace(/^\s*#{1,6}\s+/gm, '')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/^(\s*)[-*+]\s+/gm, '$1')
    .replace(/^\s*>\s?/gm, '')
    .replace(/`([^`\n]+)`/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function cleanOptimizedText(rawText) {
  let out = String(rawText || '').trim();
  out = out.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  out = out.replace(/^<OPTIMIZED_PROMPT>\s*/i, '').replace(/\s*<\/OPTIMIZED_PROMPT>$/i, '').trim();
  const fenceMatch = out.match(/^```(?:markdown|md|text|prompt)?\r?\n([\s\S]*?)\r?\n```$/i);
  if (fenceMatch && !fenceMatch[1].includes('```')) {
    out = fenceMatch[1].trim();
  }
  return stripMarkdownFormatting(out);
}

function discoverAgentService() {
  if (cachedAgentService && typeof cachedAgentService.startCascade === 'function') {
    return cachedAgentService;
  }
  const rootEl =
    document.querySelector('#root, [data-testid="conversation-view"], [role="navigation"]') ||
    document.body?.firstElementChild;
  if (!rootEl) return null;

  const fk = Object.keys(rootEl).find(
    (k) => k.startsWith('__reactFiber$') || k.startsWith('__reactContainer$')
  );
  if (!fk || !rootEl[fk]) return null;

  const visited = new Set();
  const queue = [rootEl[fk]];
  let steps = 0;
  while (queue.length > 0 && steps++ < 900) {
    const node = queue.shift();
    if (!node || visited.has(node)) continue;
    visited.add(node);

    const val = node.memoizedProps?.value;
    if (val && typeof val === 'object') {
      if (typeof val.startCascade === 'function') {
        cachedAgentService = val;
        return val;
      }
      for (const sub of Object.values(val)) {
        if (sub && typeof sub === 'object' && typeof sub.startCascade === 'function') {
          cachedAgentService = sub;
          return sub;
        }
      }
    }
    if (node.child) queue.push(node.child);
    if (node.sibling) queue.push(node.sibling);
  }
  return null;
}

async function resolveFastNativePlanModel(agentService) {
  const now = Date.now();
  if (cachedFastPlanModel && now - cachedFastPlanModelAt < 600000) {
    return cachedFastPlanModel;
  }
  const resp = await agentService.getUserStatus({});
  const rawConfigs = resp?.userStatus?.cascadeModelConfigData?.clientModelConfigs || [];
  const validConfigs = rawConfigs.filter(
    (c) =>
      c &&
      !c.disabled &&
      !/orchestrator/i.test(c.label || '') &&
      (!c.modelOrAlias?.choice?.case || c.modelOrAlias.choice.case === 'model')
  );
  const configs = validConfigs.length > 0 ? validConfigs : rawConfigs;
  const activeConfigs = configs.filter((c) => !/leaving soon/i.test(c.tagTitle || ''));
  const pickFast = (list) =>
    list.find((c) => /hydrogen/i.test(c.label || '') && /low/i.test(c.label || '')) ||
    list.find((c) => /flash/i.test(c.label || '') && /low/i.test(c.label || '')) ||
    list.find((c) => /hydrogen/i.test(c.label || '') && /medium/i.test(c.label || '')) ||
    list.find((c) => /hydrogen/i.test(c.label || '')) ||
    list.find((c) => /flash/i.test(c.label || '')) ||
    list.find((c) => /low/i.test(c.label || ''));
  const chosen = pickFast(activeConfigs) || pickFast(configs) || configs[0];
  const modelId = chosen?.modelOrAlias?.choice?.value ?? chosen?.modelOrAlias?.value;
  if (!modelId) {
    throw new Error(optT('未检测到可用模型，请确认已登录账号', 'No available model found; please sign in'));
  }
  cachedFastPlanModel = modelId;
  cachedFastPlanModelAt = now;
  return modelId;
}

function classifyLexicalChip(node) {
  if (!node || typeof node !== 'object') return null;
  if (node.type !== 'contextScopeItemMention' && node.type !== 'beautifulMention') {
    return null;
  }
  let payload = null;
  try {
    if (node.data && typeof node.data.data === 'string') {
      payload = JSON.parse(node.data.data);
    }
  } catch {}

  const mentionText = String(node.data?.mentionText || '').trim();
  if (
    node.trigger === '/' ||
    (payload && (payload.recipe || payload.slashCommand || payload.mcpPrompt))
  ) {
    const rawCmd =
      payload?.recipe?.title ||
      payload?.recipe?.recipeId ||
      payload?.slashCommand?.info?.name ||
      payload?.mcpPrompt?.name ||
      mentionText ||
      node.value ||
      'command';
    const cmdClean = String(rawCmd).replace(/^\/+/, '');
    return {
      kind: 'command',
      label: `/${cmdClean}`,
      json: JSON.parse(JSON.stringify(node))
    };
  }

  let refName = mentionText;
  if (!refName && payload) {
    const uri =
      payload.file?.absoluteUri ||
      payload.directory?.absoluteUri ||
      payload.link?.url ||
      payload.codeContextItem?.nodeName ||
      '';
    if (uri) {
      refName = decodeURIComponent(String(uri)).split(/[\\/]/).filter(Boolean).pop() || uri;
    }
  }
  if (!refName) refName = String(node.value || 'context');
  return {
    kind: 'context',
    label: refName.startsWith('@') ? refName : `@${refName}`,
    json: JSON.parse(JSON.stringify(node))
  };
}

function resolveRawSlashToChipJson(cardEl, rawCmdName) {
  const cmdLower = String(rawCmdName || '')
    .replace(/^\/+/, '')
    .trim()
    .toLowerCase();
  if (!cmdLower) return null;

  // Search composer React Fiber slash options first (covers built-in /btw, /plan, /goal, skills, workflows, MCP prompts)
  if (cardEl) {
    const fk = Object.keys(cardEl).find((k) => k.startsWith('__reactFiber$'));
    if (fk && cardEl[fk]) {
      const visited = new Set();
      const queue = [cardEl[fk]];
      let steps = 0;
      while (queue.length > 0 && steps++ < 500) {
        const n = queue.shift();
        if (!n || visited.has(n)) continue;
        visited.add(n);
        let h = n.memoizedState;
        while (h) {
          const ms = h.memoizedState;
          const val = Array.isArray(ms) ? ms[0] : ms;
          if (val && Array.isArray(val.options) && val.options[0]?.item) {
            for (const opt of val.options) {
              const sc = opt.item?.scopeItem;
              const candidates = [
                opt.customLabel,
                sc?.value?.title,
                sc?.value?.recipeId,
                sc?.value?.info?.name,
                sc?.value?.name
              ]
                .filter(Boolean)
                .map((s) => String(s).replace(/^\/+/, '').toLowerCase());
              if (candidates.includes(cmdLower) && typeof opt.key === 'string' && opt.key) {
                return {
                  trigger: '@',
                  value: 'contextScopeItemMention',
                  data: {
                    mentionText: opt.customLabel || cmdLower,
                    data: opt.key
                  },
                  type: 'contextScopeItemMention',
                  version: 1
                };
              }
            }
          }
          h = h.next;
        }
        if (n.child) queue.push(n.child);
        if (n.sibling) queue.push(n.sibling);
      }
    }
  }

  // Fallback built-in /btw side-question recipe when inside an active conversation
  if (cmdLower === 'btw' && document.querySelector('[data-testid="conversation-view"]')) {
    return {
      trigger: '@',
      value: 'contextScopeItemMention',
      data: {
        mentionText: 'btw',
        data: JSON.stringify({
          recipe: {
            recipeId: 'btw',
            title: 'btw',
            description: 'Ask a quick question without interrupting the main conversation.',
            uri: 'file:///btw'
          }
        })
      },
      type: 'contextScopeItemMention',
      version: 1
    };
  }

  return null;
}

function extractStructuredComposerDraft(ed, cardEl) {
  const emptyResult = {
    promptDraftText: '',
    commandChips: [],
    contextChips: [],
    rawLeadingSlash: '',
    referenceLegend: '',
    signature: ''
  };
  if (!ed) return emptyResult;

  const commandChips = [];
  const contextChips = [];
  let rawDraft = '';

  const lex = ed.__lexicalEditor;
  if (lex && typeof lex.getEditorState === 'function') {
    try {
      const json = lex.getEditorState().toJSON();
      const blocks = json?.root?.children;
      if (Array.isArray(blocks) && blocks.length > 0) {
        const walkNode = (n) => {
          if (!n || typeof n !== 'object') return '';
          if (n.type === 'linebreak') return '\n';
          if (typeof n.text === 'string') return n.text;
          const chip = classifyLexicalChip(n);
          if (chip) {
            if (chip.kind === 'command') {
              commandChips.push(chip);
              return '';
            }
            const idx = contextChips.length;
            const token = `@@AGYREF_${idx}@@`;
            contextChips.push({ ...chip, token });
            return token;
          }
          if (Array.isArray(n.children)) {
            return n.children.map(walkNode).join('');
          }
          return '';
        };
        rawDraft = blocks.map(walkNode).join('\n').trim();
      }
    } catch {}
  } else {
    rawDraft = String(ed.innerText || '').trim();
  }

  let rawLeadingSlash = '';
  if (commandChips.length === 0 && rawDraft.startsWith('/')) {
    const slashMatch = rawDraft.match(/^\/([a-zA-Z][\w-]*)(?:\s+([\s\S]*))?$/);
    if (slashMatch) {
      const cmdName = slashMatch[1];
      const remainder = (slashMatch[2] || '').trim();
      const promotedChipJson = resolveRawSlashToChipJson(cardEl, cmdName);
      if (promotedChipJson) {
        commandChips.push({
          kind: 'command',
          label: `/${cmdName}`,
          json: promotedChipJson
        });
        rawDraft = remainder;
      } else if (remainder) {
        rawLeadingSlash = `/${cmdName}`;
        rawDraft = remainder;
      }
    }
  }

  const referenceLegend =
    contextChips.length > 0
      ? [
          '<REFERENCE_PLACEHOLDERS>',
          ...contextChips.map((c) => `${c.token} represents ${c.label}`),
          'Keep every @@AGYREF_n@@ token EXACTLY intact (never delete, rename, or alter its characters) at the natural position in the sentence.',
          '</REFERENCE_PLACEHOLDERS>'
        ].join('\n')
      : '';

  const signature = JSON.stringify({
    cmds: commandChips.map((c) => c.label),
    refs: contextChips.map((c) => c.label),
    slash: rawLeadingSlash,
    body: rawDraft
  });

  return {
    promptDraftText: rawDraft,
    commandChips,
    contextChips,
    rawLeadingSlash,
    referenceLegend,
    signature
  };
}

function extractComposerDraftText(ed, cardEl) {
  return extractStructuredComposerDraft(ed, cardEl).promptDraftText;
}

function extractRecentConversationContext() {
  const view = document.querySelector('[data-testid="conversation-view"]');
  if (!view) return '';
  const steps = [
    ...view.querySelectorAll('[data-testid="user-input-step"], [data-testid="planner-response-text"]')
  ].slice(-3);
  if (steps.length === 0) return '';
  const snippets = steps
    .map((el) => {
      const role = el.getAttribute('data-testid') === 'user-input-step' ? 'User' : 'Assistant';
      const txt = String(el.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 280);
      return txt ? `${role}: ${txt}` : '';
    })
    .filter(Boolean);
  return snippets.join('\n').slice(0, 900);
}

function instantiateChipNode(lex, chipJson) {
  if (!lex || !chipJson) return null;
  const entry = lex._nodes?.get(chipJson.type);
  const Klass = entry?.klass;
  if (Klass && typeof Klass.importJSON === 'function') {
    try {
      return Klass.importJSON(chipJson);
    } catch {}
  }
  return null;
}

function writeStructuredComposerContent(
  ed,
  { text, commandChips = [], contextChips = [], rawLeadingSlash = '' }
) {
  if (!ed) return;
  const normalized = String(text || '')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!normalized && commandChips.length === 0) return;

  const lines = normalized
    ? normalized
        .split(/\n+/)
        .map((l) => l.trim())
        .filter(Boolean)
    : [''];
  if (lines.length === 0) lines.push('');

  const lex = ed.__lexicalEditor;
  const ParaKlass = lex?._nodes?.get('paragraph')?.klass;
  const TextKlass = lex?._nodes?.get('text')?.klass;

  // Primary atomic Lexical AST reconstruction (preserves real command & context scope mention nodes!)
  if (lex && typeof lex.update === 'function' && ParaKlass && TextKlass) {
    let replaced = false;
    lex.update(() => {
      const activeMap = lex._pendingEditorState?._nodeMap || lex._editorState?._nodeMap;
      const root = activeMap ? activeMap.get('root') : null;
      if (!root || typeof root.clear !== 'function') return;
      const writableRoot = typeof root.getWritable === 'function' ? root.getWritable() : root;
      writableRoot.clear();

      const usedRefIndices = new Set();
      const paragraphs = [];

      for (let i = 0; i < lines.length; i++) {
        const p = new ParaKlass();
        if (i === 0) {
          for (const cmdChip of commandChips) {
            const node = instantiateChipNode(lex, cmdChip.json);
            if (node) {
              p.append(node);
              p.append(new TextKlass(' '));
            } else {
              p.append(new TextKlass(`${cmdChip.label} `));
            }
          }
          if (rawLeadingSlash) {
            p.append(new TextKlass(`${rawLeadingSlash} `));
          }
        }

        const lineStr = lines[i];
        if (lineStr) {
          const parts = lineStr.split(/(@@AGYREF_\d+@@)/g);
          for (const part of parts) {
            if (!part) continue;
            const refMatch = part.match(/^@@AGYREF_(\d+)@@$/);
            if (refMatch) {
              const refIdx = Number(refMatch[1]);
              const refChip = contextChips[refIdx];
              const refNode = refChip ? instantiateChipNode(lex, refChip.json) : null;
              if (refNode) {
                usedRefIndices.add(refIdx);
                p.append(refNode);
              } else if (refChip) {
                usedRefIndices.add(refIdx);
                p.append(new TextKlass(refChip.label));
              }
            } else {
              p.append(new TextKlass(part));
            }
          }
        }

        writableRoot.append(p);
        paragraphs.push(p);
      }

      // Safety net: if the LLM dropped any @@AGYREF_n@@ placeholder, keep those context chips at the start of paragraph 0
      if (paragraphs.length > 0 && contextChips.length > 0) {
        const firstP = paragraphs[0];
        const firstAnchor = firstP.getFirstChild ? firstP.getFirstChild() : null;
        for (let idx = 0; idx < contextChips.length; idx++) {
          if (usedRefIndices.has(idx)) continue;
          const refNode = instantiateChipNode(lex, contextChips[idx].json);
          if (!refNode) continue;
          const spaceNode = new TextKlass(' ');
          if (firstAnchor && typeof firstAnchor.insertBefore === 'function' && commandChips.length === 0) {
            firstAnchor.insertBefore(refNode);
            firstAnchor.insertBefore(spaceNode);
          } else {
            firstP.append( spaceNode );
            firstP.append( refNode );
          }
        }
      }

      const lastPara = paragraphs[paragraphs.length - 1];
      if (lastPara && typeof lastPara.selectEnd === 'function') {
        lastPara.selectEnd();
      }
      replaced = true;
    });

    if (replaced) {
      ed.focus();
      return;
    }
  }

  // Fallback plain DOM replacement
  ed.focus();
  document.execCommand('selectAll', false, null);
  document.execCommand('delete', false, null);
  const fallbackPrefix = [
    ...commandChips.map((c) => c.label),
    rawLeadingSlash
  ]
    .filter(Boolean)
    .join(' ');
  const fullLines = lines.map((l, idx) => (idx === 0 && fallbackPrefix ? `${fallbackPrefix} ${l}` : l));
  for (let i = 0; i < fullLines.length; i++) {
    if (i > 0) {
      ed.dispatchEvent(
        new InputEvent('beforeinput', {
          inputType: 'insertParagraph',
          bubbles: true,
          cancelable: true
        })
      );
    }
    if (fullLines[i]) {
      document.execCommand('insertText', false, fullLines[i]);
    }
  }
}

function writeTextToLexicalComposer(ed, newText) {
  writeStructuredComposerContent(ed, { text: newText });
}

function formatOptimizerError(err) {
  const rawMsg = String((err && err.message) || err || '').trim();
  const status = Number(err && err.status) || 0;
  const isCustom = ctx.state && ctx.state.promptOptimizerProvider === 'custom';

  if (err && err.agyplusConfigNeeded) {
    return { message: rawMsg, showConfigAction: true };
  }
  if (
    status === 401 ||
    status === 403 ||
    /\b(401|403)\b|unauthorized|invalid[\s_-]*api[\s_-]*key|incorrect api key|authentication|forbidden/i.test(
      rawMsg
    )
  ) {
    return {
      message: optT(
        '接口鉴权失败（API 密钥无效或无权限），请检查配置',
        'Authentication failed (invalid API key or forbidden). Please check settings.'
      ),
      showConfigAction: true
    };
  }
  if (status === 404 || /\b404\b|not found/i.test(rawMsg)) {
    return {
      message: optT(
        '接口地址或模型名称无效（404），请检查配置',
        'Endpoint URL or model not found (404). Please check settings.'
      ),
      showConfigAction: isCustom
    };
  }
  if (status === 429 || /\b429\b|rate[\s_-]*limit|too many requests|quota/i.test(rawMsg)) {
    return {
      message: optT(
        '请求过于频繁或额度不足（429），请稍后重试',
        'Rate limit or quota exceeded (429). Please retry later.'
      ),
      showConfigAction: false
    };
  }
  if (
    (status >= 500 && status < 600) ||
    /\b50[0-4]\b|internal server error|bad gateway|service unavailable/i.test(rawMsg)
  ) {
    return {
      message: optT(
        '模型服务暂时不可用，请稍后重试',
        'Model service is temporarily unavailable. Please retry later.'
      ),
      showConfigAction: false
    };
  }
  if (/timeout|timed out|超时/i.test(rawMsg)) {
    return {
      message: optT(
        '优化请求超时，请检查网络或更换响应更快的模型',
        'Optimization timed out. Check your network or try a faster model.'
      ),
      showConfigAction: isCustom
    };
  }
  if (/failed to fetch|networkerror|econnrefused|enotfound|fetch failed/i.test(rawMsg)) {
    return {
      message: optT(
        '无法连接到优化接口，请检查网络或接口地址',
        'Unable to reach the optimization endpoint. Check network or API URL.'
      ),
      showConfigAction: isCustom
    };
  }
  const concise = rawMsg.length > 140 ? `${rawMsg.slice(0, 140)}…` : rawMsg;
  return {
    message: concise
      ? `${optT('提示词优化失败', 'Prompt optimization failed')}: ${concise}`
      : optT('提示词优化失败，请稍后重试', 'Prompt optimization failed. Please try again.'),
    showConfigAction: false
  };
}

function showComposerToast(cardEl, message, isError = true, options = {}) {
  document.querySelectorAll(`[data-agyplus-ext="${OPTIMIZER_TOAST_ATTR}"]`).forEach((n) => n.remove());
  if (!cardEl) return;

  const showConfigAction = Boolean(options && options.showConfigAction);
  const interactive = showConfigAction;
  const dangerFg = 'var(--agyplus-danger, color-mix(in srgb, #dc2626 80%, var(--foreground, #fafafa)))';
  const dangerBg = 'color-mix(in srgb, var(--agyplus-danger, #dc2626) 13%, var(--background, #18181b))';
  const dangerBorder = 'color-mix(in srgb, var(--agyplus-danger, #dc2626) 36%, var(--border, rgba(148,163,184,0.28)))';
  const accentFg = 'var(--agyplus-accent, color-mix(in srgb, #2563eb 78%, var(--foreground, #fafafa)))';
  const accentBg = 'color-mix(in srgb, var(--agyplus-accent, #2563eb) 14%, transparent)';
  const accentBorder = 'color-mix(in srgb, var(--agyplus-accent, #2563eb) 36%, var(--border, rgba(148,163,184,0.28)))';

  const toast = document.createElement('div');
  toast.setAttribute('data-agyplus-ext', OPTIMIZER_TOAST_ATTR);
  toast.setAttribute('data-browser-occluder', 'true');
  toast.setAttribute('data-popover-popup', 'true');
  toast.setAttribute('role', isError ? 'alert' : 'status');
  toast.setAttribute('translate', 'no');
  toast.style.cssText = [
    'position:fixed',
    'z-index:2147483645',
    'max-width:min(390px, calc(100vw - 24px))',
    'padding:7px 10px',
    'border-radius:10px',
    'font-size:12px',
    'line-height:1.45',
    `pointer-events:${interactive ? 'auto' : 'none'}`,
    'display:inline-flex',
    'align-items:center',
    'gap:8px',
    'box-shadow:var(--agyplus-shadow-pop, 0 12px 28px -6px rgba(0,0,0,0.36))',
    '-webkit-app-region:no-drag',
    isError
      ? `background:${dangerBg};color:${dangerFg};border:1px solid ${dangerBorder}`
      : 'background:var(--background, #18181b);color:var(--foreground, #fafafa);border:1px solid var(--border, rgba(148,163,184,0.28))'
  ].join(';');

  const iconWrap = document.createElement('span');
  iconWrap.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;';
  iconWrap.innerHTML = isError ? TOAST_ALERT_SVG : TOAST_INFO_SVG;
  toast.appendChild(iconWrap);

  const msgSpan = document.createElement('span');
  msgSpan.style.cssText = 'flex:1;min-width:0;word-break:break-word;';
  msgSpan.textContent = message;
  toast.appendChild(msgSpan);

  if (showConfigAction) {
    const cfgBtn = document.createElement('button');
    cfgBtn.type = 'button';
    cfgBtn.setAttribute('data-agyplus-role', 'optimizer-toast-config-btn');
    const isColor = isOptimizerColorful();
    cfgBtn.style.cssText = [
      'flex-shrink:0',
      'height:24px',
      'padding:0 8px',
      'border-radius:6px',
      'font-size:11.5px',
      'font-weight:600',
      'cursor:pointer',
      'white-space:nowrap',
      'outline:none',
      'transition:opacity 120ms ease, background 120ms ease',
      isColor
        ? `background:${accentBg};color:${accentFg};border:1px solid ${accentBorder}`
        : 'background:var(--secondary, rgba(148,163,184,0.16));color:var(--foreground, #fafafa);border:1px solid var(--border, rgba(148,163,184,0.3))'
    ].join(';');
    cfgBtn.textContent = optT('去配置', 'Configure');
    cfgBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      toast.remove();
      if (typeof ctx.openSettingsTab === 'function') {
        ctx.openSettingsTab('workspace');
      } else if (typeof ctx.openModal === 'function') {
        window.__AGYPLUS_ACTIVE_TAB__ = 'workspace';
        ctx.openModal();
      }
    });
    toast.appendChild(cfgBtn);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', optT('关闭提示', 'Dismiss'));
    closeBtn.style.cssText =
      'flex-shrink:0;width:20px;height:20px;border:none;border-radius:5px;background:transparent;color:currentColor;opacity:0.7;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;padding:0;outline:none;';
    closeBtn.innerHTML = TOAST_CLOSE_SVG;
    closeBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      toast.remove();
    });
    toast.appendChild(closeBtn);
  }

  document.body.appendChild(toast);

  // Position fixed above the composer card with strict viewport clamping
  const cardRect = cardEl.getBoundingClientRect();
  const toastRect = toast.getBoundingClientRect();
  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 800;
  const clampedLeft = Math.max(
    12,
    Math.min(Math.round(cardRect.right - toastRect.width - 8), vw - Math.round(toastRect.width) - 12)
  );
  let clampedTop = Math.round(cardRect.top - toastRect.height - 8);
  if (clampedTop < 12) {
    clampedTop = Math.max(12, Math.min(Math.round(cardRect.bottom + 8), vh - Math.round(toastRect.height) - 12));
  }
  toast.style.left = `${clampedLeft}px`;
  toast.style.top = `${clampedTop}px`;

  const duration = interactive ? 6000 : 3200;
  let dismissTimer = setTimeout(() => {
    if (toast.isConnected) toast.remove();
  }, duration);
  if (interactive) {
    toast.addEventListener('mouseenter', () => {
      if (dismissTimer) {
        clearTimeout(dismissTimer);
        dismissTimer = null;
      }
    });
    toast.addEventListener('mouseleave', () => {
      if (!dismissTimer && toast.isConnected) {
        dismissTimer = setTimeout(() => {
          if (toast.isConnected) toast.remove();
        }, 2400);
      }
    });
  }
}

function decodeOptFileUriToPath(uri) {
  const s = String(uri || '').trim();
  if (!s) return '';
  if (!/^file:\/\//i.test(s)) return s;
  let p = s.replace(/^file:\/\//i, '');
  try {
    p = decodeURIComponent(p);
  } catch {}
  if (/^\/[A-Za-z]:/.test(p)) p = p.slice(1);
  return p;
}

function resolveOptimizerWorkspacePath() {
  try {
    const svc = typeof ctx.getHostServices === 'function' ? ctx.getHostServices() : null;
    const st = svc?.store?.getState?.() || ctx._cachedStore?.getState?.() || null;
    if (st && typeof st === 'object') {
      const m = String(location.pathname || '').match(/\/(?:conversation|chat)\/([a-zA-Z0-9_-]{8,})/);
      const activeCid = m ? m[1] : '';
      const projects = Array.isArray(st.sidebarProjects?.projects) ? st.sidebarProjects.projects : [];
      if (activeCid) {
        const summary = st.trajectorySummaries?.summaries?.[activeCid];
        const summaryPath =
          summary?.workspacePath ||
          summary?.cwd ||
          (Array.isArray(summary?.workspaces) && summary.workspaces[0]?.workspaceFolderAbsoluteUri);
        if (summaryPath) {
          const decoded = decodeOptFileUriToPath(summaryPath);
          if (decoded) return decoded;
        }
        const byProject = st.trajectorySummaries?.indexes?.byProject || {};
        for (const [pid, bucket] of Object.entries(byProject)) {
          if (bucket && typeof bucket === 'object' && activeCid in bucket) {
            const proj = projects.find((p) => p && String(p.id) === String(pid));
            if (proj && Array.isArray(proj.folderUris) && proj.folderUris[0]) {
              const decoded = decodeOptFileUriToPath(proj.folderUris[0]);
              if (decoded) return decoded;
            }
          }
        }
      }
      for (const proj of projects) {
        if (proj && Array.isArray(proj.folderUris) && proj.folderUris[0]) {
          const decoded = decodeOptFileUriToPath(proj.folderUris[0]);
          if (decoded) return decoded;
        }
      }
    }
  } catch {}
  try {
    if (typeof ctx.getKnownSidebarProjects === 'function') {
      const known = ctx.getKnownSidebarProjects();
      const first = Array.isArray(known) ? known.find((p) => p && p.folderPath) : null;
      if (first && first.folderPath) return decodeOptFileUriToPath(first.folderPath);
    }
  } catch {}
  return '';
}

function extractProjectSearchQuery(draftText) {
  const text = String(draftText || '').replace(/@@AGYREF_\d+@@/g, ' ');
  const fileHits = text.match(/[A-Za-z0-9_.-]+\.(?:js|ts|tsx|jsx|mjs|cjs|py|go|rs|java|cpp|c|h|css|scss|html|json|md|yml|yaml|toml|sql|sh)/gi);
  if (fileHits && fileHits.length > 0) {
    return Array.from(new Set(fileHits.slice(0, 3))).join(' ').slice(0, 64);
  }
  const tokens = (text.match(/[A-Za-z_][A-Za-z0-9_-]{2,}/g) || []).filter(
    (w) => !/^(the|and|for|with|from|this|that|into|please|help|fix|add|update|change|make)$/i.test(w)
  );
  if (tokens.length > 0) {
    return Array.from(new Set(tokens.slice(0, 4))).join(' ').slice(0, 64);
  }
  return '';
}

async function fetchProjectFilesContextSummary(draftText, outerSignal) {
  const projectAware = Boolean(ctx.state && (ctx.state.promptOptimizerProjectAware ?? false));
  if (
    !projectAware ||
    ctx.hostMode === 'web' ||
    Boolean(window.__AGYPLUS_GATEWAY_ACTIVE__) ||
    !ctx.state?.bridgePort ||
    typeof ctx.bridgeFetch !== 'function'
  ) {
    return '';
  }
  const root = resolveOptimizerWorkspacePath();
  if (!root) return '';
  const query = extractProjectSearchQuery(draftText);

  const localAc = typeof AbortController === 'function' ? new AbortController() : null;
  const timeoutId = localAc ? setTimeout(() => localAc.abort(), 2800) : null;
  const onOuterAbort = () => {
    try {
      localAc?.abort();
    } catch {}
  };
  if (outerSignal) {
    if (outerSignal.aborted) {
      if (timeoutId) clearTimeout(timeoutId);
      return '';
    }
    outerSignal.addEventListener('abort', onOuterAbort, { once: true });
  }

  try {
    const qs = `root=${encodeURIComponent(root)}&q=${encodeURIComponent(query)}`;
    const res = await ctx.bridgeFetch(`/api/host/project-files?${qs}`, {
      method: 'GET',
      ...(localAc ? { signal: localAc.signal } : {})
    });
    if (!res || !res.ok) return '';
    const data = await res.json().catch(() => null);
    if (!data || data.ok === false) return '';
    const rawList = Array.isArray(data.files)
      ? data.files
      : Array.isArray(data.items)
      ? data.items
      : Array.isArray(data.paths)
      ? data.paths
      : [];
    const formatted = rawList
      .slice(0, 18)
      .map((item) => {
        if (typeof item === 'string') return item.trim();
        if (item && typeof item === 'object') {
          const p = String(item.path || item.relativePath || item.file || '').trim();
          const s = String(item.summary || '').trim();
          return p ? (s ? `${p} — ${s.slice(0, 48)}` : p) : '';
        }
        return '';
      })
      .filter(Boolean);
    if (formatted.length === 0) {
      const summaryStr = String(data.summary || '').trim().slice(0, 600);
      return summaryStr ? `<PROJECT_FILES_SUMMARY>\n${summaryStr}\n</PROJECT_FILES_SUMMARY>` : '';
    }
    let body = formatted.join('\n');
    if (body.length > 680) {
      body = `${body.slice(0, 680).trimEnd()}\n...`;
    }
    return `<PROJECT_FILES_SUMMARY>\n${body}\n</PROJECT_FILES_SUMMARY>`;
  } catch {
    return '';
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
    if (outerSignal) outerSignal.removeEventListener('abort', onOuterAbort);
  }
}

async function optimizeViaModelRpcChannel(draftText, contextHint, signal) {
  const useModelRpc = (ctx.state?.promptOptimizerUseModelRpc ?? true) !== false;
  if (
    !useModelRpc ||
    ctx.hostMode === 'web' ||
    Boolean(window.__AGYPLUS_GATEWAY_ACTIVE__) ||
    !ctx.state?.bridgePort ||
    typeof ctx.bridgeFetch !== 'function'
  ) {
    return null;
  }

  const userPrompt = contextHint
    ? `<CONVERSATION_CONTEXT>\n${String(contextHint).slice(0, 1800)}\n</CONVERSATION_CONTEXT>\n\n<DRAFT_TO_OPTIMIZE>\n${draftText}\n</DRAFT_TO_OPTIMIZE>`
    : `<DRAFT_TO_OPTIMIZE>\n${draftText}\n</DRAFT_TO_OPTIMIZE>`;

  try {
    const res = await ctx.bridgeFetch('/api/host/model-response', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: userPrompt,
        systemPrompt: NATIVE_OPTIMIZER_PROMPT_HEADER,
        model: '',
        maxTokens: 2048,
        purpose: 'prompt-optimizer'
      }),
      signal
    });
    if (!res || !res.ok) return null;
    const data = await res.json().catch(() => null);
    if (!data || data.ok === false || data.fallbackRequired) return null;
    const rawReply =
      typeof data.text === 'string'
        ? data.text
        : typeof data.response === 'string'
        ? data.response
        : typeof data.content === 'string'
        ? data.content
        : typeof data.output === 'string'
        ? data.output
        : '';
    const cleaned = cleanOptimizedText(rawReply);
    return cleaned || null;
  } catch (err) {
    if (err && err.name === 'AbortError') throw err;
    return null;
  }
}

async function optimizeViaNativeChannel(draftText, contextHint, signal) {
  const agentService = discoverAgentService();
  if (!agentService) {
    throw new Error(optT('内置模型服务尚未就绪', 'Built-in model service is not ready'));
  }

  const planModel = await resolveFastNativePlanModel(agentService);
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');

  const cascadeId = crypto.randomUUID();
  let provider = null;

  const onAbort = () => {
    try {
      agentService.cancelCascadeInvocation?.({ cascadeId });
    } catch {}
  };
  if (signal) signal.addEventListener('abort', onAbort, { once: true });

  try {
    await agentService.startCascade({
      cascadeId,
      trajectoryType: 23, // Ephemeral hidden background trajectory (never shown in sidebar)
      source: 1,
      signal
    });

    provider = agentService.createAgentStateProviderForConvo(cascadeId, {
      initialStepsSlice: { startIndex: 0 },
      initialGeneratorMetadatasSlice: { startIndex: 0, endIndexExclusive: 0 },
      initialExecutorMetadatasSlice: { startIndex: 0, endIndexExclusive: 0 }
    });

    const completionPromise = new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        reject(new Error(optT('提示词优化响应超时', 'Prompt optimization timed out')));
      }, 28000);

      const cleanupTimer = () => clearTimeout(timeoutId);
      if (signal) {
        signal.addEventListener(
          'abort',
          () => {
            cleanupTimer();
            reject(new DOMException('Aborted', 'AbortError'));
          },
          { once: true }
        );
      }

      let sawActive = false;
      const inspectState = (st) => {
        if (!st) return;
        if (st.status === 2 || st.status === 4) sawActive = true;

        const steps = st.trajectorySlice?.stepsInSlice || [];
        let reply = '';
        for (let i = steps.length - 1; i >= 0; i--) {
          const s = steps[i];
          if (s?.step?.case === 'plannerResponse' && s.step.value?.response) {
            reply = s.step.value.response.trim();
            break;
          }
        }

        const stepErr = st.trajectorySlice?.lastStepError;
        if (stepErr && st.status === 1) {
          cleanupTimer();
          reject(
            new Error(
              stepErr.userErrorMessage ||
                stepErr.shortError ||
                stepErr.fullError ||
                optT('模型生成失败', 'Model generation failed')
            )
          );
          return;
        }

        if ((sawActive || reply) && st.status === 1 && reply) {
          cleanupTimer();
          resolve(reply);
        }
      };

      provider.onDidChange(inspectState);
      inspectState(provider.getState?.());
    });

    const promptBody = contextHint
      ? `${NATIVE_OPTIMIZER_PROMPT_HEADER}\n\n<CONVERSATION_CONTEXT>\n${contextHint}\n</CONVERSATION_CONTEXT>\n\n<DRAFT_TO_OPTIMIZE>\n${draftText}\n</DRAFT_TO_OPTIMIZE>`
      : `${NATIVE_OPTIMIZER_PROMPT_HEADER}\n\n<DRAFT_TO_OPTIMIZE>\n${draftText}\n</DRAFT_TO_OPTIMIZE>`;

    await agentService.sendUserCascadeMessage({
      cascadeId,
      items: [{ chunk: { case: 'text', value: promptBody } }],
      cascadeConfig: {
        plannerConfig: {
          planModel,
          toolConfig: { forceDisableToolCalling: true },
          plannerTypeConfig: { case: 'conversational', value: {} }
        },
        executorConfig: { useCoreDirect: true }
      },
      signal
    });

    const rawReply = await completionPromise;
    const cleaned = cleanOptimizedText(rawReply);
    if (!cleaned) {
      throw new Error(optT('未获取到有效优化结果', 'Empty optimization result'));
    }
    return cleaned;
  } finally {
    if (signal) signal.removeEventListener('abort', onAbort);
    if (provider) {
      try {
        provider.dispose();
      } catch {}
    }
    try {
      await agentService.deleteCascadeTrajectory(cascadeId);
    } catch {}
  }
}

function normalizeRendererApiType(rawType) {
  if (typeof ctx.normalizeOptimizerApiType === 'function') {
    return ctx.normalizeOptimizerApiType(rawType);
  }
  const s = String(rawType || '').trim().toLowerCase();
  if (s === 'openai-responses' || s === 'openai_responses' || s === 'responses') {
    return 'openai-responses';
  }
  if (s === 'anthropic' || s === 'claude') return 'anthropic';
  if (s === 'gemini' || s === 'google') return 'gemini';
  return 'openai';
}

function resolveRendererEndpointUrl(apiType, rawBaseUrl, model) {
  const type = normalizeRendererApiType(apiType);
  const defaultRoots = {
    openai: 'https://api.openai.com/v1',
    'openai-responses': 'https://api.openai.com/v1',
    anthropic: 'https://api.anthropic.com',
    gemini: 'https://generativelanguage.googleapis.com'
  };
  const trimmed = String(rawBaseUrl || defaultRoots[type] || 'https://api.openai.com/v1')
    .trim()
    .replace(/\/+$/, '');
  if (type === 'gemini') {
    const cleanModel =
      String(model || 'gemini-2.5-flash')
        .trim()
        .replace(/^models\//i, '') || 'gemini-2.5-flash';
    const encodedModel = encodeURIComponent(cleanModel);
    if (!trimmed) {
      return `https://generativelanguage.googleapis.com/v1beta/models/${encodedModel}:generateContent`;
    }
    if (/:(?:stream)?generateContent(?:\?.*)?$/i.test(trimmed)) return trimmed;
    try {
      const parsed = new URL(trimmed);
      const p = parsed.pathname.replace(/\/+$/, '');
      if (!p) {
        parsed.pathname = `/v1beta/models/${encodedModel}:generateContent`;
      } else if (/\/models\/[^/]+$/i.test(p)) {
        parsed.pathname = `${p}:generateContent`;
      } else if (/\/models$/i.test(p)) {
        parsed.pathname = `${p}/${encodedModel}:generateContent`;
      } else if (/\/v\d+(?:beta\d*)?$/i.test(p)) {
        parsed.pathname = `${p}/models/${encodedModel}:generateContent`;
      } else {
        parsed.pathname = `${p}/v1beta/models/${encodedModel}:generateContent`;
      }
      return parsed.toString();
    } catch {
      return `${trimmed}/v1beta/models/${encodedModel}:generateContent`;
    }
  }
  if (type === 'anthropic') {
    if (!trimmed) return 'https://api.anthropic.com/v1/messages';
    if (/\/messages(?:\?.*)?$/i.test(trimmed)) return trimmed;
    try {
      const parsed = new URL(trimmed);
      const p = parsed.pathname.replace(/\/+$/, '');
      if (!p) parsed.pathname = '/v1/messages';
      else if (/\/v\d+(?:beta\d*)?$/i.test(p)) parsed.pathname = `${p}/messages`;
      else parsed.pathname = `${p}/v1/messages`;
      return parsed.toString();
    } catch {
      return `${trimmed}/v1/messages`;
    }
  }
  if (type === 'openai-responses') {
    if (!trimmed) return 'https://api.openai.com/v1/responses';
    if (/\/responses(?:\?.*)?$/i.test(trimmed)) return trimmed;
    try {
      const parsed = new URL(trimmed);
      const p = parsed.pathname.replace(/\/+$/, '');
      if (!p) parsed.pathname = '/v1/responses';
      else if (/\/(v\d+(?:beta\d*)?|openai|backend-api\/codex)$/i.test(p)) {
        parsed.pathname = `${p}/responses`;
      } else parsed.pathname = `${p}/v1/responses`;
      return parsed.toString();
    } catch {
      return `${trimmed}/v1/responses`;
    }
  }
  if (!trimmed) return 'https://api.openai.com/v1/chat/completions';
  if (/\/chat\/completions(?:\?.*)?$/i.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    const p = parsed.pathname.replace(/\/+$/, '');
    if (!p) {
      parsed.pathname = '/v1/chat/completions';
      return parsed.toString();
    }
    if (/\/(v\d+(?:beta\d*)?|openai)$/i.test(p)) {
      parsed.pathname = `${p}/chat/completions`;
      return parsed.toString();
    }
    parsed.pathname = `${p}/v1/chat/completions`;
    return parsed.toString();
  } catch {
    return `${trimmed}/chat/completions`;
  }
}

function resolveRendererOptimizerSpec(apiType, rawBaseUrl, apiKey, model, userContent) {
  const type = normalizeRendererApiType(apiType);
  const rawKey = String(apiKey || '').trim().replace(/^Bearer\s+/i, '').trim();
  const defaultModels = {
    openai: 'gpt-4o-mini',
    'openai-responses': 'gpt-4o-mini',
    anthropic: 'claude-haiku-4-5',
    gemini: 'gemini-2.5-flash'
  };
  const resolvedModel = String(model || '').trim() || defaultModels[type] || 'gpt-4o-mini';
  const endpoint = resolveRendererEndpointUrl(type, rawBaseUrl, resolvedModel);
  const headers = { 'Content-Type': 'application/json' };
  if (type === 'anthropic') {
    headers['anthropic-version'] = '2023-06-01';
    if (rawKey) headers['x-api-key'] = rawKey;
    return {
      apiType: type,
      endpoint,
      headers,
      bodyObj: {
        model: resolvedModel,
        max_tokens: 4096,
        temperature: 0.3,
        stream: false,
        system: NATIVE_OPTIMIZER_PROMPT_HEADER,
        messages: [{ role: 'user', content: userContent }]
      }
    };
  }
  if (type === 'gemini') {
    if (rawKey) headers['x-goog-api-key'] = rawKey;
    return {
      apiType: type,
      endpoint,
      headers,
      bodyObj: {
        systemInstruction: { parts: [{ text: NATIVE_OPTIMIZER_PROMPT_HEADER }] },
        contents: [{ role: 'user', parts: [{ text: userContent }] }],
        generationConfig: { temperature: 0.3 }
      }
    };
  }
  if (type === 'openai-responses') {
    if (rawKey) headers.Authorization = `Bearer ${rawKey}`;
    return {
      apiType: type,
      endpoint,
      headers,
      bodyObj: {
        model: resolvedModel,
        instructions: NATIVE_OPTIMIZER_PROMPT_HEADER,
        input: [{ role: 'user', content: [{ type: 'input_text', text: userContent }] }],
        stream: false
      }
    };
  }
  if (rawKey) headers.Authorization = `Bearer ${rawKey}`;
  return {
    apiType: type,
    endpoint,
    headers,
    bodyObj: {
      model: resolvedModel,
      temperature: 0.3,
      stream: false,
      messages: [
        { role: 'system', content: NATIVE_OPTIMIZER_PROMPT_HEADER },
        { role: 'user', content: userContent }
      ]
    }
  };
}

function extractRendererJsonText(type, data) {
  if (!data || typeof data !== 'object') return '';
  if (type === 'anthropic') {
    if (Array.isArray(data.content)) {
      return data.content
        .filter((b) => b && b.type === 'text' && typeof b.text === 'string')
        .map((b) => b.text)
        .join('\n');
    }
    return typeof data.completion === 'string' ? data.completion : '';
  }
  if (type === 'gemini') {
    if (!data.candidates?.length && data.promptFeedback?.blockReason) {
      throw new Error(`Gemini blocked prompt: ${data.promptFeedback.blockReason}`);
    }
    const parts = data.candidates?.[0]?.content?.parts;
    if (Array.isArray(parts)) {
      return parts
        .filter((p) => p && !p.thought && typeof p.text === 'string')
        .map((p) => p.text)
        .join('');
    }
    return '';
  }
  if (type === 'openai-responses') {
    if (typeof data.output_text === 'string' && data.output_text.trim()) {
      return data.output_text;
    }
    if (Array.isArray(data.output)) {
      const chunks = [];
      for (const item of data.output) {
        if (item && typeof item.text === 'string') chunks.push(item.text);
        if (item && Array.isArray(item.content)) {
          for (const part of item.content) {
            if (
              part &&
              (part.type === 'output_text' || part.type === 'text') &&
              typeof part.text === 'string'
            ) {
              chunks.push(part.text);
            }
          }
        }
      }
      if (chunks.length > 0) return chunks.join('');
    }
    return '';
  }
  const msgContent = data.choices?.[0]?.message?.content;
  if (Array.isArray(msgContent)) {
    return msgContent
      .filter((p) => p && p.type !== 'thinking' && typeof p.text === 'string')
      .map((p) => p.text)
      .join('');
  }
  return msgContent ?? data.choices?.[0]?.text ?? '';
}

function extractRendererOptimizerText(apiType, rawBodyText) {
  const type = normalizeRendererApiType(apiType);
  const raw = String(rawBodyText || '');
  try {
    return extractRendererJsonText(type, JSON.parse(raw));
  } catch {
    if (!/^\s*(?:event:|data:)/m.test(raw)) return '';
    const chunks = [];
    for (const line of raw.split(/\r?\n/)) {
      if (!line.startsWith('data:')) continue;
      const payloadStr = line.slice(5).trim();
      if (!payloadStr || payloadStr === '[DONE]') continue;
      try {
        const evt = JSON.parse(payloadStr);
        if (type === 'openai-responses') {
          if (evt.type === 'response.output_text.delta' && typeof evt.delta === 'string') {
            chunks.push(evt.delta);
          } else if (evt.type === 'response.completed' && evt.response && chunks.length === 0) {
            const full = extractRendererJsonText(type, evt.response);
            if (full) chunks.push(full);
          }
        } else if (type === 'anthropic') {
          if (
            evt.type === 'content_block_delta' &&
            evt.delta?.type === 'text_delta' &&
            typeof evt.delta.text === 'string'
          ) {
            chunks.push(evt.delta.text);
          }
        } else if (type === 'gemini') {
          const t = extractRendererJsonText(type, evt);
          if (t) chunks.push(t);
        } else {
          const deltaText = evt.choices?.[0]?.delta?.content ?? evt.choices?.[0]?.text;
          if (typeof deltaText === 'string') chunks.push(deltaText);
        }
      } catch {}
    }
    return chunks.join('');
  }
}

async function optimizeViaCustomChannel(draftText, contextHint, signal) {
  const isGatewayClient = Boolean(window.__AGYPLUS_GATEWAY_ACTIVE__);
  const port = ctx.state.bridgePort || 47835;
  const apiType = isGatewayClient ? '' : normalizeRendererApiType(ctx.state.promptOptimizerApiType);
  const baseUrl = isGatewayClient ? '' : String(ctx.state.promptOptimizerBaseUrl || '').trim();
  const apiKey = isGatewayClient ? '' : String(ctx.state.promptOptimizerApiKey || '').trim();
  const model = isGatewayClient ? '' : String(ctx.state.promptOptimizerModel || '').trim();

  if (!isGatewayClient && !baseUrl) {
    const cfgErr = new Error(
      optT(
        '请先在 AGY+「对话与效率」中配置接口地址',
        'Please configure API Base URL in AGY+ Conversations & Efficiency settings'
      )
    );
    cfgErr.agyplusConfigNeeded = true;
    throw cfgErr;
  }

  let bridgeRes = null;
  try {
    const doFetch =
      typeof ctx.bridgeFetch === 'function'
        ? (opts) => ctx.bridgeFetch('/api/optimize-prompt', opts)
        : (opts) => fetch(`http://127.0.0.1:${port}/api/optimize-prompt`, opts);
    bridgeRes = await doFetch({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: draftText,
        contextHint,
        apiType,
        baseUrl,
        apiKey,
        model
      }),
      signal
    });
  } catch (err) {
    if (err && err.name === 'AbortError') throw err;
    bridgeRes = null;
  }

  if (bridgeRes) {
    let data = null;
    try {
      data = await bridgeRes.json();
    } catch {}
    if (!bridgeRes.ok || !data || !data.ok) {
      const err = new Error(data?.error || `HTTP ${bridgeRes.status}`);
      err.status = Number(data?.status) || bridgeRes.status;
      throw err;
    }
    return data.optimized;
  }

  // Fallback to direct renderer fetch if background bridge is offline
  const userContent = contextHint
    ? `<CONVERSATION_CONTEXT>\n${String(contextHint).slice(0, 1200)}\n</CONVERSATION_CONTEXT>\n\n<DRAFT_TO_OPTIMIZE>\n${draftText}\n</DRAFT_TO_OPTIMIZE>`
    : `<DRAFT_TO_OPTIMIZE>\n${draftText}\n</DRAFT_TO_OPTIMIZE>`;
  const spec = resolveRendererOptimizerSpec(apiType, baseUrl, apiKey, model, userContent);

  const directRes = await fetch(spec.endpoint, {
    method: 'POST',
    headers: spec.headers,
    body: JSON.stringify(spec.bodyObj),
    signal
  });

  const rawBodyText = await directRes.text().catch(() => '');
  let rawJson = null;
  try {
    rawJson = JSON.parse(rawBodyText);
  } catch {}
  if (!directRes.ok) {
    const err = new Error(rawJson?.error?.message || rawJson?.message || `HTTP ${directRes.status}`);
    err.status = directRes.status;
    throw err;
  }
  const cleaned = cleanOptimizedText(extractRendererOptimizerText(spec.apiType, rawBodyText));
  if (!cleaned) {
    throw new Error(optT('未获取到有效优化结果', 'Empty optimization result'));
  }
  return cleaned;
}

function setAttrIfDiff(el, attr, val) {
  if (el.getAttribute(attr) !== val) el.setAttribute(attr, val);
}

function syncBarVisualState(bar, ed) {
  if (!bar || !ed) return;
  const optBtn = bar.querySelector('[data-agyplus-role="prompt-optimize-btn"]');
  const restoreBtn = bar.querySelector('[data-agyplus-role="prompt-restore-btn"]');
  if (!optBtn || !restoreBtn) return;

  const cardEl = ed.closest('.surface-composer-card');
  const isRunning = bar.getAttribute('data-agyplus-running') === 'true';
  const structured = extractStructuredComposerDraft(ed, cardEl);
  const hasDraft = structured.promptDraftText.length > 0;
  const snap = editorSnapshots.get(ed);

  if (!hasDraft && structured.commandChips.length === 0 && snap && !isRunning) {
    editorSnapshots.delete(ed);
  }

  const activeSnap = editorSnapshots.get(ed);
  const showRestore = Boolean(
    activeSnap && hasDraft && !isRunning && structured.signature !== activeSnap.signature
  );
  const nextRestoreDisplay = showRestore ? 'inline-flex' : 'none';
  if (restoreBtn.style.display !== nextRestoreDisplay) {
    restoreBtn.style.display = nextRestoreDisplay;
  }
  const footer = cardEl ? cardEl.querySelector('.agy-composer-footer') : null;
  const isCompact = isOptCompactComposerFooter(cardEl, footer);
  const restoreLabelSpan = restoreBtn.querySelector('span');
  if (restoreLabelSpan) {
    const nextLabelDisplay = isCompact ? 'none' : '';
    if (restoreLabelSpan.style.display !== nextLabelDisplay) {
      restoreLabelSpan.style.display = nextLabelDisplay;
    }
  }
  const nextRestoreCls = isCompact
    ? 'inline-flex items-center justify-center rounded-full w-7 h-7 p-1.5 text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer border-none bg-transparent outline-none select-none'
    : 'inline-flex items-center gap-1 rounded-full px-2 h-7 text-xs text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer border-none bg-transparent outline-none select-none';
  if (restoreBtn.className !== nextRestoreCls) {
    restoreBtn.className = nextRestoreCls;
  }
  const nextRestoreTitle = optT('还原原始文本', 'Restore original prompt');
  applyOptTooltip(restoreBtn, nextRestoreTitle);

  const colorful = isOptimizerColorful();
  if (isRunning) {
    if (optBtn.disabled !== false) optBtn.disabled = false;
    if (optBtn.style.opacity !== '1') optBtn.style.opacity = '1';
    if (optBtn.style.cursor !== 'pointer') optBtn.style.cursor = 'pointer';
    const nextIconKey = `spinner:${colorful ? 'color' : 'mono'}`;
    if (optBtn.getAttribute('data-agyplus-icon-state') !== nextIconKey) {
      optBtn.setAttribute('data-agyplus-icon-state', nextIconKey);
      optBtn.innerHTML = getSpinnerSvg(colorful);
    }
    const runTitle = optT('优化中… 点击取消', 'Optimizing… Click to cancel');
    applyOptTooltip(optBtn, runTitle);
  } else {
    const nextIconKey = `wand:${colorful ? 'color' : 'mono'}`;
    if (optBtn.getAttribute('data-agyplus-icon-state') !== nextIconKey) {
      optBtn.setAttribute('data-agyplus-icon-state', nextIconKey);
      optBtn.innerHTML = getSparkleWandSvg(colorful);
    }
    const nextDisabled = !hasDraft;
    if (optBtn.disabled !== nextDisabled) optBtn.disabled = nextDisabled;
    const nextOpacity = hasDraft ? '1' : '0.38';
    if (optBtn.style.opacity !== nextOpacity) optBtn.style.opacity = nextOpacity;
    const nextCursor = hasDraft ? 'pointer' : 'not-allowed';
    if (optBtn.style.cursor !== nextCursor) optBtn.style.cursor = nextCursor;
    const isMacPlatform = /mac|iphone|ipad|ipod/i.test(
      (typeof navigator !== 'undefined' && (navigator.platform || navigator.userAgent)) || ''
    );
    const hk = isMacPlatform ? '⌥O / ⌘⇧E' : 'Alt+O / Ctrl+Shift+E';
    const idleTitle = hasDraft
      ? optT(`优化提示词 (${hk})`, `Optimize Prompt (${hk})`)
      : optT(`输入内容后优化 (${hk})`, `Type draft to optimize (${hk})`);
    applyOptTooltip(optBtn, idleTitle);
  }
}

ctx.runPromptOptimizationForCard = async function runPromptOptimizationForCard(cardEl) {
  if (!cardEl) return;
  const ed = cardEl.querySelector('[data-lexical-editor="true"]');
  if (!ed) return;
  let bar = cardEl.querySelector(`[data-agyplus-ext="${OPTIMIZER_BAR_ATTR}"]`);
  if (!bar) {
    mountBarOnComposerCard(cardEl);
    bar = cardEl.querySelector(`[data-agyplus-ext="${OPTIMIZER_BAR_ATTR}"]`);
  }
  if (!bar) return;

  // Toggle-cancel if already running on this card
  if (bar.getAttribute('data-agyplus-running') === 'true') {
    if (window.__AGYPLUS_OPT_ABORT__) {
      try {
        window.__AGYPLUS_OPT_ABORT__.abort();
      } catch {}
    }
    return;
  }

  const structured = extractStructuredComposerDraft(ed, cardEl);
  const draftText = structured.promptDraftText;
  if (!draftText) {
    const hasSlashCmd = structured.commandChips.length > 0 || Boolean(structured.rawLeadingSlash);
    showComposerToast(
      cardEl,
      hasSlashCmd
        ? optT('请在指令后输入补充说明', 'Please enter instructions after the slash command')
        : optT('请先输入提示词内容', 'Please enter a prompt to optimize'),
      false
    );
    ed.focus();
    return;
  }

  if (window.__AGYPLUS_OPT_ABORT__) {
    try {
      window.__AGYPLUS_OPT_ABORT__.abort();
    } catch {}
  }

  const lex = ed.__lexicalEditor;
  const savedEditorState = lex && typeof lex.getEditorState === 'function' ? lex.getEditorState() : null;
  const abortCtrl = new AbortController();
  window.__AGYPLUS_OPT_ABORT__ = abortCtrl;

  bar.setAttribute('data-agyplus-running', 'true');
  cardEl.setAttribute('data-agyplus-optimizing', 'true');
  syncBarVisualState(bar, ed);

  try {
    const recentCtx = extractRecentConversationContext();
    const projectFilesSummary = await fetchProjectFilesContextSummary(draftText, abortCtrl.signal);
    if (abortCtrl.signal.aborted) return;
    const combinedContextHint = [recentCtx, projectFilesSummary, structured.referenceLegend]
      .filter(Boolean)
      .join('\n\n');
    const providerMode = ctx.state.promptOptimizerProvider === 'custom' ? 'custom' : 'native';
    let optimized = '';
    if (providerMode === 'custom') {
      optimized = await optimizeViaCustomChannel(draftText, combinedContextHint, abortCtrl.signal);
    } else {
      const rpcOptimized = await optimizeViaModelRpcChannel(
        draftText,
        combinedContextHint,
        abortCtrl.signal
      );
      if (abortCtrl.signal.aborted) return;
      optimized =
        rpcOptimized ||
        (await optimizeViaNativeChannel(draftText, combinedContextHint, abortCtrl.signal));
    }

    if (abortCtrl.signal.aborted) return;

    if (optimized && (optimized !== draftText || structured.commandChips.length > 0)) {
      editorSnapshots.set(ed, {
        rawText: draftText,
        signature: structured.signature,
        editorState: savedEditorState
      });
      writeStructuredComposerContent(ed, {
        text: optimized,
        commandChips: structured.commandChips,
        contextChips: structured.contextChips,
        rawLeadingSlash: structured.rawLeadingSlash
      });
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    const formatted = formatOptimizerError(err);
    showComposerToast(cardEl, formatted.message, true, {
      showConfigAction: formatted.showConfigAction
    });
  } finally {
    if (window.__AGYPLUS_OPT_ABORT__ === abortCtrl) {
      delete window.__AGYPLUS_OPT_ABORT__;
    }
    bar.removeAttribute('data-agyplus-running');
    cardEl.removeAttribute('data-agyplus-optimizing');
    syncBarVisualState(bar, ed);
  }
};

function mountBarOnComposerCard(cardEl) {
  if (!cardEl || isOptCollapsedFloatingCard(cardEl)) {
    if (cardEl && typeof cardEl.querySelectorAll === 'function') {
      cardEl
        .querySelectorAll(`[data-agyplus-ext="${OPTIMIZER_BAR_ATTR}"]`)
        .forEach((el) => el.remove());
    }
    return;
  }
  const ed = cardEl.querySelector('[data-lexical-editor="true"]');
  const footer = cardEl.querySelector('.agy-composer-footer');
  if (!ed || !footer) return;

  const rightGroup = footer.lastElementChild;
  if (!rightGroup) return;

  const isCompact = isOptCompactComposerFooter(cardEl, footer);
  const slot = ensureOptComposerRightSlot(rightGroup, isCompact);
  if (!slot) return;

  let bar = footer.querySelector(`[data-agyplus-ext="${OPTIMIZER_BAR_ATTR}"]`);
  if (bar) {
    if (bar.parentElement !== slot) {
      const snippetsBtn = slot.querySelector('[data-agyplus-ext="prompt-snippets-btn"]');
      if (snippetsBtn) {
        slot.insertBefore(bar, snippetsBtn);
      } else {
        slot.appendChild(bar);
      }
    }
    syncBarVisualState(bar, ed);
    return;
  }

  {
    bar = document.createElement('div');
    bar.setAttribute('data-agyplus-ext', OPTIMIZER_BAR_ATTR);
    bar.setAttribute('translate', 'no');
    bar.className = 'inline-flex items-center gap-0.5 shrink-0';

    const restoreBtn = document.createElement('button');
    restoreBtn.type = 'button';
    restoreBtn.setAttribute('data-agyplus-role', 'prompt-restore-btn');
    restoreBtn.className =
      'inline-flex items-center gap-1 rounded-full px-2 h-7 text-xs text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer border-none bg-transparent outline-none select-none';
    restoreBtn.style.display = 'none';
    restoreBtn.innerHTML = `${RESTORE_UNDO_SVG}<span>${optT('还原', 'Undo')}</span>`;
    restoreBtn.addEventListener('mousedown', (e) => e.preventDefault());
    restoreBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const snap = editorSnapshots.get(ed);
      if (!snap) return;
      const lex = ed.__lexicalEditor;
      if (lex && snap.editorState && typeof lex.setEditorState === 'function') {
        lex.setEditorState(snap.editorState);
        ed.focus();
      } else {
        writeTextToLexicalComposer(ed, snap.rawText);
      }
      editorSnapshots.delete(ed);
      syncBarVisualState(bar, ed);
    });

    const optBtn = document.createElement('button');
    optBtn.type = 'button';
    optBtn.setAttribute('data-agyplus-role', 'prompt-optimize-btn');
    optBtn.className =
      'flex items-center justify-center rounded-full w-7 h-7 p-1.5 text-secondary-foreground hover:text-foreground hover:bg-secondary transition-all border-none bg-transparent outline-none select-none';
    const initColorful = isOptimizerColorful();
    optBtn.setAttribute('data-agyplus-icon-state', `wand:${initColorful ? 'color' : 'mono'}`);
    optBtn.innerHTML = getSparkleWandSvg(initColorful);
    optBtn.addEventListener('mousedown', (e) => e.preventDefault());
    optBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      ctx.runPromptOptimizationForCard(cardEl);
    });

    bar.appendChild(restoreBtn);
    bar.appendChild(optBtn);

    const snippetsBtn = slot.querySelector('[data-agyplus-ext="prompt-snippets-btn"]');
    if (snippetsBtn) {
      slot.insertBefore(bar, snippetsBtn);
    } else {
      slot.appendChild(bar);
    }

    const prevCleanup = editorCleanupFns.get(ed);
    if (typeof prevCleanup === 'function') {
      try {
        prevCleanup();
      } catch {}
    }

    if (!Array.isArray(window.__AGYPLUS_OPT_CLEANUPS__)) {
      window.__AGYPLUS_OPT_CLEANUPS__ = [];
    }

    let syncDebounceTimer = null;
    const scheduleSync = () => {
      if (syncDebounceTimer) clearTimeout(syncDebounceTimer);
      syncDebounceTimer = setTimeout(() => {
        syncDebounceTimer = null;
        if (bar.isConnected && ed.isConnected) {
          syncBarVisualState(bar, ed);
        }
      }, 100);
    };

    const lex = ed.__lexicalEditor;
    if (lex && typeof lex.registerUpdateListener === 'function') {
      const unregisterLex = lex.registerUpdateListener(scheduleSync);
      const cleanup = () => {
        if (syncDebounceTimer) {
          clearTimeout(syncDebounceTimer);
          syncDebounceTimer = null;
        }
        try {
          unregisterLex();
        } catch {}
      };
      editorCleanupFns.set(ed, cleanup);
      window.__AGYPLUS_OPT_CLEANUPS__.push(cleanup);
    } else {
      ed.addEventListener('input', scheduleSync);
      const cleanup = () => {
        if (syncDebounceTimer) {
          clearTimeout(syncDebounceTimer);
          syncDebounceTimer = null;
        }
        ed.removeEventListener('input', scheduleSync);
      };
      editorCleanupFns.set(ed, cleanup);
      window.__AGYPLUS_OPT_CLEANUPS__.push(cleanup);
    }
  }

  syncBarVisualState(bar, ed);
}

ctx.refreshPromptOptimizerLabels = function refreshPromptOptimizerLabels() {
  const cards = document.querySelectorAll('.surface-composer-card');
  for (const card of cards) {
    const ed = card.querySelector('[data-lexical-editor="true"]');
    const bar = card.querySelector(`[data-agyplus-ext="${OPTIMIZER_BAR_ATTR}"]`);
    if (!ed || !bar) continue;
    const restoreSpan = bar.querySelector('[data-agyplus-role="prompt-restore-btn"] span');
    const nextText = optT('还原', 'Undo');
    if (restoreSpan && restoreSpan.textContent !== nextText) {
      restoreSpan.textContent = nextText;
    }
    syncBarVisualState(bar, ed);
  }
};

ctx.ensurePromptOptimizerButtons = function ensurePromptOptimizerButtons() {
  if (ctx.state.nativePreviewMode || ctx.state.promptOptimizerEnabled === false) {
    document
      .querySelectorAll(`[data-agyplus-ext="${OPTIMIZER_BAR_ATTR}"]`)
      .forEach((el) => el.remove());
    return;
  }
  const cards = document.querySelectorAll('.surface-composer-card');
  for (const card of cards) {
    mountBarOnComposerCard(card);
  }
};

ctx.triggerActivePromptOptimizer = function triggerActivePromptOptimizer() {
  if (ctx.state.promptOptimizerEnabled === false) return false;
  const card = resolveOptComposerCard();
  if (!card) return false;
  ctx.runPromptOptimizationForCard(card);
  return true;
};

ctx.restoreActivePromptDraft = function restoreActivePromptDraft(cardEl) {
  const card = resolveOptComposerCard(cardEl);
  if (!card) return false;
  const ed = card.querySelector('[data-lexical-editor="true"]');
  if (!ed) return false;
  const snap = editorSnapshots.get(ed);
  if (!snap) return false;
  const lex = ed.__lexicalEditor;
  if (lex && snap.editorState && typeof lex.setEditorState === 'function') {
    lex.setEditorState(snap.editorState);
    ed.focus();
  } else {
    writeTextToLexicalComposer(ed, snap.rawText);
  }
  editorSnapshots.delete(ed);
  const bar = card.querySelector(`[data-agyplus-ext="${OPTIMIZER_BAR_ATTR}"]`);
  if (bar) syncBarVisualState(bar, ed);
  return true;
};

const isOptMacPlatform = /mac|iphone|ipad|ipod/i.test(
  (typeof navigator !== 'undefined' && (navigator.platform || navigator.userAgent)) || ''
);

const onPromptOptimizerShortcutKeyDown = (e) => {
  if (!e || e.isComposing || e.repeat) return;
  if (ctx.state?.nativePreviewMode) return;
  if (ctx.state?.promptOptimizerEnabled === false) return;
  const modMatch = isOptMacPlatform ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
  if (!modMatch || !e.shiftKey || e.altKey) return;
  if (e.code !== 'KeyE' && String(e.key || '').toLowerCase() !== 'e') return;

  const card = resolveOptComposerCard();
  if (!card) return;
  const ed = card.querySelector('[data-lexical-editor="true"]');
  if (!ed) return;
  const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
  const inComposer = Boolean(activeEl && card.contains(activeEl));
  const inCodeOrTerm = Boolean(
    activeEl &&
      typeof activeEl.closest === 'function' &&
      activeEl.closest('.monaco-editor, .xterm, .terminal')
  );
  if (inCodeOrTerm && !inComposer) return;
  if (!inComposer && !extractComposerDraftText(ed, card)) return;

  e.preventDefault();
  e.stopPropagation();
  ctx.runPromptOptimizationForCard(card);
};

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('keydown', onPromptOptimizerShortcutKeyDown, true);
  window.__AGYPLUS_OPT_SHORTCUT_KEYDOWN__ = onPromptOptimizerShortcutKeyDown;
  window.__AGYPLUS_OPT_CLEANUPS__ = window.__AGYPLUS_OPT_CLEANUPS__ || [];
  window.__AGYPLUS_OPT_CLEANUPS__.push(() => {
    if (window.__AGYPLUS_OPT_SHORTCUT_KEYDOWN__ === onPromptOptimizerShortcutKeyDown) {
      window.removeEventListener('keydown', onPromptOptimizerShortcutKeyDown, true);
      delete window.__AGYPLUS_OPT_SHORTCUT_KEYDOWN__;
    }
  });
}

ctx.extractActiveComposerText = function extractActiveComposerText(cardEl) {
  const card = resolveOptComposerCard(cardEl);
  if (!card) return '';
  const ed = card.querySelector('[data-lexical-editor="true"]');
  if (!ed) return '';
  return extractStructuredComposerDraft(ed, card).promptDraftText;
};

ctx.insertPromptIntoActiveComposer = function insertPromptIntoActiveComposer(
  textToInsert,
  options = {}
) {
  const card = resolveOptComposerCard(options.cardEl);
  if (!card) return false;
  const ed = card.querySelector('[data-lexical-editor="true"]');
  if (!ed) return false;
  const existing = extractStructuredComposerDraft(ed, card);
  let nextText = String(textToInsert || '').trim();
  const commandChips = [...existing.commandChips];
  let rawLeadingSlash = existing.rawLeadingSlash;

  if (options.slashCommand) {
    const cmdName = String(options.slashCommand).replace(/^\//, '');
    const chipJson = resolveRawSlashToChipJson(card, cmdName);
    if (chipJson) {
      if (!commandChips.some((c) => c.label.toLowerCase() === `/${cmdName.toLowerCase()}`)) {
        commandChips.unshift({
          kind: 'command',
          label: `/${cmdName}`,
          json: chipJson
        });
      }
    } else {
      rawLeadingSlash = `/${cmdName}`;
    }
  }

  if (options.append && existing.promptDraftText) {
    nextText = nextText ? `${existing.promptDraftText}\n${nextText}` : existing.promptDraftText;
  } else if (!nextText && existing.promptDraftText) {
    nextText = existing.promptDraftText;
  }

  writeStructuredComposerContent(ed, {
    text: nextText,
    commandChips,
    contextChips: existing.contextChips,
    rawLeadingSlash
  });

  return true;
};

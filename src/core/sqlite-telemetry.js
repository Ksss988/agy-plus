const fs = require('fs');
const os = require('os');
const path = require('path');

const MAX_DB_CACHE_ENTRIES = 128;
const MAX_TOOL_FILE_CACHE_ENTRIES = 600;
const TOOL_ANALYTICS_CACHE_TTL_MS = 15000;
const COMPACTION_CACHE_TTL_MS = 30000;
const DEFAULT_GEN_META_LIMIT = 64;
const TAIL_INITIAL_BYTES = 256 * 1024;
const TAIL_EXPANDED_BYTES = 1024 * 1024;

let cachedSqliteMod = undefined;

function loadNodeSqlite(options = {}) {
  if (options && options._forceDisableSqlite === true) {
    return null;
  }
  if (cachedSqliteMod !== undefined) {
    return cachedSqliteMod;
  }
  try {
    const mod = require('node:sqlite');
    if (mod && typeof mod.DatabaseSync === 'function') {
      cachedSqliteMod = mod;
      return cachedSqliteMod;
    }
  } catch {}
  cachedSqliteMod = null;
  return null;
}

function isNodeSqliteSupported(options = {}) {
  return Boolean(loadNodeSqlite(options));
}

function resolveDefaultAntigravityDir(antigravityDir) {
  if (antigravityDir && typeof antigravityDir === 'string') {
    return path.resolve(antigravityDir);
  }
  return path.join(os.homedir(), '.gemini', 'antigravity');
}

function sanitizeConversationId(rawId) {
  const s = String(rawId || '').trim();
  if (!s || s.length > 128) return '';
  if (/[\\/]|\.\.|\0/.test(s)) return '';
  if (!/^[a-zA-Z0-9._-]+$/.test(s)) return '';
  return s;
}

// ============================================================================
// Lightweight Zero-Dependency Protobuf Wire / Varint Decoder (~110 lines)
// ============================================================================
function readVarint(buf, offset, end) {
  let lo = 0;
  let hi = 0;
  let shift = 0;
  let pos = offset;
  while (pos < end && shift <= 63) {
    const b = buf[pos++];
    if (shift < 28) {
      lo |= (b & 0x7f) << shift;
    } else if (shift === 28) {
      lo |= (b & 0x0f) << 28;
      hi |= (b & 0x70) >>> 4;
    } else {
      hi |= (b & 0x7f) << (shift - 32);
    }
    if ((b & 0x80) === 0) {
      return { value: (hi >>> 0) * 4294967296 + (lo >>> 0), nextPos: pos, ok: true };
    }
    shift += 7;
  }
  return { value: 0, nextPos: end, ok: false };
}

function walkProtoFields(buf, start, end, onField) {
  let pos = start;
  while (pos < end) {
    const tagRes = readVarint(buf, pos, end);
    if (!tagRes.ok) break;
    pos = tagRes.nextPos;
    const wireType = tagRes.value & 7;
    const fieldNum = Math.floor(tagRes.value / 8);
    if (fieldNum <= 0) break;

    if (wireType === 0) {
      const valRes = readVarint(buf, pos, end);
      if (!valRes.ok) break;
      pos = valRes.nextPos;
      onField(fieldNum, 0, valRes.value, null);
    } else if (wireType === 1) {
      if (pos + 8 > end) break;
      onField(fieldNum, 1, 0, buf.subarray(pos, pos + 8));
      pos += 8;
    } else if (wireType === 2) {
      const lenRes = readVarint(buf, pos, end);
      if (!lenRes.ok) break;
      pos = lenRes.nextPos;
      const len = lenRes.value;
      if (len < 0 || pos + len > end) break;
      onField(fieldNum, 2, len, buf.subarray(pos, pos + len));
      pos += len;
    } else if (wireType === 5) {
      if (pos + 4 > end) break;
      onField(fieldNum, 5, 0, buf.subarray(pos, pos + 4));
      pos += 4;
    } else {
      break;
    }
  }
}

function decodeUtf8(slice) {
  if (!slice || slice.length === 0) return '';
  return Buffer.from(slice.buffer, slice.byteOffset, slice.byteLength).toString('utf8');
}

function decodeProtoDuration(slice) {
  let seconds = 0;
  let nanos = 0;
  if (!slice || slice.length === 0) return { seconds: 0, nanos: 0, sec: 0 };
  walkProtoFields(slice, 0, slice.length, (fieldNum, wireType, val) => {
    if (wireType !== 0) return;
    if (fieldNum === 1) seconds = val;
    else if (fieldNum === 2) nanos = val;
  });
  const sec = Math.max(0, Math.round((seconds + nanos / 1e9) * 10000) / 10000);
  return { seconds, nanos, sec };
}

function decodeModelUsage(slice) {
  const usage = {
    modelEnum: 0,
    inputTokens: 0,
    outputTokens: 0,
    cacheWriteTokens: 0,
    cacheReadTokens: 0,
    thinkingOutputTokens: 0,
    responseOutputTokens: 0,
    apiProvider: 0,
    messageId: '',
    responseId: '',
    serverRequestId: ''
  };
  if (!slice || slice.length === 0) return usage;
  walkProtoFields(slice, 0, slice.length, (fieldNum, wireType, val, bytes) => {
    if (wireType === 0) {
      if (fieldNum === 1) usage.modelEnum = val;
      else if (fieldNum === 2) usage.inputTokens = val;
      else if (fieldNum === 3) usage.outputTokens = val;
      else if (fieldNum === 4) usage.cacheWriteTokens = val;
      else if (fieldNum === 5) usage.cacheReadTokens = val;
      else if (fieldNum === 6) usage.apiProvider = val;
      else if (fieldNum === 9) usage.thinkingOutputTokens = val;
      else if (fieldNum === 10) usage.responseOutputTokens = val;
    } else if (wireType === 2 && bytes) {
      if (fieldNum === 7) usage.responseId = decodeUtf8(bytes);
      else if (fieldNum === 11) usage.messageId = decodeUtf8(bytes);
      else if (fieldNum === 12) usage.serverRequestId = decodeUtf8(bytes);
    }
  });
  if (!usage.messageId && usage.responseId) {
    usage.messageId = usage.responseId;
  }
  if (usage.outputTokens === 0 && (usage.thinkingOutputTokens > 0 || usage.responseOutputTokens > 0)) {
    usage.outputTokens = usage.thinkingOutputTokens + usage.responseOutputTokens;
  }
  if (usage.responseOutputTokens === 0 && usage.outputTokens > usage.thinkingOutputTokens) {
    usage.responseOutputTokens = Math.max(0, usage.outputTokens - usage.thinkingOutputTokens);
  }
  return usage;
}

function decodeContextWindowMetadata(slice) {
  const meta = { estimatedTokensUsed: 0, maxContextTokens: 0 };
  if (!slice || slice.length === 0) return meta;
  let foundNested = false;
  let directEst = 0;
  let directMax = 0;
  walkProtoFields(slice, 0, slice.length, (fieldNum, wireType, val, bytes) => {
    if (fieldNum === 10 && wireType === 2 && bytes) {
      foundNested = true;
      walkProtoFields(bytes, 0, bytes.length, (subField, subWire, subVal) => {
        if (subWire !== 0) return;
        if (subField === 1) meta.estimatedTokensUsed = subVal;
        else if (subField === 4) meta.maxContextTokens = subVal;
      });
    } else if (wireType === 0) {
      if (fieldNum === 1) directEst = val;
      else if (fieldNum === 4) directMax = val;
    }
  });
  if (!foundNested) {
    meta.estimatedTokensUsed = directEst;
    meta.maxContextTokens = directMax;
  }
  return meta;
}

function decodeChatModel(slice) {
  const chatModel = {
    modelEnum: 0,
    usage: null,
    contextWindowMetadata: { estimatedTokensUsed: 0, maxContextTokens: 0 },
    streamingDuration: { seconds: 0, nanos: 0, sec: 0 },
    streamingDurationSec: 0,
    timeToFirstToken: { seconds: 0, nanos: 0, sec: 0 },
    timeToFirstTokenSec: 0,
    responseModel: '',
    modelDisplayName: '',
    modelEnumName: '',
    metadata: {}
  };
  if (!slice || slice.length === 0) return chatModel;

  let lastRetryUsage = null;
  walkProtoFields(slice, 0, slice.length, (fieldNum, wireType, val, bytes) => {
    if (fieldNum === 3 && wireType === 0) {
      chatModel.modelEnum = val;
    } else if (fieldNum === 4 && wireType === 2 && bytes) {
      chatModel.usage = decodeModelUsage(bytes);
    } else if (fieldNum === 9 && wireType === 2 && bytes) {
      chatModel.contextWindowMetadata = decodeContextWindowMetadata(bytes);
    } else if (fieldNum === 11 && wireType === 2 && bytes) {
      const d = decodeProtoDuration(bytes);
      chatModel.streamingDuration = d;
      chatModel.streamingDurationSec = d.sec;
    } else if (fieldNum === 12 && wireType === 2 && bytes) {
      const d = decodeProtoDuration(bytes);
      chatModel.timeToFirstToken = d;
      chatModel.timeToFirstTokenSec = d.sec;
    } else if (fieldNum === 17 && wireType === 2 && bytes) {
      walkProtoFields(bytes, 0, bytes.length, (rf, rw, _rv, rb) => {
        if (rf === 2 && rw === 2 && rb) {
          lastRetryUsage = decodeModelUsage(rb);
        }
      });
    } else if (fieldNum === 19 && wireType === 2 && bytes) {
      chatModel.responseModel = decodeUtf8(bytes).trim();
    } else if (fieldNum === 20 && wireType === 2 && bytes) {
      let k = '';
      let v = '';
      walkProtoFields(bytes, 0, bytes.length, (mf, mw, _mv, mb) => {
        if (mw !== 2 || !mb) return;
        if (mf === 1) k = decodeUtf8(mb);
        else if (mf === 2) v = decodeUtf8(mb);
      });
      if (k) {
        chatModel.metadata[k] = v;
        if (k === 'model_enum' && v) chatModel.modelEnumName = v;
      }
    } else if (fieldNum === 21 && wireType === 2 && bytes) {
      chatModel.modelDisplayName = decodeUtf8(bytes).trim();
    }
  });

  if (!chatModel.usage) {
    chatModel.usage = lastRetryUsage || decodeModelUsage(null);
  }
  if (!chatModel.modelEnum && chatModel.usage.modelEnum) {
    chatModel.modelEnum = chatModel.usage.modelEnum;
  }
  if (!chatModel.modelEnumName && chatModel.modelEnum >= 1000 && chatModel.modelEnum < 2000) {
    chatModel.modelEnumName = `MODEL_PLACEHOLDER_M${chatModel.modelEnum - 1000}`;
  }
  return chatModel;
}

function decodeGenMetadata(rawBytes) {
  const result = {
    executionId: '',
    chatModel: decodeChatModel(null)
  };
  if (!rawBytes || typeof rawBytes.length !== 'number' || rawBytes.length === 0) {
    return result;
  }
  const buf = Buffer.isBuffer(rawBytes)
    ? rawBytes
    : new Uint8Array(rawBytes.buffer, rawBytes.byteOffset, rawBytes.byteLength);

  walkProtoFields(buf, 0, buf.length, (fieldNum, wireType, _val, bytes) => {
    if (wireType !== 2 || !bytes) return;
    if (fieldNum === 1) {
      result.chatModel = decodeChatModel(bytes);
    } else if (fieldNum === 4) {
      result.executionId = decodeUtf8(bytes).trim();
    }
  });
  return result;
}

// ============================================================================
// LRU Cache (keyed by .db + .db-wal size:mtimeMs composite fingerprint)
// ============================================================================
const dbTelemetryLru = new Map();

function getLru(map, key) {
  if (!map.has(key)) return undefined;
  const val = map.get(key);
  map.delete(key);
  map.set(key, val);
  return val;
}

function setLru(map, key, val, maxEntries) {
  if (map.has(key)) {
    map.delete(key);
  } else if (map.size >= maxEntries) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
  map.set(key, val);
}

function safeFileStat(filePath) {
  try {
    const st = fs.statSync(filePath);
    if (st.isFile()) {
      return { exists: true, size: st.size || 0, mtimeMs: Math.round(st.mtimeMs || 0) };
    }
  } catch {}
  return { exists: false, size: 0, mtimeMs: 0 };
}

function computeDbFingerprint(dbPath) {
  const mainSt = safeFileStat(dbPath);
  const walSt = safeFileStat(`${dbPath}-wal`);
  return {
    exists: mainSt.exists,
    fingerprint: `${mainSt.size}:${mainSt.mtimeMs}|${walSt.size}:${walSt.mtimeMs}`
  };
}

function extractWorkspaceUriFromBlob(rawBytes) {
  if (!rawBytes || rawBytes.length === 0) return '';
  const buf = Buffer.isBuffer(rawBytes)
    ? rawBytes
    : new Uint8Array(rawBytes.buffer, rawBytes.byteOffset, rawBytes.byteLength);

  // First try exact protobuf length-delimited string extraction (avoids trailing wire tag bytes)
  let foundUri = '';
  const scanProtoForUri = (slice, depth) => {
    if (foundUri || depth > 3 || !slice || slice.length < 8) return;
    walkProtoFields(slice, 0, slice.length, (_f, w, len, bytes) => {
      if (foundUri || w !== 2 || !bytes || len < 8) return;
      if (len <= 512 && bytes[0] === 0x66 && bytes[1] === 0x69 && bytes[2] === 0x6c && bytes[3] === 0x65) {
        const s = decodeUtf8(bytes);
        if (/^file:\/\/\//i.test(s)) {
          foundUri = s.trim();
          return;
        }
      }
      if (depth < 3 && len >= 10) {
        scanProtoForUri(bytes, depth + 1);
      }
    });
  };
  scanProtoForUri(buf, 0);
  if (foundUri) return foundUri;

  // Fallback regex on raw bytes (file:/// URIs percent-encode spaces, so stop at whitespace/control/delimiters)
  const sliceLen = Math.min(buf.length, 8192);
  const text = Buffer.from(buf.buffer, buf.byteOffset, sliceLen).toString('utf8');
  const match = text.match(/file:\/\/\/[^\s\x00-\x1f"'<>\\]{2,260}/i);
  return match ? match[0] : '';
}

function deriveProjectNameFromUriOrPath(rawUriOrPath) {
  const s = String(rawUriOrPath || '').trim();
  if (!s) return '';
  let local = s;
  if (/^file:\/\//i.test(local)) {
    try {
      local = decodeURIComponent(local.replace(/^file:\/\//i, ''));
      if (/^\/[a-zA-Z]:/.test(local)) local = local.slice(1);
    } catch {
      local = local.replace(/^file:\/\/\/?/i, '');
    }
  }
  local = local.replace(/[\\/]+$/, '');
  const base = path.basename(local);
  return base && base !== '.' && base !== '..' ? base : '';
}

function extractParentUuidFromBlob(rawBytes) {
  if (!rawBytes || rawBytes.length === 0) return '';
  const sliceLen = Math.min(rawBytes.length, 4096);
  const text = Buffer.from(rawBytes.buffer, rawBytes.byteOffset, sliceLen).toString('utf8');
  const m = text.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
  return m ? m[0].toLowerCase() : '';
}

function aggregateTelemetryEntries(entries, meta = {}) {
  let inputTokens = 0;
  let outputTokens = 0;
  let cacheReadTokens = 0;
  let cacheWriteTokens = 0;
  let thinkingOutputTokens = 0;
  let responseOutputTokens = 0;
  let streamingSum = 0;
  let streamingCount = 0;
  let ttftSum = 0;
  let ttftCount = 0;

  let responseModel = '';
  let modelDisplayName = '';
  let modelEnumName = '';
  let parentCascadeId = meta.parentCascadeId || '';
  let rootCascadeId = meta.rootCascadeId || '';
  let contextWindow = { estimatedTokensUsed: 0, maxContextTokens: 0, utilizationPct: 0 };
  let billingSource = 'subscription';

  // Entries are ordered newest-first (idx DESC)
  for (const item of entries) {
    const cm = item.chatModel || item;
    const u = cm.usage || {};
    inputTokens += Number(u.inputTokens || 0);
    outputTokens += Number(u.outputTokens || 0);
    cacheReadTokens += Number(u.cacheReadTokens || 0);
    cacheWriteTokens += Number(u.cacheWriteTokens || 0);
    thinkingOutputTokens += Number(u.thinkingOutputTokens || 0);
    responseOutputTokens += Number(u.responseOutputTokens || 0);

    const sSec = Number(cm.streamingDurationSec || 0);
    if (sSec > 0) {
      streamingSum += sSec;
      streamingCount += 1;
    }
    const tSec = Number(cm.timeToFirstTokenSec || 0);
    if (tSec > 0) {
      ttftSum += tSec;
      ttftCount += 1;
    }

    if (!responseModel && cm.responseModel) responseModel = cm.responseModel;
    if (!modelDisplayName && cm.modelDisplayName) modelDisplayName = cm.modelDisplayName;
    if (!modelEnumName && cm.modelEnumName) modelEnumName = cm.modelEnumName;
    if (!parentCascadeId && cm.metadata?.parent_cascade_id) {
      parentCascadeId = String(cm.metadata.parent_cascade_id).toLowerCase();
    }
    if (!rootCascadeId && cm.metadata?.root_cascade_id) {
      rootCascadeId = String(cm.metadata.root_cascade_id).toLowerCase();
    }
    if (
      cm.metadata?.auth_mode === 'api_key' ||
      cm.metadata?.personal_api_key_used === 'true'
    ) {
      billingSource = 'personal_api_key';
    }
    const cw = cm.contextWindowMetadata;
    if (
      contextWindow.estimatedTokensUsed === 0 &&
      cw &&
      (cw.estimatedTokensUsed > 0 || cw.maxContextTokens > 0)
    ) {
      const est = Number(cw.estimatedTokensUsed || 0);
      const max = Number(cw.maxContextTokens || 0);
      contextWindow = {
        estimatedTokensUsed: est,
        maxContextTokens: max,
        utilizationPct: max > 0 ? Math.round((est / max) * 10000) / 100 : 0
      };
    }
  }

  const totalTokens = inputTokens + cacheWriteTokens + cacheReadTokens + outputTokens;
  return {
    responseModel,
    modelDisplayName,
    modelEnumName,
    parentCascadeId,
    rootCascadeId,
    billingSource,
    contextWindow,
    latest: entries.length > 0 ? entries[0] : null,
    totals: {
      inputTokens,
      outputTokens,
      cacheReadTokens,
      cacheWriteTokens,
      thinkingOutputTokens,
      responseOutputTokens,
      totalTokens,
      callCount: entries.length,
      avgStreamingSec: streamingCount > 0 ? Math.round((streamingSum / streamingCount) * 1000) / 1000 : 0,
      avgTtftSec: ttftCount > 0 ? Math.round((ttftSum / ttftCount) * 1000) / 1000 : 0
    }
  };
}

function readTailChunkUtf8(filePath, maxBytes) {
  const st = fs.statSync(filePath);
  const fileSize = st.size || 0;
  if (fileSize <= 0) return { text: '', truncatedHead: false, fileSize: 0 };
  const readLen = Math.min(fileSize, maxBytes);
  const offset = Math.max(0, fileSize - readLen);
  const buf = Buffer.alloc(readLen);
  const fd = fs.openSync(filePath, 'r');
  try {
    fs.readSync(fd, buf, 0, readLen, offset);
  } finally {
    fs.closeSync(fd);
  }
  let text = buf.toString('utf8');
  if (offset > 0) {
    const firstNl = text.indexOf('\n');
    text = firstNl >= 0 ? text.slice(firstNl + 1) : '';
  }
  return { text, truncatedHead: offset > 0, fileSize };
}

function parseTranscriptTailToEntries(text, limit) {
  const lines = String(text || '').split(/\r?\n/);
  const entries = [];
  let parentCascadeId = '';
  let billingSource = 'subscription';
  let workspaceHint = '';

  for (let i = lines.length - 1; i >= 0 && entries.length < limit; i -= 1) {
    const line = lines[i].trim();
    if (!line || line[0] !== '{') continue;
    let ev = null;
    try {
      ev = JSON.parse(line);
    } catch {
      continue;
    }

    if (!parentCascadeId) {
      const pf =
        ev.forkedFromCascadeId ||
        ev.forked_from_cascade_id ||
        ev.parentCascadeId ||
        ev.parent_cascade_id ||
        '';
      if (pf && typeof pf === 'string') parentCascadeId = pf.trim().toLowerCase();
    }
    if (
      ev.authMode === 'api_key' ||
      ev.auth_mode === 'api_key' ||
      ev.personalApiKeyUsed === true ||
      ev.personal_api_key_used === true
    ) {
      billingSource = 'personal_api_key';
    }
    if (!workspaceHint && (ev.workspaceUri || ev.workspacePath || ev.cwd)) {
      workspaceHint = String(ev.workspaceUri || ev.workspacePath || ev.cwd);
    }

    const uObj = ev.chatModel?.usage || ev.usage || null;
    const inTok = Math.max(0, Number(ev.input_tokens ?? uObj?.inputTokens ?? uObj?.input_tokens ?? 0) || 0);
    const cwTok = Math.max(
      0,
      Number(
        ev.cache_write_tokens ??
          ev.cache_creation_input_tokens ??
          uObj?.cacheWriteTokens ??
          uObj?.cache_write_tokens ??
          0
      ) || 0
    );
    const crTok = Math.max(
      0,
      Number(ev.cache_read_tokens ?? uObj?.cacheReadTokens ?? uObj?.cache_read_tokens ?? 0) || 0
    );
    const outTok = Math.max(
      0,
      Number(ev.output_tokens ?? uObj?.outputTokens ?? uObj?.output_tokens ?? 0) || 0
    );
    const thTok = Math.max(
      0,
      Number(
        ev.thinking_output_tokens ??
          uObj?.thinkingOutputTokens ??
          uObj?.thinking_output_tokens ??
          0
      ) || 0
    );
    const respTok = Math.max(
      0,
      Number(
        ev.response_output_tokens ??
          uObj?.responseOutputTokens ??
          uObj?.response_output_tokens ??
          Math.max(0, outTok - thTok)
      ) || 0
    );

    if (inTok + cwTok + crTok + outTok <= 0) continue;

    const responseModel = String(
      ev.chatModel?.responseModel || ev.response_model || ev.model || ''
    ).trim();
    const modelDisplayName = String(
      ev.chatModel?.modelDisplayName || ev.modelDisplayName || ''
    ).trim();
    const estCtx = inTok + cwTok + crTok;

    entries.push({
      idx: Number.isFinite(Number(ev.step_index)) ? Number(ev.step_index) : i,
      executionId: String(ev.executionId || ev.execution_id || ''),
      chatModel: {
        modelEnum: 0,
        responseModel,
        modelDisplayName,
        modelEnumName: '',
        usage: {
          modelEnum: 0,
          inputTokens: inTok,
          outputTokens: outTok,
          cacheWriteTokens: cwTok,
          cacheReadTokens: crTok,
          thinkingOutputTokens: thTok,
          responseOutputTokens: respTok,
          apiProvider: 0,
          messageId: String(ev.messageId || ev.message_id || ev.responseId || ev.callId || ''),
          responseId: String(ev.responseId || ''),
          serverRequestId: ''
        },
        contextWindowMetadata: {
          estimatedTokensUsed: estCtx,
          maxContextTokens: Number(
            ev.chatModel?.contextWindowMetadata?.maxContextTokens || ev.max_context_tokens || 0
          )
        },
        streamingDuration: { seconds: 0, nanos: 0, sec: 0 },
        streamingDurationSec: 0,
        timeToFirstToken: { seconds: 0, nanos: 0, sec: 0 },
        timeToFirstTokenSec: 0,
        metadata: {}
      },
      createdAt: String(ev.created_at || ev.timestamp || '')
    });
  }

  return { entries, parentCascadeId, billingSource, workspaceHint };
}

function readTranscriptFallbackTelemetry(conversationId, agyRoot, limit, sqliteSupported) {
  const transcriptPath = path.join(
    agyRoot,
    'brain',
    conversationId,
    '.system_generated',
    'logs',
    'transcript.jsonl'
  );
  const st = safeFileStat(transcriptPath);
  if (!st.exists || st.size <= 0) {
    return {
      ok: false,
      supported: sqliteSupported,
      source: 'none',
      conversationId,
      fingerprint: '',
      cached: false,
      rowCount: 0,
      responseModel: '',
      modelDisplayName: '',
      modelEnumName: '',
      parentCascadeId: '',
      rootCascadeId: '',
      workspaceUri: '',
      projectName: '',
      billingSource: 'subscription',
      contextWindow: { estimatedTokensUsed: 0, maxContextTokens: 0, utilizationPct: 0 },
      latest: null,
      totals: {
        inputTokens: 0,
        outputTokens: 0,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        thinkingOutputTokens: 0,
        responseOutputTokens: 0,
        totalTokens: 0,
        callCount: 0,
        avgStreamingSec: 0,
        avgTtftSec: 0
      },
      entries: []
    };
  }

  const fingerprint = `transcript:${st.size}:${st.mtimeMs}|lim:${limit}`;
  const cacheKey = `tx|${transcriptPath}|${limit}`;
  const cached = getLru(dbTelemetryLru, cacheKey);
  if (cached && cached.fingerprint === fingerprint && cached.supported === sqliteSupported) {
    return { ...cached.data, cached: true };
  }

  let tailReadBytes = TAIL_INITIAL_BYTES;
  let parsed = { entries: [], parentCascadeId: '', billingSource: 'subscription', workspaceHint: '' };
  try {
    const chunk1 = readTailChunkUtf8(transcriptPath, TAIL_INITIAL_BYTES);
    parsed = parseTranscriptTailToEntries(chunk1.text, limit);
    if (parsed.entries.length === 0 && chunk1.fileSize > TAIL_INITIAL_BYTES) {
      tailReadBytes = TAIL_EXPANDED_BYTES;
      const chunk2 = readTailChunkUtf8(transcriptPath, TAIL_EXPANDED_BYTES);
      parsed = parseTranscriptTailToEntries(chunk2.text, limit);
    }
  } catch {
    parsed = { entries: [], parentCascadeId: '', billingSource: 'subscription', workspaceHint: '' };
  }

  const agg = aggregateTelemetryEntries(parsed.entries, {
    parentCascadeId: parsed.parentCascadeId
  });
  const result = {
    ok: parsed.entries.length > 0,
    supported: sqliteSupported,
    source: 'transcript_fallback',
    conversationId,
    fingerprint,
    tailBytesRead: tailReadBytes,
    cached: false,
    rowCount: parsed.entries.length,
    responseModel: agg.responseModel,
    modelDisplayName: agg.modelDisplayName,
    modelEnumName: agg.modelEnumName,
    parentCascadeId: agg.parentCascadeId || parsed.parentCascadeId,
    rootCascadeId: agg.rootCascadeId,
    workspaceUri: parsed.workspaceHint,
    projectName: deriveProjectNameFromUriOrPath(parsed.workspaceHint),
    billingSource:
      parsed.billingSource === 'personal_api_key' ? 'personal_api_key' : agg.billingSource,
    contextWindow: agg.contextWindow,
    latest: agg.latest,
    totals: agg.totals,
    entries: parsed.entries
  };

  setLru(dbTelemetryLru, cacheKey, { fingerprint, supported: sqliteSupported, data: result }, MAX_DB_CACHE_ENTRIES);
  return result;
}

function readConversationDbTelemetry(conversationId, options = {}) {
  const cleanId = sanitizeConversationId(conversationId);
  const sqliteMod = loadNodeSqlite(options);
  const sqliteSupported = Boolean(sqliteMod);
  if (!cleanId) {
    return {
      ok: false,
      supported: sqliteSupported,
      source: 'none',
      conversationId: '',
      error: 'Invalid conversationId',
      cached: false,
      rowCount: 0,
      entries: []
    };
  }

  const agyRoot = resolveDefaultAntigravityDir(options.antigravityDir);
  const limit = Math.max(1, Math.min(256, Number(options.limit) || DEFAULT_GEN_META_LIMIT));
  const timeoutMs = Math.max(100, Math.min(5000, Number(options.timeoutMs) || 1200));
  const dbPath = path.join(agyRoot, 'conversations', `${cleanId}.db`);

  if (!sqliteMod) {
    return readTranscriptFallbackTelemetry(cleanId, agyRoot, limit, false);
  }

  const fpInfo = computeDbFingerprint(dbPath);
  if (!fpInfo.exists) {
    return readTranscriptFallbackTelemetry(cleanId, agyRoot, limit, true);
  }

  const cacheKey = `db|${dbPath}|${limit}`;
  if (!options.bypassCache) {
    const cached = getLru(dbTelemetryLru, cacheKey);
    if (cached && cached.fingerprint === fpInfo.fingerprint) {
      return { ...cached.data, cached: true };
    }
  }

  let db = null;
  try {
    db = new sqliteMod.DatabaseSync(dbPath, { readOnly: true, timeout: timeoutMs });
    const rows = db
      .prepare('SELECT idx, data FROM gen_metadata ORDER BY idx DESC LIMIT ?')
      .all(limit);

    let workspaceUri = '';
    let parentFromRef = '';
    try {
      const metaRow = db.prepare('SELECT data FROM trajectory_metadata_blob LIMIT 1').get();
      if (metaRow && metaRow.data) {
        workspaceUri = extractWorkspaceUriFromBlob(metaRow.data);
      }
    } catch {}
    try {
      const refRow = db.prepare('SELECT data FROM parent_references LIMIT 1').get();
      if (refRow && refRow.data) {
        parentFromRef = extractParentUuidFromBlob(refRow.data);
      }
    } catch {}

    const entries = [];
    for (const row of rows) {
      if (!row || !row.data) continue;
      const decoded = decodeGenMetadata(row.data);
      entries.push({
        idx: Number(row.idx) || 0,
        executionId: decoded.executionId,
        chatModel: decoded.chatModel
      });
    }

    const agg = aggregateTelemetryEntries(entries, {
      parentCascadeId: parentFromRef
    });
    const result = {
      ok: true,
      supported: true,
      source: 'sqlite',
      conversationId: cleanId,
      fingerprint: fpInfo.fingerprint,
      cached: false,
      rowCount: entries.length,
      responseModel: agg.responseModel,
      modelDisplayName: agg.modelDisplayName,
      modelEnumName: agg.modelEnumName,
      parentCascadeId: agg.parentCascadeId,
      rootCascadeId: agg.rootCascadeId,
      workspaceUri,
      projectName: deriveProjectNameFromUriOrPath(workspaceUri),
      billingSource: agg.billingSource,
      contextWindow: agg.contextWindow,
      latest: agg.latest,
      totals: agg.totals,
      entries
    };

    setLru(dbTelemetryLru, cacheKey, { fingerprint: fpInfo.fingerprint, data: result }, MAX_DB_CACHE_ENTRIES);
    return result;
  } catch {
    return readTranscriptFallbackTelemetry(cleanId, agyRoot, limit, sqliteSupported);
  } finally {
    try {
      if (db) db.close();
    } catch {}
  }
}

// ============================================================================
// Compaction Observations Learner (from CHECKPOINT events in transcript.jsonl)
// ============================================================================
function normalizeCompactionModelKey(rawModel) {
  const s = String(rawModel || '').trim().toLowerCase();
  if (!s) return 'unknown';
  if (/opus[\s_-]*5[._-]?5|m40[0-2]\b/.test(s)) return 'claude-opus-5-5';
  if (/sonnet[\s_-]*5[._-]?5|m40[3-5]\b/.test(s)) return 'claude-sonnet-5-5';
  if (/opus[\s_-]*4[._-]?[56]|m26\b/.test(s)) return 'claude-opus-4-6';
  if (s.includes('opus')) return 'claude-opus-4';
  if (s.includes('sonnet') || /m35\b/.test(s)) return 'claude-sonnet-4';
  if (s.includes('haiku')) return 'claude-haiku';
  if (/neon|m53[2-7]\b/.test(s)) return 'gemini-4-neon';
  if (/carbon|m(?:427|437|438|667)\b/.test(s)) return 'gemini-4-carbon';
  if (/argon|m(?:41[7-9]|681)\b/.test(s)) return 'gemini-4-argon';
  if (/hydrogen|m52[5-9]\b/.test(s)) return 'gemini-4-hydrogen';
  if (/3[._-]1[\s_-]*pro|3[\s_-]*pro|m3[67]\b/.test(s)) return 'gemini-3.1-pro';
  if (/3(?:[._-]\d+)?[\s_-]*flash|m(?:18|47|31[89]|320)\b/.test(s)) return 'gemini-3-flash';
  if (s.includes('flash')) return 'gemini-2.5-flash';
  if (s.includes('gemini')) return 'gemini-3.1-pro';
  if (s.includes('gpt-oss') || s.includes('120b') || /m12\b/.test(s)) return 'gpt-oss-120b';
  return s.replace(/\s+/g, '-').slice(0, 48);
}

function computePercentile(sortedNums, p) {
  if (!Array.isArray(sortedNums) || sortedNums.length === 0) return 0;
  if (sortedNums.length === 1) return sortedNums[0];
  const idx = (sortedNums.length - 1) * Math.max(0, Math.min(1, p));
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sortedNums[lo];
  const frac = idx - lo;
  return Math.round(sortedNums[lo] + (sortedNums[hi] - sortedNums[lo]) * frac);
}

function summarizeTokenDistribution(values, growthRates) {
  const sorted = [...values].filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
  const sortedGrowth = [...(growthRates || [])]
    .filter((v) => Number.isFinite(v) && v > 0)
    .sort((a, b) => a - b);
  if (sorted.length === 0) {
    return {
      sampleCount: 0,
      medianTokens: 0,
      p25Tokens: 0,
      p75Tokens: 0,
      minTokens: 0,
      maxTokens: 0,
      medianTokensPerTurn: 0
    };
  }
  return {
    sampleCount: sorted.length,
    medianTokens: computePercentile(sorted, 0.5),
    p25Tokens: computePercentile(sorted, 0.25),
    p75Tokens: computePercentile(sorted, 0.75),
    minTokens: sorted[0],
    maxTokens: sorted[sorted.length - 1],
    medianTokensPerTurn: sortedGrowth.length > 0 ? computePercentile(sortedGrowth, 0.5) : 0
  };
}

function discoverRecentBrainTranscripts(agyRoot, maxFiles, maxAgeDays) {
  const brainDir = path.join(agyRoot, 'brain');
  if (!fs.existsSync(brainDir)) return [];
  const cutoffMs = maxAgeDays > 0 ? Date.now() - maxAgeDays * 86400000 : 0;
  const list = [];
  try {
    const entries = fs.readdirSync(brainDir, { withFileTypes: true });
    for (const item of entries) {
      if (!item.isDirectory()) continue;
      const filePath = path.join(brainDir, item.name, '.system_generated', 'logs', 'transcript.jsonl');
      const st = safeFileStat(filePath);
      if (!st.exists || st.size <= 0) continue;
      if (cutoffMs > 0 && st.mtimeMs < cutoffMs) continue;
      list.push({
        conversationId: item.name,
        filePath,
        size: st.size,
        mtimeMs: st.mtimeMs
      });
    }
  } catch {}
  list.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return maxFiles > 0 ? list.slice(0, maxFiles) : list;
}

const compactionFileCache = new Map();
let compactionAggCache = null;

function parseCheckpointsFromTranscript(filePath, conversationId) {
  const observations = [];
  let raw = '';
  try {
    raw = fs.readFileSync(filePath, 'utf8');
  } catch {
    return observations;
  }
  // Fast pre-check before JSON parsing every line
  if (!raw.includes('CHECKPOINT')) return observations;

  const lines = raw.split(/\r?\n/);
  let lastModel = '';
  let lastPromptTokens = 0;
  let turnsSinceReset = 0;
  let prevContextTokens = 0;
  const turnDeltas = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line || line[0] !== '{') continue;
    let ev = null;
    try {
      ev = JSON.parse(line);
    } catch {
      continue;
    }

    const rowModel = String(
      ev.chatModel?.responseModel ||
        ev.chatModel?.modelDisplayName ||
        ev.response_model ||
        ev.model ||
        ''
    ).trim();
    if (rowModel) lastModel = rowModel;

    const inTok = Math.max(0, Number(ev.input_tokens ?? ev.usage?.inputTokens ?? 0) || 0);
    const cwTok = Math.max(
      0,
      Number(ev.cache_write_tokens ?? ev.cache_creation_input_tokens ?? ev.usage?.cacheWriteTokens ?? 0) || 0
    );
    const crTok = Math.max(0, Number(ev.cache_read_tokens ?? ev.usage?.cacheReadTokens ?? 0) || 0);
    const promptTok = inTok + cwTok + crTok;

    if (ev.type === 'USER_INPUT') {
      turnsSinceReset += 1;
    }

    if (ev.type === 'CHECKPOINT') {
      const preTokens = promptTok > 0 ? promptTok : lastPromptTokens;
      if (preTokens > 0) {
        const avgPerTurn =
          turnsSinceReset > 0 ? Math.round(preTokens / turnsSinceReset) : turnDeltas.length > 0 ? computePercentile([...turnDeltas].sort((a, b) => a - b), 0.5) : 0;
        observations.push({
          conversationId,
          stepIndex: Number(ev.step_index) || i,
          model: lastModel,
          modelKey: normalizeCompactionModelKey(lastModel),
          preCompactionTokens: preTokens,
          tokensPerTurn: avgPerTurn,
          createdAt: String(ev.created_at || ev.timestamp || '')
        });
      }
      turnsSinceReset = 0;
      prevContextTokens = 0;
      turnDeltas.length = 0;
      continue;
    }

    if (promptTok > 0) {
      if (prevContextTokens > 0 && promptTok > prevContextTokens) {
        turnDeltas.push(promptTok - prevContextTokens);
      }
      prevContextTokens = promptTok;
      lastPromptTokens = promptTok;
    }
  }
  return observations;
}

function getCompactionObservations(options = {}) {
  const agyRoot = resolveDefaultAntigravityDir(options.antigravityDir);
  const maxFiles = Math.max(1, Math.min(500, Number(options.maxFiles) || 120));
  const maxAgeDays = Math.max(0, Number(options.maxAgeDays ?? 60));
  const cacheSig = `${agyRoot}|${maxFiles}|${maxAgeDays}`;
  if (
    !options.forceRefresh &&
    compactionAggCache &&
    compactionAggCache.sig === cacheSig &&
    Date.now() - compactionAggCache.at < COMPACTION_CACHE_TTL_MS
  ) {
    return compactionAggCache.result;
  }

  const files = discoverRecentBrainTranscripts(agyRoot, maxFiles, maxAgeDays);
  const allObs = [];

  for (const f of files) {
    const fKey = `${f.filePath}|${f.size}|${f.mtimeMs}`;
    let obs = getLru(compactionFileCache, fKey);
    if (!obs) {
      obs = parseCheckpointsFromTranscript(f.filePath, f.conversationId);
      // If model was missing in transcript lines, try lightweight SQLite lookup for model display/response
      if (obs.length > 0 && obs.some((o) => o.modelKey === 'unknown')) {
        try {
          const dbInfo = readConversationDbTelemetry(f.conversationId, {
            antigravityDir: agyRoot,
            limit: 2,
            _forceDisableSqlite: options._forceDisableSqlite
          });
          const resolvedModel = dbInfo.responseModel || dbInfo.modelDisplayName || dbInfo.modelEnumName || '';
          if (resolvedModel) {
            const mk = normalizeCompactionModelKey(resolvedModel);
            for (const o of obs) {
              if (o.modelKey === 'unknown') {
                o.model = resolvedModel;
                o.modelKey = mk;
              }
            }
          }
        } catch {}
      }
      setLru(compactionFileCache, fKey, obs, MAX_TOOL_FILE_CACHE_ENTRIES);
    }
    for (const o of obs) allObs.push(o);
  }

  const byModelRaw = new Map();
  const overallTokens = [];
  const overallGrowth = [];

  for (const o of allObs) {
    overallTokens.push(o.preCompactionTokens);
    if (o.tokensPerTurn > 0) overallGrowth.push(o.tokensPerTurn);
    const key = o.modelKey || 'unknown';
    if (!byModelRaw.has(key)) {
      byModelRaw.set(key, { tokens: [], growth: [], lastObservedAt: '' });
    }
    const bucket = byModelRaw.get(key);
    bucket.tokens.push(o.preCompactionTokens);
    if (o.tokensPerTurn > 0) bucket.growth.push(o.tokensPerTurn);
    if (o.createdAt && o.createdAt > bucket.lastObservedAt) {
      bucket.lastObservedAt = o.createdAt;
    }
  }

  const byModel = {};
  for (const [modelKey, bucket] of byModelRaw.entries()) {
    byModel[modelKey] = {
      modelKey,
      ...summarizeTokenDistribution(bucket.tokens, bucket.growth),
      lastObservedAt: bucket.lastObservedAt
    };
  }

  const recentObservations = [...allObs]
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, 30);

  const result = {
    ok: true,
    scannedFiles: files.length,
    totalCheckpoints: allObs.length,
    overall: summarizeTokenDistribution(overallTokens, overallGrowth),
    byModel,
    recentObservations
  };

  compactionAggCache = { sig: cacheSig, at: Date.now(), result };
  return result;
}

// ============================================================================
// P2-7 Tool & MCP Analytics Scanner (with Per-File & Aggregate Caching)
// ============================================================================
const toolFileCache = new Map();
let toolAggCache = null;

function unwrapQuotedArg(val) {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    try {
      return String(JSON.parse(trimmed));
    } catch {
      return trimmed.slice(1, -1);
    }
  }
  return trimmed;
}

function classifyToolInvocation(rawName, args) {
  const name = String(rawName || '').trim();
  if (!name) return null;
  if (name === 'call_mcp_tool') {
    const server = unwrapQuotedArg(args?.ServerName || args?.server_name || args?.server || '') || 'mcp';
    const tool = unwrapQuotedArg(args?.ToolName || args?.tool_name || args?.tool || '') || 'call';
    return {
      kind: 'mcp',
      mcpServer: server,
      name: `mcp:${server}/${tool}`,
      displayName: `${server}/${tool}`
    };
  }
  if (name === 'list_resources' || name === 'read_resource') {
    const server = unwrapQuotedArg(args?.ServerName || args?.server_name || '') || 'mcp';
    return {
      kind: 'mcp',
      mcpServer: server,
      name: `mcp:${server}/${name}`,
      displayName: `${server}/${name}`
    };
  }
  const mcpPrefixMatch = name.match(/^mcp(?:__|_|[:./-])([^:/._-]+)(?:__|[:./-])(.+)$/i);
  if (mcpPrefixMatch) {
    const server = mcpPrefixMatch[1];
    const tool = mcpPrefixMatch[2];
    return {
      kind: 'mcp',
      mcpServer: server,
      name: `mcp:${server}/${tool}`,
      displayName: `${server}/${tool}`
    };
  }
  if (args && (args.mcpServer || args.mcp_server)) {
    const server = unwrapQuotedArg(String(args.mcpServer || args.mcp_server)) || 'mcp';
    return {
      kind: 'mcp',
      mcpServer: server,
      name: `mcp:${server}/${name}`,
      displayName: `${server}/${name}`
    };
  }
  return {
    kind: 'builtin',
    mcpServer: '',
    name,
    displayName: name
  };
}

function parseGenericToolResultMeta(ev, pendingCreatedAt) {
  const content = typeof ev.content === 'string' ? ev.content : '';
  let durationMs = null;

  // Real Antigravity GENERIC tool results carry "Created At: ...\nCompleted At: ..."
  const headerSlice = content.slice(0, 320);
  const createdMatch = headerSlice.match(/Created At:\s*([^\r\n]+)/i);
  const completedMatch = headerSlice.match(/Completed At:\s*([^\r\n]+)/i);
  if (createdMatch && completedMatch) {
    const t0 = Date.parse(createdMatch[1].trim());
    const t1 = Date.parse(completedMatch[1].trim());
    if (!Number.isNaN(t0) && !Number.isNaN(t1) && t1 >= t0 && t1 - t0 <= 3600000) {
      durationMs = t1 - t0;
    }
  }
  if (durationMs === null && (ev.duration_ms != null || ev.durationMs != null)) {
    const n = Number(ev.duration_ms ?? ev.durationMs);
    if (Number.isFinite(n) && n >= 0) durationMs = n;
  }
  if (durationMs === null && pendingCreatedAt && ev.created_at) {
    const t0 = Date.parse(pendingCreatedAt);
    const t1 = Date.parse(ev.created_at);
    if (!Number.isNaN(t0) && !Number.isNaN(t1) && t1 >= t0 && t1 - t0 <= 600000) {
      durationMs = t1 - t0;
    }
  }

  const statusUpper = String(ev.status || '').toUpperCase();
  const bodyAfterHeader = headerSlice
    .replace(/^Created At:[^\r\n]*\r?\n/i, '')
    .replace(/^Completed At:[^\r\n]*\r?\n/i, '')
    .trim();
  const hasExplicitErr =
    Boolean(ev.error) ||
    ev.is_error === true ||
    ev.success === false ||
    statusUpper === 'ERROR' ||
    statusUpper === 'FAILED' ||
    statusUpper === 'CANCELLED' ||
    statusUpper === 'TIMEOUT' ||
    /^Encountered error in tool execution/i.test(bodyAfterHeader) ||
    /^Command exited with code [1-9]\d*/i.test(bodyAfterHeader) ||
    /^MCP error\b/i.test(bodyAfterHeader);

  return {
    durationMs: durationMs === null ? 0 : Math.round(durationMs),
    hasDuration: durationMs !== null,
    ok: !hasExplicitErr
  };
}

function formatDateKeyLocal(dateInput) {
  const dt = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(dt.getTime())) return '';
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseToolEventsFromTranscript(filePath, conversationId, fallbackMtimeMs) {
  const records = [];
  let raw = '';
  try {
    raw = fs.readFileSync(filePath, 'utf8');
  } catch {
    return records;
  }
  if (!raw.includes('tool_calls') && !raw.includes('tool_name') && !raw.includes('toolName')) {
    return records;
  }

  const lines = raw.split(/\r?\n/);
  const pendingQueue = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line || line[0] !== '{') continue;
    let ev = null;
    try {
      ev = JSON.parse(line);
    } catch {
      continue;
    }

    const createdAt = String(ev.created_at || ev.timestamp || '');
    const dateKey = createdAt
      ? formatDateKeyLocal(createdAt)
      : fallbackMtimeMs
        ? formatDateKeyLocal(fallbackMtimeMs)
        : '';

    if (Array.isArray(ev.tool_calls) && ev.tool_calls.length > 0) {
      // Flush any stale unmatched pending calls as assumed-ok with 0ms
      while (pendingQueue.length > 0) {
        const leftover = pendingQueue.shift();
        records.push({
          ...leftover,
          durationMs: 0,
          hasDuration: false,
          ok: true
        });
      }
      for (const tc of ev.tool_calls) {
        if (!tc || typeof tc !== 'object') continue;
        const info = classifyToolInvocation(tc.name || tc.toolName, tc.args || tc.arguments);
        if (!info) continue;
        pendingQueue.push({
          ...info,
          date: dateKey,
          createdAt,
          conversationId
        });
      }
      continue;
    }

    if ((ev.type === 'GENERIC' || ev.type === 'TOOL_RESULT') && pendingQueue.length > 0) {
      const target = pendingQueue.shift();
      const resMeta = parseGenericToolResultMeta(ev, target.createdAt);
      records.push({
        ...target,
        durationMs: resMeta.durationMs,
        hasDuration: resMeta.hasDuration,
        ok: resMeta.ok
      });
      continue;
    }

    // Direct standalone tool event format (CLI / synthetic logs)
    if (ev.tool_name || ev.toolName) {
      const info = classifyToolInvocation(ev.tool_name || ev.toolName, ev.args || ev);
      if (info) {
        const resMeta = parseGenericToolResultMeta(ev, createdAt);
        records.push({
          ...info,
          date: dateKey,
          createdAt,
          conversationId,
          durationMs: resMeta.durationMs,
          hasDuration: resMeta.hasDuration,
          ok: resMeta.ok
        });
      }
    }
  }

  while (pendingQueue.length > 0) {
    const leftover = pendingQueue.shift();
    records.push({
      ...leftover,
      durationMs: 0,
      hasDuration: false,
      ok: true
    });
  }

  return records;
}

function finalizeToolStatsEntry(agg) {
  const sortedDur = [...agg.durations].sort((a, b) => a - b);
  const durCount = sortedDur.length;
  const avgDurationMs = durCount > 0 ? Math.round(agg.totalDurationMs / durCount) : 0;
  const p95DurationMs = durCount > 0 ? computePercentile(sortedDur, 0.95) : 0;
  const maxDurationMs = durCount > 0 ? sortedDur[durCount - 1] : 0;
  const successRate =
    agg.calls > 0 ? Math.round((agg.successCount / agg.calls) * 10000) / 100 : 100;
  const errorRate = Math.round((100 - successRate) * 100) / 100;

  return {
    name: agg.name,
    displayName: agg.displayName,
    kind: agg.kind,
    mcpServer: agg.mcpServer,
    calls: agg.calls,
    successCount: agg.successCount,
    errorCount: agg.errorCount,
    successRate,
    errorRate,
    avgDurationMs,
    p95DurationMs,
    maxDurationMs,
    totalDurationMs: agg.totalDurationMs
  };
}

function scanToolMcpAnalytics(options = {}) {
  const agyRoot = resolveDefaultAntigravityDir(options.antigravityDir);
  const days = options.days !== undefined ? Math.max(0, Number(options.days) || 0) : 14;
  const maxFiles = Math.max(1, Math.min(500, Number(options.maxFiles) || 150));
  const topSlowest = Math.max(1, Math.min(50, Number(options.topSlowest) || 15));
  const filterDate = String(options.date || '').trim();

  const cacheSig = `${agyRoot}|${days}|${maxFiles}|${topSlowest}|${filterDate}`;
  if (
    !options.forceRefresh &&
    toolAggCache &&
    toolAggCache.sig === cacheSig &&
    Date.now() - toolAggCache.at < TOOL_ANALYTICS_CACHE_TTL_MS
  ) {
    return toolAggCache.result;
  }

  const files = discoverRecentBrainTranscripts(agyRoot, maxFiles, days > 0 ? days + 2 : 0);
  const now = options.now instanceof Date ? options.now : new Date();
  let cutoffDateKey = '';
  if (days > 0) {
    const startDt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1));
    cutoffDateKey = formatDateKeyLocal(startDt);
  }

  const toolMap = new Map();
  const mcpServerMap = new Map();
  const dayMap = new Map();
  const allDurations = [];
  const slowestCallsHeap = [];

  let totalCalls = 0;
  let builtinCalls = 0;
  let mcpCalls = 0;
  let successCount = 0;
  let errorCount = 0;
  let totalDurationMs = 0;

  for (const f of files) {
    const fKey = `${f.filePath}|${f.size}|${f.mtimeMs}`;
    let records = getLru(toolFileCache, fKey);
    if (!records) {
      records = parseToolEventsFromTranscript(f.filePath, f.conversationId, f.mtimeMs);
      setLru(toolFileCache, fKey, records, MAX_TOOL_FILE_CACHE_ENTRIES);
    }

    for (const rec of records) {
      if (filterDate && rec.date !== filterDate) continue;
      if (!filterDate && cutoffDateKey && rec.date && rec.date < cutoffDateKey) continue;

      totalCalls += 1;
      if (rec.kind === 'mcp') mcpCalls += 1;
      else builtinCalls += 1;
      if (rec.ok) successCount += 1;
      else errorCount += 1;
      if (rec.hasDuration) {
        allDurations.push(rec.durationMs);
        totalDurationMs += rec.durationMs;
      }

      if (!toolMap.has(rec.name)) {
        toolMap.set(rec.name, {
          name: rec.name,
          displayName: rec.displayName,
          kind: rec.kind,
          mcpServer: rec.mcpServer,
          calls: 0,
          successCount: 0,
          errorCount: 0,
          durations: [],
          totalDurationMs: 0
        });
      }
      const tAgg = toolMap.get(rec.name);
      tAgg.calls += 1;
      if (rec.ok) tAgg.successCount += 1;
      else tAgg.errorCount += 1;
      if (rec.hasDuration) {
        tAgg.durations.push(rec.durationMs);
        tAgg.totalDurationMs += rec.durationMs;
      }

      if (rec.kind === 'mcp' && rec.mcpServer) {
        if (!mcpServerMap.has(rec.mcpServer)) {
          mcpServerMap.set(rec.mcpServer, {
            name: rec.mcpServer,
            displayName: rec.mcpServer,
            kind: 'mcp_server',
            mcpServer: rec.mcpServer,
            calls: 0,
            successCount: 0,
            errorCount: 0,
            durations: [],
            totalDurationMs: 0
          });
        }
        const sAgg = mcpServerMap.get(rec.mcpServer);
        sAgg.calls += 1;
        if (rec.ok) sAgg.successCount += 1;
        else sAgg.errorCount += 1;
        if (rec.hasDuration) {
          sAgg.durations.push(rec.durationMs);
          sAgg.totalDurationMs += rec.durationMs;
        }
      }

      if (rec.date) {
        if (!dayMap.has(rec.date)) {
          dayMap.set(rec.date, {
            date: rec.date,
            totalCalls: 0,
            builtinCalls: 0,
            mcpCalls: 0,
            successCount: 0,
            errorCount: 0,
            durations: [],
            totalDurationMs: 0
          });
        }
        const dAgg = dayMap.get(rec.date);
        dAgg.totalCalls += 1;
        if (rec.kind === 'mcp') dAgg.mcpCalls += 1;
        else dAgg.builtinCalls += 1;
        if (rec.ok) dAgg.successCount += 1;
        else dAgg.errorCount += 1;
        if (rec.hasDuration) {
          dAgg.durations.push(rec.durationMs);
          dAgg.totalDurationMs += rec.durationMs;
        }
      }

      if (rec.hasDuration && rec.durationMs > 0) {
        if (slowestCallsHeap.length < topSlowest * 3) {
          slowestCallsHeap.push(rec);
        } else {
          let minIdx = 0;
          for (let k = 1; k < slowestCallsHeap.length; k += 1) {
            if (slowestCallsHeap[k].durationMs < slowestCallsHeap[minIdx].durationMs) minIdx = k;
          }
          if (rec.durationMs > slowestCallsHeap[minIdx].durationMs) {
            slowestCallsHeap[minIdx] = rec;
          }
        }
      }
    }
  }

  const allToolStats = Array.from(toolMap.values())
    .map(finalizeToolStatsEntry)
    .sort((a, b) => b.calls - a.calls || b.avgDurationMs - a.avgDurationMs);

  const builtinTools = allToolStats.filter((t) => t.kind === 'builtin');
  const mcpTools = allToolStats.filter((t) => t.kind === 'mcp');
  const mcpServers = Array.from(mcpServerMap.values())
    .map(finalizeToolStatsEntry)
    .sort((a, b) => b.calls - a.calls);

  const slowestTools = [...allToolStats]
    .filter((t) => t.p95DurationMs > 0 || t.avgDurationMs > 0)
    .sort((a, b) => b.p95DurationMs - a.p95DurationMs || b.avgDurationMs - a.avgDurationMs)
    .slice(0, topSlowest);

  const slowestCalls = slowestCallsHeap
    .sort((a, b) => b.durationMs - a.durationMs)
    .slice(0, topSlowest)
    .map((c) => ({
      name: c.name,
      displayName: c.displayName,
      kind: c.kind,
      mcpServer: c.mcpServer,
      durationMs: c.durationMs,
      ok: c.ok,
      date: c.date,
      createdAt: c.createdAt,
      conversationId: c.conversationId
    }));

  const byDay = Array.from(dayMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => {
      const sorted = [...d.durations].sort((a, b) => a - b);
      const sr = d.totalCalls > 0 ? Math.round((d.successCount / d.totalCalls) * 10000) / 100 : 100;
      return {
        date: d.date,
        totalCalls: d.totalCalls,
        builtinCalls: d.builtinCalls,
        mcpCalls: d.mcpCalls,
        successCount: d.successCount,
        errorCount: d.errorCount,
        successRate: sr,
        avgDurationMs: sorted.length > 0 ? Math.round(d.totalDurationMs / sorted.length) : 0,
        p95DurationMs: sorted.length > 0 ? computePercentile(sorted, 0.95) : 0
      };
    });

  allDurations.sort((a, b) => a - b);
  const overallSuccessRate =
    totalCalls > 0 ? Math.round((successCount / totalCalls) * 10000) / 100 : 100;

  const result = {
    ok: true,
    scannedAt: Date.now(),
    days,
    filterDate,
    summary: {
      totalCalls,
      builtinCalls,
      mcpCalls,
      successCount,
      errorCount,
      successRate: overallSuccessRate,
      errorRate: Math.round((100 - overallSuccessRate) * 100) / 100,
      avgDurationMs: allDurations.length > 0 ? Math.round(totalDurationMs / allDurations.length) : 0,
      p95DurationMs: allDurations.length > 0 ? computePercentile(allDurations, 0.95) : 0,
      uniqueTools: allToolStats.length,
      uniqueBuiltinTools: builtinTools.length,
      uniqueMcpTools: mcpTools.length,
      uniqueMcpServers: mcpServers.length,
      scannedFiles: files.length
    },
    tools: allToolStats,
    builtinTools,
    mcpTools,
    mcpServers,
    slowestTools,
    slowestCalls,
    byDay
  };

  toolAggCache = { sig: cacheSig, at: Date.now(), result };
  return result;
}

function clearTelemetryCaches() {
  dbTelemetryLru.clear();
  compactionFileCache.clear();
  compactionAggCache = null;
  toolFileCache.clear();
  toolAggCache = null;
}

module.exports = {
  isNodeSqliteSupported,
  decodeGenMetadata,
  readConversationDbTelemetry,
  getCompactionObservations,
  scanToolMcpAnalytics,
  clearTelemetryCaches,
  computeDbFingerprint,
  deriveProjectNameFromUriOrPath
};

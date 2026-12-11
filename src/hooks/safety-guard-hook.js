#!/usr/bin/env node
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const INVALID_PAYLOAD_RESPONSE = Object.freeze({
  decision: 'deny',
  reason: 'AGY+ safety guard: invalid hook payload'
});

const VALID_GUARD_MODES = new Set(['smart', 'strict', 'guard_only']);

const READ_ONLY_TOOLS = new Set([
  'read_file',
  'view_file',
  'view_file_outline',
  'view_code_item',
  'list_dir',
  'find_by_name',
  'grep_search',
  'list_resources',
  'read_resource',
  'read_board',
  'swarm_wait',
  'update_focus',
  'update_steps',
  'list_plugin_accounts',
  'search_web',
  'search_marketplace',
  'read_url_content',
  'command_status',
  'read_terminal'
]);

const WRITE_OR_MUTATING_FILE_TOOLS = new Set([
  'write_file',
  'edit_file',
  'write_to_file',
  'replace_file_content',
  'multi_replace_file_content',
  'create_file',
  'delete_file',
  'remove_file',
  'move_file',
  'rename_file',
  'apply_patch'
]);

const SHELL_TOOLS = new Set([
  'run_command',
  'execute_command',
  'shell',
  'bash',
  'terminal',
  'run_shell_command'
]);

const HIGH_RISK_PIPE_RULES = [
  {
    re: /\b(?:curl|wget)\b[\s\S]*\|\s*(?:sudo\s+)?(?:\/usr\/bin\/|\/bin\/)?(?:sh|bash|zsh|dash|ksh|fish|python3?|node|perl|ruby)\b/i,
    reason: 'remote script piped directly into shell/interpreter'
  },
  {
    re: /\b(?:iwr|irm|invoke-webrequest|invoke-restmethod)\b[\s\S]*\|\s*(?:iex|invoke-expression)\b/i,
    reason: 'remote PowerShell script piped into Invoke-Expression'
  },
  {
    re: /\bbase64\b[^\n|]*\s(?:-d|--decode)\b[\s\S]*\|\s*(?:sudo\s+)?(?:sh|bash|zsh|python3?|node)\b/i,
    reason: 'encoded payload piped into shell/interpreter'
  },
  {
    re: /\b(?:cat|type|head|tail)\b[^\n|]*(?:\.ssh[\\/]|id_rsa|id_ed25519|\.env\b|credentials|keychain|\.vault-key)[\s\S]*\|\s*(?:curl|wget|nc|ncat|netcat)\b/i,
    reason: 'potential credential exfiltration over network pipe'
  }
];

const HIGH_RISK_SEGMENT_RULES = [
  {
    re: /:\(\)\s*\{\s*:\s*\|\s*:\s*&\s*\}\s*;\s*:/,
    reason: 'fork bomb detected'
  },
  {
    re: /(?:^|\s)rm\s+(?:-[a-zA-Z]*[rR][a-zA-Z]*f[a-zA-Z]*|-[a-zA-Z]*f[a-zA-Z]*[rR][a-zA-Z]*|--recursive\b[\s\S]*--force\b|--force\b[\s\S]*--recursive\b)(?:\s+--no-preserve-root)?\s+(?:\/(?:\s|$|\*)|~(?:\/|\s|$)|\*|\.\.(?:\/|\s|$)|[A-Za-z]:[\\/](?:\s|$|\*)|\/(?:etc|usr|bin|sbin|var|lib|boot|dev|proc|sys|home|Users|Windows|Program\s+Files)(?:\/|\s|$))/i,
    reason: 'destructive recursive deletion (rm -rf)'
  },
  {
    re: /(?:^|\s)rm\s+[^|\n]*--no-preserve-root\b/i,
    reason: 'destructive rm --no-preserve-root'
  },
  {
    re: /\b(?:rmdir|rd)\s+[^\n]*\/s\b[^\n]*(?:[A-Za-z]:\\(?:\s|$|"|Windows|Users|Program)|\\(?:\s|$))/i,
    reason: 'destructive Windows recursive directory removal'
  },
  {
    re: /\b(?:del|erase)\s+[^\n]*\/s\b[^\n]*(?:[A-Za-z]:\\(?:\s|$|\*|Windows|Users|Program)|\\\*)/i,
    reason: 'destructive Windows recursive file deletion'
  },
  {
    re: /\b(?:Remove-Item|ri|del|rm)\b[^\n]*-(?:Recurse|r)\b[^\n]*(?:[A-Za-z]:[\\/](?:\s|$|\*|"|'|Windows|Users|Program)|\/(?:\s|$|\*)|~[\\/]?(\s|$))/i,
    reason: 'destructive PowerShell recursive Remove-Item'
  },
  {
    re: /\b(?:mkfs(?:\.[a-z0-9]+)?|wipefs|shred|fdisk|parted|diskpart|Format-Volume|Clear-Disk)\b/i,
    reason: 'disk partition or filesystem formatting command'
  },
  {
    re: /(?:^|\s)(?:format(?:\.com|\.exe)?)\s+[A-Za-z]:/i,
    reason: 'Windows drive format command'
  },
  {
    re: /\bdd\b[^\n]*\bof=(?:\/dev\/|\\\\\.\\)/i,
    reason: 'raw block device overwrite via dd'
  },
  {
    re: /\breg(?:\.exe)?\s+delete\b/i,
    reason: 'Windows registry deletion (reg delete)'
  },
  {
    re: /\bRemove-Item(?:Property)?\b[^\n]*\b(?:HKLM|HKCU|HKCR|HKU|Registry):/i,
    reason: 'Windows registry removal via PowerShell'
  },
  {
    re: /\b(?:bcdedit|vssadmin\s+delete|wmic\s+shadowcopy\s+delete|cipher\s+\/w)\b/i,
    reason: 'system boot or shadow copy tampering'
  },
  {
    re: /\b(?:sudo|doas|runas)\b/i,
    reason: 'privilege escalation command (sudo/doas/runas)'
  },
  {
    re: /(?:^|\s)su\s+(?:-|root\b|-c\b)/i,
    reason: 'superuser switch (su)'
  },
  {
    re: /\bStart-Process\b[^\n]*-Verb\s+['"]?RunAs['"]?/i,
    reason: 'elevated administrator process launch (RunAs)'
  },
  {
    re: /\b(?:shutdown|reboot|halt|poweroff|Stop-Computer|Restart-Computer)\b/i,
    reason: 'system shutdown or reboot command'
  },
  {
    re: /\bchmod\s+(?:-R\s+)?0?777\s+(?:\/|~|\.)/i,
    reason: 'unsafe recursive world-writable chmod 777'
  },
  {
    re: /\bchown\s+-R\s+\S+\s+\/(?:\s|$|etc|usr|bin|var|home)/i,
    reason: 'unsafe recursive root ownership change'
  },
  {
    re: /\bgit\s+push\b[^\n]*(?:\s--force\b|\s-f\b|\s\+[A-Za-z0-9_./-]+:)/i,
    reason: 'destructive git force push (git push --force)'
  },
  {
    re: /\bgit\s+reset\s+--hard\b/i,
    reason: 'destructive git reset --hard'
  },
  {
    re: /\bgit\s+clean\s+-[a-zA-Z]*f[a-zA-Z]*d|git\s+clean\s+-[a-zA-Z]*d[a-zA-Z]*f|git\s+clean\s+-[a-zA-Z]*x[a-zA-Z]*f/i,
    reason: 'destructive git clean removing untracked files'
  },
  {
    re: /\bgit\s+filter-branch\b/i,
    reason: 'history-rewriting git filter-branch'
  },
  {
    re: /\b(?:DROP\s+(?:DATABASE|SCHEMA|TABLE)|TRUNCATE\s+TABLE)\b/i,
    reason: 'destructive database DDL statement'
  },
  {
    re: /\b(?:terraform\s+destroy|kubectl\s+delete\s+(?:namespace|ns|all)\b|docker\s+system\s+prune\s+-[a-zA-Z]*a)/i,
    reason: 'destructive infrastructure/container purge'
  },
  {
    re: /\b(?:net\s+user|net\s+localgroup\s+administrators|Set-ExecutionPolicy\s+Bypass\b[^\n]*LocalMachine)\b/i,
    reason: 'OS user or global security policy modification'
  },
  {
    re: /\b(?:npm|pnpm|yarn)\s+publish\b/i,
    reason: 'package registry publish operation'
  }
];

const SAFE_READ_ONLY_CMD_RE =
  /^(?:git\s+(?:status|diff|log|show|branch(?:\s+(?:--list|-a|-r|-v|--show-current))?|rev-parse|ls-files|remote\s+-v|tag(?:\s+-l)?)|ls|dir|pwd|whoami|echo|printf|cat|head|tail|wc|sort|uniq|find|fd|rg|ripgrep|grep|egrep|fgrep|Select-String|Get-ChildItem|Get-Content|Get-Location|Test-Path|which|where|where\.exe|type|stat|file|uname|env|printenv|node\s+(?:-v|--version|--check)\b|npm\s+(?:-v|--version|ls|list|outdated|audit)\b|python3?\s+(?:--version|-V|-m\s+py_compile)\b|go\s+version\b|rustc\s+--version\b|cargo\s+--version\b)/i;

const SAFE_BUILD_TEST_CMD_RE =
  /^(?:npm\s+(?:test|run\s+(?:test|check|lint|build|typecheck|format|version:sync|audit:host|build:[a-z0-9-]+))\b|pnpm\s+(?:test|lint|build|typecheck|run\s+(?:test|check|lint|build))\b|yarn\s+(?:test|lint|build|typecheck)\b|npx\s+(?:tsc|eslint|prettier|vitest|jest|mocha)\b|node\s+(?:--check|--test|scripts\/check\.js|scripts\/build-[a-z0-9-]+\.js)\b|pytest\b|python3?\s+-m\s+(?:pytest|unittest|compileall)\b|cargo\s+(?:test|check|build|clippy|fmt\s+--check)\b|go\s+(?:test|build|vet)\b|mvn\s+(?:test|compile|verify)\b|gradle\s+(?:test|check|build)\b|dotnet\s+(?:test|build)\b|make\s+(?:test|check|build|lint)\b|cmake\s+--build\b)/i;

const SENSITIVE_WRITE_PATTERNS = [
  /(?:^|\/)\.ssh(?:\/|$)/i,
  /(?:^|\/)id_(?:rsa|dsa|ecdsa|ed25519)(?:\.[^/]+)?$/i,
  /\.(?:pem|key|p12|pfx)$/i,
  /(?:^|\/)\.aws(?:\/|$)/i,
  /(?:^|\/)\.kube(?:\/|$)/i,
  /(?:^|\/)\.gnupg(?:\/|$)/i,
  /(?:^|\/)\.env(?:\.[^/]+)?$/i,
  /(?:^|\/)\.(?:npmrc|netrc|pypirc|gitconfig|bashrc|zshrc|profile|bash_profile|zprofile|zshenv)$/i,
  /Microsoft\.PowerShell_profile\.ps1$/i,
  /(?:^|\/)(?:credentials|keychain|secrets?)(?:\.[^/]+)?$/i,
  /(?:^|\/)\.gemini\/config\/(?:hooks\.json|config\.json|mcp_config\.json)$/i,
  /(?:^|\/)\.gemini\/antigravity\/(?:antigravity-oauth-token|jetski-standalone-oauth-token)$/i,
  /(?:^|\/)(?:accounts\.json|\.vault-key|\.bridge-token|\.oauth-recovery(?:\.enc)?)$/i,
  /(?:^|\/)(?:LaunchAgents|LaunchDaemons|systemd\/system|Start Menu\/Programs\/Startup)(?:\/|$)/i,
  /^\/(?:etc|usr|bin|sbin|System|Library\/LaunchDaemons)(?:\/|$)/i,
  /^[a-z]:\/(?:windows|program files(?: \(x86\))?|programdata\/microsoft\/windows\/start menu)(?:\/|$)/i
];

const ALWAYS_FORBIDDEN_WRITE_PATTERNS = [
  /(?:^|\/)app\.asar(?:\.unpacked)?(?:\/|$)/i,
  /(?:^|\/)Antigravity\.exe$/i
];

function normalizeGuardMode(rawMode) {
  const raw = String(rawMode ?? '').trim().toLowerCase();
  if (!raw) return 'smart';
  if (VALID_GUARD_MODES.has(raw)) return raw;
  // Fail-safe toward stricter enforcement on unrecognized explicit mode value
  return 'strict';
}

function resolveEffectiveGuardMode(explicitMode, argv = process.argv) {
  if (explicitMode !== undefined && explicitMode !== null && String(explicitMode).trim() !== '') {
    return normalizeGuardMode(explicitMode);
  }
  const envMode = process.env.AGYPLUS_HOOK_GUARD_MODE;
  if (envMode !== undefined && String(envMode).trim() !== '') {
    return normalizeGuardMode(envMode);
  }
  if (Array.isArray(argv)) {
    for (let i = 2; i < argv.length; i += 1) {
      const arg = String(argv[i] || '');
      if (arg === '--mode' && argv[i + 1]) {
        return normalizeGuardMode(argv[i + 1]);
      }
      if (arg.startsWith('--mode=')) {
        return normalizeGuardMode(arg.slice('--mode='.length));
      }
    }
  }
  return 'smart';
}

function stripOuterQuotes(str) {
  const s = String(str || '').trim();
  if (s.length >= 2) {
    if (s.startsWith("'") && s.endsWith("'")) return s.slice(1, -1);
    if (s.startsWith('"') && s.endsWith('"')) return s.slice(1, -1).replace(/\\"/g, '"');
  }
  return s;
}

function extractSubshellExpressions(cmdLine) {
  const src = String(cmdLine || '');
  const found = [];
  let inSingle = false;
  let inDouble = false;

  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    const next = src[i + 1] || '';

    if (ch === '\\' && !inSingle && i + 1 < src.length) {
      i += 1;
      continue;
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      continue;
    }

    // $( ... ) or <( ... ) or >( ... ) — note $(...) expands inside double quotes too!
    if (
      !inSingle &&
      ((ch === '$' && next === '(') || (!inDouble && (ch === '<' || ch === '>') && next === '('))
    ) {
      let depth = 1;
      let j = i + 2;
      let subSingle = false;
      let subDouble = false;
      while (j < src.length && depth > 0) {
        const c = src[j];
        if (c === '\\' && !subSingle && j + 1 < src.length) {
          j += 2;
          continue;
        }
        if (c === "'" && !subDouble) subSingle = !subSingle;
        else if (c === '"' && !subSingle) subDouble = !subDouble;
        else if (!subSingle && !subDouble) {
          if (c === '(') depth += 1;
          else if (c === ')') depth -= 1;
        }
        j += 1;
      }
      const inner = src.slice(i + 2, depth === 0 ? j - 1 : j).trim();
      if (inner) found.push(inner);
      i = j - 1;
      continue;
    }

    // Backticks `...` (also expand inside double quotes)
    if (!inSingle && ch === '`') {
      let j = i + 1;
      while (j < src.length) {
        if (src[j] === '\\' && j + 1 < src.length) {
          j += 2;
          continue;
        }
        if (src[j] === '`') break;
        j += 1;
      }
      const inner = src.slice(i + 1, j).trim();
      if (inner) found.push(inner);
      i = j;
      continue;
    }

    // Standalone subshell group ( ... ) at command boundary
    if (!inSingle && !inDouble && ch === '(') {
      let depth = 1;
      let j = i + 1;
      let subSingle = false;
      let subDouble = false;
      while (j < src.length && depth > 0) {
        const c = src[j];
        if (c === '\\' && !subSingle && j + 1 < src.length) {
          j += 2;
          continue;
        }
        if (c === "'" && !subDouble) subSingle = !subSingle;
        else if (c === '"' && !subSingle) subDouble = !subDouble;
        else if (!subSingle && !subDouble) {
          if (c === '(') depth += 1;
          else if (c === ')') depth -= 1;
        }
        j += 1;
      }
      const inner = src.slice(i + 1, depth === 0 ? j - 1 : j).trim();
      if (inner) found.push(inner);
      i = j - 1;
    }
  }
  return found;
}

function splitCompoundShellSegments(cmdLine) {
  const src = String(cmdLine || '');
  const segments = [];
  let cur = '';
  let inSingle = false;
  let inDouble = false;
  let parenDepth = 0;

  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    const prev = i > 0 ? src[i - 1] : '';
    const next = src[i + 1] || '';

    if (ch === '\\' && !inSingle && i + 1 < src.length) {
      cur += ch + next;
      i += 1;
      continue;
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      cur += ch;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      cur += ch;
      continue;
    }

    if (!inSingle && !inDouble) {
      if (ch === '(') parenDepth += 1;
      else if (ch === ')' && parenDepth > 0) parenDepth -= 1;

      if (parenDepth === 0) {
        if ((ch === '&' && next === '&') || (ch === '|' && next === '|')) {
          if (cur.trim()) segments.push(cur.trim());
          cur = '';
          i += 1;
          continue;
        }
        if (ch === '|' || ch === ';' || ch === '\n' || ch === '\r') {
          if (cur.trim()) segments.push(cur.trim());
          cur = '';
          continue;
        }
        // Background operator '&' when not part of fd redirection (2>&1, &>, <&1)
        if (ch === '&' && prev !== '>' && prev !== '<' && next !== '>') {
          if (cur.trim()) segments.push(cur.trim());
          cur = '';
          continue;
        }
      }
    }
    cur += ch;
  }
  if (cur.trim()) segments.push(cur.trim());
  return segments;
}

function unwrapShellWrapper(seg) {
  const s = String(seg || '').trim();
  if (!s) return null;
  const patterns = [
    /^(?:env\s+\S+\s+)*(?:sudo\s+(?:-[a-zA-Z]+\s+)*)?cmd(?:\.exe)?\s+(?:\/[dDqQ]\s+)*\/[cCkK]\s+([\s\S]+)$/i,
    /^(?:env\s+\S+\s+)*(?:sudo\s+(?:-[a-zA-Z]+\s+)*)?(?:\/usr\/bin\/|\/bin\/)?(?:bash|sh|zsh|dash|ksh)\s+(?:-[a-zA-Z]+\s+)*-[a-zA-Z]*c\s+([\s\S]+)$/i,
    /^(?:env\s+\S+\s+)*(?:pwsh|powershell)(?:\.exe)?\s+(?:-[a-zA-Z]+\s+)*(?:-Command|-c)\s+([\s\S]+)$/i,
    /^(?:eval)\s+([\s\S]+)$/i
  ];
  for (const re of patterns) {
    const m = s.match(re);
    if (m && m[1]) return stripOuterQuotes(m[1]);
  }
  return null;
}

function isSafeDryRunSegment(seg) {
  const s = String(seg || '').trim();
  if (!s) return false;
  if (/\bgit\s+clean\b/i.test(s)) {
    return /(?:--dry-run\b|(?:^|\s)-[a-zA-Z]*n[a-zA-Z]*(?=\s|$))/.test(s);
  }
  return /(?:^|\s)(?:--dry-run|--what-if|-WhatIf)(?=\s|$)/i.test(s);
}

function collectAtomicSegments(rawCmd, depth = 0, fullCandidates = []) {
  const trimmed = String(rawCmd || '').trim();
  if (!trimmed || depth > 5) return [];
  fullCandidates.push(trimmed);

  const subshells = extractSubshellExpressions(trimmed);
  const out = [];

  const unwrappedTop = unwrapShellWrapper(trimmed);
  if (unwrappedTop && unwrappedTop !== trimmed) {
    // Preserve outer segment too if it begins with sudo/runas so privilege escalation is still caught
    if (/^\s*(?:sudo|doas|runas)\b/i.test(trimmed)) {
      out.push(trimmed);
    }
    out.push(...collectAtomicSegments(unwrappedTop, depth + 1, fullCandidates));
  } else {
    const parts = splitCompoundShellSegments(trimmed);
    for (const part of parts) {
      const strippedBraces = part.replace(/^\{\s*([\s\S]*?)\s*;?\s*\}$/, '$1').trim();
      const targetPart = strippedBraces || part;
      const unwrapped = unwrapShellWrapper(targetPart);
      if (unwrapped && unwrapped !== targetPart) {
        if (/^\s*(?:sudo|doas|runas)\b/i.test(targetPart)) {
          out.push(targetPart);
        }
        out.push(...collectAtomicSegments(unwrapped, depth + 1, fullCandidates));
      } else {
        out.push(targetPart);
      }
    }
  }

  for (const sub of subshells) {
    if (sub && sub !== trimmed) {
      out.push(...collectAtomicSegments(sub, depth + 1, fullCandidates));
    }
  }

  return out;
}

function expandHomePrefix(rawPath) {
  const s = String(rawPath || '').trim().replace(/^["']|["']$/g, '');
  if (!s) return '';
  if (s === '~') return os.homedir();
  if (s.startsWith('~/') || s.startsWith('~\\')) {
    return path.join(os.homedir(), s.slice(2));
  }
  return s;
}

function resolveWithExistingAncestorRealpath(targetPath, cwd) {
  const expanded = expandHomePrefix(targetPath);
  if (!expanded) return '';
  const abs = path.isAbsolute(expanded)
    ? path.resolve(expanded)
    : path.resolve(cwd || process.cwd(), expanded);

  // Walk upward until an existing ancestor is found, then realpath it to defeat symlink escapes
  let cur = abs;
  const suffixParts = [];
  for (let i = 0; i < 64; i += 1) {
    try {
      const real = fs.realpathSync(cur);
      return suffixParts.length > 0 ? path.join(real, ...suffixParts.reverse()) : real;
    } catch {
      const parent = path.dirname(cur);
      if (!parent || parent === cur) break;
      suffixParts.push(path.basename(cur));
      cur = parent;
    }
  }
  return abs;
}

function toComparablePosixPath(p) {
  const norm = path.resolve(String(p || '')).replace(/\\/g, '/').replace(/\/+$/, '');
  return process.platform === 'win32' ? norm.toLowerCase() : norm;
}

function isPathInsideRoots(resolvedTarget, allowedRoots) {
  if (!resolvedTarget) return false;
  const cmpTarget = toComparablePosixPath(resolvedTarget);
  for (const root of allowedRoots) {
    if (!root) continue;
    const cmpRoot = toComparablePosixPath(root);
    if (cmpTarget === cmpRoot || cmpTarget.startsWith(`${cmpRoot}/`)) {
      return true;
    }
  }
  return false;
}

function matchesSensitiveWritePath(resolvedTarget, rawPath = '') {
  const candidates = [
    String(resolvedTarget || '').replace(/\\/g, '/'),
    String(rawPath || '').replace(/\\/g, '/')
  ];
  for (const c of candidates) {
    if (!c) continue;
    for (const re of ALWAYS_FORBIDDEN_WRITE_PATTERNS) {
      if (re.test(c)) {
        return { sensitive: true, alwaysForbidden: true, matched: re.source };
      }
    }
    for (const re of SENSITIVE_WRITE_PATTERNS) {
      if (re.test(c)) {
        return { sensitive: true, alwaysForbidden: false, matched: re.source };
      }
    }
  }
  return { sensitive: false, alwaysForbidden: false, matched: '' };
}

function checkWriteTargetSafety(rawPath, workspaceRoots, cwd) {
  if (!rawPath || !String(rawPath).trim()) {
    return { allowed: true, outsideWorkspace: false, sensitive: false, reason: '' };
  }
  const resolved = resolveWithExistingAncestorRealpath(rawPath, cwd);
  const sens = matchesSensitiveWritePath(resolved, rawPath);
  if (sens.alwaysForbidden) {
    return {
      allowed: false,
      outsideWorkspace: true,
      sensitive: true,
      reason: `AGY+ safety guard: blocked modification of protected host binary/archive (${path.basename(resolved)})`
    };
  }

  const normalizedRoots = workspaceRoots
    .filter((r) => typeof r === 'string' && r.trim())
    .map((r) => resolveWithExistingAncestorRealpath(r, cwd));
  const inside = normalizedRoots.length > 0 ? isPathInsideRoots(resolved, normalizedRoots) : false;

  if (!inside && sens.sensitive) {
    return {
      allowed: false,
      outsideWorkspace: true,
      sensitive: true,
      reason: `AGY+ safety guard: blocked sensitive file write outside workspace (${rawPath})`
    };
  }

  return {
    allowed: true,
    outsideWorkspace: normalizedRoots.length > 0 && !inside,
    sensitive: sens.sensitive,
    reason: ''
  };
}

function extractShellWriteTargets(segment) {
  const s = String(segment || '');
  const targets = [];

  // Output redirections: > file, >> file, 1> file (ignore fd targets like &1, &2, /dev/null, NUL)
  const redirRe = /(?:^|\s)(?:\d?>>?)\s*(?:"([^"]+)"|'([^']+)'|([^\s;|&<>]+))/g;
  let m;
  while ((m = redirRe.exec(s)) !== null) {
    const t = (m[1] || m[2] || m[3] || '').trim();
    if (!t || t.startsWith('&') || /^(\/dev\/null|nul)$/i.test(t)) continue;
    targets.push(t);
  }

  // tee / Out-File / Set-Content / Add-Content targets
  const teeRe = /\b(?:tee|Out-File|Set-Content|Add-Content)\b(?:\s+-[a-zA-Z0-9-]+(?:\s+[^\s;|&]+)?)?\s+(?:"([^"]+)"|'([^']+)'|([^\s;|&-]+))/gi;
  while ((m = teeRe.exec(s)) !== null) {
    const t = (m[1] || m[2] || m[3] || '').trim();
    if (t && !t.startsWith('-')) targets.push(t);
  }

  return targets;
}

function evaluateShellCommand(cmdLine, mode, workspaceRoots, cwd) {
  const raw = String(cmdLine || '').trim();
  if (!raw) {
    return { decision: 'deny', reason: 'AGY+ safety guard: empty shell command' };
  }

  const fullCandidates = [];
  const atomicSegments = collectAtomicSegments(raw, 0, fullCandidates);

  // 1. High-risk pipe / compound rules (blocked across all modes)
  for (const candidate of fullCandidates) {
    for (const rule of HIGH_RISK_PIPE_RULES) {
      if (rule.re.test(candidate)) {
        return {
          decision: 'deny',
          reason: `AGY+ safety guard: blocked ${rule.reason}`
        };
      }
    }
  }

  // 2. Per-segment high-risk rules & outside-workspace sensitive write redirections
  const segmentsToCheck = atomicSegments.length > 0 ? atomicSegments : [raw];
  let allReadOnly = true;
  let allSafeBuildOrReadOnly = true;

  for (const seg of segmentsToCheck) {
    const cleanSeg = String(seg || '').trim();
    if (!cleanSeg) continue;

    if (!isSafeDryRunSegment(cleanSeg)) {
      for (const rule of HIGH_RISK_SEGMENT_RULES) {
        if (rule.re.test(cleanSeg)) {
          return {
            decision: 'deny',
            reason: `AGY+ safety guard: blocked ${rule.reason}`
          };
        }
      }
    }

    const writeTargets = extractShellWriteTargets(cleanSeg);
    for (const target of writeTargets) {
      const check = checkWriteTargetSafety(target, workspaceRoots, cwd);
      if (!check.allowed) {
        return { decision: 'deny', reason: check.reason };
      }
      if (check.outsideWorkspace) {
        allReadOnly = false;
        allSafeBuildOrReadOnly = false;
      }
    }

    const isReadOnlySeg = SAFE_READ_ONLY_CMD_RE.test(cleanSeg) && writeTargets.length === 0;
    const isSafeBuildSeg = SAFE_BUILD_TEST_CMD_RE.test(cleanSeg) && writeTargets.length === 0;

    if (!isReadOnlySeg) allReadOnly = false;
    if (!isReadOnlySeg && !isSafeBuildSeg) allSafeBuildOrReadOnly = false;
  }

  // 3. Mode-specific allowance policy
  if (mode === 'guard_only') {
    return { decision: 'allow' };
  }
  if (mode === 'strict') {
    if (allReadOnly) {
      return { decision: 'allow' };
    }
    return {
      decision: 'ask',
      reason: 'AGY+ safety guard (strict): confirmation required for mutating shell command'
    };
  }
  // mode === 'smart'
  if (allSafeBuildOrReadOnly) {
    return { decision: 'allow' };
  }
  return {
    decision: 'ask',
    reason: 'AGY+ safety guard (smart): confirmation required for non-whitelisted shell command'
  };
}

function extractFileToolPaths(args) {
  if (!args || typeof args !== 'object') return [];
  const out = [];
  const keys = [
    'Path',
    'TargetFile',
    'AbsolutePath',
    'Destination',
    'TargetPath',
    'filePath',
    'file_path',
    'path',
    'destination'
  ];
  for (const k of keys) {
    if (typeof args[k] === 'string' && args[k].trim()) {
      out.push(args[k].trim());
    }
  }
  if (Array.isArray(args.Paths)) {
    for (const p of args.Paths) {
      if (typeof p === 'string' && p.trim()) out.push(p.trim());
    }
  }
  return out;
}

function evaluatePreToolUse(payload, options = {}) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ...INVALID_PAYLOAD_RESPONSE };
  }

  const toolCall = payload.toolCall;
  if (!toolCall || typeof toolCall !== 'object' || typeof toolCall.name !== 'string' || !toolCall.name.trim()) {
    return { ...INVALID_PAYLOAD_RESPONSE };
  }

  const mode = resolveEffectiveGuardMode(options.mode, options.argv || process.argv);
  const toolName = toolCall.name.trim().toLowerCase();
  const args = toolCall.args && typeof toolCall.args === 'object' ? toolCall.args : {};
  const cwd = String(payload.cwd || '').trim();
  const workspaceRoots = [];
  if (Array.isArray(payload.workspacePaths)) {
    for (const wp of payload.workspacePaths) {
      if (typeof wp === 'string' && wp.trim()) workspaceRoots.push(wp.trim());
    }
  }
  if (cwd && workspaceRoots.length === 0) {
    workspaceRoots.push(cwd);
  }
  if (typeof payload.artifactDirectoryPath === 'string' && payload.artifactDirectoryPath.trim()) {
    workspaceRoots.push(payload.artifactDirectoryPath.trim());
  }

  // 1. Shell command tools
  if (SHELL_TOOLS.has(toolName)) {
    const cmdLine = String(
      args.CommandLine ?? args.commandLine ?? args.command ?? args.cmd ?? ''
    );
    return evaluateShellCommand(cmdLine, mode, workspaceRoots, cwd);
  }

  // 2. File write / edit / delete / move tools
  if (WRITE_OR_MUTATING_FILE_TOOLS.has(toolName)) {
    const paths = extractFileToolPaths(args);
    let anyOutside = false;
    for (const p of paths) {
      const check = checkWriteTargetSafety(p, workspaceRoots, cwd);
      if (!check.allowed) {
        return { decision: 'deny', reason: check.reason };
      }
      if (check.outsideWorkspace) {
        anyOutside = true;
      }
    }

    if (mode === 'guard_only') {
      return { decision: 'allow' };
    }
    if (anyOutside) {
      return {
        decision: mode === 'strict' ? 'force_ask' : 'ask',
        reason: `AGY+ safety guard (${mode}): file modification outside workspace requires confirmation`
      };
    }
    if (mode === 'strict') {
      return {
        decision: 'ask',
        reason: 'AGY+ safety guard (strict): file modification requires confirmation'
      };
    }
    return { decision: 'allow' };
  }

  // 3. Read-only tools
  if (READ_ONLY_TOOLS.has(toolName)) {
    return { decision: 'allow' };
  }

  // 4. Other tools (MCP / browser / custom)
  if (mode === 'strict') {
    return {
      decision: 'ask',
      reason: `AGY+ safety guard (strict): tool "${toolName}" requires confirmation`
    };
  }
  return { decision: 'allow' };
}

function emitDecisionAndExit(result) {
  let out = INVALID_PAYLOAD_RESPONSE;
  if (
    result &&
    typeof result === 'object' &&
    ['allow', 'deny', 'ask', 'force_ask'].includes(result.decision)
  ) {
    out = result.reason
      ? { decision: result.decision, reason: String(result.reason) }
      : { decision: result.decision };
  }
  try {
    process.stdout.write(`${JSON.stringify(out)}\n`);
  } catch {}
  process.exit(0);
}

function readStdinStrict(maxBytes = 2 * 1024 * 1024) {
  return new Promise((resolve) => {
    let total = 0;
    let overflow = false;
    const chunks = [];
    process.stdin.on('data', (chunk) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf8');
      total += buf.length;
      if (total > maxBytes) {
        overflow = true;
        return;
      }
      chunks.push(buf);
    });
    process.stdin.on('end', () => {
      if (overflow) {
        resolve({ ok: false, raw: '' });
        return;
      }
      resolve({ ok: true, raw: Buffer.concat(chunks).toString('utf8') });
    });
    process.stdin.on('error', () => resolve({ ok: false, raw: '' }));
    if (process.stdin.isTTY) {
      resolve({ ok: false, raw: '' });
    }
  });
}

async function runCli() {
  // Enforce fail-closed even under unexpected process-level faults
  let finished = false;
  const failClosed = () => {
    if (finished) return;
    finished = true;
    emitDecisionAndExit(INVALID_PAYLOAD_RESPONSE);
  };
  process.on('uncaughtException', failClosed);
  process.on('unhandledRejection', failClosed);

  try {
    const stdinResult = await readStdinStrict();
    if (!stdinResult.ok || !stdinResult.raw || !stdinResult.raw.trim()) {
      failClosed();
      return;
    }
    let parsed;
    try {
      parsed = JSON.parse(stdinResult.raw);
    } catch {
      failClosed();
      return;
    }
    const decision = evaluatePreToolUse(parsed);
    finished = true;
    emitDecisionAndExit(decision);
  } catch {
    failClosed();
  }
}

module.exports = {
  INVALID_PAYLOAD_RESPONSE,
  VALID_GUARD_MODES,
  normalizeGuardMode,
  resolveEffectiveGuardMode,
  extractSubshellExpressions,
  splitCompoundShellSegments,
  collectAtomicSegments,
  checkWriteTargetSafety,
  evaluateShellCommand,
  evaluatePreToolUse
};

if (require.main === module) {
  runCli();
}

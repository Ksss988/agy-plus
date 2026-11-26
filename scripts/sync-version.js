#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const HOST_SEMVER_RE = /^\d+\.\d+\.\d+$/;

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function detectEol(text) {
  return /\r\n/.test(text) ? '\r\n' : '\n';
}

function toLf(text) {
  return String(text).replace(/\r\n/g, '\n');
}

function restoreEol(lfText, eol) {
  return eol === '\r\n' ? lfText.replace(/\n/g, '\r\n') : lfText;
}

function readVersionSource(rootDir = ROOT) {
  const pkgPath = path.join(rootDir, 'package.json');
  if (!fs.existsSync(pkgPath)) {
    throw new Error(`找不到 package.json: ${pkgPath}`);
  }
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const version = String(pkg?.version || '').trim();
  const minHostVersion = String(pkg?.agyPlus?.minHostVersion || '').trim();
  const testedHostVersion = String(pkg?.agyPlus?.testedHostVersion || '').trim();

  const errors = [];
  if (!SEMVER_RE.test(version)) {
    errors.push(`package.json 的 "version" 非法或缺失: "${version}"`);
  }
  if (!HOST_SEMVER_RE.test(minHostVersion)) {
    errors.push(`package.json 的 "agyPlus.minHostVersion" 非法或缺失: "${minHostVersion}"`);
  }
  if (!HOST_SEMVER_RE.test(testedHostVersion)) {
    errors.push(`package.json 的 "agyPlus.testedHostVersion" 非法或缺失: "${testedHostVersion}"`);
  }
  if (errors.length > 0) {
    throw new Error(errors.join('; '));
  }
  return { version, minHostVersion, testedHostVersion, pkg };
}

function computeLineDiffs(beforeLf, afterLf, maxDiffs = 12) {
  const oldLines = beforeLf.split('\n');
  const newLines = afterLf.split('\n');
  const diffs = [];
  let i = 0;
  let j = 0;

  while ((i < oldLines.length || j < newLines.length) && diffs.length < maxDiffs) {
    if (i < oldLines.length && j < newLines.length && oldLines[i] === newLines[j]) {
      i += 1;
      j += 1;
      continue;
    }
    // Check single-line insertion or deletion to keep line numbers aligned
    if (j + 1 < newLines.length && i < oldLines.length && oldLines[i] === newLines[j + 1]) {
      diffs.push(`L${j + 1} (+): ${newLines[j]}`);
      j += 1;
      continue;
    }
    if (i + 1 < oldLines.length && j < newLines.length && oldLines[i + 1] === newLines[j]) {
      diffs.push(`L${i + 1} (-): ${oldLines[i]}`);
      i += 1;
      continue;
    }
    const oldVal = i < oldLines.length ? oldLines[i] : '<EOF>';
    const newVal = j < newLines.length ? newLines[j] : '<EOF>';
    diffs.push(`L${i + 1}: - ${oldVal}\n      + ${newVal}`);
    i += 1;
    j += 1;
  }

  return diffs;
}

function replaceReleaseAssets(text, version) {
  let out = text;
  out = out.replace(
    /AGYPlus-Setup-v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?\.exe/g,
    `AGYPlus-Setup-v${version}.exe`
  );
  out = out.replace(
    /agy-plus-v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?-portable\.zip/g,
    `agy-plus-v${version}-portable.zip`
  );
  out = out.replace(
    /agy-plus-extension-v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?\.zip/g,
    `agy-plus-extension-v${version}.zip`
  );
  return out;
}

function buildReadmeTransform(isEnglish) {
  return ({ text, version, minHostVersion, testedHostVersion }) => {
    let out = text;

    // 1. Version badge (URL + alt)
    out = out.replace(
      /(https:\/\/img\.shields\.io\/badge\/version-)[^-]+(-[0-9a-fA-F]+[^"]*"[^>]*alt=")Version [^"]+"/g,
      `$1${version}$2Version ${version}"`
    );

    // 2. Antigravity compatibility badge (sync existing or insert right after version badge)
    const expectedBadge = `<img src="https://img.shields.io/badge/Antigravity-v${testedHostVersion}-6366f1?style=flat-square" alt="Antigravity v${testedHostVersion} (min v${minHostVersion})" />`;
    if (/img\.shields\.io\/badge\/Antigravity-v[^-]+-/.test(out)) {
      out = out.replace(
        /<img\s+src="https:\/\/img\.shields\.io\/badge\/Antigravity-v[^"]*"[^>]*\/>/g,
        expectedBadge
      );
    } else {
      out = out.replace(
        /^([ \t]*)(<a\b[^\n]*img\.shields\.io\/badge\/version-[^\n]*<\/a>)/m,
        `$1$2\n$1${expectedBadge}`
      );
    }

    // 3. Requirements host version range
    if (isEnglish) {
      out = out.replace(
        /\(min `v\d+\.\d+\.\d+`, verified through `v\d+\.\d+\.\d+`\)/g,
        `(min \`v${minHostVersion}\`, verified through \`v${testedHostVersion}\`)`
      );
    } else {
      out = out.replace(
        /（最低 `v\d+\.\d+\.\d+`，已实测验证至 `v\d+\.\d+\.\d+`）/g,
        `（最低 \`v${minHostVersion}\`，已实测验证至 \`v${testedHostVersion}\`）`
      );
    }

    // 4. Public release assets filenames
    out = replaceReleaseAssets(out, version);

    const missing = [];
    const requiredTokens = [
      `https://img.shields.io/badge/version-${version}-`,
      `alt="Version ${version}"`,
      `https://img.shields.io/badge/Antigravity-v${testedHostVersion}-`,
      `AGYPlus-Setup-v${version}.exe`,
      `agy-plus-v${version}-portable.zip`,
      `agy-plus-extension-v${version}.zip`,
      'agy-plus.user.js'
    ];
    for (const token of requiredTokens) {
      if (!out.includes(token)) {
        missing.push(`缺少预期标记: ${token}`);
      }
    }
    return { text: out, missing };
  };
}

function buildGuideTransform(isEnglish) {
  return ({ text, version, minHostVersion, testedHostVersion }) => {
    let out = text;

    if (isEnglish) {
      out = out.replace(
        /(> \*\*Compatibility Baseline\*\*: This guide targets `AGY\+ v)[^`]+(` and supports Google Antigravity `v)[^`]+(\+` \(verified through `v)[^`]+(`\)\.)/g,
        `$1${version}$2${minHostVersion}$3${testedHostVersion}$4`
      );
    } else {
      out = out.replace(
        /(> \*\*版本兼容基线\*\*：当前指南对应 `AGY\+ v)[^`]+(`，支持 Google Antigravity 客户端 `v)[^`]+(` 及以上（已实测验证至 `v)[^`]+(`）。)/g,
        `$1${version}$2${minHostVersion}$3${testedHostVersion}$4`
      );
    }

    out = replaceReleaseAssets(out, version);

    const missing = [];
    const requiredTokens = [
      `\`AGY+ v${version}\``,
      isEnglish ? `\`v${minHostVersion}+\`` : `\`v${minHostVersion}\``,
      `\`v${testedHostVersion}\``,
      `AGYPlus-Setup-v${version}.exe`,
      `agy-plus-v${version}-portable.zip`,
      `agy-plus-extension-v${version}.zip`,
      'agy-plus.user.js'
    ];
    for (const token of requiredTokens) {
      if (!out.includes(token)) {
        missing.push(`缺少预期标记: ${token}`);
      }
    }
    return { text: out, missing };
  };
}

function transformBugReportTemplate({ text, testedHostVersion }) {
  const targetLine = `- **Antigravity 客户端版本 (Client Version)**: e.g. \`${testedHostVersion}\` (see \`Help -> About\`)`;
  const out = text.replace(
    /^- \*\*Antigravity 客户端版本 \(Client Version\)\*\*:.*$/m,
    targetLine
  );

  const missing = [];
  if (!out.includes(targetLine)) {
    missing.push(`缺少同步后的宿主版本示例行: ${targetLine}`);
  }
  if (!out.includes('Windows Setup (.exe)')) {
    missing.push('缺少 "Windows Setup (.exe)" 选项');
  }
  if (!out.includes('agy-plus doctor')) {
    missing.push('缺少 "agy-plus doctor" 诊断指引');
  }
  if (testedHostVersion !== '2.30.0' && out.includes('2.30.0')) {
    missing.push('仍残留过期版本示例 "2.30.0"');
  }
  return { text: out, missing };
}

function transformAccountVaultFallback({ text, testedHostVersion }) {
  const out = text.replace(
    /(const\s+STATIC_DEFAULT_HOST_VERSION_FALLBACK\s*=\s*')[^']+(';)/,
    `$1${testedHostVersion}$2`
  );

  const missing = [];
  if (!out.includes(`STATIC_DEFAULT_HOST_VERSION_FALLBACK = '${testedHostVersion}'`)) {
    missing.push(`STATIC_DEFAULT_HOST_VERSION_FALLBACK 未同步为 '${testedHostVersion}'`);
  }
  if (!out.includes('agyPlus') || !out.includes('testedHostVersion')) {
    missing.push('account-vault.js 未从 package.json 读取 agyPlus.testedHostVersion');
  }
  return { text: out, missing };
}

function syncVersionMetadata({ checkOnly = false, rootDir = ROOT } = {}) {
  const resolvedRoot = path.resolve(rootDir || ROOT);
  const errors = [];
  const updatedFiles = [];
  const driftedFiles = [];
  const readonlyChecks = [];

  let meta;
  try {
    meta = readVersionSource(resolvedRoot);
  } catch (err) {
    return {
      ok: false,
      checkOnly: Boolean(checkOnly),
      version: '',
      minHostVersion: '',
      testedHostVersion: '',
      updatedFiles,
      driftedFiles,
      readonlyChecks,
      errors: [err.message]
    };
  }

  const { version, minHostVersion, testedHostVersion } = meta;

  const targets = [
    { rel: 'README.md', transform: buildReadmeTransform(false) },
    { rel: 'README.en.md', transform: buildReadmeTransform(true) },
    { rel: 'docs/GUIDE.md', transform: buildGuideTransform(false) },
    { rel: 'docs/GUIDE.en.md', transform: buildGuideTransform(true) },
    { rel: '.github/ISSUE_TEMPLATE/bug_report.md', transform: transformBugReportTemplate },
    { rel: 'src/core/account-vault.js', transform: transformAccountVaultFallback }
  ];

  for (const target of targets) {
    const absPath = path.join(resolvedRoot, target.rel);
    if (!fs.existsSync(absPath)) {
      errors.push(`目标文件不存在: ${target.rel}`);
      continue;
    }
    const rawOriginal = fs.readFileSync(absPath, 'utf8');
    const eol = detectEol(rawOriginal);
    const originalLf = toLf(rawOriginal);

    const { text: nextLf, missing } = target.transform({
      text: originalLf,
      version,
      minHostVersion,
      testedHostVersion
    });

    if (missing && missing.length > 0) {
      for (const m of missing) {
        errors.push(`${target.rel}: ${m}`);
      }
    }

    if (nextLf !== originalLf) {
      if (checkOnly) {
        const diffs = computeLineDiffs(originalLf, nextLf);
        driftedFiles.push({ file: target.rel, diffs });
        errors.push(`${target.rel} 存在版本漂移（请运行 npm run version:sync）`);
      } else {
        fs.writeFileSync(absPath, restoreEol(nextLf, eol), 'utf8');
        updatedFiles.push(target.rel);
      }
    }
  }

  // Read-only check 1: CHANGELOG.md must contain current ## [<version>]
  const changelogRel = 'CHANGELOG.md';
  const changelogPath = path.join(resolvedRoot, changelogRel);
  if (!fs.existsSync(changelogPath)) {
    const msg = `缺少 ${changelogRel}`;
    readonlyChecks.push({ file: changelogRel, ok: false, message: msg });
    errors.push(msg);
  } else {
    const changelogText = fs.readFileSync(changelogPath, 'utf8');
    const headingRe = new RegExp(`^## \\[${escapeRegExp(version)}\\](?:\\s|$)`, 'm');
    if (headingRe.test(changelogText)) {
      readonlyChecks.push({
        file: changelogRel,
        ok: true,
        message: `包含当前版本标题 "## [${version}]"`
      });
    } else {
      const msg = `${changelogRel} 缺少当前版本标题 "## [${version}]"`;
      readonlyChecks.push({ file: changelogRel, ok: false, message: msg });
      errors.push(msg);
    }
  }

  // Read-only check 2: .agents/RULES.md (optional; skipped when absent in CI/tarball)
  const rulesRel = '.agents/RULES.md';
  const rulesPath = path.join(resolvedRoot, rulesRel);
  if (!fs.existsSync(rulesPath)) {
    readonlyChecks.push({
      file: rulesRel,
      ok: true,
      skipped: true,
      message: '文件不存在（CI/发包环境自动跳过）'
    });
  } else {
    const rulesText = fs.readFileSync(rulesPath, 'utf8');
    const match = rulesText.match(/lastAuditedHostVersion[^\n]*?`(\d+\.\d+\.\d+)`/);
    const auditedVer = match ? match[1] : '';
    if (auditedVer === testedHostVersion) {
      readonlyChecks.push({
        file: rulesRel,
        ok: true,
        message: `lastAuditedHostVersion (${auditedVer}) 与 testedHostVersion 一致`
      });
    } else {
      const msg = `${rulesRel} 的 lastAuditedHostVersion (${auditedVer || '未找到'}) 与 package.json testedHostVersion (${testedHostVersion}) 不一致`;
      readonlyChecks.push({ file: rulesRel, ok: false, message: msg });
      errors.push(msg);
    }
  }

  const ok = errors.length === 0 && driftedFiles.length === 0;
  return {
    ok,
    checkOnly: Boolean(checkOnly),
    version,
    minHostVersion,
    testedHostVersion,
    updatedFiles,
    driftedFiles,
    readonlyChecks,
    errors
  };
}

function formatReport(res) {
  const lines = [];
  const modeLabel = res.checkOnly ? '只读校验 (--check)' : '同步模式';
  lines.push(`[version:sync] ${modeLabel}`);
  if (res.version) {
    lines.push(
      `  真相源 (package.json): agy-plus v${res.version} | Antigravity min v${res.minHostVersion} | tested v${res.testedHostVersion}`
    );
  }
  if (!res.checkOnly) {
    if (res.updatedFiles.length > 0) {
      lines.push(`  已同步更新 (${res.updatedFiles.length}): ${res.updatedFiles.join(', ')}`);
    } else {
      lines.push('  受管文档/模板/兜底常量均已最新，无需写入。');
    }
  }
  for (const drifted of res.driftedFiles) {
    lines.push(`  [漂移] ${drifted.file}:`);
    for (const d of drifted.diffs) {
      lines.push(`    ${d}`);
    }
  }
  for (const rc of res.readonlyChecks) {
    const tag = rc.skipped ? 'SKIP' : rc.ok ? 'OK' : 'FAIL';
    lines.push(`  [${tag}] ${rc.file}: ${rc.message}`);
  }
  if (res.errors.length > 0) {
    lines.push('  [错误汇总]:');
    for (const err of res.errors) {
      lines.push(`    - ${err}`);
    }
  }
  lines.push(res.ok ? '[version:sync] 全部版本元数据校验通过。' : '[version:sync] 校验未通过。');
  return lines.join('\n');
}

function main(argv = process.argv.slice(2)) {
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log(
      [
        'Usage: node scripts/sync-version.js [--check] [--json]',
        '',
        'Options:',
        '  --check   只读校验全部文档、Issue 模板、兜底常量、CHANGELOG 与 RULES.md，有偏差则非零退出',
        '  --json    以 JSON 格式输出校验/同步结果'
      ].join('\n')
    );
    return;
  }
  const checkOnly = argv.includes('--check');
  const asJson = argv.includes('--json');
  const res = syncVersionMetadata({ checkOnly });
  if (asJson) {
    console.log(JSON.stringify(res, null, 2));
  } else {
    const out = formatReport(res);
    if (res.ok) {
      console.log(out);
    } else {
      console.error(out);
    }
  }
  if (!res.ok) {
    process.exit(1);
  }
}

module.exports = {
  readVersionSource,
  computeLineDiffs,
  syncVersionMetadata
};

if (require.main === module) {
  main();
}

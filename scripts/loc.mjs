#!/usr/bin/env node
/**
 * Dependency-free lines-of-code report.
 *
 * Usage:
 *   node scripts/loc.mjs                   console report only
 *   node scripts/loc.mjs --include-ignored include gitignored files too
 *   node scripts/loc.mjs --json            also writes reports/loc-report.json
 *   node scripts/loc.mjs --report          also writes reports/loc-report.md (rich markdown)
 *
 * Notes:
 *   --report implies --json.
 */
import { readdirSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, extname, relative } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fromRoot, root as ROOT } from './lib/paths.mjs';

// ---- Config ----

/** Directories skipped entirely, anywhere in the tree. */
const EXCLUDED_DIRS = new Set([
  'node_modules',
  '.git',
  'coverage',
  'dist',
  'build',
  '.turbo',
  '.wrangler',
  '.output',
  'reports',
  'playwright-report',
  'test-results',
  'blob-report',
  '.local',
]);

/** Exact filenames skipped anywhere in the tree. */
const EXCLUDED_FILES = new Set(['package-lock.json', 'pnpm-lock.yaml', 'yarn.lock']);

/** Extension -> human-readable group label. Anything not listed falls under "other". */
const EXTENSION_GROUPS = {
  '.ts': 'TypeScript',
  '.mts': 'TypeScript',
  '.tsx': 'TypeScript (React)',
  '.js': 'JavaScript',
  '.mjs': 'JavaScript',
  '.jsx': 'JavaScript (React)',
  '.css': 'CSS',
  '.md': 'Markdown',
  '.mdc': 'Markdown',
  '.sql': 'SQL',
  '.sh': 'Shell',
  '.svg': 'SVG',
  '.code-workspace': 'VS Code workspace',
  '.json': 'JSON',
  '.yml': 'YAML',
  '.yaml': 'YAML',
  '.html': 'HTML',
  '.toml': 'TOML',
  '.txt': 'Text',
  '.snap': 'Vitest snapshot',
  '.csv': 'CSV',
};

/** Hidden directories we still want to walk into. */
const INCLUDED_DOTDIRS = new Set(['.github', '.cursor', '.agents', '.claude']);

function walk(dir, files = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (EXCLUDED_DIRS.has(entry.name)) continue;
      const isHidden = entry.name.startsWith('.');
      if (isHidden && !INCLUDED_DOTDIRS.has(entry.name)) continue;
      walk(join(dir, entry.name), files);
    } else {
      if (entry.name.startsWith('.')) continue; // dotfiles (.env, .DS_Store, ...)
      if (EXCLUDED_FILES.has(entry.name)) continue;
      if (entry.name.endsWith('.tsbuildinfo')) continue; // TypeScript build cache
      files.push(join(dir, entry.name));
    }
  }
  return files;
}

function getGitIgnoredFiles(rootDir) {
  const result = spawnSync('git', ['ls-files', '--others', '-i', '--exclude-standard'], {
    cwd: rootDir,
    encoding: 'utf8',
  });

  if (result.status !== 0 || !result.stdout) {
    return [];
  }

  return result.stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => join(rootDir, line));
}

function isLikelyBinary(buffer) {
  if (buffer.length === 0) return false;

  const sampleSize = Math.min(buffer.length, 8000);
  let suspiciousByteCount = 0;

  for (let i = 0; i < sampleSize; i += 1) {
    const byte = buffer[i];
    if (
      byte === 9 || // tab
      byte === 10 || // newline
      byte === 13 || // carriage return
      (byte >= 32 && byte <= 126)
    ) {
      continue;
    }

    suspiciousByteCount += 1;
  }

  return suspiciousByteCount / sampleSize > 0.3;
}

function countFileStats(filePath) {
  const buffer = readFileSync(filePath);
  if (isLikelyBinary(buffer)) return null;

  const content = buffer.toString('utf8');
  const lines = content.split(/\r?\n/);
  let blankLines = 0;

  for (const line of lines) {
    if (line.trim().length === 0) blankLines += 1;
  }

  const totalLines = lines.length;
  const nonBlankLines = totalLines - blankLines;
  const bytes = buffer.byteLength;

  return { totalLines, nonBlankLines, blankLines, bytes };
}

function groupLabelFor(ext) {
  return EXTENSION_GROUPS[ext] ?? (ext ? ext : '(no extension)');
}

function incrementBucket(map, key, values) {
  const current = map.get(key) ?? {
    fileCount: 0,
    totalLines: 0,
    nonBlankLines: 0,
    blankLines: 0,
    bytes: 0,
  };

  current.fileCount += 1;
  current.totalLines += values.totalLines;
  current.nonBlankLines += values.nonBlankLines;
  current.blankLines += values.blankLines;
  current.bytes += values.bytes;

  map.set(key, current);
}

function topLevelDirectory(relPath) {
  if (!relPath.includes('/')) return '(root)';
  const parts = relPath.split('/');
  if ((parts[0] === 'apps' || parts[0] === 'packages' || parts[0] === 'tooling') && parts[1]) {
    return `${parts[0]}/${parts[1]}`;
  }
  return parts[0] || '(root)';
}

function percent(value, total) {
  if (total === 0) return 0;
  return (value / total) * 100;
}

function buildRowsFromMap(map, totalNonBlankLines) {
  return [...map.entries()]
    .map(([label, values]) => ({
      label,
      ...values,
      avgNonBlankPerFile: values.fileCount === 0 ? 0 : values.nonBlankLines / values.fileCount,
      nonBlankPercent: percent(values.nonBlankLines, totalNonBlankLines),
    }))
    .sort((a, b) => b.nonBlankLines - a.nonBlankLines);
}

function buildReport({ includeIgnored = false } = {}) {
  const files = walk(ROOT);

  if (includeIgnored) {
    const gitIgnoredFiles = getGitIgnoredFiles(ROOT);
    const allFiles = new Set(files);
    for (const filePath of gitIgnoredFiles) {
      allFiles.add(filePath);
    }
    files.length = 0;
    files.push(...allFiles);
  }

  const extensionBuckets = new Map();
  const extensionGroupBuckets = new Map();
  const directoryBuckets = new Map();
  const fileRows = [];

  let totalLines = 0;
  let totalNonBlankLines = 0;
  let totalBlankLines = 0;
  let totalBytes = 0;

  for (const filePath of files) {
    const relPath = relative(ROOT, filePath).split('\\').join('/');
    const ext = extname(filePath);
    const extLabel = ext || '(no extension)';
    const extGroupLabel = groupLabelFor(ext);

    let stats;
    try {
      stats = countFileStats(filePath);
    } catch {
      continue; // binary or unreadable file - skip
    }
    if (!stats) continue;

    incrementBucket(extensionBuckets, extLabel, stats);
    incrementBucket(extensionGroupBuckets, extGroupLabel, stats);
    incrementBucket(directoryBuckets, topLevelDirectory(relPath), stats);

    fileRows.push({
      path: relPath,
      extension: extLabel,
      extensionGroup: extGroupLabel,
      ...stats,
    });

    totalLines += stats.totalLines;
    totalNonBlankLines += stats.nonBlankLines;
    totalBlankLines += stats.blankLines;
    totalBytes += stats.bytes;
  }

  const extensionRows = buildRowsFromMap(extensionBuckets, totalNonBlankLines);
  const groupRows = buildRowsFromMap(extensionGroupBuckets, totalNonBlankLines);
  const directoryRows = buildRowsFromMap(directoryBuckets, totalNonBlankLines);
  const largestFiles = [...fileRows]
    .sort((a, b) => b.nonBlankLines - a.nonBlankLines)
    .slice(0, 30)
    .map((file) => ({
      ...file,
      nonBlankPercent: percent(file.nonBlankLines, totalNonBlankLines),
    }));

  return {
    generatedAt: new Date().toISOString(),
    root: ROOT,
    totals: {
      files: files.length,
      totalLines,
      nonBlankLines: totalNonBlankLines,
      blankLines: totalBlankLines,
      bytes: totalBytes,
    },
    byExtension: extensionRows,
    byExtensionGroup: groupRows,
    byTopLevelDirectory: directoryRows,
    largestFiles,
  };
}

// ---- Output ----

function formatInt(value) {
  return Number(value).toLocaleString('en-US');
}

function formatPercent(value) {
  return `${value.toFixed(1)}%`;
}

function printSection(title) {
  console.log(`\n${title}`);
  console.log('-'.repeat(title.length));
}

function printRows(rows, { headers, fields, widths }) {
  const pad = (value, width) => String(value).padEnd(width);
  console.log(headers.map((h, i) => pad(h, widths[i])).join(' '));
  console.log(widths.map((w) => '-'.repeat(w)).join(' '));

  for (const row of rows) {
    console.log(fields.map((field, i) => pad(field(row), widths[i])).join(' '));
  }
}

function printReport(report) {
  const { totals } = report;
  printSection('Summary');
  console.log(`Files:        ${formatInt(totals.files)}`);
  console.log(`Total lines:  ${formatInt(totals.totalLines)}`);
  console.log(`Non-blank:    ${formatInt(totals.nonBlankLines)}`);
  console.log(`Blank:        ${formatInt(totals.blankLines)}`);
  console.log(`Size (bytes): ${formatInt(totals.bytes)}`);

  printSection('By extension');
  printRows(report.byExtension.slice(0, 16), {
    headers: ['Extension', 'Group', 'Files', 'NonBlank', 'Blank', 'Total', '%NonBlank'],
    widths: [12, 22, 8, 10, 10, 10, 10],
    fields: [
      (row) => row.label,
      (row) => (row.label === '(no extension)' ? '(no extension)' : groupLabelFor(row.label)),
      (row) => formatInt(row.fileCount),
      (row) => formatInt(row.nonBlankLines),
      (row) => formatInt(row.blankLines),
      (row) => formatInt(row.totalLines),
      (row) => formatPercent(row.nonBlankPercent),
    ],
  });

  printSection('By directory / package');
  printRows(report.byTopLevelDirectory.slice(0, 16), {
    headers: ['Directory', 'Files', 'NonBlank', 'Blank', 'Total', '%NonBlank'],
    widths: [28, 8, 10, 10, 10, 10],
    fields: [
      (row) => row.label,
      (row) => formatInt(row.fileCount),
      (row) => formatInt(row.nonBlankLines),
      (row) => formatInt(row.blankLines),
      (row) => formatInt(row.totalLines),
      (row) => formatPercent(row.nonBlankPercent),
    ],
  });

  printSection('Largest files by non-blank lines');
  printRows(report.largestFiles.slice(0, 15), {
    headers: ['File', 'NonBlank', 'Blank', 'Total', '%NonBlank'],
    widths: [56, 10, 10, 10, 10],
    fields: [
      (row) => row.path,
      (row) => formatInt(row.nonBlankLines),
      (row) => formatInt(row.blankLines),
      (row) => formatInt(row.totalLines),
      (row) => formatPercent(row.nonBlankPercent),
    ],
  });
}

function makeMermaidPie(rows, valueKey, title, maxSlices = 8) {
  const top = rows.slice(0, maxSlices);
  const remainder = rows.slice(maxSlices);
  const remainderValue = remainder.reduce((sum, row) => sum + row[valueKey], 0);

  const lines = ['```mermaid', 'pie showData', `    title ${title}`];

  for (const row of top) {
    const safeLabel = String(row.label).replace(/"/g, "'");
    lines.push(`    "${safeLabel}" : ${row[valueKey]}`);
  }

  if (remainderValue > 0) {
    lines.push(`    "Other" : ${remainderValue}`);
  }

  lines.push('```');
  return lines.join('\n');
}

function makeBar(sharePercent, width = 24) {
  const filled = Math.max(0, Math.min(width, Math.round((sharePercent / 100) * width)));
  return `${'#'.repeat(filled)}${'.'.repeat(width - filled)}`;
}

function writeJson(report) {
  const reportsDir = fromRoot('reports');
  mkdirSync(reportsDir, { recursive: true });
  const path = join(reportsDir, 'loc-report.json');
  writeFileSync(path, JSON.stringify(report, null, 2), 'utf8');
  console.log(`\nWrote ${relative(ROOT, path)}`);
}

function writeMarkdownReport(report) {
  const reportsDir = fromRoot('reports');
  mkdirSync(reportsDir, { recursive: true });
  const path = join(reportsDir, 'loc-report.md');
  const topExtensions = report.byExtension.slice(0, 16);
  const topDirectories = report.byTopLevelDirectory.slice(0, 16);
  const topFiles = report.largestFiles.slice(0, 25);
  const now = new Date(report.generatedAt).toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'medium',
  });

  const lines = [
    '# Lines of code report',
    '',
    'Generated by `npm run loc:report`.',
    '',
    `Generated: ${now}`,
    '',
    '## Summary',
    '',
    '| Metric | Value |',
    '| --- | ---: |',
    `| Files scanned | ${formatInt(report.totals.files)} |`,
    `| Total lines | ${formatInt(report.totals.totalLines)} |`,
    `| Non-blank lines | ${formatInt(report.totals.nonBlankLines)} |`,
    `| Blank lines | ${formatInt(report.totals.blankLines)} |`,
    `| Approx file size (bytes) | ${formatInt(report.totals.bytes)} |`,
    '',
    '## Charts',
    '',
    '### LOC by extension',
    '',
    makeMermaidPie(report.byExtension, 'nonBlankLines', 'Non-blank lines by extension'),
    '',
    '### LOC by directory / package',
    '',
    makeMermaidPie(
      report.byTopLevelDirectory,
      'nonBlankLines',
      'Non-blank lines by directory / package',
    ),
    '',
    '## Extension details',
    '',
    '| Extension | Group | Files | Non-blank | Blank | Total | Share | Density |',
    '| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |',
    ...topExtensions.map(
      (row) =>
        `| ${row.label} | ${groupLabelFor(row.label)} | ${formatInt(row.fileCount)} | ${formatInt(row.nonBlankLines)} | ${formatInt(row.blankLines)} | ${formatInt(row.totalLines)} | ${formatPercent(row.nonBlankPercent)} | ${makeBar(row.nonBlankPercent)} |`,
    ),
    '',
    '## Top directories / packages',
    '',
    '| Directory | Files | Non-blank | Blank | Total | Share | Density |',
    '| --- | ---: | ---: | ---: | ---: | ---: | --- |',
    ...topDirectories.map(
      (row) =>
        `| ${row.label} | ${formatInt(row.fileCount)} | ${formatInt(row.nonBlankLines)} | ${formatInt(row.blankLines)} | ${formatInt(row.totalLines)} | ${formatPercent(row.nonBlankPercent)} | ${makeBar(row.nonBlankPercent)} |`,
    ),
    '',
    '## Largest files by non-blank lines',
    '',
    '| File | Extension | Non-blank | Blank | Total | Share |',
    '| --- | --- | ---: | ---: | ---: | ---: |',
    ...topFiles.map(
      (row) =>
        `| ${row.path} | ${row.extension} | ${formatInt(row.nonBlankLines)} | ${formatInt(row.blankLines)} | ${formatInt(row.totalLines)} | ${formatPercent(row.nonBlankPercent)} |`,
    ),
    '',
    '## Notes',
    '',
    '- Counts include all non-blank lines, including comments and docs text.',
    '- Likely-binary files are skipped automatically.',
    '- `node_modules/`, `dist/`, `reports/`, lockfiles, and build caches are excluded from normal walking.',
    '- `--include-ignored` merges gitignored files from `git ls-files --others -i --exclude-standard`.',
    '- Hidden directories are skipped except `.github`, `.cursor`, and `.agents`.',
    '',
  ];

  writeFileSync(path, lines.join('\n'), 'utf8');
  console.log(`\nWrote ${relative(ROOT, path)}`);
}

function main() {
  const args = process.argv.slice(2);
  const includeIgnored = args.includes('--include-ignored');
  const shouldWriteJson = args.includes('--json') || args.includes('--report');
  const shouldWriteMarkdown = args.includes('--report') || args.includes('--markdown');

  const report = buildReport({ includeIgnored });
  printReport(report);
  if (shouldWriteJson) writeJson(report);
  if (shouldWriteMarkdown) writeMarkdownReport(report);
}

main();

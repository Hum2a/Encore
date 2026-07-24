#!/usr/bin/env node
import { execSync } from 'node:child_process';
import { readFileSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { fromRoot } from './lib/paths.mjs';

function readVersion() {
  const shared = JSON.parse(readFileSync(fromRoot('packages/shared/package.json'), 'utf8'));
  return shared.version;
}

const version = readVersion();
const changelogPath = fromRoot('CHANGELOG.md');
const fallbackChangelog = fromRoot('packages/shared/CHANGELOG.md');

function readChangelogSection() {
  const path = existsSync(changelogPath) ? changelogPath : fallbackChangelog;
  if (!existsSync(path)) {
    return { version, body: `Version ${version}` };
  }

  const content = readFileSync(path, 'utf8');
  const header = `## ${version}`;
  const idx = content.indexOf(header);
  if (idx === -1) {
    return { version, body: content.slice(0, 2000) };
  }

  const rest = content.slice(idx + header.length);
  const nextHeader = rest.search(/\n## /);
  const body = nextHeader === -1 ? rest.trim() : rest.slice(0, nextHeader).trim();
  return { version, body };
}

async function rewriteWithClaude(changelogBody) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;

  const prompt = `Rewrite this changelog into user-facing release notes for a puzzle game app called Encore.
Group into Added, Changed, Fixed sections. Be concise and player-friendly. No commit hashes.
Return ONLY markdown with ## Added, ## Changed, ## Fixed headings (omit empty sections).

Changelog:
${changelogBody}`;

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1024,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!res.ok) {
    console.warn(`release:board — Claude API error ${res.status}, using plain changelog.`);
    return null;
  }

  const data = await res.json();
  const text = data.content?.find((c) => c.type === 'text')?.text;
  return text ?? null;
}

function formatPlainNotes(ver, body) {
  return `# Encore v${ver} — Release Notes\n\n${body}\n`;
}

/** Parse ### Added / Changed / Fixed bullet lists from changelog or Claude markdown. */
function parseSections(markdown) {
  const result = { added: [], changed: [], fixed: [] };
  const normalized = markdown.replace(/\r\n/g, '\n');
  const sectionRe = /^#{2,3}\s+(Added|Changed|Fixed)\s*$/gim;
  const matches = [...normalized.matchAll(sectionRe)];
  for (let i = 0; i < matches.length; i++) {
    const key = matches[i][1].toLowerCase();
    const start = matches[i].index + matches[i][0].length;
    const end = i + 1 < matches.length ? matches[i + 1].index : normalized.length;
    const block = normalized.slice(start, end);
    const items = [...block.matchAll(/^\s*[-*]\s+(.+)$/gm)].map((m) => m[1].trim());
    if (key === 'added') result.added = items;
    if (key === 'changed') result.changed = items;
    if (key === 'fixed') result.fixed = items;
  }
  if (!result.added.length && !result.changed.length && !result.fixed.length) {
    const bullets = [...normalized.matchAll(/^\s*[-*]\s+(.+)$/gm)].map((m) =>
      m[1].replace(/^[0-9a-f]{7,40}:\s*/i, '').trim(),
    );
    if (bullets.length) result.added = bullets;
    else if (normalized.trim()) result.changed = [normalized.trim().slice(0, 500)];
  }
  for (const key of ['added', 'changed', 'fixed']) {
    result[key] = result[key].map((s) => s.replace(/^[0-9a-f]{7,40}:\s*/i, '').trim());
  }
  return result;
}

function publishWhatsNew(ver, sections) {
  const path = fromRoot('apps/web/public/whats-new.json');
  mkdirSync(fromRoot('apps/web/public'), { recursive: true });
  let existing = [];
  if (existsSync(path)) {
    try {
      const parsed = JSON.parse(readFileSync(path, 'utf8'));
      existing = Array.isArray(parsed) ? parsed : [];
    } catch {
      existing = [];
    }
  }
  const entry = {
    version: ver,
    date: new Date().toISOString().slice(0, 10),
    ...(sections.added.length ? { added: sections.added } : {}),
    ...(sections.changed.length ? { changed: sections.changed } : {}),
    ...(sections.fixed.length ? { fixed: sections.fixed } : {}),
  };
  const next = [entry, ...existing.filter((e) => e && e.version !== ver)];
  writeFileSync(path, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
  return path;
}

function maybeEditGhRelease(ver, bodyMd) {
  try {
    execSync(`gh release view v${ver}`, { stdio: 'pipe', cwd: fromRoot() });
  } catch {
    console.log(`release:board — no GitHub Release v${ver} to edit (ok).`);
    return;
  }
  const notesFile = fromRoot('docs/herald-release-body.md');
  writeFileSync(notesFile, bodyMd, 'utf8');
  try {
    execSync(`gh release edit v${ver} --notes-file ${notesFile}`, {
      stdio: 'inherit',
      cwd: fromRoot(),
    });
    console.log(`release:board — updated GitHub Release v${ver} notes.`);
  } catch {
    console.warn('release:board — gh release edit failed (ok to ignore).');
  }
}

const approve = process.argv.includes('--approve');
const { version: ver, body } = readChangelogSection();

console.log(`release:board — preparing draft for v${ver}…\n`);

let notes = await rewriteWithClaude(body);
if (!notes) {
  console.log('release:board — using plain changelog (no API or API unavailable).\n');
  notes = formatPlainNotes(ver, body);
} else {
  notes = `# Encore v${ver} — Release Notes\n\n${notes}\n`;
}

const draftPath = fromRoot('docs/herald-draft.md');
mkdirSync(fromRoot('docs'), { recursive: true });
writeFileSync(draftPath, notes, 'utf8');

console.log(`release:board — draft written to docs/herald-draft.md\n`);
console.log('─'.repeat(60));
console.log(notes);
console.log('─'.repeat(60));

if (!approve && process.env.RELEASE_BOARD_APPROVED !== '1') {
  console.log('\nrelease:board — REVIEW GATE: edit docs/herald-draft.md if needed, then:');
  console.log('  npm run release:board -- --approve');
  console.log('  or set RELEASE_BOARD_APPROVED=1\n');
  process.exit(1);
}

const draftForParse = existsSync(draftPath) ? readFileSync(draftPath, 'utf8') : notes;
const sections = parseSections(draftForParse);
const jsonPath = publishWhatsNew(ver, sections);
console.log(`\nrelease:board — approved. Wrote ${jsonPath}`);
maybeEditGhRelease(ver, draftForParse);
console.log(`Link /whats-new for v${ver}.\n`);

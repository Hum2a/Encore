#!/usr/bin/env node
import { readFileSync, existsSync } from 'node:fs';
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

function formatPlainNotes(version, body) {
  return `# Encore v${version} — Release Notes\n\n${body}\n`;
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
const { writeFileSync, mkdirSync } = await import('node:fs');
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

console.log(
  '\nrelease:board — approved. Link this draft from the GitHub Release for v' + ver + '.\n',
);

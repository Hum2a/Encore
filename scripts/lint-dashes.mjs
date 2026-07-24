#!/usr/bin/env node
/**
 * Fail if em/en/long dashes appear in shipped site assets (HTML/JSON/CSS)
 * that ESLint does not cover.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname, relative } from 'node:path';
import { fromRoot } from './lib/paths.mjs';

const DASH_RE = /[\u2010\u2012\u2013\u2014\u2015]/;
const ROOTS = [
  fromRoot('apps/web/index.html'),
  fromRoot('apps/web/public'),
  fromRoot('apps/web/src/app.css'),
  fromRoot('packages/ui-kit/src/tokens/tokens.css'),
];
const EXTS = new Set(['.html', '.json', '.css', '.txt', '.svg']);

/** @type {string[]} */
const offenders = [];

function scanFile(file) {
  const text = readFileSync(file, 'utf8');
  if (!DASH_RE.test(text)) return;
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    if (DASH_RE.test(lines[i] ?? '')) {
      offenders.push(`${relative(fromRoot(), file)}:${i + 1}`);
    }
  }
}

function walk(p) {
  const st = statSync(p);
  if (st.isFile()) {
    if (EXTS.has(extname(p))) scanFile(p);
    return;
  }
  for (const name of readdirSync(p)) {
    if (name === 'node_modules' || name === 'dist') continue;
    walk(join(p, name));
  }
}

for (const root of ROOTS) {
  try {
    walk(root);
  } catch (err) {
    if (/** @type {NodeJS.ErrnoException} */ (err).code !== 'ENOENT') throw err;
  }
}

if (offenders.length) {
  console.error('Long dashes found (use ASCII - instead):\n' + offenders.join('\n'));
  process.exit(1);
}
console.log('lint:dashes - ok');

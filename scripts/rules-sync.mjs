#!/usr/bin/env node
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fromRoot } from './lib/paths.mjs';
import { withBanner, GENERATED_BANNER } from './lib/banner.mjs';

const agentsPath = fromRoot('AGENTS.md');
const agentsContent = readFileSync(agentsPath, 'utf8');

const targets = [
  {
    path: fromRoot('.cursor/rules/encore.mdc'),
    format: 'mdc',
  },
  {
    path: fromRoot('CLAUDE.md'),
    format: 'md',
  },
  {
    path: fromRoot('.windsurfrules'),
    format: 'txt',
  },
  {
    path: fromRoot('.github/copilot-instructions.md'),
    format: 'md',
  },
  {
    path: fromRoot('.aider.conf.yml'),
    format: 'aider',
  },
];

function renderMdc(content) {
  return `---
description: Encore project invariants and conventions
globs:
alwaysApply: true
---

${content}`;
}

function renderAider() {
  return `# do not edit — generated from AGENTS.md
read:
  - AGENTS.md
`;
}

for (const target of targets) {
  mkdirSync(dirname(target.path), { recursive: true });

  let body;
  switch (target.format) {
    case 'mdc':
      body = renderMdc(agentsContent);
      break;
    case 'aider':
      body = renderAider();
      break;
    default:
      body = agentsContent;
  }

  const banner =
    target.format === 'mdc'
      ? '<!-- do not edit — generated from AGENTS.md -->'
      : target.format === 'aider'
        ? ''
        : GENERATED_BANNER.agents;

  const output = banner ? withBanner(banner, body) : body;
  writeFileSync(target.path, output, 'utf8');
  console.log(`rules:sync — wrote ${target.path.replace(fromRoot(), '.')}`);
}

console.log('rules:sync — done.');

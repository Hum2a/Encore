#!/usr/bin/env node
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import {
  mergeEnvFiles,
  parseCommentedEnvLine,
  parseEnvKeyNames,
  parseEnvKeys,
} from './lib/env-merge.mjs';

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(`    ${err.message}`);
    failed++;
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const dir = mkdtempSync(join(tmpdir(), 'encore-env-merge-'));

try {
  test('parseEnvKeys ignores comments', () => {
    const keys = parseEnvKeys('FOO=1\n# BAR=2\n');
    assert(keys.has('FOO'), 'active key');
    assert(!keys.has('BAR'), 'commented key ignored for values');
  });

  test('parseCommentedEnvLine accepts template keys', () => {
    const a = parseCommentedEnvLine('# TURNSTILE_SITE_KEY=');
    assert(a?.key === 'TURNSTILE_SITE_KEY', 'key');
    const b = parseCommentedEnvLine('# RESEND_API_KEY=             # magic-link email');
    assert(b?.key === 'RESEND_API_KEY', 'key with trailing comment');
    assert(parseCommentedEnvLine('# ── Auth ──') === null, 'section header');
    assert(parseCommentedEnvLine('# just a note') === null, 'prose comment');
  });

  test('parseEnvKeyNames includes commented templates', () => {
    const names = parseEnvKeyNames('FOO=1\n# BAR=\n# note\n');
    assert(names.has('FOO') && names.has('BAR'), 'both');
    assert(!names.has('note'), 'prose skipped');
  });

  const examplePath = join(dir, '.env.example');
  const targetPath = join(dir, '.env');

  writeFileSync(
    examplePath,
    `# comment
EXISTING_KEY=from_example
NEW_KEY=added_value
ANOTHER=new
# OPTIONAL_NEW=
# ALREADY_COMMENTED=
# RESEND_API_KEY=             # magic-link email
`,
  );

  writeFileSync(
    targetPath,
    `EXISTING_KEY=user_value
# ALREADY_COMMENTED=
`,
  );

  test('adds missing active and commented keys', () => {
    const result = mergeEnvFiles({ examplePath, targetPath });
    assert(result.added.includes('NEW_KEY'), 'should add NEW_KEY');
    assert(result.added.includes('ANOTHER'), 'should add ANOTHER');
    assert(result.added.includes('OPTIONAL_NEW'), 'should add OPTIONAL_NEW');
    assert(result.added.includes('RESEND_API_KEY'), 'should add commented RESEND_API_KEY');
    assert(!result.added.includes('EXISTING_KEY'), 'should not add EXISTING_KEY');
    assert(!result.added.includes('ALREADY_COMMENTED'), 'should not re-add commented key');
  });

  test('never overwrites existing values', () => {
    const content = readFileSync(targetPath, 'utf8');
    assert(content.includes('EXISTING_KEY=user_value'), 'must preserve user value');
    assert(!content.includes('EXISTING_KEY=from_example'), 'must not clobber with example value');
    assert(content.includes('# OPTIONAL_NEW='), 'commented template preserved');
    assert(content.includes('# RESEND_API_KEY='), 'commented key with inline note');
  });

  test('is idempotent on second run', () => {
    const result = mergeEnvFiles({ examplePath, targetPath });
    assert(result.added.length === 0, 'second run should add nothing');
  });
} finally {
  rmSync(dir, { recursive: true, force: true });
}

console.log(`\nenv-merge tests: ${passed} passed, ${failed} failed\n`);
process.exit(failed > 0 ? 1 : 0);

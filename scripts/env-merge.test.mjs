#!/usr/bin/env node
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { mergeEnvFiles } from './lib/env-merge.mjs';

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
  const examplePath = join(dir, '.env.example');
  const targetPath = join(dir, '.env');

  writeFileSync(
    examplePath,
    `# comment
EXISTING_KEY=from_example
NEW_KEY=added_value
ANOTHER=new
`,
  );

  writeFileSync(targetPath, `EXISTING_KEY=user_value\n`);

  test('adds only missing keys', () => {
    const result = mergeEnvFiles({ examplePath, targetPath });
    assert(result.added.includes('NEW_KEY'), 'should add NEW_KEY');
    assert(result.added.includes('ANOTHER'), 'should add ANOTHER');
    assert(!result.added.includes('EXISTING_KEY'), 'should not add EXISTING_KEY');
  });

  test('never overwrites existing values', () => {
    const content = readFileSync(targetPath, 'utf8');
    assert(content.includes('EXISTING_KEY=user_value'), 'must preserve user value');
    assert(!content.includes('EXISTING_KEY=from_example'), 'must not clobber with example value');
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

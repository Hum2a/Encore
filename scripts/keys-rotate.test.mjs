#!/usr/bin/env node
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { upsertEnvValue } from './lib/env-merge.mjs';
import { rotateKeysInFiles, resolveKeyDefinitions } from './lib/keys.mjs';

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

console.log('keys-rotate / env upsert\n');

test('upsertEnvValue updates active key and activates commented template', () => {
  const dir = mkdtempSync(join(tmpdir(), 'encore-env-'));
  const path = join(dir, '.dev.vars');
  writeFileSync(path, 'FOO=old\n# CRON_SECRET=\nBAR=1\n', 'utf8');
  assert(upsertEnvValue(path, 'FOO', 'new') === 'updated', 'FOO updated');
  assert(upsertEnvValue(path, 'CRON_SECRET', 'abc') === 'updated', 'CRON activated');
  const text = readFileSync(path, 'utf8');
  assert(text.includes('FOO=new'), 'FOO value');
  assert(text.includes('CRON_SECRET=abc'), 'CRON value');
  assert(!text.includes('# CRON_SECRET='), 'comment removed');
});

test('rotateKeysInFiles writes same values to paired files', () => {
  const dir = mkdtempSync(join(tmpdir(), 'encore-keys-'));
  const a = join(dir, '.env');
  const b = join(dir, '.dev.vars');
  writeFileSync(a, 'SESSION_SECRET=old\n', 'utf8');
  writeFileSync(b, '', 'utf8');
  const defs = resolveKeyDefinitions(['SESSION_SECRET']);
  const { values } = rotateKeysInFiles({ filePaths: [a, b], definitions: defs });
  assert(readFileSync(a, 'utf8').includes(`SESSION_SECRET=${values.SESSION_SECRET}`), 'a');
  assert(readFileSync(b, 'utf8').includes(`SESSION_SECRET=${values.SESSION_SECRET}`), 'b');
  assert(values.SESSION_SECRET !== 'old', 'changed');
});

test('resolveKeyDefinitions refuses third-party keys', () => {
  for (const key of ['RESEND_API_KEY', 'BETTER_AUTH_SECRET']) {
    let threw = false;
    try {
      resolveKeyDefinitions([key]);
    } catch (err) {
      threw = true;
      assert(String(err.message).includes('third-party'), `${key} message`);
    }
    assert(threw, `${key} should throw`);
  }
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);

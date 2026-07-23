#!/usr/bin/env node
/**
 * Staging smoke: send one magic / verify / reset email via Resend.
 *
 * Usage:
 *   SMOKE_EMAIL=you@example.com ENCORE_ENV=staging node scripts/smoke-auth-email.mjs
 *
 * Loads RESEND_API_KEY from .dev.vars.staging (or process env).
 */
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const to = process.env.SMOKE_EMAIL;
if (!to) {
  console.error('Set SMOKE_EMAIL to the inbox that should receive the three test messages.');
  process.exit(1);
}

function loadDotEnv(filePath) {
  if (!existsSync(filePath)) return {};
  const out = {};
  for (const line of readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    out[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1);
  }
  return out;
}

const encoreEnv = process.env.ENCORE_ENV || 'staging';
const fileVars = {
  ...loadDotEnv(resolve(root, '.dev.vars')),
  ...loadDotEnv(resolve(root, `.dev.vars.${encoreEnv === 'prod' ? 'production' : encoreEnv}`)),
};
const apiKey = process.env.RESEND_API_KEY || fileVars.RESEND_API_KEY;
if (!apiKey) {
  console.error('RESEND_API_KEY missing (set env or .dev.vars.staging).');
  process.exit(1);
}

const kinds = [
  {
    kind: 'magic',
    from: 'Encore <magic@encore.casa>',
    subject: '[smoke] Encore magic link',
    url: 'https://staging.encore.casa/auth/magic?smoke=1',
  },
  {
    kind: 'verify',
    from: 'Encore <verify@encore.casa>',
    subject: '[smoke] Encore verify email',
    url: 'https://staging.encore.casa/auth/verify?smoke=1',
  },
  {
    kind: 'reset',
    from: 'Encore <reset@encore.casa>',
    subject: '[smoke] Encore password reset',
    url: 'https://staging.encore.casa/auth/reset?smoke=1',
  },
];

let failed = 0;
for (const k of kinds) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: k.from,
      to: [to],
      subject: k.subject,
      text: `Encore auth email smoke (${k.kind}).\n\n${k.url}\n`,
      html: `<p>Encore auth email smoke (<strong>${k.kind}</strong>).</p><p><a href="${k.url}">Open link</a></p>`,
    }),
  });
  const body = await res.text();
  if (!res.ok) {
    console.error(`FAIL ${k.kind} from=${k.from}: ${res.status} ${body}`);
    failed += 1;
  } else {
    console.log(`OK   ${k.kind} from=${k.from}`);
  }
}

process.exit(failed ? 1 : 0);

#!/usr/bin/env node
/** Ensure apps/web/dist exists so wrangler [assets] can start locally. */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { fromRoot } from './lib/paths.mjs';

const dist = fromRoot('apps/web/dist');
const index = fromRoot('apps/web/dist/index.html');
if (!existsSync(index)) {
  mkdirSync(dist, { recursive: true });
  writeFileSync(
    index,
    '<!doctype html><html><body><p>Build web with <code>npm run build -w @encore/web</code> for the SPA.</p></body></html>\n',
    'utf8',
  );
  console.log('ensure-web-dist — wrote placeholder apps/web/dist/index.html');
}

#!/usr/bin/env node
/**
 * Renders the Summit social card (apps/web/public/summit/og-summit.png,
 * 1200x630) from HTML with Playwright: Encore branding, the Mt. Silver stage
 * palette and mirrored sprites. Re-run after a design change and commit the PNG.
 *
 *   node scripts/summit-og.mjs
 */
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { fromRoot } from './lib/paths.mjs';

const sprite = (path) =>
  `data:image/png;base64,${readFileSync(fromRoot(`apps/web/public/summit/sprites/${path}`)).toString('base64')}`;

const html = `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,700&family=Source+Sans+3:wght@600&display=swap" rel="stylesheet">
<style>
  html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; }
  body { background: linear-gradient(180deg, #1b2440 0%, #46557a 100%); font-family: 'Source Sans 3', sans-serif; color: #fff; position: relative; }
  .peak { position: absolute; left: 0; right: 0; bottom: 150px; height: 170px;
    background: #c9d5e6; clip-path: polygon(0 100%, 18% 55%, 30% 72%, 58% 10%, 74% 60%, 86% 34%, 100% 100%); }
  .snow { position: absolute; left: 0; right: 0; bottom: 0; height: 152px; background: #e8eef5; }
  .copy { position: absolute; left: 72px; top: 64px; }
  .brand { font-size: 30px; letter-spacing: 0.08em; text-transform: uppercase; opacity: 0.85; }
  h1 { font-family: 'Fraunces', serif; font-size: 112px; margin: 6px 0 0; line-height: 1; }
  p { font-size: 34px; margin: 18px 0 0; max-width: 620px; }
  .team { position: absolute; left: 640px; bottom: 36px; display: flex; gap: 24px; align-items: flex-end; }
  .team img { width: 224px; height: 224px; image-rendering: pixelated; }
  .red { position: absolute; right: 120px; top: 206px; width: 168px; height: 168px; image-rendering: pixelated; }
</style></head><body>
<div class="peak"></div><div class="snow"></div>
<div class="copy">
  <div class="brand">Encore</div>
  <h1>Summit</h1>
  <p>One Pokémon battle a day. Everyone gets the same six. Can you beat Red?</p>
</div>
<img class="red" src="${sprite('trainers/red-gen3.png')}" alt="">
<div class="team">
  <img src="${sprite('gen3-back/gengar.png')}" alt="">
  <img src="${sprite('gen3/snorlax.png')}" alt="">
</div>
</body></html>`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(html, { waitUntil: 'networkidle' });
  await page.screenshot({ path: fromRoot('apps/web/public/summit/og-summit.png') });
  console.log('Wrote apps/web/public/summit/og-summit.png');
} finally {
  await browser.close();
}

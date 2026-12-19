// Renders public/favicon.svg into the PNG icons the PWA manifest needs.
// Usage: node scripts/make-icons.mjs  (uses the Playwright Chromium on this machine)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const svg = readFileSync(resolve('public/favicon.svg'), 'utf8');
const maskable = svg.replace('rx="112"', 'rx="0"').replace(/<path|<circle/g, (m) => m).replace(
  '<rect width="512" height="512" rx="0" fill="url(#bg)"/>',
  '<rect width="512" height="512" fill="url(#bg)"/><g transform="translate(51.2 51.2) scale(0.8)">',
).replace('</svg>', '</g></svg>');

const targets = [
  { file: 'pwa-192.png', size: 192, src: svg },
  { file: 'pwa-512.png', size: 512, src: svg },
  { file: 'apple-touch-icon.png', size: 180, src: maskable },
  { file: 'pwa-maskable-512.png', size: 512, src: maskable },
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const t of targets) {
  await page.setViewportSize({ width: t.size, height: t.size });
  await page.setContent(
    `<html><body style="margin:0;background:transparent">${t.src.replace('<svg ', `<svg width="${t.size}" height="${t.size}" `)}</body></html>`,
  );
  await page.screenshot({ path: resolve('public', t.file), omitBackground: true });
  console.log('wrote', t.file);
}
await browser.close();

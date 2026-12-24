// Turns one picture into every icon the app needs.
// Usage: npm run icons -- path/to/icon.png   (square, 1024 x 1024 or bigger, picture right to the edges)
// Without a path it uses assets/icon.png if it's there, otherwise assets/icon.svg.
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');

const file = process.argv[2] ?? (existsSync('assets/icon.png') ? 'assets/icon.png' : 'assets/icon.svg');
const type = { '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' }[extname(file).toLowerCase()];
if (!type) throw new Error('Use a PNG, JPG, WebP or SVG');
const src = `data:${type};base64,${readFileSync(resolve(file)).toString('base64')}`;

const targets = [
  { file: 'favicon.png', size: 64, radius: '22%' },
  { file: 'pwa-192.png', size: 192, radius: '22%' },
  { file: 'pwa-512.png', size: 512, radius: '22%' },
  // Phones cut these to shape themselves, so they go right to the edges.
  { file: 'apple-touch-icon.png', size: 180, radius: '0' },
  { file: 'pwa-maskable-512.png', size: 512, radius: '0' },
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const t of targets) {
  await page.setViewportSize({ width: t.size, height: t.size });
  await page.setContent(`<body style="margin:0;background:${t.radius === '0' ? '#0f1512' : 'transparent'}"><img src="${src}" style="display:block;width:100vw;height:100vh;object-fit:cover;border-radius:${t.radius}">`);
  await page.locator('img').evaluate((img) => img.decode());
  await page.screenshot({ path: resolve('public', t.file), omitBackground: true });
  console.log('wrote', t.file);
}
await browser.close();

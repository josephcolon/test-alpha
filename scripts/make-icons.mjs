// Renders the app icons from the in-repo SVG (src/art/icons.ts, appIconSvg).
// Usage: npm run icons   (needs the Playwright Chromium that the tests use)
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'public', 'icons');
mkdirSync(out, { recursive: true });

const server = await createServer({ root, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { appIconSvg } = await server.ssrLoadModule('/src/art/icons.ts');
const svg = appIconSvg();
await server.close();

// name, size, share of the canvas the picture fills (the picture is full bleed with its subject inside the maskable safe zone)
const targets = [
  ['icon-192.png', 192, 1],
  ['icon-512.png', 512, 1],
  ['icon-maskable-512.png', 512, 1],
  ['apple-touch-icon.png', 180, 1],
];

const browser = await chromium.launch();
for (const [name, size, fill] of targets) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  const inner = Math.round(size * fill);
  await page.setContent(
    `<style>html,body{margin:0;width:${size}px;height:${size}px;display:grid;place-items:center;background:${fill < 1 ? '#8e86c9' : 'transparent'}}` +
      `div{width:${inner}px;height:${inner}px}svg{display:block;width:100%;height:100%}</style><div>${svg}</div>`,
  );
  await page.screenshot({ path: path.join(out, name), omitBackground: false });
  await page.close();
  console.log('wrote', name);
}
await browser.close();

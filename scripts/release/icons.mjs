/**
 * The icons of the site, made from the game itself: the unicorn and the truck as they stand on the
 * card "play together", with a bit of sky drawn above them.
 *   npm run release:build && npm run release:icons      (then build again, so that the site has them)
 * Needs the Chromium of the tests.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const out = path.join(root, 'lab', 'island', 'public', 'icons');
mkdirSync(out, { recursive: true });
const site = await serve(process.env.SITE ?? path.join(root, 'site'), 0);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 4 });

/** The card in the shape we need: `wide` is how much meadow lies left and right of the two. */
const shoot = async (wide) => {
  await p.goto(`${site.url}?nosave&calm&manual&q=4`);
  await p.waitForFunction(() => window.__island);
  await p.addStyleTag({ content: `.title h1,.gate,.hush{display:none!important}#ui .card{display:none!important}#ui .card.both{display:flex!important;border:0!important;border-radius:0!important;box-shadow:none!important;width:${Math.round(256 * wide)}px!important;height:256px!important}` });
  await p.evaluate(() => { __island.step(0.5); __island.draw(); });
  await p.waitForTimeout(400);
  await p.evaluate(() => __island.draw());
  // A little inside the card: its very edge lies between two pixels.
  const r = await p.locator('.card.both').boundingBox();
  return (await p.screenshot({ clip: { x: r.x + 3, y: r.y + 3, width: r.width - 6, height: r.height - 6 } })).toString('base64');
};
const paint = async (name, size, wide, low) => {
  const png = await shoot(wide);
  const data = await p.evaluate(async ({ png, size, low }) => {
    const im = new Image();
    im.src = 'data:image/png;base64,' + png;
    await im.decode();
    const c = document.createElement('canvas'), x = c.getContext('2d'), h = (size * im.height) / im.width, top = size - h - low * size;
    c.width = c.height = size;
    x.imageSmoothingQuality = 'high';
    const at = (px, py) => { const d = document.createElement('canvas').getContext('2d'); d.drawImage(im, -px, -py); return `rgb(${[...d.getImageData(0, 0, 1, 1).data].slice(0, 3).join()})`; };
    x.fillStyle = at(4, 4);
    x.fillRect(0, 0, size, size);
    // A low sun and one cloud in the empty sky.
    x.fillStyle = '#ffe08f'; x.beginPath(); x.arc(size * 0.7, top + size * 0.02, size * 0.105, 0, 7); x.fill();
    x.fillStyle = '#fffaf0';
    for (const [cx, cy, r] of [[0.27, 0.035, 0.05], [0.335, 0.005, 0.068], [0.405, 0.035, 0.05]]) { x.beginPath(); x.arc(size * cx, top + size * cy, size * r, 0, 7); x.fill(); }
    x.fillRect(size * 0.27, top + size * 0.035, size * 0.135, size * 0.05);
    // The card without its own sky, so that sun and cloud stay.
    const k = document.createElement('canvas'), y = k.getContext('2d', { willReadFrequently: true });
    k.width = im.width; k.height = im.height; y.drawImage(im, 0, 0);
    const d = y.getImageData(0, 0, k.width, k.height), [r0, g0, b0] = d.data.slice((4 * k.width + 4) * 4);
    for (let i = 0; i < d.data.length; i += 4) if (Math.abs(d.data[i] - r0) + Math.abs(d.data[i + 1] - g0) + Math.abs(d.data[i + 2] - b0) < 5) d.data[i + 3] = 0;
    y.putImageData(d, 0, 0);
    x.drawImage(k, 0, top, size, h);
    if (low) x.drawImage(im, 0, im.height - 3, im.width, 1, 0, Math.floor(top + h) - 1, size, size);
    return c.toDataURL('image/png').split(',')[1];
  }, { png, size, low });
  writeFileSync(path.join(out, name), Buffer.from(data, 'base64'));
  console.log('wrote', name);
};
await paint('isles-512.png', 512, 1.36, 0.05);
await paint('isles-192.png', 192, 1.36, 0.05);
await paint('isles-180.png', 180, 1.36, 0.05);
await paint('isles-maskable-512.png', 512, 1.72, 0.17);
await b.close();
site.close();

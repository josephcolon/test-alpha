/**
 * Small-art sheet (development only; not part of the production build).
 * Open /road-home/dev/art-small.html while `npx vite` is running.
 *
 *   (no parameter)   a scrolling sheet of everything, large and at real sizes
 *   ?page=field      the pieces on the real play field (scaled like the game),
 *                    with the demonstration hand tapping a tile
 *   ?page=turn       the "turn me sideways" picture, full screen
 *   ?page=icon       the app icon alone, full bleed (for exporting PNGs)
 */
import '../src/ui/ui.css';
import { appIconSvg, HAND, handSvg, iconSvg, keepsakeSvg, pictureSvg, turnSidewaysSvg, type IconName } from '../src/art';
import type { KeepsakeKind } from '../src/core/types';

const PICTURES = ['igloo', 'ink', 'iguana', 'necklace', 'ostrich', 'pan', 'mat', 'pot', 'top', 'mop', 'cup', 'fan', 'bat'];
const KEEPSAKES: KeepsakeKind[] = ['flowerBox', 'flag', 'tireSwing', 'cone', 'lantern'];
const ICONS: IconName[] = ['lock', 'muted', 'buckle', 'check', 'zz', 'swap', 'rotate', 'home', 'heart', 'photo', 'close'];

const page = new URLSearchParams(location.search).get('page') ?? 'sheet';

function box(markup: string, w: number, h: number, extra = ''): string {
  return `<div style="width:${w}px;height:${h}px;${extra}">${markup}</div>`;
}
function cell(inner: string, label: string): string {
  return `<div class="cell">${inner}<span>${label}</span></div>`;
}
/** A paper choice tile holding a picture, sized in design units (rem / 10). */
function tile(markup: string, units: number): string {
  const pad = units * 0.06;
  return `<div class="rh-tile" style="width:${units / 10}rem;height:${units / 10}rem;padding:${pad / 10}rem"><div style="width:100%;height:100%">${markup}</div></div>`;
}

function sheet(): void {
  document.documentElement.classList.add('sheet');
  const app = document.getElementById('app') as HTMLElement;
  const pictures = PICTURES.map((id) => cell(tile(pictureSvg(id) ?? '', 90), id)).join('');
  const picturesBig = PICTURES.map((id) => cell(tile(pictureSvg(id) ?? '', 200), id)).join('');
  const keepsRow = (size: number, cls: string): string =>
    `<div class="row ${cls}" style="border-radius:14px;padding:10px 16px 8px;gap:${size > 30 ? 16 : 12}px">${KEEPSAKES.map((k) => box(keepsakeSvg(k), size, size)).join('')}</div>`;
  const keepsBig = KEEPSAKES.map((k) => cell(box(keepsakeSvg(k), 180, 180, 'background:#bfe3a6;border-radius:14px'), k)).join('');
  const iconRow = (size: number, colour: string, bg: string): string =>
    `<div class="row" style="background:${bg};color:${colour};border-radius:14px;padding:10px 12px;gap:${size > 30 ? 12 : 10}px;align-items:center">${ICONS.map((n) => box(iconSvg(n), size, size)).join('')}</div>`;
  const iconsBig = ICONS.map((n) => cell(box(iconSvg(n), 96, 96, 'color:var(--ink);background:var(--paper);border-radius:14px;padding:12px;box-sizing:border-box'), n)).join('');
  const appIcon = (size: number, radius: string): string =>
    box(appIconSvg(), size, size, `border-radius:${radius};overflow:hidden;flex:none`);
  const handOnTile =
    `<div style="position:relative;width:170px;height:150px">` +
    `<div style="position:absolute;left:10px;top:10px">${tile(pictureSvg('cup') ?? '', 90)}</div>` +
    `<div style="position:absolute;left:${55 - HAND.tipX}px;top:${55 - HAND.tipY}px;width:${HAND.w}px;height:${HAND.h}px">${handSvg()}</div></div>`;
  const handDot = (scale: number, bg: string): string =>
    `<div style="position:relative;width:${HAND.w * scale + 30}px;height:${HAND.h * scale + 30}px;background:${bg};border-radius:14px">` +
    `<div style="position:absolute;left:15px;top:15px;width:${HAND.w * scale}px;height:${HAND.h * scale}px">${handSvg()}</div>` +
    `<div style="position:absolute;left:${15 + HAND.tipX * scale - 2}px;top:${15 + HAND.tipY * scale - 2}px;width:4px;height:4px;border-radius:50%;background:#e0457a"></div></div>`;

  app.innerHTML =
    '<h1>Road Home: small art</h1>' +
    '<p>For grown-ups, not part of the game. Also: <a href="?page=field">on the play field</a>, <a href="?page=turn">turn me sideways</a>, <a href="?page=icon">app icon alone</a>.</p>' +
    '<h2 id="pictures">Pictures at 90 units on a tile</h2>' +
    `<div class="row">${pictures}</div>` +
    '<h2 id="pictures-big">Pictures, large</h2>' +
    `<div class="row">${picturesBig}</div>` +
    '<h2 id="keepsakes">Keepsakes at 18 and 54 units (meadow, dusk, house wall)</h2>' +
    `<div class="row">${keepsRow(18, 'grass')}${keepsRow(18, 'dusk')}${keepsRow(18, 'wall')}${keepsRow(54, 'grass')}${keepsRow(54, 'dusk')}</div>` +
    '<h2 id="keepsakes-big">Keepsakes, large</h2>' +
    `<div class="row">${keepsBig}</div>` +
    '<h2 id="icons">Icons at 20 and 44 px: ink on paper, paper on player colours</h2>' +
    `<div class="row">${iconRow(20, 'var(--ink)', 'var(--paper)')}${iconRow(20, 'var(--paper)', 'var(--p1)')}${iconRow(20, 'var(--paper)', 'var(--p2)')}${iconRow(20, 'var(--ink)', 'var(--gold)')}</div>` +
    `<div class="row" style="margin-top:10px">${iconRow(44, 'var(--ink)', 'var(--paper)')}${iconRow(44, 'var(--paper)', 'var(--p1)')}</div>` +
    `<div class="row" style="margin-top:10px">${iconRow(44, 'var(--paper)', 'var(--p2)')}${iconRow(44, 'var(--ink-soft)', '#f4ead8')}</div>` +
    `<div class="row" style="margin-top:10px">${iconsBig}</div>` +
    '<h2 id="hand">The hand (the dot marks HAND.tipX, HAND.tipY)</h2>' +
    `<div class="row">${handOnTile}${handDot(1, '#bfe3a6')}${handDot(1, 'var(--p2)')}${handDot(1, 'var(--paper)')}${handDot(4, '#bfe3a6')}${handDot(4, 'var(--paper)')}</div>` +
    '<h2 id="turn">Turn me sideways</h2>' +
    `<div class="row">${box(turnSidewaysSvg(), 400, 320, 'background:#f4ead8;border-radius:14px')}${box(turnSidewaysSvg(), 200, 160, 'background:var(--p1-soft);border-radius:14px')}</div>` +
    '<h2 id="app-icon">App icon: 512, 180 and 60 px; rounded square and circle crops</h2>' +
    `<div class="row">${appIcon(512, '22.5%')}${appIcon(512, '50%')}</div>` +
    `<div class="row" style="margin-top:14px">${appIcon(180, '22.5%')}${appIcon(180, '50%')}${appIcon(60, '22.5%')}${appIcon(60, '50%')}${appIcon(60, '0')}</div>`;
}

async function field(): Promise<void> {
  const [{ boot }, { stage }, { el, sprite, place }, { Scope }, { createDemoHand }] = await Promise.all([
    import('../src/boot'),
    import('../src/core/stage'),
    import('../src/core/dom'),
    import('../src/core/time'),
    import('../src/ui/hand'),
  ]);
  await boot();
  const layer = el('div');
  layer.style.cssText = 'position:absolute;inset:0;background:#bfe3a6;';
  stage.field.append(layer);
  // thirteen tiles, 90 units each, in two rows
  PICTURES.forEach((id, i) => {
    const row = i < 7 ? 0 : 1;
    const col = row === 0 ? i : i - 7;
    const t = el('div');
    t.style.cssText = `position:absolute;left:${(8 + col * 98) / 10}rem;top:${(10 + row * 102) / 10}rem;`;
    t.innerHTML = tile(pictureSvg(id) ?? '', 90);
    layer.append(t);
  });
  // keepsakes at board size (18) and picker size (54), standing on y = 300
  KEEPSAKES.forEach((k, i) => {
    const small = sprite(keepsakeSvg(k), 18, 18);
    place(small, 30 + i * 30, 250);
    const big = sprite(keepsakeSvg(k), 54, 54);
    place(big, 50 + i * 70, 330);
    layer.append(small, big);
  });
  // icons at 44 px equivalents on player cushions
  const icons = el('div');
  icons.style.cssText = 'position:absolute;left:40rem;top:23rem;display:flex;gap:1.4rem 0.6rem;flex-wrap:wrap;width:28rem;color:var(--paper)';
  icons.innerHTML = ICONS.map(
    (n, i) =>
      `<div class="rh-cushion" data-player="${i % 2 ? 'p1' : 'p2'}" style="--r:1.2rem;width:4.4rem;height:4.4rem;padding:0.9rem">${iconSvg(n)}</div>`,
  ).join('');
  layer.append(icons);
  const hand = createDemoHand(layer, new Scope());
  hand.loop(() => ({ x: 8 + 98 * 3 + 45, y: 10 + 102 + 45 }), { firstMs: 300, everyMs: 1200 });
}

function full(markup: string, bg: string, w: string, h: string): void {
  document.body.style.cssText = `margin:0;background:${bg};display:grid;place-items:center;min-height:100vh`;
  (document.getElementById('app') as HTMLElement).innerHTML = `<div style="width:${w};height:${h}">${markup}</div>`;
  const svg = document.querySelector('svg');
  if (svg) svg.style.cssText = 'display:block;width:100%;height:100%';
}

if (page === 'field') void field();
else if (page === 'turn') full(turnSidewaysSvg(), '#eadcfb', 'min(90vw, 112.5vh)', 'min(72vw, 90vh)');
else if (page === 'icon') full(appIconSvg(), '#000', '100vmin', '100vmin');
else sheet();

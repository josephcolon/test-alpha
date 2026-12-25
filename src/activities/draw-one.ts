/**
 * Props for player one's learning stops: the little friends, the places over
 * the bridge, letter planks, party food and the paint bowl. Pure functions
 * returning SVG markup in the soft toy look (no outlines, filters or masks).
 */
import { cloth, DYE, dyeDeep, dyeLight, palette } from '../art';
import { at, circle, ellipse, group, n, path, rect, shadow, soft, starPath, stroke, svg } from '../art/toy';
import { esc } from '../core/dom';
import { shelf } from '../core/supplies';
import type { DyeColor, Fabric } from '../core/types';
import { BRIDGE, fitFont } from './draw-lina-a';

/* ---------- Friends ---------- */

export const FRIENDS = ['bunny', 'bear', 'kitten', 'mouse', 'fox', 'chick'] as const;
export type FriendKind = (typeof FRIENDS)[number];

const COAT: Record<FriendKind, { main: string; light: string; deep: string; inner: string }> = {
  bunny: { main: '#f7eef6', light: '#ffffff', deep: '#dccfe6', inner: '#f8b6cd' },
  bear: { main: '#d9ae88', light: '#f3dcc3', deep: '#bd8f6c', inner: '#f3dcc3' },
  kitten: { main: '#ffc68f', light: '#fff0dc', deep: '#ea9f63', inner: '#f8b6cd' },
  mouse: { main: '#c9c4de', light: '#eceaf6', deep: '#a5a0c4', inner: '#f8b6cd' },
  fox: { main: '#ffa777', light: '#fff3e4', deep: '#e5824f', inner: '#7a5b6e' },
  chick: { main: '#ffe07a', light: '#fff3c4', deep: '#f0bd45', inner: '#ffb070' },
};

/** A small round friend looking at you, viewBox 0 0 80 96, standing on y = 90. */
export function friendSvg(kind: FriendKind, scarf: DyeColor = 'aqua'): string {
  const c = COAT[kind];
  const ear = (x: number, side: 1 | -1): string => {
    if (kind === 'bunny') return at(x + side * 1, 18, ellipse(0, 0, 7, 17, c.main, { transform: `rotate(${side * 9})` }) + ellipse(0, 1, 3.4, 12, c.inner, { transform: `rotate(${side * 9})`, opacity: 0.75 }));
    if (kind === 'bear') return circle(x + side * 6, 20, 9, c.deep) + circle(x + side * 6, 21, 5, c.inner);
    if (kind === 'mouse') return circle(x + side * 9, 20, 13, c.main) + circle(x + side * 9, 21, 8.4, c.inner, { opacity: 0.8 });
    if (kind === 'chick') return '';
    return soft(`M${x - 9} 26L${x + side * 8} 7L${x + 9} 26Z`, c.main, 5) + soft(`M${x - 3} 24L${x + side * 6} 14L${x + 5} 24Z`, c.inner, 2, { opacity: 0.8 });
  };
  const muzzle =
    kind === 'chick'
      ? soft('M34.6 43.5H45.4L40 50Z', '#ffa75a', 3)
      : (kind === 'fox' ? path('M17.6 42Q28 38 40 46Q52 38 62.4 42Q58 58.6 40 59Q22 58.6 17.6 42Z', c.light) : ellipse(40, 48, 11.4, 8.4, c.light)) +
        ellipse(40, 44, 3.6, 2.7, kind === 'bear' || kind === 'fox' ? '#6b5571' : '#ee8fae') +
        stroke('M35.4 49.4Q38 52.4 40 49.4Q42 52.4 44.6 49.4', '#8a7192', 1.9);
  const feet = kind === 'chick' ? ellipse(31, 89, 7, 3.4, '#ffa75a') + ellipse(49, 89, 7, 3.4, '#ffa75a') : ellipse(29, 87, 9, 5, c.deep) + ellipse(51, 87, 9, 5, c.deep);
  return svg(
    '0 0 80 96',
    shadow(40, 91, 25, 4) +
      feet +
      path('M18 72C18 58 27 52 40 52C53 52 62 58 62 72C62 84 53 89 40 89C27 89 18 84 18 72Z', c.main) +
      ellipse(40, 75, 12.6, 11.4, c.light) +
      ellipse(18.4, 68, 5.4, 9, c.deep, { transform: 'rotate(22 18.4 68)' }) +
      ellipse(61.6, 68, 5.4, 9, c.deep, { transform: 'rotate(-22 61.6 68)' }) +
      ear(26, -1) + ear(54, 1) +
      (kind === 'chick' ? soft('M36 15Q34 7 39 9Q41 3 43 9Q48 8 44 15Z', c.deep, 2) : '') +
      path('M14 38C14 23 25 14 40 14C55 14 66 23 66 38C66 52 55 60 40 60C25 60 14 52 14 38Z', c.main) +
      ellipse(33, 21, 11, 4.4, c.light, { opacity: 0.7 }) +
      muzzle +
      circle(21.6, 46, 4.4, '#f9a9b8', { opacity: 0.55 }) + circle(58.4, 46, 4.4, '#f9a9b8', { opacity: 0.55 }) +
      ellipse(28.6, 37, 4.3, 5.4, palette.eye) + circle(30.1, 34.8, 1.7, '#ffffff') +
      ellipse(51.4, 37, 4.3, 5.4, palette.eye) + circle(52.9, 34.8, 1.7, '#ffffff') +
      path('M22 58Q40 67 58 58L58.6 63.6Q40 73 21.4 63.6Z', DYE[scarf]) + path('M48 64.4L55 62.6L57 76Q53 78.4 49 77Z', dyeDeep(scarf)),
  );
}

/* ---------- Places over the bridge ---------- */

export const PLACES = ['castle', 'picnic', 'camp', 'balloon', 'slide', 'boat', 'treehouse', 'carousel', 'lighthouse'] as const;
export type PlaceKind = (typeof PLACES)[number];
export const PLACE_SHELF = shelf<PlaceKind>('bridge-place', [...PLACES.slice(0, 5).map((id) => ({ id })), { id: 'boat', level: 2, trips: 2 }, { id: 'treehouse', level: 3, trips: 4 }, { id: 'carousel', level: 4, trips: 5 }, { id: 'lighthouse', level: 5, trips: 7 }]);

const tree = (x: number, y: number, s: number): string =>
  at(x, y, rect(-5, -30, 10, 32, 4, palette.trunk) + circle(0, -48, 26, palette.leafShade) + circle(-14, -42, 18, palette.leaf) + circle(12, -46, 19, palette.leaf) + circle(-3, -60, 18, palette.leafLight), s);

/** One place, viewBox 0 0 124 124, standing on y = 116. */
export function placeSvg(kind: PlaceKind): string {
  const ground = shadow(62, 117, 54, 6, 0.12);
  switch (kind) {
    case 'castle': {
      const tower = (x: number, y: number, w: number, roof: string): string =>
        rect(x, y, w, 116 - y, 5, '#f3ecfd') + rect(x + w - 7, y + 5, 7, 111 - y, 3, '#ddd0f5') + soft(`M${x - 3} ${y + 1}L${x + w / 2} ${y - w * 0.9}L${x + w + 3} ${y + 1}Z`, roof, 5) + rect(x + w / 2 - 4.5, y + 12, 9, 13, 4.5, '#cdbcf0');
      return svg('0 0 124 124', ground + tower(6, 58, 30, '#c9aef3') + tower(88, 58, 30, '#c9aef3') + rect(26, 74, 72, 42, 6, '#f3ecfd') + [30, 53, 76].map((x) => rect(x, 66, 16, 14, 4, '#f3ecfd')).join('') + tower(44, 46, 36, '#f6b3cf') + rect(61, 2, 3, 14, 1.5, '#b9a6d6') + soft('M65 3L78 7L65 11Z', palette.gold, 2) + path('M46 116V96Q46 82 62 82Q78 82 78 96V116Z', '#b9a0e6') + path('M52 116V97Q52 88 62 88Q72 88 72 97V116Z', '#8f74c8'));
    }
    case 'picnic':
      return svg(
        '0 0 124 124',
        ground + tree(28, 104, 1.16) +
          soft('M50 98H108L120 114H40Z', '#ffffff', 6) + soft('M50 98H64L58 114H40Z', '#f8a8c6', 6) + soft('M78 98H93L99 114H80Z', '#f8a8c6', 6) +
          rect(66, 76, 34, 24, 7, '#dba56f') + rect(66, 74, 34, 22, 7, '#f3c592') + stroke('M70 76Q83 52 96 76', '#dba56f', 5) + rect(63, 72, 40, 8, 4, '#fbdcb6') +
          circle(110, 98, 6.6, '#f1837e') + ellipse(111.4, 92, 3.4, 2, palette.leaf) + ellipse(50, 104, 9, 3.4, '#cfe9f5') + circle(50, 100, 5, '#ffd65e'),
      );
    case 'camp':
      return svg(
        '0 0 124 124',
        ground + tree(108, 98, 0.8) +
          soft('M12 112L54 38L98 112Z', dyeDeep('aqua'), 8) + soft('M12 110L54 34L84 110Z', DYE.aqua, 8) + path('M54 48L74 112H36Z', '#5f9fae') + path('M54 48L60 112H34Z', '#fff3cf') + stroke('M54 34V22', '#cfa184', 4) + soft('M56 21L72 26L56 31Z', palette.gold, 2) +
          rect(95, 86, 16, 20, 6, '#ffb070') + rect(98, 90, 10, 13, 4, '#fff1c9') + stroke('M96 87Q103 74 110 87', '#cfa184', 3) + rect(93, 104, 20, 6, 3, '#e5945a'),
      );
    case 'balloon':
      return svg(
        '0 0 124 124',
        ground + stroke('M44 66L50 92M80 66L74 92', '#cfa184', 3) +
          circle(62, 42, 38, dyeDeep('red')) + circle(62, 40, 38, DYE.red) + path('M62 2C48 8 42 24 42 40C42 58 50 70 62 78C74 70 82 58 82 40C82 24 76 8 62 2Z', '#fff3cf') + path('M62 2C57 10 54 24 54 40C54 58 58 70 62 78C66 70 70 58 70 40C70 24 67 10 62 2Z', DYE.aqua) + ellipse(40, 24, 8, 5, '#ffffff', { opacity: 0.5, transform: 'rotate(-40 40 24)' }) +
          rect(46, 92, 32, 24, 8, '#dba56f') + rect(46, 90, 32, 20, 7, '#f3c592') + rect(43, 87, 38, 8, 4, '#fbdcb6'),
      );
    case 'boat':
      return svg(
        '0 0 124 124',
        ellipse(62, 108, 58, 12, '#a6d9ee') + ellipse(62, 105, 50, 8, '#c6e9f6') + rect(58, 14, 6, 80, 3, '#cfa184') + soft('M54 22V80H16Z', '#ffffff', 6) + path('M54 44V60H27L36 46Z', DYE.aqua) + soft('M68 30V80H100Z', DYE.pink, 6) + soft('M58 8L76 14L58 20Z', palette.gold, 2) +
          path('M10 86H114L102 108Q100 112 94 112H30Q24 112 22 108Z', dyeDeep('red')) + path('M10 84H114L103 103Q101 107 95 107H29Q23 107 21 103Z', DYE.red) + rect(12, 84, 100, 8, 4, '#fff3cf') + rect(28, 110, 20, 4, 2, '#ffffff', { opacity: 0.8 }) + rect(74, 113, 24, 4, 2, '#ffffff', { opacity: 0.8 }),
      );
    case 'treehouse':
      return svg(
        '0 0 124 124',
        ground + path('M52 116Q56 88 50 60H76Q70 88 76 116Z', palette.trunk) + circle(30, 44, 26, palette.leafShade) + circle(94, 44, 26, palette.leafShade) + circle(62, 33, 30, palette.leafShade) + circle(34, 38, 22, palette.leaf) + circle(90, 36, 22, palette.leaf) + circle(62, 26, 22, palette.leafLight) +
          rect(30, 46, 64, 38, 7, '#dba56f') + rect(30, 43, 64, 38, 7, '#f3c592') + soft('M24 44L62 20L100 44Z', DYE.red, 7) + rect(54, 54, 18, 27, 8, '#b98a70') + rect(36, 53, 13, 13, 4, '#fff1c9') + rect(77, 53, 13, 13, 4, '#fff1c9') + rect(22, 80, 80, 8, 4, '#dba56f') +
          stroke('M84 88V114M98 88V114', '#cfa184', 4) + [94, 102, 110].map((y) => rect(83, y, 16, 4, 2, '#e9b47f')).join(''),
      );
    case 'carousel':
      return svg(
        '0 0 124 124',
        ground + rect(10, 100, 104, 15, 7.5, dyeDeep('purple')) + rect(10, 97, 104, 14, 7, DYE.purple) + rect(56, 44, 12, 56, 5, '#fff3cf') + [22, 98].map((x) => rect(x - 2.5, 44, 5, 54, 2.5, palette.gold)).join('') +
          [[24, 72, 'pink'], [96, 78, 'aqua']].map(([x, y, c]) => at(x as number, y as number, ellipse(0, 6, 15, 10, DYE[c as DyeColor]) + rect(-12, 10, 5, 14, 2.5, DYE[c as DyeColor]) + rect(7, 10, 5, 14, 2.5, DYE[c as DyeColor]) + path('M6 4L10 -12Q20 -14 22 -4L16 4Z', DYE[c as DyeColor]) + rect(-6, -4, 11, 6, 3, '#ffffff') + circle(15, -7, 1.6, palette.eye))).join('') +
          soft('M6 42Q62 -6 118 42Z', DYE.pink, 6) + path('M38 44Q44 22 62 13Q80 22 86 44Z', '#fff8ee') + [14, 38, 62, 86, 110].map((x, i) => circle(x, 44, 9, i % 2 ? '#fff8ee' : dyeDeep('pink'))).join('') + circle(62, 9, 6, palette.gold),
      );
    case 'lighthouse':
      return svg(
        '0 0 124 124',
        ground + ellipse(62, 112, 46, 9, '#cbd7c0') + ellipse(62, 109, 44, 8, '#dbe8cf') + path('M42 108L50 42H76L84 108Z', '#fffaf2') + path('M49.4 48H76.6L78.6 64H47.4Z', DYE.red) + path('M45.4 80H80.6L82.6 97H43.4Z', DYE.red) + path('M70 42H76L84 108H76Z', palette.shadow, { opacity: 0.08 }) +
          rect(42, 36, 42, 8, 4, dyeDeep('silver')) + circle(63, 24, 26, '#fff1c4', { opacity: 0.55 }) + rect(51, 16, 24, 22, 5, '#fff1c4') + rect(60, 16, 5, 22, 2, '#ffe08a') + soft('M48 16L63 4L78 16Z', DYE.red, 5) + rect(56, 90, 14, 18, 7, '#b98a70') + circle(63, 72, 5, '#cfe4f4'),
      );
    case 'slide':
      return svg(
        '0 0 124 124',
        ground + rect(16, 44, 7, 72, 3.5, '#8fa9d6') + rect(40, 44, 7, 72, 3.5, '#8fa9d6') + [58, 74, 90, 105].map((y) => rect(18, y, 27, 6, 3, '#b8cdf0')).join('') +
          stroke('M46 50C70 52 72 106 114 106', dyeDeep('yellow'), 20) + stroke('M46 47C70 49 72 102 114 102', DYE.yellow, 18) + stroke('M48 45C74 46 74 99 112 99', '#fff1c4', 6, { opacity: 0.8 }) +
          soft('M10 42L31 20L52 42Z', DYE.pink, 6) + rect(12, 42, 40, 7, 3.5, dyeDeep('pink')),
      );
  }
}

/* ---------- The wide stream and its planks ---------- */

/** The gap three planks fill (field units), on the same path as the one-plank scene. */
export const GAP3 = { x: 228, w: 240, slot: 80 } as const;
export const slotX = (i: number): number => GAP3.x + i * GAP3.slot;

/** The path with a stream wide enough for three planks, full field. */
export function streamSceneSvg(): string {
  const { pathY: y, pathH: h } = BRIDGE;
  const base = y + h;
  const bank = (x: number, w: number): string => rect(x, y + 4, w, h, 16, '#e6cfa8') + rect(x, y, w, h - 4, 14, '#f6e4c3');
  const x0 = GAP3.x;
  const x1 = GAP3.x + GAP3.w;
  const ripple = (x: number, ry: number, w: number, o: number): string => rect(x, ry, w, 5, 2.5, '#ffffff', { opacity: o });
  return svg(
    '0 0 694 390',
    ellipse(347, base + 6, 330, 8, palette.shadow, { opacity: 0.07 }) +
      path(`M${x0 - 6} ${y - 6}Q${x0 + 60} ${y - 22} 347 ${y - 18}Q${x1 - 60} ${y - 22} ${x1 + 6} ${y - 6}L${x1 + 16} ${base + 24}Q347 ${base + 44} ${x0 - 16} ${base + 24}Z`, '#a6d9ee') +
      path(`M${x0 - 2} ${y}Q${x0 + 70} ${y - 14} 347 ${y - 10}Q${x1 - 70} ${y - 14} ${x1 + 2} ${y}L${x1 - 6} ${y + 18}Q347 ${y + 10} ${x0 + 6} ${y + 18}Z`, '#c6e9f6') +
      ripple(x0 + 26, base + 8, 28, 0.6) + ripple(x0 + 110, base + 16, 34, 0.55) + ripple(x0 + 184, base + 6, 26, 0.6) +
      bank(-90, x0 + 90 + 8) + bank(x1 - 8, 330) +
      [30, 100, 170, 520, 590].map((x) => ellipse(x, y + 14, 9, 4, '#efd7ae')).join(''),
  );
}

/** An empty place in the bridge: a soft dashed plank, with its letter faintly on it when it should help. viewBox 0 0 80 44. */
export function slotPlankSvg(letter = ''): string {
  return svg('0 0 80 44', rect(4, 4, 72, 34, 12, '#ffffff', { opacity: 0.6 }) + `<rect x="5" y="5" width="70" height="32" rx="11" fill="none" stroke="${palette.p1}" stroke-width="3" stroke-dasharray="8 7" stroke-linecap="round" opacity="0.85"/>` + (letter ? `<text x="40" y="32" text-anchor="middle" font-size="32" font-weight="700" fill="${palette.p1Deep}" opacity="0.5">${esc(letter)}</text>` : ''));
}

/** A plank laid in the bridge with its word or letter, bare or painted. viewBox 0 0 80 44. */
export function laidPlankSvg(text: string, paint: Fabric | null = null): string {
  const fs = fitFont(text, 60, text.length === 1 ? 34 : 25);
  const wood = paint
    ? rect(1, 8, 78, 34, 11, dyeDeep(paint.color)) + cloth((f) => rect(1, 3, 78, 33, 11, f), paint, { scale: 1.5 }) + (text ? rect(10, 7.5, 60, 24, 9, '#fffaf2', { opacity: 0.86 }) : rect(7, 6, 66, 5, 2.5, '#ffffff', { opacity: 0.4 }))
    : rect(1, 8, 78, 34, 11, '#dba56f') + rect(1, 3, 78, 33, 11, '#f3c592') + rect(7, 6, 66, 7, 3.5, '#fbdcb6');
  return svg('0 0 80 44', wood + `<text x="40" y="${n(20 + fs * 0.34)}" text-anchor="middle" font-size="${fs}" font-weight="700" fill="${palette.ink}">${esc(text)}</text>`);
}

/** A letter plank to tap. viewBox 0 0 84 82. */
export function letterPlankSvg(letter: string): string {
  return svg('0 0 84 82', rect(2, 10, 80, 68, 20, '#dba56f') + rect(2, 5, 80, 66, 20, '#f3c592') + rect(10, 10, 64, 14, 7, '#fbdcb6') + circle(13, 60, 3, '#e9b47f') + circle(71, 60, 3, '#e9b47f') + `<text x="42" y="57" text-anchor="middle" font-size="56" font-weight="700" fill="${palette.ink}">${esc(letter)}</text>`);
}

/** A soft cloud that holds a word or a picture. viewBox 0 0 200 88. */
export function cloudCardSvg(): string {
  const puffs = (dy: number, f: string): string => circle(42, 46 + dy, 30, f) + circle(78, 32 + dy, 30, f) + circle(124, 32 + dy, 31, f) + circle(160, 46 + dy, 29, f) + rect(26, 40 + dy, 150, 38, 19, f);
  return svg('0 0 200 88', group(null, puffs(6, '#dcd6ee')) + puffs(0, '#fffdf8'));
}

/* ---------- The royal orders ---------- */

export const TEA_THEMES = ['cakes', 'jewels', 'flowers', 'icecream', 'shells', 'lollies'] as const;
export type TeaTheme = (typeof TEA_THEMES)[number];
export const TEA_SHELF = shelf<TeaTheme>('tea', [{ id: 'cakes' }, { id: 'jewels' }, { id: 'flowers' }, { id: 'icecream', level: 2, trips: 2 }, { id: 'shells', level: 3, trips: 4 }, { id: 'lollies', level: 4, trips: 5 }]);
const GROUP_DYE: readonly [DyeColor, DyeColor] = ['pink', 'aqua'];

/** One thing to put on, in the colour of its group. viewBox 0 0 40 40. */
export function treatSvg(theme: Exclude<TeaTheme, 'jewels'>, g: 0 | 1): string {
  const c = GROUP_DYE[g];
  const ring = `<circle class="lina-jewel-ring" cx="20" cy="21" r="20" fill="${palette.gold}" opacity="0"/>`;
  if (theme === 'cakes') {
    return svg(
      '0 0 40 40',
      ring + path('M9 23H31L28 36Q27.6 38 25.6 38H14.4Q12.4 38 12 36Z', '#e2b184') + path('M9 23H31L29.6 29H10.4Z', '#f3d0a6') +
        path('M6 22C5 15 11 13.6 12 13C12 8 17 6 20 6C23 6 28 8 28 13C29 13.6 35 15 34 22C33 26 7 26 6 22Z', dyeDeep(c), { transform: 'translate(0 1.4)' }) + path('M6 22C5 15 11 13.6 12 13C12 8 17 6 20 6C23 6 28 8 28 13C29 13.6 35 15 34 22C33 26 7 26 6 22Z', DYE[c]) + ellipse(15, 13, 4, 2.4, dyeLight(c)) + circle(20, 5.4, 3.6, '#f1837e') + circle(19, 4.4, 1, '#ffffff'),
    );
  }
  if (theme === 'icecream') return svg('0 0 40 40', ring + path('M12 21H28L21 38Q20 40 19 38Z', '#e2b184') + path('M14 22H27L22 34Z', '#f3d0a6') + circle(20, 14.6, 10.6, dyeDeep(c)) + circle(20, 13.4, 10.4, DYE[c]) + rect(8.6, 18, 22.8, 5.6, 2.8, DYE[c]) + ellipse(16, 9.6, 3.6, 2.2, dyeLight(c)) + circle(22, 3.4, 3, '#f1837e'));
  if (theme === 'shells') return svg('0 0 40 40', ring + path('M20 36L6 22C2 10 12 5 20 5C28 5 38 10 34 22Z', dyeDeep(c), { transform: 'translate(0 1.6)' }) + path('M20 36L6 22C2 10 12 5 20 5C28 5 38 10 34 22Z', DYE[c]) + stroke('M20 32V9M18 31L11 12M22 31L29 12', dyeLight(c), 2.4) + rect(14, 32, 12, 6, 3, dyeDeep(c)));
  if (theme === 'lollies') return svg('0 0 40 40', ring + stroke('M20 24V38', '#cfa184', 3.4) + circle(20, 16, 13, dyeDeep(c)) + circle(20, 14.8, 13, DYE[c]) + stroke('M20 14.8Q23 11 26 14.8Q27 21 20 22Q12 21 12 14Q14 6 21 6', '#ffffff', 2.8, { opacity: 0.85 }));
  const petals = [0, 72, 144, 216, 288].map((a) => circle(20 + 8.4 * Math.sin((a * Math.PI) / 180), 16 - 8.4 * Math.cos((a * Math.PI) / 180), 7, DYE[c])).join('');
  return svg('0 0 40 40', ring + stroke('M20 20V38', '#7fc48f', 4) + ellipse(26, 32, 6, 3, '#8fd3a0', { transform: 'rotate(-28 26 32)' }) + circle(20, 17.4, 14, dyeDeep(c), { opacity: 0.35 }) + petals + circle(20, 16, 5.4, palette.gold) + circle(18.6, 14.6, 1.6, '#fff6d6'));
}

/** What the group stands on: a cake plate or a flower box. Same box as the cushion (0 0 160 100). */
export function standSvg(theme: Exclude<TeaTheme, 'jewels'>, g: 0 | 1): string {
  if (theme === 'shells') return svg('0 0 160 100', shadow(80, 94, 70, 5, 0.12) + rect(8, 14, 144, 78, 24, '#e4c08a') + rect(8, 9, 144, 76, 24, '#f8e6c0') + [[30, 24], [58, 72], [96, 20], [132, 68], [82, 48], [24, 60], [128, 32]].map(([x, y]) => ellipse(x, y, 5, 2.2, '#eacf9c', { opacity: 0.9 })).join(''));
  if (theme === 'lollies') return svg('0 0 160 100', shadow(80, 94, 70, 5, 0.12) + rect(8, 14, 144, 78, 22, '#c9b6ec') + rect(8, 9, 144, 76, 22, '#e6dbfa') + rect(18, 17, 124, 58, 16, g === 0 ? '#fdeef4' : '#e8f7f7'));
  if (theme === 'cakes' || theme === 'icecream') {
    return svg('0 0 160 100', shadow(80, 94, 60, 5, 0.12) + rect(66, 74, 28, 14, 5, '#d8cbee') + rect(48, 85, 64, 9, 4.5, '#e9e0f7') + ellipse(80, 52, 74, 30, '#d8cbee') + ellipse(80, 47, 74, 30, '#ffffff') + ellipse(80, 47, 62, 23.4, g === 0 ? '#fdeef4' : '#e8f7f7'));
  }
  return svg('0 0 160 100', shadow(80, 94, 70, 5, 0.12) + rect(8, 14, 144, 78, 18, '#c99368') + rect(8, 9, 144, 76, 18, '#eabb8b') + rect(18, 17, 124, 58, 13, '#b98a70') + rect(18, 20, 124, 55, 13, '#a87a63') + [34, 62, 96, 126].map((x, i) => ellipse(x, 28 + (i % 2) * 34, 6, 3, '#c39579', { opacity: 0.7 })).join(''));
}

/** The basket the second group comes from. viewBox 0 0 124 84. */
export function basketSvg(treat: string): string {
  const inner = treat.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  return svg('0 0 124 84', stroke('M22 44Q62 -26 102 44', '#cf9a66', 7) + at(20, 10, inner, 0.92) + at(48, 3, inner, 0.92) + at(74, 11, inner, 0.92) + path('M8 42H116L106 76Q104 82 98 82H26Q20 82 18 76Z', '#cf9a66') + path('M8 40H116L107 72Q105 78 99 78H25Q19 78 17 72Z', '#f3c592') + rect(4, 36, 116, 12, 6, '#fbdcb6') + [36, 62, 88].map((x) => rect(x - 9, 56, 18, 6, 3, '#e3b07c')).join(''));
}

/** The party table at the end. viewBox 0 0 260 96. */
export function partyTableSvg(): string {
  const scallops = Array.from({ length: 9 }, (_, i) => circle(26 + i * 26, 48, 13, i % 2 ? '#fdeef4' : '#eadcfb')).join('');
  return svg('0 0 260 96', shadow(130, 92, 112, 6, 0.13) + rect(34, 44, 12, 46, 5, '#cfa184') + rect(214, 44, 12, 46, 5, '#cfa184') + scallops + rect(10, 24, 240, 26, 13, '#e3d6f3') + rect(10, 19, 240, 26, 13, '#fffdf8'));
}

/* ---------- The party cake ---------- */

export const CAKE = { w: 250, h: 160 } as const;
export const CAKE_ICING = ['pink', 'aqua', 'purple', 'yellow'] as const satisfies readonly DyeColor[];
/** Where a treat may sit (its middle): on the top and all over the two layers. */
export type CakeShape = 'two' | 'tall' | 'dome' | 'heart';
export const CAKE_SHELF = shelf<CakeShape>('cake', [{ id: 'two' }, { id: 'tall', level: 2, trips: 3 }, { id: 'dome', level: 4, trips: 5 }, { id: 'heart', level: 5, trips: 8 }]);
export const ICING_SHELF = shelf<DyeColor>('icing', [{ id: 'pink' }, { id: 'aqua' }, { id: 'purple' }, { id: 'yellow' }, { id: 'green', level: 2, trips: 2 }, { id: 'orange', level: 3, trips: 4 }, { id: 'red', level: 4, trips: 6 }, { id: 'blue', level: 5, trips: 7 }]);
export const CAKE_TOP: ReadonlyArray<readonly [number, number]> = [[84, 22], [166, 22], [178, 40], [178, 76], [214, 88], [214, 126], [36, 126], [36, 88], [72, 76], [72, 40]];
const CAKE_AREAS: Record<CakeShape, ReadonlyArray<readonly [number, number]>> = {
  two: CAKE_TOP,
  tall: [[98, 18], [152, 18], [156, 48], [184, 58], [186, 86], [212, 96], [212, 126], [38, 126], [38, 96], [64, 86], [66, 58], [94, 48]],
  dome: [[125, 28], [176, 42], [206, 74], [214, 122], [36, 122], [44, 74], [74, 42]],
  heart: [[84, 30], [125, 46], [166, 30], [196, 52], [186, 84], [125, 124], [64, 84], [54, 52]],
};
export const cakeArea = (shape: CakeShape): ReadonlyArray<readonly [number, number]> => CAKE_AREAS[shape];
/** A cake on a stand, waiting for its treats. viewBox 0 0 250 160, standing on y = 156. */
export function cakeSvg(icing: DyeColor, shape: CakeShape = 'two'): string {
  const drips = (x: number, y: number, count: number): string => {
    let d = `M${x} ${y}H${x + count * 20}V${y + 8}`;
    for (let i = count - 1; i >= 0; i -= 1) d += `Q${x + i * 20 + 19} ${y + (i % 2 ? 20 : 15)} ${x + i * 20 + 10} ${y + (i % 2 ? 20 : 15)}T${x + i * 20} ${y + 8}`;
    return path(`${d}Z`, DYE[icing]);
  };
  const stand = shadow(125, 156, 96, 5, 0.13) + rect(106, 140, 38, 14, 6, '#d8cbee') + rect(16, 136, 218, 11, 5.5, '#d8cbee') + rect(16, 133, 218, 11, 5.5, '#ffffff');
  const tier = (x: number, y: number, w: number, h: number): string =>
    rect(x, y + 4, w, h, 13, '#e9c9a0') + rect(x, y, w, h, 13, '#fff3dc') + rect(x, y - 3, w, 16, 8, DYE[icing]) + drips(x + 10, y + 7, Math.floor((w - 20) / 20)) + rect(x + 11, y - 0.6, w - 22, 3.6, 1.8, '#ffffff', { opacity: 0.55 });
  if (shape === 'tall') return svg(`0 0 ${CAKE.w} ${CAKE.h}`, stand + tier(25, 92, 200, 40) + rect(25, 118, 200, 6, 0, dyeLight(icing)) + tier(55, 50, 140, 42) + tier(85, 12, 80, 40));
  if (shape === 'dome') {
    const d = 'M22 132V104C22 52 66 16 125 16C184 16 228 52 228 104V132Q228 134 226 134H24Q22 134 22 132Z';
    return svg(`0 0 ${CAKE.w} ${CAKE.h}`, stand + path(d, '#e9c9a0') + path(d, '#fff3dc', { transform: 'translate(0 -4)' }) + rect(24, 112, 202, 6, 0, dyeLight(icing)) +
      path('M36 66C50 34 84 12 125 12C166 12 200 34 214 66C218 74 224 82 216 88Q206 94 200 82Q192 72 184 84Q178 104 166 98Q160 78 150 80Q140 82 136 92Q126 102 118 90Q112 74 100 80Q92 86 88 98Q74 106 70 88Q62 72 52 82Q44 94 34 88Q26 82 36 66Z', DYE[icing]) +
      path('M60 56Q80 30 112 24Q86 38 74 60Q64 66 60 56Z', '#ffffff', { opacity: 0.45 }) + circle(125, 13, 6.4, '#f1837e'));
  }
  if (shape === 'heart') {
    const d = 'M125 140C62 104 34 76 40 46C46 16 98 6 125 40C152 6 204 16 210 46C216 76 188 104 125 140Z';
    return svg(`0 0 ${CAKE.w} ${CAKE.h}`, stand + path(d, '#e9c9a0') + path(d, '#fff3dc', { transform: 'translate(0 -4)' }) + path(d, DYE[icing], { transform: 'translate(125 70) scale(0.9) translate(-125 -78)' }) + ellipse(76, 36, 17, 8, '#ffffff', { opacity: 0.5, transform: 'rotate(-28 76 36)' }));
  }
  return svg(
    `0 0 ${CAKE.w} ${CAKE.h}`,
    shadow(125, 156, 96, 5, 0.13) + rect(106, 140, 38, 14, 6, '#d8cbee') + rect(16, 136, 218, 11, 5.5, '#d8cbee') + rect(16, 133, 218, 11, 5.5, '#ffffff') +
      rect(25, 78, 200, 58, 14, '#e9c9a0') + rect(25, 74, 200, 58, 14, '#fff3dc') + rect(25, 106, 200, 7, 0, dyeLight(icing)) + rect(25, 72, 200, 18, 9, DYE[icing]) + drips(35, 84, 9) + rect(36, 75, 178, 4, 2, '#ffffff', { opacity: 0.55 }) +
      rect(61, 22, 128, 52, 14, '#e9c9a0') + rect(61, 18, 128, 54, 14, '#fff3dc') + rect(61, 14, 128, 18, 9, DYE[icing]) + drips(75, 26, 5) + rect(72, 17, 106, 4, 2, '#ffffff', { opacity: 0.55 }),
  );
}

/* ---------- Mixing paint ---------- */

export const BOWL = { w: 200, h: 124 } as const;
/** The bowl's paint surface in two halves (or one colour when mixed). viewBox 0 0 200 124. */
export const bowlSvg = (): string => svg('0 0 200 124', shadow(100, 118, 72, 6, 0.14) + rect(66, 98, 68, 18, 8, '#cabce6') + path('M6 40H194C190 82 160 108 100 108C40 108 10 82 6 40Z', '#d8cbee') + path('M6 38H194C188 74 158 98 100 98C42 98 12 74 6 38Z', '#f4eefc') + ellipse(100, 38, 95, 25, '#ffffff') + ellipse(100, 40, 84, 19.4, '#e6dcf3'));
export function bowlPaintSvg(left: DyeColor | null, right: DyeColor | null): string {
  const half = (c: DyeColor, side: string): string => path(side, DYE[c]);
  return svg('0 0 200 124', (left ? half(left, 'M100 23C98 30 104 36 98 42C93 48 102 54 100 59C54 59 20 51 20 41C20 31 54 23 100 23Z') : '') + (right ? half(right, 'M100 23C98 30 104 36 98 42C93 48 102 54 100 59C146 59 180 51 180 41C180 31 146 23 100 23Z') : ''));
}
export const bowlMixedSvg = (c: DyeColor): string => svg('0 0 200 124', ellipse(100, 41, 80, 18, DYE[c]) + stroke('M58 42C62 32 130 30 138 40C142 50 82 54 84 44C86 38 112 38 114 42', dyeLight(c), 5, { opacity: 0.75 }));
/** The stirring spoon, viewBox 0 0 40 110; it stands in the paint at (20, 100). */
export const spoonSvg = (): string => svg('0 0 40 110', stroke('M20 12V84', '#cf9a66', 9) + stroke('M18.6 12V80', '#f3c592', 5) + ellipse(20, 92, 12, 15, '#cf9a66') + ellipse(19, 90, 10, 12.6, '#f3c592'));

/** A paint pot on the shelf, viewBox 0 0 60 60. */
export const potSvg = (c: DyeColor): string => svg('0 0 60 60', rect(9, 17, 42, 39, 10, '#c9c2dd') + rect(9, 14, 42, 38, 10, '#f3effa') + rect(9, 26, 42, 16, 0, DYE[c]) + ellipse(30, 15, 23, 8, '#dcd6ee') + ellipse(30, 14, 19, 5.8, DYE[c]) + path('M38 14Q41 30 45 30Q49 30 46 16Z', dyeDeep(c)));

/** A gift box, viewBox 0 0 60 60 (the picture of the last step). */
export const giftSvg = (c: DyeColor = 'purple'): string => svg('0 0 60 60', rect(10, 26, 40, 30, 7, dyeDeep(c)) + rect(10, 24, 40, 29, 7, DYE[c]) + rect(6, 17, 48, 13, 6, dyeLight(c)) + rect(26, 17, 8, 36, 2, palette.gold) + path('M30 18C20 20 14 14 18 9C23 5 29 11 30 17C31 11 37 5 42 9C46 14 40 20 30 18Z', palette.goldDeep));

/** A little star picture for a step. */
export const starPicSvg = (c: DyeColor): string => svg('0 0 60 60', soft(starPath(30, 33, 20), dyeDeep(c), 7) + soft(starPath(30, 30, 20), DYE[c], 7));
/** A letter on a round tile, for the strip of steps. */
export const glyphSvg = (text: string, fill: string = palette.p1Deep): string => svg('0 0 60 60', `<text x="30" y="${text.length > 1 ? 41 : 45}" text-anchor="middle" font-size="${text.length > 2 ? 27 : text.length > 1 ? 34 : 48}" font-weight="700" fill="${fill}">${esc(text)}</text>`);

/** The crown she makes herself: 484 x 130 with sockets where asked, the band's middle at y = 82. */
export function ownCrownSvg(sockets: ReadonlyArray<{ x: number; r: number }>): string {
  const tips = [30, 118, 206, 294, 372, 454];
  let d = 'M14 60';
  tips.forEach((x, i) => {
    d += `L${x} ${i % 2 ? 16 : 22}`;
    if (i < tips.length - 1) d += `L${(x + tips[i + 1]) / 2} 42`;
  });
  d += 'L470 60Z';
  return svg(
    '0 0 484 130',
    shadow(242, 129, 220, 5, 0.12) +
      soft(d, palette.goldDeep, 10, { transform: 'translate(0 4)' }) + soft(d, palette.gold, 10) +
      tips.map((x, i) => circle(x, i % 2 ? 15 : 21, 8, palette.goldDeep) + circle(x, i % 2 ? 13 : 19, 7.4, palette.goldSoft)).join('') +
      rect(4, 38, 476, 90, 24, palette.goldDeep) + rect(4, 33, 476, 90, 24, palette.gold) + rect(20, 35.6, 444, 5, 2.5, palette.goldSoft, { opacity: 0.9 }) +
      sockets.map(({ x, r }) => circle(x, 83.4, r + 2, palette.goldDeep) + circle(x, 82, r, '#fff6dc')).join(''),
  );
}

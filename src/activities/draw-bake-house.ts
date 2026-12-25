/**
 * The bake house (defs/bake-house.ts): what a visit offers, and the drawings.
 * Pure: tiers and what goes on them, the bowl, buns, the oven, the party table.
 */
import { cloth, DYE, dyeDeep, dyeLight, palette } from '../art';
import { circle, ellipse, path, rect, shadow, soft, starPath, stroke, svg } from '../art/toy';
import { fabric } from '../core/creations';
import { shelf } from '../core/supplies';
import type { DyeColor, Fabric, Level } from '../core/types';

/* ---------- What there is ---------- */

export type TierStyle = 'round' | 'wavy' | 'drip' | 'petal' | 'castle' | 'swirl';
export const TIERS = shelf<TierStyle>('tier', [{ id: 'round' }, { id: 'wavy' }, { id: 'drip' }, { id: 'petal', level: 3, trips: 2 }, { id: 'swirl', level: 4, trips: 4 }, { id: 'castle', level: 5, trips: 6 }]);
export type Topping = 'berries' | 'stars' | 'flowers' | 'candles' | 'hearts' | 'rings' | 'bows' | 'shells' | 'rainbow';
export const TOPPINGS = shelf<Topping>('topping', [
  { id: 'berries' }, { id: 'stars' }, { id: 'flowers' }, { id: 'candles' }, { id: 'hearts' }, { id: 'rings', level: 2, trips: 1 }, { id: 'bows', level: 3, trips: 3 }, { id: 'shells', level: 4, trips: 4 }, { id: 'rainbow', level: 5, trips: 6 },
]);
export type Ingredient = 'flour' | 'eggs' | 'milk' | 'butter' | 'honey' | 'plums' | 'nuts';
export const INGREDIENTS = shelf<Ingredient>('ingredient', [{ id: 'flour' }, { id: 'eggs' }, { id: 'milk' }, { id: 'butter', level: 2, trips: 1 }, { id: 'honey', level: 3, trips: 3 }, { id: 'plums', level: 4, trips: 4 }]);
export type Bun = 'round' | 'star' | 'heart' | 'pretzel' | 'fish' | 'snail' | 'moon' | 'bear';
export const BUNS = shelf<Bun>('bun', [{ id: 'round' }, { id: 'star' }, { id: 'heart' }, { id: 'moon' }, { id: 'fish', level: 2, trips: 2 }, { id: 'pretzel', level: 3, trips: 3 }, { id: 'snail', level: 4, trips: 4 }, { id: 'bear', level: 5, trips: 6 }]);

export interface BakeSize {
  tiers: 2 | 3 | 4;
  toppings: 1 | 2 | 3;
  ingredients: 2 | 3 | 4;
  turns: number;
  buns: number;
  /** The serving cart wants its wheels tight on the bigger days. */
  wheels: 0 | 2;
  guests: 2 | 3 | 4;
}
export const BAKE_SIZES: Record<Level, BakeSize> = {
  1: { tiers: 2, toppings: 1, ingredients: 2, turns: 4, buns: 2, wheels: 0, guests: 2 },
  2: { tiers: 2, toppings: 2, ingredients: 3, turns: 4, buns: 3, wheels: 0, guests: 3 },
  3: { tiers: 3, toppings: 2, ingredients: 3, turns: 4, buns: 3, wheels: 2, guests: 3 },
  4: { tiers: 3, toppings: 3, ingredients: 3, turns: 5, buns: 4, wheels: 2, guests: 4 },
  5: { tiers: 4, toppings: 3, ingredients: 4, turns: 5, buns: 5, wheels: 2, guests: 4 },
};

/* ---------- The cake: drawn round x = 0, standing on y = 0 ---------- */

export interface Tier {
  style: TierStyle;
  icing: Fabric | null;
}
export interface Cake {
  tiers: Tier[];
  /** The first stands on the very top, the others go round the tiers below. */
  toppings: Topping[];
}
const SPONGE = ['#f3cf9a', '#e2b184', '#f7dca8', '#dba77e'];
/** The width and the height of every tier, bottom first. */
export function tierSizes(count: number): Array<{ w: number; h: number; y: number }> {
  const w0 = 176;
  const step = count <= 2 ? 52 : count === 3 ? 42 : 34;
  const h = count <= 2 ? 48 : count === 3 ? 38 : 30;
  return Array.from({ length: count }, (_, i) => ({ w: w0 - i * step, h, y: -h * i }));
}
const PLAIN_ICING = fabric('white', { accent: 'silver' });

/** One tier standing on y = 0. */
export function tierMarkup(t: Tier, w: number, h: number, i = 0): string {
  const sponge = SPONGE[i % SPONGE.length];
  const f = t.icing ?? PLAIN_ICING;
  const l = -w / 2;
  const ice = t.icing ? 1 : 0.55;
  const body = rect(l, -h, w, h, 9, sponge) + rect(l + 3, -h * 0.36, w - 6, 4, 2, '#fff3e2') + rect(l, -7, w, 7, 4, '#a87f5f', { opacity: 0.22 });
  const n = Math.max(4, Math.round(w / 21));
  const s = w / n;
  let edge = '';
  if (t.style === 'round') edge = `H${w / 2}V${-h * 0.42}H${l}Z`;
  else if (t.style === 'castle') {
    edge = `H${w / 2}V${-h * 0.34}`;
    for (let k = n; k > 0; k -= 1) edge += `H${l + s * (k - 0.5)}V${k % 2 ? -h * 0.62 : -h * 0.34}`;
    edge += `H${l}Z`;
  } else {
    edge = `H${w / 2}V${-h * 0.5}`;
    for (let k = n; k > 0; k -= 1) {
      const deep = t.style === 'drip' ? [0.12, 0.42, 0.24][k % 3] : t.style === 'petal' ? 0.1 : 0.26;
      edge += `Q${l + s * (k - 0.5) + s * 0.52} ${-h * deep} ${l + s * (k - 0.5)} ${-h * deep}Q${l + s * (k - 0.5) - s * 0.52} ${-h * deep} ${l + s * (k - 1)} ${-h * 0.5}`;
    }
    edge += 'Z';
  }
  const top = `M${l - 1} ${-h + 8}Q${l - 1} ${-h - 2} ${l + 10} ${-h - 2}H${w / 2 - 10}Q${w / 2 + 1} ${-h - 2} ${w / 2 + 1} ${-h + 8}`;
  const shape = top + edge.replace(/^H/, 'L').replace(/^L([-\d.]+)V/, 'L$1 ');
  const swirl = t.style === 'swirl' ? Array.from({ length: n }, (_, k) => circle(l + s * (k + 0.5), -h - 1, s * 0.36, dyeDeep(f.color)) + circle(l + s * (k + 0.5), -h - 3, s * 0.34, DYE[f.color]) + circle(l + s * (k + 0.5) - 1.500, -h - 5, s * 0.12, '#ffffff', { opacity: 0.8 })).join('') : '';
  return body + `<g opacity="${ice}">${path(shape, dyeDeep(f.color), { transform: 'translate(0 2.500)', opacity: 0.7 })}${cloth((fill) => path(shape, fill), f, { scale: 1.1 })}</g>` + swirl;
}

/** One little thing for a cake, about 2 r across, round (0, 0). */
export function toppingMark(t: Topping, r: number, i = 0): string {
  const c: DyeColor[] = ['pink', 'yellow', 'aqua', 'purple', 'orange'];
  const col = c[i % c.length];
  const k = r / 10;
  const put = (body: string): string => `<g transform="scale(${k.toFixed(3)})">${body}</g>`;
  switch (t) {
    case 'berries':
      return put(path('M0 11C-10 5 -11 -5 -6 -7Q0 -9 6 -7C11 -5 10 5 0 11Z', '#e4697a') + path('M-7 -7L-3 -4L0 -8L3 -4L7 -7L4 -11H-4Z', DYE.green) + circle(-3, -1, 1, '#fff1c9') + circle(3, 0, 1, '#fff1c9') + circle(0, 5, 1, '#fff1c9'));
    case 'stars':
      return put(soft(starPath(0, 1, 8.5), palette.goldDeep, 3.4, { transform: 'translate(0 1.500)' }) + soft(starPath(0, 0, 8.5), palette.gold, 3.4));
    case 'flowers':
      return put([0, 1, 2, 3, 4].map((a) => circle(5.4 * Math.cos((a * 72 * Math.PI) / 180), 5.4 * Math.sin((a * 72 * Math.PI) / 180), 4.6, DYE[col])).join('') + circle(0, 0, 3.6, col === 'yellow' ? '#fffaf2' : DYE.yellow));
    case 'candles':
      return put(rect(-3.4, -7, 6.800, 18, 2.4, DYE[col]) + rect(-3.4, -2, 6.800, 3, 0, '#fffaf2', { opacity: 0.8 }) + rect(-3.4, 4, 6.800, 3, 0, '#fffaf2', { opacity: 0.8 }) + path('M0 -19C5 -13 4 -9 0 -8C-4 -9 -5 -13 0 -19Z', '#ffc65a') + path('M0 -15C2.500 -12 2 -10 0 -9.500C-2 -10 -2.500 -12 0 -15Z', '#fff1c9'));
    case 'hearts':
      return put(path('M0 10C-16 -1 -12 -11 -5.500 -10C-2.500 -9.500 -0.500 -7.500 0 -5.500C0.500 -7.500 2.500 -9.500 5.500 -10C12 -11 16 -1 0 10Z', DYE[i % 2 ? 'purple' : 'pink']) + ellipse(-5, -5.500, 2.6, 1.8, '#ffffff', { opacity: 0.6 }));
    case 'rings':
      return put(circle(0, 0, 7, 'none', { stroke: '#d9a06c', 'stroke-width': 7 }) + circle(0, -0.8, 7, 'none', { stroke: DYE[col], 'stroke-width': 5 }) + [[-6, -4], [5, -6], [7, 2], [-2, 6]].map(([x, y]) => circle(x, y, 1, '#ffffff')).join(''));
    case 'bows':
      return put(soft('M0 0L-9 -6V6Z', DYE[col], 4) + soft('M0 0L9 -6V6Z', DYE[col], 4) + circle(0, 0, 3.4, dyeDeep(col)));
    case 'shells':
      return put(path('M0 9C-12 7 -12 -5 -7 -9Q-3 -12 0 -9Q3 -12 7 -9C12 -5 12 7 0 9Z', DYE[i % 2 ? 'aqua' : 'pink']) + stroke('M0 7V-6M-3 6L-6 -5M3 6L6 -5', '#ffffff', 1.4, { opacity: 0.8 }));
    default:
      return put(['red', 'orange', 'yellow', 'green', 'blue'].map((d, j) => `<path d="M${-11 + j * 2} 8A${11 - j * 2} ${11 - j * 2} 0 0 1 ${11 - j * 2} 8" fill="none" stroke="${DYE[d as DyeColor]}" stroke-width="2.3"/>`).join('') + circle(-9, 9, 3.4, '#fffaf2') + circle(9, 9, 3.4, '#fffaf2'));
  }
}
export const toppingSvg = (t: Topping): string => svg('-26 -28 52 52', toppingMark(t, 13, 0).replace('<g', '<g opacity="1"') + `<g transform="translate(-15 9)">${toppingMark(t, 7, 1)}</g><g transform="translate(15 9)">${toppingMark(t, 7, 2)}</g>`);

/** The whole cake on its stand, standing on y = 0; about 190 wide. */
export function cakeMarkup(c: Cake): string {
  const sizes = tierSizes(c.tiers.length);
  let out = shadow(0, 0, 70, 5, 0.14) + path('M-20 -3L-12 -16H12L20 -3Z', '#c3bce4') + rect(-26, -6, 52, 7, 3.500, '#d9d3f0') + rect(-98, -22, 196, 10, 5, '#c3bce4') + rect(-98, -25, 196, 9, 4.500, '#e8e3f8');
  c.tiers.forEach((t, i) => {
    out += `<g transform="translate(0 ${-24 + sizes[i].y})">${tierMarkup(t, sizes[i].w, sizes[i].h, i)}</g>`;
  });
  const top = sizes[c.tiers.length - 1];
  c.toppings.forEach((t, i) => {
    if (!top) return;
    if (i === 0) {
      out += [-1, 1].map((k) => `<g transform="translate(${k * Math.min(24, top.w * 0.3)} ${-24 + top.y - top.h - 6})">${toppingMark(t, 7.5, k + 2)}</g>`).join('') + `<g transform="translate(0 ${-24 + top.y - top.h - 11})">${toppingMark(t, 12, 0)}</g>`;
      return;
    }
    // Round a tier further down.
    const s = sizes[Math.max(0, c.tiers.length - 1 - i)];
    const n = Math.max(3, Math.round(s.w / 32));
    for (let k = 0; k < n; k += 1) out += `<g transform="translate(${-s.w / 2 + (s.w * (k + 0.5)) / n} ${-24 + s.y - s.h * (i === 1 ? 0.3 : 0.28)})">${toppingMark(t, Math.min(8, s.h * 0.22), k)}</g>`;
  });
  return out;
}
/** The cake in a box 200 x 180. */
export const CAKE = { w: 200, h: 180 } as const;
export const cakeSvg = (c: Cake): string => svg(`-100 -176 ${CAKE.w} ${CAKE.h}`, cakeMarkup(c));
/** A tier alone, in the middle of a box 110 x 80, to choose. */
export const tierSvg = (style: TierStyle, i: number, icing: Fabric): string => svg('-55 -60 110 80', shadow(0, 2, 46, 4, 0.14) + tierMarkup({ style, icing }, 94, 42, i));
/** A slice of it. 60 x 60. */
export const sliceSvg = (t: Tier): string => {
  const f = t.icing ?? PLAIN_ICING;
  return svg('0 0 60 60', shadow(30, 53, 22, 3, 0.14) + path('M6 28L54 18V44Q54 50 48 50H12Q6 50 6 44Z', SPONGE[0]) + path('M6 36L54 32V38L6 42Z', '#fff3e2') + path('M4 26Q4 22 8 21L46 9Q56 8 56 18V22L48 24Q44 32 40 25L30 28Q26 36 21 30L6 33Z', dyeDeep(f.color), { transform: 'translate(0 2)' }) + cloth((fill) => path('M4 26Q4 22 8 21L46 9Q56 8 56 18V22L48 24Q44 32 40 25L30 28Q26 36 21 30L6 33Z', fill), f, { scale: 1 }) + circle(38, 10, 5, '#e4697a'));
};

/* ---------- The kitchen ---------- */

export function ingredientSvg(i: Ingredient): string {
  const jar = (fill: string, lid: string, extra = ''): string => shadow(30, 56, 18, 3, 0.14) + rect(12, 16, 36, 40, 10, mixDeep(fill)) + rect(12, 14, 36, 39, 10, fill) + rect(16, 19, 6, 28, 3, '#ffffff', { opacity: 0.5 }) + rect(11, 6, 38, 11, 5, lid) + extra;
  switch (i) {
    case 'flour':
      return svg('0 0 60 60', shadow(30, 56, 20, 3, 0.14) + path('M12 18Q8 40 11 54Q12 57 15 57H45Q48 57 49 54Q52 40 48 18Z', '#e0cfb4') + path('M12 16Q8 38 11 51Q12 54 15 54H45Q48 54 49 51Q52 38 48 16Z', '#fbf1dc') + path('M10 17L16 5H44L50 17Q40 22 30 18Q20 22 10 17Z', '#ffffff') + stroke('M30 46V28M30 34L23 29M30 34L37 29M30 41L23 36M30 41L37 36', '#e2b14b', 3));
    case 'eggs':
      return svg('0 0 60 60', shadow(30, 55, 24, 3, 0.14) + [[17, 26, '#fff3e2'], [43, 26, '#f7dcc0'], [30, 21, '#fffaf2']].map(([x, y, c]) => path(`M${x} ${(y as number) - 16}C${(x as number) + 10} ${(y as number) - 14} ${(x as number) + 13} ${(y as number) + 14} ${x} ${(y as number) + 14}C${(x as number) - 13} ${(y as number) + 14} ${(x as number) - 10} ${(y as number) - 14} ${x} ${(y as number) - 16}Z`, c as string)).join('') + path('M4 32H56L52 50Q51 55 46 55H14Q9 55 8 50Z', '#8fb4d0') + path('M4 30H56L52.500 47Q51 52 46 52H14Q9 52 7.500 47Z', '#b9d6ea'));
    case 'milk':
      return svg('0 0 60 60', shadow(30, 56, 16, 3, 0.14) + path('M22 6H38V17Q46 23 46 32V50Q46 56 40 56H20Q14 56 14 50V32Q14 23 22 17Z', '#c9d7ea') + path('M22 6H38V17Q46 23 46 32V47Q46 53 40 53H20Q14 53 14 47V32Q14 23 22 17Z', '#ffffff') + rect(20, 3, 20, 7, 3.500, DYE.blue) + rect(14, 32, 32, 10, 0, DYE.blue, { opacity: 0.5 }));
    case 'butter':
      return svg('0 0 60 60', shadow(30, 50, 26, 3, 0.14) + rect(4, 40, 52, 10, 5, '#c3bce4') + rect(4, 38, 52, 9, 4.500, '#e8e3f8') + soft('M14 24H44V38H14Z', '#f3c64c', 6) + soft('M14 20H44V33H14Z', '#ffe28a', 6) + rect(17, 21, 18, 4, 2, '#ffffff', { opacity: 0.6 }));
    case 'honey':
      return svg('0 0 60 60', jar('#ffc65a', '#f6eedd', circle(30, 34, 9, '#ffe9b0') + stroke('M26 34H34M30 30V38', '#efa93c', 2.4)));
    case 'nuts':
      return svg('0 0 60 60', jar('#d9b08c', DYE.green));
    default:
      return svg('0 0 60 60', shadow(30, 54, 24, 3, 0.14) + [[19, 26], [41, 26], [30, 21], [24, 34], [38, 34]].map(([x, y]) => circle(x, y + 1.500, 9, dyeDeep('purple')) + circle(x, y, 9, DYE.purple) + ellipse(x - 3, y - 3, 2.6, 1.8, '#ffffff', { opacity: 0.6 })).join('') + path('M6 36H54L49 50Q48 54 44 54H16Q12 54 11 50Z', palette.woodShade) + path('M6 34H54L49.500 47Q48 51 44 51H16Q12 51 10.500 47Z', palette.wood));
  }
}
const mixDeep = (c: string): string => (c === '#ffc65a' ? '#e59f38' : '#b98d69');

/** The bowl, its back and its front, 150 x 110; the dough lies between them. */
export const bowlBackSvg = (): string => svg('0 0 150 110', shadow(75, 104, 52, 5, 0.15) + ellipse(75, 34, 70, 17, '#5aa3de'));
export const bowlFrontSvg = (): string => svg('0 0 150 110', path('M5 34Q8 92 52 102H98Q142 92 145 34A70 17 0 0 1 5 34Z', '#5aa3de') + path('M5 32Q9 86 52 96H98Q141 86 145 32A70 17 0 0 1 5 32Z', '#8cc8f2') + stroke('M22 60Q28 80 46 88', '#ffffff', 6, { opacity: 0.55 }) + [58, 82, 106].map((x) => circle(x, 74, 5, '#fffaf2', { opacity: 0.8 })).join(''));
/** Dough seen from above, 120 x 30; `smooth` once it is stirred. */
export const doughSvg = (smooth: boolean): string =>
  svg('0 0 120 30', ellipse(60, 15, 58, 13.5, smooth ? '#f7d9a4' : '#fbf1dc') + (smooth ? stroke('M22 15Q34 5 60 6Q92 8 92 16Q88 24 60 23Q40 21 42 15Q48 11 64 13', '#e9bf85', 3.4) : circle(34, 12, 7, '#ffd65e') + circle(80, 17, 7, '#ffd65e') + ellipse(58, 17, 12, 4, '#ffffff') + circle(97, 11, 3, '#e9c9a0') + circle(20, 18, 3, '#e9c9a0')));
/** The whisk, 50 x 96, its wires at the bottom. */
export const whiskSvg = (): string => svg('0 0 50 96', rect(20, 0, 10, 44, 5, '#e58a4e') + rect(20, 0, 7, 42, 3.500, '#ffb070') + rect(17, 38, 16, 8, 4, palette.slate) + ['M25 44C2 58 6 92 25 93C44 92 48 58 25 44Z', 'M25 44C14 60 16 92 25 93C34 92 36 60 25 44Z'].map((d) => stroke(d, '#b3addb', 3)).join('') + rect(23.500, 44, 3, 49, 1.500, '#cfcae8'));

const BUN = { raw: ['#fbe8c8', '#efd3a8'], done: ['#f3bd78', '#d9945a'] } as const;
/** A bun 60 x 60: pale, or baked golden. */
export function bunSvg(b: Bun, baked: boolean): string {
  const [c, d] = baked ? BUN.done : BUN.raw;
  const line = baked ? '#c98249' : '#e2c093';
  const two = (draw: (f: string, dy: number) => string): string => draw(d, 3) + draw(c, 0);
  const shine = ellipse(22, 20, 7, 4, '#ffffff', { opacity: baked ? 0.5 : 0.7, transform: 'rotate(-28 22 20)' });
  let out = '';
  switch (b) {
    case 'star':
      out = two((f, y) => soft(starPath(30, 32 + y, 21), f, 9)) + circle(30, 32, 4, line, { opacity: 0.6 });
      break;
    case 'heart':
      out = two((f, y) => path('M30 54C2 34 8 12 20 13C26 14 29 18 30 22C31 18 34 14 40 13C52 12 58 34 30 54Z', f, { transform: `translate(0 ${y})` })) + stroke('M20 28Q24 36 30 40', line, 2.6, { opacity: 0.6 });
      break;
    case 'moon':
      out = two((f, y) => path('M40 8A24 24 0 1 0 54 40A20 20 0 0 1 40 8Z', f, { transform: `translate(0 ${y})` })) + stroke('M18 24L24 28M15 34L22 35M20 45L26 41', line, 2.8, { opacity: 0.6 });
      break;
    case 'fish':
      out = two((f, y) => path('M6 31C14 14 34 14 44 28L56 18V46L44 35C34 49 14 48 6 31Z', f, { transform: `translate(0 ${y})` })) + circle(17, 28, 3, palette.eye) + stroke('M28 22Q34 31 28 40', line, 2.8, { opacity: 0.6 });
      break;
    case 'pretzel':
      out = [[d, 3, 11], [c, 0, 10]].map(([f, y, w]) => stroke(`M18 50L38 26A12 11 0 1 0 22 26L42 50`, f as string, w as number, { transform: `translate(0 ${y})` })).join('') + [[14, 20], [30, 36], [46, 20]].map(([x, y]) => circle(x, y, 1.6, '#ffffff')).join('');
      break;
    case 'snail':
      out = two((f, y) => circle(30, 31 + y, 23, f)) + stroke('M30 31A4 4 0 0 1 38 31A10 10 0 0 1 18 32A15 15 0 0 1 48 30', line, 3.4, { opacity: 0.75 });
      break;
    case 'bear':
      out = two((f, y) => circle(14, 16 + y, 9, f) + circle(46, 16 + y, 9, f) + circle(30, 34 + y, 22, f)) + ellipse(22, 32, 2.6, 3.3, palette.eye) + ellipse(38, 32, 2.6, 3.3, palette.eye) + ellipse(30, 40, 7, 5, '#fff3e2') + ellipse(30, 38, 2.8, 2, '#7a5f6e');
      break;
    default:
      out = two((f, y) => ellipse(30, 32 + y, 25, 20, f)) + stroke('M20 24Q24 30 20 37M31 21Q35 29 31 39M42 24Q45 30 42 37', line, 2.8, { opacity: 0.6 });
  }
  return svg('0 0 60 60', out + shine);
}

/** The oven, 212 x 140, standing on y = 137; the opening is x 26..186, y 42..108. The fire is only a warm light. */
export const OVEN = { w: 212, h: 140, x: 26, y: 42, iw: 160, ih: 66 } as const;
export const ovenSvg = (): string => {
  let bricks = '';
  for (let r = 0; r < 5; r += 1) for (let k = 0; k < 7; k += 1) bricks += rect(8 + k * 30 + (r % 2 ? -12 : 0), 26 + r * 23, 24, 15, 5, palette.brickLight, { opacity: 0.55 });
  return svg('0 0 212 140', shadow(106, 136, 100, 5, 0.15) + path('M4 136V60Q4 8 106 8T208 60V136Z', palette.brickShade) + path('M4 131V56Q4 4 106 4T208 56V131Z', palette.brick) + `<svg x="4" y="4" width="204" height="128" viewBox="4 4 204 128" overflow="hidden">${bricks}</svg>` + path('M18 112V70Q18 32 106 32T194 70V112Z', palette.wallLight) + path('M26 108V72Q26 42 106 42T186 72V108Z', '#8a6f86') + rect(14, 106, 184, 12, 6, palette.woodShade) + rect(14, 103, 184, 11, 5.500, palette.wood));
};
/** The glow inside it, over the dark. 212 x 140. */
export const ovenGlowSvg = (): string => svg('0 0 212 140', path('M26 104V72Q26 42 106 42T186 72V104Z', '#ffb46a', { opacity: 0.8 }) + ellipse(106, 100, 66, 22, '#ffe08a', { opacity: 0.85 }));

/** The serving cart, 300 x 130: its wheels turn on (70, 96) and (230, 96). */
export const cartSvg = (): string => {
  const wheel = (x: number): string => circle(x, 98, 32, palette.woodShade) + circle(x, 96, 32, palette.wood) + circle(x, 96, 23, '#fbeed6') + [0, 45, 90, 135].map((a) => `<g transform="rotate(${a} ${x} 96)">${rect(x - 24, 93, 48, 6, 3, palette.wood)}</g>`).join('') + circle(x, 96, 11, palette.woodShade);
  return svg('0 0 300 130', shadow(150, 127, 130, 4, 0.14) + rect(10, 34, 280, 32, 10, dyeDeep('aqua')) + rect(10, 30, 280, 31, 10, DYE.aqua) + rect(18, 35, 264, 6, 3, '#ffffff', { opacity: 0.4 }) + [60, 105, 150, 195, 240].map((x) => circle(x, 50, 5, '#fffaf2')).join('') + rect(2, 22, 296, 13, 6.500, '#e3bd98') + rect(2, 19, 296, 12, 6, '#f7e0c6') + stroke('M290 26Q300 6 286 2', palette.woodShade, 7) + wheel(70) + wheel(230));
};

/* ---------- The party ---------- */

/** A long table with a cloth on it, 378 x 92; things stand on y = 10. */
export function partyTableSvg(f: Fabric): string {
  let hem = 'M6 8H372L376 50';
  for (let i = 9; i > 0; i -= 1) hem += `A20.300 12 0 0 1 ${2 + ((i - 1) * 374) / 9} 50`;
  hem += 'Z';
  return svg('0 0 378 92', shadow(189, 88, 170, 4, 0.14) + rect(34, 40, 14, 48, 5, palette.woodShade) + rect(330, 40, 14, 48, 5, palette.woodShade) + path(hem, dyeDeep(f.color), { transform: 'translate(0 3)' }) + cloth((fill) => path(hem, fill), f, { scale: 1.7 }) + rect(2, 4, 374, 13, 6.500, dyeLight(f.color)) + rect(2, 13, 374, 4, 2, dyeDeep(f.color), { opacity: 0.35 }));
}
export const plateSvg = (): string => svg('0 0 60 20', ellipse(30, 11, 28, 8, '#c3bce4') + ellipse(30, 9, 28, 8, '#f3effc') + ellipse(30, 9, 19, 5, '#e3dcf5'));
/** The two serving tools, 80 x 80. */
export const serverSvg = (t: Tier): string => svg('0 0 80 80', stroke('M66 70L44 52', '#ffb070', 9) + path('M48 58L8 46Q4 44 8 40L50 46Z', '#b3addb') + sliceSvg(t).replace('<svg', '<svg x="4" y="0" width="54" height="54"'));
export const tongsSvg = (b: Bun): string => svg('0 0 80 80', bunSvg(b, true).replace('<svg', '<svg x="6" y="4" width="50" height="50"') + stroke('M72 74Q60 34 34 16', '#8f88b4', 6) + stroke('M72 74Q38 66 24 48', '#b3addb', 6) + circle(71, 73, 5, '#8f88b4'));
/** The tablecloth folded over a rail, 80 x 140, to see its colour while it is chosen. */
export const hungClothSvg = (f: Fabric): string => svg('0 0 80 140', rect(0, 4, 80, 9, 4.500, palette.woodShade) + rect(0, 2, 80, 8, 4, palette.wood) + path('M7 8H73V122Q62 134 51 122Q40 134 29 122Q18 134 7 122Z', dyeDeep(f.color), { transform: 'translate(0 3)' }) + cloth((fill) => path('M7 8H73V122Q62 134 51 122Q40 134 29 122Q18 134 7 122Z', fill), f, { scale: 1.5 }) + [20, 44, 62].map((x) => rect(x, 12, 4, 106, 2, '#4a4466', { opacity: 0.07 })).join(''));

/** For the lawn: the cake on a small table. 340 x 226, standing on y = 216. */
export const cakeThingSvg = (c: Cake, f: Fabric): string =>
  svg('0 0 340 226', shadow(170, 216, 124, 7, 0.16) + rect(80, 160, 14, 54, 5, palette.woodShade) + rect(246, 160, 14, 54, 5, palette.woodShade) + partyTableSvg(f).replace('<svg', '<svg x="45" y="146" width="250" height="61"') + `<g transform="translate(170 153) scale(0.82)">${cakeMarkup(c)}</g>`);

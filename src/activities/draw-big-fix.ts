/**
 * Drawings shared by the three big machines (tractor, boat, engine room):
 * faces, wheels, riders, puffs and a paper card. Pure markup.
 */
import { DYE, dyeDeep, dyeLight, palette } from '../art';
import { circle, crescent, ellipse, group, mix, n, path, rect, soft, stroke, svg } from '../art/toy';
import type { DyeColor } from '../core/types';
import { birdSvg, friendSvg } from './draw-bench';

export interface Tone {
  main: string;
  light: string;
  deep: string;
}
export const toneOf = (c: DyeColor): Tone => ({ main: DYE[c], light: dyeLight(c), deep: dyeDeep(c) });

/** Put a finished <svg> inside another drawing. */
export const nest = (markup: string, x: number, y: number, w: number, h: number): string => markup.replace('<svg', `<svg x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" overflow="visible"`);

/** Big simple eyes, cheeks, and a mouth that turns into a smile (`bf-sad`, `bf-glad`). */
export function faceMarkup(x: number, y: number, k: number, ink: string, mouthY = 17): string {
  const my = y + mouthY * k;
  return (
    group(
      'rh-eyes-open',
      circle(x - 9 * k, y, 8.6 * k, '#ffffff') + circle(x + 9 * k, y, 8.6 * k, '#ffffff') + ellipse(x - 7.6 * k, y + 0.4 * k, 4.6 * k, 5.8 * k, palette.eye) + ellipse(x + 10 * k, y + 0.4 * k, 4.6 * k, 5.8 * k, palette.eye) +
        circle(x - 6 * k, y - 1.8 * k, 1.8 * k, '#ffffff') + circle(x + 11.6 * k, y - 1.8 * k, 1.8 * k, '#ffffff'),
    ) +
    group('rh-eyes-closed', stroke(`M${n(x - 14 * k)} ${n(y)}Q${n(x - 9 * k)} ${n(y + 5 * k)} ${n(x - 4 * k)} ${n(y)}M${n(x + 4 * k)} ${n(y)}Q${n(x + 9 * k)} ${n(y + 5 * k)} ${n(x + 14 * k)} ${n(y)}`, palette.eye, 2.8 * k), { opacity: 0 }) +
    ellipse(x - 17 * k, my - 3 * k, 4.4 * k, 3.4 * k, '#ffa3a0', { opacity: 0.75 }) + ellipse(x + 18 * k, my - 3 * k, 4.4 * k, 3.4 * k, '#ffa3a0', { opacity: 0.75 }) +
    group('bf-sad', stroke(`M${n(x - 5 * k)} ${n(my + 2 * k)}Q${n(x)} ${n(my - 1.4 * k)} ${n(x + 5 * k)} ${n(my + 2 * k)}`, ink, 2.8 * k)) +
    group('bf-glad', soft(`M${n(x - 7 * k)} ${n(my - 2 * k)}Q${n(x)} ${n(my + 2 * k)} ${n(x + 7 * k)} ${n(my - 2 * k)}Q${n(x)} ${n(my + 10 * k)} ${n(x - 7 * k)} ${n(my - 2 * k)}Z`, ink, 1.8 * k), { opacity: 0 })
  );
}
/** The same drawing with its smile on, for where nothing switches it (the lawn). */
export const smiling = (markup: string): string => markup.replace('class="bf-sad"', 'class="bf-sad" opacity="0"').replace(/(class="bf-glad"[^>]*?)opacity="0"/, '$1opacity="1"');
export const inkFor = (c: DyeColor): string => mix(dyeDeep(c), '#4a4466', 0.6);

/** A toy wheel. It turns under `.is-rolling`. */
export function wheelMarkup(cx: number, cy: number, r: number, hub: string, lugs = 0): string {
  let tread = '';
  for (let i = 0; i < lugs; i += 1) tread += rect(cx - r * 0.12, cy - r * 1.05, r * 0.24, r * 0.3, r * 0.07, palette.tyre, { transform: `rotate(${n((i * 360) / lugs)} ${n(cx)} ${n(cy)})` });
  let holes = '';
  for (let i = 0; i < 5; i += 1) {
    const a = (i * 2 * Math.PI) / 5;
    holes += circle(cx + r * 0.36 * Math.cos(a), cy + r * 0.36 * Math.sin(a), r * 0.1, palette.rimShade);
  }
  return (
    circle(cx, cy, r, palette.tyre) + path(crescent(cx, cy, r, 160, 290, 1.5), palette.tyreLight) +
    group('rh-wheel', circle(cx, cy, r * 1.05, '#ffffff', { opacity: 0 }) + tread + circle(cx, cy, r * 0.6, palette.rim) + holes + circle(cx, cy, r * 0.22, hub))
  );
}

/* ---------- Who comes along ---------- */

export const RIDERS = ['bunny', 'bear', 'cat', 'duck', 'pig'] as const;
export type Rider = (typeof RIDERS)[number];

/** A duck looking at us (viewBox 0 0 60 80, like the soft toys). */
function duckSvg(): string {
  const [main, deep] = ['#ffe28a', '#efc154'];
  return svg('0 0 60 80', ellipse(20, 75, 8, 3.8, '#f2a05a') + ellipse(40, 75, 8, 3.8, '#f2a05a') + ellipse(30, 60, 19, 15, main) + ellipse(30, 63, 10, 9.6, '#fff4cf') + circle(30, 34, 19, main) + stroke('M30 15Q30 8 36 8', deep, 3.4) + ellipse(12, 58, 5, 9, deep, { transform: 'rotate(20 12 58)' }) + ellipse(48, 58, 5, 9, deep, { transform: 'rotate(-20 48 58)' }) + ellipse(22, 32, 3.2, 4.2, palette.eye) + ellipse(38, 32, 3.2, 4.2, palette.eye) + circle(23.2, 30.4, 1.3, '#ffffff') + circle(39.2, 30.4, 1.3, '#ffffff') + soft('M23 41Q30 37 37 41Q30 48 23 41Z', '#f2a05a', 2.6) + circle(15, 40, 3.2, '#f8b9a8', { opacity: 0.8 }) + circle(45, 40, 3.2, '#f8b9a8', { opacity: 0.8 }));
}
function pigSvg(): string {
  const [main, deep, inner] = ['#f9bfcf', '#eb9db3', '#fde3ea'];
  return svg('0 0 60 80', soft('M13 24L13 11L25 18Z', deep, 4) + soft('M47 24L47 11L35 18Z', deep, 4) + ellipse(19, 73, 8, 4.6, deep) + ellipse(41, 73, 8, 4.6, deep) + ellipse(30, 59, 18, 16, main) + ellipse(30, 61, 10, 10, inner) + circle(30, 34, 20, main) + ellipse(21.5, 31, 3.2, 4.2, palette.eye) + ellipse(38.5, 31, 3.2, 4.2, palette.eye) + circle(22.6, 29.4, 1.3, '#ffffff') + circle(39.6, 29.4, 1.3, '#ffffff') + ellipse(30, 39, 7.4, 5.4, deep) + ellipse(27.4, 39, 1.5, 2, '#c97792') + ellipse(32.6, 39, 1.5, 2, '#c97792') + stroke('M26 47.4Q30 50 34 47.4', '#c97792', 2) + ellipse(14, 56, 5, 8, main, { transform: 'rotate(24 14 56)' }) + ellipse(46, 56, 5, 8, main, { transform: 'rotate(-24 46 56)' }));
}
/** A rider standing on y = 76 of a 60 x 80 box. */
export const riderSvg = (r: Rider): string => (r === 'duck' ? duckSvg() : r === 'pig' ? pigSvg() : friendSvg(r));
/** Head and shoulders, for windows: the top of the same drawing. */
export const riderHead = (r: Rider): string => riderSvg(r).replace('viewBox="0 0 60 80"', 'viewBox="0 0 60 60"');
export { birdSvg };

/** A soft round puff of steam. */
export const puffSvg = (fill = '#ffffff'): string => svg('0 0 60 48', circle(20, 28, 15, fill) + circle(38, 24, 18, fill) + circle(30, 34, 13, fill) + ellipse(34, 17, 8, 4.6, '#ffffff', { opacity: 0.7 }));
/** One drop. */
export const dropSvg = (fill: string): string => svg('0 0 24 32', path('M12 1Q22 14 22 20A10 10 0 0 1 2 20Q2 14 12 1Z', fill) + ellipse(8, 20, 2.6, 4.4, '#ffffff', { opacity: 0.6 }));

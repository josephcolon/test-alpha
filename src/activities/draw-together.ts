/** Drawings the games done together share: the crank, the plates of the end buttons, petals. Pure. */
import { DYE, dyeDeep, dyeLight, palette } from '../art';
import { circle, ellipse, path, rect, shadow, sparkle, starPath, stroke, soft, svg } from '../art/toy';
import type { DyeColor, PlayerId } from '../core/types';

/** The block a crank turns on, 100 x 100, its middle at (50, 50). */
export const crankBaseSvg = (): string =>
  svg('0 0 100 100', shadow(50, 94, 40, 5, 0.16) + circle(50, 53, 45, palette.woodShade) + circle(50, 49, 45, palette.wood) + circle(50, 49, 38, '#f0d2b4') + circle(50, 52, 31, palette.woodShade, { opacity: 0.5 }));

/** The wheel with its spokes and one bright handle, 100 x 100, turning about the middle. */
export function crankWheelSvg(): string {
  let spokes = '';
  for (let i = 0; i < 4; i += 1) spokes += `<g transform="rotate(${i * 90 + 45} 50 50)">${rect(46, 20, 8, 30, 4, palette.slateLight)}</g>`;
  return svg(
    '0 0 100 100',
    circle(50, 50, 30, 'none', { stroke: '#8f88b4', 'stroke-width': 9 }) + circle(50, 49, 30, 'none', { stroke: '#b3addb', 'stroke-width': 8 }) + spokes +
      circle(50, 50, 9, '#8f88b4') + circle(50, 49, 7.5, palette.slateLight) + circle(78, 31.500, 13.5, dyeDeep('red')) + circle(77.5, 29.5, 13, DYE.red) + ellipse(73.5, 25, 4.6, 3, '#ffffff', { opacity: 0.65 }),
  );
}

/** The plate under the big thing at an end: whose end it is shows in its rim. 104 x 104. */
export function endPlateSvg(p: PlayerId): string {
  const [main, deep] = p === 'p1' ? [palette.p1, palette.p1Deep] : [palette.p2, palette.p2Deep];
  return svg('0 0 104 104', rect(2, 5, 100, 98, 32, deep) + rect(2, 1, 100, 98, 32, main) + rect(9, 8, 86, 84, 26, palette.paper) + ellipse(34, 6.500, 16, 2.4, '#ffffff', { opacity: 0.5 }));
}

export const petalSvg = (c: DyeColor): string => svg('0 0 20 20', path('M10 1C17 4 19 12 10 19C1 12 3 4 10 1Z', DYE[c]) + path('M10 4C13 7 13 12 10 16C7 12 7 7 10 4Z', dyeLight(c), { opacity: 0.7 }));
export const starBitSvg = (c: DyeColor): string => svg('0 0 20 20', soft(starPath(10, 10.5, 7), DYE[c], 2.4));
export const PETALS: readonly string[] = [petalSvg('pink'), starBitSvg('gold'), petalSvg('aqua'), petalSvg('purple'), starBitSvg('white'), petalSvg('orange')];

/** Three notes, for things that play. 80 x 80. */
export const musicBoxSvg = (): string => {
  const note = (x: number, y: number, c: DyeColor): string => ellipse(x, y, 6, 4.6, DYE[c], { transform: `rotate(-18 ${x} ${y})` }) + stroke(`M${x + 5} ${y - 2}V${y - 20}Q${x + 13} ${y - 18} ${x + 12} ${y - 10}`, DYE[c], 3);
  return svg(
    '0 0 80 80',
    note(22, 24, 'purple') + note(44, 18, 'pink') + shadow(40, 77, 30, 3, 0.15) + rect(8, 38, 64, 38, 10, dyeDeep('pink')) + rect(8, 34, 64, 38, 10, DYE.pink) + rect(8, 34, 64, 12, 6, dyeLight('pink')) +
      soft(starPath(40, 58, 8), palette.gold, 3) + circle(18, 60, 3, '#ffffff', { opacity: 0.8 }) + circle(62, 60, 3, '#ffffff', { opacity: 0.8 }),
  );
};
/** A big lamp on a foot, its glass in `c`. 80 x 80. */
export const lampSvg = (c: DyeColor): string =>
  svg('0 0 80 80', shadow(40, 77, 22, 3, 0.15) + rect(24, 68, 32, 8, 4, palette.slateDeep) + rect(36, 48, 8, 22, 3, palette.slate) + `<g transform="rotate(-18 40 34)">${rect(16, 14, 40, 38, 12, palette.slateDeep)}${rect(16, 11, 40, 37, 12, palette.slate)}${rect(20, 14, 20, 5, 2.5, palette.slateLight)}${ellipse(58, 30, 10, 21, dyeDeep(c))}${ellipse(59, 29.500, 8, 18, DYE[c])}${ellipse(57, 23, 3, 7, '#ffffff', { opacity: 0.6 })}</g>` + sparkle(73, 12, 6, palette.goldSoft));
/** A round basket of petals. 80 x 80. */
export const petalBasketSvg = (): string =>
  svg('0 0 80 80', shadow(40, 76, 28, 3, 0.15) + stroke('M14 40Q40 -14 66 40', palette.woodShade, 6) + stroke('M14 39Q40 -15 66 39', palette.wood, 4) + [[22, 36, 'pink'], [36, 30, 'yellow'], [50, 31, 'aqua'], [60, 37, 'purple'], [30, 41, 'white'], [46, 40, 'pink']].map(([x, y, c]) => circle(x as number, y as number, 8, DYE[c as DyeColor])).join('') + path('M10 42H70L64 68Q63 75 56 75H24Q17 75 16 68Z', palette.woodShade) + path('M10 40H70L64.500 65Q63 71 56 71H24Q17 71 15.500 65Z', palette.wood) + [22, 36, 50].map((x) => rect(x, 50, 10, 5, 2.5, '#f0d2b4')).join('') + rect(6, 36, 68, 10, 5, '#f0d2b4'));

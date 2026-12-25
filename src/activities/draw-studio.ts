/**
 * The dress studio's room and props, in the soft toy look: the bright
 * atelier, paint pots and bowls, stamps, the roller, the rug. Pure SVG markup.
 */
import { DYE, dyeDeep, dyeLight, palette, stampMark, swatchSvg } from '../art';
import { circle, ellipse, mix, path, rect, soft, stroke, svg } from '../art/toy';
import { fabric } from '../core/creations';
import type { DyeColor, Stamp } from '../core/types';
import { STAGE_VIEWBOX } from '../world/layout';

/* ---------- The room ---------- */

/** A bright atelier: a big window, bolts of cloth on a shelf, bunting and a wooden floor. Pale, so the clothes stand out. */
export function atelierSvg(): string {
  const L = -80;
  const W = 860;
  let panels = '';
  for (let x = L; x < L + W; x += 58) panels += rect(x, 0, 29, 268, 0, '#fdf1f1');
  let boards = '';
  for (let y = 292; y < 396; y += 26) boards += rect(L, y, W, 3, 0, '#ecd9c8', { opacity: 0.8 });
  const flags = ['#f9c0d6', '#fbe3a4', '#c0e6cc', '#c3def6', '#dccdf6'];
  let bunting = stroke(`M${L} 60Q90 104 260 74T560 74T${L + W} 60`, '#e6d3e6', 2.4);
  const hang = [[-52, 72], [-8, 82], [36, 88], [80, 90], [124, 90], [168, 86], [526, 78], [570, 74], [614, 72], [658, 70], [702, 68], [746, 63]];
  hang.forEach(([x, y], i) => {
    bunting += soft(`M${x - 11} ${y}H${x + 11}L${x} ${y + 21}Z`, flags[i % flags.length], 4);
  });
  const roll = (x: number, y: number, w: number, c: string, d: string): string =>
    rect(x, y + 2, w, 20, 10, d) + rect(x, y, w, 20, 10, c) + circle(x + w - 10, y + 10, 10, d) + circle(x + w - 10, y + 10, 5.6, '#fdf6ee');
  const shelf = (x: number): string =>
    `<g opacity="0.75">${roll(x + 4, 150, 62, '#f7cfdd', '#eab4c8')}${roll(x + 70, 150, 54, '#cfe6d2', '#b2d4b8')}${roll(x + 24, 128, 72, '#d9cff4', '#c3b4ea')}${rect(x - 6, 172, 138, 9, 4.5, '#e9cfb4')}${rect(x - 6, 178, 138, 4, 2, '#d9b996')}</g>`;
  return svg(
    STAGE_VIEWBOX,
    rect(L, 0, W, 396, 0, '#fbe8ea') + panels +
      // the window, with morning outside
      `<g opacity="0.95">${rect(206, 40, 282, 178, 26, '#ffffff')}${rect(216, 50, 262, 158, 18, '#d3ebf8')}${path('M216 168Q270 140 330 160Q400 136 478 158V190Q478 208 460 208H234Q216 208 216 190Z', '#cdeac9')}${ellipse(276, 86, 22, 9, '#ffffff')}${circle(270, 79, 10, '#ffffff')}${circle(284, 77, 12, '#ffffff')}${ellipse(420, 102, 17, 7, '#ffffff', { opacity: 0.9 })}${circle(420, 96, 9, '#ffffff', { opacity: 0.9 })}${rect(343, 50, 8, 158, 0, '#ffffff')}${rect(198, 212, 298, 12, 6, '#fffaf4')}</g>` +
      shelf(-76) + shelf(642) + bunting +
      rect(L, 254, W, 14, 0, '#fffaf4') + rect(L, 266, W, 130, 0, '#f5e4d3') + boards +
      // tidy things in the bleed only
      `<g>${rect(-68, 276, 44, 60, 12, '#c9b7ee')}${rect(-68, 276, 44, 14, 7, '#dccff6')}${stroke('M-58 276V250M-46 276V244M-34 276V252', '#e5b98a', 5)}${circle(-58, 246, 7, '#f79ac0')}${soft('M-52 238H-40V244H-52Z', '#7fd8d6', 4)}${circle(-34, 248, 7, '#ffd65e')}</g>` +
      `<g>${ellipse(734, 340, 28, 8, '#e2cbb6')}${rect(731, 268, 6, 70, 3, '#d9b996')}${path('M716 204Q734 212 752 204Q756 226 748 242Q756 258 754 272Q734 282 714 272Q712 258 720 242Q712 226 716 204Z', '#f7cfdd')}${circle(734, 198, 6, '#d9b996')}</g>`,
    { fit: 'slice' },
  );
}

/** A soft round rug to stand on (viewBox 0 0 300 60). */
export const studioRugSvg = (): string =>
  svg('0 0 300 60', ellipse(150, 33, 148, 26, '#cbb5ea') + ellipse(150, 29, 148, 26, '#dfd0f6') + ellipse(150, 29, 126, 20.6, '#ecdffb') + ellipse(150, 29, 96, 15, '#f6eefd'));

/** The two curved arrows of the "more" button: another handful from the shelf. */
export function moreSvg(): string {
  return svg(
    '0 0 60 60',
    ([['red', 15, 19], ['yellow', 30, 13], ['blue', 45, 19]] as Array<[DyeColor, number, number]>).map(([c, x, y]) => circle(x, y + 1.6, 8, dyeDeep(c)) + circle(x, y, 8, DYE[c])).join('') +
      stroke('M12 42H44', palette.p1Deep, 7) + stroke('M36 32L46 42L36 52', palette.p1Deep, 7),
  );
}

/** A spool of thread, the waiting player's little gift. */
export const spoolSvg = (c: DyeColor): string =>
  svg('0 0 44 44', rect(7, 34, 30, 8, 4, '#d9a877') + rect(7, 2, 30, 8, 4, '#efc697') + rect(10, 9, 24, 27, 5, dyeDeep(c)) + rect(10, 9, 24, 24, 5, DYE[c]) + [15, 21, 27].map((y) => stroke(`M11 ${y}Q22 ${y + 3} 33 ${y}`, dyeLight(c), 1.8)).join(''));

/* ---------- Pictures of the steps ---------- */

export const STEP_PICTURES = {
  who: (): string => svg('0 0 60 60', circle(30, 20, 13, '#eec096') + path('M16 22Q14 4 30 4Q46 4 44 22Q38 12 30 13Q22 12 16 22Z', '#6b4638') + path('M8 56Q10 36 30 36Q50 36 52 56Z', DYE.purple)),
  shape: (): string => svg('0 0 60 60', path('M22 8Q30 16 38 8L42 24Q36 30 38 32Q50 42 54 54Q30 62 6 54Q10 42 22 32Q24 30 18 24Z', DYE.pink) + stroke('M22 31H38', dyeDeep('pink'), 4)),
  paint: (): string => svg('0 0 60 60', stroke('M46 8L27 31', '#e5b98a', 8) + path('M30 26L38 34Q36 46 24 50Q12 54 6 50Q14 46 15 38Q18 26 30 26Z', DYE.purple) + path('M6 50Q14 46 15 38Q18 44 26 49Q14 55 6 50Z', dyeDeep('purple'))),
  cloth: (): string => swatchSvg(fabric('aqua', { pattern: 'dots' })),
  trim: (): string => svg('0 0 60 60', path('M30 28C22 12 6 12 6 25C6 40 22 38 30 28C38 38 54 40 54 25C54 12 38 12 30 28Z', DYE.yellow) + path('M27 30L16 54L24 50L30 34L36 50L44 54L33 30Z', dyeDeep('yellow')) + circle(30, 28, 6.4, dyeDeep('yellow')) + circle(30, 27, 5.6, DYE.gold)),
  mix: (): string => svg('0 0 60 60', circle(21, 23, 16, DYE.red) + circle(39, 23, 16, DYE.yellow) + path('M30 9.7A16 16 0 0 1 30 36.3A16 16 0 0 1 30 9.7Z', DYE.orange) + stroke('M30 42V52M24 48L30 54L36 48', palette.p1Deep, 4.4)),
  dip: (): string => svg('0 0 60 60', path('M20 4H40L44 30H16Z', DYE.pink) + path('M6 28H54Q54 56 30 56Q6 56 6 28Z', '#e8dcf6') + ellipse(30, 28, 24, 6.4, DYE.purple)),
  stamps: (): string => svg('0 0 60 60', stampBody('star', 'yellow')),
  row: (): string => svg('0 0 60 60', rect(3, 18, 54, 26, 7, '#fffaf2') + stampMark({ shape: 'heart', color: 'red' }, 13, 31, 6.4) + stampMark({ shape: 'dot', color: 'blue' }, 30, 31, 6.4) + stampMark({ shape: 'heart', color: 'red' }, 47, 31, 6.4)),
  roll: (): string => rollerSvg('pink'),
};

/* ---------- Paint pots and bowls ---------- */

function potShape(c: DyeColor): string {
  return (
    rect(9, 24, 42, 32, 9, '#cdbfe6') + rect(9, 22, 42, 31, 9, '#e8dff6') + rect(14, 27, 6, 20, 3, '#ffffff', { opacity: 0.8 }) +
    path('M24 24H44V36Q44 41 39.6 41Q36 41 36 37Q36 34 33.6 34Q31 34 31 38Q31 44 27.4 44Q24 44 24 38Z', DYE[c]) +
    ellipse(30, 23, 23, 8.4, '#d8cbee') + ellipse(30, 22, 23, 8, '#f6f0fd') + ellipse(30, 22.6, 18.6, 5.8, dyeDeep(c)) + ellipse(30, 23.4, 17.4, 4.9, DYE[c]) + ellipse(24, 22.2, 5.4, 1.4, '#ffffff', { opacity: 0.7 })
  );
}
/** An open pot of paint (viewBox 0 0 60 60). */
export const potSvg = (c: DyeColor): string => svg('2 6 56 54', potShape(c));

/** The big mixing bowl without its paint: back rim, then the front in a drawing of its own (viewBox 0 0 220 130). */
export const BOWL = { w: 220, h: 130, cx: 110, cy: 34, rx: 92, ry: 24 } as const;
export const bowlBackSvg = (): string => svg('0 0 220 130', ellipse(110, 34, 104, 31, '#d8cbee') + ellipse(110, 32, 104, 30, '#f6f0fd') + ellipse(110, 34, 94, 25.4, '#cfc2e6'));
export const bowlFrontSvg = (): string =>
  svg(
    '0 0 220 130',
    path('M6 34A104 30 0 0 0 214 34C214 88 172 124 110 124C48 124 6 88 6 34Z', '#cdbfe6', { transform: 'translate(0 3)' }) +
      path('M6 34A104 30 0 0 0 214 34C214 86 172 120 110 120C48 120 6 86 6 34Z', '#ebe2f8') +
      path('M22 62A104 34 0 0 0 198 62Q196 72 190 80A98 30 0 0 1 30 80Q24 72 22 62Z', '#dccff2') +
      ellipse(48, 74, 7, 15, '#ffffff', { opacity: 0.7, transform: 'rotate(-24 48 74)' }),
  );
/** The paint in the bowl seen from above: two paints side by side, swirled a little (a disc, viewBox 0 0 100 100). */
export function paintDiscSvg(a: DyeColor, b: DyeColor | null): string {
  if (!b) return svg('0 0 100 100', circle(50, 50, 50, DYE[a]) + stroke('M22 46Q36 26 58 28', dyeLight(a), 6, { opacity: 0.6 }));
  return svg(
    '0 0 100 100',
    circle(50, 50, 50, DYE[a]) + path('M50 0A50 50 0 0 1 50 100A25 25 0 0 1 50 50A25 25 0 0 0 50 0Z', DYE[b]) +
      stroke('M50 14Q74 22 72 44', DYE[a], 7) + stroke('M50 86Q26 78 28 56', DYE[b], 7),
  );
}
/** The new colour with a light swirl on it. */
export const mixedDiscSvg = (c: DyeColor): string => svg('0 0 100 100', circle(50, 50, 50, DYE[c]) + stroke('M24 50A26 26 0 0 1 72 38M76 52A26 26 0 0 1 30 64', dyeLight(c), 6, { opacity: 0.55 }));

/** A wooden spoon standing in the paint (viewBox 0 0 40 120, the tip at the bottom middle). */
export const spoonSvg = (): string => svg('0 0 40 120', stroke('M20 104V14', '#d9a877', 12) + stroke('M18.6 104V14', '#efc697', 8) + circle(20, 12, 9, '#efc697') + circle(20, 12, 4, '#d9a877'));

/** A drop of paint falling from a pot. */
export const dropSvg = (c: DyeColor): string => svg('0 0 40 40', path('M20 3C27 14 34 19 34 27A14 12 0 0 1 6 27C6 19 13 14 20 3Z', DYE[c]) + ellipse(14.6, 27, 3, 5, '#ffffff', { opacity: 0.55 }));

/** A cloud with room for a colour in it: "what will it be?" (viewBox 0 0 120 96). */
export const thoughtSvg = (): string =>
  svg('0 0 120 96', ([[34, 52, 28], [60, 38, 32], [88, 50, 28], [62, 62, 30]] as const).map(([x, y, r]) => circle(x, y + 3, r, '#e3d8f0')).join('') + ([[34, 52, 28], [60, 38, 32], [88, 50, 28], [62, 62, 30]] as const).map(([x, y, r]) => circle(x, y, r, '#ffffff')).join(''));

export const plusSvg = (): string => svg('0 0 30 30', stroke('M15 5V25M5 15H25', palette.inkSoft, 6.4));
export const arrowSvg = (): string => svg('0 0 44 30', stroke('M4 15H36M26 5L37 15L26 25', palette.inkSoft, 6.4));
/** Where the missing paint belongs. */
export const missingSvg = (): string => svg('0 0 60 60', circle(30, 30, 25, '#ffffff', { opacity: 0.9 }) + [0, 45, 90, 135, 180, 225, 270, 315].map((a) => circle(30 + 24 * Math.cos((a * Math.PI) / 180), 30 + 24 * Math.sin((a * Math.PI) / 180), 3, '#c9b7ee')).join(''));

/** The line the cloth hangs from (viewBox 0 0 300 40). */
export const lineSvg = (): string => svg('0 0 300 40', stroke('M4 8Q150 24 296 8', '#d9b996', 4) + ([[104, 14], [196, 14]] as const).map(([x, y]) => rect(x - 4, y - 8, 8, 22, 4, '#ffd98a') + rect(x - 4, y + 2, 8, 3, 1.5, '#e9b04a')).join(''));

/* ---------- Printing ---------- */

/** A chunky rubber stamp with its shape on the face (viewBox 0 0 60 60). */
function stampBody(shape: Stamp['shape'], color: DyeColor, plate = '#fffaf2'): string {
  return (
    rect(24, 6, 12, 16, 5, '#d9a877') + circle(30, 8, 8, '#efc697') + circle(28, 6, 2.6, '#ffffff', { opacity: 0.6 }) +
    rect(5, 20, 50, 38, 10, '#d9a877') + rect(5, 18, 50, 37, 10, '#efc697') + rect(10, 22, 40, 29, 7, plate) + stampMark({ shape, color }, 30, 36.5, 11.4)
  );
}
/** A stamp; its face takes the colour of the cloth it prints on, so every ink shows. */
export const stampSvg = (st: Stamp, cloth?: DyeColor): string => svg('0 0 60 60', stampBody(st.shape, st.color, cloth && DYE[cloth]));

/** A length of plain cloth on the table (viewBox 0 0 w h). */
export function clothSvg(w: number, h: number, c: DyeColor): string {
  return svg(`0 0 ${w} ${h}`, rect(0, 5, w, h - 5, 12, dyeDeep(c)) + rect(0, 0, w, h - 5, 12, DYE[c]) + rect(8, 5, w - 16, 3, 1.5, '#ffffff', { opacity: 0.5 }));
}
/** The place for the next stamp. */
export const spotSvg = (): string => svg('0 0 40 40', [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((a) => circle(20 + 17 * Math.cos((a * Math.PI) / 180), 20 + 17 * Math.sin((a * Math.PI) / 180), 1.8, mix(palette.p1, '#ffffff', 0.2))).join(''));
export const markSvg = (st: Stamp): string => svg('0 0 40 40', stampMark(st, 20, 20, 15.5));

/** The printing roller, handle up (viewBox 0 0 90 150). */
export function rollerSvg(c: DyeColor): string {
  return svg('0 0 90 150', rect(38, 2, 15, 52, 7, '#d9a877') + rect(38, 0, 14, 50, 7, '#efc697') + stroke('M45 48V62H14V80M45 62H76V80', palette.slate, 6) + rect(6, 78, 78, 62, 18, dyeDeep(c)) + rect(6, 76, 78, 60, 18, DYE[c]) + rect(13, 82, 64, 9, 4.5, '#ffffff', { opacity: 0.45 }));
}
/** A row of a pattern on a card: the order it repeats in (viewBox 0 0 110 96). */
export function ruleCardSvg(order: readonly number[], stamps: readonly [Stamp, Stamp], cloth: DyeColor): string {
  // One whole repeat per line, so what repeats is plain to see.
  const n = order.length;
  const pitch = n === 2 ? 40 : n === 3 ? 34 : 25;
  const marks = [0, 1].map((r) => order.map((k, i) => stampMark(stamps[k], 55 + (i - (n - 1) / 2) * pitch, 27 + r * 38, n > 3 ? 11.5 : 14)).join('')).join('');
  return svg('0 0 110 96', rect(0, 3, 110, 92, 14, dyeDeep(cloth)) + rect(0, 0, 110, 92, 14, DYE[cloth]) + marks);
}

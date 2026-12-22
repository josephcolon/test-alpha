/** Drawings for the hands-on mechanics: heads, shanks, tools, spots. Internal to hands.ts, except the tools and `Metal`. */
import { DYE, dyeDeep, palette } from '../art';
import { circle, ellipse, mix, path, rect, soft, stroke, svg } from '../art/toy';
import type { DyeColor } from '../core/types';

/** What screws, bolts and nails are made of: any dye ('silver' and 'gold' look like metal, the others like toy bricks). */
export type Metal = DyeColor;
export type RubLook = 'rough' | 'rust' | 'dust' | 'mud';

const lightOf = (m: Metal): string => mix(DYE[m], '#ffffff', 0.45);
const HANDLE = '#ffb070';
const HANDLE_DEEP = '#e58a4e';

export const holeSvg = (): string => svg('0 0 60 24', ellipse(30, 13, 29, 10.6, '#ffffff', { opacity: 0.4 }) + ellipse(30, 12, 23, 8.2, '#8d83ad') + ellipse(30, 14, 18, 5.6, '#6f6694'));

export function shankSvg(m: Metal): string {
  let threads = '';
  for (let y = 5; y < 50; y += 8) threads += stroke(`M7 ${y + 4}L29 ${y}`, dyeDeep(m), 3.2);
  return svg('0 0 36 50', rect(7, 0, 22, 50, 2, DYE[m]) + rect(10, 0, 5, 50, 2, lightOf(m)) + threads);
}
export function boltHeadSvg(m: Metal): string {
  const hex = 'M33 9.6L53.3 21.3V44.7L33 56.4L12.7 44.7V21.3Z';
  return svg(
    '0 0 66 66',
    circle(33, 36, 29, dyeDeep(m)) + circle(33, 33, 29, DYE[m]) + soft(hex, dyeDeep(m), 4, { transform: 'translate(0 2)' }) + soft(hex, lightOf(m), 4) +
      circle(33, 33, 11, DYE[m]) + circle(33, 17.4, 3.4, '#ffffff', { opacity: 0.95 }),
  );
}
export function screwHeadSvg(m: Metal): string {
  return svg(
    '0 0 66 66',
    circle(33, 36, 29, dyeDeep(m)) + circle(33, 33, 29, lightOf(m)) + circle(33, 33, 24, DYE[m]) +
      rect(28, 13, 10, 40, 4, dyeDeep(m)) + rect(13, 28, 40, 10, 4, dyeDeep(m)) + circle(33, 33, 3.6, mix(dyeDeep(m), '#4a4466', 0.3)),
  );
}
/** A chunky open spanner: a round head with a six-sided bite round a bolt whose middle is at (35, 35) of a 124 x 70 box; the handle goes off to the right. */
export function spannerSvg(): string {
  // The head is a disc; the bite is as wide as the bolt's flats and opens to the left.
  const head = 'M9 11.5A34 34 0 0 1 66 23H112Q122 23 122 35T112 47H66A34 34 0 0 1 9 58.5L21.5 49L33 55.6L51.6 45V25L33 14.4L21.5 21Z';
  return svg(
    '0 0 124 70',
    soft(head, palette.slate, 3, { transform: 'translate(0 3)' }) + soft(head, '#a9a3d2', 3) + rect(74, 28, 38, 5, 2.5, '#ffffff', { opacity: 0.5 }) + circle(110, 35, 5, palette.slate),
  );
}
export function driverSvg(): string {
  return svg(
    '0 0 24 95',
    rect(9.4, 52, 5.2, 42, 1.6, palette.slateLight) + rect(9.4, 52, 2, 42, 1, '#ffffff', { opacity: 0.6 }) +
      rect(1, 2, 22, 50, 8, HANDLE_DEEP) + rect(1, 0, 22, 50, 8, HANDLE) +
      `<svg x="3" y="7" width="18" height="34" viewBox="0 0 18 34" overflow="hidden"><g class="act-grip">${[-8, 0, 8, 16, 24].map((x) => rect(x, 0, 3.4, 34, 1.7, HANDLE_DEEP, { opacity: 0.75 })).join('')}</g></svg>` +
      rect(6, 48, 12, 7, 3, palette.slate),
  );
}
export const nailShankSvg = (m: Metal): string => svg('0 0 14 70', rect(1, 0, 12, 70, 2, DYE[m]) + rect(3, 0, 3.4, 70, 1.5, lightOf(m)));
export const nailHeadSvg = (m: Metal): string => svg('0 0 42 20', rect(1, 5, 40, 14, 7, dyeDeep(m)) + rect(1, 2, 40, 13, 6.5, DYE[m]) + rect(7, 4.4, 17, 3.4, 1.7, '#ffffff', { opacity: 0.7 }));
/** The face of the head meets the nail at (23, 62) of a 120 x 72 box; the handle goes off to the right. */
export function hammerSvg(): string {
  return svg(
    '0 0 120 72',
    rect(20, 21, 98, 13, 6.5, HANDLE_DEEP) + rect(20, 18, 98, 13, 6.5, HANDLE) + rect(84, 18, 34, 13, 6.5, '#7fc7ee') + rect(88, 20, 22, 3, 1.5, '#ffffff', { opacity: 0.6 }) +
      path('M12 6Q12 2 17 2H29Q34 2 34 6V46H38V60Q38 63 35 63H11Q8 63 8 60V46H12Z', palette.slate, { transform: 'translate(1.6 0)' }) +
      path('M12 6Q12 2 17 2H29Q34 2 34 6V46H38V60Q38 63 35 63H11Q8 63 8 60V46H12Z', '#a9a3d2') + rect(14.6, 8, 4.6, 34, 2.3, '#ffffff', { opacity: 0.55 }),
  );
}
export function pumpHandleSvg(): string {
  return svg('0 0 90 120', rect(40, 14, 10, 62, 3, palette.slateLight) + rect(42, 14, 3, 62, 1.5, '#ffffff', { opacity: 0.6 }) + rect(14, 7, 62, 16, 8, '#e0686f') + rect(14, 4, 62, 16, 8, '#f1837e') + rect(22, 7, 28, 4, 2, '#ffffff', { opacity: 0.55 }));
}
export function pumpSvg(): string {
  return svg(
    '0 0 90 120',
    ellipse(45, 115, 38, 4.6, '#4a4466', { opacity: 0.14 }) + rect(14, 104, 62, 11, 5.5, palette.slate) + rect(28, 54, 34, 54, 9, '#5aa3de') + rect(28, 54, 34, 50, 9, DYE.blue) + rect(33, 60, 6, 38, 3, '#ffffff', { opacity: 0.5 }) + rect(25, 50, 40, 10, 5, DYE.yellow),
  );
}

const SPOT = 'M31 4C44 2 55 10 56 24C62 34 55 50 42 54C30 62 12 56 7 43C0 32 5 12 18 8C22 5 26 5 31 4Z';
/** A spot to rub away; `i` turns it so no two look the same. */
export function roughSvg(look: RubLook, i: number): string {
  const [base, deep] = { rough: ['#e2c6a4', '#a87f5f'], rust: ['#e0a077', '#c67f58'], dust: ['#d9d3e0', '#bdb5cb'], mud: ['#b08a6a', '#94704f'] }[look];
  const marks = look === 'rough' ? stroke('M14 22L26 14M16 36L42 18M24 46L48 30', deep, 3.4) : circle(20, 22, 4, deep) + circle(38, 18, 2.8, deep) + circle(40, 38, 5, deep) + circle(23, 41, 3, deep);
  return svg('0 0 60 60', `<g transform="rotate(${(i * 73) % 360} 30 30)">${path(SPOT, base)}${marks}</g>`);
}
export function rubberSvg(tool: 'sander' | 'cloth' | 'brush'): string {
  if (tool === 'cloth') return svg('0 0 58 58', path('M6 20Q14 6 28 12Q44 4 52 18Q56 34 46 44Q32 54 18 48Q2 40 6 20Z', '#5aa3de', { transform: 'translate(0 3)' }) + path('M6 20Q14 6 28 12Q44 4 52 18Q56 34 46 44Q32 54 18 48Q2 40 6 20Z', '#a8d6f7') + stroke('M17 20Q24 28 20 40M34 16Q32 28 40 38', '#ffffff', 3, { opacity: 0.8 }));
  if (tool === 'brush') return svg('0 0 58 58', rect(6, 8, 46, 21, 9, HANDLE_DEEP) + rect(6, 5, 46, 21, 9, HANDLE) + [8, 15, 22, 29, 36, 43].map((x) => rect(x, 26, 6, 20, 3, '#fff3d6')).join('') + rect(12, 9, 24, 4, 2, '#ffffff', { opacity: 0.5 }));
  return svg('0 0 58 58', rect(4, 30, 50, 17, 4, '#b98f68') + rect(4, 27, 50, 14, 4, '#e8c79c') + rect(10, 11, 38, 20, 9, HANDLE_DEEP) + rect(10, 8, 38, 20, 9, HANDLE) + rect(16, 12, 20, 4, 2, '#ffffff', { opacity: 0.55 }));
}

/** The tools as pictures (step badges, presents from the helper). */
export const TOOL_PICTURES = {
  spanner: () => `<svg viewBox="14 14 96 96"><g transform="rotate(-45 62 62)">${spannerSvg().replace('<svg', '<svg y="27" width="124" height="70"')}</g></svg>`,
  driver: () => `<svg viewBox="8 8 79 79"><g transform="rotate(35 47 47)">${driverSvg().replace('<svg', '<svg x="35.5" width="24" height="95"')}</g></svg>`,
  hammer: () => `<svg viewBox="6 6 112 112"><g transform="rotate(-38 62 62)">${hammerSvg().replace('<svg', '<svg y="26" width="120" height="72"')}</g></svg>`,
  sander: () => rubberSvg('sander'),
  cloth: () => rubberSvg('cloth'),
  brush: () => rubberSvg('brush'),
  pump: () => `<svg viewBox="0 0 120 120">${pumpHandleSvg().replace('<svg', '<svg x="15" width="90" height="120"')}${pumpSvg().replace('<svg', '<svg x="15" width="90" height="120"')}</svg>`,
  bolt: () => boltHeadSvg('silver'),
  screw: () => screwHeadSvg('silver'),
} as const;

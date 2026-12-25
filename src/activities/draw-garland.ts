/** Drawings for the flag line (defs/garland.ts), and the small one for the lawn. */
import { cloth, dyeDeep, palette } from '../art';
import { circle, ellipse, path, rect, shadow, stroke, svg } from '../art/toy';
import { shelf } from '../core/supplies';
import type { Fabric } from '../core/types';

const WOOD_LIGHT = '#f0d2b4';

export type FlagShape = 'pennant' | 'swallow' | 'round' | 'scallop' | 'heart' | 'tulip';
export const FLAG_SHELF = shelf<FlagShape>('flag', [{ id: 'pennant' }, { id: 'swallow' }, { id: 'round' }, { id: 'scallop', level: 3, trips: 3 }, { id: 'heart', level: 4, trips: 5 }, { id: 'tulip', level: 5, trips: 7 }]);
export const FLAG_SHAPES: readonly FlagShape[] = FLAG_SHELF.items.map((f) => f.id);
export const FLAG = { w: 60, h: 66 } as const;
const SHAPES: Record<FlagShape, string> = {
  pennant: 'M7 8H53Q56 8 54.6 11L33 56Q30 61 27 56L5.4 11Q4 8 7 8Z',
  swallow: 'M8 8H52Q55 8 55 11V55Q55 60 51 57L32 43Q30 42 28 43L9 57Q5 60 5 55V11Q5 8 8 8Z',
  round: 'M8 8H52Q55 8 55 11V32A25 26 0 0 1 5 32V11Q5 8 8 8Z',
  scallop: 'M8 8H52Q55 8 55 11V46A8.4 10 0 0 1 38.3 46A8.4 10 0 0 1 21.7 46A8.4 10 0 0 1 5 46V11Q5 8 8 8Z',
  heart: 'M8 8H52Q57 8 57 20Q57 38 33 57Q30 60 27 57Q3 38 3 20Q3 8 8 8Z',
  tulip: 'M8 8H52Q55 8 55 11V52Q54 58 49 54L42 46L33 56Q30 59 27 56L18 46L11 54Q6 58 5 52V11Q5 8 8 8Z',
};
const flagBody = (shape: FlagShape, f: Fabric): string =>
  path(SHAPES[shape], dyeDeep(f.color), { transform: 'translate(0 3)' }) + cloth((fill) => path(SHAPES[shape], fill), f, { scale: 1.25 }) + rect(3, 4, 54, 8, 4, palette.paper) + rect(3, 9.6, 54, 2.4, 1.2, WOOD_LIGHT);
export const flagSvg = (shape: FlagShape, f: Fabric): string => svg(`0 0 ${FLAG.w} ${FLAG.h}`, flagBody(shape, f));

/** A basket for the flags still to choose, 212 x 60. */
export const basketSvg = (): string =>
  svg('0 0 212 60', shadow(106, 56, 100, 4, 0.12) + path('M8 14H204L192 50Q190 56 184 56H28Q22 56 20 50Z', palette.woodShade) + path('M8 12H204L193 46Q191 51 185 51H27Q21 51 19 46Z', palette.wood) + [44, 78, 112, 146].map((x) => rect(x, 20, 22, 5, 2.5, WOOD_LIGHT, { opacity: 0.8 })).join('') + rect(2, 7, 208, 11, 5.5, WOOD_LIGHT));

/** A beam to hammer pegs into, `w` units long and 34 high. */
export const beamSvg = (w: number): string =>
  svg(`0 0 ${w} 40`, shadow(w / 2, 38, w * 0.46, 3, 0.12) + rect(0, 6, w, 30, 10, palette.woodShade) + rect(0, 2, w, 29, 10, palette.wood) + rect(14, 8, w * 0.42, 4, 2, WOOD_LIGHT) + rect(w * 0.58, 20, w * 0.3, 3.4, 1.7, palette.woodShade, { opacity: 0.4 }));

/** How far the line hangs down at x (0..1) along it. */
export const sag = (k: number, depth: number): number => 4 * depth * k * (1 - k);
/** The rope between two poles, `w` x `h`, hanging `depth` deep. */
export const lineSvg = (w: number, depth: number): string => svg(`0 0 ${w} ${depth + 12}`, stroke(`M4 6Q${w / 2} ${6 + depth * 2} ${w - 4} 6`, palette.woodShade, 5) + stroke(`M4 5Q${w / 2} ${5 + depth * 2} ${w - 4} 5`, WOOD_LIGHT, 2));
export const poleSvg = (h: number): string => svg(`0 0 30 ${h}`, shadow(15, h - 3, 14, 3, 0.14) + rect(10, 10, 10, h - 13, 5, palette.wood) + rect(16, 10, 4, h - 13, 2, palette.woodShade) + circle(15, 9, 8, palette.goldDeep) + circle(15, 8, 7, palette.gold) + ellipse(13, 5.6, 2.6, 1.8, palette.goldSoft));

/** The finished line for the lawn: viewBox 0 0 340 226, standing on y = 216, like the things from the workbench. */
export function garlandSvg(flags: ReadonlyArray<{ shape: FlagShape; fabric: Fabric }>): string {
  const n = flags.length;
  const pole = (x: number): string => rect(x - 7, 34, 14, 182, 7, palette.woodShade) + rect(x - 7, 34, 9, 182, 5, palette.wood) + circle(x, 30, 13, palette.gold);
  const k = Math.min(1.5, 270 / (n * FLAG.w));
  return svg(
    '0 0 340 226',
    shadow(28, 216, 22, 5, 0.14) + shadow(312, 216, 22, 5, 0.14) + stroke('M28 48Q170 110 312 48', palette.woodShade, 6) +
      flags.map((f, i) => {
        const at = (i + 0.5) / n;
        return `<g transform="translate(${28 + 284 * at - (FLAG.w * k) / 2} ${44 + sag(at, 31)}) scale(${k})">${flagBody(f.shape, f.fabric)}</g>`;
      }).join('') + pole(28) + pole(312),
  );
}

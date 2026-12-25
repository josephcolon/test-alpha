/**
 * Things found on the beach and strung on a thread (jewel-maker): each colour
 * is a treasure of its own shape, so a saved row of colours is a whole string.
 * And the charm: a wire bent into a shape, with a stone set in the middle.
 */
import type { DyeColor, PatternKind } from '../core/types';
import { DYE, dyeDeep, dyeLight } from './fabrics';
import { circle, ellipse, group, n, path, soft, starPath, stroke } from './toy';

/** One treasure about `r` in radius, centred on (x, y). */
export function treasure(c: DyeColor, x: number, y: number, r: number): string {
  const m = DYE[c];
  const d = dyeDeep(c);
  const l = dyeLight(c);
  const shine = ellipse(-3, -4, 2.6, 1.7, '#ffffff', { opacity: 0.9, transform: 'rotate(-30 -3 -4)' });
  const round = (more = ''): string => circle(0, 1.4, 9.6, d) + circle(0, 0, 9.4, m) + more + shine;
  const body = (): string => {
    switch (c) {
      // a scallop
      case 'pink': {
        const s = 'M-3.4 9.2H3.4L4.4 6.4C10 4 11.6 -1.4 9.4 -5C7.6 -5.4 7 -5.6 6.2 -8.2C3.6 -10.4 -3.6 -10.4 -6.2 -8.2C-7 -5.6 -7.6 -5.4 -9.4 -5C-11.6 -1.4 -10 4 -4.4 6.4Z';
        return soft(s, d, 1.6, { transform: 'translate(0 1.4)' }) + soft(s, m, 1.6) + stroke('M0 6V-7M-2.4 5.6L-5.6 -5.4M2.4 5.6L5.6 -5.4', l, 1.5);
      }
      // a sea star
      case 'orange':
        return soft(starPath(0, 1.6, 8.4), d, 4) + soft(starPath(0, 0.4, 8.4), m, 4) + [0, 72, 144, 216, 288].map((a) => circle(5 * Math.sin((a * Math.PI) / 180), 0.4 - 5 * Math.cos((a * Math.PI) / 180), 0.95, l)).join('') + circle(0, 0.4, 1.2, l);
      // sea glass, worn smooth
      case 'aqua': {
        const s = 'M0 -9.6C5 -5 8.6 -1.4 8.2 3.4C7.6 8 3.6 9.4 0 9.4C-3.6 9.4 -7.6 8 -8.2 3.4C-8.6 -1.4 -5 -5 0 -9.6Z';
        return path(s, d, { transform: 'translate(0 1.4)' }) + path(s, m) + path('M0 -6C3 -3 5 -0.6 5 2C1 0 -3 0.6 -5 2C-5 -0.6 -3 -3 0 -6Z', '#ffffff', { opacity: 0.45 });
      }
      // a snail shell
      case 'yellow':
        return circle(0, 1.4, 9.6, d) + circle(0, 0, 9.4, m) + stroke('M6 1.6C6 7 -5.6 7.4 -5.8 0.4C-5.8 -5 3 -5.4 3 0C3 3 -1.6 3 -1.6 0.4', d, 1.9);
      // a cut stone
      case 'blue':
        return soft('M-4 -8H4L8.4 -3.4V3.8L4 8.4H-4L-8.4 3.8V-3.4Z', d, 2, { transform: 'translate(0 1.4)' }) + soft('M-4 -8H4L8.4 -3.4V3.8L4 8.4H-4L-8.4 3.8V-3.4Z', m, 2) + soft('M-2.6 -4.4H2.6L4.6 -1.8V2L2.4 4.4H-2.4L-4.6 2V-1.8Z', l, 1.4) + circle(-1.6, -1.8, 1.4, '#ffffff', { opacity: 0.9 });
      // a heart stone
      case 'purple': {
        const s = 'M0 9.4C-14 -1 -10.6 -10 -5 -9.2C-2.4 -8.8 -0.6 -7 0 -5C0.6 -7 2.4 -8.8 5 -9.2C10.6 -10 14 -1 0 9.4Z';
        return path(s, d, { transform: 'translate(0 1.4)' }) + path(s, m) + shine;
      }
      // a leaf of sea grass
      case 'green': {
        const s = 'M0 -10C8 -5 8.6 4 0 10C-8.6 4 -8 -5 0 -10Z';
        return path(s, d, { transform: 'translate(0 1.2)' }) + path(s, m) + stroke('M0 -5.6V6M0 -0.6L3.4 -3M0 3L-3.4 0.6', l, 1.4);
      }
      // coral
      case 'red':
        return round(stroke('M-5.6 4.6Q0 8 5.6 4.6M-7.6 0.4Q0 4.4 7.6 0.4', d, 1.4, { opacity: 0.7 }));
      // a pearl, and the metal beads
      case 'white':
        return circle(0, 1.4, 9.6, '#dccfe6') + circle(0, 0, 9.4, '#fffaf2') + path('M-6.6 5A8.4 8.4 0 0 0 8 -2.4A9.4 9.4 0 0 1 -6.6 5Z', '#f7c9dc', { opacity: 0.75 }) + circle(-3, -3.4, 2.4, '#ffffff');
      default:
        return round();
    }
  };
  return group(null, body(), { transform: `translate(${n(x)} ${n(y)}) scale(${n(r / 10)})` });
}

/* ---------- The charm ---------- */

/** Wire shapes about 10 in radius round (0, 0); each begins at the top, where it hangs. */
export const CHARM_SHAPES = {
  heart: 'M0 -5C0.8 -7.6 2.8 -9.4 5.4 -9.6C11.4 -9.8 13.4 -0.6 0 9.6C-13.4 -0.6 -11.4 -9.8 -5.4 -9.6C-2.8 -9.4 -0.8 -7.6 0 -5Z',
  star: 'M0 -10.4L3.2 -4.2L10 -3.2L5.1 1.6L6.2 8.4L0 5.2L-6.2 8.4L-5.1 1.6L-10 -3.2L-3.2 -4.2Z',
  shell: 'M0 -9.6C4 -10 7 -8.8 8 -6.4C11 -4.6 11 0 8.6 3C7 5 5 6 3.6 6.6L3 9.4H-3L-3.6 6.6C-5 6 -7 5 -8.6 3C-11 0 -11 -4.6 -8 -6.4C-7 -8.8 -4 -10 0 -9.6Z',
  drop: 'M0 -10.4C3 -5.6 8.2 -2 8.2 3C8.2 7.4 4.6 9.8 0 9.8C-4.6 9.8 -8.2 7.4 -8.2 3C-8.2 -2 -3 -5.6 0 -10.4Z',
  flower: 'M0 -9.8C4.6 -11 6.4 -7 4.8 -4.4C9 -5.4 11.4 -1.4 8.4 1.2C7.4 2.2 5.8 2.4 5 2.2C7.6 5.6 5.4 9.8 1.8 8.8C0.6 8.4 0.2 7.4 0 6.2C-0.2 7.4 -0.6 8.4 -1.8 8.8C-5.4 9.8 -7.6 5.6 -5 2.2C-5.8 2.4 -7.4 2.2 -8.4 1.2C-11.4 -1.4 -9 -5.4 -4.8 -4.4C-6.4 -7 -4.6 -11 0 -9.8Z',
  fish: 'M0 -6.6C4.4 -6.6 8.4 -3.6 10.6 0C8.4 3.6 4.4 6.6 0 6.6C-2.6 6.6 -4.8 5 -6.4 3L-11 6.4V-6.4L-6.4 -3C-4.8 -5 -2.6 -6.6 0 -6.6Z',
} as const;
export type CharmShape = keyof typeof CHARM_SHAPES;
export const CHARM_IDS = Object.keys(CHARM_SHAPES) as CharmShape[];

/** A bent wire with its stone (or an empty middle), `r` in radius, hanging from its top. */
export function charm(shape: CharmShape, metal: DyeColor, stone: DyeColor | null, x: number, y: number, r: number): string {
  const d = CHARM_SHAPES[shape];
  // Shapes that dip at the top hang from a little link.
  const top = Number(/^M0 (-?[\d.]+)/.exec(d)?.[1] ?? -10);
  const link = top > -9 ? stroke(`M0 ${top}V-10.6`, dyeDeep(metal), 2.4) + stroke(`M0 ${top}V-10.8`, DYE[metal], 1.8) : '';
  return group(
    null,
    link + path(d, '#ffffff', { opacity: 0.55 }) + stroke(d, dyeDeep(metal), 2.8, { transform: 'translate(0 0.9)' }) + stroke(d, DYE[metal], 2.8) + stroke(d, dyeLight(metal), 0.9, { transform: 'translate(-0.4 -0.5)' }) + (stone ? treasure(stone, 0, shape === 'heart' ? -0.8 : shape === 'star' ? 0 : 0.2, 4.6) : ''),
    { transform: `translate(${n(x)} ${n(y)}) scale(${n(r / 10)})` },
  );
}

/** A charm is saved as the pattern of a piece of cloth, so older code can still read it. */
const AS_PATTERN: Record<CharmShape, PatternKind> = { heart: 'hearts', star: 'stars', shell: 'scales', drop: 'dots', flower: 'flowers', fish: 'waves' };
export const charmPattern = (s: CharmShape): PatternKind => AS_PATTERN[s];
export const charmOf = (p: PatternKind): CharmShape => CHARM_IDS.find((s) => AS_PATTERN[s] === p) ?? 'heart';

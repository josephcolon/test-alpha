/** The flag line, done together: garland.1, garland.2 ... style: the flag's shape. */
import { FLAG_SHAPES, garlandSvg } from '../../activities/draw-garland';
import type { Made } from './contract';

export const made: readonly Made[] = [
  {
    // The first flag stands for the whole line; it is always saved last.
    id: 'garland.1',
    svg(_, all) {
      const flags = [1, 2, 3, 4, 5].flatMap((i) => {
        const p = all.find((q) => q.id === `garland.${i}`);
        const shape = FLAG_SHAPES.find((s) => s === p?.style);
        return p && shape ? [{ shape, fabric: p.fabric }] : [];
      });
      return flags.length ? garlandSvg(flags) : null;
    },
  },
];

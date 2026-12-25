/** The flowers: flower-studio.ribbon, .flower-1 ... and last flower-studio.bunch (style: shape.how-many-flowers). */
import { bunchOf, bunchOnLawnSvg } from '../../activities/draw-flower-studio';
import type { Made } from './contract';

export const made: readonly Made[] = [
  {
    id: 'flower-studio.bunch',
    svg(_, all) {
      const bunch = bunchOf(all);
      return bunch && bunchOnLawnSvg(bunch);
    },
  },
];

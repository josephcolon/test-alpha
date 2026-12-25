/** The family in the clothes that were knitted for it: winter.family, with what was sewn on in winter.sewn.N. */
import { familyOnLawn, readFamily } from '../../activities/draw-winter-wardrobe';
import type { Made } from './contract';

export const made: readonly Made[] = [
  {
    id: 'winter.family',
    svg(piece, all) {
      const f = readFamily(piece, all);
      return f ? familyOnLawn(f) : null;
    },
  },
];

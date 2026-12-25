/** The seaside friend who wears the jewels: jewel.wearer. */
import { readJewels, wornBy } from '../../activities/draw-jewel-maker';
import { onLawn } from '../../activities/draw-crew';
import type { Made } from './contract';

export const made: readonly Made[] = [
  {
    id: 'jewel.wearer',
    svg(piece) {
      const j = readJewels(piece);
      return j ? onLawn([wornBy(j.who, j.jewels)]) : null;
    },
  },
];

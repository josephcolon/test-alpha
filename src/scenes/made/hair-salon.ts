/** The photograph from the salon: hair-salon.left, .right, .clip-1 ... and last hair-salon.photo (style: guest.hairstyle.how-many-clips). */
import { hairOf, photoOnLawnSvg } from '../../activities/draw-hair-salon';
import type { Made } from './contract';

export const made: readonly Made[] = [
  {
    id: 'hair-salon.photo',
    svg(_, all) {
      const hair = hairOf(all);
      return hair && photoOnLawnSvg(hair);
    },
  },
];

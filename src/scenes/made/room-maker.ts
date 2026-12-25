/** The tower room: room-maker.wall-1, .curtain, .extra-1 ... and last room-maker.room (style: friend.bed.how-many-extras). */
import { roomOf, towerOnLawnSvg } from '../../activities/draw-room-maker';
import type { Made } from './contract';

export const made: readonly Made[] = [
  {
    id: 'room-maker.room',
    svg(_, all) {
      const room = roomOf(all);
      return room && towerOnLawnSvg(room);
    },
  },
];

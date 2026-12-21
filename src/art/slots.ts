/**
 * Where keepsakes sit. Keepsake drawings are 60 x 60, anchored bottom-centre.
 *
 * board: field coordinates on the board. These are the SAME for both seatings:
 * every board slot is in the yard, on its fence, or on the house's centre
 * line, none of which move when the house is mirrored. Do not mirror them.
 *
 * arrival: field coordinates for the unmirrored arrival close-up. The whole
 * close-up mirrors, so use mirrorX() on these when the scene is mirrored.
 */
import type { KeepsakeKind } from '../core/types';
import { ZONES } from '../world/layout';
import { ARRIVAL } from './arrival';
import { BOARD_HOUSE } from './board';

export const SLOTS_PER_KIND: Record<KeepsakeKind, number> = { flowerBox: 3, flag: 2, tireSwing: 2, cone: 2, lantern: 3 };

export interface Slot {
  x: number;
  y: number;
  scale: number;
}

const Y = ZONES.yard;
const G = ARRIVAL.groundY;

/** Where each keepsake sits (anchor bottom-centre), for the board's little house and for the arrival close-up (unmirrored). */
export const KEEPSAKE_SLOTS: { board: Record<KeepsakeKind, Slot[]>; arrival: Record<KeepsakeKind, Slot[]> } = {
  board: {
    // along the yard fence
    flowerBox: [
      { x: Y.x + 28, y: Y.y + 21, scale: 0.3 },
      { x: Y.x + 57, y: Y.y + 21, scale: 0.3 },
      { x: Y.x + 86, y: Y.y + 21, scale: 0.3 },
    ],
    // on the peak of the house's gable (its centre line), and at the yard's far corner
    flag: [
      { x: BOARD_HOUSE.cx, y: BOARD_HOUSE.y + 10, scale: 0.36 },
      { x: Y.x + 102, y: Y.y + 62, scale: 0.36 },
    ],
    tireSwing: [
      { x: Y.x + 78, y: Y.y + 88, scale: 0.5 },
      { x: Y.x + 44, y: Y.y + 62, scale: 0.5 },
    ],
    cone: [
      { x: Y.x + 16, y: Y.y + 66, scale: 0.34 },
      { x: Y.x + 30, y: Y.y + 74, scale: 0.34 },
    ],
    lantern: [
      { x: Y.x + 22, y: Y.y + 110, scale: 0.4 },
      { x: Y.x + 54, y: Y.y + 114, scale: 0.4 },
      { x: Y.x + 100, y: Y.y + 100, scale: 0.4 },
    ],
  },
  arrival: {
    // under the living-room window, under the tower window, beside the front door
    flowerBox: [
      { x: 381, y: 231, scale: 0.6 },
      { x: ARRIVAL.unicorn.stable.x, y: 151, scale: 0.5 },
      { x: 306, y: G + 2, scale: 0.45 },
    ],
    // on the garage roof, and in the garden beside the tower
    flag: [
      { x: 562, y: 112, scale: 0.6 },
      { x: 118, y: G, scale: 0.72 },
    ],
    // in the garden at either end
    tireSwing: [
      { x: 650, y: G, scale: 1 },
      { x: 62, y: G, scale: 1 },
    ],
    cone: [
      { x: 590, y: G + 3, scale: 0.5 },
      { x: 610, y: G + 5, scale: 0.5 },
    ],
    // along the front of the terrace
    lantern: [
      { x: 262, y: G + 17, scale: 0.55 },
      { x: 368, y: G + 18, scale: 0.55 },
      { x: 408, y: G + 17, scale: 0.55 },
    ],
  },
};

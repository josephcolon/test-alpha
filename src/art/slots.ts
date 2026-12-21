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
import { BOARD_HOUSE, YARD_TREE } from './board';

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
      { x: BOARD_HOUSE.cx, y: BOARD_HOUSE.y + 11, scale: 0.36 },
      { x: Y.x + 104, y: Y.y + 34, scale: 0.36 },
    ],
    // either side of the yard's tree
    tireSwing: [
      { x: YARD_TREE.x - 22, y: YARD_TREE.y + 8, scale: 0.5 },
      { x: YARD_TREE.x - 46, y: YARD_TREE.y + 30, scale: 0.5 },
    ],
    cone: [
      { x: Y.x + 20, y: Y.y + 62, scale: 0.34 },
      { x: Y.x + 36, y: Y.y + 70, scale: 0.34 },
    ],
    lantern: [
      { x: Y.x + 22, y: Y.y + 92, scale: 0.4 },
      { x: Y.x + 66, y: Y.y + 108, scale: 0.4 },
      { x: Y.x + 98, y: Y.y + 110, scale: 0.4 },
    ],
  },
  arrival: {
    // under the living-room window, under the tower window, beside the front door
    flowerBox: [
      { x: 373, y: 226, scale: 0.62 },
      { x: 204, y: 150, scale: 0.5 },
      { x: 289, y: G + 2, scale: 0.56 },
    ],
    // on the garage roof, and in the garden beside the tower
    flag: [
      { x: 552, y: 112, scale: 0.6 },
      { x: 124, y: G, scale: 0.72 },
    ],
    // beside the two garden trees
    tireSwing: [
      { x: 618, y: G, scale: 1 },
      { x: 88, y: G, scale: 1 },
    ],
    cone: [
      { x: 584, y: G + 8, scale: 0.5 },
      { x: 566, y: G + 14, scale: 0.5 },
    ],
    // along the front of the terrace
    lantern: [
      { x: 258, y: G + 18, scale: 0.55 },
      { x: 347, y: G + 20, scale: 0.55 },
      { x: 398, y: G + 18, scale: 0.55 },
    ],
  },
};

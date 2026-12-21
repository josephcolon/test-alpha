/**
 * PLACEHOLDER art behind the fixed art API (see index.ts for the conventions).
 */
import type { KeepsakeKind } from '../core/types';

export const SLOTS_PER_KIND: Record<KeepsakeKind, number> = { flowerBox: 3, flag: 2, tireSwing: 2, cone: 2, lantern: 3 };

export interface Slot {
  x: number;
  y: number;
  scale: number;
}
/** Where each keepsake sits (anchor bottom-centre), for the board's little house and for the arrival close-up (unmirrored). */
export const KEEPSAKE_SLOTS: { board: Record<KeepsakeKind, Slot[]>; arrival: Record<KeepsakeKind, Slot[]> } = {
  board: {
    flowerBox: [
      { x: 337, y: 326, scale: 0.3 },
      { x: 366, y: 326, scale: 0.3 },
      { x: 307, y: 316, scale: 0.3 },
    ],
    flag: [
      { x: 307, y: 262, scale: 0.35 },
      { x: 378, y: 316, scale: 0.35 },
    ],
    tireSwing: [
      { x: 520, y: 330, scale: 0.6 },
      { x: 446, y: 300, scale: 0.5 },
    ],
    cone: [
      { x: 420, y: 364, scale: 0.4 },
      { x: 440, y: 366, scale: 0.4 },
    ],
    lantern: [
      { x: 470, y: 356, scale: 0.45 },
      { x: 500, y: 362, scale: 0.45 },
      { x: 545, y: 352, scale: 0.45 },
    ],
  },
  arrival: {
    flowerBox: [
      { x: 315, y: 200, scale: 0.8 },
      { x: 365, y: 200, scale: 0.8 },
      { x: 203, y: 126, scale: 0.7 },
    ],
    flag: [
      { x: 205, y: 24, scale: 0.8 },
      { x: 479, y: 118, scale: 0.8 },
    ],
    tireSwing: [
      { x: 620, y: 248, scale: 1.2 },
      { x: 100, y: 248, scale: 1.2 },
    ],
    cone: [
      { x: 575, y: 262, scale: 0.8 },
      { x: 392, y: 262, scale: 0.8 },
    ],
    lantern: [
      { x: 300, y: 290, scale: 0.9 },
      { x: 394, y: 296, scale: 0.9 },
      { x: 347, y: 268, scale: 0.9 },
    ],
  },
};


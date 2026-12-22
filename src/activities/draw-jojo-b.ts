/**
 * The tipping part of Dump it: how far each tap tips the bed, how the heap
 * grows and the load empties, where the dirt leaves the bed, and the clumps.
 * Pure functions and numbers, no DOM, so the unit tests can import this file.
 */
import { palette } from '../art';

const n = (v: number): string => String(+v.toFixed(2));

const svg = (viewBox: string, body: string, extra = ''): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" aria-hidden="true" focusable="false"${extra}>${body}</svg>`;

/* ---------- Dump it ---------- */

/** Each tap tips the bed this far (degrees; negative lifts the front). Four gentle taps. */
export const TIPS: readonly number[] = [-12, -23, -34, -44];
/** How big the hill has grown after each tip. */
export const HILL_GROWTH: readonly number[] = [0.34, 0.6, 0.82, 1];
/** How much dirt is still in the bed after each tip: the heap shrinks towards the open back. */
export const LOAD_LEFT: readonly number[] = [0.8, 0.58, 0.34, 0];

/** The dump bed's hinge and its rear top corner, in character units (the dump truck in src/art/characters.ts). */
export const DUMP_HINGE = { x: 15, y: 64 } as const;
export const DUMP_REAR = { x: 5, y: 27 } as const;

/** How far along the bed's open back (hinge to rear top corner) the dirt leaves it, and how far out from it, in character units. */
export const DUMP_LIP = { along: 1.06, out: 3 } as const;

/**
 * Where the dirt leaves the bed at a tip angle: just past the rear top corner
 * and a little outside the back, so a clump never draws over the bed's side.
 * In character units.
 */
export function dumpLip(deg: number): { x: number; y: number } {
  const a = (deg * Math.PI) / 180;
  const dx = DUMP_REAR.x - DUMP_HINGE.x;
  const dy = DUMP_REAR.y - DUMP_HINGE.y;
  const len = Math.hypot(dx, dy);
  // Outward from the back: away from the bed, which lies towards +x.
  const ox = dy / len;
  const oy = -dx / len;
  const rx = dx * DUMP_LIP.along + ox * DUMP_LIP.out;
  const ry = dy * DUMP_LIP.along + oy * DUMP_LIP.out;
  return {
    x: DUMP_HINGE.x + rx * Math.cos(a) - ry * Math.sin(a),
    y: DUMP_HINGE.y + rx * Math.sin(a) + ry * Math.cos(a),
  };
}

/**
 * What Dump it hands back: a hill was made. Where it stands is the director's
 * call (placeDecor in src/game/star.ts puts it at the convoy's space); any
 * number here only says "there is one".
 */
export const dumpOutcome = (): { decor: { flagHillAt: number } } => ({ decor: { flagHillAt: 0 } });

/** One clump of dirt tumbling out of the bed, viewBox 0 0 24 20. */
export function dirtClumpSvg(variant: number): string {
  const rot = [0, 40, 110, 200][variant % 4];
  return svg(
    '0 0 24 20',
    `<g transform="rotate(${rot} 12 10)">` +
      `<path d="M4 13Q3 6 9 5Q13 1 17.5 4.5Q22 6 20.5 11.5Q20 17 13 16.5Q6 18 4 13Z" fill="${palette.dirt}"/>` +
      `<path d="M8 7Q12 3.5 16.5 6Q12 5.5 8 7Z" fill="${palette.dirtLight}"/></g>`,
  );
}

/**
 * The room in which the two halves of a game done together are made: a floor
 * and a wall, one end in each child's colour, with a rug to stand on and a few
 * things high up on the wall that say what is made here. Pure markup.
 */
import { at, circle, ellipse, mix, path, rect, stroke, svg } from '../art/toy';
import { palette } from '../art';

/** The viewBox of a scene that covers the backdrop, bleed included (as in machines.ts). */
const BOX = '-90 0 874 400';

export type Room = 'kitchen' | 'theatre' | 'garage';
const X0 = -90;
const X1 = 784;
const MID = 347;
/** Where the wall ends and the floor begins. */
const FLOOR = 306;

const WALL = { p1: '#f3e4f8', p2: '#dcecfa' } as const;
const SHELF = 46;

/** Things on the high shelf, each standing on y = 0. */
const jar = (c: string): string => rect(-11, -30, 22, 30, 6, c) + rect(-11, -30, 8, 28, 4, mix(c, '#ffffff', 0.4)) + rect(-12, -36, 24, 8, 4, palette.wood);
const pan = (c: string): string => rect(-17, -20, 34, 20, 7, c) + rect(-20, -23, 40, 7, 3.5, mix(c, '#ffffff', 0.35)) + circle(0, -26, 4, palette.woodShade);
const roll = (c: string): string => rect(-6, -36, 12, 36, 6, c) + rect(-6, -36, 5, 34, 2.5, mix(c, '#ffffff', 0.4));
const tin = (c: string): string => rect(-14, -24, 28, 24, 5, '#d8d3ee') + rect(-14, -16, 28, 10, 0, c) + ellipse(0, -24, 14, 4, c);
const tyre = (c: string): string => circle(0, -18, 18, '#6b658c') + circle(0, -18, 9, c) + circle(0, -18, 3.5, '#ffffff', { opacity: 0.8 });
const box_ = (c: string): string => rect(-16, -24, 32, 24, 5, c) + rect(-16, -24, 32, 8, 4, mix(c, '#ffffff', 0.35)) + rect(-5, -15, 10, 5, 2.5, '#ffffff', { opacity: 0.7 });

const ON_SHELF: Record<Room, readonly string[]> = {
  kitchen: [jar('#ffc6a3'), pan('#8cc7ea'), jar('#c9e2a8'), jar('#f7bcd2'), pan('#f2b46c')],
  theatre: [roll('#f3a6c4'), roll('#b9a2ea'), tin('#ffd166'), roll('#8fd6c6'), tin('#f3a08d')],
  garage: [tyre('#ffd166'), box_('#8cc7ea'), tin('#f3a08d'), box_('#b9a2ea'), tin('#8fd6c6')],
};
const shelf = (x: number, w: number, things: readonly string[]): string =>
  rect(x + 14, SHELF + 6, 7, 15, 3, palette.woodShade) + rect(x + w - 21, SHELF + 6, 7, 15, 3, palette.woodShade) + things.map((t, i) => at(x + (w * (i + 0.5)) / things.length, SHELF + 1, t)).join('') + rect(x, SHELF, w, 9, 4.5, palette.wood) + rect(x, SHELF, w, 3.4, 1.7, '#ffffff', { opacity: 0.4 });

/** The wall's own pattern, very quiet: tiles, stripes of panelling, boards. */
function pattern(room: Room): string {
  const line = { opacity: 0.4 };
  if (room === 'kitchen') return [126, 170, 214, 258].map((y) => rect(X0, y, X1 - X0, 2.4, 1, '#ffffff', line)).join('') + Array.from({ length: 20 }, (_, i) => rect(X0 + 22 + i * 44, 126, 2.4, 176, 1, '#ffffff', line)).join('');
  if (room === 'theatre') return Array.from({ length: 15 }, (_, i) => rect(X0 + i * 60, 0, 26, FLOOR, 0, '#ffffff', { opacity: 0.26 })).join('');
  return [96, 148, 200, 252].map((y) => rect(X0, y, X1 - X0, 3, 1.5, '#ffffff', line)).join('');
}

/** `p1Left`: player one sits at the left end, as usual. */
export function roomSvg(room: Room, p1Left: boolean): string {
  const [left, right] = p1Left ? (['p1', 'p2'] as const) : (['p2', 'p1'] as const);
  const soft = { p1: palette.p1Soft, p2: palette.p2Soft };
  const main = { p1: palette.p1, p2: palette.p2 };
  const rug = (x: number, p: 'p1' | 'p2'): string => {
    const edge = mix(main[p], '#ffffff', 0.35);
    return path(`M${x + 16} 322H${x + 312}Q${x + 330} 350 ${x + 336} 380H${x - 8}Q${x - 2} 350 ${x + 16} 322Z`, edge) + path(`M${x + 26} 328H${x + 302}Q${x + 316} 350 ${x + 322} 373H${x + 6}Q${x + 12} 350 ${x + 26} 328Z`, soft[p]) + stroke(`M${x + 34} 334H${x + 294}`, '#ffffff', 3, { opacity: 0.6 });
  };
  const things = ON_SHELF[room];
  const lamp = stroke(`M${MID} 0V18`, palette.woodShade, 3) + path(`M${MID - 20} 34Q${MID - 18} 14 ${MID} 14T${MID + 20} 34Z`, '#ffb070') + ellipse(MID, 34, 20, 4, '#fff1c9');
  return svg(
    BOX,
    rect(X0, 0, MID - X0, FLOOR, 0, WALL[left]) + rect(MID, 0, X1 - MID, FLOOR, 0, WALL[right]) + pattern(room) +
      rect(X0, FLOOR - 9, X1 - X0, 9, 0, '#ffffff', { opacity: 0.8 }) + rect(X0, FLOOR, X1 - X0, 94, 0, '#efd2ad') +
      [330, 358, 384].map((y) => rect(X0, y, X1 - X0, 2, 1, '#dfb98c', { opacity: 0.6 })).join('') +
      // A soft post between the two ends: this side is yours, that one is yours.
      rect(MID - 5, 112, 10, FLOOR - 112, 5, '#ffffff', { opacity: 0.75 }) +
      shelf(-72, 236, things) + shelf(530, 236, [...things].reverse()) + lamp + rug(10, left) + rug(356, right),
  );
}

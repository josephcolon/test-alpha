/**
 * How a place is drawn. CONTRACT: one file per place, `<id>.ts`, exporting
 * `art: PlaceArt`. The geometry it follows (the road, the water, the room for
 * the landmark) is in src/world/places.ts; board.ts draws the road itself, the
 * yard, the house and the evening light, the same in every place.
 *
 * Coordinates are field units (694 x 390, 75.5 more on either side). Keep out
 * of the boxes in ZONES (src/world/layout.ts); tests/unit/place-art.test.ts
 * holds every prop to that and to the road.
 */
export interface Box {
  l: number;
  r: number;
  t: number;
  b: number;
}
/** Something standing on the ground. Props are drawn over the road, far to near by `y`; make them with `prop`, `tree` and `shrub` from ./kit. */
export interface Prop {
  /** The line it stands on. */
  y: number;
  /** All the room it takes. */
  box: Box;
  svg: string;
  /** What of it shines at dusk, drawn in the same spot: lit windows, a lamp. */
  lights?: string;
}
/**
 * One small thing that is always gently moving: a sail turning, a boat riding
 * the waves. It is a sprite of its own over the static board (the evening
 * washes lie over it), so keep the way it travels clear of props and road. It
 * slows down as the evening comes and stands still when motion is reduced.
 */
export interface Life {
  /** Its pivot at rest. */
  x: number;
  y: number;
  /** Drawn around (0, 0) = the pivot, inside `box`. */
  svg: string;
  box: Box;
  /** Turn round and round, rock to and fro by `deg`, or glide `dx`, `dy` away and back. */
  move: { kind: 'turn' } | { kind: 'rock'; deg: number } | { kind: 'glide'; dx: number; dy: number };
  /** One turn, or one way of the rocking or gliding. Slow: 3 at the very least. */
  seconds: number;
}
export interface RoadTones {
  lip: string;
  kerb: string;
  light: string;
  top: string;
}
/** One step of an evening wash: offset 0..1 down the stage, colour, opacity. */
export type WashStop = readonly [offset: number, colour: string, opacity: number];

/**
 * Home, at the end of a trip to this place: what lies around the house of the
 * arrival scene. Field units of that scene, unmirrored: the ground line is
 * y = 248, the house stands from x = 145 to 583, the treehouse at x = 71.
 */
export interface HomeArt {
  /** Behind everything, on y = 248: hills, water, roofs. Clear of the moon at (628, 84). */
  far(): string;
  /** What shines out there in the evening. */
  farLights?(): string;
  /** Behind the lawn: the fence and a tree. */
  near(): string;
  lawn: { base: string; light: string; deep: string };
  /** Snow and the like, over the roofs. */
  onRoofs?(): string;
  /** At the very front and the edges, over the lawn: x under 0 or over 694, or y over 380. */
  front(): string;
}

export interface PlaceArt {
  /** The sky band and whatever lies far away: y 0 to about 84. The HUD stands on it, so keep it quiet. */
  sky(): string;
  /** The land from y 70 down over the whole stage, with everything flat on it (flowers, furrows, footprints): it lies under the road. */
  ground(): string;
  /** The water, drawn around (0, 0): an oval of at least 100 x 40, so the bridge made at a stop can stand over it. */
  water(): string;
  road: RoadTones;
  /** Trees and the like, clear of the road and the zones. */
  props: readonly Prop[];
  /**
   * The building the trip starts from, in ZONES.start, standing on y = 98 or
   * so. 'full' draws it unlit; 'lights' draws only what shines at dusk. Only
   * the valley looks at `start`.
   */
  start(mode: 'full' | 'lights', start: 'school' | 'park'): string;
  /** The landmark, drawn in a box of the size of `landmark` in src/world/places.ts, from (0, 0), standing on its bottom edge. */
  landmark(mode: 'full' | 'lights'): string;
  /**
   * The picture on the map: 180 x 120 units, filled to the edges (its frame
   * rounds the corners). It says what the place is without a word: one or two
   * big things, no lettering.
   */
  picture(): string;
  /** One or two things that move. */
  life?: readonly Life[];
  /** The lawn beside the house, where it is not a green one. */
  lawn?: { top: string; lip: string; light: string };
  /** Something on the little house, drawn over it in its own 122 x 110 box (snow on the roofs). */
  onHouse?(): string;
  /** The land around the house in the arrival scene; without one it is the valley's. */
  home: HomeArt;
  /** Another golden or dusk wash than the usual one. */
  wash?: { golden?: readonly WashStop[]; dusk?: readonly WashStop[] };
}

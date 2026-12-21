/**
 * The board: one static hillside (far away at the top, close at the bottom),
 * its light and time-of-day layers, and the small sprites that live on it.
 * See index.ts for the conventions and toy.ts for the look.
 *
 * Layer order used by the board view, bottom to top:
 *   boardSvg, pads and star stops, todLayerSvg('golden'), todLayerSvg('dusk'),
 *   boardLightsSvg, then the characters and anything that should stay lively
 *   at dusk (lit pads glow through the washes on their own).
 */
import { esc, uid } from '../core/dom';
import type { Who } from '../core/types';
import { BLEED, FIELD, ROAD_PATH_D, STAGE_VIEWBOX, ZONES } from '../world/layout';
import { ownerTones, palette } from './palette';
import {
  at,
  bush,
  chunkyStar,
  circle,
  cloud,
  ellipse,
  fence,
  flipAbout,
  flowers,
  halo,
  lampPost,
  n,
  path,
  rect,
  roundWindow,
  shadow,
  soft,
  starHalfPath,
  starPath,
  stroke,
  svg,
  TREES,
  windowPane,
  type TreeKind,
  type TreeTint,
} from './toy';

export interface BoardOpts {
  start: 'school' | 'park';
  /** True when player one sits on the right: the little house is drawn mirrored. */
  mirrored: boolean;
}

const L = -BLEED;
const R = FIELD.w + BLEED;
const ROAD_WIDTH = 34;
/** The drawn ribbon starts behind the first space, so the waiting follower stands on the road too. */
const ROAD_RIBBON_D = ROAD_PATH_D.replace('M128 120', 'M32 120');

/* ------------------------------------------------------------------ */
/* The little house                                                    */
/* ------------------------------------------------------------------ */

/** The house is drawn in a 122 x 110 box with the ground line at y = 104; this places it on ZONES.house. */
const HOUSE_S = 0.92;
/** Right-aligned in its zone, which leaves the arriving convoy a clear forecourt on the left. */
const HOUSE_X = ZONES.house.x + ZONES.house.w - 121.5 * HOUSE_S;
export const BOARD_HOUSE = {
  s: HOUSE_S,
  x: HOUSE_X,
  y: ZONES.house.y + ZONES.house.h - 8 - 104 * HOUSE_S,
  /** The vertical line the house flips about when mirrored (field units). */
  cx: HOUSE_X + 61 * HOUSE_S,
  groundY: ZONES.house.y + ZONES.house.h - 8,
} as const;

/**
 * The house: a lilac-roofed tower on the left, the main block with its coral
 * gable in the middle and the garage on the right.
 * mode 'full' draws everything unlit; 'lights' draws only the glowing windows.
 */
function house(mode: 'full' | 'lights'): string {
  const lit = mode === 'lights';
  const wins =
    windowPane(13.5, 48, 15, 20, 7.5, lit) + // tower, arched
    windowPane(63.5, 68, 15, 15, 3.5, lit) + // living room
    roundWindow(61, 41, 5.2, lit) + // attic
    rect(88.5, 76.5, 17, 5, 2.5, lit ? palette.windowLit : palette.garageDoorLight); // garage door light strip
  if (lit) {
    return halo(21, 58, 12) + halo(71, 75.5, 11) + halo(61, 41, 7) + halo(97, 79, 7, 0.8) + wins;
  }
  return (
    shadow(61, 104.6, 64, 5.4, 0.16) +
    // garage
    rect(78, 60, 40, 44, 5, palette.wall) +
    rect(78, 97, 40, 7, 0, palette.wallShade) +
    rect(84.5, 71, 25, 33, 5, palette.garageDoorShade) +
    path('M84.5 104V76Q84.5 71 89.5 71H104.5Q109.5 71 109.5 76V104Z', palette.garageDoor) +
    rect(87.5, 86.5, 19, 2.4, 1.2, palette.garageDoorLight) +
    rect(87.5, 92.5, 19, 2.4, 1.2, palette.garageDoorLight) +
    rect(87.5, 98.5, 19, 2.4, 1.2, palette.garageDoorLight) +
    rect(74, 52, 47.5, 12.5, 6.2, palette.roofTealShade) +
    rect(74, 52, 47.5, 9.4, 4.7, palette.roofTeal) +
    rect(79, 53.6, 24, 3.2, 1.6, palette.roofTealLight) +
    // main block
    rect(35, 44, 52, 60, 4, palette.wall) +
    rect(35, 97, 52, 7, 0, palette.wallShade) +
    path('M74 44H87V104H80Q80 60 74 44Z', palette.wallShade, { opacity: 0.55 }) +
    // chimney
    rect(73, 17, 10.5, 22, 3, palette.brick) +
    rect(71.4, 14.4, 13.7, 5.6, 2.8, palette.brickLight) +
    // gable roof
    soft('M61 16L94 46H28Z', palette.roofCoralShade, 9) +
    soft('M61 14.6L93 43.4H29Z', palette.roofCoral, 9) +
    soft('M58 18L35 39.4H44Z', palette.roofCoralLight, 4) +
    // front door and step
    rect(41.4, 71.4, 17.2, 32.6, 8.6, palette.wallLight) +
    path('M43.6 104V81.4A6.4 6.4 0 0 1 56.4 81.4V104Z', palette.door) +
    path('M50.4 75.2A6.4 6.4 0 0 1 56.4 81.4V104H50.4Z', palette.doorShade, { opacity: 0.55 }) +
    circle(53.6, 91, 1.5, palette.wallLight) +
    rect(38.5, 102, 23, 4.6, 2.3, palette.brickLight) +
    // tower
    rect(4, 34, 34, 70, 5, palette.wall) +
    path('M27 34H33Q38 34 38 39V104H31Q33 70 27 34Z', palette.wallShade) +
    rect(4, 97, 34, 7, 0, palette.wallShade) +
    rect(7.4, 40, 4.2, 50, 2.1, palette.wallLight) +
    soft('M21 4L41.5 36H0.5Z', palette.roofOrchidShade, 7) +
    soft('M21 3L40.5 33.4H1.5Z', palette.roofOrchid, 7) +
    soft('M19.6 7L6.5 29.6H13Z', palette.roofOrchidLight, 3.4) +
    circle(21, -1.6, 3.6, palette.gold) +
    circle(19.9, -2.8, 1.3, palette.goldSoft) +
    wins +
    // a bush at the tower's corner
    at(33, 104.5, bush('leaf', 7))
  );
}

const placeHouse = (mode: 'full' | 'lights', mirrored: boolean): string =>
  flipAbout(BOARD_HOUSE.cx, at(BOARD_HOUSE.x, BOARD_HOUSE.y, house(mode), BOARD_HOUSE.s), mirrored);

/* ------------------------------------------------------------------ */
/* The two starts                                                      */
/* ------------------------------------------------------------------ */

const START = { x: ZONES.start.x, y: ZONES.start.y } as const;
const SCHOOL_WINDOWS: Array<[number, number]> = [
  [45, 27.5],
  [62, 27.5],
  [79, 27.5],
];

/**
 * A small school (no sign, no lettering). The doorway block is at the far
 * left and the bus is parked left of the waiting spot, so neither sits under
 * the follower; the plain wing runs on behind it.
 */
function school(mode: 'full' | 'lights'): string {
  if (mode === 'lights') {
    return SCHOOL_WINDOWS.map(([x, y]) => halo(x + 4.5, y + 5, 5.5, 0.7) + windowPane(x, y, 9, 10.5, 2.6, true)).join('') + roundWindow(21, 24, 3.8, true);
  }
  return (
    shadow(52, 47.6, 52, 3.8, 0.14) +
    // the long wing
    rect(34, 20, 65, 27, 4, palette.brick) +
    rect(34, 42, 65, 5, 0, palette.brickShade) +
    rect(31, 13.6, 71, 10.4, 5.2, palette.roofTealShade) +
    rect(31, 13.6, 71, 7.6, 3.8, palette.roofTeal) +
    rect(46, 15, 26, 2.6, 1.3, palette.roofTealLight) +
    SCHOOL_WINDOWS.map(([x, y]) => windowPane(x, y, 9, 10.5, 2.6, false)).join('') +
    // the doorway block with a gable
    rect(2, 16, 38, 31, 4, palette.brickLight) +
    rect(2, 42, 38, 5, 0, palette.brick) +
    soft('M21 6.6L41.5 22.6H0.5Z', palette.roofTealShade, 7) +
    soft('M21 5.6L40.5 21H1.5Z', palette.roofTeal, 7) +
    soft('M19 8.6L7 18.6H12.5Z', palette.roofTealLight, 3) +
    roundWindow(21, 24, 3.8, false) +
    rect(12.4, 31.6, 17.2, 15.4, 5, palette.wallLight) +
    path('M14.4 47V36.6A3.8 3.8 0 0 1 18.2 32.8H23.8A3.8 3.8 0 0 1 27.6 36.6V47Z', palette.door) +
    rect(20.4, 32.8, 1.2, 14.2, 0, palette.doorShade, { opacity: 0.7 }) +
    rect(9, 45.6, 24, 3.4, 1.7, palette.wallLight)
  );
}

/** The little yellow bus, about 43 x 27, wheels on y = 27. */
function bus(): string {
  return (
    shadow(21, 27.2, 22, 2.6, 0.16) +
    rect(0, 3, 42, 19.5, 6, '#ffc35a') +
    path('M0 15H42V16.5Q42 22.5 36 22.5H6Q0 22.5 0 16.5Z', '#f3a23d') +
    rect(1.5, 0.6, 37, 7.6, 3.8, palette.wallLight) +
    rect(4.6, 6, 6.4, 6.6, 2, palette.glass) +
    rect(13.4, 6, 6.4, 6.6, 2, palette.glass) +
    rect(22.2, 6, 6.4, 6.6, 2, palette.glass) +
    path('M31 6H35.5Q39.6 6 39.6 10.2V12.6H31Z', palette.glassLight) +
    rect(39.6, 14, 3.4, 4, 1.6, palette.lamp) +
    circle(10.5, 22.4, 4.6, palette.tyre) +
    circle(10.5, 22.4, 2, palette.rim) +
    circle(31.5, 22.4, 4.6, palette.tyre) +
    circle(31.5, 22.4, 2, palette.rim)
  );
}

/** A toy slide: ladder, little deck and a coral chute. Stands on y = 0, about 40 wide. */
function slide(): string {
  return (
    shadow(18, 0.4, 22, 3, 0.13) +
    // far post and deck
    rect(13.4, -27, 3.4, 27, 1.7, palette.slate) +
    // chute
    stroke('M14 -24.5C24 -24 26 -4.5 38 -3.2', '#e58474', 8.6, { transform: 'translate(0 1.8)' }) +
    stroke('M14 -24.5C24 -24 26 -4.5 38 -3.2', '#f4a391', 8.6) +
    stroke('M14.5 -26.6C22 -26 25 -12 30 -8', '#f9c0b1', 2.2) +
    // ladder
    rect(-0.6, -27, 3.4, 27.4, 1.7, palette.gold) +
    rect(6.6, -27, 3.4, 27.4, 1.7, palette.goldDeep) +
    rect(0.6, -8, 8, 2.4, 1.2, palette.gold) +
    rect(0.6, -14.4, 8, 2.4, 1.2, palette.gold) +
    rect(0.6, -20.8, 8, 2.4, 1.2, palette.gold) +
    // deck and its little roof
    rect(-2, -28.4, 19.5, 4.4, 2.2, palette.roofTeal) +
    rect(-1, -27.6, 9, 1.6, 0.8, palette.roofTealLight)
  );
}

/** A park bench seen from the front, standing on y = 0, 30 wide. */
function bench(): string {
  return (
    shadow(0, 0.3, 17, 2.4, 0.13) +
    rect(-11.6, -8, 3.4, 8.4, 1.7, palette.slate) +
    rect(8.2, -8, 3.4, 8.4, 1.7, palette.slate) +
    rect(-15, -17.4, 30, 5, 2.5, palette.wood) +
    rect(-15, -10.6, 30, 5.2, 2.6, palette.woodShade) +
    rect(-15, -11.6, 30, 4.6, 2.3, palette.wood) +
    rect(-12, -16.6, 12, 1.5, 0.75, '#f0d2b4')
  );
}

function startPlace(start: 'school' | 'park'): string {
  if (start === 'school') {
    return at(START.x, START.y, school('full')) + at(9, 96.6, bus(), 0.9);
  }
  return (
    at(30, 98, TREES.round('leaf'), 0.62) +
    at(72, 93, TREES.cloud('blossom'), 0.6) +
    at(104, 98, TREES.round('leaf'), 0.6) +
    at(18, 101, slide(), 0.98) +
    at(58, 158, bench(), 0.95) +
    flowers(92, 152, 4, 9)
  );
}

/* ------------------------------------------------------------------ */
/* Sky, meadow, road, yard                                             */
/* ------------------------------------------------------------------ */

function sky(id: string): string {
  return (
    `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${palette.skyTop}"/><stop offset="1" stop-color="${palette.skyLow}"/></linearGradient></defs>` +
    rect(L, 0, R - L, 84, 0, `url(#${id})`) +
    cloud(222, 30, 0.62, 0.9) +
    cloud(470, 22, 0.5, 0.85) +
    cloud(728, 34, 0.9, 0.95) +
    cloud(-36, 26, 0.7, 0.9) +
    // far mountains: soft humps with a light side and pale caps
    path('M-76 70Q-30 28 20 58Q50 30 96 62L120 70Z', palette.mountain) +
    path('M-48 50Q-30 34 -8 46Q-22 46 -30 56Q-40 50 -48 50Z', palette.mountainCap) +
    path('M300 70Q350 34 396 58Q440 36 500 60Q540 44 590 70Z', palette.mountain) +
    path('M300 70Q350 34 396 58Q372 52 344 70Z', palette.mountainLight) +
    path('M640 70Q700 30 770 66V70Z', palette.mountain) +
    path('M640 70Q700 30 740 50Q704 48 680 70Z', palette.mountainLight) +
    // nearer rolling hills
    path('M-76 74Q10 40 130 66Q230 46 330 68Q470 44 560 66Q660 46 770 62V80H-76Z', palette.hillFar) +
    path('M130 66Q230 46 330 68Q250 56 190 68Z', palette.hillFarLight)
  );
}

function meadow(): string {
  return (
    path(`M${L} 70Q347 54 ${R} 70V390H${L}Z`, palette.meadowB) +
    // far terrace: paler
    path(`M${L} 70Q347 54 ${R} 70V160Q640 176 520 164Q380 150 250 166Q120 180 ${L} 160Z`, palette.meadowA) +
    // near terrace: a touch richer
    path(`M${L} 286Q30 268 150 280Q250 292 347 276Q470 258 600 276Q700 288 ${R} 272V390H${L}Z`, palette.meadowC) +
    // soft light patches (the felt catches the light)
    ellipse(250, 86, 120, 11, palette.meadowALight) +
    ellipse(610, 92, 90, 9, palette.meadowALight) +
    ellipse(-10, 150, 60, 10, palette.meadowALight) +
    ellipse(430, 196, 130, 12, palette.meadowBLight) +
    ellipse(60, 232, 80, 13, palette.meadowBLight) +
    ellipse(716, 250, 60, 12, palette.meadowBLight) +
    ellipse(200, 374, 96, 10, palette.meadowCLight) +
    ellipse(690, 380, 90, 9, palette.meadowCLight)
  );
}

/** The road ribbon: soft shadow, darker lip, pale kerb, then the lilac top face with a lighter upper rim. */
function road(): string {
  const ribbon = (colour: string, width: number, dy = 0, opacity: number | null = null): string =>
    stroke(ROAD_RIBBON_D, colour, width, { transform: dy ? `translate(0 ${n(dy)})` : null, opacity });
  return (
    ribbon(palette.shadow, ROAD_WIDTH + 8, 7.5, 0.1) +
    ribbon(palette.roadLip, ROAD_WIDTH + 5, 4.4) +
    ribbon(palette.kerb, ROAD_WIDTH + 5) +
    ribbon(palette.roadLight, ROAD_WIDTH) +
    ribbon(palette.road, ROAD_WIDTH - 2.6, 1.3)
  );
}

const YARD = ZONES.yard;
/** The lamp post between the house and the yard. */
export const YARD_LAMP = { x: YARD.x - 2, y: YARD.y + 124, s: 0.82 } as const;

function yard(): string {
  const x = YARD.x + 2;
  const w = YARD.w - 4;
  return (
    rect(x, YARD.y + 13, w, 104, 28, palette.lawnShade) +
    rect(x, YARD.y + 10, w, 104, 28, palette.lawn) +
    ellipse(x + 44, YARD.y + 42, 34, 8, palette.meadowALight, { opacity: 0.8 }) +
    fence(x + 12, x + w - 12, YARD.y + 18, (w - 24) / 8) +
    // stepping stones from the house into the yard
    ellipse(x - 5, YARD.y + 104, 6, 3, palette.fence) +
    ellipse(x + 10, YARD.y + 98, 5.4, 2.7, palette.fence) +
    ellipse(x + 26, YARD.y + 90, 5, 2.5, palette.fence) +
    flowers(x + 92, YARD.y + 104, 5, 10) +
    flowers(x + 18, YARD.y + 40, 3, 7) +
    at(x + w - 13, YARD.y + 40, bush('leaf', 9))
  );
}

function pond(): string {
  return (
    ellipse(0, 1.5, 50, 20.5, palette.lawnShade, { opacity: 0.55 }) +
    ellipse(0, 0, 50, 20, palette.shore) +
    ellipse(0, 1.2, 43, 15.4, palette.waterShade) +
    ellipse(0, 2.6, 43, 14, palette.water) +
    path('M-33 -1.4Q-20 -8 -4 -8.4Q-18 -5 -27 1.4Q-31 2 -33 -1.4Z', palette.waterLight) +
    rect(8, 7.5, 16, 2.6, 1.3, palette.waterLight, { opacity: 0.8 }) +
    // lily pads
    ellipse(22, 0.5, 6.5, 3.4, palette.leaf) +
    ellipse(20.6, -0.2, 3, 1.4, palette.leafLight) +
    ellipse(29.5, 5.4, 4.4, 2.4, palette.leaf) +
    circle(23.4, -1.2, 1.7, palette.petalPink) +
    // a little toy duck
    at(
      -9,
      2.4,
      ellipse(0, 3.6, 8.4, 1.6, palette.waterShade, { opacity: 0.7 }) +
        path('M-8.6 -1.8Q-9.4 3.4 -2 3.6H2.6Q8 3.4 7.6 -1.6Q4 -3.4 1 -1.4Q-4 0.6 -8.6 -1.8Z', palette.petalWhite) +
        path('M-7.6 1.2Q-5.6 3.4 -2 3.6H2.6Q6.6 3.5 7.4 0.6Q3 2.6 -1.4 2.4Q-5 2.3 -7.6 1.2Z', palette.fenceShade) +
        circle(4.6, -4.6, 4.2, palette.petalWhite) +
        ellipse(9.6, -3.8, 2.6, 1.5, '#ffb35c') +
        circle(5.8, -5.4, 0.95, palette.eye),
    )
  );
}

/** Scenery: [piece, tint, x, y, scale]. Drawn far to near. Nothing stands in the GO zones or under the HUD. */
const SCENERY: Array<[TreeKind, TreeTint, number, number, number]> = [
  // behind the far row
  ['round', 'leaf', 178, 97, 0.62],
  ['cone', 'teal', 214, 95, 0.6],
  ['cloud', 'blossom', 286, 98, 0.6],
  ['cone', 'teal', 496, 95, 0.62],
  ['round', 'leaf', 528, 98, 0.6],
  ['cone', 'teal', 664, 98, 0.66],
  ['round', 'blossom', 700, 104, 0.74],
  ['cloud', 'leaf', 744, 126, 0.86],
  ['cone', 'teal', -34, 100, 0.64],
  // between the far and middle rows
  ['cloud', 'leaf', 176, 192, 0.86],
  ['cone', 'teal', 216, 186, 0.74],
  ['round', 'blossom', 478, 190, 0.84],
  ['cone', 'teal', 512, 196, 0.8],
  // left side
  ['round', 'leaf', 18, 190, 0.9],
  ['cloud', 'blossom', 84, 226, 1],
  ['cone', 'teal', -44, 176, 0.9],
  ['round', 'leaf', -34, 250, 1.1],
  ['cone', 'teal', -52, 330, 1.15],
  ['cloud', 'leaf', -40, 392, 1.2],
  // right side
  ['cone', 'teal', 722, 196, 0.96],
  ['round', 'leaf', 754, 240, 1.08],
  ['cloud', 'blossom', 740, 334, 1.2],
  ['cone', 'teal', 764, 392, 1.2],
];

const BUSHES: Array<[TreeTint, number, number, number]> = [
  ['leaf', 606, 180, 12],
  ['teal', 588, 186, 8],
  ['teal', 152, 378, 12],
  ['leaf', 556, 104, 7],
  ['leaf', 704, 300, 10],
];

/** Where the pond lies on the board. */
const POND = { x: 392, y: 172 } as const;

/** A tree's footprint around its base point, before scaling (see the trees in toy.ts). */
const TREE_FOOT: Record<TreeKind, { l: number; r: number; t: number; b: number }> = {
  round: { l: -19, r: 19, t: -50, b: 4 },
  cloud: { l: -24, r: 23, t: -53, b: 4 },
  cone: { l: -14, r: 14, t: -48, b: 4 },
};

/**
 * Where the board's own scenery stands (trees, bushes, the pond), in field
 * units, so things placed on the meadow during a trip (the flag hill) can keep
 * clear of it. Left, right, top and bottom edges.
 */
export const SCENERY_BOXES: ReadonlyArray<{ l: number; r: number; t: number; b: number }> = [
  ...SCENERY.map(([kind, , x, y, s]) => {
    const f = TREE_FOOT[kind];
    return { l: x + f.l * s, r: x + f.r * s, t: y + f.t * s, b: y + f.b * s };
  }),
  ...BUSHES.map(([, x, y, w]) => ({ l: x - w, r: x + w, t: y - w, b: y + 3 })),
  { l: POND.x - 50, r: POND.x + 50, t: POND.y - 20, b: POND.y + 21.5 },
];

/** The static board: sky band, hillside, scenery, road ribbon, start place and the unlit house. No pads, stars or characters. */
export function boardSvg(opts: BoardOpts): string {
  const scenery = [...SCENERY]
    .sort((a, b) => a[3] - b[3])
    .map(([kind, t, x, y, s]) => at(x, y, TREES[kind](t), s))
    .join('');
  const body =
    sky(uid('rhsky')) +
    meadow() +
    at(POND.x, POND.y, pond()) +
    flowers(300, 160, 5, 14) +
    flowers(560, 160, 4, 12) +
    flowers(634, 168, 4, 8) +
    flowers(150, 262, 4, 12) +
    flowers(238, 280, 4, 9) +
    flowers(240, 372, 5, 16) +
    flowers(700, 150, 4, 12) +
    flowers(-20, 296, 5, 16) +
    road() +
    yard() +
    BUSHES.map(([t, x, y, w]) => at(x, y, bush(t, w))).join('') +
    scenery +
    startPlace(opts.start) +
    placeHouse('full', opts.mirrored) +
    at(YARD_LAMP.x, YARD_LAMP.y, lampPost(false), YARD_LAMP.s);
  return svg(STAGE_VIEWBOX, body, { className: `rh-board rh-board-${opts.start}`, fit: 'slice' });
}

/** Overlay with only the warm lit windows and lamps of the board (shown near dusk). */
export function boardLightsSvg(opts: BoardOpts): string {
  const body =
    (opts.start === 'school' ? at(START.x, START.y, school('lights')) : '') +
    placeHouse('lights', opts.mirrored) +
    at(YARD_LAMP.x, YARD_LAMP.y, lampPost(true), YARD_LAMP.s);
  return svg(STAGE_VIEWBOX, body, { className: 'rh-board-lights', fit: 'slice' });
}

/* ------------------------------------------------------------------ */
/* Time of day                                                         */
/* ------------------------------------------------------------------ */

type Stop = [offset: number, colour: string, opacity: number];
/**
 * The washes are tuned so greens never turn olive: the warm colours stay in
 * the sky band and on the horizon, and the meadow below is veiled with lilac
 * and periwinkle, which turns it sage and teal instead.
 */
const WASH: Record<'golden' | 'dusk', Stop[]> = {
  golden: [
    [0, '#ffdfa6', 0.3],
    [0.16, '#ffc48c', 0.36],
    [0.28, '#ffd9a0', 0.16],
    [0.7, '#ffcf9c', 0.12],
    [1, '#f5b49a', 0.16],
  ],
  dusk: [
    [0, '#4f44ae', 0.66],
    [0.08, '#8d5fc0', 0.56],
    [0.155, '#f58f94', 0.56],
    [0.21, '#b97fd0', 0.36],
    [0.34, '#6f62c8', 0.26],
    [0.7, '#5d52b8', 0.28],
    [1, '#4c42a4', 0.36],
  ],
};

/** A translucent full-stage wash for time of day. Stack over the board and fade with opacity. */
export function todLayerSvg(which: 'golden' | 'dusk'): string {
  const id = uid('rhtod');
  const stops = WASH[which]
    .map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`)
    .join('');
  const night =
    which === 'dusk'
      ? // early stars and a pale moon, kept in the gaps between the HUD zones and in the bleed
        (
          [
            [-46, 22, 1.4],
            [-18, 44, 1],
            [206, 14, 1.2],
            [240, 46, 1],
            [452, 14, 1.2],
            [486, 44, 1],
            [716, 16, 1.4],
            [748, 44, 1.1],
          ] as Array<[number, number, number]>
        )
          .map(([x, y, r]) => circle(x, y, r, '#fff6d8', { opacity: 0.85 }))
          .join('') +
        // the moon rides high in the gap, above the star rail's row and larger than its stars
        circle(222, 15, 11.5, '#fff6d8', { opacity: 0.92 }) +
        circle(227, 12, 9.4, '#8a6cc0', { opacity: 0.5 })
      : '';
  const body =
    `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops}</linearGradient></defs>` +
    rect(L, 0, R - L, FIELD.h, 0, `url(#${id})`) +
    night;
  return svg(STAGE_VIEWBOX, body, { className: `rh-tod rh-tod-${which}`, fit: 'slice' });
}

/** Layer opacities for trip progress f (0 at the start, 1 at home). */
export function timeOfDay(f: number): { golden: number; dusk: number; lights: number } {
  const s = (a: number, b: number): number => {
    const t = Math.min(1, Math.max(0, (f - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  return { golden: s(0.25, 0.6) * (1 - 0.7 * s(0.7, 1)), dusk: s(0.62, 1), lights: s(0.7, 0.95) };
}

/* ------------------------------------------------------------------ */
/* Pads, stars, rainbow, flag hill                                     */
/* ------------------------------------------------------------------ */

export const PAD = { w: 40, h: 24 } as const;
/** A road space marker: a pale pill. `.rh-pad-lit` (the gold face and its glow) is invisible until an ancestor has `.is-lit`. */
export function padSvg(): string {
  const pill = (top: string, lip: string, light: string, lightOpacity: number): string =>
    rect(6, 6.8, 28, 15, 7.5, lip) + rect(6, 4.2, 28, 15, 7.5, top) + rect(11, 6.3, 12, 3.4, 1.7, light, { opacity: lightOpacity });
  return svg(
    '0 0 40 24',
    pill(palette.pad, palette.padLip, '#ffffff', 0.9) +
      `<g class="rh-pad-lit" opacity="0">${rect(1.5, 0.4, 37, 23.2, 11.6, palette.glow, { opacity: 0.5 })}${pill(palette.padLit, palette.padLitLip, palette.padLitLight, 0.9)}</g>`,
    { className: 'rh-pad' },
  );
}

export const STAR_STOP = { w: 44, h: 48 } as const;
/**
 * The star standing on a star stop: a round paper sign on a short peg, with a
 * star in its owner's colour (orchid, blue, or two-tone gold for both).
 * Anchor bottom-centre.
 */
export function starStopSvg(owner: Who): string {
  const [main, deep, light] = ownerTones(owner);
  const both = owner === 'both';
  return svg(
    '0 0 44 48',
    shadow(22.6, 45.4, 8, 2.4, 0.2) +
      rect(19.8, 27, 4.4, 18.6, 2.2, palette.wallLight) +
      rect(22.2, 27, 2, 18.6, 1, palette.fenceShade) +
      // the paper sign: owner-coloured back, paper face, a soft ring
      circle(22, 17.6, 15, deep) +
      circle(22, 16, 15, main) +
      circle(22, 16, 12.6, palette.paper) +
      path('M10.2 12.6A12.6 12.6 0 0 1 28 5Q16 6 10.2 12.6Z', '#ffffff', { opacity: 0.9 }) +
      chunkyStar(22, 16.2, 8.4, both ? palette.gold : main, both ? palette.goldDeep : deep, both ? palette.goldSoft : light, both),
    { className: `rh-star-stop rh-star-stop-${owner}` },
  );
}

/** A star for the rail and for flying. Empty slots are a pale star ringed in the owner's colour; a won star is gold. */
export function starSvg(owner: Who, filled: boolean): string {
  const [main, deep, light] = ownerTones(owner);
  const cx = 20;
  const body = filled
    ? chunkyStar(cx, 19.4, 14, palette.gold, palette.goldDeep, palette.goldSoft, false) + circle(cx + 5.4, 12.6, 1.2, '#ffffff', { opacity: 0.85 })
    : soft(starPath(cx, 20.4, 13.4), main, 6) +
      (owner === 'both' ? soft(starHalfPath(cx, 20.4, 13.4), deep, 6) : '') +
      soft(starPath(cx, 20.4, 12.4), light, 1.6) +
      (owner === 'both' ? '' : ellipse(cx - 3, 16.4, 3.2, 2, '#ffffff', { opacity: 0.7, transform: `rotate(-28 ${cx - 3} 16.4)` }));
  return svg('0 0 40 40', body, { className: `rh-star rh-star-${owner}${filled ? ' is-filled' : ''}` });
}

export const RAINBOW = { w: 120, h: 64 } as const;
/** A rainbow arch that stands across the road, its feet in two small clouds. Colours are outermost first. Anchor bottom-centre. */
export function rainbowSvg(colors: string[]): string {
  const list = colors.length ? colors : [palette.p1Soft];
  const outer = 54;
  const inner = 22;
  const band = (outer - inner) / list.length;
  const arcs = list
    .map((c, i) => {
      const r = outer - band * (i + 0.5);
      return `<path d="M${n(60 - r)} 60A${n(r)} ${n(r)} 0 0 1 ${n(60 + r)} 60" fill="none" stroke="${esc(c)}" stroke-width="${n(band + 0.6)}"/>`;
    })
    .join('');
  const puff = (x: number): string =>
    ellipse(x, 62, 21, 2.6, palette.shadow, { opacity: 0.1 }) +
    circle(x - 9, 56, 7, palette.cloud) +
    circle(x + 1, 52.4, 9, palette.cloud) +
    circle(x + 10.5, 56.6, 6.4, palette.cloud) +
    rect(x - 17, 53, 34, 9.6, 4.8, palette.cloud) +
    rect(x - 12, 59, 24, 3.4, 1.7, palette.cloudShade, { opacity: 0.8 });
  return svg(
    '0 0 120 64',
    arcs +
      // a soft light band along the top of the arch
      `<path d="M${n(60 - outer + 3)} 56A${n(outer - 3)} ${n(outer - 3)} 0 0 1 ${n(60 + (outer - 3) * 0.5)} ${n(60 - (outer - 3) * 0.866)}" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity="0.4"/>` +
      puff(22) +
      puff(98),
    { className: 'rh-rainbow' },
  );
}

export const FLAG_HILL = { w: 60, h: 48 } as const;
/** The little hill of dirt left beside the road, with a flag on top. Anchor bottom-centre. */
export function flagHillSvg(): string {
  return svg(
    '0 0 60 48',
    shadow(30.6, 45.6, 27, 2.6, 0.15) +
      path('M4 45.4Q5 31 17 29.4Q24 17 35 21.4Q47 21 50.6 32.6Q57.4 36 56 45.4Z', palette.dirt) +
      path('M19 30Q25 21 34 24.4Q25 24 19 30Z', palette.dirtLight) +
      path('M36 45.4Q46 44 49 33Q56.4 36.6 56 45.4Z', palette.dirtShade, { opacity: 0.5 }) +
      rect(29.6, 4, 2.8, 19, 1.4, palette.wallLight) +
      soft('M33 5.4L45.6 9.4L33 13.6Z', '#f1837e', 1.6) +
      path('M33 9.6L45.6 9.4L33 13.6Z', '#dc686b', { opacity: 0.5 }) +
      circle(31, 3.6, 2, palette.gold),
    { className: 'rh-flag-hill' },
  );
}

/** The green valley: the road of the first trips, from the school (or the park) past the pond. */
import { ZONES } from '../../world/layout';
import { PLACES } from '../../world/places';
import { palette } from '../palette';
import { at, bush, circle, cloud, ellipse, flowers, halo, path, rect, roundWindow, shadow, soft, stroke, TREES, windowPane, type TreeKind, type TreeTint } from '../toy';
import type { HomeArt, PlaceArt } from './contract';
import { homeFence, L, LILAC_ROAD, mapHill, mapRoad, mapSun, R, shrub, skyBand, terraces, tree } from './kit';

const START = { x: ZONES.start.x, y: ZONES.start.y } as const;
const POND = PLACES.valley.water;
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


function sky(): string {
  return (
    skyBand(palette.skyTop, palette.skyLow) +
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

/** A little toy duck; it paddles up and down the pond (see `life`). */
const duck = (): string =>
  ellipse(0, 3.6, 8.4, 1.6, palette.waterShade, { opacity: 0.7 }) +
  path('M-8.6 -1.8Q-9.4 3.4 -2 3.6H2.6Q8 3.4 7.6 -1.6Q4 -3.4 1 -1.4Q-4 0.6 -8.6 -1.8Z', palette.petalWhite) +
  path('M-7.6 1.2Q-5.6 3.4 -2 3.6H2.6Q6.6 3.5 7.4 0.6Q3 2.6 -1.4 2.4Q-5 2.3 -7.6 1.2Z', palette.fenceShade) +
  circle(4.6, -4.6, 4.2, palette.petalWhite) +
  ellipse(9.6, -3.8, 2.6, 1.5, '#ffb35c') +
  circle(5.8, -5.4, 0.95, palette.eye);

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
    circle(23.4, -1.2, 1.7, palette.petalPink)
  );
}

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
  ['cloud', 'leaf', 188, 192, 0.8],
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


/** A round picnic cloth under its own little tree, with a basket: somewhere the convoy might stop one day. */
function picnic(): string {
  return (
    shadow(33, 60, 28, 4, 0.12) +
    at(46, 58, TREES.round('blossom'), 0.98) +
    ellipse(25, 57, 22, 6.4, palette.petalPink) +
    ellipse(25, 56, 22, 6.4, palette.paper) +
    ellipse(25, 56, 15, 4.2, palette.petalPink, { opacity: 0.55 }) +
    ellipse(25, 56, 8, 2.2, palette.paper) +
    stroke('M18.6 47Q25 38 31.4 47', palette.woodShade, 2.4) +
    rect(16, 46, 18, 10.6, 4, palette.woodShade) +
    rect(16, 45.4, 18, 8.6, 4, palette.wood) +
    rect(14.6, 44.6, 20.8, 3.8, 1.9, '#f0d2b4')
  );
}

const HOME: HomeArt = {
  far: () =>
    path(`M${L} 232Q-10 196 90 214Q170 196 250 222Q420 190 540 216Q640 196 ${R} 220V250H${L}Z`, palette.hillFar) +
    path('M90 214Q170 196 250 222Q170 208 120 222Z', palette.hillFarLight) +
    at(120, 232, TREES.cone('teal'), 1.1) + at(604, 230, TREES.cone('teal'), 1.2) + at(-30, 236, TREES.round('leaf'), 1.2) + at(730, 236, TREES.cone('teal'), 1.3),
  near: () => homeFence() + at(662, 246, TREES.round('leaf'), 1.9),
  // picked by hand so the grass stays green under the pink sky
  lawn: { base: '#93c4ab', light: '#a5d1b8', deep: '#84b8a2' },
  front: () => flowers(-36, 320, 5, 14) + flowers(734, 330, 5, 14) + flowers(150, 378, 4, 12) + flowers(548, 376, 4, 12) + at(-46, 392, bush('teal', 16)) + at(742, 394, bush('leaf', 16)),
};

export const art: PlaceArt = {
  home: HOME,
  sky,
  ground: () =>
    terraces({ far: palette.meadowA, farLight: palette.meadowALight, middle: palette.meadowB, middleLight: palette.meadowBLight, near: palette.meadowC, nearLight: palette.meadowCLight }) +
    flowers(300, 160, 5, 14) +
    flowers(560, 160, 4, 12) +
    flowers(634, 168, 4, 8) +
    flowers(150, 262, 4, 12) +
    flowers(238, 280, 4, 9) +
    flowers(240, 372, 5, 16) +
    flowers(700, 150, 4, 12) +
    flowers(-20, 296, 5, 16),
  water: pond,
  road: LILAC_ROAD,
  props: [...SCENERY.map((s) => tree(...s)), ...BUSHES.map((b) => shrub(...b))],
  start: (mode, start) => (mode === 'full' ? startPlace(start) : start === 'school' ? at(START.x, START.y, school('lights')) : ''),
  landmark: (mode) => (mode === 'full' ? picnic() : ''),
  life: [{ x: POND.x - 24, y: POND.y + 1.6, svg: duck(), box: { l: -10, r: 13, t: -10, b: 6 }, move: { kind: 'glide', dx: 26, dy: 1.4 }, seconds: 10 }],
  picture: () =>
    rect(0, 0, 180, 120, 0, palette.skyTop) +
    mapSun(150, 24) +
    cloud(46, 26, 0.7, 0.95) +
    path('M0 74Q40 40 84 64Q124 38 180 68V80H0Z', palette.hillFar) +
    mapHill(palette.meadowB, palette.meadowBLight) +
    mapRoad(LILAC_ROAD) +
    at(44, 106, pond() + at(-9, 2.4, duck()), 0.7) +
    at(26, 88, TREES.round('leaf'), 1.05) +
    at(76, 84, TREES.cone('teal'), 0.8) +
    at(150, 92, TREES.cloud('blossom'), 1.05) +
    at(124, 114, bush('leaf', 11)),
};

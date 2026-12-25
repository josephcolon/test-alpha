/** The seaside: a road along one long bay, from the beach huts past the lighthouse, a pier out in the water. */
import { ZONES } from '../../world/layout';
import { palette } from '../palette';
import { at, chunkyStar, circle, cloud, ellipse, flowers, halo, path, rect, shadow, soft, stroke, windowPane } from '../toy';
import type { HomeArt, PlaceArt, RoadTones } from './contract';
import { DUSK_ON_SAND, L, mapSun, prop, R, shrub, skyBand } from './kit';

const START = ZONES.start;
const SAND_ROAD: RoadTones = { lip: '#a99bd0', kerb: '#fffaf0', light: '#d3c9ec', top: '#c4b8e4' };
const SEA = { far: '#7fc6e6', mid: '#9ad6f0', near: '#b6e6f6', light: '#d8f3fb' } as const;
const SAND = { far: '#fdeec9', light: '#fff7de', middle: '#f8e2b0', middleLight: '#fcecc4', wet: '#ecd3a0', near: '#d3e6a4', nearLight: '#e1efba' } as const;
const PLANK = { top: '#e9c9a6', side: '#cfa17c', post: '#b98a70' } as const;

/** Three beach huts in a row, each with its own colour. Stand on y = 47. */
function huts(mode: 'full' | 'lights'): string {
  const tones = [[palette.roofCoral, palette.roofCoralShade], [palette.gold, palette.goldDeep], [palette.roofTeal, palette.roofTealShade]] as const;
  return tones
    .map(([roof, deep], i) => {
      const x = 3 + i * 33;
      if (mode === 'lights') return halo(x + 14, 25, 6) + windowPane(x + 9.4, 20, 9.2, 9.6, 4.6, true);
      return (
        shadow(x + 14, 47.4, 16, 3, 0.14) +
        rect(x, 16, 28, 31, 3, palette.wallLight) +
        [3, 10, 17, 24].map((dx) => rect(x + dx, 18, 2, 29, 0, roof, { opacity: 0.45 })).join('') +
        soft(`M${x + 14} 4L${x + 30} 17H${x - 2}Z`, deep, 4) +
        soft(`M${x + 14} 3.4L${x + 28.6} 15.4H${x - 0.6}Z`, roof, 4) +
        windowPane(x + 9.4, 20, 9.2, 9.6, 4.6, false) +
        rect(x + 7, 33, 14, 14, 3, deep)
      );
    })
    .join('');
}

/** The lighthouse on its rock, in a 62 x 76 box. */
function lighthouse(mode: 'full' | 'lights'): string {
  if (mode === 'lights') {
    return halo(31, 13, 16) + halo(31, 13, 9) + rect(24, 8, 14, 10, 3, palette.windowLit) + halo(31, 48, 5) + circle(31, 48, 3.4, palette.windowLit);
  }
  return (
    shadow(31, 73.6, 28, 4, 0.14) +
    path('M4 73Q2 64 12 64Q18 58 28 60Q42 56 48 63Q60 63 58 73Q31 78 4 73Z', '#b9b1d3') +
    path('M8 69Q8 65 14 66Q22 60 30 62Q42 59 46 65Q30 70 8 69Z', '#d9d3ea') +
    path('M22 22H40L46 66Q31 71 16 66Z', palette.wallLight) +
    path('M20.6 32H41.4L42.8 43H19.2Z', palette.roofCoral) +
    path('M17.7 54H44.3L46 66Q31 71 16 66Z', palette.roofCoral) +
    path('M35 22H40L46 66L38 68.6Q40 46 35 22Z', palette.shadow, { opacity: 0.08 }) +
    circle(31, 48, 3.4, palette.glass) +
    path('M26.6 69.4V62A4.4 4.4 0 0 1 35.4 62V69.4Z', palette.door) +
    rect(18, 18.6, 26, 5, 2.5, palette.roofCoralShade) +
    rect(24, 8, 14, 11, 3, palette.glassLight) +
    circle(31, 13.4, 3, palette.goldSoft) +
    path('M20.5 9.4Q22 1 31 0.6Q40 1 41.5 9.4Z', palette.roofCoral) +
    circle(31, 0.9, 1.9, palette.gold)
  );
}

/** A beach umbrella with a towel under it. */
const umbrella = (a: string, b: string): string =>
  shadow(2, 0.4, 19, 3, 0.13) + rect(2, -4, 21, 4.6, 2.3, b) + rect(7, -4, 4, 4.6, 0, palette.paper) + rect(15, -4, 4, 4.6, 0, palette.paper) +
  rect(-1.2, -34, 2.4, 34, 1.2, palette.woodShade) + path('M-21 -24Q-18 -40 0 -40Q18 -40 21 -24Q14 -28 10.5 -24Q5 -28.6 0 -24Q-5 -28.6 -10.5 -24Q-14 -28 -21 -24Z', a) +
  path('M-10.5 -24Q-9 -38 0 -40Q9 -38 10.5 -24Q5 -28.6 0 -24Q-5 -28.6 -10.5 -24Z', palette.paper) + circle(0, -40.6, 1.8, palette.gold);
const UMBRELLA = { l: -21, r: 24, t: -42, b: 3 } as const;

/** A palm: a leaning trunk and broad leaves. */
const palm = (): string =>
  shadow(0, 0.4, 13, 2.6, 0.13) + stroke('M0 -1Q1 -20 7 -36', palette.trunk, 5.4) + stroke('M-0.6 -4Q0.4 -20 5.6 -34', '#e0bba0', 1.6) +
  ['M7 -37Q-6 -47 -17 -32Q-5 -37 7 -33Z', 'M7 -37Q22 -48 32 -31Q19 -37 7 -33Z', 'M8 -37Q-4 -31 -10 -17Q3 -23 10 -34Z', 'M6 -37Q20 -31 24 -16Q12 -23 5 -34Z'].map((d) => path(d, palette.leafShade)).join('') +
  path('M6 -36Q-1 -48 3 -56Q13 -50 11 -36Z', palette.leaf) + path('M7 -37Q-6 -49 -17 -34Q-6 -42 6 -36Z', palette.leaf) + path('M7 -37Q22 -50 32 -33Q20 -43 8 -36Z', palette.leaf) +
  circle(4, -34, 2.4, palette.dirtShade) + circle(9.4, -33.6, 2.4, palette.dirtShade);
const PALM = { l: -20, r: 34, t: -57, b: 3 } as const;

/** A little sailing boat, the same from both ends. */
const boat = (sail: string): string =>
  ellipse(0, 4.4, 17, 2, SEA.light, { opacity: 0.9 }) + rect(-1, -24, 2, 24, 1, palette.woodShade) + path('M1.8 -23Q15 -14 15.4 -4H1.8Z', sail) + path('M-2 -19Q-11 -11 -12 -4H-2Z', palette.paper) +
  path('M-16 -2H16Q13 5 8 5H-8Q-13 5 -16 -2Z', palette.roofCoral) + rect(-15, -2.6, 30, 2.4, 1.2, palette.wallLight);
const BOAT = { l: -18, r: 18, t: -26, b: 8 } as const;

/** The pier: planks on posts, running in from the right to a round pavilion over the water. Stands on y = 0, its deck at -9. */
const PIER = { from: 0, to: 230 } as const;
const pier = (): string => {
  const posts = Array.from({ length: 11 }, (_, i) => 4 + i * 22);
  return (
    posts.map((x) => ellipse(x + 1.6, 1.4, 5, 1.4, SEA.light, { opacity: 0.8 }) + rect(x, -9, 3.4, 10.4, 1.6, PLANK.post)).join('') +
    rect(PIER.from - 3, -11, PIER.to, 5.4, 2.6, PLANK.side) +
    rect(PIER.from - 3, -12, PIER.to, 4, 2, PLANK.top) +
    // the rail
    posts.slice(2).map((x) => rect(x + 0.6, -19, 2, 8, 1, palette.fence)).join('') +
    rect(44, -19.6, 184, 2.2, 1.1, palette.fence) +
    // the pavilion
    rect(3, -27, 34, 16, 2, palette.glassLight) +
    [3, 13.6, 23.4, 34].map((x) => rect(x, -28, 3, 17, 1.4, palette.wallLight)).join('') +
    path('M-3 -26Q2 -38 20 -41Q38 -38 43 -26Z', palette.roofTealShade) +
    path('M-3 -27.4Q2 -38 20 -41Q38 -38 43 -27.4Z', palette.roofTeal) +
    path('M8.6 -27.4Q11 -38 20 -41Q29 -38 31.4 -27.4Z', palette.wallLight) +
    circle(20, -42, 2, palette.gold)
  );
};

/** A sandcastle with a flag. */
const castle = (): string =>
  shadow(0, 0.6, 18, 3, 0.12) +
  rect(-1, -31, 1.8, 10, 0.9, palette.woodShade) + path('M0.6 -31Q7 -31.4 10 -27.6Q5 -26 0.6 -25Z', palette.roofCoral) +
  rect(-7, -21, 14, 20, 2, '#e9c88c') + [-7, -1.8, 3.4].map((x) => rect(x, -24, 3.6, 5, 1, '#e9c88c')).join('') + rect(-7, -21, 5, 20, 2, '#f4d9a4') +
  [-17, 7].map((x) => rect(x, -13, 10, 13, 2, '#e2bd7e') + rect(x, -13, 4, 13, 2, '#f0d199') + [0, 3.6, 7].map((d) => rect(x + d, -15.6, 2.6, 4, 0.8, '#e2bd7e')).join('')).join('') +
  path('M-3 0V-7A3 3 0 0 1 3 -7V0Z', '#c99f63');
const CASTLE = { l: -18, r: 18, t: -32, b: 4 } as const;

/** A turtle on its way across the sand. */
const turtle = (): string =>
  shadow(0, 0.4, 14, 2.2, 0.13) + ellipse(-8, -1.6, 4, 2.2, palette.leaf) + ellipse(6, -1.6, 4, 2.2, palette.leaf) + ellipse(14, -7, 5, 4.4, palette.leafLight) + circle(15.8, -8, 1, palette.eye) +
  path('M-13 -3Q-12 -15 0 -15Q11 -15 12 -3Z', palette.leafTealShade) + path('M-11 -5Q-9 -13.6 -1 -13.8Q5 -13 7 -10Q-2 -10 -11 -5Z', palette.leafTeal) + rect(-14, -4.6, 27, 3, 1.5, palette.leafTealLight);
const TURTLE = { l: -15, r: 20, t: -16, b: 3 } as const;

const ball = (): string =>
  shadow(0, 0.3, 7, 1.6, 0.14) + circle(0, -7, 7.4, palette.petalWhite) + path('M0 -14.4A7.4 7.4 0 0 1 7.2 -5.4Q3 -8 0 -14.4Z', palette.roofCoral) + path('M7.2 -5.4A7.4 7.4 0 0 1 -1 0.3Q1 -4 7.2 -5.4Z', palette.gold) + path('M-1 0.3A7.4 7.4 0 0 1 -7.4 -7Q-3 -5 -1 0.3Z', palette.p2);
const BALL = { l: -8, r: 8, t: -15, b: 2 } as const;

/** A tuft of dune grass. */
const grass = (): string =>
  ellipse(0, 0.2, 9, 1.8, palette.shadow, { opacity: 0.09 }) + stroke('M-2 0Q-4 -8 -10 -11M0 0Q0 -9 -3 -16M1.4 0Q3 -10 8 -14M3 0Q6 -6 11 -8', '#9cc58a', 2.6) + stroke('M0.6 0Q2 -9 2 -17', '#bcd99c', 2.4);
const GRASS = { l: -12, r: 12, t: -18, b: 2 } as const;
const tufts = (list: ReadonlyArray<readonly [number, number, number]>) => list.map(([x, y, s]) => prop(x, y, GRASS, grass(), s));

/** Little waves: short pale strokes. */
const ripples = (list: ReadonlyArray<readonly [number, number]>, w = 26): string => list.map(([x, y]) => rect(x, y, w, 2.2, 1.1, SEA.light, { opacity: 0.8 })).join('');
/** Where the far sea ends and the beach begins. */
const SHORE = `M${L} 79Q-20 74 60 76Q170 78 240 88Q400 96 520 91Q640 85 ${R} 93`;
/** The cove on the left. */
const COVE = `M${L} 168Q-20 160 26 174Q76 184 78 204Q78 226 40 232Q-10 238 ${L} 250Z`;

const HOME: HomeArt = {
  far: () =>
    rect(L, 190, R - L, 60, 0, SEA.far) + rect(L, 206, R - L, 44, 0, SEA.mid) + rect(L, 226, R - L, 24, 0, SEA.near) +
    ripples([[-60, 200], [-10, 214], [596, 198], [610, 220], [700, 204], [730, 230], [-44, 234], [104, 204]]) +
    at(648, 160, lighthouse('full'), 1.02) + at(604, 214, boat(palette.gold), 0.8) + at(-34, 218, boat(palette.p1), 0.9) +
    path(`M${L} 240Q-20 232 60 238Q300 230 540 240Q650 232 ${R} 238V252H${L}Z`, SAND.far),
  farLights: () => at(648, 160, lighthouse('lights'), 1.02),
  near: () => at(744, 250, palm(), 1.7) + at(-48, 250, palm(), 1.3) + [[596, 250, 1.1], [632, 251, 1.3], [690, 251, 1.2], [18, 251, 1.2], [122, 250, 1], [-20, 252, 1.3]].map(([x, y, s]) => at(x, y, grass(), s)).join(''),
  lawn: { base: '#dbc7b2', light: '#e8d8c0', deep: '#cdb6a6' },
  front: () => at(-40, 388, castle(), 1.6) + at(736, 386, turtle(), 1.6) + at(742, 326, ball(), 1.5) + at(-34, 322, chunkyStar(0, 0, 8, palette.roofCoral, palette.roofCoralShade, palette.roofCoralLight)) + at(130, 386, grass(), 1.1) + at(566, 386, grass(), 1.1),
};

export const art: PlaceArt = {
  home: HOME,
  sky: () =>
    skyBand('#aedff6', '#eefaf6') +
    cloud(222, 26, 0.6, 0.95) + cloud(470, 20, 0.5, 0.9) + cloud(728, 32, 0.86, 0.95) + cloud(-36, 24, 0.7, 0.9) +
    // an island far out
    path('M396 60Q410 48 428 52Q446 42 462 60Z', '#a9d8c8') + path('M396 60Q410 48 428 52Q416 54 412 60Z', '#c4e7d2'),
  ground: () =>
    rect(L, 58, R - L, 44, 0, SEA.far) + rect(L, 66, R - L, 36, 0, SEA.mid) + rect(L, 77, R - L, 25, 0, SEA.near) +
    ripples([[-40, 70], [140, 66], [204, 77], [262, 68], [350, 82], [410, 71], [474, 80], [520, 67], [600, 73]]) +
    path(`${SHORE}V200H${L}Z`, SAND.far) +
    stroke(SHORE, SAND.wet, 6, { transform: 'translate(0 2.6)', opacity: 0.7 }) + stroke(SHORE, palette.petalWhite, 4) +
    path(`M${L} 152Q120 172 250 160Q380 146 520 158Q640 170 ${R} 154V390H${L}Z`, SAND.middle) +
    ellipse(-10, 142, 60, 9, SAND.light) + ellipse(610, 164, 70, 9, SAND.middleLight) + ellipse(430, 199, 120, 10, SAND.middleLight) + ellipse(716, 250, 60, 12, SAND.middleLight) + ellipse(196, 262, 46, 8, SAND.middleLight) +
    // the cove, with its wet sand and foam
    stroke(COVE, SAND.wet, 13) + path(COVE, SEA.near) + stroke(COVE, palette.petalWhite, 5) + path(COVE, SEA.near) + path(`M${L} 178Q-20 170 20 183Q58 192 58 204Q56 218 26 222Q-14 226 ${L} 238Z`, SEA.mid) +
    ripples([[-52, 192], [-16, 208], [14, 196]], 24) +
    // the dunes at home
    path(`M${L} 286Q30 268 150 284Q250 296 347 276Q470 258 600 276Q700 288 ${R} 272V390H${L}Z`, SAND.near) +
    ellipse(200, 374, 96, 10, SAND.nearLight) + ellipse(690, 380, 90, 9, SAND.nearLight) + ellipse(60, 296, 60, 7, SAND.nearLight) +
    [[318, 204], [334, 210], [158, 222], [650, 178], [486, 206], [700, 188], [186, 150]].map(([x, y]) => ellipse(x as number, y as number, 3.4, 1.8, '#e4c98f')).join('') +
    at(300, 194, chunkyStar(0, 0, 6.4, palette.roofCoral, palette.roofCoralShade, palette.roofCoralLight)) + at(690, 214, chunkyStar(0, 0, 6, palette.petalGold, palette.goldDeep, palette.goldSoft)) +
    flowers(240, 372, 5, 16) + flowers(-20, 300, 5, 16),
  water: () =>
    // a pool among the rocks
    ellipse(0, 1.5, 52, 21.5, SAND.wet, { opacity: 0.8 }) + ellipse(0, 0, 51, 20.5, palette.petalWhite) + ellipse(0, 1, 46, 17, SEA.far) + ellipse(0, 2.4, 46, 15.6, SEA.mid) +
    path('M-33 -1.4Q-20 -8 -4 -8.4Q-18 -5 -27 1.4Q-31 2 -33 -1.4Z', SEA.light) + rect(-4, 10, 16, 2.4, 1.2, SEA.light, { opacity: 0.85 }) +
    path('M22 -13Q24 -21 33 -19Q42 -20 45 -10Q42 -4 34 -7Q24 -5 22 -13Z', '#b9b1d3') + path('M25 -14Q27 -19 33 -17.4Q36 -17 37 -14Q30 -14 25 -14Z', '#d9d3ea') +
    at(-14, 7, chunkyStar(0, 0, 4.4, palette.p1Soft, palette.p1, palette.petalWhite)),
  road: SAND_ROAD,
  lawn: { top: '#dcebaf', lip: '#b4cd86', light: '#ebf4c8' },
  props: [
    prop(556, 93, { l: -4, r: 230, t: -44, b: 3 }, pier()),
    prop(174, 99, PALM, palm(), 0.62), prop(-46, 118, PALM, palm(), 0.86), prop(712, 128, PALM, palm(), 0.9), prop(-40, 372, PALM, palm(), 1.2), prop(738, 336, PALM, palm(), 1.2),
    prop(476, 197, UMBRELLA, umbrella(palette.roofCoral, palette.petalGold), 0.92), prop(716, 226, UMBRELLA, umbrella(palette.gold, palette.roofTeal), 1.05), prop(-30, 156, UMBRELLA, umbrella(palette.p1, palette.p2Soft), 0.8),
    prop(92, 234, CASTLE, castle(), 0.98), prop(162, 208, BALL, ball(), 0.9), prop(372, 206, TURTLE, turtle(), 0.92),
    ...tufts([[222, 98, 0.62], [452, 99, 0.6], [664, 100, 0.6], [614, 196, 0.8], [146, 156, 0.7], [700, 298, 1], [146, 376, 1], [290, 378, 0.9], [44, 250, 0.8], [752, 190, 0.9]]),
    shrub('leaf', 160, 382, 9),
  ],
  start: (mode) => at(START.x, START.y, huts(mode)),
  landmark: (mode) => at(0, 0, lighthouse(mode), 0.92),
  life: [
    { x: 296, y: 83, svg: at(0, 0, boat(palette.petalGold), 0.82), box: { l: -15, r: 15, t: -22, b: 7 }, move: { kind: 'glide', dx: 96, dy: -2 }, seconds: 34 },
    { x: 14, y: 210, svg: boat(palette.petalPink), box: BOAT, move: { kind: 'rock', deg: 4 }, seconds: 4 },
  ],
  wash: { dusk: DUSK_ON_SAND },
  picture: () =>
    rect(0, 0, 180, 120, 0, '#aedff6') + mapSun(26, 22) + cloud(80, 18, 0.55, 0.95) +
    rect(0, 46, 180, 50, 0, SEA.far) + rect(0, 58, 180, 50, 0, SEA.mid) + rect(0, 74, 180, 30, 0, SEA.near) +
    ripples([[14, 54], [84, 52], [66, 68], [4, 70], [104, 78]], 18) +
    at(50, 76, boat(palette.petalGold), 1.3) +
    path('M0 100Q60 82 110 90Q150 94 180 80V120H0Z', palette.petalWhite) + path('M0 104Q60 87 110 95Q150 99 180 86V120H0Z', SAND.far) +
    at(108, 12, lighthouse('full'), 1.18) + at(30, 119, umbrella(palette.roofCoral, palette.p2), 0.86) + at(78, 114, castle(), 0.8) + at(168, 116, ball(), 1),
};

/** The farm: a sandy lane through a patchwork of fields, from the red barn past the windmill to the house. */
import { PLACES } from '../../world/places';
import { ZONES } from '../../world/layout';
import { palette } from '../palette';
import { at, bush, circle, cloud, ellipse, fence, flowers, halo, n, path, rect, roundWindow, shadow, soft, stroke, TREES } from '../toy';
import type { HomeArt, PlaceArt, RoadTones } from './contract';
import { DUSK_ON_FIELDS, homeFence, L, mapSun, prop, R, shrub, skyBand, terraces, tree, TREE_FOOT } from './kit';

const START = ZONES.start;
const MILL = PLACES.farm.landmark;
/** Where the sails turn, in the windmill's own box. */
const HUB = { x: 36, y: 26 } as const;
const LANE: RoadTones = { lip: '#c99f74', kerb: '#fff6e2', light: '#f3dcb6', top: '#e8c89a' };
const BARN = { wall: '#ef9a8d', light: '#f6b3a7', shade: '#d97f70', trim: palette.wallLight } as const;
const WHEAT = { earth: '#eecb7e', row: '#f9e3a6' } as const;
const GREENS = { earth: '#a5cd7c', row: '#c4e29b' } as const;
const EARTH = { earth: '#c9a27c', row: '#dcbb96' } as const;

/** The barn: a bent roof, a loft window and a big door with crossed planks; a silo beside it. Stands on y = 47 in a 100-wide box. */
function barn(mode: 'full' | 'lights'): string {
  if (mode === 'lights') return halo(36, 18, 7) + roundWindow(36, 18, 5, true);
  return (
    shadow(50, 47.6, 50, 3.8, 0.14) +
    // the silo
    rect(75, 8, 22, 39, 5, palette.slateLight) +
    rect(89, 10, 8, 37, 3, '#bdb7d3') +
    path('M74 12Q75 -2 86 -2Q97 -2 98 12Z', palette.roofTeal) +
    path('M77 9Q79 1 86 0Q80 5 81 10Z', palette.roofTealLight) +
    [20, 32].map((y) => rect(75, y, 22, 2.4, 0, '#bdb7d3')).join('') +
    // the walls follow the bent roof
    soft('M36 2L58 11L65 24V45H7V24L14 11Z', BARN.shade, 4) +
    soft('M36 3L56 12L61 24V44.4H9V24L16 12Z', BARN.wall, 4) +
    [15, 22, 50, 57].map((x) => rect(x, 25, 1.6, 20, 0.8, BARN.light)).join('') +
    stroke('M3 25L13 9.6L36 0L59 9.6L69 25', BARN.shade, 5.4, { transform: 'translate(0 1.6)' }) +
    stroke('M3 25L13 9.6L36 0L59 9.6L69 25', BARN.trim, 5) +
    roundWindow(36, 18, 5, false) +
    rect(23, 27, 26, 20, 3, BARN.trim) +
    rect(25, 29, 10.4, 18, 1.6, BARN.shade) +
    rect(36.6, 29, 10.4, 18, 1.6, BARN.shade) +
    stroke('M27 31L33.6 45M45 31L38.4 45', BARN.trim, 1.8)
  );
}

/** A round bale of straw. */
const bale = (): string =>
  shadow(0, 0.4, 15, 2.6, 0.14) +
  rect(-14, -19, 26, 19, 8, '#dfae5c') +
  rect(-14, -19, 24, 15, 7.5, '#ecc479') +
  ellipse(9, -9.5, 7, 9.5, '#f9dfa4') +
  ellipse(9, -9.5, 4.4, 6.2, '#ecc479') +
  ellipse(9, -9.5, 2.2, 3.2, '#f9dfa4') +
  rect(-10, -16.6, 13, 2.6, 1.3, '#f7d899');
const BALE = { l: -15, r: 17, t: -20, b: 3 } as const;

/** A sheep: a small white cloud on short legs. */
const sheep = (): string =>
  shadow(0, 0.4, 13, 2.2, 0.13) +
  rect(-7, -6, 3, 6.4, 1.5, palette.slate) +
  rect(3, -6, 3, 6.4, 1.5, palette.slate) +
  ellipse(0, -7, 11, 4.6, palette.fenceShade) +
  circle(-6, -10, 6, palette.petalWhite) +
  circle(0, -13, 6.6, palette.petalWhite) +
  circle(6, -10, 6, palette.petalWhite) +
  ellipse(0, -9, 11, 4.6, palette.petalWhite) +
  ellipse(11, -12, 4.4, 5, '#f2dccb') +
  ellipse(7.4, -13.6, 2.6, 1.5, '#e6c8b4', { transform: 'rotate(24 7.4 -13.6)' }) +
  circle(10, -16.4, 2.9, palette.petalWhite) +
  circle(12.4, -12.6, 1, palette.eye) +
  circle(13.4, -10, 0.9, palette.petalPink);
const SHEEP = { l: -13, r: 17, t: -21, b: 3 } as const;

/** A cow with two big patches, seen from the side. */
const cow = (): string =>
  shadow(0, 0.4, 21, 3, 0.13) +
  [-13, -7, 7, 12].map((x, i) => rect(x, -10, 4.4, 10.4, 2.2, i % 2 ? palette.petalWhite : palette.fenceShade)).join('') +
  stroke('M-16 -20Q-21 -17 -20 -9', palette.petalWhite, 2) +
  circle(-20, -8.4, 2, palette.brickShade) +
  rect(-17, -24, 34, 17, 8.5, palette.fenceShade) +
  rect(-17, -24, 34, 15, 7.5, palette.petalWhite) +
  path('M-11 -24H0Q2 -14 -6 -14Q-13 -14 -11 -24Z', palette.brickShade) +
  path('M8 -9.4Q5 -18 12 -18Q17 -17 17 -13Q15 -9 8 -9.4Z', palette.brickShade) +
  ellipse(-1, -7.6, 4, 2.2, palette.petalPink) +
  ellipse(13, -29, 4, 2, palette.brickShade, { transform: 'rotate(-20 13 -29)' }) +
  ellipse(27, -29, 4, 2, palette.brickShade, { transform: 'rotate(20 27 -29)' }) +
  rect(13.6, -33, 13, 17, 6.5, palette.petalWhite) +
  rect(12.8, -22, 14.6, 8.6, 4.3, '#fbc9d3') +
  circle(17.4, -26, 1.2, palette.eye) +
  circle(23.4, -26, 1.2, palette.eye) +
  circle(17.6, -18, 0.9, palette.roofCoralShade) +
  circle(22.8, -18, 0.9, palette.roofCoralShade);
const COW = { l: -22, r: 31, t: -34, b: 3 } as const;

/** A hen. */
const hen = (tone: string, wing: string): string =>
  shadow(0, 0.3, 6, 1.4, 0.13) +
  rect(-0.8, -3, 1.6, 3.2, 0.8, '#ffb35c') +
  circle(4.4, -12.6, 1.6, palette.roofCoralShade) +
  path('M-8 -10Q-4 -7 1 -9Q2 -14 5 -12.6Q8 -11 7 -6Q5 -2 0 -2Q-7 -2 -8 -10Z', tone) +
  ellipse(-1, -5.6, 3.2, 2, wing) +
  path('M7 -9.6L9.8 -8.4L7 -7.6Z', '#ffb35c') +
  circle(5, -9.8, 0.8, palette.eye);
const HEN = { l: -9, r: 10, t: -15, b: 2 } as const;

/** A little green tractor, resting. Faces right. */
const tractor = (): string =>
  shadow(0, 0.6, 25, 3.2, 0.15) +
  rect(12, -31, 3.4, 13, 1.7, palette.slate) +
  rect(-1, -21, 23, 13, 5, palette.leafTealShade) +
  rect(-1, -21, 23, 9, 4.5, palette.leafTeal) +
  rect(3, -19, 12, 2.4, 1.2, palette.leafTealLight) +
  circle(21.4, -15.4, 2.2, palette.lamp) +
  rect(-15, -33, 3, 16, 1.5, palette.leafTealShade) +
  rect(2, -33, 3, 14, 1.5, palette.leafTealShade) +
  rect(-13, -31, 16, 12, 2, palette.glassLight) +
  rect(-18, -37, 26, 5.4, 2.7, palette.gold) +
  rect(-18, -20, 20, 11, 4, palette.leafTeal) +
  circle(-9, -11, 11.4, palette.tyre) +
  circle(-9, -11, 6, palette.gold) +
  circle(-9, -11, 2.2, palette.goldDeep) +
  circle(15, -7, 7.2, palette.tyre) +
  circle(15, -7, 3.6, palette.gold) +
  circle(15, -7, 1.4, palette.goldDeep);
const TRACTOR = { l: -22, r: 25, t: -38, b: 4 } as const;

/** A round tree with red apples. */
const appleTreeSvg = (): string =>
  TREES.round('leaf') + [[-9, -28], [4, -38], [9, -26], [-2, -20], [-5, -42]].map(([ax, ay]) => circle(ax, ay, 2.9, palette.roofCoralShade) + circle(ax - 0.8, ay - 0.9, 0.9, palette.roofCoralLight)).join('');
const appleTree = (x: number, y: number, s: number) => prop(x, y, TREE_FOOT.round, appleTreeSvg(), s);

/** The windmill in a 72 x 72 box, without its sails (they turn: see `life`). */
function windmill(mode: 'full' | 'lights'): string {
  if (mode === 'lights') return halo(36, 48, 6) + rect(32, 43, 8, 10, 4, palette.windowLit);
  return (
    shadow(36, 70, 24, 3.8, 0.14) +
    path('M25 28H47L53 66Q53 70 49 70H23Q19 70 19 66Z', palette.wall) +
    path('M41 28H47L53 66Q53 70 49 70H44Q45 48 41 28Z', palette.wallShade) +
    rect(26, 32, 3, 30, 1.5, palette.wallLight, { transform: 'rotate(4 27 46)' }) +
    path('M22 30Q24 13 36 13Q48 13 50 30Z', palette.roofCoralShade) +
    path('M22 28.4Q24 13 36 13Q48 13 50 28.4Z', palette.roofCoral) +
    rect(32, 43, 8, 10, 4, palette.glass) +
    rect(29.4, 57, 13.2, 13, 5.6, palette.wallLight) +
    rect(31, 58.4, 10, 11.6, 4.6, palette.door)
  );
}
/** Four cloth sails around (0, 0), 28 long. */
const sails = (): string =>
  [20, 110, 200, 290]
    .map((a) => `<g transform="rotate(${a})">${rect(-1.4, -28, 2.8, 28, 1.4, palette.woodShade)}${rect(1, -27, 10, 20, 2.6, palette.paper)}${rect(1, -27, 10, 4, 2, palette.petalGold)}${rect(1, -17.4, 10, 1.4, 0, palette.paperShade)}</g>`)
    .join('') +
  circle(0, 0, 4, palette.goldDeep) +
  circle(-0.8, -0.8, 2, palette.goldSoft);

/** A field lying on the slope: narrow at its far edge, its rows running towards us. */
function field(far: [number, number, number], near: [number, number, number], tone: { earth: string; row: string }, rows: number, width = 3.4): string {
  const [ax, bx, y0] = far;
  const [cx, dx, y1] = near;
  const line = (k: number): string => `M${n(ax + (bx - ax) * k)} ${y0 + 1}L${n(cx + (dx - cx) * k)} ${y1 - 1}`;
  return soft(`M${ax} ${y0}H${bx}L${dx} ${y1}H${cx}Z`, tone.earth, 12) + stroke(Array.from({ length: rows }, (_, i) => line((i + 0.5) / rows)).join(''), tone.row, width);
}

/** Things growing in rows between two edges, larger the nearer they are. */
function crop(far: [number, number, number], near: [number, number, number], cols: number, rows: number, one: (x: number, y: number, s: number) => string): string {
  let out = '';
  for (let r = 0; r < rows; r += 1) {
    const t = (r + 0.5) / rows;
    for (let c = 0; c < cols; c += 1) {
      const k = (c + 0.5) / cols;
      const a = far[0] + (far[1] - far[0]) * k;
      const b = near[0] + (near[1] - near[0]) * k;
      out += one(a + (b - a) * t, far[2] + (near[2] - far[2]) * t, 0.85 + 0.25 * t);
    }
  }
  return out;
}
const cabbage = (x: number, y: number, s: number): string => ellipse(x, y, 5 * s, 3.4 * s, '#7fbf86') + ellipse(x - 0.6, y - 1, 3.4 * s, 2.2 * s, '#b9e2a6');
const pumpkin = (x: number, y: number, s: number): string =>
  ellipse(x, y, 6.4 * s, 4.8 * s, '#f0a15a') + ellipse(x, y - 0.2, 2.8 * s, 4.8 * s, '#f9bd7c') + rect(x - 1, y - 7 * s, 2, 3.4, 1, palette.leafShade);

const KITCHEN: [[number, number, number], [number, number, number]] = [[306, 428, 172], [298, 436, 206]];
const PATCH: [[number, number, number], [number, number, number]] = [[232, 306, 262], [222, 304, 298]];

const HOME: HomeArt = {
  far: () =>
    path(`M${L} 226Q20 192 170 214Q360 184 520 208Q650 190 ${R} 212V250H${L}Z`, '#a9d38c') +
    field([586, 652, 206], [566, 640, 248], WHEAT, 5) + field([664, 742, 205], [660, 770, 248], GREENS, 6) + field([-70, 10, 214], [-76, -4, 248], WHEAT, 5) +
    at(650, 142, windmill('full'), 1.06) + at(688, 170, sails(), 1.06) +
    at(604, 236, TREES.round('leaf'), 0.8),
  farLights: () => at(650, 142, windmill('lights'), 1.06),
  near: () => homeFence() + at(616, 250, bale(), 1.3) + at(742, 248, appleTreeSvg(), 1.5),
  lawn: { base: '#a8c79a', light: '#bcd5a6', deep: '#97b98f' },
  front: () => flowers(-36, 320, 5, 14) + flowers(150, 382, 4, 12) + flowers(548, 382, 4, 12) + at(-44, 390, bale(), 1.8) + at(738, 392, bale(), 1.8) + at(718, 330, hen(palette.paper, palette.paperShade), 1.3),
};

export const art: PlaceArt = {
  home: HOME,
  sky: () =>
    skyBand('#bfe2f4', '#fdf1d6') +
    cloud(222, 28, 0.6, 0.9) + cloud(470, 22, 0.5, 0.85) + cloud(728, 34, 0.86, 0.95) + cloud(-30, 26, 0.66, 0.9) +
    // far hills, each a field of its own
    path('M-76 74Q30 32 160 64Q250 40 370 66Q480 38 600 66Q690 42 770 60V82H-76Z', '#cfe5a8') +
    path('M160 64Q250 40 370 66L340 76H190Z', '#f4dc94') +
    stroke('M210 60Q214 67 211 76M234 56Q242 65 240 76M263 54Q272 64 274 76M292 57Q302 66 306 76M318 61Q328 68 334 76', '#fbeab8', 2) +
    path('M600 66Q690 42 770 60V76H610Z', '#f0cf86') +
    stroke('M642 60Q646 67 642 76M668 55.6Q675 65 675 76M696 54Q706 64 710 76M724 56Q735 66 741 76', '#f9e4aa', 2) +
    path('M-76 74Q30 32 160 64Q60 50 -20 76H-76Z', '#dfeebd') +
    [[420, 58], [432, 56], [444, 55], [492, 53], [504, 54]].map(([x, y]) => circle(x, y, 4.4, '#a9d29a')).join(''),
  ground: () =>
    terraces({ far: '#d6e9a2', farLight: '#e4f1ba', middle: '#c3e096', middleLight: '#d3e9ab', near: '#b2d888', nearLight: '#c5e49e' }) +
    field([-88, 92, 158], [-112, 88, 246], WHEAT, 13) +
    field([...KITCHEN[0]], [...KITCHEN[1]], GREENS, 0) +
    crop(KITCHEN[0], KITCHEN[1], 9, 3, cabbage) +
    field([...PATCH[0]], [...PATCH[1]], EARTH, 5, 3) +
    crop([236, 304, 266], [226, 302, 300], 4, 2, pumpkin) +
    field([690, 790, 150], [700, 800, 214], GREENS, 6, 4) +
    flowers(240, 372, 5, 16) + flowers(160, 226, 4, 10) + flowers(-20, 300, 5, 16) + flowers(476, 158, 4, 12) + flowers(648, 158, 3, 8),
  water: () =>
    ellipse(0, 1.5, 50, 20.5, '#a9cf80', { opacity: 0.7 }) +
    ellipse(0, 0, 50, 20, '#efe0b8') +
    ellipse(0, 1.4, 43, 15.4, palette.waterShade) +
    ellipse(0, 2.8, 43, 14, palette.water) +
    path('M-33 -1.4Q-20 -8 -4 -8.4Q-18 -5 -27 1.4Q-31 2 -33 -1.4Z', palette.waterLight) +
    rect(-20, 10, 16, 2.4, 1.2, palette.waterLight, { opacity: 0.8 }) +
    at(33, 1, rect(-1, -15, 2, 15, 1, palette.leafShade) + rect(-2, -19, 4, 8, 2, palette.woodShade) + rect(4, -11, 2, 11, 1, palette.leafShade) + rect(3, -15, 4, 7, 2, palette.woodShade)),
  road: LANE,
  lawn: { top: '#c6e6a0', lip: '#9acb7c', light: '#d9efb8' },
  props: [
    appleTree(182, 97, 0.62), appleTree(212, 95, 0.56), tree('cloud', 'leaf', 420, 100, 0.56), appleTree(536, 98, 0.62), appleTree(566, 97, 0.58), tree('round', 'leaf', 700, 106, 0.76), tree('cloud', 'leaf', 744, 130, 0.88),
    tree('round', 'leaf', -40, 104, 0.7), tree('cloud', 'leaf', -46, 344, 1.15), tree('round', 'leaf', 744, 338, 1.18), appleTree(-20, 384, 1.05),
    ...([[12, 184, 0.9], [66, 190, 0.92], [-42, 214, 1]] as const).map(([x, y, s]) => prop(x, y, BALE, bale(), s)),
    prop(38, 238, TRACTOR, tractor(), 0.98),
    prop(476, 199, COW, cow(), 0.95),
    ...([[622, 182, 0.92], [268, 97, 0.74], [302, 94, 0.66]] as const).map(([x, y, s]) => prop(x, y, SHEEP, sheep(), s)),
    prop(150, 97, HEN, hen(palette.petalWhite, palette.fenceShade), 0.9), prop(134, 95, HEN, hen('#eeb98f', '#dba176'), 0.76),
    prop(728, 236, { l: -34, r: 34, t: -16, b: 4 }, fence(-32, 32, 0, 12.8)),
    prop(724, 226, SHEEP, sheep(), 1.02),
    shrub('leaf', 500, 100, 6),
  ],
  start: (mode) => at(START.x, START.y, barn(mode)) + (mode === 'full' ? at(13, 104, bush('leaf', 7)) : ''),
  landmark: windmill,
  life: [
    { x: MILL.x + HUB.x, y: MILL.y + HUB.y, svg: sails(), box: { l: -30, r: 30, t: -30, b: 30 }, move: { kind: 'turn' }, seconds: 28 },
    {
      x: 540, y: 178, box: { l: -11, r: 13, t: -11, b: 6 }, move: { kind: 'glide', dx: 22, dy: 1 }, seconds: 9,
      // a duck on the pond
      svg:
        ellipse(0, 3.6, 8.4, 1.6, palette.waterShade, { opacity: 0.7 }) +
        path('M-8.6 -1.8Q-9.4 3.4 -2 3.6H2.6Q8 3.4 7.6 -1.6Q4 -3.4 1 -1.4Q-4 0.6 -8.6 -1.8Z', palette.petalGold) +
        path('M-7.6 1.2Q-5.6 3.4 -2 3.6H2.6Q6.6 3.5 7.4 0.6Q3 2.6 -1.4 2.4Q-5 2.3 -7.6 1.2Z', palette.goldDeep, { opacity: 0.6 }) +
        circle(4.6, -4.6, 4.2, palette.petalGold) +
        ellipse(9.6, -3.8, 2.6, 1.5, '#ff9f5c') +
        circle(5.8, -5.4, 0.95, palette.eye),
    },
  ],
  wash: { dusk: DUSK_ON_FIELDS },
  picture: () =>
    rect(0, 0, 180, 120, 0, '#bfe2f4') +
    mapSun(158, 20) +
    cloud(24, 20, 0.5, 0.95) +
    path('M0 62Q50 40 100 56Q140 42 180 54V80H0Z', '#f4dc94') +
    path('M0 74Q50 56 100 66Q146 74 180 62V120H0Z', '#c3e096') +
    field([98, 172, 78], [104, 212, 126], WHEAT, 8, 4) +
    at(120, 22, windmill('full') + at(HUB.x, HUB.y, sails()), 0.82) +
    at(7, 33, barn('full'), 1.02) +
    at(96, 110, tractor(), 1.05) +
    at(36, 110, sheep(), 1.5) +
    at(158, 116, bale(), 1),
};

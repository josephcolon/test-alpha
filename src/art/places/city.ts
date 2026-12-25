/** The little city: streets with corners, from the station past the clock tower, a tram on the long bridge behind. */
import { ZONES } from '../../world/layout';
import { palette } from '../palette';
import { at, bush, circle, cloud, ellipse, flowers, halo, lampPost, path, rect, shadow, soft, stroke, windowPane } from '../toy';
import type { HomeArt, PlaceArt, Prop, RoadTones } from './contract';
import { DUSK_ON_SAND, L, mapSun, prop, R, shrub, skyBand, slopes, tree } from './kit';

const START = ZONES.start;
const STREET: RoadTones = { lip: '#8480a8', kerb: '#fffdf7', light: '#b7b3d0', top: '#a7a3c4' };
const PARK = { top: '#bfe2a2', lip: '#a3cf88', light: '#d2ecb8' } as const;
/** Wall, its shade, roof, its shade, door. */
const TONES = {
  coral: [palette.brick, palette.brickShade, palette.roofTeal, palette.roofTealShade, palette.door],
  cream: [palette.wall, palette.wallShade, palette.roofCoral, palette.roofCoralShade, palette.roofTealShade],
  blue: ['#c4dff2', '#a7cbe6', palette.gold, palette.goldDeep, palette.roofCoral],
  lilac: ['#ddd0f3', '#c6b3e8', palette.roofTeal, palette.roofTealShade, palette.door],
  rose: ['#fbd3dd', '#efb7c7', palette.roofOrchid, palette.roofOrchidShade, palette.garageDoorShade],
} as const;
type Tone = keyof typeof TONES;

const windowsOf = (w: number, h: number): Array<[number, number]> => {
  const cols = w > 26 ? 2 : 1;
  const rows = Math.max(1, Math.floor((h - 18) / 16));
  return Array.from({ length: rows * cols }, (_, i) => [-w / 2 + (w / cols) * ((i % cols) + 0.5) - 4.2, -h + 7 + Math.floor(i / cols) * 16]);
};
/** A narrow town house, `w` x `h`, standing on y = 0. `flat` gives it a flat roof with a little garden on it. */
function townHouse(tone: Tone, w: number, h: number, flat = false): string {
  const [wall, shade, roof, deep, door] = TONES[tone];
  const roofs = flat
    ? circle(-w * 0.24, -h - 4, 4.6, palette.leaf) + circle(-w * 0.04, -h - 4.6, 5.4, palette.leafLight) + circle(w * 0.22, -h - 3.6, 4.4, palette.leaf) + rect(-w / 2 - 2, -h - 3, w + 4, 6.6, 3.3, deep) + rect(-w / 2 - 2, -h - 3.4, w + 4, 5, 2.5, roof)
    : rect(w * 0.18, -h - 14, 5.4, 12, 1.6, shade) + soft(`M0 ${-h - 13}L${w / 2 + 1} ${-h}H${-w / 2 - 1}Z`, deep, 4) + soft(`M0 ${-h - 13.6}L${w / 2 - 0.6} ${-h - 1.8}H${-w / 2 + 0.6}Z`, roof, 4) + soft(`M-1.6 ${-h - 11}L${-w / 2 + 3} ${-h - 2.6}H${-w / 2 + 8}Z`, '#ffffff', 2, { opacity: 0.3 });
  return (
    shadow(0, 0.4, w * 0.6, 3, 0.13) +
    rect(-w / 2, -h, w, h, 3, wall) +
    rect(w / 2 - 5, -h, 5, h, 2, shade) +
    rect(-w / 2, -5, w, 5, 0, shade, { opacity: 0.6 }) +
    roofs +
    windowsOf(w, h).map(([x, y]) => windowPane(x, y, 8.4, 9.4, 2.4, false)).join('') +
    rect(-6, -13.4, 12, 13.4, 4, palette.wallLight) +
    rect(-4.4, -11.8, 8.8, 11.8, 3, door)
  );
}
/** Not every window is lit: somebody is always in the garden. */
const houseLights = (w: number, h: number, lit = (i: number): boolean => i % 3 !== 2): string => windowsOf(w, h).filter((_, i) => lit(i)).map(([x, y]) => halo(x + 4.2, y + 4.7, 5, 0.7) + windowPane(x, y, 8.4, 9.4, 2.4, true)).join('');
const house = (tone: Tone, x: number, y: number, w: number, h: number, s = 1, flat = false): Prop =>
  prop(x, y, { l: -w / 2 - 3, r: w / 2 + 3, t: -h - 16, b: 3 }, townHouse(tone, w, h, flat), s, houseLights(w, h));
const lamp = (x: number, y: number, s: number): Prop => prop(x, y, { l: -6, r: 6, t: -34, b: 2 }, lampPost(false), s, lampPost(true));

/** A corner shop with a striped awning, flowers and fruit in front. Stands on y = 0. */
const shop = (): string =>
  shadow(0, 0.4, 25, 3, 0.13) +
  rect(-20, -34, 40, 34, 3, '#cdeae2') + rect(14, -34, 6, 34, 2, '#aad7cd') + rect(-22, -37, 44, 6, 3, palette.roofCoral) +
  rect(-16, -20, 17, 13, 2.4, palette.wallLight) + rect(-14.4, -18.4, 13.8, 10, 1.6, palette.glassLight) + rect(5, -17, 10, 17, 3, palette.door) +
  [-21, -14, -7, 0, 7, 14].map((x, i) => path(`M${x} -26H${x + 7}V-19A3.5 3.5 0 0 1 ${x} -19Z`, i % 2 ? palette.paper : palette.roofCoralShade)).join('') + rect(-21, -28, 42, 4, 2, palette.roofCoralLight) +
  rect(-18, -6, 19, 6, 1.6, palette.wood) + [-15, -10.4, -5.8, -1.4].map((x, i) => circle(x, -7, 2.7, [palette.roofCoralShade, palette.gold, palette.leaf, '#ffb070'][i] as string)).join('');
const SHOP = { l: -24, r: 24, t: -38, b: 3 } as const;

/** A park bench, from the front. */
const bench = (): string =>
  shadow(0, 0.3, 15, 2.2, 0.13) + rect(-10, -8, 3, 8.4, 1.5, palette.slate) + rect(7, -8, 3, 8.4, 1.5, palette.slate) + rect(-13, -16.4, 26, 4.6, 2.3, palette.wood) + rect(-13, -10.4, 26, 4.8, 2.4, palette.woodShade) + rect(-13, -11.2, 26, 4, 2, palette.wood);
const BENCH = { l: -14, r: 14, t: -17, b: 2 } as const;

/** A tram car on small wheels, the same from both ends; stands on y = 0, 56 long. */
const tram = (): string =>
  stroke('M-8 -24L0 -29L8 -24', palette.slate, 1.6) +
  rect(-28, -20, 56, 17.6, 6, palette.roofCoralShade) + rect(-28, -20, 56, 13, 6, palette.roofCoral) + rect(-28, -9.4, 56, 2.6, 0, palette.wallLight) + rect(-26, -23, 52, 5, 2.5, palette.wallLight) +
  [-24, -12.6, 5, 16.4].map((x) => rect(x, -16.6, 8.4, 6.4, 2, palette.glassLight)).join('') + rect(-3.4, -16.6, 6.8, 13, 1.6, palette.glass) + rect(-0.5, -16.6, 1, 13, 0, palette.wallLight) +
  [-18, 18].map((x) => circle(x, -2.4, 3, palette.tyre) + circle(x, -2.4, 1.2, palette.rim)).join('');

/** The station: a long hall with a round roof and tall windows. Stands on y = 47. */
function station(mode: 'full' | 'lights'): string {
  const doors = [8, 28, 56, 76];
  if (mode === 'lights') return doors.map((x) => halo(x + 8, 27, 6, 0.8) + windowPane(x, 19, 15, 15, 7, true)).join('') + halo(50, 9, 5) + circle(50, 9, 4, palette.windowLit);
  return (
    shadow(50, 47.6, 50, 3.8, 0.14) + rect(1, 14, 98, 33, 4, palette.wall) + rect(1, 41, 98, 6, 0, palette.wallShade) +
    path('M-1 17Q50 -16 101 17Q101 21 97 21H3Q-1 21 -1 17Z', palette.roofOrchidShade) + path('M1 14.6Q50 -16 99 14.6Q99 17.4 96 17.4H4Q1 17.4 1 14.6Z', palette.roofOrchid) + stroke('M12 9Q28 1 40 -0.4', palette.roofOrchidLight, 2.6) +
    circle(50, 9, 5.6, palette.wallLight) + circle(50, 9, 4, palette.glass) +
    doors.map((x) => windowPane(x, 19, 15, 15, 7, false)).join('') +
    rect(43, 24, 14, 23, 5, palette.wallLight) + rect(44.6, 26, 10.8, 21, 4, palette.door) + rect(49.4, 26, 1.2, 21, 0, palette.doorShade) +
    rect(6, 38, 34, 2.6, 1.3, palette.roofCoralShade) + rect(60, 38, 34, 2.6, 1.3, palette.roofCoralShade)
  );
}

/** The clock tower between two low wings, in an 80 x 66 box. */
function clockTower(mode: 'full' | 'lights'): string {
  if (mode === 'lights') return halo(40, 25, 10) + circle(40, 25, 7, palette.windowLit) + stroke('M40 25V20.4M40 25L43.4 26.6', palette.ink, 1.7) + [9, 61].map((x) => halo(x + 4.5, 50, 5) + windowPane(x, 46, 9, 9, 2.6, true)).join('');
  return (
    shadow(40, 64, 40, 3.4, 0.13) + rect(2, 40, 76, 24, 4, palette.brick) + rect(2, 59, 76, 5, 0, palette.brickShade) + rect(-0.5, 36.6, 81, 7, 3.5, palette.roofTealShade) + rect(-0.5, 36, 81, 5.6, 2.8, palette.roofTeal) + windowPane(9, 46, 9, 9, 2.6, false) + windowPane(61, 46, 9, 9, 2.6, false) +
    rect(27, 12, 26, 52, 4, palette.wall) + rect(46, 12, 7, 52, 3, palette.wallShade) + rect(25, 33.6, 30, 3.6, 1.8, palette.wallLight) + soft('M40 1.6L54.6 13H25.4Z', palette.roofCoralShade, 4) + soft('M40 0.8L53.6 11.4H26.4Z', palette.roofCoral, 4) + circle(40, -1, 2.2, palette.gold) +
    circle(40, 25, 8.4, palette.roofOrchid) + circle(40, 25, 7, palette.paper) + stroke('M40 25V20.4M40 25L43.4 26.6', palette.ink, 1.7) + rect(33, 46.6, 14, 17.4, 6, palette.wallLight) + path('M34.6 64V54A5.4 5.4 0 0 1 45.4 54V64Z', palette.door)
  );
}

/** The long bridge behind the town: its deck, its arches and the river below. The tram's wheels are on DECK. */
const DECK = 77;
const bridge = (): string => {
  const span = 46;
  const arches = Array.from({ length: Math.ceil((R - L) / span) }, (_, i) => L + i * span);
  return (
    rect(L, 78, R - L, 18, 0, palette.waterShade) + rect(L, 84, R - L, 12, 0, palette.water) +
    [[140, 88], [262, 90], [398, 87], [474, 91], [640, 88]].map(([x, y]) => rect(x as number, y as number, 20, 2, 1, palette.waterLight)).join('') +
    // the wall with its round openings, drawn as one shape
    path(`M${L} ${DECK}H${R}V96${arches.slice().reverse().map((x) => `H${x + span - 5}V94A18 12 0 0 0 ${x + 5} 94V96`).join('')}H${L}Z`, '#efdcc9') +
    arches.map((x) => stroke(`M${x + 5} 94A18 12 0 0 1 ${x + span - 5} 94`, '#dcc3ad', 1.8)).join('') +
    rect(L, DECK - 1.4, R - L, 4.6, 0, '#dcc3ad') + rect(L, DECK - 2, R - L, 2.8, 0, '#fbf0e2')
  );
};

/** Far roofs beyond the river, pale and low. */
const SKYLINE: ReadonlyArray<readonly [number, number, number, 0 | 1 | 2]> = [
  [-72, 26, 34, 0], [-34, 36, 26, 1], [-4, 22, 24, 2], [122, 24, 30, 0], [156, 34, 24, 1], [184, 20, 34, 2], [240, 30, 24, 0], [268, 20, 36, 1], [330, 26, 28, 2], [362, 34, 26, 0], [392, 20, 30, 1], [446, 28, 26, 2], [476, 22, 34, 0], [530, 32, 26, 1], [560, 22, 32, 2], [614, 34, 24, 0], [642, 24, 34, 1], [694, 34, 26, 2], [724, 24, 42, 0],
];
const skyline = (): string =>
  SKYLINE.map(([x, h, w, k]) => {
    const tone = ['#d5d4ef', '#e3daf2', '#cbd9f0'][k] as string;
    const top = 78 - h;
    const roof = k === 0 ? soft(`M${x + w / 2} ${top - 8}L${x + w - 1} ${top + 1}H${x + 1}Z`, tone, 2) : k === 1 ? circle(x + w / 2, top + 2, w * 0.36, tone) : '';
    return rect(x, top, w, h, 2.5, tone) + roof + [0.3, 0.7].map((f) => rect(x + w * f - 2.2, top + 6, 4.4, 5, 1.4, '#f3f1fb')).join('');
  }).join('');

/** A park: a green bed with a darker lip. */
const park = (x: number, y: number, w: number, h: number, r: number): string => rect(x, y + 2.6, w, h, r, PARK.lip) + rect(x, y, w, h, r, PARK.top) + ellipse(x + w * 0.36, y + h * 0.4, w * 0.24, h * 0.18, PARK.light);

/** The street behind the garden: [tone, x, width, height, flat roof]. */
const STREET_AT_HOME: ReadonlyArray<readonly [Tone, number, number, number, boolean]> = [
  ['rose', 604, 32, 46, false], ['blue', 640, 36, 72, true], ['cream', 680, 38, 58, false], ['coral', 720, 36, 82, false], ['lilac', 756, 34, 64, true], ['blue', -58, 36, 74, false], ['cream', -20, 36, 52, true], ['coral', 18, 32, 40, false], ['lilac', 124, 34, 46, false],
];
const HOME: HomeArt = {
  far: () => at(0, 156, skyline(), 1.02) + STREET_AT_HOME.map(([tone, x, w, h, flat]) => at(x, 246, townHouse(tone, w, h, flat), 1.12)).join(''),
  farLights: () => STREET_AT_HOME.map(([, x, w, h]) => at(x, 246, houseLights(w, h, (i) => i % 4 === 1 || i % 4 === 2), 1.12)).join('') + at(598, 250, lampPost(true), 1.5) + at(-2, 250, lampPost(true), 1.5),
  near: () => rect(588, 236, 200, 13, 6.5, palette.leafShade) + rect(588, 234.6, 200, 9, 4.5, palette.leaf) + rect(L - 8, 236, 208, 13, 6.5, palette.leafShade) + rect(L - 8, 234.6, 208, 9, 4.5, palette.leaf) + at(598, 250, lampPost(false), 1.5) + at(-2, 250, lampPost(false), 1.5),
  lawn: { base: '#93c4ab', light: '#a5d1b8', deep: '#84b8a2' },
  front: () => flowers(-36, 320, 5, 14) + flowers(734, 330, 5, 14) + flowers(150, 382, 4, 12) + flowers(548, 382, 4, 12) + at(-42, 386, bench(), 1.6) + at(740, 390, lampPost(false), 1.9),
};

export const art: PlaceArt = {
  home: HOME,
  sky: () => skyBand('#bfe0f7', '#fdeee6') + cloud(222, 22, 0.56, 0.95) + cloud(470, 18, 0.46, 0.9) + cloud(728, 26, 0.7, 0.95) + cloud(-34, 24, 0.6, 0.9) + skyline(),
  ground: () =>
    slopes({ far: '#f3e9dc', middle: '#efe4d5', near: '#c3e2a8' }) +
    // the far bank, green
    path(`M${L} 70Q347 54 ${R} 70V80H${L}Z`, '#cfe6bd') +
    bridge() +
    rect(L, 95, R - L, 3, 0, '#e3d3c0') +
    // paving: a few long joints
    stroke(`M${L} 150H190M${L} 176H-20M170 200H212M660 158H${R}M676 212H${R}M676 236H${R}M250 262H316`, '#e2d5c4', 1.6) +
    park(-60, 196, 158, 48, 22) + park(296, 144, 188, 26, 13) + park(498, 146, 112, 56, 24) + park(236, 262, 76, 36, 16) + park(694, 142, 110, 60, 24) +
    ellipse(200, 374, 96, 10, '#d3ebbc') + ellipse(690, 380, 90, 9, '#d3ebbc') + ellipse(40, 296, 70, 7, '#d3ebbc') +
    // a path of stepping stones through the park on the left
    [[-40, 232], [-20, 224], [2, 226], [24, 234], [48, 236]].map(([x, y]) => ellipse(x as number, y as number, 7, 3, palette.wallLight)).join('') +
    flowers(390, 158, 4, 12) + flowers(240, 374, 5, 16) + flowers(272, 280, 5, 16) + flowers(-20, 300, 5, 16) + flowers(60, 212, 4, 10),
  water: () =>
    // a round basin in the park
    ellipse(0, 3, 51, 20.5, palette.slate, { opacity: 0.4 }) + ellipse(0, 0, 51, 20, palette.wallLight) + ellipse(0, -0.8, 47, 17.4, '#ece2d2') + ellipse(0, 1.2, 44, 15.4, palette.waterShade) + ellipse(0, 2.6, 44, 14, palette.water) +
    path('M-33 -1.4Q-20 -8 -4 -8.4Q-18 -5 -27 1.4Q-31 2 -33 -1.4Z', palette.waterLight) + rect(10, 9.4, 16, 2.4, 1.2, palette.waterLight, { opacity: 0.8 }),
  road: STREET,
  lawn: { top: '#cbe9b0', lip: '#a3cf88', light: '#dcf2c6' },
  props: [
    house('coral', 704, 122, 34, 42, 0.9), house('blue', 746, 130, 34, 54, 0.92, true), house('lilac', -44, 110, 34, 36, 0.92),
    house('cream', -46, 188, 34, 44, 0.92), house('rose', 12, 190, 32, 34, 0.92), house('lilac', 744, 240, 36, 48, 1.02), prop(-28, 344, SHOP, shop(), 1.14, halo(-8, -13, 7) + rect(-14.4, -18.4, 13.8, 10, 1.6, palette.windowLit)), house('cream', 744, 356, 38, 52, 1.12, true),
    tree('round', 'leaf', 84, 236, 0.86), tree('round', 'leaf', -58, 240, 0.8), tree('round', 'blossom', 318, 166, 0.5), tree('round', 'leaf', 462, 168, 0.5), tree('cloud', 'blossom', 710, 190, 0.7),
    prop(12, 224, BENCH, bench(), 0.9), prop(272, 290, BENCH, bench(), 0.9),
    lamp(56, 190, 0.8), lamp(170, 210, 0.86), lamp(706, 300, 0.95), lamp(300, 97, 0.62), lamp(470, 97, 0.62), lamp(660, 98, 0.62),
    shrub('leaf', 156, 380, 11), shrub('leaf', 684, 250, 8),
  ],
  start: (mode) => at(START.x, START.y, station(mode)),
  landmark: clockTower,
  life: [
    { x: 262, y: DECK, svg: at(0, 0, tram(), 0.84), box: { l: -25, r: 25, t: -26, b: 2 }, move: { kind: 'glide', dx: 370, dy: 0 }, seconds: 40 },
    {
      // a toy sailing boat on the basin
      x: 530, y: 178, box: { l: -9, r: 9, t: -15, b: 4 }, move: { kind: 'glide', dx: 40, dy: 1 }, seconds: 14,
      svg: ellipse(0, 2.4, 9, 1.4, palette.waterLight) + rect(-0.6, -14, 1.2, 13, 0.6, palette.woodShade) + path('M1 -13.6Q8 -8 8.4 -2.6H1Z', palette.gold) + path('M-1.2 -11Q-6 -7 -6.4 -2.6H-1.2Z', palette.paper) + path('M-8.6 -1.4H8.6Q7 2.8 4.4 2.8H-4.4Q-7 2.8 -8.6 -1.4Z', palette.p2),
    },
  ],
  wash: { dusk: DUSK_ON_SAND },
  picture: () =>
    rect(0, 0, 180, 120, 0, '#bfe0f7') + mapSun(160, 18) + cloud(116, 18, 0.5, 0.95) +
    [[0, 44, 26], [96, 40, 24], [124, 52, 22], [158, 40, 24]].map(([x, h, w], i) => rect(x as number, 92 - (h as number), w as number, h as number, 3, ['#d5d4ef', '#e3daf2'][i % 2] as string)).join('') +
    rect(0, 86, 180, 34, 0, PARK.top) + at(26, 93, townHouse('coral', 34, 40), 1) + at(148, 93, townHouse('blue', 36, 46, true), 1) + at(42, 16, clockTower('full'), 1.18) +
    rect(-4, 97, 188, 19, 0, STREET.kerb) + rect(-4, 99.5, 188, 14, 0, STREET.top) + [10, 50, 90, 130, 170].map((x) => rect(x - 9, 105.6, 18, 2.6, 1.3, palette.kerb)).join('') + at(96, 112, tram(), 1.3) + at(8, 99, bush('leaf', 9)),
};

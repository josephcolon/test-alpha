/** The snowy hills: a road down two long slopes, from the log cabin past the snow house, a cable car over the pines. */
import { ZONES } from '../../world/layout';
import { palette } from '../palette';
import { at, circle, cloud, ellipse, halo, n, path, rect, shadow, soft, sparkle, stroke, windowPane } from '../toy';
import type { HomeArt, PlaceArt, Prop, RoadTones } from './contract';
import { homeFence, L, mapSun, prop, R, skyBand, slopes } from './kit';

const START = ZONES.start;
const SNOW_ROAD: RoadTones = { lip: '#8583c0', kerb: '#ffffff', light: '#bcbbe8', top: '#a9a8dc' };
const SNOW = { white: '#fbfcff', shade: '#dbe4f6', blue: '#c5d3ee', deep: '#b3c4e6' } as const;
const ICE = { rim: '#ffffff', edge: '#9cc8ea', face: '#bfe0f6', light: '#e3f3fd' } as const;

/** A fir under fresh snow. */
const fir = (): string =>
  shadow(0, 0.4, 14, 2.8, 0.13) + rect(-2.6, -8, 5.2, 8, 2, palette.trunk) +
  soft('M0 -28L14 -8H-14Z', palette.leafTealShade, 5) + soft('M0 -38L11.4 -19H-11.4Z', palette.leafTeal, 5) + soft('M0 -47L8 -31H-8Z', palette.leafTeal, 5) +
  path('M-9.6 -30.4Q0 -56 9.6 -30.4Q5 -34 2 -30.6Q-3 -35 -9.6 -30.4Z', SNOW.white) + path('M-13.4 -18Q-9 -26 -3 -26Q-7 -19 -13.4 -18ZM13.4 -18Q10 -26 4 -27Q7 -19 13.4 -18Z', SNOW.white) + path('M-16.4 -7Q-12 -15 -5 -15Q-9 -7 -16.4 -7ZM16.4 -7Q12 -16 6 -16Q9 -8 16.4 -7Z', SNOW.white);
const FIR = { l: -17, r: 17, t: -51, b: 4 } as const;
const firs = (list: ReadonlyArray<readonly [number, number, number]>): Prop[] => list.map(([x, y, s]) => prop(x, y, FIR, fir(), s));

/** A snowman with a hat and a scarf. */
const snowman = (): string =>
  shadow(0, 0.4, 14, 2.8, 0.13) + stroke('M-10 -14L-19 -20M10 -14L19 -21M-16 -18L-20 -16', palette.woodShade, 1.8) +
  circle(0, -10, 11.4, SNOW.blue) + circle(-0.8, -10.8, 10.6, SNOW.white) + circle(0, -26, 8.4, SNOW.blue) + circle(-0.6, -26.6, 7.8, SNOW.white) +
  rect(3, -20, 4.6, 11, 2.2, palette.roofCoralShade) + rect(-8, -21.4, 16, 4.6, 2.3, palette.roofCoral) + circle(-3.4, -28, 1.2, palette.eye) + circle(3, -28, 1.2, palette.eye) + stroke('M-3 -23.4Q0 -21.8 3 -23.4', palette.eye, 1) +
  path('M-0.4 -27L7.6 -25L-0.4 -24Z', '#ffa85c') + rect(-7.4, -36, 14.8, 3.6, 1.8, palette.p2) + rect(-5, -43, 10, 8.4, 2.6, palette.p2) + rect(-5, -38.4, 10, 2.4, 0, palette.p2Soft) + circle(0, -7, 1.2, palette.slate) + circle(0, -12.4, 1.2, palette.slate);
const SNOWMAN = { l: -20, r: 20, t: -44, b: 3 } as const;

/** A penguin, standing. */
const penguin = (scarf: string): string =>
  ellipse(-3.6, -0.6, 3.2, 1.6, '#ffb35c') + ellipse(3.6, -0.6, 3.2, 1.6, '#ffb35c') + ellipse(-8, -10, 2.2, 6, palette.slateDeep, { transform: 'rotate(16 -8 -10)' }) + ellipse(8, -10, 2.2, 6, palette.slateDeep, { transform: 'rotate(-16 8 -10)' }) +
  rect(-8, -25, 16, 24.4, 8, palette.slateDeep) + ellipse(0, -8.6, 5.8, 7.8, palette.petalWhite) + ellipse(-2.6, -18.4, 3.4, 3.8, palette.petalWhite) + ellipse(2.6, -18.4, 3.4, 3.8, palette.petalWhite) +
  circle(-2.4, -18.8, 1.1, palette.eye) + circle(2.4, -18.8, 1.1, palette.eye) + path('M-2 -17H2L0 -14.6Z', '#ffb35c') + rect(-7.4, -14.6, 14.8, 3.2, 1.6, scarf);
const PENGUIN = { l: -11, r: 11, t: -26, b: 2 } as const;

/** A wooden sled with a red seat. */
const sled = (): string =>
  shadow(0, 0.5, 19, 2.4, 0.13) + stroke('M-16 -0.6H13Q20 -1 19 -8', palette.woodShade, 2.6) + [-10, 0, 10].map((x) => rect(x - 1, -8, 2.2, 8, 1, palette.woodShade)).join('') + rect(-15, -10.6, 31, 4.4, 2.2, palette.roofCoralShade) + rect(-15, -11.4, 31, 3.6, 1.8, palette.roofCoral);
const SLED = { l: -18, r: 21, t: -12, b: 3 } as const;

/** A log cabin with snow on its roof and a green ring on its door. Stands on y = 47. */
function cabin(mode: 'full' | 'lights'): string {
  if (mode === 'lights') return halo(28, 33, 7) + windowPane(21, 26, 14, 13, 3, true) + halo(82, 33, 6) + windowPane(76, 27, 12, 12, 3, true);
  return (
    shadow(50, 47.6, 50, 3.8, 0.14) +
    rect(70, 0, 10, 18, 2.4, palette.brick) + rect(68, -2.6, 14, 5, 2.5, SNOW.white) +
    rect(6, 18, 88, 29, 4, palette.woodShade) + [18, 25.2, 32.4, 39.6].map((y) => rect(4, y, 92, 6, 3, palette.wood)).join('') + [18, 25.2, 32.4, 39.6].map((y) => circle(5.4, y + 3, 1.7, '#f0d2b4') + circle(94.6, y + 3, 1.7, '#f0d2b4')).join('') +
    soft('M14 8H86L98 20H2Z', palette.roofTealShade, 4) + path('M13 4Q50 -1 87 4Q98 12 99 18Q92 24 86 18.6Q78 25 70 18.6Q60 25 50 18.6Q40 25 31 18.6Q23 24 15 18.6Q7 23 1 18Q3 10 13 4Z', SNOW.white) +
    path('M62 6Q76 4 85 6Q92 11 95 16Q88 19 84 16Q74 9 62 6Z', SNOW.shade) +
    windowPane(21, 26, 14, 13, 3, false) + windowPane(76, 27, 12, 12, 3, false) + rect(44.6, 24.6, 19.8, 22.4, 5, palette.wallLight) + rect(46, 26, 17, 21, 4, palette.door) + rect(55, 28, 6, 19, 2, palette.doorShade, { opacity: 0.5 }) + circle(58.6, 37, 1.4, palette.wallLight) +
    circle(54.6, 32, 4, palette.leafShade) + circle(54.6, 32, 1.8, palette.door) + circle(54.6, 35.4, 1.2, palette.roofCoralShade)
  );
}

/** A round house of snow blocks in a 60 x 70 box, a flag on top. */
function snowHouse(mode: 'full' | 'lights'): string {
  if (mode === 'lights') return halo(30, 58, 9) + path('M21 67V57A9 9 0 0 1 39 57V67Z', palette.windowLit);
  return (
    shadow(30, 67.4, 29, 3.8, 0.13) + rect(29, 12, 2.2, 20, 1.1, palette.woodShade) + path('M31 12.6Q42 10 49 16Q42 19 31 22Z', palette.gold) +
    path('M2 67Q1 29 30 29Q59 29 58 67Z', SNOW.deep) + path('M2 66Q2 29 29 29Q54 30 54 66Z', SNOW.white) +
    stroke('M8 46H52M4.6 57H55M22 30V45M38 30V45M14 47V56M46 47V56', SNOW.blue, 1.8) +
    path('M13 67V55A17 15 0 0 1 47 55V67Z', SNOW.blue) + path('M15 67V55A15 14 0 0 1 45 55V67Z', SNOW.shade) + path('M21 67V57A9 9 0 0 1 39 57V67Z', '#8b9ac9')
  );
}

/** The cable car's line: from the post on the left up to the mountain on the right. */
const CABLE = { x1: 206, y1: 70, x2: 640, y2: 61 } as const;
const onCable = (x: number): number => CABLE.y1 + ((CABLE.y2 - CABLE.y1) * (x - CABLE.x1)) / (CABLE.x2 - CABLE.x1);
/** A post for the cable, on (0, 0), its arm at -h. */
const post = (h: number): string =>
  shadow(0, 0.4, 8, 2, 0.13) + rect(-2.4, -h, 4.8, h + 0.6, 2.2, palette.slate) + rect(0.6, -h, 1.8, h, 0.9, palette.slateDeep, { opacity: 0.6 }) + rect(-8, -h - 2, 16, 4, 2, palette.slateDeep) + path(`M-8 ${-h - 1.6}Q0 ${-h - 7} 8 ${-h - 1.6}Z`, SNOW.white) + ellipse(0, 0, 7, 2.4, SNOW.white);
const car = (tone: string, deep: string): string =>
  rect(-1, 0, 2, 7, 1, palette.slateDeep) + rect(-5, -1.6, 10, 3.2, 1.6, palette.slateDeep) + rect(-12, 5.6, 24, 18, 5.5, deep) + rect(-12, 5.6, 24, 15.4, 5.5, tone) + rect(-9.4, 9.4, 8.4, 6.8, 2, palette.glassLight) + rect(1, 9.4, 8.4, 6.8, 2, palette.glassLight) + rect(-10, 4.4, 20, 3, 1.5, SNOW.white);
const CAR = { l: -13, r: 13, t: -3, b: 25 } as const;
const ride = (from: number, to: number, svg: string, seconds: number) =>
  ({ x: from, y: onCable(from), svg, box: CAR, move: { kind: 'glide', dx: to - from, dy: onCable(to) - onCable(from) }, seconds }) as const;

/** A mountain with a sunny side and a cap of snow. */
const peak = (x: number, top: number, w: number, foot = 78): string => {
  const [l, r] = [x - w, x + w];
  const k = 0.34;
  const y = top + (foot - top) * k;
  return (
    soft(`M${l} ${foot}L${x} ${top}L${r} ${foot}Z`, '#bfc6ea', 10) +
    soft(`M${l} ${foot}L${x} ${top}L${n(x - w * 0.2)} ${foot}Z`, '#d3d8f3', 10) +
    path(`M${n(x - w * k)} ${n(y)}L${x - 3} ${top - 4}Q${x} ${top - 6} ${x + 3} ${top - 4}L${n(x + w * k)} ${n(y)}Q${n(x + w * 0.2)} ${n(y + 5)} ${n(x + w * 0.1)} ${n(y - 1)}Q${x} ${n(y + 7)} ${n(x - w * 0.12)} ${n(y - 1)}Q${n(x - w * 0.24)} ${n(y + 5)} ${n(x - w * k)} ${n(y)}Z`, SNOW.white)
  );
};

/** A drift: a soft hump, long on its lee side. */
const drift = (x: number, y: number, w: number, h: number): string =>
  `M${x - w} ${y + h * 0.5}Q${n(x - w * 0.7)} ${y - h} ${n(x - w * 0.1)} ${y - h}Q${n(x + w * 0.5)} ${y - h} ${x + w} ${n(y + h * 0.6)}Q${n(x + w * 0.2)} ${n(y + h * 0.2)} ${n(x - w * 0.2)} ${n(y + h * 0.7)}Q${n(x - w * 0.6)} ${n(y + h * 1.1)} ${x - w} ${n(y + h * 0.5)}Z`;
/** The little station where the cable comes in under the mountain. Stands on y = 0. */
const topStation = (): string =>
  shadow(0, 0.4, 17, 2.4, 0.12) + rect(-13, -15, 26, 15, 3, palette.wood) + rect(-13, -4, 26, 4, 0, palette.woodShade) + rect(-8, -11.4, 9, 7, 2, palette.glassLight) + rect(4, -11, 5.6, 11, 2, palette.door) + path('M-18 -13Q-15 -19 0 -23Q15 -19 18 -13Q13 -9.6 8 -13Q3 -9.6 -3 -13Q-8 -9.6 -12 -13Q-15 -10.6 -18 -13Z', SNOW.white);

const HOME: HomeArt = {
  far: () =>
    peak(-34, 150, 84, 250) + peak(612, 168, 74, 250) + peak(724, 132, 104, 250) + peak(120, 178, 70, 250) +
    path(`M${L} 230Q0 210 90 224Q300 206 540 226Q650 208 ${R} 224V250H${L}Z`, SNOW.shade) +
    [[-46, 240, 1.1], [16, 238, 0.86], [122, 236, 0.9], [596, 238, 0.9], [626, 240, 1.1]].map(([x, y, s]) => at(x, y, fir(), s)).join(''),
  near: () => homeFence(SNOW.white) + at(672, 248, fir(), 2) + at(738, 250, fir(), 1.6),
  lawn: { base: '#cdd6ee', light: '#e4eaf8', deep: '#b7c2e2' },
  onRoofs: () =>
    // the tower, the gable, the chimney and the garage, and the gold ball on top again
    at(0, -4, path('M196 50Q200 50 202 54L225 74Q221 82 214 76Q207 84 199 77Q192 84 185 77Q178 82 171 76Q166 77 168 73L190 54Q192 50 196 50Z', SNOW.white) + path('M199 53L221 74Q216 77 212 72Q206 64 199 53Z', SNOW.shade)) +
    circle(196, 43, 6.2, palette.gold) + circle(194.2, 41, 2.1, palette.goldSoft) +
    at(0, -5, path('M326 111Q331 111 336 115L374 131Q371 139 362 133Q354 141 346 131Q340 126 334 125Q326 122 318 125Q311 126 306 131Q298 141 290 133Q281 139 278 131L316 115Q321 111 326 111Z', SNOW.white)) +
    rect(360.6, 96, 30.8, 9, 4.5, SNOW.white) +
    path('M396 112Q396 102 406 102H572Q582 102 582 112Q576 121 566 114Q556 122 542 114Q528 121 512 114Q496 122 480 114Q464 121 450 114Q434 122 420 114Q404 121 396 112Z', SNOW.white),
  front: () =>
    [[-30, 330, 60, 9], [724, 336, 60, 9], [60, 384, 70, 9], [634, 386, 70, 9]].map(([x, y, w, h]) => path(drift(x, y, w, h), SNOW.white, { opacity: 0.6 })).join('') +
    [[40, 330], [150, 372], [560, 368], [650, 322], [-40, 356]].map(([x, y]) => sparkle(x, y, 4.4, '#ffffff')).join('') +
    at(-42, 392, snowman(), 1.5) + at(736, 390, penguin(palette.roofCoral), 1.5),
};

export const art: PlaceArt = {
  home: HOME,
  sky: () =>
    skyBand('#b9d8f5', '#eef3fd') +
    cloud(222, 24, 0.6, 0.95) + cloud(470, 20, 0.5, 0.9) + cloud(728, 26, 0.7, 0.95) +
    peak(-40, 34, 66) + peak(180, 44, 58) + peak(410, 50, 60) + peak(540, 52, 60) + peak(690, 26, 92) + peak(52, 50, 60) +
    path('M-76 74Q10 54 130 68Q240 54 350 68Q470 56 560 68Q660 58 770 68V84H-76Z', SNOW.shade) +
    path('M130 68Q240 54 350 68Q250 62 190 72Z', SNOW.white),
  ground: () =>
    slopes({ far: '#eef3fd', middle: '#dfe8f8', near: '#cfddf3' }) +
    stroke(`M${CABLE.x1} ${CABLE.y1}L${CABLE.x2} ${CABLE.y2}`, palette.slateDeep, 1.5, { opacity: 0.8 }) +
    at(CABLE.x2 + 10, 81, topStation()) +
    // soft drifts, each with a bright brow
    [[-20, 150, 96, 12], [250, 90, 110, 9], [610, 96, 100, 9], [430, 196, 100, 9], [20, 212, 92, 12], [726, 246, 80, 13], [196, 372, 130, 13], [690, 380, 96, 10], [262, 282, 52, 10]]
      .map(([x, y, w, h]) => path(drift(x as number, (y as number) + 2.6, w as number, h as number), SNOW.blue, { opacity: 0.4 }) + path(drift(x as number, y as number, w as number, h as number), SNOW.white, { opacity: 0.75 }))
      .join('') +
    // two ski tracks curving away
    stroke('M-70 236Q10 262 70 226T112 156M-70 243Q16 270 78 230T120 158', SNOW.deep, 2, { opacity: 0.8 }) +
    stroke('M640 160Q700 170 716 206T776 262M632 164Q692 176 708 210T770 270', SNOW.deep, 2, { opacity: 0.8 }) +
    [[246, 268], [286, 290], [330, 186], [470, 174], [214, 380], [702, 156], [-30, 296], [150, 214], [420, 180], [660, 178]].map(([x, y]) => sparkle(x as number, y as number, 4.4, '#ffffff')).join(''),
  water: () =>
    // a frozen pond with skate marks
    ellipse(0, 2, 52, 21.5, SNOW.deep, { opacity: 0.7 }) + ellipse(0, 0, 51, 20.5, ICE.rim) + ellipse(0, 1.4, 45, 16, ICE.edge) + ellipse(0, 2.8, 45, 14.6, ICE.face) +
    stroke('M-34 3Q-14 -7 6 -2T34 -2M-24 10Q6 2 26 9M-10 -7Q4 -10 16 -8', ICE.light, 2.2),
  road: SNOW_ROAD,
  lawn: { top: '#e9f0fc', lip: SNOW.deep, light: '#ffffff' },
  onHouse: () =>
    // snow on the garage, the gable, the chimney and the tower, and on the bush
    path('M73 57Q73 49 80 49H115Q122.6 49 122.6 57Q117 61.6 112 56.6Q104 62 97 56.6Q90 62 84 56.6Q78 61 73 57Z', SNOW.white) +
    path('M61 9.6Q65 9.6 68 13L80 24.6Q78 30 73 25.6Q69 30 64.6 24.6Q60 31 55 25.6Q50 30 45 28Q42 28 42 26L55 13Q58 9.6 61 9.6Z', SNOW.white) +
    rect(69.6, 11.6, 17.4, 6.2, 3.1, SNOW.white) +
    path('M21 -1Q24 -1 26 3L33.6 17.6Q31 22 27 18Q23 23 18.6 18Q14 22 9.4 18.6Q8.4 18 9 16.6L16 3Q18 -1 21 -1Z', SNOW.white) +
    circle(21, -1.6, 3.6, palette.gold) + circle(19.9, -2.8, 1.3, palette.goldSoft) +
    path('M26 104.5Q24 97 33 97Q42 97 40 104.5Z', SNOW.white),
  props: [
    ...firs([[238, 98, 0.54], [330, 96, 0.52], [424, 101, 0.58], [452, 103, 0.5], [560, 106, 0.58], [700, 108, 0.78], [742, 128, 0.94], [-40, 104, 0.7], [-48, 182, 0.96], [20, 194, 0.84], [-34, 262, 1.08], [-52, 336, 1.16], [-30, 392, 1.2], [738, 206, 0.98], [762, 252, 1.08], [738, 340, 1.2], [764, 392, 1.2], [586, 194, 0.82], [608, 190, 0.6]]),
    prop(CABLE.x1, 98, { l: -9, r: 9, t: -36, b: 3 }, post(98 - CABLE.y1)), prop(520, 104, { l: -9, r: 9, t: -46, b: 3 }, post(104 - onCable(520))),
    prop(40, 238, SNOWMAN, snowman(), 1.05),
    prop(706, 214, SLED, sled(), 1), prop(330, 187, PENGUIN, penguin(palette.roofCoral), 0.86), prop(352, 193, PENGUIN, penguin(palette.gold), 0.7),
  ],
  start: (mode) => at(START.x, START.y, cabin(mode)),
  landmark: snowHouse,
  life: [
    ride(270, 480, car(palette.roofCoral, palette.roofCoralShade), 30),
    { x: 236, y: 172, svg: penguin(palette.p1), box: PENGUIN, move: { kind: 'glide', dx: 30, dy: 3 }, seconds: 5 },
  ],
  // Sun on snow is rose, not grey.
  wash: { golden: [[0, '#ffd9a8', 0.34], [0.16, '#ffb58c', 0.36], [0.28, '#ffcdb4', 0.24], [0.7, '#ffbfc0', 0.2], [1, '#f2a9c6', 0.22]] },
  picture: () =>
    rect(0, 0, 180, 120, 0, '#b9d8f5') + mapSun(20, 18) + peak(52, 26, 56, 80) + peak(128, 14, 70, 80) +
    stroke('M-4 52L184 22', palette.slateDeep, 1.6) + at(92, 36.6, car(palette.gold, palette.goldDeep), 1.1) +
    path('M0 78Q50 60 100 70Q146 78 180 66V120H0Z', '#e6eefb') + ellipse(60, 88, 44, 7, SNOW.white) + ellipse(140, 104, 38, 7, SNOW.white) +
    at(26, 98, fir(), 1.15) + at(154, 86, fir(), 0.86) + at(170, 110, fir(), 1.15) + at(82, 114, snowman(), 1.5) + at(128, 113, penguin(palette.roofCoral), 1.15),
};

/**
 * The arrival close-up: the same little house at warm dusk, with the tower's
 * stable arch on player one's side and the open garage on player two's side.
 * See index.ts for the conventions and toy.ts for the look.
 *
 * Layer order the anchors assume, bottom to top:
 *   arrivalSvg, arrivalLightsSvg (faded in), the treehouse, keepsakes, the truck, the blanket,
 *   the garage door, the unicorn, the crown, the roof stars.
 * Every sprite here is anchored bottom-centre.
 */
import { uid } from '../core/dom';
import type { CrownKind, UnicornLook } from '../core/types';
import { BLEED, FIELD, STAGE_VIEWBOX } from '../world/layout';
import { looseCrownSvg } from './characters';
import { palette } from './palette';
import {
  at,
  bush,
  circle,
  ellipse,
  fence,
  flipAbout,
  flowers,
  halo,
  path,
  rect,
  roundWindow,
  shadow,
  soft,
  stroke,
  svg,
  tint,
  TREES,
  windowPane,
} from './toy';

export interface ArrivalOpts {
  /** True when player one sits on the right: tower and garage swap sides. */
  mirrored: boolean;
}

/**
 * Anchor points for the arrival ritual, in field units, for the unmirrored
 * scene (player one's tower on the left, player two's garage on the right).
 * Use mirrorX() for the mirrored scene. Characters are 120 x 100 times
 * `scale`, anchored bottom-centre on groundY, and face the middle of the house.
 */
export const ARRIVAL = {
  groundY: 248,
  /** The truck drives in from the garage side and parks inside the opening. */
  truck: { from: { x: 626, y: 248 }, parked: { x: 489, y: 248 }, scale: 1.1 },
  /** The garage opening; the door sprite covers it when closed. */
  garage: { x: 414, y: 140, w: 150, h: 108 },
  /**
   * How far (units) the door slides down from its hidden position, which is
   * with its bottom edge on the top edge of the opening. Dropped, its bottom
   * edge rests just above the parked truck's eyes.
   */
  doorDrop: 40,
  /** Centre of the blanket: it lands over the parked truck's hood, tucked up to just under its eyes. */
  blanket: { from: { x: 448, y: 112 }, to: { x: 448, y: 220 } },
  unicorn: { from: { x: 68, y: 248 }, stable: { x: 196, y: 248 }, scale: 1.1 },
  /** Centre of the crown when it hangs on its peg, on the plaque beside the stable. */
  crownHook: { x: 288, y: 180 },
  /** The tree the players build in: its trunk, in the garden on player one's side. */
  tree: { x: 71, y: 252, scale: 0.76 },
  roofStars: [
    { x: 290, y: 96 },
    { x: 335, y: 82 },
    { x: 380, y: 76 },
    { x: 425, y: 82 },
    { x: 470, y: 96 },
  ],
  caption: { x: 347, y: 318 },
} as const;

export const mirrorX = (x: number, mirrored: boolean): number => (mirrored ? FIELD.w - x : x);

const L = -BLEED;
const R = FIELD.w + BLEED;
const G = ARRIVAL.groundY;
const OPEN = ARRIVAL.garage;
const HOOK = ARRIVAL.crownHook;
/** The tower is drawn around x = 204 and moved so its arch is centred on the stable anchor. */
const TOWER_DX = ARRIVAL.unicorn.stable.x - 204;
/** Left edge of the garage block. */
const GX = OPEN.x - 10;

/** Evening light: how far each part of the daytime drawing leans towards dusk. */
const EVENING = {
  house: ['#8672c8', 0.2],
  far: ['#7468c0', 0.46],
  trees: ['#7468c0', 0.36],
  ground: ['#6f66c0', 0.36],
} as const;
const evening = (markup: string, key: keyof typeof EVENING): string => tint(markup, EVENING[key][0], EVENING[key][1]);

const INSIDE = { stable: '#62588e', stableDeep: '#564c80', garage: '#5d577f', garageBack: '#6a648c', floor: '#7a7499' } as const;

/* Windows, shared by the unlit scene and the light layer. */
const DOOR_X = 335;
const windows = (lit: boolean): string =>
  roundWindow(204 + TOWER_DX, 122, 12, lit) + // tower
  roundWindow(326, 137, 8.4, lit) + // attic
  windowPane(367, 181, 28, 30, 6, lit) + // living room
  circle(DOOR_X, 207, 7.4, palette.wallLight) + // the front door's little window
  circle(DOOR_X, 207, 5.4, lit ? palette.windowLit : palette.glass) +
  (lit ? circle(DOOR_X, 207, 3, palette.windowLitCore) : '');

const ARCH_OUTER = `M162 ${G}V192A42 42 0 0 1 246 192V${G}Z`;
const ARCH_INNER = `M168 ${G}V192A36 36 0 0 1 240 192V${G}Z`;

/** A little lantern hanging on a short cord from (x, y). */
const lantern = (x: number, y: number, lit: boolean): string =>
  lit
    ? halo(x, y + 13, 7.5, 1.2) + rect(x - 4.2, y + 8, 8.4, 10.5, 3.4, palette.windowLit) + rect(x - 2.2, y + 10, 4.4, 6.5, 2, palette.windowLitCore)
    : rect(x - 0.8, y, 1.6, 7, 0.8, palette.slateLight) +
      rect(x - 5.2, y + 5.6, 10.4, 3.2, 1.6, palette.slateLight) +
      rect(x - 4.2, y + 8, 8.4, 10.5, 3.4, palette.lamp) +
      rect(x - 5.2, y + 17.6, 10.4, 3, 1.5, palette.slateLight);

function tower(): string {
  return (
    // wall
    rect(152, 94, 104, G - 94, 6, palette.wall) +
    path(`M243 94H250Q256 94 256 100V${G}H243Z`, palette.wallShade, { opacity: 0.7 }) +
    rect(152, G - 12, 104, 12, 0, palette.wallShade) +
    rect(158.5, 106, 6.5, 118, 3.25, palette.wallLight) +
    // cone roof and its gold ball
    soft('M204 54L263 98H145Z', palette.roofOrchidShade, 12) +
    soft('M204 52L261 94.6H147Z', palette.roofOrchid, 12) +
    soft('M199 61L167 88H183Z', palette.roofOrchidLight, 5.4) +
    circle(204, 43, 6.2, palette.gold) +
    circle(202.2, 41, 2.1, palette.goldSoft) +
    // the stable arch
    path(ARCH_OUTER, palette.wallLight)
  );
}

/** Inside the stable: deep and cosy, with straw on the floor. (Not tinted: already evening colours.) */
function stableInside(): string {
  return (
    path(ARCH_INNER, INSIDE.stable) +
    path(`M168 ${G}V214Q204 204 240 214V${G}Z`, INSIDE.stableDeep) +
    path(`M168 ${G}Q176 229 194 235Q204 226 218 233Q232 228 240 ${G}Z`, '#d9b877') +
    path(`M176 ${G}Q184 237 196 239Q190 243 186 ${G}Z`, '#c5a264', { opacity: 0.7 }) +
    path('M168 192A36 36 0 0 1 204 156V161A31 31 0 0 0 173 192Z', '#7d73a8', { opacity: 0.6 }) +
    lantern(186, 162, false)
  );
}

function mainBlock(): string {
  const x0 = 240;
  const x1 = GX + 6;
  const d = DOOR_X;
  return (
    // chimney (behind the roof)
    rect(366, 106, 20, 36, 4, palette.brick) +
    rect(376, 106, 10, 36, 4, palette.brickShade, { opacity: 0.5 }) +
    rect(362.6, 101.6, 26.8, 9.4, 4.7, palette.brickLight) +
    // wall
    rect(x0, 150, x1 - x0, G - 150, 0, palette.wall) +
    rect(x0, G - 12, x1 - x0, 12, 0, palette.wallShade) +
    // gable roof
    soft('M326 116L414 154H238Z', palette.roofCoralShade, 13) +
    soft('M326 114L412 150.6H240Z', palette.roofCoral, 13) +
    soft('M318 122L262 146H286Z', palette.roofCoralLight, 5.6) +
    // front door and step
    path(`M${d - 19} ${G}V203A19 19 0 0 1 ${d + 19} 203V${G}Z`, palette.wallLight) +
    path(`M${d - 14.6} ${G}V203A14.6 14.6 0 0 1 ${d + 14.6} 203V${G}Z`, palette.door) +
    path(`M${d} 188.4A14.6 14.6 0 0 1 ${d + 14.6} 203V${G}H${d}Z`, palette.doorShade, { opacity: 0.5 }) +
    circle(d + 9.4, 226, 2.4, palette.wallLight) +
    rect(d - 26, G - 5, 52, 8.6, 4.3, palette.brickLight) +
    // the crown's place: a little orchid plaque with a gold peg
    path(`M${HOOK.x - 19} ${HOOK.y + 23}V${HOOK.y - 3}A19 19 0 0 1 ${HOOK.x + 19} ${HOOK.y - 3}V${HOOK.y + 23}Q${HOOK.x + 19} ${HOOK.y + 27} ${HOOK.x + 15} ${HOOK.y + 27}H${HOOK.x - 15}Q${HOOK.x - 19} ${HOOK.y + 27} ${HOOK.x - 19} ${HOOK.y + 23}Z`, palette.p1) +
    path(`M${HOOK.x - 16} ${HOOK.y + 20.6}V${HOOK.y - 3}A16 16 0 0 1 ${HOOK.x + 16} ${HOOK.y - 3}V${HOOK.y + 20.6}Q${HOOK.x + 16} ${HOOK.y + 23.6} ${HOOK.x + 13} ${HOOK.y + 23.6}H${HOOK.x - 13}Q${HOOK.x - 16} ${HOOK.y + 23.6} ${HOOK.x - 16} ${HOOK.y + 20.6}Z`, palette.p1Soft) +
    path(`M${HOOK.x - 12.6} ${HOOK.y - 5}A12.6 12.6 0 0 1 ${HOOK.x - 2} ${HOOK.y - 15.4}Q${HOOK.x - 9} ${HOOK.y - 12} ${HOOK.x - 12.6} ${HOOK.y - 5}Z`, '#ffffff', { opacity: 0.8 }) +
    stroke(`M${HOOK.x} ${HOOK.y + 8}V${HOOK.y + 12.6}A3.6 3.6 0 0 0 ${HOOK.x + 7.2} ${HOOK.y + 12.6}`, palette.goldDeep, 2.8) +
    circle(HOOK.x, HOOK.y + 7, 3.8, palette.gold) +
    circle(HOOK.x - 1.1, HOOK.y + 5.9, 1.3, palette.goldSoft)
  );
}

function garage(): string {
  return (
    rect(GX, 124, OPEN.w + 20, G - 124, 6, palette.wall) +
    rect(GX, G - 12, OPEN.w + 20, 12, 0, palette.wallShade) +
    // opening frame
    rect(OPEN.x - 4.4, OPEN.y - 4.4, OPEN.w + 8.8, OPEN.h + 4.4, 9, palette.wallLight) +
    // flat roof slab
    rect(GX - 9, 110, OPEN.w + 38, 19, 9.5, palette.roofTealShade) +
    rect(GX - 9, 110, OPEN.w + 38, 14.4, 7.2, palette.roofTeal) +
    rect(GX + 2, 112.6, 74, 4, 2, palette.roofTealLight)
  );
}

/** Inside the garage: a back wall, a shelf, a spare tyre. (Not tinted.) */
function garageInside(): string {
  return (
    rect(OPEN.x, OPEN.y, OPEN.w, OPEN.h, 5, INSIDE.garage) +
    rect(OPEN.x + 9, OPEN.y + 10, OPEN.w - 18, OPEN.h - 22, 5, INSIDE.garageBack) +
    rect(OPEN.x, G - 12, OPEN.w, 12, 0, INSIDE.floor) +
    // shelf with two boxes
    rect(OPEN.x + 16, OPEN.y + 38, 46, 4, 2, '#8d86ad') +
    rect(OPEN.x + 20, OPEN.y + 25, 15, 13, 3, '#a79fc6') +
    rect(OPEN.x + 39, OPEN.y + 29, 18, 9, 3, '#9a92bd') +
    // spare tyre on the wall
    circle(OPEN.x + 116, OPEN.y + 36, 12, '#4f4a70') +
    circle(OPEN.x + 116, OPEN.y + 36, 5.6, INSIDE.garageBack)
  );
}

/** Things beside and behind the house. */
function backdrop(): string {
  return (
    evening(
      // far hills behind the house
      path(`M${L} 232Q-10 196 90 214Q170 196 250 222Q420 190 540 216Q640 196 ${R} 220V${G + 2}H${L}Z`, palette.hillFar) +
        path('M90 214Q170 196 250 222Q170 208 120 222Z', palette.hillFarLight) +
        at(120, 232, TREES.cone('teal'), 1.1) +
        at(604, 230, TREES.cone('teal'), 1.2) +
        at(-30, 236, TREES.round('leaf'), 1.2) +
        at(730, 236, TREES.cone('teal'), 1.3),
      'far',
    ) +
    evening(
      at(L, G - 3, fence(4, 108, 0, 12.4), 1.7) +
        at(588, G - 3, fence(0, 106, 0, 12.4), 1.7) +
        at(662, G - 2, TREES.round('leaf'), 1.9),
      'trees',
    )
  );
}

/** Evening lawn colours, picked by hand so the grass stays green under the pink sky. */
const LAWN = { base: '#93c4ab', light: '#a5d1b8', deep: '#84b8a2', path: '#d3cbe8', pathLip: '#aaa1d2' } as const;

function ground(): string {
  return (
    rect(L, G - 2, R - L, FIELD.h - G + 2, 0, LAWN.base) +
    path(`M${L} 330Q180 312 347 322Q520 332 ${R} 316V${FIELD.h}H${L}Z`, LAWN.deep, { opacity: 0.55 }) +
    // soft light patches on the lawn
    ellipse(120, 286, 110, 10, LAWN.light, { opacity: 0.8 }) +
    ellipse(590, 290, 110, 10, LAWN.light, { opacity: 0.8 }) +
    ellipse(-30, 350, 50, 8, LAWN.light, { opacity: 0.6 }) +
    ellipse(724, 352, 50, 8, LAWN.light, { opacity: 0.6 }) +
    // a pale path from the terrace towards us, and the terrace where everyone stands
    path(`M306 ${G + 14}Q318 300 262 ${FIELD.h}H432Q376 300 388 ${G + 14}Z`, LAWN.path, { opacity: 0.6 }) +
    rect(116, G - 6.4, 488, 27, 13.5, LAWN.pathLip, { opacity: 0.7 }) +
    rect(116, G - 9, 488, 26, 13, LAWN.path) +
    rect(140, G - 5.6, 110, 3.4, 1.7, '#e6e0f4', { opacity: 0.8 }) +
    evening(flowers(-36, 320, 5, 14) + flowers(734, 330, 5, 14) + flowers(150, 378, 4, 12) + flowers(548, 376, 4, 12) + at(-46, 392, bush('teal', 16)) + at(742, 394, bush('leaf', 16)), 'trees')
  );
}

function duskSky(id: string): string {
  const stars: Array<[number, number, number]> = [
    [-50, 30, 1.6],
    [-14, 70, 1.2],
    [60, 84, 1.2],
    [112, 64, 1.5],
    [232, 20, 1.3],
    [246, 62, 1.1],
    [452, 62, 1.2],
    [498, 86, 1.4],
    [560, 70, 1.1],
    [640, 88, 1.5],
    [716, 28, 1.6],
    [744, 76, 1.2],
  ];
  const duskCloud = (x: number, y: number, s: number): string =>
    at(x, y, rect(-30, -8, 60, 14, 7, '#c9a0d6') + circle(-10, -9, 9, '#c9a0d6') + circle(6, -12, 11, '#c9a0d6') + rect(-24, 1, 48, 4, 2, '#e9b4c4'), s, { opacity: 0.55 });
  return (
    `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6660b8"/><stop offset="0.36" stop-color="#9c7fcb"/><stop offset="0.68" stop-color="#e9a3bb"/><stop offset="1" stop-color="#ffd2ac"/></linearGradient></defs>` +
    rect(L, 0, R - L, G + 2, 0, `url(#${id})`) +
    stars.map(([x, y, r]) => circle(x, y, r, '#fff6d8', { opacity: 0.85 })).join('') +
    // a pale moon low in the open sky over the garage, well below the HUD band so it never reads as a sixth rail star
    circle(628, 84, 14, '#fff6d8', { opacity: 0.95 }) +
    circle(634.500, 80, 11.500, '#9a7cc9', { opacity: 0.6 }) +
    duskCloud(84, 128, 1.1) +
    duskCloud(616, 138, 1.2) +
    duskCloud(-30, 168, 0.9)
  );
}

/** The static dusk close-up of the house: tower and stable on player one's side, open garage on player two's side. */
export function arrivalSvg(opts: ArrivalOpts): string {
  const scene =
    duskSky(uid('rharr')) +
    backdrop() +
    ground() +
    shadow(354, G + 1, 222, 5, 0.12) +
    evening(mainBlock(), 'house') +
    evening(garage(), 'house') +
    garageInside() +
    at(TOWER_DX, 0, evening(tower(), 'house') + stableInside()) +
    evening(windows(false), 'house');
  return svg(STAGE_VIEWBOX, flipAbout(FIELD.w / 2, scene, opts.mirrored), { className: 'rh-arrival', fit: 'slice' });
}

/** Warm window glow overlay for the arrival scene. */
export function arrivalLightsSvg(opts: ArrivalOpts): string {
  const glow = palette.glow;
  const sx = ARRIVAL.unicorn.stable.x;
  const scene =
    // light pooling on the terrace
    ellipse(sx, G + 5, 44, 6, glow, { opacity: 0.3 }) +
    ellipse(DOOR_X, G + 5, 26, 4.6, glow, { opacity: 0.22 }) +
    ellipse(OPEN.x + OPEN.w / 2, G + 5, 70, 6, glow, { opacity: 0.2 }) +
    // the stable and the garage glow from inside
    at(
      TOWER_DX,
      0,
      path(ARCH_INNER, '#ffcf82', { opacity: 0.34 }) + path(`M178 ${G}V196A26 26 0 0 1 230 196V${G}Z`, '#ffe2a6', { opacity: 0.22 }) + lantern(186, 162, true),
    ) +
    rect(OPEN.x, OPEN.y, OPEN.w, OPEN.h, 5, '#ffcf82', { opacity: 0.2 }) +
    rect(OPEN.x + 22, OPEN.y + 14, OPEN.w - 44, OPEN.h - 14, 18, '#ffe2a6', { opacity: 0.14 }) +
    halo(sx, 122, 13) +
    halo(326, 137, 9) +
    halo(381, 196, 15) +
    halo(DOOR_X, 207, 6) +
    windows(true);
  return svg(STAGE_VIEWBOX, flipAbout(FIELD.w / 2, scene, opts.mirrored), { className: 'rh-arrival-lights', fit: 'slice' });
}

export const GARAGE_DOOR = { w: OPEN.w, h: OPEN.h } as const;
/** The garage door panel (a sprite that slides down over the opening). Its lowest part is what shows when it rests like an eyelid. */
export function garageDoorSvg(): string {
  const w = GARAGE_DOOR.w;
  const h = GARAGE_DOOR.h;
  let slats = '';
  for (let y = 10; y < h - 44; y += 15) slats += rect(8, y, w - 16, 3.4, 1.7, palette.garageDoorLight, { opacity: 0.85 });
  let panes = '';
  for (let i = 0; i < 4; i += 1) {
    const x = 13 + i * 32.6;
    panes += rect(x, h - 34, 26, 15, 5, palette.garageDoorLight) + rect(x + 2.6, h - 31.6, 20.8, 10.2, 3.4, palette.glassLight) + path(`M${x + 2.6} ${h - 21.4}V${h - 28.2}Q${x + 2.6} ${h - 31.6} ${x + 6} ${h - 31.6}H${x + 14}Z`, '#ffffff', { opacity: 0.7 });
  }
  return svg(
    `0 0 ${w} ${h}`,
    tint(
      rect(0, 0, w, h, 5, palette.garageDoor) +
        slats +
        panes +
        // the chunky bottom lip and a handle
        path(`M0 ${h - 12}H${w}V${h - 5}Q${w} ${h} ${w - 5} ${h}H5Q0 ${h} 0 ${h - 5}Z`, palette.garageDoorShade) +
        rect(w / 2 - 13, h - 9.6, 26, 5, 2.5, palette.wallLight),
      EVENING.house[0],
      0.12,
    ),
    { className: 'rh-garage-door' },
  );
}

export const BLANKET = { w: 62, h: 40 } as const;
/** A cosy quilt, draped: soft patchwork squares with a turned-down top edge. */
export function blanketSvg(): string {
  const a = '#f7a8cf';
  const b = '#fbc4dd';
  const deep = '#e587b4';
  // The quilt body, a little wavy along the bottom like draped cloth.
  const body = 'M5 9Q4 4.6 9 4.6H53Q58 4.6 57 9L59.6 31Q60.4 37.6 54 36.6Q48 34.4 42.6 36.6Q36.6 39 31 36.6Q25.4 34.4 19.4 36.6Q14 38.8 8 36.6Q1.6 37.6 2.4 31Z';
  let patches = '';
  const cols = [6, 19.4, 31, 42.6];
  for (let r = 0; r < 2; r += 1) {
    for (let i = 0; i < 4; i += 1) {
      if ((r + i) % 2 === 0) continue;
      const x = cols[i] as number;
      patches += rect(x + 0.8, 12.4 + r * 11.6, 11.4, 10.4, 3, b);
    }
  }
  return svg(
    `0 0 ${BLANKET.w} ${BLANKET.h}`,
    path(body, deep, { transform: 'translate(0 1.8)' }) +
      path(body, a) +
      patches +
      // quilting dots where the squares meet
      [19.4, 31, 42.6].map((x) => circle(x, 23.4, 1.3, deep, { opacity: 0.7 })).join('') +
      // the turned-down edge
      rect(2.6, 2, 56.8, 9.6, 4.8, palette.wallLight) +
      rect(2.6, 8, 56.8, 3.6, 1.8, palette.wallShade, { opacity: 0.7 }) +
      path('M31 10.4C26.4 7.4 28 3.4 31 5.6C34 3.4 35.6 7.4 31 10.4Z', a),
    { className: 'rh-blanket' },
  );
}

/** The loose crown fills its box edge to edge, so a sprite as wide as the crown on a unicorn's head matches it exactly. */
export const CROWN = { w: 40, h: 30 } as const;
/** A crown on its own (for flying to the hook). 'default' is the look's own little crown. */
export function crownSvg(kind: CrownKind | 'default', look: UnicornLook = 'blossom'): string {
  return looseCrownSvg(kind, look);
}

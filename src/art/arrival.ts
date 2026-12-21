/**
 * The arrival close-up: the same little house at warm dusk, with the tower's
 * stable arch on player one's side and the open garage on player two's side.
 * See index.ts for the conventions and toy.ts for the look.
 *
 * Layer order the anchors assume, bottom to top:
 *   arrivalSvg, arrivalLightsSvg (faded in), keepsakes, the truck, the blanket,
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
  truck: { from: { x: 626, y: 248 }, parked: { x: 481, y: 248 }, scale: 1.1 },
  /** The garage opening; the door sprite covers it when closed. */
  garage: { x: 406, y: 140, w: 150, h: 108 },
  /**
   * How far (units) the door slides down from its hidden position, which is
   * with its bottom edge on the top edge of the opening. Dropped, its bottom
   * edge rests just above the parked truck's eyes.
   */
  doorDrop: 40,
  /** The blanket lands over the parked truck's hood, tucked up to just under its eyes. */
  blanket: { from: { x: 440, y: 118 }, to: { x: 440, y: 239 } },
  unicorn: { from: { x: 68, y: 248 }, stable: { x: 204, y: 248 }, scale: 1.1 },
  /** The gold peg on the wall beside the stable; the crown sprite sits on it. */
  crownHook: { x: 282, y: 182 },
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
const windows = (lit: boolean): string =>
  roundWindow(204, 122, 12, lit) + // tower
  roundWindow(325, 137, 8.4, lit) + // attic
  windowPane(356, 180, 34, 32, 6, lit) + // living room
  circle(330, 207, 7.4, palette.wallLight) + // the front door's little window
  circle(330, 207, 5.4, lit ? palette.windowLit : palette.glass) +
  (lit ? circle(330, 207, 3, palette.windowLitCore) : '');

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
    path(`M236 94H250Q256 94 256 100V${G}H242Q246 170 236 94Z`, palette.wallShade) +
    rect(152, G - 12, 104, 12, 0, palette.wallShade) +
    rect(158.5, 106, 6.5, 118, 3.25, palette.wallLight) +
    // cone roof and its gold ball
    soft('M204 46L263 98H145Z', palette.roofOrchidShade, 12) +
    soft('M204 44L261 94.6H147Z', palette.roofOrchid, 12) +
    soft('M199 54L165 87H182Z', palette.roofOrchidLight, 5.4) +
    circle(204, 34.6, 6.6, palette.gold) +
    circle(202, 32.4, 2.3, palette.goldSoft) +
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
  return (
    // chimney (behind the roof)
    rect(364, 106, 20, 36, 4, palette.brick) +
    rect(374, 106, 10, 36, 4, palette.brickShade, { opacity: 0.5 }) +
    rect(360.6, 101.6, 26.8, 9.4, 4.7, palette.brickLight) +
    // wall
    rect(248, 150, 154, G - 150, 0, palette.wall) +
    rect(248, G - 12, 154, 12, 0, palette.wallShade) +
    path(`M384 150H402V${G}H392Q392 180 384 150Z`, palette.wallShade, { opacity: 0.55 }) +
    // gable roof
    soft('M325 116L410 154H240Z', palette.roofCoralShade, 13) +
    soft('M325 114L408 150.6H242Z', palette.roofCoral, 13) +
    soft('M317 122L262 146H286Z', palette.roofCoralLight, 5.6) +
    // front door, step and porch lamp
    path(`M311 ${G}V203A19 19 0 0 1 349 203V${G}Z`, palette.wallLight) +
    path(`M315.4 ${G}V203A14.6 14.6 0 0 1 344.6 203V${G}Z`, palette.door) +
    path(`M330 188.4A14.6 14.6 0 0 1 344.6 203V${G}H330Z`, palette.doorShade, { opacity: 0.5 }) +
    circle(339.4, 226, 2.4, palette.wallLight) +
    rect(304, G - 5, 52, 8.6, 4.3, palette.brickLight) +
    // the crown's place: a little wooden plaque with a gold peg
    rect(HOOK.x - 17, HOOK.y - 25, 34, 40, 9, palette.woodShade) +
    rect(HOOK.x - 17, HOOK.y - 27, 34, 39.4, 9, palette.wood) +
    rect(HOOK.x - 12, HOOK.y - 23, 14, 3.2, 1.6, '#f0d2b4') +
    rect(HOOK.x - 9, HOOK.y - 1.6, 18, 4.6, 2.3, palette.woodShade) +
    stroke(`M${HOOK.x} ${HOOK.y + 1}V${HOOK.y + 5}A3.4 3.4 0 0 0 ${HOOK.x + 6.8} ${HOOK.y + 5}`, palette.goldDeep, 2.6) +
    circle(HOOK.x, HOOK.y - 0.4, 3.6, palette.gold) +
    circle(HOOK.x - 1, HOOK.y - 1.4, 1.2, palette.goldSoft)
  );
}

function garage(): string {
  return (
    rect(396, 124, 170, G - 124, 6, palette.wall) +
    rect(396, G - 12, 170, 12, 0, palette.wallShade) +
    // opening frame
    rect(OPEN.x - 4.4, OPEN.y - 4.4, OPEN.w + 8.8, OPEN.h + 4.4, 9, palette.wallLight) +
    // flat roof slab
    rect(387, 110, 188, 19, 9.5, palette.roofTealShade) +
    rect(387, 110, 188, 14.4, 7.2, palette.roofTeal) +
    rect(398, 112.6, 74, 4, 2, palette.roofTealLight)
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
        at(40, G - 2, TREES.cloud('blossom'), 1.75) +
        at(662, G - 2, TREES.round('leaf'), 1.9),
      'trees',
    )
  );
}

function ground(): string {
  return evening(
    rect(L, G - 2, R - L, FIELD.h - G + 2, 0, palette.meadowC) +
      // a pale terrace in front of the house, where everyone stands
      rect(128, G - 7, 462, 30, 15, palette.roadLip, { opacity: 0.35 }) +
      rect(128, G - 9, 462, 28, 14, palette.roadLight) +
      rect(150, G - 5.4, 120, 3.6, 1.8, palette.kerb, { opacity: 0.7 }) +
      // soft light patches on the lawn, kept out of the way of the buttons and the caption
      ellipse(347, 300, 150, 12, palette.meadowCLight, { opacity: 0.8 }) +
      ellipse(-20, 290, 60, 9, palette.meadowCLight, { opacity: 0.8 }) +
      ellipse(712, 296, 60, 9, palette.meadowCLight, { opacity: 0.8 }) +
      ellipse(347, 382, 200, 9, palette.meadowB, { opacity: 0.6 }) +
      flowers(-36, 330, 5, 14) +
      flowers(734, 340, 5, 14) +
      flowers(230, 380, 4, 12) +
      flowers(470, 378, 4, 12) +
      at(-46, 392, bush('teal', 16)) +
      at(742, 394, bush('leaf', 16)),
    'ground',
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
    // a pale moon in the gap between the star rail and the banner
    circle(471, 34, 11, '#fff6d8', { opacity: 0.95 }) +
    circle(476, 31, 9, '#8f74c6', { opacity: 0.55 }) +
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
    evening(mainBlock(), 'house') +
    evening(garage(), 'house') +
    garageInside() +
    evening(tower(), 'house') +
    stableInside() +
    evening(windows(false) + lantern(330, 166, false), 'house') +
    shadow(359, G + 1.5, 214, 5, 0.1);
  return svg(STAGE_VIEWBOX, flipAbout(FIELD.w / 2, scene, opts.mirrored), { className: 'rh-arrival', fit: 'slice' });
}

/** Warm window glow overlay for the arrival scene. */
export function arrivalLightsSvg(opts: ArrivalOpts): string {
  const glow = palette.glow;
  const scene =
    // light pooling on the terrace
    ellipse(204, G + 6, 46, 7, glow, { opacity: 0.3 }) +
    ellipse(330, G + 7, 30, 5.6, glow, { opacity: 0.26 }) +
    ellipse(373, G + 4, 24, 4.4, glow, { opacity: 0.16 }) +
    ellipse(OPEN.x + OPEN.w / 2, G + 6, 70, 7, glow, { opacity: 0.2 }) +
    // the stable and the garage glow from inside
    path(ARCH_INNER, '#ffcf82', { opacity: 0.34 }) +
    path(`M178 ${G}V196A26 26 0 0 1 230 196V${G}Z`, '#ffe2a6', { opacity: 0.22 }) +
    rect(OPEN.x, OPEN.y, OPEN.w, OPEN.h, 5, '#ffcf82', { opacity: 0.2 }) +
    rect(OPEN.x + 22, OPEN.y + 14, OPEN.w - 44, OPEN.h - 14, 18, '#ffe2a6', { opacity: 0.14 }) +
    lantern(186, 162, true) +
    lantern(330, 166, true) +
    halo(204, 122, 13) +
    halo(325, 137, 9) +
    halo(373, 196, 19) +
    halo(330, 207, 6) +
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
      soft('M26.4 6.4L28.4 4.6L31 6.6L33.6 4.6L35.6 6.4L31 10Z', a, 0.8),
    { className: 'rh-blanket' },
  );
}

/** The loose crown is the same size as the crown on a unicorn's head at the arrival scale. */
export const CROWN = { w: 24, h: 18 } as const;
/** A crown on its own (for flying to the hook). 'default' is the look's own little crown. */
export function crownSvg(kind: CrownKind | 'default', look: UnicornLook = 'blossom'): string {
  return looseCrownSvg(kind, look);
}

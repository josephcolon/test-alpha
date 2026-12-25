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
import type { PlaceId, Who } from '../core/types';
import { BLEED, FIELD, STAGE_VIEWBOX, ZONES } from '../world/layout';
import { placeOf } from '../world/places';
import { ownerTones, palette } from './palette';
import { placeArt } from './places';
import type { Box, WashStop } from './places/contract';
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
  place: PlaceId;
  /** The valley's two starts; other places have one of their own. */
  start: 'school' | 'park';
  /** True when player one sits on the right: the little house is drawn mirrored. */
  mirrored: boolean;
}

const L = -BLEED;
const R = FIELD.w + BLEED;
const ROAD_WIDTH = 34;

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

const placeHouse = (mode: 'full' | 'lights', mirrored: boolean, extra = ''): string =>
  flipAbout(BOARD_HOUSE.cx, at(BOARD_HOUSE.x, BOARD_HOUSE.y, house(mode) + extra, BOARD_HOUSE.s), mirrored);

/* ------------------------------------------------------------------ */
/* Sky, meadow, road, yard                                             */
/* ------------------------------------------------------------------ */

/** The road ribbon: soft shadow, darker lip, pale kerb, then the top face with a lighter upper rim. */
function road(place: PlaceId): string {
  const c = placeArt(place).road;
  const d = placeOf(place).road.ribbonD;
  const ribbon = (colour: string, width: number, dy = 0, opacity: number | null = null): string =>
    stroke(d, colour, width, { transform: dy ? `translate(0 ${n(dy)})` : null, opacity });
  return (
    ribbon(palette.shadow, ROAD_WIDTH + 8, 7.5, 0.1) +
    ribbon(c.lip, ROAD_WIDTH + 5, 4.4) +
    ribbon(c.kerb, ROAD_WIDTH + 5) +
    ribbon(c.light, ROAD_WIDTH) +
    ribbon(c.top, ROAD_WIDTH - 2.6, 1.3)
  );
}

const YARD = ZONES.yard;
/** The lamp post between the house and the yard. */
export const YARD_LAMP = { x: YARD.x - 2, y: YARD.y + 124, s: 0.82 } as const;

function yard(place: PlaceId): string {
  const x = YARD.x + 2;
  const w = YARD.w - 4;
  const own = placeArt(place).lawn;
  const c = own ?? { top: palette.lawn, lip: palette.lawnShade, light: palette.meadowALight };
  const grows = own
    ? ''
    : flowers(x + 92, YARD.y + 104, 5, 10) + flowers(x + 18, YARD.y + 40, 3, 7) + at(x + w - 13, YARD.y + 40, bush('leaf', 9));
  return (
    rect(x, YARD.y + 13, w, 104, 28, c.lip) +
    rect(x, YARD.y + 10, w, 104, 28, c.top) +
    ellipse(x + 44, YARD.y + 42, 34, 8, c.light, { opacity: 0.8 }) +
    fence(x + 12, x + w - 12, YARD.y + 18, (w - 24) / 8) +
    // stepping stones from the house into the yard
    ellipse(x - 5, YARD.y + 104, 6, 3, palette.fence) +
    ellipse(x + 10, YARD.y + 98, 5.4, 2.7, palette.fence) +
    ellipse(x + 26, YARD.y + 90, 5, 2.5, palette.fence) +
    grows
  );
}

/** Where a place's own scenery stands, in field units: what is put on the meadow during a trip (the flag hill) keeps clear of it. */
export function sceneryBoxes(id: PlaceId): Box[] {
  const { water, landmark: m } = placeOf(id);
  return [
    ...placeArt(id).props.map((p) => p.box),
    { l: water.x - 50, r: water.x + 50, t: water.y - 20, b: water.y + 21.5 },
    { l: m.x, r: m.x + m.w, t: m.y, b: m.y + m.h },
  ];
}

/**
 * The static board: sky, ground, water, road, yard, scenery, landmark, start
 * and the unlit house. No pads, stars or characters. The road, the yard and
 * the house are drawn here; everything else comes from src/art/places/<id>.ts.
 */
export function boardSvg(opts: BoardOpts): string {
  const place = placeOf(opts.place);
  const art = placeArt(opts.place);
  const m = place.landmark;
  // Far to near, the landmark among the rest by the line it stands on.
  const standing = [...art.props.map((p) => ({ y: p.y, svg: p.svg })), { y: m.y + m.h, svg: at(m.x, m.y, art.landmark('full')) }].sort((a, b) => a.y - b.y);
  const body =
    art.sky() +
    art.ground() +
    at(place.water.x, place.water.y, art.water()) +
    road(opts.place) +
    yard(opts.place) +
    standing.map((p) => p.svg).join('') +
    art.start('full', opts.start) +
    placeHouse('full', opts.mirrored, art.onHouse?.()) +
    at(YARD_LAMP.x, YARD_LAMP.y, lampPost(false), YARD_LAMP.s);
  return svg(STAGE_VIEWBOX, body, { className: `rh-board rh-board-${opts.place} rh-board-${opts.start}`, fit: 'slice' });
}

/** Overlay with only the warm lit windows and lamps of the board (shown near dusk). */
export function boardLightsSvg(opts: BoardOpts): string {
  const m = placeOf(opts.place).landmark;
  const art = placeArt(opts.place);
  const body =
    art.props.map((p) => p.lights ?? '').join('') +
    art.start('lights', opts.start) +
    at(m.x, m.y, art.landmark('lights')) +
    placeHouse('lights', opts.mirrored) +
    at(YARD_LAMP.x, YARD_LAMP.y, lampPost(true), YARD_LAMP.s);
  return svg(STAGE_VIEWBOX, body, { className: 'rh-board-lights', fit: 'slice' });
}

/* ------------------------------------------------------------------ */
/* Time of day                                                         */
/* ------------------------------------------------------------------ */

/**
 * The washes are tuned so greens never turn olive: the warm colours stay in
 * the sky band and on the horizon, and the meadow below is veiled with lilac
 * and periwinkle, which turns it sage and teal instead.
 */
const WASH: Record<'golden' | 'dusk', readonly WashStop[]> = {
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

/** A translucent full-stage wash for time of day (a place may bring its own). Stack over the board and fade with opacity. */
export function todLayerSvg(which: 'golden' | 'dusk', place: PlaceId = 'valley'): string {
  const id = uid('rhtod');
  const stops = (placeArt(place).wash?.[which] ?? WASH[which])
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

/** Room for the hill that was made at a stop (scenes/yard.ts draws it). Anchor bottom-centre. */
export const FLAG_HILL = { w: 60, h: 52.8 } as const;

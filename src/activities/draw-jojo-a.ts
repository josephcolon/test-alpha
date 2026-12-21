/**
 * Pieces for two player two activities, Color garage and Find your name.
 *
 * Two halves, both pure (no DOM), so the unit tests can import this file:
 *   1. Round planning: which colours, which plates. Only the rng decides.
 *   2. Drawings: SVG markup strings in the game's soft toy look (chunky
 *      rounded pieces, a lighter patch up top, a darker lip below, soft plum
 *      shadows, no outlines, no filters or masks).
 */
import { paint, palette } from '../art';
import { BASE_CURRICULUM } from '../content/curriculum';
import { esc } from '../core/dom';
import type { Rng } from '../core/rng';
import type { Curriculum } from '../core/types';

/* ================================================================== */
/* 1. Round planning                                                   */
/* ================================================================== */

/* ---------- Color garage ---------- */

/** The colour wheel, in order. Neighbours on it are the "nearer" colours. */
export const COLOR_WHEEL = ['red', 'orange', 'yellow', 'green', 'blue', 'purple'] as const;
export type GarageColor = (typeof COLOR_WHEEL)[number];

/** Steps apart on the colour wheel (0..3). */
export function wheelDistance(a: GarageColor, b: GarageColor): number {
  const d = Math.abs(COLOR_WHEEL.indexOf(a) - COLOR_WHEEL.indexOf(b));
  return Math.min(d, COLOR_WHEEL.length - d);
}

/**
 * Pairs that the most common colour blindness (red-green) can make look
 * alike although they sit apart on the wheel. Never offered together where
 * the colours are meant to be very different.
 */
const CONFUSABLE: ReadonlyArray<[GarageColor, GarageColor]> = [
  ['red', 'green'],
  ['orange', 'green'],
];
export const confusable = (a: GarageColor, b: GarageColor): boolean =>
  CONFUSABLE.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

/** The curriculum's colours that this activity can paint, in wheel order (the whole wheel if fewer than two). */
export function garageColors(c: Curriculum): GarageColor[] {
  const wanted = new Set(c.playerTwo.colors.map((s) => s.trim().toLowerCase()));
  const usable = COLOR_WHEEL.filter((k) => wanted.has(k));
  return usable.length >= 2 ? usable : [...COLOR_WHEEL];
}

export interface GarageRound {
  /** The car's colour: the one right door. */
  target: GarageColor;
  /** The doors' colours, left to right. Exactly one is the target. */
  doors: GarageColor[];
}

/**
 * Level 1: two doors of very different colours (two or three steps apart on
 * the wheel, never a red-green look-alike pair).
 * Level 2: three doors; the other two are far from the car's colour.
 * Level 3: three doors; the other two are the car colour's neighbours.
 */
export function planGarage(c: Curriculum, level: number, rng: Rng): GarageRound {
  const colors = garageColors(c);
  const target = rng.pick(colors);
  const want = level <= 1 ? 1 : 2;
  const others = rng.shuffle(colors.filter((k) => k !== target));
  const picked: GarageColor[] = [];
  const take = (ok: (k: GarageColor) => boolean): void => {
    for (const k of others) {
      if (picked.length >= want) return;
      if (!picked.includes(k) && ok(k)) picked.push(k);
    }
  };
  const far = (k: GarageColor): boolean => wheelDistance(k, target) >= 2 && !confusable(k, target);
  if (level <= 1) {
    take(far);
  } else if (level === 2) {
    take(far);
    // Not enough far colours in the curriculum: the nearest that is still not a look-alike.
    take((k) => !confusable(k, target) && picked.every((p) => !confusable(p, k)));
  } else {
    take((k) => wheelDistance(k, target) === 1);
    take((k) => wheelDistance(k, target) === 2 && !confusable(k, target));
  }
  take((k) => !confusable(k, target));
  take(() => true);
  return { target, doors: rng.shuffle([target, ...picked]) };
}

/* ---------- Find your name ---------- */

/**
 * Short words that can share a plate with the name. Everyday things a small
 * child knows, none of them a personal name (no JOY, MAY, ROSE, RUBY, ...),
 * no insects. Two to eight letters, so names of any length find company.
 */
export const PLATE_WORDS: readonly string[] = [
  'GO', 'UP', 'ON', 'IN', 'OX', 'AT',
  'CAR', 'SUN', 'BUS', 'CAT', 'DOG', 'HAT', 'BED', 'CUP', 'MAP', 'BOX', 'PIG', 'HEN', 'ZOO', 'KEY', 'TOY',
  'VAN', 'JAM', 'JET', 'JUG', 'JOG', 'COW', 'OWL', 'EGG', 'POT', 'MUD', 'FOX', 'LOG', 'TOP', 'HOP',
  'BAG', 'CAP', 'NUT', 'MUG', 'PAN', 'FAN',
  'BALL', 'BOAT', 'TREE', 'MOON', 'STAR', 'FISH', 'CAKE', 'BOOK', 'DUCK', 'SOCK', 'KITE', 'ROAD', 'HOME',
  'JUMP', 'JOKE', 'FARM', 'LAMP', 'MILK', 'NEST', 'SHIP', 'DOOR', 'BIKE', 'SNOW', 'GOAT', 'COAT', 'RAIN',
  'HAND', 'BATH', 'SAND', 'SWAN',
  'TRAIN', 'TRUCK', 'HOUSE', 'APPLE', 'CLOUD', 'HORSE', 'PLANE', 'BREAD', 'CHAIR', 'SMILE', 'LEMON',
  'MOUSE', 'SHEEP', 'WHEEL', 'TOAST', 'PIANO', 'BEACH',
  'GARDEN', 'ROCKET', 'BUTTER', 'KITTEN', 'BASKET', 'CASTLE', 'TURTLE', 'PILLOW', 'MITTEN', 'BUCKET',
  'CARROT', 'JACKET', 'BANANA', 'ORANGE',
  'RAINBOW', 'BLANKET', 'PUMPKIN', 'BALLOON', 'PENGUIN', 'CHICKEN', 'KITCHEN', 'TRACTOR', 'PRESENT',
  'DINOSAUR', 'ELEPHANT', 'SANDWICH', 'UMBRELLA', 'SLIPPERS', 'AIRPLANE', 'MOUNTAIN', 'NOTEBOOK', 'SNOWBALL',
];

/** The name as a plate shows it: trimmed, upper case, never empty. */
export function plateName(c: Curriculum): string {
  const name = (c.playerTwo.name ?? '').trim().toUpperCase();
  return name || BASE_CURRICULUM.playerTwo.name.trim().toUpperCase() || 'JOJO';
}

/**
 * The name the plates show. A printed name the grown-up set wins. Without one,
 * the plate follows player two's display name when that is plain letters that
 * fit a plate (2-8 of A-Z), so renaming the child never leaves the old name on
 * the plate; otherwise the curriculum's name.
 */
export function plateNameFor(c: Curriculum, printedName: string | null, displayName: string): string {
  if ((printedName ?? '').trim()) return plateName(c);
  const shown = displayName.trim().toUpperCase();
  return /^[A-Z]{2,8}$/.test(shown) ? shown : plateName(c);
}

const sorted = (s: string): string => [...s].sort().join('');
/** Same letters in another order (never offered: it would muddle reading later). */
export const isAnagram = (a: string, b: string): boolean => a !== b && a.length === b.length && sorted(a) === sorted(b);
/** How many different letters two words share. */
export const sharedLetters = (a: string, b: string): number => [...new Set(a)].filter((ch) => b.includes(ch)).length;
/** How many places hold the same letter. */
const samePlaces = (a: string, b: string): number => [...a].filter((ch, i) => b[i] === ch).length;

export interface PlateRound {
  name: string;
  /** The plates, left to right. Exactly one is the name. */
  plates: string[];
}

/**
 * Level 1: one other plate with a clearly different shape (another first
 * letter, another length, no letters shared where possible).
 * Level 2: two others of about the same length, starting differently.
 * Level 3: two others of the same length that start alike or share letters.
 */
export function planPlates(c: Curriculum, level: number, rng: Rng, plate?: string): PlateRound {
  const name = plate || plateName(c);
  const want = level <= 1 ? 1 : 2;
  const pool = rng.shuffle(PLATE_WORDS.filter((w) => w !== name && !isAnagram(w, name)));
  const picked: string[] = [];
  const take = (ok: (w: string) => boolean): void => {
    for (const w of pool) {
      if (picked.length >= want) return;
      if (!picked.includes(w) && ok(w)) picked.push(w);
    }
  };
  const len = (w: string): number => Math.abs(w.length - name.length);
  const first = (w: string): boolean => w[0] === name[0];
  // Two other plates should not look like each other either.
  const apart = (w: string): boolean => picked.every((p) => p[0] !== w[0]);
  if (level <= 1) {
    // An everyday word one or two letters longer or shorter: a different outline at a glance.
    take((w) => !first(w) && sharedLetters(w, name) === 0 && len(w) >= 1 && len(w) <= 2);
    take((w) => !first(w) && sharedLetters(w, name) <= 1 && len(w) >= 1 && len(w) <= 3);
    take((w) => !first(w) && len(w) >= 1);
  } else if (level === 2) {
    take((w) => !first(w) && len(w) <= 1 && sharedLetters(w, name) >= 1 && apart(w));
    take((w) => !first(w) && len(w) <= 1 && apart(w));
    take((w) => !first(w) && len(w) <= 2);
  } else {
    take((w) => len(w) === 0 && (first(w) || samePlaces(w, name) >= 2) && apart(w));
    take((w) => len(w) === 0 && sharedLetters(w, name) >= 2 && apart(w));
    take((w) => len(w) <= 1 && (first(w) || sharedLetters(w, name) >= 2));
    take((w) => len(w) <= 1 && sharedLetters(w, name) >= 1);
  }
  take((w) => !first(w));
  take(() => true);
  return { name, plates: rng.shuffle([name, ...picked]) };
}

/* ================================================================== */
/* 2. Drawings                                                         */
/* ================================================================== */

const SHADOW = palette.shadow;
const r2 = (v: number): string => String(+v.toFixed(2));
const svg = (viewBox: string, body: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" aria-hidden="true" focusable="false" style="overflow:visible">${body}</svg>`;
const rect = (x: number, y: number, w: number, h: number, r: number, fill: string, extra = ''): string =>
  `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" rx="${r2(r)}" fill="${fill}"${extra}/>`;
const circle = (cx: number, cy: number, r: number, fill: string, extra = ''): string =>
  `<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(r)}" fill="${fill}"${extra}/>`;
const ellipse = (cx: number, cy: number, rx: number, ry: number, fill: string, extra = ''): string =>
  `<ellipse cx="${r2(cx)}" cy="${r2(cy)}" rx="${r2(rx)}" ry="${r2(ry)}" fill="${fill}"${extra}/>`;
const path = (d: string, fill: string, extra = ''): string => `<path d="${d}" fill="${fill}"${extra}/>`;
const line = (d: string, colour: string, width: number, extra = ''): string =>
  `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;

const hex2 = (v: number): string => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0');
/** Mix two #rrggbb colours: t = 0 gives a, t = 1 gives b. */
function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (shift: number): string => hex2(((pa >> shift) & 255) + ((((pb >> shift) & 255) - ((pa >> shift) & 255)) * t));
  return `#${ch(16)}${ch(8)}${ch(0)}`;
}

/** Main, light and deep tones of a colour. */
export function tones(main: string): { main: string; light: string; deep: string } {
  return { main, light: mix(main, '#ffffff', 0.42), deep: mix(main, palette.ink, 0.2) };
}

/** The paint for a garage colour. */
export const garagePaint = (k: GarageColor): string => paint[k] ?? paint.blue;

/** One chunky wheel that turns (class hook rh-wheel; turns while the holder has is-rolling). */
function wheel(cx: number, cy: number, r: number, hub: string): string {
  let holes = '';
  for (let i = 0; i < 3; i += 1) {
    const a = ((-90 + i * 120) * Math.PI) / 180;
    holes += circle(cx + r * 0.31 * Math.cos(a), cy + r * 0.31 * Math.sin(a), r * 0.11, palette.rimShade);
  }
  return (
    circle(cx, cy, r, palette.tyre) +
    `<g class="rh-wheel">${circle(cx, cy, r, palette.tyre, ' opacity="0"')}${circle(cx, cy, r * 0.56, palette.rim)}${holes}${circle(cx, cy, r * 0.17, hub)}</g>`
  );
}

/* ---------- Color garage ---------- */

/**
 * A small round car, side on, facing right, in one colour.
 * Same box as the characters: viewBox 0 0 120 100, wheels on y = 92.
 * Class hooks: rh-wheel (turns with is-rolling), rh-lights (on with is-lit).
 */
export function garageCarSvg(colour: string): string {
  const t = tones(colour);
  const body =
    // body and roof bubble
    path('M8 78V60Q8 49 19 48L33 46L42 31Q46 24 54 24H74Q82 24 87 31L97 46L106 47.5Q116 49.5 116 60V71Q116 78 109 78Z', t.main) +
    path('M42.4 30.4Q46 24 54 24H74Q82 24 86.6 30.4Z', t.light) +
    path('M8 68H116V71Q116 78 109 78H15Q8 78 8 71Z', t.deep) +
    // wheel arches
    path('M14 78A17 17 0 0 1 48 78Z', t.deep) +
    path('M74 78A17 17 0 0 1 108 78Z', t.deep) +
    // windows: back one plain, front one with the eyes
    path('M46.5 45L52 34Q54 31 57 31H62V45Z', palette.glassLight) +
    path('M67 31H73Q77 31 79.6 34.4L87 45H67Z', palette.glassLight) +
    path('M67 41H84.1L87 45H67Z', palette.glass) +
    ellipse(73.2, 38, 3.3, 4.3, palette.eye) +
    ellipse(81.2, 38.4, 3.1, 4.1, palette.eye) +
    circle(74.3, 36.4, 1.3, palette.eyeShine) +
    circle(82.2, 36.9, 1.2, palette.eyeShine) +
    // cheek, smile, lamp, door line, bumper
    circle(97, 59, 3.4, mix(colour, '#f79a8c', 0.45), ' opacity="0.8"') +
    line('M104.6 63Q108.6 66.4 112.4 63.2', t.deep, 2.2) +
    rect(110.6, 52, 6, 7.6, 3, palette.lamp) +
    line('M64 49V64', t.deep, 1.6, ' opacity="0.5"') +
    rect(54, 52, 7, 3, 1.5, t.deep, ' opacity="0.55"') +
    rect(4, 66, 11, 7.6, 3.8, palette.slateLight) +
    rect(105, 66, 13, 7.6, 3.8, palette.slateLight);
  const lights =
    `<g class="rh-lights" opacity="0">` +
    path('M115 55.8L136 47Q142 55.8 136 64.6Z', palette.lampGlow, ' opacity="0.4"') +
    circle(113.6, 55.8, 6, palette.lampGlow, ' opacity="0.7"') +
    rect(110.6, 52, 6, 7.6, 3, '#fffbe6') +
    `</g>`;
  return svg(
    '0 0 120 100',
    ellipse(62, 92.5, 52, 4.4, SHADOW, ' opacity="0.14"') + body + lights + wheel(31, 79, 13, t.main) + wheel(91, 79, 13, t.main),
  );
}

/** Garage geometry, in units. */
export const GARAGE = {
  /** A door button: the colour plaque on top, the opening below. */
  doorW: 112,
  doorH: 108,
  plaqueH: 28,
  /** The opening inside the door button. */
  openX: 8,
  openY: 34,
  openW: 96,
  openH: 74,
  /** Wall margin round the doors and the roof above them. */
  margin: 18,
  roofH: 18,
} as const;

/** The garage building behind the doors: roof, wall, a frame round each opening. viewBox 0 0 w h. */
export function garageWallSvg(w: number, h: number, doorXs: number[]): string {
  const { roofH, openX, openY, openW, openH } = GARAGE;
  const top = h - GARAGE.doorH; // where the door buttons start
  let frames = '';
  for (const x of doorXs) {
    frames +=
      rect(x + openX - 6, top + openY - 6, openW + 12, openH + 10, 12, palette.wallShade) +
      rect(x + openX - 6, top + openY + openH - 1, openW + 12, 5, 0, palette.wallShade);
  }
  return svg(
    `0 0 ${w} ${h}`,
    ellipse(w / 2, h + 1, w / 2 + 4, 5, SHADOW, ' opacity="0.12"') +
      rect(6, roofH - 4, w - 12, h - roofH + 4, 10, palette.wallShade) +
      rect(6, roofH - 4, w - 12, h - roofH - 2, 10, palette.wall) +
      rect(16, roofH + 2, w - 32, 6, 3, palette.wallLight) +
      frames +
      // the roof: a chunky teal lid with a lighter top
      rect(0, 2, w, roofH, roofH / 2, palette.roofTealShade) +
      rect(0, 0, w, roofH - 4, (roofH - 4) / 2, palette.roofTeal) +
      rect(10, 3, w - 20, 5, 2.5, palette.roofTealLight),
  );
}

/** The plaque over a door: a big round swatch of the door's colour. viewBox 0 0 112 30. */
export function doorPlaqueSvg(colour: string): string {
  const t = tones(colour);
  return svg(
    '0 0 112 30',
    rect(30, 2, 52, 28, 14, palette.paperShade) +
      rect(30, 0, 52, 27, 13.5, palette.paper) +
      circle(56, 13.5, 10.5, t.deep) +
      circle(56, 12.5, 10, t.main) +
      ellipse(52.6, 9, 4, 2.4, t.light, ' opacity="0.9"'),
  );
}

/** The roll-up door panel in one colour, with soft ridges and a handle. viewBox 0 0 96 76. */
export function doorPanelSvg(colour: string): string {
  const t = tones(colour);
  let ridges = '';
  for (let y = 15; y < 66; y += 12.5) ridges += rect(6, y, 84, 3.2, 1.6, t.deep, ' opacity="0.42"') + rect(6, y - 3.4, 84, 2.6, 1.3, t.light, ' opacity="0.55"');
  return svg(
    '0 0 96 76',
    rect(0, 0, 96, 76, 8, t.main) +
      rect(0, 0, 96, 9, 6, t.light) +
      ridges +
      rect(38, 64.5, 20, 6, 3, palette.paper, ' opacity="0.85"') +
      rect(0, 70, 96, 6, 3, t.deep) +
      // A row of little windows that light up once the car is home (class jja-door-lit, opacity 0 until then).
      `<g class="jja-door-lit" opacity="0">${rect(10, 12, 76, 16, 6, palette.paper, ' opacity="0.55"')}${[14, 38, 62]
        .map((x) => rect(x, 15, 20, 10, 4, palette.windowLit))
        .join('')}</g>`,
  );
}

/** Inside an open garage: a soft lilac room with a warm lamp. viewBox 0 0 96 76. */
export function garageInsideSvg(): string {
  return svg(
    '0 0 96 76',
    rect(0, 0, 96, 76, 8, '#aaa4ca') +
      rect(0, 50, 96, 26, 6, '#c4bfdd') +
      rect(10, 22, 18, 22, 4, '#b9b4d6') +
      rect(68, 22, 18, 22, 4, '#b9b4d6') +
      ellipse(48, 8, 24, 7, '#fff6cf', ' opacity="0.45"') +
      rect(38, 3, 20, 7, 3.5, palette.windowLit),
  );
}

/* ---------- Find your name ---------- */

/** Friendly vehicle bodies for the plates: soft colours that mean nothing in this game. */
export const PLATE_BODIES: readonly string[] = ['#7fd8d6', '#f79ac0', '#ffd65e', '#b99aee', '#ffb070'];

/** Plate vehicle box, in its own units: viewBox 0 0 120 124, wheels on y = 118. */
export const PLATE_CAR = { w: 120, h: 124, ground: 118 } as const;

/** The plate on a vehicle, in the vehicle's units. */
const PLATE = { x: 9, y: 76, w: 102, h: 34 } as const;

/** Advance of each bold Andika capital, in em (measured in WebKit). */
const CAP_EM: Readonly<Record<string, number>> = {
  A: 0.72, B: 0.68, C: 0.68, D: 0.72, E: 0.59, F: 0.59, G: 0.72, H: 0.74, I: 0.51, J: 0.5, K: 0.7, L: 0.55, M: 0.91,
  N: 0.75, O: 0.73, P: 0.62, Q: 0.75, R: 0.67, S: 0.61, T: 0.62, U: 0.73, V: 0.72, W: 1.04, X: 0.67, Y: 0.67, Z: 0.61,
};
/** Letter spacing on a plate, in em. */
const PLATE_TRACK = 0.06;
/** The width the letters may fill: the plate face between its two screw dots, with a little air. */
export const PLATE_TEXT_W = PLATE.w - 2 * 11;
/** Width of `word` on a plate at `fontSize`, letter spacing included. */
export function plateTextWidth(word: string, fontSize: number): number {
  return [...word].reduce((sum, ch) => sum + (CAP_EM[ch] ?? 0.8) + PLATE_TRACK, 0) * fontSize;
}

/** One letter size that fits every word on its plate (so a longer word looks longer). */
export function plateFontSize(words: readonly string[]): number {
  const widest = Math.max(1e-6, ...words.map((w) => plateTextWidth(w, 1)));
  return Math.max(8, Math.min(25, Math.floor((PLATE_TEXT_W / widest) * 10) / 10));
}

/**
 * A friendly vehicle seen from the front, with a big licence plate on its
 * bumper that says `text`. `kind` 1 is a taller van. Class hooks: rh-lights
 * (on with is-lit), jja-plate-lit (the plate's gold face; opacity 0 until lit).
 */
export function plateCarSvg(text: string, body: string, kind: 0 | 1, fontSize: number): string {
  const t = tones(body);
  const roofY = kind === 1 ? 6 : 16;
  const cabin =
    kind === 1
      ? path(`M14 66V${roofY + 14}Q14 ${roofY} 28 ${roofY}H92Q106 ${roofY} 106 ${roofY + 14}V66Z`, t.main) +
        rect(22, roofY + 4, 76, 6, 3, t.light)
      : path(`M18 66L22 ${roofY + 14}Q24 ${roofY} 38 ${roofY}H82Q96 ${roofY} 98 ${roofY + 14}L102 66Z`, t.main) +
        rect(34, roofY + 3, 52, 6, 3, t.light);
  const screenTop = roofY + 13;
  const screen =
    rect(26, screenTop, 68, 46 - screenTop + 10, 10, palette.glassLight) +
    rect(26, screenTop + (56 - screenTop) * 0.55, 68, (56 - screenTop) * 0.45, 8, palette.glass);
  const eyeY = screenTop + (56 - screenTop) * 0.5;
  const eyes =
    ellipse(48, eyeY, 5.4, 6.8, palette.eye) +
    ellipse(72, eyeY, 5.4, 6.8, palette.eye) +
    circle(49.8, eyeY - 2.6, 2.1, palette.eyeShine) +
    circle(73.8, eyeY - 2.6, 2.1, palette.eyeShine);
  const plateText = `<text class="jja-plate-text" x="${r2(60 + (fontSize * PLATE_TRACK) / 2)}" y="${r2(PLATE.y + PLATE.h / 2 + fontSize * 0.36)}" text-anchor="middle" font-size="${r2(fontSize)}" font-weight="700" letter-spacing="${r2(fontSize * PLATE_TRACK)}" fill="${palette.ink}">${esc(text)}</text>`;
  return svg(
    `0 0 ${PLATE_CAR.w} ${PLATE_CAR.h}`,
    ellipse(60, PLATE_CAR.ground + 0.5, 54, 4.6, SHADOW, ' opacity="0.14"') +
      // wheels peeking below
      rect(14, 98, 20, 21, 7, palette.tyre) +
      rect(86, 98, 20, 21, 7, palette.tyre) +
      // mirrors
      ellipse(9, 54, 6, 5, t.deep) +
      ellipse(111, 54, 6, 5, t.deep) +
      cabin +
      screen +
      eyes +
      // the body: a big rounded front with a darker lip
      rect(4, 56, 112, 52, 18, t.deep) +
      rect(4, 54, 112, 48, 18, t.main) +
      rect(14, 57, 92, 6, 3, t.light, ' opacity="0.8"') +
      // lamps, cheeks and a small smile
      circle(20, 68, 7.5, palette.lamp) +
      circle(100, 68, 7.5, palette.lamp) +
      circle(34, 70, 4, mix(body, '#f79a8c', 0.45), ' opacity="0.7"') +
      circle(86, 70, 4, mix(body, '#f79a8c', 0.45), ' opacity="0.7"') +
      line('M53 67Q60 72.5 67 67', t.deep, 2.6) +
      `<g class="rh-lights" opacity="0">${circle(20, 68, 13, palette.lampGlow, ' opacity="0.6"')}${circle(100, 68, 13, palette.lampGlow, ' opacity="0.6"')}${circle(20, 68, 7.5, '#fffbe6')}${circle(100, 68, 7.5, '#fffbe6')}</g>` +
      // the plate
      rect(PLATE.x, PLATE.y + 2.5, PLATE.w, PLATE.h, 9, palette.paperShade) +
      rect(PLATE.x, PLATE.y, PLATE.w, PLATE.h, 9, palette.paper) +
      `<g class="jja-plate-lit" opacity="0">${rect(PLATE.x, PLATE.y, PLATE.w, PLATE.h, 9, palette.goldSoft)}${rect(PLATE.x + 3, PLATE.y + 3, PLATE.w - 6, PLATE.h - 6, 7, 'none', ` stroke="${palette.gold}" stroke-width="3"`)}</g>` +
      circle(PLATE.x + 6.5, PLATE.y + PLATE.h / 2, 1.8, palette.paperShade) +
      circle(PLATE.x + PLATE.w - 6.5, PLATE.y + PLATE.h / 2, 1.8, palette.paperShade) +
      plateText,
  );
}

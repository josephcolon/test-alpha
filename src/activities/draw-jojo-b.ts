/**
 * Props for two player-two activities: Fix the truck (a box truck in the
 * player's ride colours with one wheel or one window missing, and the pieces
 * that might fit) and Dump it (dirt clumps, the little hill, its flag).
 *
 * Same soft toy look as draw.ts: chunky rounded pieces, a lighter patch up
 * top, a darker lip below, soft plum shadows, no outlines, no filters or masks.
 * Pure functions that return SVG markup strings, plus each activity's pure
 * planning (no DOM), so the unit tests can import this file.
 */
import { palette } from '../art';
import type { Rng } from '../core/rng';
import type { Curriculum, TruckKind } from '../core/types';

const SHADOW = '#4a4466';
const n = (v: number): string => String(+v.toFixed(2));

const svg = (viewBox: string, body: string, extra = ''): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" aria-hidden="true" focusable="false"${extra}>${body}</svg>`;

/* ---------- Shapes ---------- */

export type FixShape = 'circle' | 'square' | 'triangle' | 'rectangle';
export const FIX_SHAPES: readonly FixShape[] = ['circle', 'square', 'triangle', 'rectangle'];
export type FixSpot = 'wheel' | 'window';

/**
 * How big each shape is drawn for a nominal size `s`, so that a circle, a
 * square and a triangle of one size look about as big as each other.
 */
export function shapeExtent(shape: FixShape, s: number): { w: number; h: number } {
  switch (shape) {
    case 'circle':
      return { w: s, h: s };
    case 'square':
      return { w: s * 0.9, h: s * 0.9 };
    case 'triangle':
      return { w: s * 1.12, h: s };
    case 'rectangle':
      return { w: s * 1.36, h: s * 0.74 };
  }
}

/**
 * One shape centred on (cx, cy). Corners are rounded with a same-colour
 * stroke (`round`), the toy kit's way; it is never an outline.
 */
function shapeEl(shape: FixShape, cx: number, cy: number, s: number, fill: string, extra = ''): string {
  const { w, h } = shapeExtent(shape, s);
  if (shape === 'circle') return `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(s / 2)}" fill="${fill}"${extra}/>`;
  if (shape === 'triangle') {
    const k = s * 0.09;
    const d = `M${n(cx)} ${n(cy - h / 2 + k * 1.6)}L${n(cx + w / 2 - k * 1.4)} ${n(cy + h / 2 - k)}L${n(cx - w / 2 + k * 1.4)} ${n(cy + h / 2 - k)}Z`;
    return `<path d="${d}" fill="${fill}" stroke-linejoin="round"${extra.includes('stroke=') ? extra : ` stroke="${fill}" stroke-width="${n(k * 2)}"${extra}`}/>`;
  }
  const r = Math.min(w, h) * 0.2;
  return `<rect x="${n(cx - w / 2)}" y="${n(cy - h / 2)}" width="${n(w)}" height="${n(h)}" rx="${n(r)}" fill="${fill}"${extra}/>`;
}

/** The empty place: a soft see-through patch with a dashed white edge (like the trailer's slots). */
function emptySpot(shape: FixShape, cx: number, cy: number, s: number, under: string): string {
  const dash = ` stroke="#ffffff" stroke-width="3.2" stroke-dasharray="6.5 5.5" stroke-linecap="round" stroke-linejoin="round"`;
  return (
    shapeEl(shape, cx, cy, s, under, ' opacity="0.55"') +
    shapeEl(shape, cx, cy, s - 1, '#ffffff', ' opacity="0.35"') +
    shapeEl(shape, cx, cy, s - 1, 'none', dash)
  );
}

/* ---------- Fix the truck: planning a round ---------- */

export type PieceSize = 'same' | 'big' | 'small';

export interface FixChoice {
  shape: FixShape;
  size: PieceSize;
  correct: boolean;
}

export interface FixRound {
  spot: FixSpot;
  /** The shape of the empty place (always a circle for a wheel). */
  shape: FixShape;
  /** The truck's window shape: the empty place itself in a window round, a shape not on offer in a wheel round. */
  windowShape: FixShape;
  /** In display order, left to right. */
  choices: FixChoice[];
}

/** How much bigger or smaller a wrong-size piece is. */
export const SIZE_FACTOR: Record<PieceSize, number> = { same: 1, big: 1.3, small: 0.62 };

const DEFAULT_SHAPES: readonly FixShape[] = ['circle', 'square', 'triangle'];

/** The curriculum's shapes that can be drawn, in its order, no repeats. */
export function fixShapes(c: Curriculum): FixShape[] {
  const out: FixShape[] = [];
  for (const raw of c.playerTwo.shapes ?? []) {
    const s = String(raw).trim().toLowerCase() as FixShape;
    if (FIX_SHAPES.includes(s) && !out.includes(s)) out.push(s);
  }
  return out.length > 0 ? out : [...DEFAULT_SHAPES];
}

/** Square and rectangle are too alike to tell apart below level 3. */
const tooAlike = (a: FixShape, b: FixShape): boolean =>
  (a === 'square' && b === 'rectangle') || (a === 'rectangle' && b === 'square');

/** Plan one round of Fix the truck. Pure apart from the rng. */
export function planFix(c: Curriculum, level: number, rng: Rng): FixRound {
  const lvl = Math.min(3, Math.max(1, Math.round(level) || 1));
  const shapes = fixShapes(c);
  const count = lvl === 1 ? 2 : 3;

  // The answer's shape first, evenly, so no one shape is the safe bet; a round answer is
  // then a wheel or a round window, half and half (a wheel only ever needs a circle).
  const shape: FixShape = rng.pick(shapes);
  const wheel = shape === 'circle' && rng.chance(0.5);
  const spot: FixSpot = wheel ? 'wheel' : 'window';

  const sizes = (c.playerTwo.sizes ?? []).map((s) => String(s).toLowerCase());
  const sizeWords: PieceSize[] = (['small', 'big'] as const).filter((s) => sizes.includes(s));
  // A big rectangle would not fit on its tile.
  const sizeOk = (sz: PieceSize): boolean => !(sz === 'big' && shape === 'rectangle');

  const wrong: FixChoice[] = [];
  const others = rng.shuffle(shapes.filter((s) => s !== shape));
  const add = (s: FixShape, size: PieceSize): void => {
    if (wrong.length >= count - 1) return;
    if (wrong.some((w) => w.shape === s && w.size === size)) return;
    wrong.push({ shape: s, size, correct: false });
  };
  if (lvl === 3) {
    const sz = rng.shuffle(sizeWords.filter(sizeOk))[0];
    if (sz) add(shape, sz);
  }
  // Different shapes, clearly different from the answer and from each other first.
  for (const s of others) {
    if (lvl < 3 && (tooAlike(s, shape) || wrong.some((w) => tooAlike(w.shape, s)))) continue;
    add(s, 'same');
  }
  for (const s of others) add(s, 'same');
  // A very small curriculum: the same shape in another size.
  for (const sz of (['small', 'big'] as const).filter(sizeOk)) add(shape, sz);

  const choices: FixChoice[] = rng.shuffle([{ shape, size: 'same', correct: true }, ...wrong]);
  // In a wheel round the window is just a window: never a shape that is also offered, so it cannot look like the answer.
  const windowShape: FixShape = wheel
    ? (['rectangle', 'square', 'triangle'] as const).find((w) => !choices.some((c) => c.shape === w)) ?? 'rectangle'
    : shape;
  return { spot, shape, windowShape, choices };
}

/* ---------- Pieces ---------- */

/** A wheel in any shape: the tyre, a pale rim of the same shape and a hub. */
function wheelPiece(shape: FixShape, cx: number, cy: number, s: number, hub: string): string {
  let holes = '';
  if (shape === 'circle') {
    for (let i = 0; i < 3; i += 1) {
      const a = ((-90 + i * 120) * Math.PI) / 180;
      holes += `<circle cx="${n(cx + s * 0.155 * Math.cos(a))}" cy="${n(cy + s * 0.155 * Math.sin(a))}" r="${n(s * 0.055)}" fill="${palette.rimShade}"/>`;
    }
  }
  const rimY = shape === 'triangle' ? cy + s * 0.1 : cy;
  const rim =
    shapeEl(shape, cx, rimY, s * 0.5, palette.rim) + holes + `<circle cx="${n(cx)}" cy="${n(rimY)}" r="${n(s * 0.085)}" fill="${hub}"/>`;
  return (
    shapeEl(shape, cx, cy, s, palette.tyre) +
    shapeEl(shape, cx - s * 0.04, cy - s * 0.05, s * 0.8, palette.tyreLight, ' opacity="0.5"') +
    shapeEl(shape, cx, cy, s * 0.84, palette.tyre) +
    // A round wheel turns (art.css: .is-rolling .rh-wheel); its box is the tyre's, so it turns about the centre.
    (shape === 'circle' ? `<g class="rh-wheel">${shapeEl(shape, cx, cy, s, palette.tyre, ' opacity="0"')}${rim}</g>` : rim)
  );
}

/** The window frame: a soft lilac that reads on the truck and on a paper tile alike. */
const FRAME = { main: '#d4cfe5', deep: '#b3acd3' };

/** A window pane in any shape: a pale frame, the glass and a soft glint. */
function windowPiece(shape: FixShape, cx: number, cy: number, s: number): string {
  const gy = shape === 'triangle' ? cy + s * 0.12 : cy;
  const g = s * 0.17;
  return (
    shapeEl(shape, cx, cy, s, FRAME.deep) +
    shapeEl(shape, cx, cy - s * 0.025, s * 0.96, FRAME.main) +
    shapeEl(shape, cx, cy + (shape === 'triangle' ? s * 0.05 : 0), s * 0.76, palette.glass) +
    `<path d="M${n(cx - g * 1.2)} ${n(gy - g * 0.1)}Q${n(cx - g * 1.15)} ${n(gy - g * 1.15)} ${n(cx - g * 0.1)} ${n(gy - g * 1.2)}" fill="none" stroke="${palette.glassLight}" stroke-width="${n(s * 0.075)}" stroke-linecap="round"/>`
  );
}

/** A loose piece, drawn edge to edge in its own box: the box is `shapeExtent(shape, s)`. */
export function fixPieceSvg(spot: FixSpot, shape: FixShape, s: number, hub: string = palette.p2): string {
  const { w, h } = shapeExtent(shape, s);
  const pad = s * 0.04;
  const body = spot === 'wheel' ? wheelPiece(shape, 0, 0, s, hub) : windowPiece(shape, 0, 0, s);
  return svg(
    `${n(-w / 2 - pad)} ${n(-h / 2 - pad)} ${n(w + pad * 2)} ${n(h + pad * 2)}`,
    body,
    ' style="display:block;width:100%;height:100%;overflow:visible"',
  );
}

/* ---------- The box truck ---------- */

interface Livery {
  body: string;
  light: string;
  deep: string;
  mouth: string;
  blush: string;
}

/** The same colours as the player's ride (see the trucks in src/art/characters.ts). */
const LIVERY: Record<TruckKind, Livery> = {
  dump: { body: '#ffd65e', light: '#ffea9c', deep: '#f5b942', mouth: '#c4852c', blush: '#ffb46e' },
  fire: { body: '#f1837e', light: '#f8ada4', deep: '#dc686b', mouth: '#b4505a', blush: '#f9aaa2' },
  tow: { body: '#64c4c8', light: '#a6e4df', deep: '#46a9b2', mouth: '#2f8791', blush: '#96dcd6' },
};

/**
 * The box truck, viewBox 0 0 212 112, facing right, wheels standing on y = 109.
 * Places are in viewBox units: the window's centre and nominal size, the
 * wheels' centres and their size.
 */
export const FIX_TRUCK = {
  w: 212,
  h: 112,
  groundY: 109,
  window: { x: 76, y: 45, s: 46 },
  wheelS: 34,
  wheels: [
    { x: 44, y: 92 },
    { x: 178, y: 92 },
  ],
} as const;

export interface FixTruckOpts {
  /** Which place is empty (null: the truck is whole). */
  missing: FixSpot | null;
  /** The shape of the window (and of its empty place). */
  windowShape: FixShape;
  /** The big happy smile, once it is fixed. */
  grin?: boolean;
}

/** The cab, drawn like the player's own truck (eyes in the window, lamp nose, smile). */
function cab(c: Livery, grin: boolean): string {
  return (
    `<path d="M64 77V34Q64 22 76 22H90Q98 22 102 29L109 44Q117.5 46 117.5 54V71Q117.5 77 111.5 77Z" fill="${c.body}"/>` +
    `<path d="M64.3 31.4Q65.4 22 76 22H90Q97.4 22 101.4 28L103 31.4Z" fill="${c.light}"/>` +
    `<path d="M64 67H117.5V71Q117.5 77 111.5 77H64Z" fill="${c.deep}"/>` +
    `<path d="M71.5 77A18.5 18.5 0 0 1 108.5 77Z" fill="${c.deep}"/>` +
    `<path d="M71 33.5Q71 28 76.5 28H89Q94.5 28 96.8 33L102.6 45Q104.6 50.4 98.6 50.4H76.5Q71 50.4 71 44.9Z" fill="${palette.glassLight}"/>` +
    `<path d="M71 41.4H100.9L102.6 45Q104.6 50.4 98.6 50.4H76.5Q71 50.4 71 44.9Z" fill="${palette.glass}"/>` +
    `<g class="rh-eyes-open">` +
    `<ellipse cx="84" cy="39.6" rx="4.3" ry="5.4" fill="${palette.eye}"/><ellipse cx="95.4" cy="40.2" rx="4" ry="5.1" fill="${palette.eye}"/>` +
    `<circle cx="85.5" cy="37.5" r="1.7" fill="${palette.eyeShine}"/><circle cx="96.7" cy="38.2" r="1.6" fill="${palette.eyeShine}"/></g>` +
    `<circle cx="95.6" cy="56.4" r="3.9" fill="${c.blush}"/>` +
    (grin
      ? `<path d="M100.4 54.2Q106 64.6 112 54.8Q106 57.8 100.4 54.2Z" fill="${c.mouth}" stroke="${c.mouth}" stroke-width="1.6" stroke-linejoin="round"/>`
      : `<path d="M101.4 55.6Q106 60.4 110.6 56" fill="none" stroke="${c.mouth}" stroke-width="2.6" stroke-linecap="round"/>`) +
    `<rect x="111.6" y="46.4" width="6.4" height="9.6" rx="3.1" fill="${palette.lamp}"/>` +
    `<rect x="102" y="69.5" width="17.5" height="9" rx="4.4" fill="${palette.slateLight}"/>` +
    `<path d="M102 74.5H119.5Q119.5 78.5 115.1 78.5H106.4Q102 78.5 102 74.5Z" fill="${palette.slate}" opacity="0.45"/>` +
    // Headlight glow, shown with .is-lit on the holder (art.css).
    `<g class="rh-lights" opacity="0">` +
    `<path d="M116 51.2L140 41Q147 51.2 140 61.4Z" fill="${palette.lampGlow}" opacity="0.4"/>` +
    `<path d="M116 51.2L131 45.6Q135 51.2 131 56.8Z" fill="${palette.lampGlow}" opacity="0.55"/>` +
    `<circle cx="114.8" cy="51.2" r="6.6" fill="${palette.lampGlow}" opacity="0.7"/>` +
    `<rect x="111.6" y="46.4" width="6.4" height="9.6" rx="3.1" fill="#fffbe6"/></g>`
  );
}

/** The hub colour of the truck's wheels, so a loose wheel matches the ones on the truck. */
export const fixHub = (kind: TruckKind): string => (LIVERY[kind] ?? LIVERY.dump).body;

export function fixTruckSvg(kind: TruckKind, opts: FixTruckOpts): string {
  const c = LIVERY[kind] ?? LIVERY.dump;
  const T = FIX_TRUCK;
  const win = T.window;
  const [rear, front] = T.wheels;
  const box =
    // chassis, then the box with its toy lip, top light and lower band
    `<rect x="12" y="74" width="148" height="13" rx="6.5" fill="${palette.slate}"/>` +
    `<rect x="4" y="15" width="142" height="69" rx="13" fill="${c.deep}"/>` +
    `<rect x="4" y="11" width="142" height="68" rx="13" fill="${c.body}"/>` +
    `<path d="M4 24Q4 11 17 11H133Q146 11 146 24Z" fill="${c.light}"/>` +
    `<rect x="4" y="66" width="142" height="7" fill="${c.deep}" opacity="0.55"/>` +
    `<path d="M21.5 84A22.5 22.5 0 0 1 66.5 84Z" fill="${c.deep}"/>`;
  const windowPart =
    opts.missing === 'window'
      ? emptySpot(opts.windowShape, win.x, win.y, win.s, c.deep)
      : `<g>${windowPiece(opts.windowShape, win.x, win.y, win.s)}</g>`;
  const wheelAt = (w: { x: number; y: number }, empty: boolean): string =>
    empty ? emptySpot('circle', w.x, w.y, T.wheelS, palette.slate) : wheelPiece('circle', w.x, w.y, T.wheelS, c.body);
  return svg(
    `0 0 ${T.w} ${T.h}`,
    `<ellipse cx="108" cy="${T.groundY + 0.6}" rx="100" ry="4.2" fill="${SHADOW}" opacity="0.14"/>` +
      box +
      windowPart +
      `<g transform="translate(88 14)">${cab(c, opts.grin ?? false)}</g>` +
      wheelAt(rear, opts.missing === 'wheel') +
      wheelAt(front, false),
    ' class="rh-char act-fix-truck-art" style="overflow:visible"',
  );
}

/* ---------- Dump it ---------- */

/** Each tap tips the bed this far (degrees; negative lifts the front). Four gentle taps. */
export const TIPS: readonly number[] = [-12, -23, -34, -44];
/** How big the hill has grown after each tip. */
export const HILL_GROWTH: readonly number[] = [0.34, 0.6, 0.82, 1];
/** How much dirt is still in the bed after each tip: the heap shrinks towards the open back. */
export const LOAD_LEFT: readonly number[] = [0.8, 0.58, 0.34, 0];

/** The dump bed's hinge and its rear top corner, in character units (the dump truck in src/art/characters.ts). */
export const DUMP_HINGE = { x: 15, y: 64 } as const;
export const DUMP_REAR = { x: 5, y: 27 } as const;

/** How far along the bed's open back (hinge to rear top corner) the dirt leaves it, and how far out from it, in character units. */
export const DUMP_LIP = { along: 1.06, out: 3 } as const;

/**
 * Where the dirt leaves the bed at a tip angle: just past the rear top corner
 * and a little outside the back, so a clump never draws over the bed's side.
 * In character units.
 */
export function dumpLip(deg: number): { x: number; y: number } {
  const a = (deg * Math.PI) / 180;
  const dx = DUMP_REAR.x - DUMP_HINGE.x;
  const dy = DUMP_REAR.y - DUMP_HINGE.y;
  const len = Math.hypot(dx, dy);
  // Outward from the back: away from the bed, which lies towards +x.
  const ox = dy / len;
  const oy = -dx / len;
  const rx = dx * DUMP_LIP.along + ox * DUMP_LIP.out;
  const ry = dy * DUMP_LIP.along + oy * DUMP_LIP.out;
  return {
    x: DUMP_HINGE.x + rx * Math.cos(a) - ry * Math.sin(a),
    y: DUMP_HINGE.y + rx * Math.sin(a) + ry * Math.cos(a),
  };
}

/**
 * What Dump it hands back: a hill was made. Where it stands is the director's
 * call (placeDecor in src/game/star.ts puts it at the convoy's space); any
 * number here only says "there is one".
 */
export const dumpOutcome = (): { decor: { flagHillAt: number } } => ({ decor: { flagHillAt: 0 } });

/** The little hill of dirt without its flag: the same drawing as the board's flag hill. viewBox 0 0 60 48. */
export function dumpHillSvg(): string {
  return svg(
    '0 0 60 48',
    `<ellipse cx="30.6" cy="45.6" rx="27" ry="2.6" fill="${SHADOW}" opacity="0.15"/>` +
      `<path d="M4 45.4Q5 31 17 29.4Q24 17 35 21.4Q47 21 50.6 32.6Q57.4 36 56 45.4Z" fill="${palette.dirt}"/>` +
      `<path d="M19 30Q25 21 34 24.4Q25 24 19 30Z" fill="${palette.dirtLight}"/>` +
      `<path d="M36 45.4Q46 44 49 33Q56.4 36.6 56 45.4Z" fill="${palette.dirtShade}" opacity="0.5"/>`,
    ' style="overflow:visible"',
  );
}

/** The hill's flag alone, in the hill's own box (viewBox 0 0 60 48): the pole stands on the top at (31, 23). */
export const DUMP_FLAG_BASE = { x: 31 / 60, y: 23 / 48 } as const;
export function dumpFlagSvg(): string {
  return svg(
    '0 0 60 48',
    `<rect x="29.6" y="4" width="2.8" height="19" rx="1.4" fill="${palette.wallLight}"/>` +
      `<path d="M33 5.4L45.6 9.4L33 13.6Z" fill="#f1837e" stroke="#f1837e" stroke-width="1.6" stroke-linejoin="round"/>` +
      `<path d="M33 9.6L45.6 9.4L33 13.6Z" fill="#dc686b" opacity="0.5"/>` +
      `<circle cx="31" cy="3.6" r="2" fill="${palette.gold}"/>`,
    ' style="overflow:visible"',
  );
}

/** One clump of dirt tumbling out of the bed, viewBox 0 0 24 20. */
export function dirtClumpSvg(variant: number): string {
  const rot = [0, 40, 110, 200][variant % 4];
  return svg(
    '0 0 24 20',
    `<g transform="rotate(${rot} 12 10)">` +
      `<path d="M4 13Q3 6 9 5Q13 1 17.5 4.5Q22 6 20.5 11.5Q20 17 13 16.5Q6 18 4 13Z" fill="${palette.dirt}"/>` +
      `<path d="M8 7Q12 3.5 16.5 6Q12 5.5 8 7Z" fill="${palette.dirtLight}"/></g>`,
  );
}

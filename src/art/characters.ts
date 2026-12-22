/**
 * The six characters: three trucks (player two) and three unicorns (player
 * one). One box for all of them: viewBox "0 0 120 100", facing right, standing
 * on y = 92. See index.ts for the class hooks and art.css for the state classes.
 *
 * Groups that are hidden by default also carry opacity="0", so they stay
 * hidden even where art.css is not loaded (any CSS rule wins over the attribute).
 */
import { esc, uid } from '../core/dom';
import type { CrownKind, ManeColor, Outfit, StickerKind, TruckBuild, TruckKind, UnicornDecor, UnicornLook } from '../core/types';
import { DYE, dyeDeep, dyeLight, fabricPaint } from './fabrics';
import { palette } from './palette';
import { circle, crescent, ellipse, group, mix, n, path, rect, shadow, soft, sparkle, starPath, stroke, svg } from './toy';
import { bumperMarkup, flagMarkup, hornMarkup, lightMarkup, partWheel, stripeOn } from './truck-parts';
import { hatBox, hatMarkup, wear } from './wear';

export const CHAR = { w: 120, h: 100, groundY: 92 } as const;
const CHAR_VIEWBOX = '0 0 120 100';

export interface TruckOpts {
  /** 0 = clean, 1 = very muddy (car wash). */
  mud?: number;
  /** Little sparkle marks after the car wash. */
  shiny?: boolean;
  /** What the dump truck carries. */
  load?: 'none' | 'dirt';
  /** Photo badge (data URL), shown as a small round badge. */
  photo?: string | null;
  /** Parts fitted and painted in the workshop. */
  build?: Partial<TruckBuild> | null;
}

export interface UnicornOpts {
  decor?: UnicornDecor | null;
  /** Garments. A hat takes the little crown's place. */
  outfit?: Partial<Outfit> | null;
  /** Hide the crown (it is hanging on its hook at home). */
  noCrown?: boolean;
  photo?: string | null;
}

/** A small round photo on a soft paper ring. */
function badge(photo: string | null | undefined, cx: number, cy: number, r: number): string {
  if (!photo) return '';
  const id = uid('rhb');
  return group(
    'rh-badge',
    circle(cx, cy + 1.1, r + 2.1, palette.shadow, { opacity: 0.2 }) +
      circle(cx, cy, r + 2.1, palette.paper) +
      `<clipPath id="${id}"><circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}"/></clipPath>` +
      `<image href="${esc(photo)}" x="${n(cx - r)}" y="${n(cy - r)}" width="${n(2 * r)}" height="${n(2 * r)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/>`,
  );
}

/* ------------------------------------------------------------------ */
/* Trucks                                                              */
/* ------------------------------------------------------------------ */

interface Livery {
  body: string;
  light: string;
  deep: string;
  part: string;
  partLight: string;
  partDeep: string;
  mouth: string;
  blush: string;
  /** Flat colour of the body, where a pattern would be lost (wheel caps). */
  cap: string;
}

const TRUCKS: Record<TruckKind, Livery> = {
  dump: {
    body: '#ffd65e',
    cap: '#ffd65e',
    light: '#ffea9c',
    deep: '#f5b942',
    part: '#ffc44f',
    partLight: '#ffe08a',
    partDeep: '#f0a63a',
    mouth: '#c4852c',
    blush: '#ffb46e',
  },
  fire: {
    body: '#f1837e',
    cap: '#f1837e',
    light: '#f8ada4',
    deep: '#dc686b',
    part: '#fff3dc',
    partLight: '#ffffff',
    partDeep: '#f3dcb8',
    mouth: '#b4505a',
    blush: '#f9aaa2',
  },
  tow: {
    body: '#64c4c8',
    cap: '#64c4c8',
    light: '#a6e4df',
    deep: '#46a9b2',
    part: '#ffd166',
    partLight: '#ffe7a3',
    partDeep: '#f2b233',
    mouth: '#2f8791',
    blush: '#96dcd6',
  },
};

/** One chunky wheel. The rim has three round holes and an off-centre cap so turning shows. */
function wheel(cx: number, cy: number, r: number, hub: string): string {
  let holes = '';
  for (let i = 0; i < 3; i += 1) {
    const a = ((-90 + i * 120) * Math.PI) / 180;
    holes += circle(cx + r * 0.31 * Math.cos(a), cy + r * 0.31 * Math.sin(a), r * 0.11, palette.rimShade);
  }
  return (
    // The tyre's light patch stays still while the wheel turns.
    circle(cx, cy, r, palette.tyre) +
    path(crescent(cx, cy, r, 160, 290, 1.5), palette.tyreLight) +
    group(
      'rh-wheel',
      circle(cx, cy, r, palette.tyre, { opacity: 0 }) +
        circle(cx, cy, r * 0.56, palette.rim) +
        path(crescent(cx, cy, r * 0.56, -10, 130, 1.6), palette.rimShade) +
        holes +
        circle(cx, cy, r * 0.17, hub),
    )
  );
}

/** The cab every truck shares: window eyes, lamp nose, a hint of a smile. */
function truckCab(c: Livery, kind: TruckKind, build: Partial<TruckBuild>): string {
  const cab = 'M64 77V34Q64 22 76 22H90Q98 22 102 29L109 44Q117.5 46 117.5 54V71Q117.5 77 111.5 77Z';
  const win = 'M71 33.5Q71 28 76.5 28H89Q94.5 28 96.8 33L102.6 45Q104.6 50.4 98.6 50.4H76.5Q71 50.4 71 44.9Z';
  return (
    path(cab, c.body) +
    // roof cap (highlight patch) and skirt (shade patch)
    path('M64.3 31.4Q65.4 22 76 22H90Q97.4 22 101.4 28L103 31.4Z', c.light) +
    path('M64 67H117.5V71Q117.5 77 111.5 77H64Z', c.deep) +
    // front wheel arch
    path('M71.5 77A18.5 18.5 0 0 1 108.5 77Z', c.deep) +
    (build.stripe ? stripeOn(kind, build.stripe, 'cab') : '') +
    // window
    path(win, palette.glassLight) +
    path('M71 41.4H100.9L102.6 45Q104.6 50.4 98.6 50.4H76.5Q71 50.4 71 44.9Z', palette.glass) +
    group(
      'rh-eyes-open',
      ellipse(84, 39.6, 4.3, 5.4, palette.eye) +
        ellipse(95.4, 40.2, 4, 5.1, palette.eye) +
        circle(85.5, 37.5, 1.7, palette.eyeShine) +
        circle(96.7, 38.2, 1.6, palette.eyeShine),
    ) +
    group(
      'rh-eyes-closed',
      stroke('M79.6 39.6Q84 44.6 88.4 39.6', palette.eye, 2.5) + stroke('M91.4 40.2Q95.4 44.8 99.4 40.2', palette.eye, 2.5),
      { opacity: 0 },
    ) +
    // cheek, smile, lamp
    circle(95.6, 56.4, 3.9, c.blush) +
    stroke('M101.4 55.6Q106 60.4 110.6 56', c.mouth, 2.6) +
    rect(111.6, 46.4, 6.4, 9.6, 3.1, palette.lamp) +
    // bumper
    (build.bumper
      ? bumperMarkup(build.bumper)
      : rect(102, 69.5, 17.5, 9, 4.4, palette.slateLight) +
        path('M102 74.5H119.5Q119.5 78.5 115.1 78.5H106.4Q102 78.5 102 74.5Z', palette.slate, { opacity: 0.45 }))
  );
}

/** Headlight glow, hidden until the lights go on. */
function truckLights(): string {
  return group(
    'rh-lights',
    path('M116 51.2L140 41Q147 51.2 140 61.4Z', palette.lampGlow, { opacity: 0.4 }) +
      path('M116 51.2L131 45.6Q135 51.2 131 56.8Z', palette.lampGlow, { opacity: 0.55 }) +
      circle(114.8, 51.2, 6.6, palette.lampGlow, { opacity: 0.7 }) +
      rect(111.6, 46.4, 6.4, 9.6, 3.1, '#fffbe6'),
    { opacity: 0 },
  );
}

const TRUCK_REAR: Record<TruckKind, (c: Livery, opts: TruckOpts) => string> = {
  /** Tipping bed, with a heap of dirt when loaded. */
  dump(c, opts) {
    const load =
      opts.load === 'dirt'
        ? group(
            'rh-load',
            path('M13 31Q17 17 30 19Q38 10.5 48.5 17.5Q59 17.5 61 31Z', palette.dirt) +
              path('M29.5 21.5Q38 13.5 47 19.5Q38 17.5 29.5 21.5Z', palette.dirtLight) +
              path('M44 31Q52 21.5 60 26.5L61 31Z', palette.dirtShade, { opacity: 0.55 }),
          )
        : '';
    return (
      rect(11, 63, 60, 13, 6, palette.slate) +
      group(
        'rh-bed',
        load +
          path('M7.6 37.2Q6 30 13.4 30H57Q63 30 63 36V60Q63 66 57 66H21.4Q15.8 66 14.3 60.6Z', c.part) +
          path('M12.9 54.5H63V60Q63 66 57 66H21.4Q15.8 66 14.3 60.6Z', c.partDeep) +
          rect(21.5, 37.5, 5, 13.5, 2.5, c.partDeep, { opacity: 0.7 }) +
          rect(34.5, 37.5, 5, 13.5, 2.5, c.partDeep, { opacity: 0.7 }) +
          rect(47.5, 37.5, 5, 13.5, 2.5, c.partDeep, { opacity: 0.7 }) +
          rect(3, 25, 67, 8.6, 4.3, c.partLight),
      )
    );
  },

  /** Equipment box, pale stripe, a little ladder on top. */
  fire(c) {
    let rungs = '';
    for (let i = 0; i < 7; i += 1) rungs += rect(7.5 + i * 9, 27, 3.2, 11, 1.6, c.part);
    return (
      group(
        'rh-bed',
        rect(6, 40, 62, 37, 8, c.body) +
          rect(12, 45, 21, 9.5, 3.4, c.light) +
          rect(38.5, 45, 21, 9.5, 3.4, c.light) +
          rect(6, 58, 62, 5.6, 0, c.part) +
          path('M6 67H68V69Q68 77 60 77H14Q6 77 6 69Z', c.deep) +
          path('M11 77A19 19 0 0 1 49 77Z', c.deep),
      ) +
      group(
        'rh-ladder',
        rect(31, 34, 15, 7, 2.5, palette.slate) +
          rungs +
          rect(2, 25.6, 70, 3.8, 1.9, c.partLight) +
          rect(2, 34.4, 70, 3.8, 1.9, c.partDeep),
        { transform: 'rotate(-5 38 36)' },
      )
    );
  },

  /** Flat deck, a hook arm and a dangling hook. */
  tow(c) {
    return (
      group(
        'rh-bed',
        rect(6, 58, 62, 19, 6.5, c.body) +
          path('M6 67H68V70.5Q68 77 61.5 77H12.5Q6 77 6 70.5Z', c.deep) +
          path('M11 77A19 19 0 0 1 49 77Z', c.deep) +
          rect(3.5, 54.5, 63, 7.4, 3.7, c.light) +
          rect(3.2, 63.5, 4.6, 7, 2.3, '#f79a8c') +
          rect(49, 41, 16, 16, 4.5, c.deep),
      ) +
      // brace, arm, pulley
      stroke('M38 56L33.5 40', palette.slate, 5.5) +
      group(
        'rh-boom',
        stroke('M55 53L15.5 21.5', c.part, 9.5) +
          stroke('M52 47.4L19 21.2', c.partLight, 2.6) +
          stroke('M53.5 56L31 38', c.partDeep, 2.6, { opacity: 0.9 }),
      ) +
      group('rh-hook', stroke('M13.4 24V44.5', palette.slate, 2.2) + stroke('M13.4 44.5V50A4.7 4.7 0 0 1 4 50', palette.slateDeep, 3.5)) +
      circle(15, 21.6, 5.4, palette.slateDeep) +
      circle(15, 21.6, 2.2, palette.slateLight)
    );
  },
};

const TRUCK_ROOF: Record<TruckKind, () => string> = {
  dump: () => '',
  /** The round light. It may turn (a soft sheen slides across); it never flashes. */
  fire: () =>
    group(
      'rh-beacon',
      group('rh-beacon-glow', circle(79, 17.5, 12.5, '#c7e8ff', { opacity: 0.55 }), { opacity: 0 }) +
        path('M72.2 21.6A6.8 6.8 0 0 1 85.8 21.6Z', '#74c1f2') +
        group('rh-beacon-sheen', path('M74.2 19.6A4.8 4.8 0 0 1 79.4 16.4A6.5 6.5 0 0 0 74.2 19.6Z', '#c7e8ff')) +
        rect(70, 20.4, 18, 3.8, 1.9, palette.slateLight),
    ),
  tow: () => rect(71.5, 17.4, 17, 6.4, 3.2, '#ffc978') + rect(73.5, 18.6, 7, 2, 1, '#ffe4b0'),
};

/** Where the photo badge sits on each truck: a clear patch of the side. */
const TRUCK_BADGE: Record<TruckKind, [number, number, number]> = {
  dump: [37, 46.5, 7.6],
  fire: [35.8, 51, 7.6],
  tow: [58.6, 65.6, 7.2],
};

/** Mud from the road: soft brown patches low on the body, growing with `amount`. */
function mud(kind: TruckKind, amount: number): string {
  const a = Math.min(1, Math.max(0, amount));
  if (a <= 0) return '';
  const m = palette.mud;
  const l = palette.mudLight;
  const rear =
    kind === 'dump'
      ? path('M16 66Q14.5 57 22 57.5Q26 50.5 33 55.5Q39.5 52.5 42 59.5Q48.5 59.5 47.5 66Z', m) + circle(53, 45, 3.2, l) + circle(26, 43, 2.2, l)
      : kind === 'fire'
        ? path('M8 72Q7 62.5 15 63.5Q19 56.5 26 61.5Q33 58.5 35 65.5Q41 65.5 40.5 72Z', m) + circle(54, 50, 3, l) + circle(20, 49, 2.2, l)
        : path('M8 72Q7 64.5 14 65Q18 59.5 24.5 63.5Q30 61.5 32 67Q37 67 36.5 72Z', m) + circle(57, 50, 3, l) + circle(40, 47, 2, l);
  return group(
    'rh-mud',
    rear +
      // splashes behind the front wheel and on the cab
      path('M66 75Q64.5 65 71 66Q74 59.5 80 63.5Q85.5 62 86 68.5Q90 70 88 75Z', m) +
      circle(107, 63.5, 3.3, m) +
      circle(112.5, 68, 2, l) +
      circle(74.5, 57, 2.6, l) +
      circle(68.5, 47, 1.9, l) +
      ellipse(60, 72.6, 4.6, 2.6, m),
    { opacity: a },
  );
}

/** Three little sparkle marks: freshly washed. */
const shine = (): string =>
  group(
    'rh-shine',
    sparkle(68, 16, 5.4, '#ffffff') + sparkle(108.5, 33.5, 4.2, '#ffffff') + sparkle(18, 44, 4.4, '#ffffff') + circle(60.5, 9.6, 1.5, '#ffffff') + circle(113.6, 27, 1.2, '#ffffff'),
  );

/**
 * The livery once the truck has been painted: the same light, main and deep
 * patches in the new colour, with the pattern on the main one.
 */
function painted(kind: TruckKind, own: Livery, build: Partial<TruckBuild>): { c: Livery; defs: string } {
  if (!build.body) return { c: own, defs: '' };
  const f = build.body.fabric;
  const { defs, layers } = fabricPaint({ ...f, texture: 'cotton' });
  const main = DYE[f.color];
  const deep = dyeDeep(f.color);
  const c: Livery = { ...own, cap: main, body: layers[0], light: dyeLight(f.color), deep, mouth: mix(deep, '#4a4466', 0.45), blush: mix(main, '#ff8f8f', 0.45) };
  // The dump bed is most of that truck: it takes a softer tone of the same paint.
  if (kind === 'dump') Object.assign(c, { part: mix(main, '#ffffff', 0.26), partLight: mix(main, '#ffffff', 0.62), partDeep: mix(main, deep, 0.7) });
  return { c, defs };
}

/** A truck: 'dump' | 'fire' | 'tow'. */
export function truckSvg(kind: TruckKind, opts: TruckOpts = {}): string {
  const k: TruckKind = kind in TRUCKS ? kind : 'dump';
  const build = opts.build ?? {};
  const { c, defs } = painted(k, TRUCKS[k], build);
  const [bx, by, br] = TRUCK_BADGE[k];
  const oneWheel = (x: number): string => (build.wheels ? partWheel(build.wheels, x, 78, 14) : wheel(x, 78, 14, c.cap));
  const body =
    defs +
    group('rh-shadow', shadow(61, 92.4, 53, 4.6)) +
    group(
      'rh-body',
      (build.flag ? flagMarkup(build.flag) : '') +
        TRUCK_REAR[k](c, opts) +
        (build.stripe ? stripeOn(k, build.stripe, 'rear') : '') +
        truckCab(c, k, build) +
        (build.light ? lightMarkup(build.light) : TRUCK_ROOF[k]()) +
        (build.horn ? hornMarkup(build.horn) : '') +
        mud(k, opts.mud ?? 0) +
        truckLights(),
    ) +
    oneWheel(30) +
    oneWheel(90) +
    badge(opts.photo, bx, by, br) +
    (opts.shiny ? shine() : '');
  return svg(CHAR_VIEWBOX, body, { className: `rh-char rh-truck rh-truck-${k}` });
}

/* ------------------------------------------------------------------ */
/* Unicorns                                                            */
/* ------------------------------------------------------------------ */

interface Coat {
  body: string;
  light: string;
  shade: string;
  far: string;
  hoof: string;
  hoofFar: string;
  crown: [string, string];
  ear: string;
  blush: string;
  mouth: string;
  mane: Exclude<ManeColor, 'rainbow'>;
  mark: StickerKind;
}

const UNICORNS: Record<UnicornLook, Coat> = {
  blossom: {
    body: '#fff7ec',
    light: '#ffffff',
    shade: '#f5e3d6',
    far: '#ecd6c8',
    hoof: '#f3a5c4',
    hoofFar: '#e58fb2',
    crown: ['#ffd166', '#f2b233'],
    ear: '#f9bcd3',
    blush: '#ff9db5',
    mouth: '#d98aa0',
    mane: 'pink',
    mark: 'heart',
  },
  starlight: {
    body: '#dccff8',
    light: '#eee7fd',
    shade: '#c6b5ee',
    far: '#b8a6e5',
    hoof: '#9f89d8',
    hoofFar: '#8a74c6',
    crown: ['#ffd166', '#f2b233'],
    ear: '#f3c6e6',
    blush: '#f7a8d0',
    mouth: '#9479cc',
    mane: 'aqua',
    mark: 'star',
  },
  sunny: {
    body: '#ffd4b0',
    light: '#ffe7d0',
    shade: '#f8bc93',
    far: '#f0ad82',
    hoof: '#e8905f',
    hoofFar: '#d67d4e',
    crown: ['#c9a6f2', '#a47fe0'],
    ear: '#ffb3a2',
    blush: '#ff9f8f',
    mouth: '#d5805a',
    mane: 'gold',
    mark: 'flower',
  },
};

/** Mane and tail colours: [light lock, main, deep lock]. */
const MANES: Record<ManeColor, [string, string, string]> = {
  pink: ['#fcc5db', '#f79ac0', '#e4749f'],
  aqua: ['#b9ede7', '#7fd8d6', '#4fbcc0'],
  gold: ['#ffe596', '#ffc94f', '#f2a531'],
  violet: ['#dcc8f8', '#b68ae8', '#8a5cc9'],
  rainbow: ['#ffe08a', '#f79ac0', '#7fd8d6'],
  red: ['#f9bab4', '#f1837e', '#d8605f'],
  orange: ['#ffd3a8', '#ffb070', '#ec8d48'],
  yellow: ['#fff0b0', '#ffdf74', '#efb63c'],
  green: ['#c4ebc8', '#8fd3a0', '#62b57b'],
  blue: ['#b3d9f7', '#6fb4ee', '#468fd3'],
  purple: ['#ddcdf9', '#b99aee', '#9172d2'],
  white: ['#ffffff', '#f3ecf6', '#d6cbe4'],
  brown: ['#e6cab2', '#c79a78', '#a37756'],
  silver: ['#ececf6', '#cfcfe2', '#a9a8c6'],
};
/** The extra strand that makes a rainbow mane read as many colours. */
const RAINBOW_STRAND = '#c2a3ee';

/**
 * A leg with a gentle taper: a soft thigh, a rounded knee, a slim cannon and
 * a small flared hoof. `cx` is the centre line, `wTop` / `wLow` the widths.
 */
function leg(cx: number, top: number, bottom: number, wTop: number, wLow: number, fill: string, hoof: string, knee: string | null): string {
  const a = wTop / 2;
  const b = wLow / 2;
  const kneeY = top + (bottom - top) * 0.5;
  const foot = `L${n(cx - b - 1)} ${n(bottom - 3)}Q${n(cx - b - 1)} ${n(bottom)} ${n(cx - b + 2)} ${n(bottom)}H${n(cx + b - 2)}Q${n(cx + b + 1)} ${n(bottom)} ${n(cx + b + 1)} ${n(bottom - 3)}`;
  return group(
    'rh-leg',
    path(
      `M${n(cx - a)} ${n(top)}C${n(cx - a)} ${n(kneeY - 4)} ${n(cx - b - 1.2)} ${n(kneeY - 1)} ${n(cx - b)} ${n(kneeY + 4)}L${n(cx - b)} ${n(bottom - 8)}${foot}L${n(cx + b)} ${n(bottom - 8)}L${n(cx + b)} ${n(kneeY + 4)}C${n(cx + b + 1.2)} ${n(kneeY - 1)} ${n(cx + a)} ${n(kneeY - 4)} ${n(cx + a)} ${n(top)}Z`,
      fill,
    ) +
      (knee ? ellipse(cx - 0.6, kneeY - 0.5, b * 0.62, 2.3, knee, { opacity: 0.75 }) : '') +
      path(`M${n(cx - b - 0.3)} ${n(bottom - 7.6)}${foot}L${n(cx + b + 0.3)} ${n(bottom - 7.6)}Z`, hoof),
  );
}

type StickerDraw = (x: number, y: number, s: number, fill: string) => string;
const STICKERS: Record<StickerKind, StickerDraw> = {
  heart: (x, y, s, fill) =>
    path(
      `M${n(x)} ${n(y + 3.6 * s)}C${n(x - 6 * s)} ${n(y - 0.6 * s)} ${n(x - 3.4 * s)} ${n(y - 4.8 * s)} ${n(x)} ${n(y - 1.6 * s)}C${n(x + 3.4 * s)} ${n(y - 4.8 * s)} ${n(x + 6 * s)} ${n(y - 0.6 * s)} ${n(x)} ${n(y + 3.6 * s)}Z`,
      fill,
    ),
  star: (x, y, s, fill) => soft(starPath(x, y, 4.6 * s), fill, 1.2 * s),
  moon: (x, y, s, fill) =>
    path(
      `M${n(x + 1.5 * s)} ${n(y - 4.6 * s)}A${n(4.8 * s)} ${n(4.8 * s)} 0 1 0 ${n(x + 4.4 * s)} ${n(y + 2.4 * s)}A${n(3.9 * s)} ${n(3.9 * s)} 0 0 1 ${n(x + 1.5 * s)} ${n(y - 4.6 * s)}Z`,
      fill,
    ),
  flower: (x, y, s, fill) => {
    let petals = '';
    for (let i = 0; i < 5; i += 1) {
      const a = ((-90 + i * 72) * Math.PI) / 180;
      petals += circle(x + 2.7 * s * Math.cos(a), y + 2.7 * s * Math.sin(a), 2.1 * s, fill);
    }
    return petals + circle(x, y, 1.5 * s, palette.gold);
  },
};
/** Bright colours for a sticker the player chose (the look's own mark is tone on tone). */
const STICKER_FILL: Record<StickerKind, string> = { heart: '#f1837e', star: '#ffc94f', moon: '#8fa8f0', flower: '#f79ac0' };

/**
 * Crowns are drawn on the head, around x = 88.5 with the band at y = 15.4.
 * Each kind's own box (4:3, edge to edge) is the viewBox of the loose crown.
 */
const crownBox = (w: number, bottom = 16.3): string => `${n(88.5 - w / 2)} ${n(bottom - w * 0.75)} ${n(w)} ${n(w * 0.75)}`;
const CROWN_BOX: Record<CrownKind | 'default', string> = {
  default: crownBox(15.4),
  gold: crownBox(19.4),
  flowers: crownBox(18.4, 17.4),
  stars: crownBox(17),
};
const CROWNS: Record<CrownKind | 'default', (gem: string, tones: [string, string]) => string> = {
  /** The look's own little crown: three points and one gem. */
  default: (gem, [main, deep]) =>
    soft('M82.6 15.4L81.6 7.8L85.7 11L88.5 6L91.3 11L95.4 7.8L94.4 15.4Z', main, 1.5) +
    soft('M82.3 13H94.7L94.4 15.4H82.6Z', deep, 1.5) +
    circle(88.5, 10.8, 1.4, gem),
  /** A grander golden crown with pearls on its points. */
  gold: () =>
    soft('M81.4 15.4L79.8 6.6L85 10.6L88.5 4.4L92 10.6L97.2 6.6L95.6 15.4Z', palette.gold, 1.6) +
    soft('M81 12.8H96L95.6 15.4H81.4Z', palette.goldDeep, 1.6) +
    circle(79.8, 5.6, 1.6, palette.goldSoft) +
    circle(88.5, 3.5, 1.7, palette.goldSoft) +
    circle(97.2, 5.6, 1.6, palette.goldSoft) +
    circle(88.5, 10.4, 1.7, '#f1837e') +
    circle(84, 12.2, 0.9, '#7fd8d6') +
    circle(93, 12.2, 0.9, '#7fd8d6'),
  /** A little garland of three flowers. */
  flowers: () =>
    stroke('M81.5 14.6Q88.5 10.6 95.5 13.6', palette.leaf, 2.4) +
    circle(82.6, 12.6, 3, palette.petalPink) +
    circle(88.5, 10.2, 3.4, palette.petalWhite) +
    circle(94.4, 11.6, 3, palette.petalLilac) +
    circle(82.6, 12.6, 1.1, palette.gold) +
    circle(88.5, 10.2, 1.2, palette.gold) +
    circle(94.4, 11.6, 1.1, palette.gold),
  /** A slim band with one star. */
  stars: () =>
    stroke('M81.8 14.4Q88.5 11.6 95.2 13.4', palette.goldDeep, 2.6) +
    soft(starPath(88.5, 8.2, 5), palette.gold, 1.4) +
    circle(82.4, 12.4, 1.3, palette.goldSoft) +
    circle(94.6, 11.6, 1.3, palette.goldSoft),
};

const crownGem = (look: UnicornLook, c: Coat): string => (look === 'sunny' ? palette.goldSoft : MANES[c.mane][1]);

/** Crown markup in head coordinates (shared by the unicorn and the loose crown sprite). */
function crownMarkup(kind: CrownKind | 'default', look: UnicornLook): string {
  const c = UNICORNS[look] ?? UNICORNS.blossom;
  return (CROWNS[kind] ?? CROWNS.default)(crownGem(look, c), c.crown);
}

/** A crown on its own, in a 4:3 box that it fills. 'default' is the look's own little crown. */
export function looseCrownSvg(kind: CrownKind | 'default', look: UnicornLook): string {
  return svg(CROWN_BOX[kind] ?? CROWN_BOX.default, crownMarkup(kind, look), { className: `rh-crown-loose rh-crown-${kind}` });
}

/** Whatever is on the unicorn's head, on its own in a 4:3 box: the hat, or its little crown. */
export function looseHeadwearSvg(look: UnicornLook, crown: CrownKind | null, hat: Outfit['hat']): string {
  return hat ? svg(hatBox(hat), hatMarkup(hat), { className: 'rh-crown-loose' }) : looseCrownSvg(crown ?? 'default', look);
}

/** A unicorn: 'blossom' | 'starlight' | 'sunny'. */
export function unicornSvg(look: UnicornLook, opts: UnicornOpts = {}): string {
  const k: UnicornLook = look in UNICORNS ? look : 'blossom';
  const c = UNICORNS[k];
  const decor = opts.decor ?? null;
  const o = opts.outfit ?? {};
  const maneKey: ManeColor = decor?.mane && decor.mane in MANES ? decor.mane : c.mane;
  const rainbow = maneKey === 'rainbow';
  const [maneLight, mane, maneDeep] = MANES[maneKey];

  const tail = group(
    'rh-tail',
    path('M31 52C18 43 5 51.6 5.6 67C6 80 13.6 89 23.4 90.6C17.6 82 18.6 74.6 24.6 70.4C30 66.6 33.4 59.6 31 52Z', mane) +
      path('M28 54.6C19 50.4 11.4 56.6 11.6 67.4C11.8 75.6 14.6 81.6 18.6 85.6C15.2 77 17.4 70 22.4 66.4C26.6 63.4 29.2 59.6 28 54.6Z', maneLight) +
      path('M5.6 67C6 80 13.6 89 23.4 90.6C18.2 86 13.9 80 12.6 72.4C9.8 71.8 7.2 70.2 5.6 67Z', maneDeep) +
      (rainbow ? stroke('M26.5 51.6C16 46.6 8.6 54 8.6 65', RAINBOW_STRAND, 3) : ''),
  );

  const farLegs = leg(42.4, 66, 90.6, 13, 9.6, c.far, c.hoofFar, null) + leg(67.6, 66, 90.6, 13, 9.6, c.far, c.hoofFar, null);
  const nearLegs = leg(35.6, 64, 92, 16, 11, c.body, c.hoof, c.light) + leg(74.4, 64, 92, 16, 11, c.body, c.hoof, c.light);

  // The look's own flank mark is tone on tone; a chosen sticker is bigger and bright.
  const sticker = decor?.sticker
    ? group('rh-sticker', circle(39.6, 60.6, 7.6, c.light, { opacity: 0.9 }) + STICKERS[decor.sticker](39.6, 60.6, 1.18, STICKER_FILL[decor.sticker]))
    : group('rh-mark', STICKERS[c.mark](39.5, 61, 1, k === 'blossom' ? maneLight : mane), { opacity: 0.8 });

  const torso =
    path('M26 62C26 47 37 44 50 44H66C80 44 86 52 86 62C86 74 78 80 66 80H44C32 80 26 74 26 62Z', c.body) +
    path('M42 74.6Q55 78.6 68 74.6V80H42Z', c.shade) +
    ellipse(44, 50.4, 11.5, 4, c.light) +
    sticker;

  const neck = path('M61 58C63 46 66 34 71 25L97 32C93 44 89 55 85 64Z', c.body);

  const head = circle(87, 30, 16.5, c.body) + ellipse(101.5, 38.6, 10.6, 8.6, c.body) + ellipse(103.4, 39, 7.4, 6, c.light);

  const maneG = group(
    'rh-mane',
    path('M86 13.4C77 7.4 65.6 9.4 62 20C59.6 27 60.4 31 56 37C51 44 49 51.6 53 58.4C55 61.6 59 62.6 62.4 61.4C61.4 55.4 64 50 67 44C70.4 36.6 72.4 27 78.4 20C80.4 17.4 83.6 15.4 86 13.4Z', mane) +
      path('M81 13C72.6 11.6 67.6 16.6 66 24C64.6 31 61.6 35 59.4 40.6C63.6 37.4 67.4 32.6 69.4 26.4C71.2 20.8 75 16 81 13Z', maneLight) +
      path('M56 37C51 44 49 51.6 53 58.4C55 61.6 59 62.6 62.4 61.4C59.4 59 57.6 55 57.8 50C58 46 59.4 42.6 61.6 39.6C59.6 40 57.6 39 56 37Z', maneDeep) +
      (rainbow ? stroke('M82 15.4C76 17 73.6 22 71.6 28.4C69.6 35 66.4 40 63.6 45.6', RAINBOW_STRAND, 3) : ''),
  );

  // Ear, crown and horn each get their own bit of the crest so none of them touch.
  const ear = group(
    null,
    path('M72.6 20C69.6 12 70.6 5 74.2 2.4C79.4 5 82.6 10.6 82.4 16.4Z', c.body) + path('M74.6 17.2C72.9 12 73.3 7.8 75.2 6C78.1 8 79.7 11.6 79.7 15.2Z', c.ear),
    { transform: 'translate(-3.4 1.6) rotate(-9 77 18)' },
  );

  const hornStripe = rainbow ? RAINBOW_STRAND : mane;
  // Hooks sit on inner groups without a transform attribute, so a CSS transform never displaces them.
  const horn = group(
    null,
    group(
      'rh-horn',
      soft('M93.3 17.1L100.6 21.7L106.4 5.4Q106.8 3.6 105.2 4.6Z', '#fff3d2', 1.8) +
        stroke('M98.2 11.2L103.6 14.6', hornStripe, 2.2) +
        stroke('M101.8 7.6L105 9.6', hornStripe, 2),
    ),
    { transform: 'translate(2.2 0.4)' },
  );

  const crownKind: CrownKind | 'default' = decor?.crown ?? 'default';
  const crownG = opts.noCrown
    ? ''
    : o.hat
      ? group(null, group('rh-crown', hatMarkup(o.hat)), { transform: 'translate(-0.6 0.6) rotate(-6 88.5 15)' })
      : group(null, group('rh-crown', crownMarkup(crownKind, k)), {
        transform: crownKind === 'default' ? 'translate(-0.6 1) rotate(-6 88.5 15)' : 'translate(-0.6 0.6) rotate(-6 88.5 15) translate(8.85 1.5) scale(0.9)',
      });

  const face =
    circle(90.4, 40.2, 4.4, c.blush, { opacity: 0.55 }) +
    circle(108.2, 36.2, 1.3, c.mouth, { opacity: 0.7 }) +
    stroke('M100.8 42.8Q104.9 47 109 42.6', c.mouth, 2.1) +
    group('rh-eyes-open', ellipse(93.4, 30, 4.4, 5.5, palette.eye) + circle(95, 27.8, 1.7, palette.eyeShine) + circle(92, 32.6, 0.8, palette.eyeShine)) +
    group('rh-eyes-closed', stroke('M88.8 30Q93.4 35 98 30', palette.eye, 2.4), { opacity: 0 });

  const body =
    group('rh-shadow', shadow(58, 92.4, 40, 4.2)) +
    group(
      'rh-body',
      tail +
        farLegs +
        (o.boots ? wear.boots(o.boots, 'far') : '') +
        torso +
        nearLegs +
        (o.boots ? wear.boots(o.boots, 'near') : '') +
        (o.cape ? group('rh-wear', wear.cape(o.cape)) : '') +
        (o.saddle ? group('rh-wear', wear.saddle(o.saddle)) : '') +
        // A chosen sticker is never hidden by the cloth: it is worn on top.
        (decor?.sticker && (o.cape || o.saddle) ? sticker : '') +
        neck +
        (o.neck ? group('rh-wear', wear.neck(o.neck)) : '') +
        badge(opts.photo, 75.4, 63.4, 6.8) +
        `<g transform="translate(-9.29 3.5) scale(1.07)">${group('rh-head', head + maneG + ear + crownG + horn + face)}</g>`,
    );

  return svg(CHAR_VIEWBOX, body, { className: `rh-char rh-unicorn rh-unicorn-${k}` });
}

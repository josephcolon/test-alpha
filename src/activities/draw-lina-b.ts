/**
 * Pieces for two player one activities, Crown pattern and Paint the rainbow:
 * the round planners (pure, unit tested) and their drawings (pure functions
 * returning SVG markup in the soft toy look: no outlines, no filters, no masks).
 * No DOM access here, so the tests can import it directly.
 */
import { paint, palette } from '../art';
import type { Rng } from '../core/rng';

const SHADOW = '#4a4466';

const svg = (viewBox: string, body: string, extra = ''): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" aria-hidden="true" focusable="false"${extra}>${body}</svg>`;

const n = (v: number): string => (Math.round(v * 100) / 100).toString();

/* ====================================================================== */
/* Crown pattern                                                          */
/* ====================================================================== */

/**
 * Each gem has its own shape AND its own colour, so a pattern can be read by
 * shape alone (colour-blind friendly) or by colour alone.
 */
export const GEM_KINDS = ['heart', 'square', 'star', 'round', 'triangle', 'drop', 'moon', 'flower'] as const;
export type GemKind = (typeof GEM_KINDS)[number];
/** The gems in the box from the first day; the others join as the game grows. */
export const FIRST_GEMS: readonly GemKind[] = GEM_KINDS.slice(0, 5);

export type PatternType = 'AB' | 'AAB' | 'ABB' | 'ABC';
export const PATTERN_UNITS: Record<PatternType, number[]> = {
  AB: [0, 1],
  AAB: [0, 0, 1],
  ABB: [0, 1, 1],
  ABC: [0, 1, 2],
};

/** Sockets on the crown. */
export const SOCKETS = 6;

/**
 * Pairs a child could never mix up: different shape and clearly different
 * colour (no pink with violet, no blue with violet or green, no yellow with green).
 */
export const FAR_PAIRS: ReadonlyArray<readonly [GemKind, GemKind]> = [
  ['heart', 'square'],
  ['heart', 'round'],
  ['heart', 'star'],
  ['star', 'square'],
  ['star', 'triangle'],
  ['round', 'triangle'],
];

export const isFarPair = (a: GemKind, b: GemKind): boolean =>
  FAR_PAIRS.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

export interface PatternRound {
  type: PatternType;
  /** The gems standing for A, B (and C). */
  unit: GemKind[];
  /** What belongs in every socket, left to right. */
  sequence: GemKind[];
  /** Empty sockets, filled in this order. */
  blanks: number[];
  /** The gems offered, in display order (2 or 3, all different). */
  choices: GemKind[];
}

/** The patterns for each level. Level 2 follows the grown-up's curriculum (AB, AAB). */
export function patternTypes(level: number, curriculum: readonly string[]): PatternType[] {
  if (level <= 1) return ['AB'];
  if (level === 2) {
    const ok = curriculum.filter((p): p is PatternType => p === 'AB' || p === 'AAB');
    return ok.length > 0 ? ok : ['AB'];
  }
  return ['AAB', 'ABB', 'ABC'];
}

/**
 * Plan one round. Level 1: AB with two very different gems, the last socket
 * empty, two choices. Level 2: AB or AAB, the last socket empty, three
 * choices. Level 3: AAB, ABB or ABC, one empty socket in the middle or the
 * last two empty, three choices. Pure apart from the rng.
 */
export function planPattern(level: number, curriculum: readonly string[], rng: Rng, kinds: readonly GemKind[] = FIRST_GEMS): PatternRound {
  const lv = Math.min(3, Math.max(1, Math.round(level) || 1));
  const type = rng.pick(patternTypes(lv, curriculum));
  const size = new Set(PATTERN_UNITS[type]).size;

  let unit: GemKind[];
  if (lv === 1) unit = rng.shuffle(rng.pick(FAR_PAIRS));
  else unit = rng.sample(kinds, size);

  const sequence = Array.from({ length: SOCKETS }, (_, i) => unit[PATTERN_UNITS[type][i % PATTERN_UNITS[type].length]]);

  let blanks: number[];
  if (lv < 3) blanks = [SOCKETS - 1];
  else if (rng.chance(0.5)) blanks = [SOCKETS - 2, SOCKETS - 1];
  else blanks = [rng.pick([3, 4])];

  // Two choices at level 1, three after: the pattern's gems plus, if needed, one more.
  const offered = unit.slice();
  if (lv > 1 && offered.length < 3) {
    const spare = kinds.filter((g) => !offered.includes(g));
    offered.push(rng.pick(spare));
  }
  return { type, unit, sequence, blanks, choices: rng.shuffle(offered) };
}

const GEM_LOOK: Record<GemKind, { main: string; deep: string; light: string }> = {
  heart: { main: '#f79ac0', deep: '#e4749f', light: '#fcc9de' },
  square: { main: '#6fb4ee', deep: '#4b93d4', light: '#b8dbf8' },
  star: { main: '#ffd65e', deep: '#f2b233', light: '#fff1c4' },
  round: { main: '#8fd3a0', deep: '#63b27a', light: '#c9edd0' },
  triangle: { main: '#b99aee', deep: '#9172d4', light: '#ded0f9' },
  drop: { main: '#7fd3d6', deep: '#51b0b6', light: '#c6eff0' },
  moon: { main: '#ffb57d', deep: '#e98f50', light: '#ffdcc0' },
  flower: { main: '#f2897f', deep: '#d9655c', light: '#fbc7c0' },
};

/** The colour that stands for a gem (for sparkles). */
export const gemColour = (kind: GemKind): string => GEM_LOOK[kind].main;

function starD(cx: number, cy: number, outer: number, inner: number): string {
  let d = '';
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? outer : inner;
    const a = ((-90 + i * 36) * Math.PI) / 180;
    d += `${i === 0 ? 'M' : 'L'}${n(cx + r * Math.cos(a))} ${n(cy + r * Math.sin(a))}`;
  }
  return `${d}Z`;
}

/** One gem body in the 100 x 100 box; `attrs` go on the shape. */
function gemShape(kind: GemKind, fill: string, attrs = ''): string {
  switch (kind) {
    case 'heart':
      return `<path d="M50 90C20 70 7 52 11 33C15 15 38 10 50 27C62 10 85 15 89 33C93 52 80 70 50 90Z" fill="${fill}"${attrs}/>`;
    case 'square':
      return `<rect x="12" y="12" width="76" height="76" rx="17" fill="${fill}"${attrs}/>`;
    case 'star':
      return `<path d="${starD(50, 53, 43, 22)}" fill="${fill}" stroke="${fill}" stroke-width="9" stroke-linejoin="round"${attrs}/>`;
    case 'round':
      return `<circle cx="50" cy="50" r="40" fill="${fill}"${attrs}/>`;
    case 'triangle':
      return `<path d="M50 12L90 84H10Z" fill="${fill}" stroke="${fill}" stroke-width="14" stroke-linejoin="round"${attrs}/>`;
    case 'drop':
      return `<path d="M50 6C62 26 84 44 84 62A34 32 0 0 1 16 62C16 44 38 26 50 6Z" fill="${fill}"${attrs}/>`;
    case 'moon':
      return `<path d="M62 9A42 42 0 1 0 91 62A33 33 0 0 1 62 9Z" fill="${fill}" stroke="${fill}" stroke-width="6" stroke-linejoin="round"${attrs}/>`;
    case 'flower':
      return `<path d="${[0, 1, 2, 3, 4, 5].map((i) => { const a = (i * Math.PI) / 3; const x = n(50 + 25 * Math.sin(a)); const y = n(50 - 25 * Math.cos(a)); return `M${x} ${y}m-19 0a19 19 0 1 0 38 0a19 19 0 1 0 -38 0`; }).join('')}M26 50a24 24 0 1 0 48 0a24 24 0 1 0 -48 0" fill="${fill}"${attrs}/>`;
  }
}

/** Where the cut face sits on each gem. */
const FACE_AT: Record<GemKind, [number, number]> = {
  heart: [50, 45],
  square: [50, 50],
  star: [50, 55],
  round: [50, 50],
  triangle: [50, 60],
  drop: [50, 60],
  moon: [37, 56],
  flower: [50, 50],
};

/** A chunky cut gem: a darker lip below, the body, a pale cut face and a glint. viewBox 0 0 100 100. */
export function patternGemSvg(kind: GemKind): string {
  const c = GEM_LOOK[kind];
  const [fx, fy] = FACE_AT[kind];
  const face = `transform="translate(${fx} ${fy}) scale(0.5) translate(${-fx} ${-fy})"`;
  return svg(
    '0 0 100 100',
    gemShape(kind, c.deep, ' transform="translate(0 5)"') +
      gemShape(kind, c.main) +
      gemShape(kind, c.light, ` ${face} opacity="0.75"`) +
      `<ellipse cx="${fx - 12}" cy="${fy - 15}" rx="6" ry="3.6" fill="#ffffff" opacity="0.85" transform="rotate(-30 ${fx - 12} ${fy - 15})"/>`,
    ' style="overflow:visible"',
  );
}

/** The crown drawing: viewBox 0 0 CROWN.w CROWN.h. Socket i is centred at (socketX(i), CROWN.socketY). */
export const CROWN = { w: 440, h: 128, socketY: 88, socketR: 27, pitch: 68 } as const;
export const socketX = (i: number): number => CROWN.w / 2 + (i - (SOCKETS - 1) / 2) * CROWN.pitch;

export function patternCrownSvg(): string {
  const gold = palette.gold;
  const deep = palette.goldDeep;
  const light = palette.goldSoft;
  // Five rounded points rising from the band, the middle one tallest.
  const tips = [
    [34, 18],
    [127, 12],
    [220, 4],
    [313, 12],
    [406, 18],
  ];
  let points = `M16 62`;
  tips.forEach(([x, y], i) => {
    points += `L${x} ${y}`;
    if (i < tips.length - 1) points += `L${(x + tips[i + 1][0]) / 2} 46`;
  });
  points += 'L424 62Z';
  const balls = tips
    .map(([x, y]) => `<circle cx="${x}" cy="${y - 1}" r="9" fill="${deep}"/><circle cx="${x}" cy="${y - 3}" r="8.4" fill="${light}"/><circle cx="${x - 2.4}" cy="${y - 5.6}" r="2.4" fill="#ffffff" opacity="0.85"/>`)
    .join('');
  let sockets = '';
  for (let i = 0; i < SOCKETS; i += 1) {
    const x = socketX(i);
    sockets +=
      `<circle cx="${n(x)}" cy="${CROWN.socketY + 1.5}" r="${CROWN.socketR + 1}" fill="${deep}"/>` +
      `<circle cx="${n(x)}" cy="${CROWN.socketY}" r="${CROWN.socketR - 1}" fill="#fff6dc"/>` +
      `<path d="M${n(x - CROWN.socketR + 6)} ${CROWN.socketY + 8}A${CROWN.socketR - 6} ${CROWN.socketR - 6} 0 0 0 ${n(x + CROWN.socketR - 6)} ${CROWN.socketY + 8}" fill="none" stroke="#f3e2b4" stroke-width="4" stroke-linecap="round"/>`;
  }
  return svg(
    `0 0 ${CROWN.w} ${CROWN.h}`,
    `<ellipse cx="220" cy="${CROWN.h - 3}" rx="206" ry="5" fill="${SHADOW}" opacity="0.12"/>` +
      `<path d="${points}" fill="${deep}" stroke="${deep}" stroke-width="10" stroke-linejoin="round" transform="translate(0 4)"/>` +
      `<path d="${points}" fill="${gold}" stroke="${gold}" stroke-width="10" stroke-linejoin="round"/>` +
      balls +
      `<rect x="6" y="56" width="428" height="66" rx="20" fill="${deep}"/>` +
      `<rect x="6" y="50" width="428" height="66" rx="20" fill="${gold}"/>` +
      `<rect x="18" y="54" width="404" height="9" rx="4.5" fill="${light}" opacity="0.9"/>` +
      sockets,
    ' style="overflow:visible"',
  );
}

/** The empty socket's soft dashed ring (sits over an empty socket). viewBox 0 0 60 60. */
export function emptySocketSvg(): string {
  return svg(
    '0 0 60 60',
    `<circle cx="30" cy="30" r="25" fill="#ffffff" opacity="0.65"/>` +
      `<circle cx="30" cy="30" r="25" fill="none" stroke="${palette.p1}" stroke-width="4" stroke-dasharray="8 7" stroke-linecap="round" opacity="0.9"/>`,
  );
}

/* ====================================================================== */
/* Paint the rainbow                                                      */
/* ====================================================================== */

/** The classic order, outermost first: one tap on each stripe gives a rainbow anyone knows. */
export const RAINBOW_CLASSIC: readonly string[] = [paint.red, paint.orange, paint.yellow, paint.green, paint.blue, paint.purple];
/** Tapping a painted stripe again moves it on through these soft colours. */
export const RAINBOW_CYCLE: readonly string[] = [
  paint.red,
  paint.orange,
  paint.yellow,
  paint.green,
  paint.blue,
  paint.purple,
  paint.pink,
  paint.aqua,
];

export const STRIPES = RAINBOW_CLASSIC.length;

/** The rainbow in root units: centre of the arch, outer and inner radius. */
export interface Arch {
  cx: number;
  cy: number;
  outer: number;
  inner: number;
  stripes: number;
}

/** Where the rainbow stands in the activity (root units): centred between the portraits, feet near the bottom. */
export const RAINBOW_ARCH: Arch = { cx: 347, cy: 336, outer: 196, inner: 64, stripes: STRIPES };

export const bandOf = (a: Arch): number => (a.outer - a.inner) / a.stripes;
/** Radius of the middle of stripe i (0 = outermost). */
export const stripeRadius = (a: Arch, i: number): number => a.outer - bandOf(a) * (i + 0.5);

/** Which stripe a point belongs to: the band its distance from the centre falls in, clamped to the rainbow. */
export function stripeAt(a: Arch, x: number, y: number): number {
  const d = Math.hypot(x - a.cx, y - a.cy);
  const i = Math.floor((a.outer - d) / bandOf(a));
  return Math.min(a.stripes - 1, Math.max(0, i));
}

/**
 * The stripe a tap paints. A band is thin for a small finger, so while some
 * stripes are still unpainted a tap reaches the nearest unpainted one if it
 * lies within one band of the finger (its own band or the near half of a
 * neighbour). Otherwise, as when all are painted, the stripe under the finger.
 */
export function paintTarget(a: Arch, x: number, y: number, painted: ReadonlyArray<string | null>): number {
  const under = stripeAt(a, x, y);
  if (painted[under] === null || painted[under] === undefined) return under;
  const d = Math.hypot(x - a.cx, y - a.cy);
  let best = -1;
  let bestGap = Infinity;
  for (let i = 0; i < a.stripes; i += 1) {
    if (painted[i] !== null && painted[i] !== undefined) continue;
    const gap = Math.abs(d - stripeRadius(a, i));
    if (gap < bestGap) {
      best = i;
      bestGap = gap;
    }
  }
  return best >= 0 && bestGap <= bandOf(a) ? best : under;
}

/** The colour a stripe takes on its next tap: its classic colour first, then on round the cycle. */
export function nextColour(stripe: number, current: string | null): string {
  if (current === null) return RAINBOW_CLASSIC[stripe % RAINBOW_CLASSIC.length];
  const at = RAINBOW_CYCLE.indexOf(current);
  return RAINBOW_CYCLE[(at + 1) % RAINBOW_CYCLE.length];
}

/** What the board receives: every stripe painted, outermost first (unpainted ones get their classic colour). */
export function finalColours(painted: ReadonlyArray<string | null>): string[] {
  return painted.map((c, i) => c ?? RAINBOW_CLASSIC[i % RAINBOW_CLASSIC.length]);
}

/** A point on stripe i at an angle in degrees (90 = the top of the arch). */
export function stripePoint(a: Arch, i: number, deg: number): { x: number; y: number } {
  const r = stripeRadius(a, i);
  const t = (deg * Math.PI) / 180;
  return { x: a.cx + Math.cos(t) * r, y: a.cy - Math.sin(t) * r };
}

/** One arch band as a stroked half circle, in a box whose origin is (a.cx - a.outer - pad, a.cy - a.outer - pad). */
function arcPath(a: Arch, r: number, pad: number): string {
  const cx = a.outer + pad;
  const cy = a.outer + pad;
  return `M${n(cx - r)} ${n(cy)}A${n(r)} ${n(r)} 0 0 1 ${n(cx + r)} ${n(cy)}`;
}

/** Padding around the arch inside its box (room for the feet's clouds). */
export const ARCH_PAD = 30;
export const archBox = (a: Arch): { x: number; y: number; w: number; h: number } => ({
  x: a.cx - a.outer - ARCH_PAD,
  y: a.cy - a.outer - ARCH_PAD,
  w: (a.outer + ARCH_PAD) * 2,
  h: a.outer + ARCH_PAD * 2,
});

const archViewBox = (a: Arch): string => {
  const b = archBox(a);
  return `0 0 ${n(b.w)} ${n(b.h)}`;
};

/**
 * The unpainted rainbow: pale stripes with soft gaps between them, ready to
 * colour. Each stripe carries a faint wash of the colour its first tap gives,
 * over a soft lilac band, so the stripes read as "something to colour in" at
 * once on the cream sky, before the hand has painted one (no outlines).
 */
export function rainbowOutlineSvg(a: Arch): string {
  const band = bandOf(a);
  let body = '';
  // A soft shadow band behind the whole arch, and a pale band that shows the gaps between the stripes.
  body += `<path d="${arcPath(a, (a.outer + a.inner) / 2, ARCH_PAD)}" fill="none" stroke="${SHADOW}" stroke-opacity="0.1" stroke-width="${n(a.outer - a.inner + 8)}" transform="translate(0 5)"/>`;
  body += `<path d="${arcPath(a, (a.outer + a.inner) / 2, ARCH_PAD)}" fill="none" stroke="${SHADOW}" stroke-opacity="0.12" stroke-width="${n(a.outer - a.inner + 2)}"/>`;
  for (let i = 0; i < a.stripes; i += 1) {
    const r = stripeRadius(a, i);
    body += `<path d="${arcPath(a, r, ARCH_PAD)}" fill="none" stroke="#fffaf0" stroke-width="${n(band - 3)}"/>`;
    body += `<path d="${arcPath(a, r, ARCH_PAD)}" fill="none" stroke="${RAINBOW_CLASSIC[i % RAINBOW_CLASSIC.length]}" stroke-opacity="0.22" stroke-width="${n(band - 3)}"/>`;
  }
  return svg(archViewBox(a), body, ' style="overflow:visible"');
}

/** One painted stripe, the same size as the outline. */
export function rainbowStripeSvg(a: Arch, i: number, colour: string): string {
  const band = bandOf(a);
  const r = stripeRadius(a, i);
  const c = a.outer + ARCH_PAD;
  // A thin light line along the outer edge gives each stripe a little roundness.
  const hi = r + band / 2 - 3.5;
  return svg(
    archViewBox(a),
    `<path d="${arcPath(a, r, ARCH_PAD)}" fill="none" stroke="${colour}" stroke-width="${n(band - 1)}"/>` +
      `<path d="M${n(c - hi * 0.94)} ${n(c - hi * 0.34)}A${n(hi)} ${n(hi)} 0 0 1 ${n(c + hi * 0.94)} ${n(c - hi * 0.34)}" fill="none" stroke="#ffffff" stroke-opacity="0.3" stroke-width="2.4" stroke-linecap="round"/>`,
    ' style="overflow:visible"',
  );
}

/** The two clouds the rainbow's feet stand in, drawn above the stripes. Same box as the outline. */
export function rainbowCloudsSvg(a: Arch): string {
  const c = a.outer + ARCH_PAD;
  const footW = a.outer - a.inner;
  const puff = (x: number): string => {
    const s = footW / 140;
    return (
      `<g transform="translate(${n(x)} ${n(c + 4)}) scale(${n(s)})">` +
      `<ellipse cx="0" cy="24" rx="86" ry="7" fill="${SHADOW}" opacity="0.1"/>` +
      `<circle cx="-42" cy="-2" r="28" fill="#ffffff"/>` +
      `<circle cx="-4" cy="-14" r="36" fill="#ffffff"/>` +
      `<circle cx="38" cy="-2" r="27" fill="#ffffff"/>` +
      `<rect x="-74" y="-6" width="146" height="30" rx="15" fill="#ffffff"/>` +
      `<ellipse cx="-2" cy="16" rx="62" ry="6" fill="#f0edf8"/>` +
      `</g>`
    );
  };
  const mid = (a.outer + a.inner) / 2;
  return svg(archViewBox(a), puff(c - mid) + puff(c + mid), ' style="overflow:visible"');
}

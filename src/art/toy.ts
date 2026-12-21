/**
 * The "soft toy" drawing kit shared by the art files. Internal to src/art:
 * other lanes import from ./index only.
 *
 * The look in four rules:
 *   1. Every object is one chunky rounded piece in a gentle pastel.
 *   2. Shading is two flat patches: a lighter one up top, a darker one below.
 *   3. Pieces have "toy thickness": a darker lip along their lower edge.
 *   4. No outlines. Shadows are soft plum shapes at low opacity. No filters,
 *      no masks; gradients only in skies and time-of-day washes.
 *
 * A stroke in the same colour as its fill is used to round the corners of a
 * shape. It is never an outline.
 */
import { palette } from './palette';

type AttrValue = string | number | null | undefined | false;
export type Attrs = Record<string, AttrValue>;

/** Number to a short string: two decimals at most. */
export const n = (v: number): string => String(+v.toFixed(2));

/** Attribute string from an object; null, undefined and false are skipped. */
export function attrs(obj: Attrs): string {
  let out = '';
  for (const [k, v] of Object.entries(obj)) {
    if (v === null || v === undefined || v === false) continue;
    out += ` ${k}="${typeof v === 'number' ? n(v) : v}"`;
  }
  return out;
}

export const rect = (x: number, y: number, w: number, h: number, r: number, fill: string, extra: Attrs = {}): string =>
  `<rect${attrs({ x, y, width: w, height: h, rx: r || null, fill, ...extra })}/>`;
export const circle = (cx: number, cy: number, r: number, fill: string, extra: Attrs = {}): string =>
  `<circle${attrs({ cx, cy, r, fill, ...extra })}/>`;
export const ellipse = (cx: number, cy: number, rx: number, ry: number, fill: string, extra: Attrs = {}): string =>
  `<ellipse${attrs({ cx, cy, rx, ry, fill, ...extra })}/>`;
export const path = (d: string, fill: string, extra: Attrs = {}): string => `<path${attrs({ d, fill, ...extra })}/>`;
/** A filled shape whose corners are rounded by a stroke of its own colour. */
export const soft = (d: string, fill: string, round: number, extra: Attrs = {}): string =>
  path(d, fill, { stroke: fill, 'stroke-width': round, 'stroke-linejoin': 'round', ...extra });
/** A stroke used as a shape (a round-capped bar or a curved line), never as an outline. */
export const stroke = (d: string, colour: string, width: number, extra: Attrs = {}): string =>
  `<path${attrs({ d, fill: 'none', stroke: colour, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...extra })}/>`;
export const group = (cls: string | null, body: string, extra: Attrs = {}): string =>
  `<g${attrs({ class: cls, ...extra })}>${body}</g>`;
/** Place a fragment drawn around (0, 0). */
export const at = (x: number, y: number, body: string, s = 1, extra: Attrs = {}): string =>
  `<g${attrs({ transform: `translate(${n(x)} ${n(y)})${s === 1 ? '' : ` scale(${n(s)})`}`, ...extra })}>${body}</g>`;
/** Mirror a fragment left to right about the vertical line x = cx. */
export const flipAbout = (cx: number, body: string, on = true): string =>
  on ? `<g transform="translate(${n(2 * cx)} 0) scale(-1 1)">${body}</g>` : body;

/** Soft contact shadow on the ground. */
export const shadow = (cx: number, cy: number, rx: number, ry: number, opacity = 0.14): string =>
  ellipse(cx, cy, rx, ry, palette.shadow, { opacity });

export interface SvgOpts {
  className?: string;
  /** How a full-stage drawing fills its box. */
  fit?: 'slice' | 'meet';
}
/** Wrap markup in an <svg> element (decorative: hidden from assistive tech). */
export function svg(viewBox: string, body: string, opts: SvgOpts = {}): string {
  return (
    `<svg${attrs({
      xmlns: 'http://www.w3.org/2000/svg',
      viewBox,
      class: opts.className,
      preserveAspectRatio: opts.fit === 'slice' ? 'xMidYMid slice' : null,
      'aria-hidden': 'true',
      focusable: 'false',
    })}>` +
    body +
    '</svg>'
  );
}

/**
 * Lower-right shade crescent of a circle: the area between the circle's edge
 * (from angle a0 clockwise to a1, in degrees) and a flatter arc back.
 */
export function crescent(cx: number, cy: number, r: number, a0 = -25, a1 = 125, flat = 1.7): string {
  const p = (deg: number): [number, number] => [
    cx + r * Math.cos((deg * Math.PI) / 180),
    cy + r * Math.sin((deg * Math.PI) / 180),
  ];
  const [x0, y0] = p(a0);
  const [x1, y1] = p(a1);
  return `M${n(x0)} ${n(y0)}A${n(r)} ${n(r)} 0 0 1 ${n(x1)} ${n(y1)}A${n(r * flat)} ${n(r * flat)} 0 0 0 ${n(x0)} ${n(y0)}Z`;
}

/** A chunky five-point star path centred on (cx, cy). */
export function starPath(cx: number, cy: number, outer: number, inner = outer * 0.52, rotate = -90): string {
  let d = '';
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? outer : inner;
    const a = ((rotate + i * 36) * Math.PI) / 180;
    d += `${i === 0 ? 'M' : 'L'}${n(cx + r * Math.cos(a))} ${n(cy + r * Math.sin(a))}`;
  }
  return `${d}Z`;
}

/** The right half of the same star (tip, right points, bottom notch), for two-tone stars. */
export function starHalfPath(cx: number, cy: number, outer: number, inner = outer * 0.52): string {
  const pts: string[] = [];
  for (let i = 0; i <= 5; i += 1) {
    const r = i % 2 === 0 ? outer : inner;
    const a = ((-90 + i * 36) * Math.PI) / 180;
    pts.push(`${n(cx + r * Math.cos(a))} ${n(cy + r * Math.sin(a))}`);
  }
  return `M${pts.join('L')}Z`;
}

/** A chunky star with soft points: lip, face, highlight. Two-tone stars get a deeper right half. */
export function chunkyStar(cx: number, cy: number, r: number, main: string, deep: string, light: string, twoTone = false): string {
  return (
    soft(starPath(cx, cy + r * 0.17, r), deep, r * 0.32) +
    soft(starPath(cx, cy, r), main, r * 0.32) +
    (twoTone ? soft(starHalfPath(cx, cy, r), deep, r * 0.28, { opacity: 0.72 }) : '') +
    ellipse(cx - r * 0.2, cy - r * 0.3, r * 0.26, r * 0.17, light, {
      transform: `rotate(-28 ${n(cx - r * 0.2)} ${n(cy - r * 0.3)})`,
    })
  );
}

/** A small four-point sparkle. */
export function sparkle(cx: number, cy: number, r: number, fill: string, extra: Attrs = {}): string {
  const k = r * 0.24;
  return path(
    `M${n(cx)} ${n(cy - r)}Q${n(cx + k)} ${n(cy - k)} ${n(cx + r)} ${n(cy)}Q${n(cx + k)} ${n(cy + k)} ${n(cx)} ${n(cy + r)}Q${n(cx - k)} ${n(cy + k)} ${n(cx - r)} ${n(cy)}Q${n(cx - k)} ${n(cy - k)} ${n(cx)} ${n(cy - r)}Z`,
    fill,
    extra,
  );
}

/* ---------- Colour ---------- */

const hex2 = (v: number): string => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0');
/** Mix two #rrggbb colours: t = 0 gives a, t = 1 gives b. */
export function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (shift: number): string => {
    const x = (pa >> shift) & 255;
    const y = (pb >> shift) & 255;
    return hex2(x + (y - x) * t);
  };
  return `#${ch(16)}${ch(8)}${ch(0)}`;
}
/** Tint every #rrggbb colour in a fragment towards one colour (evening light on a daytime drawing). */
export const tint = (markup: string, towards: string, amount: number): string =>
  markup.replace(/#[0-9a-fA-F]{6}\b/g, (c) => mix(c, towards, amount));

/* ---------- Scenery pieces (fragments drawn around a base point at 0,0) ---------- */

export type TreeTint = 'leaf' | 'teal' | 'blossom';
const TREE_TINTS: Record<TreeTint, [string, string, string]> = {
  leaf: [palette.leaf, palette.leafLight, palette.leafShade],
  teal: [palette.leafTeal, palette.leafTealLight, palette.leafTealShade],
  blossom: [palette.blossomTree, palette.blossomTreeLight, palette.blossomTreeShade],
};

const trunk = (h = 18): string =>
  rect(-3.6, -h, 7.2, h + 1, 3.6, palette.trunk) + rect(0.4, -h, 3.2, h + 1, 1.6, palette.trunkShade, { opacity: 0.7 });

/** A ball on a peg: the plainest toy tree. */
export function roundTree(t: TreeTint = 'leaf'): string {
  const [main, light, shade] = TREE_TINTS[t];
  return (
    shadow(1, 0.5, 15, 3.6, 0.13) +
    trunk(16) +
    circle(0, -31, 19, main) +
    path(crescent(0, -31, 19, -20, 130, 1.6), shade) +
    ellipse(-6.5, -38, 8.5, 6.5, light)
  );
}

/** Three balls together: a fuller, cloud-shaped tree. */
export function cloudTree(t: TreeTint = 'leaf'): string {
  const [main, light, shade] = TREE_TINTS[t];
  return (
    shadow(1, 0.5, 19, 4, 0.13) +
    trunk(15) +
    circle(-9, -27, 14.5, main) +
    circle(10, -25, 12.5, main) +
    circle(1, -38, 15, main) +
    path(crescent(10, -25, 12.5, -10, 140, 1.6), shade) +
    path(crescent(-9, -27, 14.5, 30, 150, 1.5), shade) +
    ellipse(-4, -44.5, 7.5, 5.4, light)
  );
}

/** A stacked cone with soft corners. */
export function coneTree(t: TreeTint = 'teal'): string {
  const [main, light, shade] = TREE_TINTS[t];
  const tier = (w: number, top: number, bottom: number, fill: string): string => soft(`M0 ${top}L${w} ${bottom}H${-w}Z`, fill, 6);
  return (
    shadow(1, 0.5, 14, 3.4, 0.13) +
    trunk(12) +
    tier(13.5, -30, -11, main) +
    soft('M0 -11H13.5L7 -20Z', shade, 6) +
    tier(10.5, -47, -26, main) +
    soft('M-1 -45L-8 -30H-3Z', light, 3.4)
  );
}

export type TreeKind = 'round' | 'cloud' | 'cone';
export const TREES: Record<TreeKind, (t: TreeTint) => string> = { round: roundTree, cloud: cloudTree, cone: coneTree };

/** A low bush: half a ball sitting on the grass. */
export function bush(t: TreeTint = 'leaf', w = 13): string {
  const [main, light, shade] = TREE_TINTS[t];
  return (
    shadow(0.5, 0.4, w + 2, 2.8, 0.12) +
    path(`M${-w} 0A${w} ${n(w * 0.95)} 0 0 1 ${w} 0Z`, main) +
    path(`M${n(w * 0.1)} 0A${n(w * 1.3)} ${n(w * 1.3)} 0 0 0 ${n(w * 0.86)} ${n(-w * 0.5)}A${w} ${n(w * 0.95)} 0 0 1 ${w} 0Z`, shade) +
    ellipse(-w * 0.38, -w * 0.55, w * 0.36, w * 0.24, light)
  );
}

/** Meadow flowers are simple dots in a fixed little scatter. */
export function flowers(seedX: number, seedY: number, count = 5, spread = 16): string {
  const tints = [palette.petalPink, palette.petalWhite, palette.petalGold, palette.petalLilac, palette.petalWhite];
  let out = '';
  for (let i = 0; i < count; i += 1) {
    // Golden-angle steps keep the dots from lining up.
    const a = i * 2.39996 + seedX * 0.37;
    const r = spread * (0.35 + 0.65 * (((i * 7 + Math.abs(Math.round(seedY))) % 5) / 4));
    const x = seedX + Math.cos(a) * r;
    const y = seedY + Math.sin(a) * r * 0.42;
    out += circle(x, y, i % 2 === 0 ? 2.3 : 1.8, tints[(i + Math.abs(Math.round(seedX))) % tints.length] as string);
  }
  return out;
}

/** A puffy cloud: three balls on a pill. */
export function cloud(x: number, y: number, s = 1, opacity = 1): string {
  return at(
    x,
    y,
    rect(-30, -10, 60, 18, 9, palette.cloudShade) +
      circle(-13, -11, 11, palette.cloud) +
      circle(3, -16, 14, palette.cloud) +
      circle(17, -9, 9, palette.cloud) +
      rect(-30, -13, 60, 17, 8.5, palette.cloud),
    s,
    { opacity: opacity === 1 ? null : opacity },
  );
}

/** White toy fence: pickets with round tops on two rails. */
export function fence(x0: number, x1: number, y: number, step = 11.5): string {
  let out = ellipse((x0 + x1) / 2, y + 0.8, (x1 - x0) / 2 + 3, 2.6, palette.shadow, { opacity: 0.1 });
  out += rect(x0 - 2, y - 10.6, x1 - x0 + 4, 2.8, 1.4, palette.fenceShade) + rect(x0 - 2, y - 5.4, x1 - x0 + 4, 2.8, 1.4, palette.fenceShade);
  for (let x = x0; x <= x1 + 0.1; x += step) {
    out += rect(x - 2.6, y - 14.5, 5.2, 15, 2.6, palette.fence) + rect(x + 0.6, y - 12.5, 2, 13, 1, palette.fenceShade, { opacity: 0.8 });
  }
  return out;
}

/** A framed window. `lit` swaps the glass for a warm glow. */
export function windowPane(x: number, y: number, w: number, h: number, r: number, lit = false): string {
  const glass = lit ? palette.windowLit : palette.glass;
  return (
    rect(x - 2.4, y - 2.4, w + 4.8, h + 4.8, r + 2.4, palette.wallLight) +
    rect(x, y, w, h, r, glass) +
    (lit
      ? rect(x + w * 0.18, y + h * 0.2, w * 0.64, h * 0.6, Math.min(r, w * 0.3), palette.windowLitCore)
      : path(`M${n(x)} ${n(y + h * 0.62)}V${n(y + r)}Q${n(x)} ${n(y)} ${n(x + r)} ${n(y)}H${n(x + w * 0.66)}Z`, palette.glassLight)) +
    rect(x + w / 2 - 1.1, y, 2.2, h, 0, palette.wallLight) +
    rect(x - 3.4, y + h + 1.2, w + 6.8, 3.2, 1.6, lit ? palette.wallLight : palette.wallShade)
  );
}

/** A round window. */
export function roundWindow(cx: number, cy: number, r: number, lit = false): string {
  return (
    circle(cx, cy, r + 2.3, palette.wallLight) +
    circle(cx, cy, r, lit ? palette.windowLit : palette.glass) +
    (lit
      ? circle(cx, cy, r * 0.58, palette.windowLitCore)
      : path(`M${n(cx - r * 0.96)} ${n(cy + r * 0.27)}A${n(r)} ${n(r)} 0 0 1 ${n(cx + r * 0.46)} ${n(cy - r * 0.88)}Z`, palette.glassLight))
  );
}

/** Warm halo that sits over a lit window in a light layer. */
export const halo = (cx: number, cy: number, r: number, strength = 1): string =>
  circle(cx, cy, r * 1.9, palette.glow, { opacity: 0.16 * strength }) + circle(cx, cy, r * 1.25, palette.glow, { opacity: 0.22 * strength });

/** A toy lamp post standing on (0, 0), about 30 tall. */
export function lampPost(lit = false): string {
  if (lit) {
    return halo(0, -26.5, 9) + circle(0, -26.5, 5.2, palette.windowLit) + circle(0, -26.5, 3, palette.windowLitCore);
  }
  return (
    shadow(0.5, 0.3, 6, 1.8, 0.16) +
    rect(-1.7, -22, 3.4, 22.5, 1.7, palette.slate) +
    rect(-3.6, -2.6, 7.2, 3.4, 1.7, palette.slateDeep) +
    rect(-4.4, -22.6, 8.8, 2.8, 1.4, palette.slateDeep) +
    circle(0, -26.5, 5.2, palette.lamp) +
    path('M-4.9 -25A5.2 5.2 0 0 0 4.9 -25Z', palette.rimShade, { opacity: 0.6 }) +
    rect(-3.4, -33.6, 6.8, 2.8, 1.4, palette.slateDeep)
  );
}

/**
 * Clothes for the unicorn, cut from formulas so that every cut, length and hem
 * fits her body. A garment is a sheet with a place for every point: `along`
 * (0 tail end, 1 neck end) and `over` (0 one hem, 0.5 the back, 1 the other hem).
 */
import { Euler, Matrix4, Quaternion, SphereGeometry, Vector3 } from 'three';
import { clamp, clamp01, lerp, smoothstep } from '../../core/math.ts';
import { shapeBadge, tubeAlong, SHAPE_IDS, type ShapeId } from '../shapes.ts';
import { ClothBuilder, FABRICS, PRINTS, type Dyed, type FabricId, type PrintId } from './fabric.ts';
import { readOwn, type Own } from './own.ts';

export const GARMENTS = ['cape', 'dress', 'saddle', 'tutu', 'coat'] as const;
export type GarmentKind = (typeof GARMENTS)[number];
export const HEMS = ['round', 'scallop', 'zigzag', 'petal', 'long'] as const;
export type HemId = (typeof HEMS)[number];
export const TRIMS = ['pompoms', 'lace', 'gold', 'ribbon', 'stars', 'fringe'] as const;
export type TrimId = (typeof TRIMS)[number];
/** A stamp or a button: where it sits on the sheet (0..1 each way). */
export interface Sewn {
  shape: ShapeId;
  hex: number;
  u: number;
  v: number;
  size?: number;
  button?: boolean;
}
export interface Garment {
  kind: GarmentKind;
  hem: HemId;
  fabric: FabricId;
  hex: number;
  print: PrintId;
  hex2: number;
  trim: TrimId | null;
  trimHex: number;
  sewn: Sewn[];
  /** Cut from cloth the children made. */ own?: Own | null;
}
export interface Extra {
  fabric: FabricId;
  hex: number;
  print: PrintId;
  hex2: number;
  own?: Own | null;
}
export const COLLARS = ['ruff', 'bow', 'scarf'] as const;
export type CollarId = (typeof COLLARS)[number];

// ---- Her body, as the tailor sees it ----
const RINGS: readonly (readonly [number, number])[] = [
  [-0.9, 0.05],
  [-0.86, 0.24],
  [-0.74, 0.42],
  [-0.52, 0.545],
  [-0.28, 0.585],
  [0, 0.555],
  [0.26, 0.545],
  [0.46, 0.5],
  [0.64, 0.37],
  [0.74, 0.18],
];
export function bodyR(z: number): number {
  if (z <= RINGS[0]![0]) return RINGS[0]![1];
  for (let i = 1; i < RINGS.length; i++) {
    const a = RINGS[i - 1]!,
      b = RINGS[i]!;
    if (z <= b[0]) return lerp(a[1], b[1], smoothstep(a[0], b[0], z) * 0.4 + clamp01((z - a[0]) / (b[0] - a[0])) * 0.6);
  }
  return 0.18;
}
interface Cut {
  z0: number;
  z1: number;
  /** From the back down to the hem, at the tail end and at the neck end. */ long0: number;
  long1: number;
  flare: number;
  fold: number;
  waves: number;
  /** Angle from the back where it leaves the body and hangs. */ leave: number;
  /** Leaves the neck free: how far down it opens at the front. */ open: number;
  trail: number;
}
const CUTS: Record<GarmentKind, Cut> = {
  cape: {
    z0: -1.28,
    z1: 0.14,
    long0: 1.24,
    long1: 0.92,
    flare: 0.3,
    fold: 0.05,
    waves: 15,
    leave: 1.3,
    open: 0,
    trail: 1,
  },
  dress: {
    z0: -0.92,
    z1: 0.52,
    long0: 1.32,
    long1: 1.24,
    flare: 0.36,
    fold: 0.06,
    waves: 19,
    leave: 1.36,
    open: 1.05,
    trail: 0.35,
  },
  saddle: {
    z0: -0.62,
    z1: 0.12,
    long0: 0.98,
    long1: 0.98,
    flare: 0.1,
    fold: 0.008,
    waves: 9,
    leave: 1.5,
    open: 0,
    trail: 0,
  },
  tutu: {
    z0: -0.95,
    z1: -0.02,
    long0: 1.14,
    long1: 1.1,
    flare: 0.95,
    fold: 0.075,
    waves: 30,
    leave: 1.02,
    open: 0,
    trail: 0.3,
  },
  coat: {
    z0: -0.84,
    z1: 0.46,
    long0: 1.3,
    long1: 1.2,
    flare: 0.05,
    fold: 0.004,
    waves: 7,
    leave: 1.75,
    open: 0.98,
    trail: 0.1,
  },
};
const hemWave = (h: HemId, x: number): number => {
  switch (h) {
    case 'scallop':
      return Math.abs(Math.sin(x * 11)) * 0.12;
    case 'zigzag':
      return (1 - Math.abs(((((x * 4.4) % 1) + 1) % 1) - 0.5) * 2) * 0.15;
    case 'petal':
      return Math.pow(Math.abs(Math.sin(x * 6.2)), 0.7) * 0.22;
    case 'long':
      return 0.2;
    default:
      return 0.03;
  }
};
/** Point of a sheet. `u` along (tail end 0, neck end 1), `v` over (0..1). `more` lets it reach beyond the hem (the piece that is cut away). */
export function onGarment(kind: GarmentKind, hem: HemId, u: number, v: number, out: Vector3, more = 0): number {
  const c = CUTS[kind],
    a = v * 2 - 1,
    side = a < 0 ? -1 : 1,
    z = lerp(c.z0, c.z1, u),
    zb = Math.max(z, -0.5),
    R = bodyR(Math.min(zb, 0.3)) + 0.04 + 0.05 * clamp01(1 - Math.abs(zb + 0.44) / 0.34); // room for the mark on her haunch
  const openAt = c.open * smoothstep(0.12, 0.42, z),
    round = c.trail ? Math.sqrt(clamp01(u / 0.16)) * 0.12 + 0.88 : 1,
    long =
      Math.max(openAt * R + 0.1, lerp(c.long0, c.long1, u) * round + hemWave(hem, z) * (kind === 'saddle' ? 0.8 : 1)) +
      more,
    s = openAt * R + Math.abs(a) * (long - openAt * R),
    angle = s / R;
  let x: number,
    y: number,
    rest = 0;
  if (angle < c.leave) {
    x = Math.sin(angle) * R;
    y = 1 + Math.cos(angle) * R;
  } else {
    rest = s - c.leave * R;
    x = Math.sin(c.leave) * R + rest * c.flare;
    y = 1 + Math.cos(c.leave) * R - rest * Math.sqrt(Math.max(0.05, 1 - c.flare * c.flare * 0.7));
  }
  const k = Math.min(1, rest / 0.28);
  x += c.fold * k * Math.sin(z * c.waves + side * 0.6);
  if (kind === 'tutu') y += Math.sin(z * c.waves * 0.9) * 0.025 * k;
  // Behind the hips the cloth trails and sinks over the tail.
  const back = Math.max(0, -0.5 - z);
  if (back) {
    const t = back * c.trail;
    y -= t * t * 0.42;
    x *= 1 + t * 0.1;
  }
  if (c.flare > 0.3 && kind !== 'cape') {
    const over = Math.max(0, 0.5 - u) * 2;
    out.z = z - rest * over * over * 0.45;
  } else out.z = z - rest * 0.1 * back;
  out.x = x * side;
  out.y = Math.max(0.16, y);
  return clamp01(rest * 1.5) * (kind === 'saddle' || kind === 'coat' ? 0.25 : 1) + clamp01(back) * 0.35 * c.trail;
}
/** The hem as one line, from one side round the back to the other: t 0..1. */
export function alongHem(g: { kind: GarmentKind; hem: HemId }, t: number, out: Vector3, more = 0): number {
  const a = 0.36,
    b = 0.64;
  if (t < a) return onGarment(g.kind, g.hem, 1 - t / a, 0, out, more);
  if (t > b) return onGarment(g.kind, g.hem, (t - b) / (1 - b), 1, out, more);
  return onGarment(g.kind, g.hem, 0, (t - a) / (b - a), out, more);
}
/** The hem on the side the child sees. */
export const nearHem = (g: { kind: GarmentKind; hem: HemId }, t: number, out: Vector3, more = 0): number =>
  onGarment(g.kind, g.hem, t, 1, out, more);

const p = new Vector3(),
  n = new Vector3(),
  a1 = new Vector3(),
  a2 = new Vector3(),
  m = new Matrix4(),
  q = new Quaternion(),
  one = new Vector3(),
  z1 = new Vector3(0, 0, 1);
function seat(kind: GarmentKind, hem: HemId, u: number, v: number, size: number, lift: number): number {
  const l = onGarment(kind, hem, u, v, p),
    e = 0.02;
  onGarment(kind, hem, clamp(u + e, 0, 1), v, a1);
  onGarment(kind, hem, clamp(u - e, 0, 1), v, a2);
  a1.sub(a2);
  onGarment(kind, hem, u, clamp(v + e, 0, 1), n);
  onGarment(kind, hem, u, clamp(v - e, 0, 1), a2);
  n.sub(a2);
  n.crossVectors(a1, n).normalize();
  if (!Number.isFinite(n.x) || n.lengthSq() < 0.5) n.set(v < 0.5 ? -1 : 1, 0, 0);
  p.addScaledVector(n, lift);
  q.setFromUnitVectors(z1, n);
  m.compose(p, q, one.setScalar(size));
  return l;
}
export function addSewn(b: ClothBuilder, g: Garment, s: Sewn): void {
  const l = seat(g.kind, g.hem, clamp(s.u, 0.03, 0.97), clamp(s.v, 0.04, 0.96), 1, 0.012),
    r = s.size ?? 0.105;
  b.piece(shapeBadge(s.shape, r, s.button ? 0.05 : 0.022, 16), m, l, { fabric: 'felt', hex: s.hex }, s.u, s.v);
  if (s.button)
    for (const d of [-1, 1]) {
      m.multiply(new Matrix4().makeTranslation(d * r * 0.28, 0, 0.05));
      b.piece(new SphereGeometry(r * 0.16, 6, 4), m, l, { fabric: 'felt', hex: 0x6d5f80 });
      m.multiply(new Matrix4().makeTranslation(-d * r * 0.28, 0, -0.05));
    }
}
/** What is sewn along the hem. Pieces are added in order from t0 to t1, so a draw range can let them appear behind the needle. */
export function addTrim(b: ClothBuilder, g: Garment, t0 = 0, t1 = 1): void {
  if (!g.trim) return;
  const count = Math.round({ pompoms: 46, lace: 60, gold: 90, ribbon: 40, stars: 36, fringe: 96 }[g.trim] * (t1 - t0)),
    hex = g.trimHex,
    at = (t: number): number => alongHem(g, t, p),
    eu = new Euler();
  if (g.trim === 'ribbon') {
    // a rope along the hem, following its looseness
    const steps = Math.round(110 * (t1 - t0));
    for (let i = 0; i < steps; i += 5) {
      const l = at(t0 + ((i + 2.5) / steps) * (t1 - t0));
      b.piece(
        tubeAlong(
          (w) => {
            alongHem(g, t0 + ((i + w * 5.3) / steps) * (t1 - t0), p);
            return [p.x, p.y, p.z, 0.036];
          },
          5,
          6,
        ),
        new Matrix4(),
        l,
        { fabric: 'silk', hex },
      );
    }
    return;
  }
  for (let i = 0; i < count; i++) {
    const t = t0 + ((i + 0.5) / count) * (t1 - t0),
      l = at(t);
    a1.copy(p);
    alongHem(g, Math.min(1, t + 0.004), a2);
    alongHem(g, Math.max(0, t - 0.004), n);
    a2.sub(n).normalize();
    const face = Math.atan2(a2.z, a2.x),
      side = t < 0.36 ? -1 : t > 0.64 ? 1 : 0;
    eu.set(0, side ? (side * Math.PI) / 2 : Math.PI, 0);
    q.setFromEuler(eu);
    void face;
    const put = (dx: number, dy: number, s: number): Matrix4 =>
      m.compose(p.set(a1.x + side * dx, a1.y + dy, a1.z - (side ? 0 : dx)), q, one.setScalar(s));
    switch (g.trim) {
      case 'pompoms':
        b.piece(new SphereGeometry(0.052, 6, 5), put(0.01, -0.03, 1), l, {
          fabric: 'fur',
          hex: i % 2 ? hex : 0xfff6e4,
        });
        break;
      case 'gold':
        b.piece(new SphereGeometry(i % 2 ? 0.024 : 0.038, 7, 5), put(0.005, -0.018, 1), l, { fabric: 'sparkle', hex });
        break;
      case 'lace':
        b.piece(shapeBadge('flower', 0.07, 0.012, 20), put(0.012, -0.012, 1), l, {
          fabric: 'felt',
          hex: i % 2 ? 0xffffff : hex,
        });
        break;
      case 'stars':
        b.piece(shapeBadge('star', 0.062, 0.02, 10), put(0.015, -0.035, 1), l, { fabric: 'sparkle', hex });
        break;
      case 'fringe':
        b.piece(
          tubeAlong((w) => [0, -w * 0.13, 0, 0.013 * (1 - w * 0.3)], 1, 4),
          put(0.004, 0.01, 1),
          l,
          { fabric: 'silk', hex: i % 3 ? hex : 0xfff6e4 },
        );
        break;
    }
  }
}
const dyed = (g: Extra): Dyed => ({ fabric: g.own ? g.own.fabric : g.fabric, hex: g.hex, print: g.print, hex2: g.hex2, own: g.own });
/** The whole garment. `trim` false leaves the trim out (the bench sews it on separately). */
export function buildGarment(b: ClothBuilder, g: Garment, trim = true, small = false): void {
  const c = CUTS[g.kind],
    fine = g.kind === 'saddle' || g.kind === 'coat',
    width = c.z1 - c.z0,
    tall = c.long0 * 2;
  const fur = small || g.fabric === 'fur'; // fur is drawn once for every layer of its pile, which hides the coarser mesh
  b.sheet(
    fur ? 24 : g.kind === 'tutu' ? 48 : 40,
    fur ? 18 : fine ? 26 : 30,
    (u, v, o) => {
      onGarment(g.kind, g.hem, u, v, o);
    },
    (u, v) => {
      const l = onGarment(g.kind, g.hem, u, v, p);
      return [u * width, v * tall, l];
    },
    dyed(g),
  );
  if (g.kind === 'tutu')
    b.sheet(
      fur ? 24 : 48,
      fur ? 14 : 24,
      (u, v, o) => {
        onGarment('tutu', g.hem, u, 0.5 + (v - 0.5) * 0.82, o);
        o.y -= 0.05 * Math.abs(v - 0.5) * 2;
      },
      (u, v) => {
        const l = onGarment('tutu', g.hem, u, 0.5 + (v - 0.5) * 0.82, p);
        return [u * width, v * tall, l];
      },
      { fabric: g.fabric, hex: g.hex2, print: 'plain' },
    );
  for (const s of g.sewn) addSewn(b, g, s);
  if (trim) addTrim(b, g);
}

// ---- Collar and leg warmers ----
/** Ring round the neck: angle 0 at the front, height along the neck, distance from its middle. */
const neck = (a: number, h: number, r: number, out: Vector3): Vector3 => {
  const x = Math.sin(a) * r,
    z = Math.cos(a) * r,
    c = Math.cos(0.42),
    s = Math.sin(0.42);
  return out.set(x, 1.34 + h * c - z * s, 0.42 + h * s + z * c);
};
export function buildCollar(b: ClothBuilder, id: CollarId, e: Extra): void {
  const d = dyed(e);
  b.mark = false;
  if (id === 'ruff')
    for (const k of [0, 1])
      b.sheet(
        56,
        3,
        (u, v, o) => {
          const a = u * 6.2832;
          neck(a, 0.13 - k * 0.1 - v * 0.06 + Math.sin(a * 13 + k) * 0.045 * v, 0.33 + v * (0.2 + k * 0.05), o);
        },
        (u, v) => [u * 2.6, v * 0.25, v * 0.25],
        k ? { ...d, hex: e.hex2, print: 'plain' } : d,
      );
  else {
    b.sheet(
      40,
      7,
      (u, v, o) => {
        const a = u * 6.2832,
          w = v * 6.2832;
        neck(
          a,
          0.06 + Math.sin(w) * (id === 'scarf' ? 0.1 : 0.05),
          0.365 + Math.cos(w) * (id === 'scarf' ? 0.065 : 0.03),
          o,
        );
      },
      (u, v) => [u * 2.4, v * 0.6, 0],
      d,
    );
    if (id === 'scarf')
      for (const s of [-1, 1])
        b.sheet(
          6,
          10,
          (u, v, o) => {
            neck(0.2 * s + (u - 0.5) * 0.34, 0.02 - v * 0.5, 0.42 + 0.05 * Math.sin(v * 3) + (s > 0 ? 0.03 : 0), o);
          },
          (u, v) => [u * 0.3, v * 0.6, v * 0.7],
          d,
        );
    else
      for (const s of [-1, 1]) {
        b.sheet(
          10,
          10,
          (u, v, o) => {
            const w = v * 6.2832,
              k = Math.sin(clamp(u, 0.02, 1) * 2.6) * 0.15;
            neck(0, 0.06, 0.42, o);
            o.x += s * (0.03 + u * 0.3);
            o.y += Math.sin(w) * k;
            o.z += 0.06 + Math.cos(w) * 0.05 * Math.sin(u * 3.0);
          },
          (u, v) => [u * 0.3, v * 0.5, u * 0.2],
          d,
        );
        b.sheet(
          4,
          8,
          (u, v, o) => {
            neck(0, 0.02, 0.43, o);
            o.x += s * (0.05 + v * 0.12) + (u - 0.5) * 0.1;
            o.y -= v * 0.32;
            o.z += 0.05 + Math.sin(v * 4) * 0.02;
          },
          (u, v) => [u * 0.1, v * 0.35, v * 0.6],
          d,
        );
      }
    if (id === 'bow')
      b.piece(
        new SphereGeometry(0.075, 10, 8),
        new Matrix4().makeTranslation(0, neck(0, 0.06, 0.42, p).y, p.z + 0.08),
        0,
        { fabric: e.fabric, hex: e.hex2 },
      );
  }
  b.mark = true;
}
/** One warmer, in the space of a leg (the leg's joint is the origin, the hoof at -0.68). */
export function buildWarmer(b: ClothBuilder, e: Extra): void {
  b.sheet(
    16,
    10,
    (u, v, o) => {
      const a = -u * 6.2832,
        y = -0.46 + v * 0.4,
        r = lerp(0.2, 0.235, v) + 0.02 * Math.sin(v * 19) + (v > 0.86 || v < 0.12 ? 0.025 : 0);
      o.set(Math.cos(a) * r, y, Math.sin(a) * r);
    },
    (u, v) => [u * 1.3, v * 0.42, 0],
    dyed(e),
  );
}
const oneOf = <T extends string>(list: readonly T[], x: unknown, d: T): T => (list.includes(x as T) ? (x as T) : d),
  num = (x: unknown, d: number): number => (typeof x === 'number' && Number.isFinite(x) ? x : d);
export function readExtra(d: unknown): Extra | null {
  if (!d || typeof d !== 'object') return null;
  const x = d as Partial<Extra>,
    own = readOwn(x.own);
  return {
    fabric: oneOf(FABRICS, x.fabric, 'felt'),
    hex: num(x.hex, 0xff9fc4),
    print: oneOf(PRINTS, x.print, 'plain'),
    hex2: num(x.hex2, 0xfff6e4),
    ...(own ? { own } : {}),
  };
}
export function readGarment(d: unknown): Garment | null {
  const e = readExtra(d);
  if (!e) return null;
  const x = d as Partial<Garment>;
  return {
    ...e,
    kind: oneOf(GARMENTS, x.kind, 'cape'),
    hem: oneOf(HEMS, x.hem, 'round'),
    trim: x.trim ? oneOf(TRIMS, x.trim, 'lace') : null,
    trimHex: num(x.trimHex, 0xffc94d),
    sewn: Array.isArray(x.sewn)
      ? x.sewn
          .filter((s) => s && typeof s.u === 'number' && typeof s.v === 'number')
          .slice(0, 40)
          .map((s) => ({
            shape: oneOf(SHAPE_IDS, s.shape, 'star'),
            hex: num(s.hex, 0xffffff),
            u: clamp01(s.u),
            v: clamp01(s.v),
            size: num(s.size, 0.105),
            button: !!s.button,
          }))
      : [],
  };
}

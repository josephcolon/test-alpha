/**
 * Clothes for the animal friends, cut in the fashion house or knitted: plain JSON (`Outfit`) and one
 * tailor for two tables. On the bench the cloth is fine and shows its weave; outside the same clothes
 * are a few hundred triangles that join the friend's own body, so they cost no draw call.
 */
import { Vector3 } from 'three';
import { clamp, lerp, smoothstep } from '../../core/math.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, type PatternId } from '../../render/toy.ts';
import { SHAPE_IDS, shapeBadge, type ShapeId } from '../shapes.ts';
import { stitched } from './craft.ts';
import { ClothBuilder, FABRICS, PRINTS, type Dyed, type FabricId, type PrintId } from './fabric.ts';
import { readOwn, type Own } from './own.ts';

export const FCUTS = ['dress', 'poncho', 'coat', 'tutu', 'overalls', 'jumper'] as const;
export type FCut = (typeof FCUTS)[number];
export const FTRIMS = ['pompoms', 'gold', 'lace', 'fringe'] as const;
export type FTrim = (typeof FTRIMS)[number];
export const FHATS = ['straw', 'beret', 'cap', 'party', 'bow', 'crown', 'knit'] as const;
export type FHat = (typeof FHATS)[number];
export const SHOES = ['boots', 'sneakers', 'slippers'] as const;
export type Shoe = (typeof SHOES)[number];
export const BAGS = ['satchel', 'basket', 'heartbag'] as const;
export type Bag = (typeof BAGS)[number];
/** Points of the hem that a finger draws: -1 short .. 1 long, once round from the back. */
export const HEM_POINTS = 17;
export interface Outfit {
  v: 1;
  cut: FCut | null;
  hem: number[];
  fabric: FabricId;
  hex: number;
  print: PrintId;
  hex2: number;
  own: Own | null;
  trim: FTrim | null;
  trimHex: number;
  /** Brooches: shape, colour, place round (0..1) and down (0..1). */
  pins: { shape: ShapeId; hex: number; u: number; v: number }[];
  hat: { id: FHat; hex: number; own: Own | null } | null;
  shoes: { id: Shoe; hex: number } | null;
  bag: { id: Bag; hex: number } | null;
}
export const plainOutfit = (): Outfit => ({ v: 1, cut: null, hem: new Array<number>(HEM_POINTS).fill(0), fabric: 'felt', hex: PAL.pink, print: 'plain', hex2: 0xfff6e4, own: null, trim: null, trimHex: PAL.sun, pins: [], hat: null, shoes: null, bag: null });
const oneOf = <T extends string>(l: readonly T[], x: unknown): T | null => (l.includes(x as T) ? (x as T) : null);
const num = (x: unknown, d: number): number => (typeof x === 'number' && Number.isFinite(x) ? x : d);
const piece = <T extends string>(l: readonly T[], x: unknown): { id: T; hex: number } | null => {
  const q = x as { id?: unknown; hex?: unknown } | null, id = q && typeof q === 'object' ? oneOf(l, q.id) : null;
  return id ? { id, hex: num(q!.hex, PAL.coral) } : null;
};
/** Any old JSON made safe; null when there is nothing to wear in it. */
export function readOutfit(d: unknown): Outfit | null {
  if (!d || typeof d !== 'object') return null;
  const x = d as Partial<Outfit>, o = plainOutfit(), hat = piece(FHATS, x.hat);
  o.cut = oneOf(FCUTS, x.cut);
  if (Array.isArray(x.hem) && x.hem.length === HEM_POINTS) o.hem = x.hem.map((h) => clamp(num(h, 0), -1, 1));
  o.fabric = oneOf(FABRICS, x.fabric) ?? 'felt';
  o.hex = num(x.hex, o.hex);
  o.print = oneOf(PRINTS, x.print) ?? 'plain';
  o.hex2 = num(x.hex2, o.hex2);
  o.own = readOwn(x.own);
  o.trim = oneOf(FTRIMS, x.trim);
  o.trimHex = num(x.trimHex, o.trimHex);
  if (Array.isArray(x.pins))
    o.pins = x.pins.filter((q) => q && typeof q.u === 'number' && typeof q.v === 'number').slice(0, 16)
      .map((q) => ({ shape: oneOf(SHAPE_IDS, q.shape) ?? 'star', hex: num(q.hex, PAL.sun), u: clamp(q.u, 0, 1), v: clamp(q.v, 0, 1) }));
  o.hat = hat ? { ...hat, own: readOwn((x.hat as { own?: unknown }).own) } : null;
  o.shoes = piece(SHOES, x.shoes);
  o.bag = piece(BAGS, x.bag);
  return o.cut || o.hat || o.shoes || o.bag ? o : null;
}

/** Outline of a cut from neck to hem: [how far down 0..1, radius, height]. */
const LINES: Record<FCut, { pts: readonly (readonly [number, number, number])[]; fold: number; waves: number; hem: number }> = {
  dress: { pts: [[0, 0.37, 1.06], [0.18, 0.5, 0.93], [0.42, 0.6, 0.68], [1, 0.84, 0.2]], fold: 0.045, waves: 13, hem: 0.17 },
  poncho: { pts: [[0, 0.37, 1.07], [0.25, 0.56, 0.95], [0.6, 0.74, 0.72], [1, 0.84, 0.46]], fold: 0.015, waves: 8, hem: 0.2 },
  coat: { pts: [[0, 0.37, 1.06], [0.2, 0.53, 0.92], [0.5, 0.62, 0.6], [1, 0.68, 0.24]], fold: 0.006, waves: 6, hem: 0.12 },
  tutu: { pts: [[0, 0.4, 1.02], [0.3, 0.55, 0.84], [0.5, 0.6, 0.62], [1, 1.02, 0.44]], fold: 0.06, waves: 22, hem: 0.12 },
  overalls: { pts: [[0, 0.56, 0.78], [0.3, 0.61, 0.62], [0.6, 0.61, 0.4], [1, 0.58, 0.16]], fold: 0.004, waves: 6, hem: 0.08 },
  jumper: { pts: [[0, 0.38, 1.07], [0.22, 0.54, 0.93], [0.6, 0.61, 0.64], [1, 0.6, 0.34]], fold: 0.004, waves: 9, hem: 0.08 },
};
/** Drawn hem at u, smooth between its points; its two ends meet at the back. */
export const hemAt = (h: readonly number[], u: number): number => {
  const f = clamp(u, 0, 1) * (HEM_POINTS - 1), i = Math.min(HEM_POINTS - 2, Math.floor(f)), k = f - i, s = k * k * (3 - 2 * k), a = h[i] ?? 0, b = h[i + 1] ?? 0, seam = ((h[0] ?? 0) + (h[HEM_POINTS - 1] ?? 0)) / 2;
  return lerp(lerp(a, b, s), seam, 1 - smoothstep(0, 0.09, Math.min(u, 1 - u)));
};
/** The body of a friend as the tailor measures it: how far out it goes, by direction and height, and how high the neck is. */
export interface Fit { r: Float32Array; tall: number }
const FA = 20, FY = 14, TOP = 1.3;
export function fitOf(body: { getAttribute(n: 'position'): { count: number; getX(i: number): number; getY(i: number): number; getZ(i: number): number } }, neck: number): Fit {
  const r = new Float32Array(FA * FY), P = body.getAttribute('position');
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i) - 0.03, l = Math.hypot(x, z);
    // Tails look out of the clothes, arms go through the sleeves.
    if (y < 0.16 || y > TOP || l > (z < -0.35 ? 0.62 : 0.72)) continue;
    const a = Math.round(((Math.atan2(x, z) + Math.PI) / (Math.PI * 2)) * FA), h = Math.min(FY - 1, Math.floor((y / TOP) * FY));
    for (let da = -1; da <= 1; da++)
      for (let dh = -1; dh <= 1; dh++) {
        const k = clamp(h + dh, 0, FY - 1) * FA + ((a + da + FA) % FA);
        r[k] = Math.max(r[k]!, l - 0.02 * Math.abs(dh));
      }
  }
  return { r, tall: clamp(neck, 0.88, 1.08) / 0.98 };
}
const bodyAt = (f: Fit, ang: number, y: number): number => {
  const a = ((((ang + Math.PI) / (Math.PI * 2)) % 1) + 1) % 1 * FA, h = clamp((y / TOP) * FY - 0.5, 0, FY - 1), a0 = Math.floor(a) % FA, h0 = Math.floor(h), h1 = Math.min(FY - 1, h0 + 1), ka = a - Math.floor(a), kh = h - h0;
  const at = (i: number, j: number): number => f.r[j * FA + (i % FA)]!;
  return lerp(lerp(at(a0, h0), at(a0 + 1, h0), ka), lerp(at(a0, h1), at(a0 + 1, h1), ka), kh);
};
/** Point of the garment: u once round from the back over the front, v from neck to hem. `full` 0 hangs straight, 1 as cut. */
export function onOutfit(cut: FCut, hem: readonly number[], u: number, v: number, o: Vector3, more = 0, fit: Fit | null = null): Vector3 {
  const L = LINES[cut], P = L.pts;
  let i = 1;
  while (i < P.length - 1 && P[i]![0] < v) i++;
  const a = P[i - 1]!, b = P[i]!, k = clamp((v - a[0]) / (b[0] - a[0]), 0, 1), ang = Math.PI + u * Math.PI * 2, low = v * v;
  const y = lerp(a[2], b[2], k) * lerp(fit?.tall ?? 1, 1, v) - hemAt(hem, u) * L.hem * low * v, neck = smoothstep(0, 0.16, v);
  let r = lerp(a[1], b[1], k);
  if (fit) r = Math.max(r, lerp(Math.min(r + 0.04, bodyAt(fit, ang, y)), bodyAt(fit, ang, y), neck) + 0.035);
  r += Math.sin(ang * L.waves) * L.fold * low + more;
  return o.set(Math.sin(ang) * r, Math.max(0.05, y), Math.cos(ang) * r * 0.97 + 0.03);
}
const PAT: Partial<Record<PrintId, PatternId>> = { stripes: 'stripes', dots: 'dots', checks: 'checks', waves: 'waves', zigzag: 'waves', stars: 'stars', flowers: 'stars', hearts: 'dots' };

/** Tells which points of the body nobody can see under these clothes. */
export function covered(o: Outfit, fit: Fit): (x: number, y: number, z: number) => boolean {
  const p = new Vector3(), low = o.cut === 'poncho' ? 0.62 : o.cut === 'tutu' ? 0.6 : 0.42;
  return (x, y, z) => {
    if (y < low || y > 0.94 * fit.tall || Math.abs(x) > 0.46) return false;
    const u = ((Math.atan2(x, z - 0.03) - Math.PI) / (Math.PI * 2) + 2) % 1;
    // The height falls with v, so a few halvings find the place.
    let a = 0, b = 1;
    for (let i = 0; i < 7; i++) { onOutfit(o.cut!, o.hem, u, (a + b) / 2, p, 0, fit); if (p.y > y) a = (a + b) / 2; else b = (a + b) / 2; }
    return p.y > y - 0.08 && Math.hypot(x, z - 0.03) < Math.hypot(p.x, p.z - 0.03) + 0.005;
  };
}
/** Where the pieces go: `cloth` null for the coarse version made of toy pieces only. */
export interface Tailor { cloth: ClothBuilder | null; toy: Builder; /** Seen from far away: only the shape and its colour. */ far?: boolean }
function sheet(t: Tailor, o: Outfit, nu: number, nv: number, at: (u: number, v: number, p: Vector3) => void, wide: number, tall: number, loose: number, hex = o.hex, own = o.own): void {
  if (t.cloth) {
    const d: Dyed = { fabric: own ? own.fabric : o.fabric === 'fur' ? 'velvet' : o.fabric, hex, print: hex === o.hex ? o.print : 'plain', hex2: o.hex2, own: hex === o.hex ? own : null };
    t.cloth.sheet(nu, nv, at, (u, v) => [u * wide, v * tall, v * v * loose], d);
    return;
  }
  const less = t.far ? 5.2 : 2.6, cu = Math.max(4, Math.round(nu / less)), cv = Math.max(2, Math.round(nv / less)), way = at;
  // Toy pieces are seen from one side only: that side is outside.
  if (inward(way)) at = (u, v, p) => way(1 - u, v, p);
  if (own && hex === o.hex) {
    stitched(t.toy, own, Math.max(4, Math.round(nu / (t.far ? 4.4 : 1.8))), Math.max(2, Math.round(nv / (t.far ? 4 : 1.4))), at, wide * 1.35, tall * 1.35);
    return;
  }
  t.toy.add(plain(cu, cv, at), hex, { pat: hex === o.hex ? PAT[o.print] ?? 'plain' : 'plain', color2: o.hex2 });
}
const q = new Vector3(), mid = new Vector3(), e1 = new Vector3(), e2 = new Vector3();
/** Does a sheet that goes round something show its front to the inside? A flat one should look forward. */
function inward(at: (u: number, v: number, p: Vector3) => void): boolean {
  mid.set(0, 0, 0);
  for (let i = 0; i < 8; i++) { at((i + 0.5) / 8, 0.5, q); mid.addScaledVector(q, 0.125); }
  at(0.5, 0.5, q);
  at(0.52, 0.5, e1);
  at(0.5, 0.52, e2);
  e1.sub(q).cross(e2.sub(q));
  const d = e1.dot(mid.sub(q).negate()) / (e1.length() * mid.length() || 1);
  return Math.abs(d) < 0.3 ? e1.z < 0 : d < 0;
}
/** A sheet of cloth in one colour for the toy material. */
function plain(nu: number, nv: number, at: (u: number, v: number, p: Vector3) => void): import('three').BufferGeometry {
  const c = new ClothBuilder();
  c.sheet(nu, nv, at, () => [0, 0, 0], { fabric: 'felt', hex: 0 });
  return c.build();
}
export function buildOutfit(t: Tailor, o: Outfit, trim = true, fit: Fit | null = null): void {
  const b = t.toy, fine = !!t.cloth, seg = fine ? 12 : 7;
  if (o.cut) {
    const { cut, hem } = o;
    sheet(t, o, 52, 20, (u, v, p) => onOutfit(cut, hem, u, v, p, 0, fit), 3.4, cut === 'overalls' ? 0.7 : 1, cut === 'coat' || cut === 'jumper' || cut === 'overalls' ? 0.1 : 0.7);
    if (cut === 'tutu') sheet(t, o, 52, 5, (u, v, p) => { onOutfit(cut, hem, u, 0.5 + v * 0.42, p, 0, fit); p.y -= 0.07 * v; }, 3.4, 0.5, 0.6, o.hex2);
    if (cut !== 'poncho' && cut !== 'overalls' && cut !== 'tutu')
      for (const s of [-1, 1])
        sheet(t, o, 14, 6, (u, v, p) => {
          // A sleeve over the upper half of an arm that reaches forward.
          const a = -u * Math.PI * 2 * s, r = 0.15 + v * (cut === 'jumper' ? 0 : 0.035), k = v * 0.3 - 0.13;
          p.set(s * (0.47 + k * 0.2) + Math.cos(a) * r, 0.79 - k * 0.62 + Math.sin(a) * r * 0.7, 0.16 + k * 0.72 + Math.sin(a) * r * 0.7);
        }, 0.9, 0.35, 0);
    if (t.far) return;
    if (cut === 'coat') {
      for (let i = 0; i < 3; i++) { onOutfit(cut, hem, 0.5, 0.3 + i * 0.2, q, 0.03, fit); b.ball(0.055, o.trimHex, { at: [q.x, q.y, q.z], scale: [1, 1, 0.6], seg }); }
      b.ring(0.37, 0.085, o.hex2, { at: [0, 1.05, 0.03], rot: [Math.PI / 2, 0, 0], seg: seg * 2 });
    }
    if (cut === 'jumper') b.ring(0.36, 0.09, o.own ? o.own.hues[0]! : o.hex, { at: [0, 1.07, 0.03], rot: [Math.PI / 2, 0, 0], seg: seg * 2 });
    if (cut === 'overalls') {
      sheet(t, o, 8, 5, (u, v, p) => { p.set((0.5 - u) * -0.56, 0.98 - v * 0.24, 0); p.z = 0.5 + 0.1 * v - Math.abs(p.x) * 0.22; }, 0.5, 0.25, 0);
      for (const s of [-1, 1]) {
        b.pill(0.045, 0.2, o.trimHex, { at: [s * 0.25, 1.02, 0.36], rot: [-0.9, 0, -s * 0.1], seg: 6 }).ball(0.05, 0xfff6e4, { at: [s * 0.22, 0.94, 0.5], seg: 6 });
      }
    }
    if (trim) buildHemTrim(b, o, 0, 1, fine, fit);
    for (const pin of o.pins) {
      onOutfit(cut, hem, pin.u, pin.v, q, 0.025, fit);
      b.add(shapeBadge(pin.shape, 0.1, 0.045, fine ? 24 : 12), pin.hex, { at: [q.x, q.y, q.z], rot: [0, Math.PI + pin.u * Math.PI * 2, 0] });
    }
  }
  if (t.far) return;
  if (o.shoes) buildShoes(b, o.shoes.id, o.shoes.hex, fine ? 14 : 7);
  if (o.bag) buildBag(b, o.bag.id, o.bag.hex, fine ? 14 : 8);
}
export function buildHemTrim(b: Builder, o: Outfit, from: number, to: number, fine: boolean, fit: Fit | null = null): void {
  if (!o.trim || !o.cut) return;
  const n = Math.round((fine ? 44 : 22) * (to - from));
  for (let i = 0; i < n; i++) {
    const u = from + ((i + 0.5) / n) * (to - from), a = Math.PI + u * Math.PI * 2, odd = i % 2;
    onOutfit(o.cut, o.hem, u, 1, q, 0.01, fit);
    const at = [q.x, q.y, q.z] as const;
    if (o.trim === 'pompoms') b.ball(fine ? 0.058 : 0.075, odd ? o.trimHex : 0xfff6e4, { at, seg: fine ? 7 : 5 });
    else if (o.trim === 'gold') b.ball(odd ? 0.032 : 0.05, o.trimHex, { at, seg: fine ? 6 : 4 });
    else if (o.trim === 'lace') b.add(shapeBadge('flower', fine ? 0.075 : 0.11, 0.015, 10), odd ? 0xffffff : o.trimHex, { at, rot: [0, a, 0] });
    else b.tube(0.016, 0.022, 0.16, odd ? o.trimHex : 0xfff6e4, { at: [q.x, q.y - 0.05, q.z], seg: 4 });
  }
}
export function buildShoes(b: Builder, id: Shoe, hex: number, seg: number): void {
  for (const s of [-1, 1]) {
    const x = s * 0.26;
    b.ball(0.225, hex, { at: [x, 0.12, 0.27], scale: [0.94, 0.62, 1.4], seg });
    if (id === 'boots') b.tube(0.2, 0.19, 0.24, hex, { at: [x, 0.24, 0.14], seg }).ring(0.19, 0.05, 0xfff6e4, { at: [x, 0.36, 0.14], rot: [Math.PI / 2, 0, 0], seg });
    else if (id === 'sneakers') b.ball(0.24, 0xffffff, { at: [x, 0.045, 0.27], scale: [0.96, 0.24, 1.42], seg }).box(0.17, 0.035, 0.05, 0.015, 0xffffff, { at: [x, 0.245, 0.34], rot: [0.3, 0, 0] });
    else b.ball(0.085, 0xfff6e4, { at: [x, 0.24, 0.44], seg: Math.max(5, seg - 4) });
  }
}
export function buildBag(b: Builder, id: Bag, hex: number, seg: number, strap = true): void {
  if (strap) b.ring(0.62, 0.028, id === 'basket' ? PAL.woodDark : hex, { at: [0.04, 0.72, 0.04], rot: [0, 0, 0.62], scale: [1.02, 0.98, 1], seg: seg * 2 });
  const x = 0.66, y = 0.36, z = 0.34;
  if (id === 'satchel') b.box(0.2, 0.34, 0.42, 0.06, hex, { at: [x, y, z], seg: 1 }).box(0.22, 0.18, 0.44, 0.05, 0xfff6e4, { at: [x + 0.01, y + 0.1, z], seg: 1 }).ball(0.045, PAL.sun, { at: [x + 0.12, y + 0.03, z], seg: 6 });
  else if (id === 'basket') {
    b.tube(0.24, 0.18, 0.28, PAL.wood, { at: [x + 0.03, y, z], seg }).ring(0.235, 0.035, PAL.woodDark, { at: [x + 0.03, y + 0.14, z], rot: [Math.PI / 2, 0, 0], seg });
    for (let i = 0; i < 3; i++) b.ball(0.1, [hex, PAL.sun, PAL.leaf][i]!, { at: [x + 0.03 + Math.sin(i * 2.1) * 0.1, y + 0.18, z + Math.cos(i * 2.1) * 0.1], seg: 6 });
  } else b.add(shapeBadge('heart', 0.26, 0.12, seg * 2), hex, { at: [x + 0.03, y, z], rot: [0, Math.PI / 2, 0] }).add(shapeBadge('heart', 0.26, 0.06, seg * 2), hex, { at: [x + 0.03, y, z], rot: [0, -Math.PI / 2, 0] });
}
/** A hat with its brim at (0, y, 0): sits on a friend's head at the height `crown` of its look. */
export function buildFriendHat(b: Builder, h: { id: FHat; hex: number; own: Own | null }, y: number, seg = 14): void {
  const at = (dy: number): readonly [number, number, number] => [0, y + dy, 0], lie = [Math.PI / 2, 0, 0] as const;
  switch (h.id) {
    case 'straw': b.tube(0.58, 0.62, 0.05, 0xffe3a6, { at: at(0.04), seg }).lathe([[0.36, 0], [0.33, 0.24], [0.2, 0.34], [0, 0.36]], 0xffe3a6, { at: at(0.04), seg }).tube(0.365, 0.37, 0.1, h.hex, { at: at(0.12), seg }); break;
    case 'beret': b.ball(0.44, h.hex, { at: [0.05, y + 0.13, 0], rot: [0, 0, -0.16], scale: [1.05, 0.4, 1.05], seg }).pill(0.025, 0.06, h.hex, { at: [0.08, y + 0.32, 0], seg: 5 }); break;
    case 'cap': b.lathe([[0.4, 0], [0.38, 0.2], [0.24, 0.34], [0, 0.38]], h.hex, { at: at(0.02), seg }).ball(0.34, h.hex, { at: [0, y + 0.04, 0.4], scale: [1, 0.12, 0.8], seg }).ball(0.05, 0xfff6e4, { at: at(0.4), seg: 6 }); break;
    case 'party': b.lathe([[0.33, 0], [0.05, 0.66], [0, 0.68]], h.hex, { at: at(0), seg, pat: 'dots', color2: 0xfff6e4 }).ball(0.1, PAL.sun, { at: at(0.7), seg: 7 }); break;
    case 'bow': for (const s of [-1, 1]) b.ball(0.24, h.hex, { at: [s * 0.25, y + 0.14, 0.04], rot: [0, 0, s * 0.4], scale: [1, 0.68, 0.42], seg }); b.ball(0.1, 0xfff6e4, { at: [0, y + 0.13, 0.08], seg: 7 }); break;
    case 'crown': b.tube(0.36, 0.33, 0.2, PAL.sun, { at: at(0.1), seg }); for (let i = 0; i < 6; i++) { const a = i * 1.047; b.cone(0.1, 0.22, PAL.sun, { at: [Math.sin(a) * 0.33, y + 0.27, Math.cos(a) * 0.33], seg: 5 }).ball(0.05, h.hex, { at: [Math.sin(a) * 0.34, y + 0.39, Math.cos(a) * 0.34], seg: 5 }); } break;
    case 'knit': b.ring(0.37, 0.08, h.own?.hues[0] ?? h.hex, { at: at(0.06), rot: lie, seg });
      if (h.own) stitched(b, h.own, 24, 10, (u, v, o) => { const a = (u - 0.25) * Math.PI * 2, w = v * 1.5, r = 0.4 * Math.cos(w); o.set(Math.sin(a) * r, y + 0.05 + Math.sin(w) * 0.44, Math.cos(a) * r); }, 1, 1);
      else b.lathe([[0.4, 0], [0.33, 0.26], [0.16, 0.42], [0, 0.46]], h.hex, { at: at(0.05), seg });
      b.ball(0.14, h.hex, { at: at(0.56), seg: 8 });
  }
}

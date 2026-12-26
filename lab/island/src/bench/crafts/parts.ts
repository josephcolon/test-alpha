/** Little helpers all craft projects share. */
import { BufferAttribute, Color, Mesh, Vector3, type BufferGeometry, type Object3D } from 'three';
import { clamp } from '../../core/math.ts';
import { PAL } from '../../render/palette.ts';
import { Builder } from '../../render/toy.ts';
import type { Bench } from '../bench.ts';
import { ClothBuilder, retint, type FabricMats } from '../looks/fabric.ts';
import { stitched } from '../looks/craft.ts';
import { OwnMaker, ownMain, type Own } from '../looks/own.ts';
import { MOTIFS, WEAVES } from '../steps/grid.ts';
import type { TraySpec } from '../tray.ts';

const c = new Color();
/** Another colour for a whole small model. */
export function recolor(m: Mesh, hex: number): void {
  if (m.userData.hex === hex) return;
  m.userData.hex = hex;
  const q = m.geometry.getAttribute('color') as BufferAttribute;
  c.setHex(hex);
  for (let i = 0; i < q.count; i++) q.setXYZ(i, c.r, c.g, c.b);
  q.needsUpdate = true;
}
export function swap(m: Mesh, g: BufferGeometry): void {
  const old = m.geometry;
  m.geometry = g;
  if (old !== g) old.dispose();
}
export const drawn = (f: (b: Builder) => void): Mesh => {
  const b = new Builder();
  f(b);
  return b.mesh();
};

/** The jobs of a visit: `always` in their places, and from the rest as many as the level has room for. Kept in the draft. */
export function planJobs<T extends string>(b: Bench, all: readonly T[], always: readonly T[], n: readonly [number, number, number, number, number]): T[] {
  const kept = b.store['~plan'];
  if (Array.isArray(kept) && kept.length && kept.every((j) => all.includes(j as T))) return kept as T[];
  const more = all.filter((j) => !always.includes(j)), room = Math.max(0, n[b.level - 1]! - always.length), got = b.order('more', more).slice(0, room);
  b.used('more', got, more.length + 1);
  const plan = all.filter((j) => always.includes(j) || got.includes(j));
  b.store['~plan'] = plan;
  return plan;
}
/** Cloth that hangs from a rod: one whole picture of the pattern, first row at the bottom. */
export function hanging(own: Own, mats: FabricMats, w: number, h: number): Mesh {
  const k = new ClothBuilder();
  k.sheet(26, 16, (u, v, p) => p.set((0.5 - u) * w, -v * h, Math.sin(u * 14) * 0.03 * v + Math.sin(u * 5 + 1) * 0.03 * v), (u, v) => [(1 - u) / 1.35, (1 - v) / 1.35, v * 0.35], { fabric: own.fabric, hex: ownMain(own), own });
  const m = new Mesh(k.build(), mats.flat);
  m.castShadow = m.receiveShadow = true;
  return m;
}
/** Own cloth with little pictures stitched on. */
export function embroidered(own: Own, prints: readonly { shape: string; hex: number; u: number; v: number }[], id: string): Own {
  if (!prints.length) return own;
  const all: number[] = Array.from(own.px, (q) => own.hues[q.charCodeAt(0) - 97] ?? 0xffffff);
  for (const p of prints) {
    const m = CROSSES[p.shape] ?? CROSSES.heart!, w = m[0]!.length, x0 = clamp(Math.round(p.u * own.w - w / 2), 0, own.w - w), y0 = clamp(Math.round((1 - p.v) * own.h - m.length / 2), 0, own.h - m.length);
    m.forEach((r, j) => {
      for (let i = 0; i < w; i++) {
        if (r[i] === '#') all[(y0 + m.length - 1 - j) * own.w + x0 + i] = p.hex;
      }
    });
  }
  const k = new OwnMaker(own.w);
  for (const hex of all) k.put(hex);
  return k.cloth(own.fabric, id);
}
/** Something nice when there is nothing yet: for posters and odd saves. */
export function sampleOwn(fabric: Own['fabric'], a: number = PAL.coral, b2: number = 0xfff3d8, c2: number = PAL.sky): Own {
  const k = new OwnMaker(16);
  for (let y = 0; y < 12; y++) for (let x = 0; x < 16; x++) k.put(y % 6 === 0 ? c2 : WEAVES.diamonds!(x, y) ? a : b2);
  return k.cloth(fabric, 'sample');
}
/** A small tile of stitches for the tray: a pattern or a picture. */
export const stitchTile = (id: string, on: (x: number, y: number) => boolean, w: number, h: number, ink: number, back: number): TraySpec => ({
  id,
  size: 0.6,
  turn: [0.1, -0.25, 0],
  obj: () => {
    const k = new Builder().box(1.02, 1.02, 0.12, 0.12, back, { seg: 2 }), s = 0.86 / Math.max(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y)) k.box(s * 0.94, s * 0.94, 0.08, 0.02, ink, { at: [(x - (w - 1) / 2) * s, (y - (h - 1) / 2) * s, 0.06] });
    return k.mesh();
  },
});
export const weaveTile = (id: string): TraySpec => stitchTile('weave:' + id, WEAVES[id]!, 8, 8, PAL.coral, 0xfff3d8);
export const motifTile = (id: string, ink: number): TraySpec => {
  const m = CROSSES[id] ?? MOTIFS[id]!;
  return stitchTile('shape:' + id, (x, y) => m[m.length - 1 - y]?.[x] === '#', m[0]!.length, m.length, ink, 0xfff3d8);
};
/** Little cross-stitch pictures, five by five. */
const CROSSES: Record<string, readonly string[]> = {
  heart: ['.#.#.', '#####', '#####', '.###.', '..#..'],
  flower: ['.#.#.', '##.##', '.#.#.', '..#..', '..#..'],
  star: ['..#..', '.###.', '#####', '.###.', '..#..'],
  moon: ['.###.', '##...', '#....', '##...', '.###.'],
  leaf: ['...##', '.###.', '#####', '.###.', '##...'],
  house: ['..#..', '.###.', '#####', '.#.#.', '.#.#.'],
};
export const CROSS_IDS = Object.keys(CROSSES);
/** Own cloth outside, from both sides: a few hundred triangles of the plain toy material. */
export function ownBoard(b: Builder, own: Own, w: number, h: number, place: (x: number, y: number, back: number, o: Vector3) => void): void {
  for (const back of [0, 1])
    stitched(b, own, own.w, Math.min(16, own.h), (u, v, o) => place(((back ? 1 - u : u) - 0.5) * w, (0.5 - v) * h, back, o), back ? -1 : 1, 1);
}
/** Falls onto the bench from above and settles with a small bounce. */
export function drop(b: Bench, o: Object3D, y: number, sec = 0.55): void {
  b.tween(sec, (k) => {
    const e = k < 0.7 ? (k / 0.7) ** 2 : 1;
    o.position.y = y + (1 - e) * 1.6 + (k > 0.7 ? Math.sin(((k - 0.7) / 0.3) * Math.PI) * 0.07 : 0);
  }, () => b.sfx('seat', 0.6, 0.9));
}
/** The samples in the tray take the colour that was just chosen. */
export function tintTray(b: Bench, kinds: readonly string[], hex: number, hex2?: number): void {
  for (const it of b.tray.items) {
    if (!kinds.includes(it.id.slice(0, it.id.indexOf(':')))) continue;
    it.obj.traverse((m) => { if (m instanceof Mesh && m.geometry.getAttribute('print')) retint(m.geometry as BufferGeometry, hex, hex2); });
  }
}

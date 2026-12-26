/** Things of the fashion house: the paper pattern that follows the finger, cloth lying flat, the sewing machine, small pictures of clothes. */
import { BufferAttribute, BufferGeometry, Group, Mesh, Vector3 } from 'three';
import { PAL } from '../../render/palette.ts';
import { Builder, toyMat } from '../../render/toy.ts';
import { ClothBuilder, type Dyed, type FabricMats } from '../looks/fabric.ts';
import { FCUTS, buildOutfit, onOutfit, plainOutfit, type FCut, type Fit, type Outfit } from '../looks/outfit.ts';
import type { Seam } from '../steps/effort.ts';
import { row } from '../steps/index.ts';
import type { TraySpec } from '../tray.ts';
import { drawn } from './parts.ts';

const p = new Vector3(), Q = Math.PI / 2;

/** A garment of paper on the customer. Its points move in place, so drawing the hem costs no memory. */
export class PaperCut {
  readonly mesh: Mesh;
  private readonly nu = 40;
  private readonly nv = 10;
  constructor() {
    const { nu, nv } = this, n = (nu + 1) * (nv + 1), g = new BufferGeometry(), color = new Float32Array(n * 3), pat = new Float32Array(n * 4).fill(1), idx: number[] = [];
    for (let i = 0; i < n; i++) {
      // Paper with a blue band where the hem is drawn, and lines like in a pattern book.
      const v = Math.floor(i / (nu + 1)) / nv, u = i % (nu + 1), line = u % 8 === 0;
      color.set(v > 0.93 ? [0.2, 0.48, 0.78] : line ? [0.72, 0.8, 0.86] : [1, 0.94, 0.78], i * 3);
      pat[i * 4 + 3] = 0;
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, c = a + nu + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
    g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('color', new BufferAttribute(color, 3));
    g.setAttribute('pat', new BufferAttribute(pat, 4));
    g.setIndex(idx);
    this.mesh = new Mesh(g, toyMat);
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
  }
  draw(cut: FCut, hem: readonly number[], fit: Fit): void {
    const { nu, nv } = this, q = this.mesh.geometry.getAttribute('position') as BufferAttribute;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      onOutfit(cut, hem, i / nu, j / nv, p, 0.03, fit);
      q.setXYZ(j * (nu + 1) + i, p.x, p.y, p.z);
    }
    q.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
}

/** The front of a garment lying on the table: u and v as on the body, `s` times as big. */
export function flatAt(cut: FCut, hem: readonly number[], u: number, v: number, s: number, o: Vector3): Vector3 {
  onOutfit(cut, hem, 0.25 + u * 0.5, v, o);
  return o.set(o.x * s, 0, (0.66 - o.y) * s);
}
export function flatPiece(o: Outfit, mats: FabricMats, s: number, paper: boolean): Mesh {
  const c = new ClothBuilder(), d: Dyed = paper ? { fabric: 'felt', hex: 0xfff1cf } : dyeOf(o);
  c.sheet(30, 16, (u, v, q) => flatAt(o.cut ?? 'dress', o.hem, 1 - u, v, s, q), (u, v) => [u * 1.7, v, 0], d);
  const m = new Mesh(c.build(), mats.flat);
  m.receiveShadow = m.castShadow = true;
  return m;
}
export const dyeOf = (o: Outfit): Dyed => ({ fabric: o.own ? o.own.fabric : o.fabric, hex: o.hex, print: o.print, hex2: o.hex2, own: o.own });
/** A length of cloth on the table. */
export function bolt(o: Outfit, mats: FabricMats, w: number, d: number): Mesh {
  const c = new ClothBuilder();
  c.sheet(20, 14, (u, v, q) => q.set((0.5 - u) * w, 0.014 + Math.sin(u * 7 + v * 3) * 0.008, (v - 0.5) * d), (u, v) => [u * 2.4, v * 1.7, 0.1], dyeOf(o));
  const m = new Mesh(c.build(), mats.flat);
  m.receiveShadow = m.castShadow = true;
  return m;
}
/** Way of the scissors round the front: down one side, along the drawn hem, up the other. */
export function cutWay(cut: FCut, hem: readonly number[], t: number, s: number, o: Vector3): Vector3 {
  if (t < 0.3) return flatAt(cut, hem, 0, t / 0.3, s, o);
  if (t > 0.7) return flatAt(cut, hem, 1, (1 - t) / 0.3, s, o);
  return flatAt(cut, hem, (t - 0.3) / 0.4, 1, s, o);
}

/** The machine: its wheel turns the needle, the cloth runs through and gets its seam. */
export class SewingMachine {
  readonly root = new Group();
  readonly wheel: Mesh;
  private readonly needle: Mesh;
  private readonly cloth = new Group();
  private readonly seam: Seam;
  constructor(o: Outfit, mats: FabricMats, thread: number) {
    const body = drawn((k) => {
      k.box(1.9, 0.14, 0.72, 0.06, PAL.cream, { at: [0, 0.07, 0], seg: 2 }).box(0.42, 1.0, 0.5, 0.14, PAL.mint, { at: [0.62, 0.6, 0], seg: 3 }).box(1.35, 0.36, 0.46, 0.15, PAL.mint, { at: [0.02, 1.0, 0], seg: 3 }).box(0.3, 0.36, 0.42, 0.12, PAL.mint, { at: [-0.5, 0.82, 0], seg: 2 });
      k.tube(0.085, 0.085, 0.06, PAL.sun, { at: [0.0, 1.0, 0.24], rot: [Q, 0, 0], seg: 16 }).tube(0.06, 0.06, 0.06, PAL.coral, { at: [0.28, 1.0, 0.24], rot: [Q, 0, 0], seg: 14 }).tube(0.02, 0.02, 0.24, PAL.woodDark, { at: [0.2, 1.26, 0], seg: 6 }).tube(0.1, 0.1, 0.2, thread, { at: [0.2, 1.3, 0], seg: 14 }).tube(0.12, 0.12, 0.03, PAL.wood, { at: [0.2, 1.19, 0], seg: 14 });
      k.box(0.26, 0.03, 0.2, 0.01, 0xc3cade, { at: [-0.5, 0.155, 0.02] });
    });
    this.wheel = drawn((k) => { k.ring(0.24, 0.05, PAL.coral, { seg: 24 }).tube(0.07, 0.07, 0.1, PAL.cream, { rot: [Q, 0, 0], seg: 12 }).ball(0.065, PAL.sun, { at: [0, 0.23, 0.07], seg: 12 }); for (let i = 0; i < 4; i++) k.tube(0.02, 0.02, 0.22, PAL.cream, { at: [Math.sin(i * Q) * 0.12, Math.cos(i * Q) * 0.12, 0], rot: [0, 0, -i * Q], seg: 6 }); });
    this.wheel.position.set(0.72, 0.62, 0.36);
    this.wheel.scale.setScalar(1.25);
    this.needle = drawn((k) => k.tube(0.05, 0.05, 0.16, 0xc3cade, { at: [0, 0.32, 0], seg: 10 }).tube(0.014, 0.008, 0.3, 0xe9edf6, { at: [0, 0.12, 0], seg: 6 }));
    this.needle.position.set(-0.5, 0.36, 0.05);
    const c = new ClothBuilder();
    c.sheet(26, 8, (u, v, q) => q.set((0.5 - u) * 1.7, 0.02 + Math.sin(u * 9) * 0.012, (v - 0.4) * 0.72), (u, v) => [u * 1.7, v * 0.7, 0], dyeOf(o));
    const cloth = new Mesh(c.build(), mats.flat);
    cloth.castShadow = cloth.receiveShadow = true;
    this.seam = row(new Builder().pill(0.018, 0.045, 0xffffff, { rot: [0, 0, Q], seg: 6 }).build().geometry, 24, (t, _i, q) => q.position.set((t - 0.5) * 1.6, 0.045, 0.05), () => thread);
    this.cloth.add(cloth, this.seam.mesh);
    this.cloth.position.y = 0.16;
    this.root.add(body, this.wheel, this.needle, this.cloth);
    this.run(0, 0);
  }
  run(turn: number, p1: number): void {
    this.wheel.rotation.z = -turn;
    this.needle.position.y = 0.3 + Math.cos(turn * 2) * 0.07;
    this.cloth.position.x = 0.3 - p1 * 1.6;
    // The seam begins where the needle has been.
    this.seam.cover(p1, 0);
  }
  update(dt: number): void {
    this.seam.update(dt);
  }
}

/** A dressmaker's stand in an outfit: for posters, and beside the door. */
export function stand(k: Builder, o: Outfit): void {
  k.tube(0.045, 0.045, 1.1, PAL.woodDark, { at: [0, 0.5, 0.02], seg: 8 }).tube(0.3, 0.34, 0.07, PAL.wood, { at: [0, 0.035, 0.02], seg: 16 }).ball(0.34, 0xf6dcc0, { at: [0, 1.0, 0.03], scale: [1, 0.6, 0.9], seg: 14 }).ball(0.12, PAL.wood, { at: [0, 1.28, 0.03], seg: 10 });
  buildOutfit({ cloth: null, toy: k }, { ...o, shoes: null, bag: null }, true, null);
}
const cutHex: Record<FCut, number> = { dress: PAL.pink, poncho: PAL.sun, coat: PAL.coral, tutu: PAL.lilac, overalls: PAL.sky, jumper: PAL.mint };
/** A cut as a small dress of paper colours for the tray. */
export const cutItem = (id: FCut, more: Partial<TraySpec> = {}): TraySpec => ({
  id: 'cut:' + id,
  size: 0.46,
  turn: [0.1, -0.2, 0],
  obj: () => {
    const k = new Builder();
    buildOutfit({ cloth: null, toy: k }, { ...plainOutfit(), cut: id, hex: cutHex[id], hex2: 0xfff6e4, trimHex: PAL.sun }, false, null);
    const m = k.mesh();
    // A wide poncho and a slim jumper fill their places in the tray alike.
    m.geometry.computeBoundingBox();
    const box = m.geometry.boundingBox!, k2 = 1.12 / Math.max(box.max.x - box.min.x, box.max.y - box.min.y);
    m.geometry.translate(0, -(box.max.y + box.min.y) / 2, 0);
    m.geometry.scale(k2, k2, k2);
    m.geometry.computeBoundingSphere();
    return m;
  },
  ...more,
});
export const isCut = (x: string): x is FCut => (FCUTS as readonly string[]).includes(x);

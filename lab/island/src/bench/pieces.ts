/** Building blocks of the machine projects: a part whose colour can change, gears, and one mesh out of many. */
import { BufferAttribute, BufferGeometry, Color, InstancedMesh, Matrix4, Mesh, type Object3D } from 'three';
import { PAL } from '../render/palette.ts';
import { Builder, PATTERN, toyMat, type PatternId } from '../render/toy.ts';
import { prism } from './shapes.ts';

/** One part of a machine. `make` draws it in any colour and pattern; `wear` changes them. */
export class Piece {
  readonly mesh: Mesh;
  hue: number;
  pat: PatternId = 'plain';
  ink: number = PAL.cream;
  private readonly make: (b: Builder, hue: number, pat: PatternId, ink: number) => void;
  constructor(hue: number, make: (b: Builder, hue: number, pat: PatternId, ink: number) => void, shadow = true) {
    this.hue = hue;
    this.make = make;
    this.mesh = new Mesh(this.draw(), toyMat);
    this.mesh.castShadow = shadow;
    this.mesh.receiveShadow = true;
  }
  private draw(): BufferGeometry {
    const b = new Builder();
    this.make(b, this.hue, this.pat, this.ink);
    return b.build().geometry;
  }
  wear(o: { hue?: number; pat?: PatternId; ink?: number }): void {
    this.hue = o.hue ?? this.hue;
    this.pat = o.pat ?? this.pat;
    this.ink = o.ink ?? this.ink;
    this.again();
  }
  /** Draw it anew, when something else it depends on has changed. */
  again(): void {
    const old = this.mesh.geometry;
    this.mesh.geometry = this.draw();
    old.dispose();
  }
}

/** A flat gear in the xy plane, looking along +z. Its teeth fit any other made with the same size of tooth. */
export const TOOTH = 0.115;
export const gearRadius = (teeth: number): number => (teeth * TOOTH) / Math.PI;
export function gear(b: Builder, teeth: number, color: number, at: readonly [number, number, number] = [0, 0, 0], hub: number = PAL.cream): void {
  const r = gearRadius(teeth);
  b.add(prism(r + 0.045, r * 0.22, 0.11, 6, teeth, 0.09 / (r + 0.045)), color, { at });
  b.tube(r * 0.62, r * 0.62, 0.05, hub, { at: [at[0], at[1], at[2] + 0.05], rot: [Math.PI / 2, 0, 0], seg: 18 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    b.ball(r * 0.13, color, { at: [at[0] + Math.cos(a) * r * 0.42, at[1] + Math.sin(a) * r * 0.42, at[2] + 0.075], scale: [1, 1, 0.5], seg: 8 });
  }
}

const m4 = new Matrix4(), im = new Matrix4(), col = new Color();
/** Everything that is seen under `root` as one mesh with the toy look: a machine that stands outside is one draw call. */
export function flatten(root: Object3D, scale = 1): Mesh {
  root.updateMatrixWorld(true);
  const pos: number[] = [], nor: number[] = [], color: number[] = [], pat: number[] = [], idx: number[] = [];
  const put = (g: BufferGeometry, m: Matrix4, tint: Color | null): void => {
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), c = g.getAttribute('color'), q = g.getAttribute('pat'), I = g.getIndex(), base = pos.length / 3;
    const e = m.elements;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = n.getX(i), b = n.getY(i), d = n.getZ(i);
      pos.push((e[0]! * x + e[4]! * y + e[8]! * z + e[12]!) * scale, (e[1]! * x + e[5]! * y + e[9]! * z + e[13]!) * scale, (e[2]! * x + e[6]! * y + e[10]! * z + e[14]!) * scale);
      const nx = e[0]! * a + e[4]! * b + e[8]! * d, ny = e[1]! * a + e[5]! * b + e[9]! * d, nz = e[2]! * a + e[6]! * b + e[10]! * d, l = Math.hypot(nx, ny, nz) || 1;
      nor.push(nx / l, ny / l, nz / l);
      const own = !tint || (q && q.getW(i) === PATTERN.fixed);
      color.push((c ? c.getX(i) : 1) * (own ? 1 : tint!.r), (c ? c.getY(i) : 1) * (own ? 1 : tint!.g), (c ? c.getZ(i) : 1) * (own ? 1 : tint!.b));
      pat.push(q ? q.getX(i) : 1, q ? q.getY(i) : 1, q ? q.getZ(i) : 1, q ? q.getW(i) : 0);
    }
    if (I) for (let i = 0; i < I.count; i++) idx.push(base + I.getX(i));
    else for (let i = 0; i < p.count; i++) idx.push(base + i);
  };
  const walk = (o: Object3D): void => {
    if (!o.visible) return;
    if (o instanceof InstancedMesh) {
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, im);
        if (Math.abs(im.elements[0]!) + Math.abs(im.elements[1]!) + Math.abs(im.elements[2]!) < 1e-4) continue;
        if (o.instanceColor) o.getColorAt(i, col);
        put(o.geometry, m4.multiplyMatrices(o.matrixWorld, im), o.instanceColor ? col : null);
      }
    } else if (o instanceof Mesh && (o.geometry as BufferGeometry).getAttribute('color')) put(o.geometry as BufferGeometry, o.matrixWorld, null);
    for (const c of o.children) walk(c);
  };
  walk(root);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(color), 3));
  g.setAttribute('pat', new BufferAttribute(new Float32Array(pat), 4));
  g.setIndex(pos.length / 3 > 65535 ? new BufferAttribute(new Uint32Array(idx), 1) : new BufferAttribute(new Uint16Array(idx), 1));
  g.computeBoundingSphere();
  const out = new Mesh(g, toyMat);
  out.castShadow = true;
  out.receiveShadow = true;
  return out;
}
/** Throw away what `flatten` was made from. */
export function scrap(root: Object3D): void {
  root.traverse((o) => { if (o instanceof Mesh && !o.userData.shared) (o.geometry as BufferGeometry).dispose(); });
}

// ---- What comes back from a save may be odd ----
export const numOf = (x: unknown, d: number): number => (typeof x === 'number' && Number.isFinite(x) ? x : d);
export const oneOf = <T extends string>(x: unknown, list: readonly T[], d: T): T => (list.includes(x as T) ? (x as T) : d);
export const recOf = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {});

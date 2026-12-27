/** Things of the jeweller's den: stones that hide a crystal, dull treasures that begin to shine, and wire that bends under the finger. */
import { BufferAttribute, BufferGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, Vector3 } from 'three';
import { clamp, easeInOut } from '../../core/math.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, toyMat } from '../../render/toy.ts';
import { TIARA_GEMS, wireAt, type Tiara } from '../looks/craft.ts';
import { prism, shapeBadge } from '../shapes.ts';
import type { V3 } from '../types.ts';
import { shade } from '../rooms-craft.ts';
import { drawn } from './parts.ts';

/** A plain grey stone in two halves; inside is a cave of crystals. */
export class Geode {
  readonly root = new Group();
  private readonly halves: Mesh[];
  private readonly cracks: Mesh[];
  constructor(hex: number) {
    this.halves = [-1, 1].map((s) => drawn((k) => {
      // Half a ball with a flat face: rock outside, a bright band, crystals.
      const g = new Builder().ball(0.44, 0xffffff, { seg: 22, rings: 14 }).build().geometry, q = g.getAttribute('position');
      for (let i = 0; i < q.count; i++) {
        const x = q.getX(i) * s, y = q.getY(i), z = q.getZ(i), n = 1 + Math.sin(x * 9 + y * 7) * 0.035 + Math.cos(z * 11 + y * 5) * 0.03;
        q.setXYZ(i, Math.max(0, x * n) * s, y * n * 0.92, z * n);
      }
      g.computeVertexNormals();
      k.add(g, 0xa8a2b4).tube(0.38, 0.38, 0.02, shade(hex, 1.35), { at: [-s * 0.004, 0, 0], rot: [0, 0, Math.PI / 2], scale: [1, 1, 1], seg: 26 }).tube(0.31, 0.31, 0.024, shade(hex, 0.8), { at: [-s * 0.006, 0, 0], rot: [0, 0, Math.PI / 2], seg: 24 });
      for (let i = 0; i < 13; i++) {
        const a = i * 2.4, r = Math.sqrt(i / 13) * 0.27, h = 0.17 + ((i * 7) % 5) * 0.03;
        k.cone(0.055, h, i % 3 ? hex : shade(hex, 1.4), { at: [-s * (h / 2), Math.cos(a) * r, Math.sin(a) * r], rot: [0, 0, s * (Math.PI / 2 + Math.cos(a) * 0.25)], seg: 5 });
      }
    }));
    this.cracks = [0, 1, 2, 3, 4].map((i) => drawn((k) => { const a = 0.2 + i * 0.5; for (let j = 0; j < 3; j++) { const e = a + j * 0.14; k.box(0.045, 0.11, 0.03, 0.01, 0x5d5570, { at: [Math.sin(j * 2.6 + i) * 0.025, Math.cos(e) * 0.42, Math.sin(e) * 0.45], rot: [e - Math.PI / 2 + 1.57, 0, j % 2 ? 0.5 : -0.5] }); } }));
    this.root.add(...this.halves, ...this.cracks);
    this.show(0, 0);
  }
  /** p 0..1: cracks run over it. */
  show(p: number, kick: number): void {
    // First the cracks; the last taps open it wider and wider.
    this.open(clamp((p - 0.55) / 0.45, 0, 1));
    // From the first tap on it gapes a little, and something shines in there.
    const gap = Math.min(p, 0.55) * 0.16;
    this.halves.forEach((h, i) => { h.position.x += (i ? 1 : -1) * gap; h.rotation.z = (i ? -1 : 1) * gap * 1.6; });
    this.cracks.forEach((c, i) => { c.visible = p * 9 > i + 0.4 && p < 0.55; });
    this.root.scale.set(1 + kick * 0.04, 1 - kick * 0.07, 1 + kick * 0.04);
  }
  /** 0 closed, 1 both halves lie open and show what was inside. */
  private open(k: number): void {
    const e = easeInOut(k);
    this.halves.forEach((h, i) => {
      const s = i ? 1 : -1;
      h.position.set(s * 0.24 * e, Math.sin(k * Math.PI) * 0.18, 0.05 * e);
      h.rotation.set(-0.35 * e, s * 1.22 * e, 0);
    });
  }
}

/** Something from the beach or the path, covered in dust; where the cloth has been it shines. */
export class Dull {
  readonly mesh: Mesh;
  readonly cells: V3[] = [];
  private readonly mine: number[][] = [];
  private readonly from: Float32Array;
  private readonly to: Float32Array;
  constructor(kind: 'shell' | 'stone' | 'star', hex: number) {
    const b = new Builder();
    if (kind === 'stone') b.ball(0.46, hex, { scale: [1.15, 0.92, 0.62], seg: 30, rings: 20 });
    else if (kind === 'star') b.add(shapeBadge('star', 0.6, 0.26, 80), hex, { at: [0, 0, -0.1] }).ball(0.2, shade(hex, 1.25), { at: [0, 0, 0.12], scale: [1, 1, 0.5], seg: 16 });
    else {
      // A scallop shell: a fan of ribs.
      for (let i = -4; i <= 4; i++) { const a = i * 0.27, l = 0.62 - Math.abs(i) * 0.03; for (let j = 0; j < 7; j++) { const t = (j + 0.6) / 7; b.ball(0.045 + t * 0.06, (j + 9) % 3 === 0 ? shade(hex, 1.35) : hex, { at: [Math.sin(a) * l * t * 1.3, Math.cos(a) * l * t * 1.15 - 0.34, 0.09 + Math.sin(t * Math.PI) * 0.12 - Math.abs(i) * 0.012], seg: 9 }); } }
      b.ball(0.13, shade(hex, 1.35), { at: [0, -0.38, 0.06], scale: [1.5, 0.8, 0.8], seg: 12 });
    }
    this.mesh = b.mesh();
    const g = this.mesh.geometry as BufferGeometry, P = g.getAttribute('position'), C = g.getAttribute('color') as BufferAttribute;
    this.to = Float32Array.from(C.array as Float32Array);
    this.from = new Float32Array(this.to.length);
    for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (x * x + y * y <= 10) this.cells.push([x * 0.15, y * 0.15, 0.2]);
    for (const _ of this.cells) this.mine.push([]);
    const dust = new Color(0xa79c93), c = new Color();
    for (let i = 0; i < P.count; i++) {
      c.fromArray(this.to, i * 3).lerp(dust, 0.86).toArray(this.from, i * 3);
      let best = 0, d = 9;
      this.cells.forEach((q, j) => { const e = (q[0] - P.getX(i)) ** 2 + (q[1] - P.getY(i)) ** 2; if (e < d) { d = e; best = j; } });
      this.mine[best]!.push(i);
    }
    (C.array as Float32Array).set(this.from);
  }
  /** Place `i` is clean by k. */
  shine(i: number, k: number): void {
    const C = this.mesh.geometry.getAttribute('color') as BufferAttribute, a = C.array as Float32Array;
    for (const j of this.mine[i]!) for (let q = 0; q < 3; q++) a[j * 3 + q] = this.from[j * 3 + q]! * (1 - k) + this.to[j * 3 + q]! * k;
    C.needsUpdate = true;
  }
}

/** The wire of a tiara. Bends in place: no new memory while a finger pulls at it. */
export class Wire {
  readonly mesh: Mesh;
  private readonly n = 64;
  private readonly m = 6;
  constructor(metal: number) {
    const { n, m } = this, c = (n + 1) * (m + 1), g = new BufferGeometry(), color = new Float32Array(c * 3), idx: number[] = [], tint = new Color(metal);
    for (let i = 0; i < c; i++) tint.toArray(color, i * 3);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, d = a + m + 1; idx.push(a, d, a + 1, a + 1, d, d + 1); }
    g.setAttribute('position', new BufferAttribute(new Float32Array(c * 3), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(c * 3), 3));
    g.setAttribute('color', new BufferAttribute(color, 3));
    g.setAttribute('pat', new BufferAttribute(new Float32Array(c * 4).fill(0), 4));
    g.setIndex(idx);
    this.mesh = new Mesh(g, toyMat);
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.posts = new InstancedMesh(new Builder().tube(0.02, 0.027, 1, metal, { seg: 6 }).build().geometry, toyMat, TIARA_GEMS.length);
    this.posts.frustumCulled = false;
    this.mesh.add(this.posts);
  }
  private readonly posts: InstancedMesh;
  draw(t: Tiara, r: number, k: number, thick: number): void {
    const { n, m } = this, P = this.mesh.geometry.getAttribute('position') as BufferAttribute, N = this.mesh.geometry.getAttribute('normal') as BufferAttribute;
    for (let i = 0; i <= n; i++) {
      const s = (i / n) * 2 - 1;
      wireAt(t, s, r, at);
      wireAt(t, Math.min(1, s + 0.03), r, to);
      wireAt(t, Math.max(-1, s - 0.03), r, dir);
      dir.subVectors(to, dir).normalize();
      out.set(at.x, 0, at.z).normalize();
      up.crossVectors(dir, out).normalize();
      out.crossVectors(up, dir).normalize();
      for (let j = 0; j <= m; j++) {
        const a = (j / m) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), nx = out.x * c + up.x * q, ny = out.y * c + up.y * q, nz = out.z * c + up.z * q, e = i * (m + 1) + j;
        P.setXYZ(e, at.x * k + nx * thick, at.y * k + ny * thick, at.z * k + nz * thick);
        N.setXYZ(e, nx, ny, nz);
      }
    }
    P.needsUpdate = N.needsUpdate = true;
    // Little posts carry the wire.
    for (let i = 0; i < TIARA_GEMS.length; i++) {
      wireAt(t, TIARA_GEMS[i]!, r, at);
      const h = Math.max(0.01, at.y - 0.05) * k;
      this.posts.setMatrixAt(i, m4.makeScale(1, h, 1).setPosition(at.x * k, 0.05 * k + h / 2, at.z * k));
    }
    this.posts.instanceMatrix.needsUpdate = true;
  }
}
const m4 = new Matrix4(), at = new Vector3(), to = new Vector3(), dir = new Vector3(), out = new Vector3(), up = new Vector3();

/** A cut stone for the tray, big. */
export function cutStone(k: Builder, hex: number, r: number, at: V3 = [0, 0, 0]): void {
  k.add(prism(r, 0, r * 0.7, 8), hex, { at }).add(prism(r * 0.62, 0, r * 0.86, 8), shade(hex, 1.35), { at }).ball(r * 0.13, 0xffffff, { at: [at[0] - r * 0.3, at[1] + r * 0.35, at[2] + r * 0.42], seg: 8 });
}
/** The cushion a tiara lies on. */
export function cushion(k: Builder, hex: number): void {
  k.ball(0.62, hex, { at: [0, 0.2, 0], scale: [1.25, 0.42, 1.0], seg: 26 }).tube(0.5, 0.62, 0.5, shade(hex, 1.2), { at: [0, 0.42, 0], seg: 26 }).ball(0.5, shade(hex, 1.2), { at: [0, 0.66, 0], scale: [1, 0.42, 1], seg: 22 });
  for (const s of [-1, 1]) k.ball(0.07, PAL.sun, { at: [s * 0.74, 0.2, 0.05], seg: 10 });
}

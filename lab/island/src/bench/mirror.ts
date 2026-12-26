/**
 * A real mirror for the price of drawing her twice: the reflected copy stands
 * behind the glass. Three layers by order: the room, then the glass (which
 * wipes the depth inside its frame), then the copy squeezed into the farthest
 * bit of depth, so it can be seen through the glass and nowhere else.
 */
import {
  AlwaysDepth,
  Group,
  InstancedBufferGeometry,
  InstancedMesh,
  type BufferGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Shape,
  ShapeGeometry,
  Vector3,
  type Material,
  type Object3D,
  type WebGLRenderer,
} from 'three';
import { PAL } from '../render/palette.ts';
import { Builder } from '../render/toy.ts';
import { shapeBadge, tubeAlong } from './shapes.ts';

/** The arch: half width, height of the straight part, foot. */
const W = 0.72,
  STRAIGHT = 1.75,
  FOOT = 0.16;
const edge = (u: number): [number, number] => {
  const len = STRAIGHT * 2 + Math.PI * W,
    d = u * len;
  if (d < STRAIGHT) return [-W, FOOT + d];
  if (d > len - STRAIGHT) return [W, FOOT + len - d];
  const a = Math.PI - (d - STRAIGHT) / W;
  return [Math.cos(a) * W, FOOT + STRAIGHT + Math.sin(a) * W];
};
export class Mirror {
  readonly root = new Group();
  private readonly flip = new Matrix4();
  private readonly source: Object3D;
  private pairs: { from: Mesh; to: Mesh; seen: BufferGeometry }[] = [];
  private readonly glass: Mesh;
  constructor(source: Object3D, x: number, z: number, yaw: number) {
    this.source = source;
    const s = new Shape();
    s.moveTo(-W, FOOT);
    for (let i = 1; i <= 40; i++) s.lineTo(...edge(i / 40));
    const pane = new MeshBasicMaterial({ color: 0xf0e2fb, depthFunc: AlwaysDepth });
    pane.userData.own = true;
    this.glass = new Mesh(new ShapeGeometry(s), pane);
    this.glass.renderOrder = -2;
    far(this.glass, 1, 1);
    const b = new Builder()
      .add(
        tubeAlong(
          (u) => {
            const [ex, ey] = edge(u);
            return [ex, ey, 0.03, 0.075];
          },
          48,
          8,
        ),
        PAL.sun,
      )
      .box(1.72, 0.16, 0.42, 0.07, PAL.sun, { at: [0, 0.08, 0.02], seg: 2 })
      .add(shapeBadge('heart', 0.2, 0.09, 24), PAL.pink, { at: [0, FOOT + STRAIGHT + W + 0.06, 0.06] });
    for (const e of [-1, 1])
      b.ball(0.1, PAL.cream, { at: [e * W, FOOT + STRAIGHT, 0.07], seg: 12 }).ball(0.13, PAL.pink, {
        at: [e * 0.84, 0.16, 0.05],
        seg: 12,
      });
    // Two soft streaks: glass.
    const shine = new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, depthWrite: false });
    shine.userData.own = true;
    const t = new Shape();
    t.moveTo(-0.52, 1.5);
    t.lineTo(-0.2, 2.0);
    t.lineTo(-0.08, 2.0);
    t.lineTo(-0.52, 1.3);
    t.moveTo(-0.52, 1.18);
    t.lineTo(0.0, 2.0);
    t.lineTo(0.04, 2.0);
    t.lineTo(-0.52, 1.1);
    const streak = new Mesh(new ShapeGeometry(t), shine);
    streak.position.z = 0.01;
    this.root.add(this.glass, b.mesh(undefined, true), streak);
    this.root.position.set(x, 0, z);
    this.root.rotation.y = yaw;
    const n = new Vector3(Math.sin(yaw), 0, Math.cos(yaw)),
      d = 2 * (x * n.x + z * n.z);
    this.flip.set(
      1 - 2 * n.x * n.x,
      0,
      -2 * n.x * n.z,
      d * n.x,
      0,
      1,
      0,
      0,
      -2 * n.x * n.z,
      0,
      1 - 2 * n.z * n.z,
      d * n.z,
      0,
      0,
      0,
      1,
    );
    this.renew();
  }
  /** After clothes have changed. */
  renew(): void {
    for (const p of this.pairs) p.to.removeFromParent();
    this.pairs = [];
    this.source.traverse((o) => {
      if (!(o instanceof Mesh) || o.name === 'shade') return;
      const m = o.material as Material;
      let c: Mesh;
      if (o instanceof InstancedMesh) {
        const i = new InstancedMesh(o.geometry, m, 1);
        i.instanceMatrix = o.instanceMatrix;
        i.instanceColor = o.instanceColor;
        i.count = o.count;
        c = i;
      } else c = new Mesh(light(o.geometry), m);
      c.userData.shared = true;
      c.matrixAutoUpdate = false;
      c.matrixWorldAutoUpdate = false;
      c.frustumCulled = false;
      c.renderOrder = -1;
      far(c, 0.95, 0.99995);
      this.root.parent?.add(c);
      this.pairs.push({ from: o, to: c, seen: o.geometry });
    });
  }
  update(): void {
    this.source.updateMatrixWorld();
    for (const p of this.pairs) {
      let on = p.from.visible;
      for (let o: Object3D | null = p.from.parent; on && o; o = o.parent) on = o.visible;
      p.to.visible = on;
      if (p.seen !== p.from.geometry) {
        p.seen = p.from.geometry;
        p.to.geometry = light(p.seen);
      }
      p.to.matrixWorld.multiplyMatrices(this.flip, p.from.matrixWorld);
    }
  }
}
/** Fur is many layers of the same cloth; in the mirror the first few will do. Shares the numbers, so nothing is copied. */
function light(g: BufferGeometry): BufferGeometry {
  if (!(g instanceof InstancedBufferGeometry) || g.instanceCount <= 3) return g;
  const had = g.userData.few as InstancedBufferGeometry | undefined;
  if (had) return had;
  const few = new InstancedBufferGeometry();
  few.setIndex(g.index);
  for (const name in g.attributes) few.setAttribute(name, g.attributes[name]!);
  few.instanceCount = 3;
  g.userData.few = few;
  g.addEventListener('dispose', () => few.dispose()); // they share buffers, so they go together
  return few;
}
function far(m: Mesh, a: number, b: number): void {
  m.onBeforeRender = (r: WebGLRenderer) => {
    r.getContext().depthRange(a, b);
  };
  m.onAfterRender = (r: WebGLRenderer) => {
    r.getContext().depthRange(0, 1);
  };
}

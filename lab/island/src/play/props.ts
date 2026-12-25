/** Loose things you can bump: one instanced mesh per kind, moved by the physics. */
import { Box3, type BufferAttribute, Color, InstancedMesh, Matrix4, type Object3D, Quaternion, Vector3, type Scene } from 'three';
import { instances, shadeInstances, type Model } from '../render/toy.ts';
import type { Body, BodySpec, Physics } from './physics.ts';
const LOOSE = 72, box = new Box3(), at = new Vector3(), m = new Matrix4(), q = new Quaternion(), p = new Vector3(), s = new Vector3(), c = new Color();
interface Kind { half: Vector3; mid: Vector3; mesh: InstancedMesh; bodies: Body[]; scale: number[]; tint: Float32Array; base: Omit<BodySpec, 'id' | 'x' | 'z'> }
export class Props {
  private readonly kinds = new Map<string, Kind>(); private readonly scene: Scene; private readonly phys: Physics; private readonly shade = shadeInstances(LOOSE);
  constructor(scene: Scene, phys: Physics) { this.scene = scene; this.phys = phys; scene.add(this.shade); }
  /** A new kind: its model (centred on the middle of the body) and how it behaves. */
  define(kind: string, model: Model, base: Omit<BodySpec, 'id' | 'x' | 'z'>, max = 12): void {
    const mesh = instances(model, max, undefined, false); mesh.name = kind; box.setFromBufferAttribute(model.geometry.getAttribute('position') as BufferAttribute); this.scene.add(mesh); this.kinds.set(kind, { mesh, half: box.getSize(new Vector3()).multiplyScalar(0.48), mid: box.getCenter(new Vector3()), bodies: [], scale: [], tint: new Float32Array(max * 3).fill(1), base }); mesh.setColorAt(0, c.set(0xffffff));
  }
  /** Put one in the world. Any property of the kind may be overridden. */
  spawn(kind: string, s: { id: string; x: number; z: number; tint?: number; scale?: number } & Partial<BodySpec>): Body {
    const k = this.kinds.get(kind); if (!k) throw new Error('props: no kind ' + kind);
    if (k.bodies.length >= k.mesh.instanceMatrix.count) throw new Error('props: too many ' + kind);
    const size = s.scale ?? 1, b = this.phys.add({ ...k.base, ...s, r: (s.r ?? k.base.r) * size }); k.bodies.push(b); k.scale.push(size); c.set(s.tint ?? 0xffffff).toArray(k.tint, (k.bodies.length - 1) * 3); return b;
  }
  tint(b: Body, hex: number): void { for (const k of this.kinds.values()) { const i = k.bodies.indexOf(b); if (i >= 0) c.set(hex).toArray(k.tint, i * 3); } }
  private readonly stands: { o: Object3D; mid: Vector3; half: Vector3 }[] = [];
  /** A round shadow for something that moves (a friend, a boat), drawn together with those of the loose toys. `mid` and `half` are the middle and half size of it in the object's own space. */
  stand(o: Object3D, mid: readonly [number, number, number], half: readonly [number, number, number]): void { this.stands.push({ o, mid: new Vector3(...mid), half: new Vector3(...half) }); }
  /** Send the ones near the camera. */
  sync(x: number, z: number, r: number): void {
    let n0 = 0;
    for (const k of this.kinds.values()) {
      const C = k.mesh.instanceColor!.array as Float32Array; let w = 0;
      for (let i = 0; i < k.bodies.length; i++) {
        const b = k.bodies[i]!; if (!b.on || Math.abs(b.x - x) > r + 1 || b.z - z < -r - 1 || b.z - z > r * 0.6 + 1.5) continue;
        m.compose(p.set(b.x, b.y, b.z), q.set(b.qx, b.qy, b.qz, b.qw), s.setScalar(k.scale[i]!)); k.mesh.setMatrixAt(w, m); if (n0 < LOOSE) { at.copy(k.mid).applyMatrix4(m); m.compose(at, q, s.multiply(k.half)); this.shade.setMatrixAt(n0++, m); } const t = k.tint, n = i * 3; if (C[w * 3] !== t[n] || C[w * 3 + 1] !== t[n + 1] || C[w * 3 + 2] !== t[n + 2]) { C[w * 3] = t[n]!; C[w * 3 + 1] = t[n + 1]!; C[w * 3 + 2] = t[n + 2]!; k.mesh.instanceColor!.needsUpdate = true; } w++;
      }
      k.mesh.count = w; k.mesh.visible = w > 0; if (w) k.mesh.instanceMatrix.needsUpdate = true;
    }
    for (let i = 0; i < this.stands.length && n0 < LOOSE; i++) { const t = this.stands[i]!, o = t.o; if (!o.visible || Math.abs(o.position.x - x) > r + 1 || o.position.z - z < -r - 1 || o.position.z - z > r * 0.6 + 1.5) continue; m.compose(o.position, o.quaternion, o.scale); at.copy(t.mid).applyMatrix4(m); this.shade.setMatrixAt(n0++, m.compose(at, o.quaternion, t.half)); }
    this.shade.count = n0; this.shade.visible = n0 > 0; this.shade.instanceMatrix.needsUpdate = true;
  }
}

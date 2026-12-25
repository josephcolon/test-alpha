/** Where each finger is leading: a soft ring on the ground in the hero's colour, so a child sees what the touch means. One draw call. */
import { DoubleSide, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, RingGeometry, Color, type Scene } from 'three';
import { damp } from '../core/math.ts';
import { WHO, type Who } from '../core/types.ts';
import type { Ground } from '../world/ground.ts';
const m = new Matrix4(), s = { x: 0, z: 0 };
export class Marker {
  private readonly mesh: InstancedMesh; private readonly ground: Ground;
  private readonly at: Record<Who, { x: number; z: number; k: number; want: boolean }> = { truck: { x: 0, z: 0, k: 0, want: false }, unicorn: { x: 0, z: 0, k: 0, want: false } };
  constructor(scene: Scene, ground: Ground) {
    this.ground = ground; const g = new RingGeometry(0.42, 0.62, 28); g.rotateX(-Math.PI / 2);
    this.mesh = new InstancedMesh(g, new MeshBasicMaterial({ transparent: true, opacity: 0.8, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), 2); this.mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(6), 3);
    this.mesh.setColorAt(0, new Color(0xffd35c)); this.mesh.setColorAt(1, new Color(0xff9fc8)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.visible = false; scene.add(this.mesh);
  }
  /** The finger leads here now. */
  lead(who: Who, x: number, z: number): void { const a = this.at[who]; if (a.k < 0.05) { a.x = x; a.z = z; } a.want = true; a.x = damp(a.x, x, 18, 1 / 60); a.z = damp(a.z, z, 18, 1 / 60); }
  update(dt: number, time: number): void {
    let any = false;
    for (let i = 0; i < 2; i++) {
      const a = this.at[WHO[i]!]; a.k = damp(a.k, a.want ? 1 : 0, a.want ? 14 : 9, dt); a.want = false; const k = a.k < 0.03 ? 0 : a.k * (1 + Math.sin(time * 5) * 0.06); if (k) any = true;
      const y = Math.max(0.05, this.ground.height(a.x, a.z)) + 0.1; this.ground.slope(a.x, a.z, y + 0.4, s); const sx = Math.max(-0.8, Math.min(0.8, s.x)), sz = Math.max(-0.8, Math.min(0.8, s.z));
      m.set(k, 0, 0, a.x, sx * k, k, sz * k, y, 0, 0, k, a.z, 0, 0, 0, 1); this.mesh.setMatrixAt(i, m);
    }
    this.mesh.visible = any; if (any) this.mesh.instanceMatrix.needsUpdate = true;
  }
}

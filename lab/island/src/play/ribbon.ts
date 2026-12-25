/** The ribbon between two children who pull apart: a rainbow of little stars that sags, tightens and hums. One draw call, drawn only then. */
import { Color, Object3D, type InstancedMesh, type Scene } from 'three';
import { damp } from '../core/math.ts';
import { Builder, instances } from '../render/toy.ts';
import type { Character } from './character.ts';
import { star } from './models.ts';
import type { Party } from './party.ts';
const N = 19, o = new Object3D(), HUES = [0xff8a7a, 0xffb35e, 0xffd95e, 0x8fdc8c, 0x8fd2f5, 0xc0a5f5, 0xff9fc4] as const;
export class Ribbon {
  private readonly mesh: InstancedMesh; private k = 0;
  constructor(scene: Scene) { this.mesh = instances(new Builder().add(star(0.38, 0.16), 0xffffff, { rot: [-0.5, 0, 0] }).build(), N, undefined, false); const c = new Color(); for (let i = 0; i < N; i++) this.mesh.setColorAt(i, c.set(HUES[i % 7]!)); this.mesh.count = N; this.mesh.visible = false; scene.add(this.mesh); }
  update(dt: number, time: number, party: Party, a: Character, b: Character, calm: boolean): void {
    this.k = damp(this.k, party.taut > 0 ? Math.min(1, party.taut * 2.2) : 0, 7, dt); if (this.k < 0.02) { this.mesh.visible = false; return; }
    this.mesh.visible = true; const t = Math.min(1, party.taut), sag = (1 - t) * 1.1, wob = calm ? 0 : t * 0.16;
    for (let i = 0; i < N; i++) { const q = (i + 1) / (N + 1), e = Math.sin(q * Math.PI); o.position.set(a.pos.x + (b.pos.x - a.pos.x) * q, a.pos.y + (b.pos.y - a.pos.y) * q + 1.7 + e * (0.9 - sag) + Math.sin(time * 26 + i * 1.3) * wob * e, a.pos.z + (b.pos.z - a.pos.z) * q); o.rotation.set(0, 0, time * 0.8 * (i % 2 ? 1 : -1) + i); o.scale.setScalar(this.k * (0.75 + 0.5 * e) * (1 + 0.12 * Math.sin(time * 4 - i * 0.7))); o.updateMatrix(); this.mesh.setMatrixAt(i, o.matrix); }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

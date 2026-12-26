/** Water in a room: rises, rolls, and takes a push from every finger. One mesh, moved in place. */
import { BufferAttribute, DynamicDrawUsage, PlaneGeometry, type Mesh, type Vector3 } from 'three';
import { Builder } from '../../../render/toy.ts';

const NX = 44, NZ = 12, W = 13, D = 7.5, Z0 = -2.6;
export class Water {
  readonly mesh: Mesh;
  level = -0.3;
  /** How lively it is by itself. */
  swell = 0.045;
  private readonly pos: BufferAttribute;
  private readonly nor: BufferAttribute;
  /** Rings from the last touches: x, z, age. */
  private readonly rings = new Float32Array(5 * 3).fill(99);
  private next = 0;
  constructor() {
    const g = new PlaneGeometry(W, D, NX, NZ);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, Z0 + D / 2);
    this.mesh = new Builder().add(g, 0x74cdee, { pat: 'waves', color2: 0x8fdaf4 }).mesh(undefined, false);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.pos = this.mesh.geometry.getAttribute('position') as BufferAttribute;
    this.nor = this.mesh.geometry.getAttribute('normal') as BufferAttribute;
    this.pos.setUsage(DynamicDrawUsage);
    this.nor.setUsage(DynamicDrawUsage);
  }
  /** Height of the surface at a place, now. */
  at(x: number, z: number, t: number): number {
    let y = Math.sin(x * 1.3 + t * 1.6) * this.swell + Math.sin(z * 1.9 - x * 0.7 + t * 1.15) * this.swell * 0.7;
    for (let i = 0; i < 15; i += 3) {
      const age = this.rings[i + 2]!;
      if (age > 3) continue;
      const d = Math.hypot(x - this.rings[i]!, z - this.rings[i + 1]!), w = d - age * 2.3;
      y += Math.cos(w * 4) * Math.exp(-w * w * 2.2) * 0.13 * (1 - age / 3);
    }
    return this.level + y;
  }
  poke(p: Vector3): void {
    this.rings[this.next] = p.x;
    this.rings[this.next + 1] = p.z;
    this.rings[this.next + 2] = 0;
    this.next = (this.next + 3) % 15;
  }
  update(dt: number, t: number): void {
    this.mesh.visible = this.level > -0.04;
    for (let i = 2; i < 15; i += 3) this.rings[i]! += dt;
    if (!this.mesh.visible) return;
    const { pos, nor } = this;
    for (let i = 0; i < pos.count; i++) pos.setY(i, this.at(pos.getX(i), pos.getZ(i), t));
    // Slopes from the neighbours in the grid.
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
      const k = j * (NX + 1) + i, dx = pos.getY(j * (NX + 1) + Math.min(NX, i + 1)) - pos.getY(j * (NX + 1) + Math.max(0, i - 1)), dz = pos.getY(Math.min(NZ, j + 1) * (NX + 1) + i) - pos.getY(Math.max(0, j - 1) * (NX + 1) + i);
      const nx = -dx / ((2 * W) / NX), nz = -dz / ((2 * D) / NZ), l = Math.hypot(nx, 1, nz);
      nor.setXYZ(k, nx / l, 1 / l, nz / l);
    }
    pos.needsUpdate = nor.needsUpdate = true;
  }
}

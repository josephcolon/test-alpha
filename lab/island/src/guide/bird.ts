/**
 * The guide: a small round yellow bird with a lantern. It flies a little ahead on the way, looks back,
 * waits, and hops on the place where something is to be done. It never scolds and never hurries.
 * One draw call; the wings are bent by hand, vertex by vertex, because there are so few.
 */
import { Mesh, type BufferAttribute, type Scene } from 'three';
import { damp, turn } from '../core/math.ts';
import { Builder, toyMat, type Part } from '../render/toy.ts';

function model(): { mesh: Mesh; wings: [Part, Part] } {
  const b = new Builder(), Y = 0xffd84a, belly = 0xfff2b8;
  b.ball(0.5, Y, { at: [0, 0, 0], scale: [1.04, 0.98, 1], seg: 14 }).ball(0.4, belly, { at: [0, -0.1, 0.15], scale: [0.95, 0.88, 0.92], seg: 12 });
  // A tuft, a tail, a short beak and big eyes.
  b.pill(0.055, 0.16, 0xffb84d, { at: [0, 0.56, 0], rot: [-0.3, 0, 0], seg: 5 }).pill(0.05, 0.13, 0xffb84d, { at: [0.09, 0.53, -0.02], rot: [-0.3, 0, -0.6], seg: 5 });
  b.box(0.3, 0.09, 0.4, 0.04, 0xf5bf33, { at: [0, 0.05, -0.56], rot: [0.45, 0, 0] });
  b.cone(0.11, 0.24, 0xff944d, { at: [0, 0.02, 0.6], rot: [Math.PI / 2, 0, 0], scale: [1.25, 1, 0.8], seg: 8 });
  b.eye(0.115, [-0.2, 0.14, 0.42], { rot: [-0.1, -0.4, 0] }).eye(0.115, [0.2, 0.14, 0.42], { rot: [-0.1, 0.4, 0] });
  for (const s of [-1, 1]) b.ball(0.075, 0xffa98a, { at: [s * 0.34, -0.03, 0.36], scale: [1, 0.7, 0.5], seg: 6 });
  // The lantern hangs from its feet.
  b.pill(0.018, 0.2, 0xa9785a, { at: [0, -0.6, 0.05], seg: 4 }).tube(0.07, 0.11, 0.07, 0xb99aee, { at: [0, -0.72, 0.05], seg: 8 }).ball(0.15, 0xfff1cf, { at: [0, -0.86, 0.05], seg: 8, pat: 'glow', color2: 0xffc060 }).tube(0.1, 0.07, 0.05, 0xb99aee, { at: [0, -0.99, 0.05], seg: 8 });
  b.part('left').ball(0.3, 0xf5bf33, { at: [-0.66, 0.05, -0.05], scale: [1.05, 0.24, 0.72], seg: 8 });
  b.part('right').ball(0.3, 0xf5bf33, { at: [0.66, 0.05, -0.05], scale: [1.05, 0.24, 0.72], seg: 8 });
  const m = b.build(), mesh = new Mesh(m.geometry, toyMat);
  mesh.name = 'bird';
  return { mesh, wings: [m.parts.left!, m.parts.right!] };
}

export class Bird {
  readonly mesh: Mesh;
  x = 0;
  y = 3;
  z = 0;
  private yaw = 0;
  private readonly wings: [Part, Part];
  private readonly rest: Float32Array;
  private flap = 0;
  private hop = 0;
  private vx = 0;
  private vz = 0;

  constructor(scene: Scene) {
    const { mesh, wings } = model();
    this.mesh = mesh;
    this.wings = wings;
    this.rest = (mesh.geometry.getAttribute('position').array as Float32Array).slice();
    mesh.visible = false;
    mesh.frustumCulled = false;
    scene.add(mesh);
  }

  /** Be there at once: after a jump of the whole picture. */
  put(x: number, y: number, z: number): void { this.x = x; this.y = y; this.z = z; }

  /** A little dance. */
  cheer(): void { this.hop = 1.4; }

  /** Fly towards (x, y, z), looking at (lx, lz). `sits`: hop on the spot. */
  update(dt: number, time: number, x: number, y: number, z: number, lx: number, lz: number, sits: boolean, size: number, calm: boolean): void {
    const ox = this.x, oz = this.z;
    this.x = damp(this.x, x, 3.4, dt);
    this.y = damp(this.y, y, 4, dt);
    this.z = damp(this.z, z, 3.4, dt);
    this.vx = damp(this.vx, (this.x - ox) / Math.max(dt, 0.001), 6, dt);
    this.vz = damp(this.vz, (this.z - oz) / Math.max(dt, 0.001), 6, dt);
    const speed = Math.hypot(this.vx, this.vz), fly = speed > 2.2, to = fly ? Math.atan2(this.vx, this.vz) : Math.atan2(lx - this.x, lz - this.z);
    this.yaw += turn(this.yaw, to) * (1 - Math.exp(-6 * dt));
    this.hop = Math.max(0, this.hop - dt);
    const beat = calm ? 5 : fly ? 17 : 9, bob = calm ? 0 : this.hop > 0 ? Math.abs(Math.sin(time * 7)) * 0.8 : sits ? Math.abs(Math.sin(time * 3.2)) * 0.45 : Math.sin(time * 2.2) * 0.14;
    this.flap += dt * beat;
    const m = this.mesh;
    m.position.set(this.x, this.y + bob, this.z);
    m.rotation.set(fly ? 0.22 : 0, this.yaw + (this.hop > 0 && !calm ? Math.sin(time * 6) * 0.5 : 0), 0);
    m.scale.setScalar(size);
  }

  /** Bend the wings; only for a picture that is drawn. */
  draw(): void {
    const at = this.mesh.geometry.getAttribute('position') as BufferAttribute, a = at.array as Float32Array, up = Math.sin(this.flap) * 0.75 + 0.15, s = Math.sin(up), co = Math.cos(up);
    for (let k = 0; k < 2; k++) {
      const { start, count } = this.wings[k]!, side = k ? 1 : -1;
      for (let i = start * 3; i < (start + count) * 3; i += 3) {
        // Round the shoulder.
        const x = this.rest[i]! * side - 0.42, y = this.rest[i + 1]!;
        a[i] = (0.42 + x * co - y * s) * side;
        a[i + 1] = x * s + y * co;
      }
    }
    at.clearUpdateRanges();
    at.addUpdateRange(this.wings[0].start * 3, (this.wings[1].start + this.wings[1].count - this.wings[0].start) * 3);
    at.needsUpdate = true;
  }
}

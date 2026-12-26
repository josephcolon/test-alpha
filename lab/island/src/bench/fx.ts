/** Little soft pieces that fly about: two draw calls for all of them, nothing allocated while they fly. */
import {
  Color,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
  type Camera,
  type Scene,
} from 'three';
import type { Rng } from '../core/rng.ts';
import { shapeBadge } from './shapes.ts';

const MAX = 90;
const m4 = new Matrix4(),
  pos = new Vector3(),
  scl = new Vector3(),
  quat = new Quaternion(),
  roll = new Quaternion(),
  col = new Color(),
  zAxis = new Vector3(0, 0, 1);
export interface Puff {
  n?: number;
  color?: number | readonly number[];
  size?: number;
  /** Speed outwards and upwards. */ out?: number;
  up?: number;
  /** 1 falls like a pebble, 0 floats. */ fall?: number;
  life?: number;
  spread?: number;
  /** Lies on the floor at this height and bounces once. */ floor?: number;
}

class Pool {
  readonly mesh: InstancedMesh;
  private readonly d = new Float32Array(MAX * 11); // x y z vx vy vz age life size fall spin
  private readonly floors = new Float32Array(MAX).fill(-99);
  private at = 0;
  private readonly flat: boolean;
  constructor(scene: Scene, geometry: ConstructorParameters<typeof InstancedMesh>[0], flat: boolean) {
    this.flat = flat;
    this.mesh = new InstancedMesh(geometry, new MeshBasicMaterial(), MAX);
    this.mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(MAX * 3).fill(1), 3);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  add(rng: Rng, x: number, y: number, z: number, o: Puff): void {
    const n = o.n ?? 6;
    for (let i = 0; i < n; i++) {
      const k = this.at,
        j = k * 11,
        a = rng.next() * 6.2832,
        lift = rng.next(),
        out = (o.out ?? 1) * (0.5 + rng.next() * 0.6),
        sp = o.spread ?? 0.08,
        d = this.d;
      this.at = (this.at + 1) % MAX;
      d[j] = x + Math.cos(a) * sp;
      d[j + 1] = y + (lift - 0.5) * sp;
      d[j + 2] = z + Math.sin(a) * sp;
      d[j + 3] = Math.cos(a) * out;
      d[j + 4] = (o.up ?? 1) * (0.5 + lift * 0.7);
      d[j + 5] = Math.sin(a) * out;
      d[j + 6] = 0;
      d[j + 7] = (o.life ?? 0.7) * (0.75 + rng.next() * 0.5);
      d[j + 8] = (o.size ?? 0.06) * (0.7 + rng.next() * 0.6);
      d[j + 9] = o.fall ?? 0.5;
      d[j + 10] = (rng.next() - 0.5) * 7;
      this.floors[k] = o.floor ?? -99;
      const c = o.color ?? 0xffffff;
      col.set(typeof c === 'number' ? c : c[i % c.length]!);
      this.mesh.setColorAt(k, col);
    }
    this.mesh.instanceColor!.needsUpdate = true;
  }
  update(dt: number, cam: Camera): void {
    const d = this.d;
    let any = false;
    for (let k = 0; k < MAX; k++) {
      const j = k * 11;
      if (d[j + 7]! <= 0) {
        m4.makeScale(0, 0, 0);
        this.mesh.setMatrixAt(k, m4);
        continue;
      }
      any = true;
      d[j + 6]! += dt;
      const t = d[j + 6]! / d[j + 7]!;
      if (t >= 1) {
        d[j + 7] = 0;
        continue;
      }
      const drag = Math.exp(-1.6 * dt);
      d[j + 3]! *= drag;
      d[j + 5]! *= drag;
      d[j + 4] = d[j + 4]! * drag - 9 * d[j + 9]! * dt;
      d[j]! += d[j + 3]! * dt;
      d[j + 1]! += d[j + 4]! * dt;
      d[j + 2]! += d[j + 5]! * dt;
      if (d[j + 1]! < this.floors[k]!) {
        d[j + 1] = this.floors[k]!;
        d[j + 4] = Math.abs(d[j + 4]!) * 0.4;
      }
      const s = d[j + 8]! * Math.min(1, t * 9) * (1 - t * t);
      quat.copy(cam.quaternion);
      if (this.flat) quat.multiply(roll.setFromAxisAngle(zAxis, d[j + 10]! * d[j + 6]!));
      this.mesh.setMatrixAt(k, m4.compose(pos.set(d[j]!, d[j + 1]!, d[j + 2]!), quat, scl.setScalar(s)));
    }
    this.mesh.count = MAX;
    this.mesh.visible = any;
    if (any) this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as MeshBasicMaterial).dispose();
    this.mesh.dispose();
  }
}
export class BenchFx {
  private readonly dots: Pool;
  private readonly stars: Pool;
  private readonly rng: Rng;
  reduced = false;
  constructor(scene: Scene, rng: Rng) {
    this.rng = rng;
    this.dots = new Pool(scene, new SphereGeometry(1, 8, 6), false);
    this.stars = new Pool(scene, shapeBadge('star', 1, 0.2, 20), true);
  }
  private go(p: Pool, at: Vector3, o: Puff): void {
    p.add(this.rng, at.x, at.y, at.z, this.reduced ? { ...o, n: Math.ceil((o.n ?? 6) / 3) } : o);
  }
  dot(at: Vector3, o: Puff = {}): void {
    this.go(this.dots, at, o);
  }
  star(at: Vector3, o: Puff = {}): void {
    this.go(this.stars, at, { color: [0xffe28a, 0xffb9d6, 0xb9e4ff], size: 0.07, fall: 0.12, ...o });
  }
  update(dt: number, cam: Camera): void {
    this.dots.update(dt, cam);
    this.stars.update(dt, cam);
  }
  dispose(): void {
    this.dots.dispose();
    this.stars.dispose();
  }
}

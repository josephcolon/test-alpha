/**
 * The duck family: a mother and her ducklings, always in a line. They swim up and down the river,
 * and walk after whoever wades past or calls them near by. Chicks from the hay may join.
 */
import { Color, Object3D, type InstancedMesh } from 'three';
import { clamp, damp, turn } from '../../core/math.ts';
import type { Who } from '../../core/types.ts';
import type { InstallToy, Island } from '../../island.ts';
import { Builder, instances, toyMat } from '../../render/toy.ts';
import { inView } from '../../toys/build/shared.ts';
import { farmOf } from './hub.ts';
import { riverX } from './land.ts';

const MAX = 8, TRAIL = 220, STEP = 0.12, GAP = 7;
const o = new Object3D(), c = new Color();

function duck(): Builder {
  const b = new Builder();
  b.ball(0.42, 0xffffff, { at: [0, 0.36, -0.04], scale: [0.86, 0.76, 1.2], seg: 8 }).cone(0.18, 0.34, 0xffffff, { at: [0, 0.5, -0.52], rot: [-0.9, 0, 0], scale: [1.2, 1, 0.6], seg: 6 });
  b.ball(0.27, 0xffffff, { at: [0, 0.82, 0.28], seg: 8 }).ball(0.13, 0xff9d57, { at: [0, 0.77, 0.56], scale: [1.15, 0.5, 1.2], seg: 7, pat: 'fixed' });
  for (const s of [-1, 1]) b.ball(0.24, 0xf4ece2, { at: [s * 0.32, 0.4, -0.06], scale: [0.4, 0.7, 1.15], seg: 7 }).ball(0.05, 0x4a4060, { at: [s * 0.13, 0.89, 0.49], seg: 6, pat: 'fixed' }).ball(0.08, 0xff9d57, { at: [s * 0.15, 0.03, 0.06], scale: [1, 0.4, 1.5], seg: 5, pat: 'fixed' });
  return b;
}

export class Ducks {
  readonly tx = new Float32Array(TRAIL); readonly tz = new Float32Array(TRAIL);
  private head = 0; count = 5; x = riverX(4); z = 4; private heading = 0; private dir = 1; private gone = 0; follow: Who | null = null; private left = 0; private said = 0; private speed = 0;
  private readonly mesh: InstancedMesh; private readonly is: Island;
  /** Chicks on their way from the hay to the others: 1 far .. 0 there. */
  private late = 0; private lx = 0; private lz = 0; followed = 0;

  constructor(is: Island) {
    this.is = is;
    this.mesh = instances(duck().build(), MAX, toyMat, false);
    this.mesh.name = 'ducks';
    is.scene.add(this.mesh);
    for (let i = 0; i < TRAIL; i++) { this.tz[i] = this.z - (TRAIL - i) * STEP * 0.4; this.tx[i] = riverX(this.tz[i]!); }
    this.head = TRAIL - 1;
    is.sound.define('quack', (k, t, g) => { k.tone(t, 620 * g.pitch, 0.08, 0.06 * g.gain, 'triangle', 480 * g.pitch); k.tone(t + 0.11, 600 * g.pitch, 0.1, 0.05 * g.gain, 'triangle', 440 * g.pitch); });
    is.events.on('hello', (e) => { if (Math.hypot(e.x - this.x, e.z - this.z) < 13) this.come(e.who); });
  }

  come(w: Who): void {
    if (this.follow !== w) { this.followed++; for (let i = 0; i < Math.min(4, this.count); i++) this.is.tasks.after(i * 0.16, () => this.is.sound.play('quack', { x: this.x, z: this.z, pitch: i ? 1.5 + i * 0.1 : 1 })); }
    this.follow = w;
    this.left = 20;
  }
  /** One more in the family, from the hay. False when the family is complete. */
  hatch(x: number, z: number): boolean {
    if (this.count >= MAX || this.late > 0) return false;
    this.count++;
    this.late = 1;
    this.lx = x;
    this.lz = z;
    this.is.save.set('ducks', this.count);
    this.is.sound.play('quack', { x, z, pitch: 1.9 });
    this.is.fx.burst('heart', x, 2, z, { n: 7, color: 0xffd95e, size: 0.2, up: 2, out: 1.2, fall: 0.1, life: 1.2 });
    return true;
  }

  update(dt: number): void {
    const { is } = this;
    this.said -= dt;
    let gx: number, gz: number, want = 1.15;
    if (!this.follow) for (const w of ['truck', 'unicorn'] as const) { const h = is.heroes[w]; if (h.wading && is.party.steered(w) && Math.hypot(h.pos.x - this.x, h.pos.z - this.z) < 3.4) this.come(w); }
    if (this.follow) {
      const h = is.heroes[this.follow], back = 2.4;
      this.left -= dt;
      gx = h.pos.x - h.fx * back;
      gz = h.pos.z - h.fz * back;
      want = clamp((Math.hypot(gx - this.x, gz - this.z) - 0.6) * 1.8, 0, 5.4);
      if (this.left <= 0 || h.carried || Math.hypot(h.pos.x - this.x, h.pos.z - this.z) > 20) this.follow = null;
    } else {
      // Up and down the river, and back to it from wherever they are.
      const off = Math.abs(this.x - riverX(this.z));
      if (this.z > 9.5) this.dir = -1;
      if (this.z < -12.5) this.dir = 1;
      gz = clamp(this.z + this.dir * (off > 1.5 ? 0.3 : 2), -13, 10);
      gx = riverX(gz) + Math.sin(is.time * 0.3) * 0.5;
      want = off > 1.5 ? 2.2 : 1.15;
    }
    this.speed = damp(this.speed, want, 4, dt);
    if (this.speed > 0.05) {
      this.heading += turn(this.heading, Math.atan2(gx - this.x, gz - this.z)) * Math.min(1, dt * 4);
      const nx = this.x + Math.sin(this.heading) * this.speed * dt, nz = this.z + Math.cos(this.heading) * this.speed * dt;
      this.x = nx;
      this.z = nz;
      this.gone += this.speed * dt;
      if (this.gone > STEP) { this.gone = 0; this.head = (this.head + 1) % TRAIL; this.tx[this.head] = this.x; this.tz[this.head] = this.z; }
    }
    if (this.said <= 0 && inView(is, this.x, this.z)) { this.said = is.rng.range(5, 11); is.sound.play('quack', { x: this.x, z: this.z, gain: 0.5 }); }
    if (this.late > 0) this.late = Math.max(0, this.late - dt / 7);
  }

  draw(): void {
    const { is } = this;
    this.mesh.visible = inView(is, this.x, this.z, 8);
    if (!this.mesh.visible) return;
    for (let i = 0; i < this.count; i++) {
      const k = i ? 4 + i * GAP : 0, a = (this.head - k + TRAIL * 2) % TRAIL, b = (a - 2 + TRAIL) % TRAIL;
      let x = i ? this.tx[a]! : this.x, z = i ? this.tz[a]! : this.z, yaw = i ? Math.atan2(x - this.tx[b]!, z - this.tz[b]!) : this.heading, up = 0;
      if (i === this.count - 1 && this.late > 0) { const t = this.late; x += (this.lx - x) * t; z += (this.lz - z) * t; yaw = Math.atan2(this.x - this.lx, this.z - this.lz); up = Math.abs(Math.sin(is.time * 9)) * 0.3; }
      const deep = is.ground.depth(x, z), y = deep > 0.15 ? is.physics.water(x, z) - 0.14 : is.ground.height(x, z), run = this.speed * 5;
      o.position.set(x, y + up + (deep > 0.15 ? Math.sin(is.time * 2 + i) * 0.03 : Math.abs(Math.sin(is.time * run + i)) * 0.07), z);
      o.rotation.set(0, yaw, deep > 0.15 ? Math.sin(is.time * 1.7 + i) * 0.05 : Math.sin(is.time * run + i) * 0.13);
      o.scale.setScalar(i ? 0.58 : 1.15);
      o.updateMatrix();
      this.mesh.setMatrixAt(i, o.matrix);
      this.mesh.setColorAt(i, c.setHex(i ? 0xffe07a : 0xfffaf0));
    }
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
}

export const installDucks: InstallToy = (is) => {
  const d = (farmOf(is).ducks = new Ducks(is)), n = Number(is.save.get<unknown>('ducks', 5));
  d.count = Number.isInteger(n) ? clamp(n, 5, MAX) : 5;
  return { id: 'ducks', update: (dt) => d.update(dt), draw: () => d.draw(), state: () => ({ x: +d.x.toFixed(1), z: +d.z.toFixed(1), count: d.count, follow: d.follow, followed: d.followed }) };
};

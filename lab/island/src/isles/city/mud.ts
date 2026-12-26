/**
 * Mud, and what takes it off. Water on the building ground makes a puddle of mud; whoever drives
 * through one wears it, and houses can have some on their fronts. Water washes all of it away, the
 * car wash too, and there it leaves a coat of foam that pops when the hero hops.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { clamp, damp } from '../../core/math.ts';
import { WHO, type Who } from '../../core/types.ts';
import { ink } from '../../toys/build/shared.ts';
import { num, type City, type Part } from './city.ts';

/** Where blobs sit on each hero: x, y, z in its own space, and their size. */
const SPOTS: Record<Who, readonly (readonly [number, number, number, number])[]> = {
  truck: [[0.95, 0.72, 0.5, 0.3], [-0.95, 0.72, 0.4, 0.32], [0.95, 0.8, -0.7, 0.34], [-0.95, 0.84, -0.8, 0.3], [0.5, 0.75, 1.35, 0.26], [-0.45, 0.62, 1.38, 0.3], [0.9, 1.15, -0.2, 0.22], [-0.92, 1.2, -0.3, 0.24], [0.3, 0.8, -1.5, 0.3], [0.35, 1.95, 0.6, 0.24]],
  unicorn: [[0.42, 0.95, 0.4, 0.24], [-0.42, 0.9, 0.3, 0.26], [0.42, 1.0, -0.4, 0.26], [-0.42, 1.05, -0.45, 0.24], [0.3, 0.45, 0.45, 0.17], [-0.3, 0.4, 0.45, 0.17], [0.3, 0.42, -0.5, 0.17], [-0.3, 0.45, -0.5, 0.17], [0.05, 1.05, 0.75, 0.22], [0.1, 1.5, -0.1, 0.24]],
};
const EACH = 10, POOLS = 9, STAINS = 6, HOUSES = 3;
const BROWN = 0xa87b58;
/** Seconds foam stays on. */
const FOAM = 14;

export interface Pool { x: number; z: number; wet: number }
interface Dirty { id: string; x: number; y: number; z: number; w: number; h: number; left: number }

const m = new Matrix4(), l = new Matrix4(), p = new Vector3(), s = new Vector3();
const NONE = new Quaternion();

export class Mud implements Part {
  /** 0 clean .. 1 covered. */
  readonly on: Record<Who, number> = { truck: 0, unicorn: 0 };
  readonly foam: Record<Who, number> = { truck: 0, unicorn: 0 };
  readonly pools: Pool[] = [];
  readonly dirty: Dirty[] = [];
  foamHue = 0xffffff;
  private readonly city: City;
  private readonly shown: Record<Who, number> = { truck: 0, unicorn: 0 };
  private readonly was: Record<Who, number> = { truck: 0, unicorn: 0 };
  private slosh = 0;
  private kept = 0;

  constructor(city: City) {
    this.city = city;
    const { is } = city;
    is.sound.define('blob', (k, t, o) => { k.tone(t, 210 * o.pitch, 0.12, 0.1 * o.gain, 'sine', 330 * o.pitch); k.tone(t + 0.07, 300 * o.pitch, 0.1, 0.06 * o.gain, 'sine', 420 * o.pitch); });
    const old = is.save.record<unknown>('mud'), list = Array.isArray(old.pools) ? old.pools as unknown[] : [];
    for (const o of list.slice(0, POOLS)) if (Array.isArray(o) && is.sand.diggable(num(o[0], 999), num(o[1], 999))) this.pools.push({ x: num(o[0], 0), z: num(o[1], 0), wet: clamp(num(o[2], 0), 0, 1) });
    if (Array.isArray(old.dirty)) for (const d of old.dirty as unknown[]) if (Array.isArray(d) && typeof d[0] === 'string') this.soil(d[0], num(d[1], 0));
    is.save.onWrite(() => {
      if (this.kept || this.pools.length || this.dirty.length) is.save.set('mud', { pools: this.pools.map((o) => [+o.x.toFixed(1), +o.z.toFixed(1), +o.wet.toFixed(2)]), dirty: this.dirty.filter((d) => d.left > 0).map((d) => [d.id, +d.left.toFixed(2)]) });
    });
    city.onWet.push((x, z, r, who) => this.wet(x, z, r, who));
    // A hop shakes the foam off, in bubbles.
    is.events.on('hello', (ev) => this.pop(ev.who));
  }

  /** Mud on the front of a building; `left` 1 is a lot. */
  soil(id: string, left = 1): boolean {
    const { is } = this.city, h = is.paint.get(id);
    if (!h || left <= 0) return false;
    const had = this.dirty.find((d) => d.id === id);
    if (had) { had.left = left; return true; }
    if (this.dirty.length >= HOUSES) {
      const clean = this.dirty.findIndex((d) => d.left <= 0);
      if (clean < 0) return false;
      this.dirty.splice(clean, 1);
    }
    h.model.geometry.computeBoundingBox();
    const b = h.model.geometry.boundingBox!, y = h.mesh.position.y;
    this.dirty.push({ id, x: h.mesh.position.x, y, z: h.mesh.position.z + b.max.z - 0.28, w: Math.min(3.4, b.max.x * 1.5), h: Math.min(4.2, b.max.y * 0.62), left });
    is.save.touch();
    return true;
  }

  stained(id: string): number {
    for (const d of this.dirty) if (d.id === id) return Math.max(0, d.left);
    return 0;
  }

  /** The nearest puddle of mud that is wet enough to play in, or null. */
  pool(x: number, z: number): Pool | null {
    let best: Pool | null = null, bd = 1e9;
    for (const o of this.pools) { const d = Math.hypot(o.x - x, o.z - z); if (o.wet > 0.4 && d < bd) { bd = d; best = o; } }
    return best;
  }

  private wet(x: number, z: number, r: number, who: Who | null): void {
    const { is } = this.city;
    if (is.sand.diggable(x, z)) {
      let o: Pool | null = null;
      for (const k of this.pools) if (Math.hypot(k.x - x, k.z - z) < 1.3) o = k;
      if (!o) {
        // No room for one more: the driest one dries up.
        if (this.pools.length >= POOLS) this.pools.sort((a, b) => b.wet - a.wet).pop();
        this.pools.push(o = { x, z, wet: 0.12 });
      }
      if (o.wet < 1 && (o.wet += 0.14) >= 1) is.sound.play('blob', { x, z, pitch: 0.8 });
      this.kept++;
    }
    for (let i = 0; i < 2; i++) {
      const w = WHO[i]!, h = is.heroes[w];
      if (w === who || h.carried || Math.hypot(h.pos.x - x, h.pos.z - z) > r + 0.9) continue;
      this.rinse(w, 0.28, false);
      if (h.speed < 1 && !h.air && !h.busy) h.hop(2.2);
    }
    for (const d of this.dirty) {
      if (d.left <= 0 || Math.abs(d.x - x) > r + d.w * 0.5 || Math.abs(d.z - z) > 2.6) continue;
      d.left -= 0.17;
      is.fx.burst('dot', x, d.y + 1.6, d.z + 0.3, { n: 4, color: [0xffffff, 0xd9f2fb], size: 0.24, out: 1.4, up: 0.8, fall: 0.4, life: 0.7, spread: 1 });
      if (d.left > 0) continue;
      is.fx.burst('star', d.x, d.y + 2.4, d.z + 0.5, { n: 14, color: [0xffffff, 0xffe28a, 0xb9e4ff], size: 0.22, out: 2.4, up: 2.4, fall: 0.25, life: 1.2, spread: 1.4 });
      is.sound.play('sparkle', { x: d.x, z: d.z });
      is.save.touch();
    }
  }

  /** Take so much off a hero. */
  rinse(w: Who, much: number, wash: boolean): void {
    const { is } = this.city, h = is.heroes[w];
    if (ink[w].left > 0) { ink[w].left = 0; is.events.emit('ink', { who: w, hex: 0, mixed: false }); }
    if (this.on[w] <= 0.05) return;
    this.was[w] = Math.max(this.was[w], this.on[w]);
    this.on[w] = Math.max(0, this.on[w] - much);
    is.fx.burst('drop', h.pos.x, h.pos.y + 1, h.pos.z, { n: 3, color: [BROWN, 0xb8f0f6], size: 0.15, out: 1.8, up: 1.4, fall: 0.9, life: 0.6, spread: 0.8 });
    if (this.on[w] > 0.05) return;
    this.on[w] = 0;
    is.fx.burst('star', h.pos.x, h.pos.y + 1.8, h.pos.z, { n: 12, color: [0xffffff, 0xffe28a, 0xb9e4ff], size: 0.2, out: 2, up: 2.4, fall: 0.3, life: 1 });
    is.sound.play('sparkle', { x: h.pos.x, z: h.pos.z });
    is.events.emit('city:clean', { who: w, mud: this.was[w], wash });
    this.was[w] = 0;
  }

  /** Let the foam fly off. */
  pop(w: Who): void {
    const { is } = this.city, h = is.heroes[w];
    if (this.foam[w] <= 0) return;
    this.foam[w] = 0;
    for (let i = 0; i < 3; i++) is.fx.burst('dot', h.pos.x, h.pos.y + 1 + i * 0.6, h.pos.z, { n: 7, color: [0xffffff, this.foamHue, 0xd9f2fb], size: 0.34, out: 2.6, up: 1.8, fall: 0.06, life: 1.6, spread: 0.6 });
    is.sound.play('plip', { x: h.pos.x, z: h.pos.z, pitch: 1.4 });
    is.sound.play('pop', { x: h.pos.x, z: h.pos.z, pitch: 1.5 });
  }

  update(dt: number): void {
    const { is } = this.city;
    this.slosh -= dt;
    for (let i = this.pools.length - 1; i >= 0; i--) if ((this.pools[i]!.wet -= dt * 0.003) <= 0.05) this.pools.splice(i, 1);
    for (let i = 0; i < 2; i++) {
      const w = WHO[i]!, h = is.heroes[w];
      this.shown[w] = damp(this.shown[w], this.on[w], 4, dt);
      if (this.foam[w] > 0) { this.foam[w] -= dt; if (h.air && h.who === 'unicorn' && h.vy > 3) this.pop(w); }
      if (h.carried || h.air) continue;
      const v = Math.abs(h.speed);
      if (h.wading && v > 0.4) { if (this.on[w] > 0) this.rinse(w, dt * 0.5, false); continue; }
      if (v < 0.5) continue;
      if (is.sand.diggable(h.pos.x, h.pos.z)) this.on[w] = Math.min(1, Math.max(this.on[w], Math.min(0.42, this.on[w] + v * dt * 0.008)));
      for (const o of this.pools) {
        if (o.wet < 0.25 || Math.hypot(h.pos.x - o.x, h.pos.z - o.z) > 0.7 + o.wet * 1.3) continue;
        this.on[w] = Math.min(1, this.on[w] + dt * 0.55);
        if (this.slosh > 0) continue;
        this.slosh = 0.2;
        is.sound.play('blob', { x: o.x, z: o.z, pitch: 0.8 + is.rng.next() * 0.5 });
        is.fx.burst('dot', h.pos.x, h.pos.y + 0.2, h.pos.z, { n: 6, color: [BROWN, 0xc49a76], size: 0.24, out: 2.4, up: 2.8, fall: 0.8, life: 0.7 });
      }
    }
  }

  draw(): void {
    const { is, balls } = this.city, f = is.camera.focus;
    for (let i = 0; i < this.pools.length; i++) {
      const o = this.pools[i]!, r = 0.5 + o.wet * 1.35;
      balls.put(0x9c7150, o.x, is.ground.land(o.x, o.z) + 0.02, o.z, r * 1.12, 0.1, r * 0.92);
    }
    for (let i = 0; i < 2; i++) {
      const w = WHO[i]!, mud = this.shown[w], foam = clamp(this.foam[w] * 0.8, 0, 1), list = SPOTS[w];
      if (mud < 0.06 && foam <= 0) continue;
      const { root } = is.heroes[w].rig;
      root.updateWorldMatrix(true, false);
      for (let k = 0; k < EACH; k++) {
        const o = list[k]!, a = clamp(mud * EACH * 0.9 - k * 0.8, 0, 1) * o[3];
        if (a > 0.02) balls.add(k % 3 ? BROWN : 0xbd926f, m.multiplyMatrices(root.matrixWorld, l.compose(p.set(o[0], o[1], o[2]), NONE, s.set(a * 0.8, a, a * 0.95))));
        if (foam <= 0) continue;
        const b = foam * (o[3] * 1.35 + Math.sin(is.time * 3 + k) * 0.03);
        balls.add(k % 3 === 0 ? this.foamHue : 0xffffff, m.multiplyMatrices(root.matrixWorld, l.compose(p.set(o[0] * 0.92, o[1] + 0.55, o[2] * 0.9), NONE, s.setScalar(b))));
      }
    }
    for (let i = 0; i < this.dirty.length; i++) {
      const d = this.dirty[i]!;
      if (d.left <= 0 || Math.abs(d.x - f.x) > 26) continue;
      for (let k = 0; k < STAINS; k++) {
        const a = clamp(d.left * STAINS - k, 0, 1), r = (0.34 + (k % 3) * 0.14) * a;
        if (a > 0) balls.put(k % 2 ? BROWN : 0xb98a66, d.x + Math.sin(k * 2.4) * d.w * 0.42, d.y + 0.5 + ((k * 0.37) % 1) * d.h, d.z + 0.3, r * 1.3, r, 0.1, 0, k);
      }
    }
  }

  /** Straight out of the wash: clean, and white with foam. */
  lather(w: Who, hue: number): void {
    this.foamHue = hue;
    this.foam[w] = FOAM;
  }

  state(): unknown {
    return { on: { ...this.on }, foam: { ...this.foam }, pools: this.pools.length, dirty: this.dirty.map((d) => [d.id, +d.left.toFixed(2)]) };
  }
}

/**
 * The big wheel by the sea. Two can sit in it. The finger turns it, to either side, as fast as one
 * likes; the button lets petals fall from up there. Nobody aboard: it turns by itself, and neighbours ride.
 */
import { Mesh, Vector3 } from 'three';
import { clamp, damp } from '../../core/math.ts';
import { WHO, other, type Who } from '../../core/types.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, bigMat } from '../../render/toy.ts';
import { note } from '../../sound/sound.ts';
import type { City, Part } from './city.ts';
import { slab } from './models.ts';
import type { Post } from './posts.ts';

export const WHEEL = { x: 2.2, z: 13.4 } as const;
const GUESTS = [0xffe0c2, 0xd9cdf6, 0xcfe6fb, 0xffd3dc] as const;
export const R = 4.1, HIGH = 5.9;
const CABINS = 8;
const HUES = [PAL.coral, PAL.sun, PAL.mint, PAL.sky, PAL.lilac, PAL.pink, PAL.orange, PAL.leaf] as const;
const p = new Vector3();

export class Wheel implements Part, Post {
  readonly id = 'wheel';
  readonly root: Mesh;
  private readonly city: City;
  private readonly y: number;
  private a = 0;
  private v = 0.16;
  private push = 0;
  private tick = 0;
  private turns = 0;
  private readonly seat: Record<Who, number> = { truck: -1, unicorn: -1 };
  /** Lanterns hang from its rim since somebody has brought the first one. */
  lit = false;
  private glow = 0;
  /** Handfuls of petals so far. */
  thrown = 0;
  private framed = false;
  private readonly shot = { x: WHEEL.x, y: 5, z: WHEEL.z, dist: 27, pitch: 0.3, yaw: 0 };

  constructor(city: City) {
    this.city = city;
    const { is } = city, y = (this.y = is.ground.height(WHEEL.x, WHEEL.z));
    const w = new Builder();
    for (const d of [-0.62, 0.62]) {
      w.ring(R, 0.12, PAL.cream, { at: [0, 0, d], seg: 32 }).ring(R * 0.45, 0.07, PAL.pink, { at: [0, 0, d], seg: 16 });
      for (let i = 0; i < CABINS; i++) { const a = (i / CABINS) * Math.PI * 2; slab(w, 0.12, R, 0.1, PAL.cream, { at: [Math.sin(a) * R * 0.5, Math.cos(a) * R * 0.5, d], rot: [0, 0, -a] }); w.ball(0.15, PAL.glow, { at: [Math.sin(a + 0.39) * R, Math.cos(a + 0.39) * R, d], seg: 5, pat: 'paper' }); }
    }
    w.ball(0.55, PAL.coral, { at: [0, 0, 0.72], scale: [1, 1, 0.5], seg: 14 }).eye(0.12, [-0.17, 0.08, 1]).eye(0.12, [0.17, 0.08, 1]);
    w.tube(0.3, 0.3, 2.3, PAL.sun, { rot: [Math.PI / 2, 0, 0], seg: 12 });
    // Whoever passes behind it stays in sight. Riders sit so close to the rim that nothing opens for them.
    this.root = w.mesh(bigMat, false);
    this.root.position.set(WHEEL.x, y + HIGH, WHEEL.z);
    is.scene.add(this.root);
    for (const x of [-1.7, 0, 1.7]) is.ground.addCollider({ id: 'wheel', x: WHEEL.x + x, z: WHEEL.z, r: 1.1, top: 4 });
    is.ground.collidersChanged();
    this.lit = is.save.get<unknown>('wheellit', 0) === 1;
    is.save.onWrite(() => { if (this.lit) is.save.set('wheellit', 1); });
    const act = { icon: 'wheel', can: (v: Who) => city.posts.free(v), run: (v: Who) => { this.enter(v); } };
    is.interact.add({ id: 'wheel', x: WHEEL.x, y: y + 2.4, z: WHEEL.z, size: 2.6, reach: 5.2, rank: 1.7, acts: { truck: act, unicorn: act } });
  }

  private cabin(i: number, out: Vector3): Vector3 {
    const a = this.a + (i / CABINS) * Math.PI * 2;
    return out.set(WHEEL.x + Math.sin(a) * R, this.y + HIGH + Math.cos(a) * R, WHEEL.z);
  }

  enter(w: Who): void {
    const { is, posts } = this.city;
    if (!posts.take(w, this)) return;
    // The cabin that is lowest and free.
    let best = -1, by = 1e9;
    for (let i = 0; i < CABINS; i++) { this.cabin(i, p); if (this.seat[other(w)] !== i && p.y < by) { by = p.y; best = i; } }
    this.seat[w] = best;
    const o = other(w), h = is.heroes[o];
    if (is.party.count === 1 && w === is.party.lead && Math.hypot(h.pos.x - WHEEL.x, h.pos.z - WHEEL.z) < 18) is.tasks.after(0.8, () => { if (posts.at[w] === this) this.enter(o); });
  }

  lead(w: Who, dx: number, dz: number, stick: boolean): void {
    if (stick) { this.push = clamp(Math.abs(dx) > Math.abs(dz) ? Math.sign(dx) : -Math.sign(dz) * 0.7, -1, 1); return; }
    // The finger pulls the wheel round: which way it would turn, seen from the middle.
    const h = this.city.is.heroes[w].pos, side = h.x + dx - WHEEL.x;
    this.push = clamp(side / 2.4, -1, 1);
  }

  tap(_w: Who, x: number, at: number): boolean {
    if (Math.abs(x - WHEEL.x) > 6 || at > WHEEL.z + 4) return false;
    this.v += x > WHEEL.x ? 0.7 : -0.7;
    return true;
  }

  icon(): string {
    return 'flower';
  }

  press(w: Who): void {
    const { is } = this.city, h = is.heroes[w].pos;
    this.thrown++;
    is.sound.play('chime', { x: WHEEL.x, z: WHEEL.z, gain: 0.5, pitch: 1 + (h.y - this.y) * 0.05 });
    is.fx.burst('petal', h.x, h.y + 1.5, h.z + 0.6, { n: 16, color: HUES, size: 0.24, out: 2.8, up: 2.6, fall: 0.14, life: 2.6, spread: 0.6 });
  }

  hold(w: Who, dt: number): void {
    const h = this.city.is.heroes[w];
    this.cabin(this.seat[w], p);
    const k = Math.min(1, dt * 12), far = Math.hypot(p.x - h.pos.x, p.z - h.pos.z) > 1.4 ? 0.12 : 1;
    h.pos.x += (p.x - h.pos.x) * Math.max(k, far);
    h.pos.y += (p.y - 1.25 - h.pos.y) * Math.max(k, far);
    h.pos.z += (p.z - h.pos.z) * Math.max(k, far);
    h.rig.root.scale.setScalar(damp(h.rig.root.scale.x, 0.5, 5, dt));
    h.face(WHEEL.x + (this.push || 0.4) * 9, WHEEL.z + 9, dt, 3);
  }

  left(w: Who, spot: { x: number; z: number }): void {
    this.seat[w] = -1;
    spot.x = WHEEL.x + (w === 'truck' ? -4.6 : 4.6);
    spot.z = WHEEL.z - 0.6;
    const o = other(w);
    if (this.city.is.party.count === 1 && w === this.city.is.party.lead && this.city.posts.at[o] === this) this.city.posts.leave(o);
  }

  update(dt: number): void {
    const { is, posts } = this.city, used = posts.at.truck === this || posts.at.unicorn === this;
    this.v = damp(this.v, used ? this.push * 1.15 + 0.12 : 0.16, 1.1, dt);
    this.push = damp(this.push, 0, 4, dt);
    this.glow = damp(this.glow, this.lit ? 1 : 0, 2, dt);
    const was = Math.floor((this.a / (Math.PI * 2)) * CABINS);
    this.a += this.v * dt * (is.reduced ? 0.6 : 1);
    if (Math.floor((this.a / (Math.PI * 2)) * CABINS) !== was && (used || (this.tick -= 1) < 0)) {
      this.tick = 3;
      this.turns++;
      is.sound.play('stripe', { x: WHEEL.x, z: WHEEL.z, pitch: note(3 + (((was % 5) + 5) % 5)) / note(0), gain: used ? 0.5 : 0.25 });
    }
    const { camera, party } = is, want = party.count === 1 ? posts.at[party.lead] === this : posts.at.truck === this && posts.at.unicorn === this;
    if (want && !this.framed && !camera.shot) { camera.shot = this.shot; this.framed = true; }
    if (!want && this.framed) { if (camera.shot === this.shot) camera.shot = null; this.framed = false; }
  }

  draw(): void {
    const t = this.city.is.time;
    const { casters, boxes, balls, site } = this.city, up = this.root.scale.y;
    boxes.put(PAL.cream, WHEEL.x, this.y + 0.14, WHEEL.z, 5.4 * up, 0.3, 2.4 * up);
    for (const k of [-1, 1]) for (const d of [-0.95, 0.95]) boxes.put(PAL.lilac, WHEEL.x + k * 1.15 * up, this.y + (HIGH / 2) * up, WHEEL.z + d, 0.3, (HIGH + 0.2) * up, 0.3, 0, k * 0.38);
    this.root.rotation.z = -this.a;
    for (const k of [-1, 1]) casters.put(0, WHEEL.x + k * 1.15, this.y + HIGH / 2, WHEEL.z, 0.3, HIGH, 2, 0, k * 0.38);
    for (let i = 0; i < CABINS; i++) { const a = this.a + (i / CABINS) * Math.PI * 2; casters.put(0, WHEEL.x + Math.sin(a) * R * 0.95, this.y + HIGH + Math.cos(a) * R * 0.95, WHEEL.z, 0.3, R * 0.76, 1.2, 0, Math.PI / 2 - a); }
    for (let i = 0; this.glow > 0.02 && i < CABINS * 2; i++) {
      const a = this.a + ((i + 0.5) / CABINS) * Math.PI, r = (0.2 + Math.sin(t * 2 + i) * 0.02) * this.glow;
      balls.put(i % 2 ? 0xffd267 : 0xffa15c, WHEEL.x + Math.sin(a) * (R + 0.3), this.y + HIGH + Math.cos(a) * (R + 0.3), WHEEL.z + 0.8, r, r * 1.25, r);
    }
    let n = 0;
    for (let i = 0; i < CABINS; i++) {
      this.cabin(i, p);
      const w = Math.sin(t * 1.7 + i) * 0.05 + this.v * 0.12, hue = HUES[i]!;
      // A box to sit in: floor, two sides, a low front, a higher back, and a bar to hang from.
      boxes.put(PAL.cream, p.x, p.y - 1.26, p.z, 1.5 * up, 0.12, 1.3 * up, 0, w);
      for (const d of [-0.72, 0.72]) boxes.put(hue, p.x + d, p.y - 0.95 + d * w, p.z, 0.12, 0.62 * up, 1.3, 0, w);
      boxes.put(hue, p.x, p.y - 1.02, p.z + 0.62, 1.5, 0.5 * up, 0.12, 0, w);
      boxes.put(hue, p.x, p.y - 0.85, p.z - 0.62, 1.5, 0.84 * up, 0.12, 0, w);
      for (const d of [-0.72, 0.72]) boxes.put(PAL.cream, p.x + d * 0.5, p.y - 0.36, p.z - 0.62, 0.07, 0.96 * up, 0.07, 0, w + d * 0.9);
      if (i % 2 === 0 && this.seat.truck !== i && this.seat.unicorn !== i) {
        p.y -= 0.72;
        site.face(GUESTS[n++]!, p.x, p.y, p.z, 1.7 * up);
      }
    }
  }

  state(): unknown {
    return { a: +this.a.toFixed(2), v: +this.v.toFixed(2), turns: this.turns, seat: { ...this.seat }, by: WHO.filter((w) => this.city.posts.at[w] === this) };
  }
}

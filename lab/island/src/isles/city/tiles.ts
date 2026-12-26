/** Zebra crossings that sound: every stripe is a note, for hooves, wheels, balls, water and the tram. */
import { Color } from 'three';
import { damp } from '../../core/math.ts';
import { WHO } from '../../core/types.ts';
import { note } from '../../sound/sound.ts';
import type { City, Part } from './city.ts';

/** From, to: a stripe every 0.85 units. */
const WAYS = [
  { x0: -2.6, z0: -0.9, x1: -3, z1: 5 },
  { x0: 32.1, z0: 4.3, x1: 26.6, z1: 2.3 },
  { x0: -15.6, z0: 0.2, x1: -17.4, z1: 5.9 },
] as const;
const EACH = 8, N = WAYS.length * EACH;
const HUES = [0xff9a8c, 0xffc06a, 0xffe37a, 0xa8e39a, 0x8fdcc8, 0x8fcdf5, 0xb9a8f5, 0xff9fc9] as const;
const c = new Color(), hue = new Color();
const WHITE = new Color(0xfffaf0);

export class Tiles implements Part {
  private readonly city: City;
  private readonly at: { x: number; z: number; y: number; yaw: number; lit: number; on: boolean }[] = [];
  /** How many stripes of a way were played in a row, one after the other. */
  private readonly run = WAYS.map(() => ({ last: -1, dir: 0, n: 0 }));
  private drip = 0;
  private played = 0;
  private tunes = 0;

  constructor(city: City) {
    this.city = city;
    const { is } = city;
    for (const w of WAYS) for (let i = 0; i < EACH; i++) {
      const k = i / (EACH - 1), x = w.x0 + (w.x1 - w.x0) * k, z = w.z0 + (w.z1 - w.z0) * k;
      this.at.push({ x, z, y: is.ground.height(x, z), yaw: Math.atan2(w.x1 - w.x0, w.z1 - w.z0), lit: 0, on: false });
    }
    is.sound.define('stripe', (k, t, o) => { k.tone(t, 523 * o.pitch, 0.5, 0.12 * o.gain, 'sine'); k.tone(t, 1046 * o.pitch, 0.22, 0.035 * o.gain, 'triangle'); });
    city.onWet.push((x, z, r, who) => {
      // The fountain drips on them for ever: only now and then does it sound.
      if (!who && is.time < this.drip) return;
      for (let i = 0; i < N; i++) if (Math.hypot(this.at[i]!.x - x, this.at[i]!.z - z) < r * 0.5) { this.ring(i); if (!who) { this.drip = is.time + 2.6; return; } }
    });
  }

  ring(i: number): void {
    const o = this.at[i]!, { is } = this.city, way = Math.floor(i / EACH), k = i % EACH, r = this.run[way]!;
    if (o.lit > 0.8) return;
    o.lit = 1;
    this.played++;
    is.sound.play('stripe', { x: o.x, z: o.z, pitch: note(k) / note(0) });
    is.fx.burst('ring', o.x, o.y + 0.16, o.z, { n: 1, size: 0.8, life: 0.6, color: HUES[k]! });
    is.fx.burst('star', o.x, o.y + 0.4, o.z, { n: 3, color: [HUES[k]!, 0xffffff], size: 0.18, out: 0.9, up: 2, fall: 0.3, life: 0.8 });
    // All eight, one after the other: the crossing plays them back by itself, twice as merry.
    const dir = k - r.last;
    if (Math.abs(dir) === 1 && (r.n < 2 || dir === r.dir)) { r.n++; r.dir = dir; } else r.n = 1;
    r.last = k;
    if (r.n < EACH) return;
    r.n = 0;
    r.last = -1;
    this.tunes++;
    for (let j = 0; j < EACH; j++) is.tasks.after(0.7 + j * 0.13, () => {
      const t = this.at[way * EACH + (dir > 0 ? j : EACH - 1 - j)]!;
      t.lit = 0.8;
      is.sound.play('stripe', { x: t.x, z: t.z, pitch: (note(j) / note(0)) * 2, gain: 0.7 });
      is.fx.burst('petal', t.x, t.y + 0.4, t.z, { n: 5, color: HUES[j]!, size: 0.2, out: 1.2, up: 3, fall: 0.2, life: 1.3 });
    });
  }

  update(dt: number): void {
    const { is, traffic } = this.city, bodies = is.physics.bodies;
    for (let i = 0; i < N; i++) {
      const o = this.at[i]!;
      let on = false;
      for (let k = 0; k < 2 && !on; k++) { const h = is.heroes[WHO[k]!]; on = !h.air && !h.carried && Math.hypot(h.pos.x - o.x, h.pos.z - o.z) < (k ? 0.75 : 0.95); }
      for (let k = 0; k < bodies.length && !on; k++) { const b = bodies[k]!; on = b.on && !b.held && Math.hypot(b.x - o.x, b.z - o.z) < 0.6 && b.y < o.y + 1; }
      if (!on) on = traffic.over(o.x, o.z);
      if (on && !o.on) this.ring(i);
      o.on = on;
      o.lit = damp(o.lit, on ? 0.75 : 0, on ? 9 : 1.4, dt);
    }
  }

  draw(): void {
    for (let i = 0; i < N; i++) {
      const o = this.at[i]!;
      this.city.boxes.put(c.copy(WHITE).lerp(hue.set(HUES[i % EACH]!), 0.42 + o.lit * 0.58).getHex(), o.x, o.y + 0.06 - (o.on ? 0.05 : 0), o.z, 2.5, 0.1, 0.52, o.yaw);
    }
  }

  state(): unknown {
    return { played: this.played, tunes: this.tunes };
  }
}

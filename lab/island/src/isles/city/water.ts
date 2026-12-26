/**
 * Water one can carry and aim. A hydrant fills whoever touches it; from then on the big button sprays,
 * for as long as it is held. The fountain in the square has a nozzle that anybody can turn, and it
 * points at things that answer. Wherever water lands, City.onWet is told: mud, walls, flowers,
 * friends and houses each know what to do with it.
 */
import { Mesh, Vector3 } from 'three';
import { clamp, damp, turn } from '../../core/math.ts';
import { WHO, type Who } from '../../core/types.ts';
import { toyMat } from '../../render/toy.ts';
import { aboard, ink } from '../../toys/build/shared.ts';
import { num, type City, type Part } from './city.ts';
import { nozzle } from './models.ts';

const DROPS = 13, DROP = 0xc6eef8;
/** Heroes, the fountain, the elephant, the hydrant that was opened. */
const STREAMS = 5;
/** Seconds a full tank lasts, and how long one short tap sprays. */
const LASTS = 11;
const TAP = 0.9;
/** How far in front of a hero the water lands. */
const THROW = 4.4;

export const FOUNTAIN = { x: -6.2, z: -1 } as const;
export const HYDRANTS = [{ x: 0.8, z: -1.3 }, { x: -12.4, z: 5.4 }, { x: 8.6, z: 11.6 }] as const;
/** Where the nozzle can point: over the square, on the sounding path, the bell flowers, the paint, two houses. */
export const AIMS = [{ x: -2.2, z: 5 }, { x: -9.4, z: 7.6 }, { x: -12.4, z: -0.6 }, { x: -7.8, z: -7.4 }, { x: -3.7, z: -7.5 }, { x: -1.6, z: -0.6 }] as const;

class Stream {
  on = false;
  /** 0..1 how much of the arc is there already. */
  k = 0;
  t = 0;
  readonly a = new Vector3();
  readonly b = new Vector3();
  high = 1.6;
}

const p = new Vector3(), at = { x: 0, z: 0 };

export class Water implements Part {
  /** How much water each hero carries, 0..1. */
  readonly tank: Record<Who, number> = { truck: 0, unicorn: 0 };
  /** Which way the nozzle points. */
  aim = 0;
  private readonly city: City;
  private readonly streams = Array.from({ length: STREAMS }, () => new Stream());
  private readonly nozzle: Mesh;
  private readonly spray: Record<Who, number> = { truck: 0, unicorn: 0 };
  private readonly held: Record<Who, boolean> = { truck: false, unicorn: false };
  private tick = 0;
  private open = 0;
  private filled = 0;
  private sprayed = 0;
  private turned = 0;

  constructor(city: City) {
    this.city = city;
    const { is } = city;
    is.sound.define('jet', (k, t, o) => k.hiss(t, 0.26, 0.035 * o.gain, 1500 * o.pitch, 0.7, 900));

    // ---- The fountain and its nozzle ----
    const y = is.ground.height(FOUNTAIN.x, FOUNTAIN.z);
    this.nozzle = nozzle().mesh(toyMat, false);
    this.nozzle.position.set(FOUNTAIN.x, y + 1.5, FOUNTAIN.z);
    is.scene.add(this.nozzle);
    this.aim = clamp(Math.floor(num(is.save.get<unknown>('fountain', 0), 0)), 0, AIMS.length - 1);
    is.ground.addCollider({ id: 'fountain', x: FOUNTAIN.x, z: FOUNTAIN.z, r: 1.6, top: 2, onBump: () => this.turnOn() });
    const act = { icon: 'jetturn', run: (): void => this.turnOn() };
    is.interact.add({ id: 'fountain', x: FOUNTAIN.x, y: y + 1, z: FOUNTAIN.z, size: 1.7, reach: 3.1, rank: 1, acts: { truck: act, unicorn: act } });

    // ---- Hydrants ----
    HYDRANTS.forEach((h, i) => {
      const hy = is.ground.height(h.x, h.z);
      is.ground.addCollider({ id: 'hydrant', x: h.x, z: h.z, r: 0.45, top: 1.2 });
      const fill = { icon: 'hydrant', can: (w: Who) => this.tank[w] < 0.7, run: (w: Who) => this.fill(w, i) };
      is.interact.add({ id: 'hydrant', x: h.x, y: hy + 0.7, z: h.z, size: 0.95, reach: 2.6, rank: 1.65, acts: { truck: fill, unicorn: fill } });
    });

    for (const w of WHO) is.interact.addVerb({
      id: 'spray', who: w, rank: 1.3, icon: 'spray', can: () => this.tank[w] > 0 && !aboard[w],
      run: () => { this.spray[w] = TAP; this.held[w] = true; },
      held: () => { this.spray[w] = Math.max(this.spray[w], 0.2); },
      end: () => { this.held[w] = false; },
    });
    city.onWet.push((x, z, r, who) => this.lands(x, z, r, who));
  }

  /** A hero drinks its fill; the paint it carried is gone. */
  fill(w: Who, n = 0): void {
    const { is } = this.city, h = is.heroes[w], from = HYDRANTS[n]!;
    this.tank[w] = 1;
    this.filled++;
    if (ink[w].left > 0) { ink[w].left = 0; is.events.emit('ink', { who: w, hex: 0, mixed: false }); }
    const st = this.streams[4]!;
    st.a.set(from.x, is.ground.height(from.x, from.z) + 0.9, from.z);
    st.b.set(h.pos.x, h.pos.y + 1.6, h.pos.z);
    st.high = 1.1;
    this.open = 0.8;
    h.jolt(0, 0, 2);
    is.sound.play('splash', { x: from.x, z: from.z, gain: 0.6 });
    is.sound.play('squelch', { x: from.x, z: from.z, pitch: 1.4 });
    is.tasks.after(0.5, () => is.fx.burst('drop', h.pos.x, h.pos.y + 2, h.pos.z, { n: 9, color: [0xffffff, 0xb8f0f6], size: 0.13, out: 1.8, up: 2.4, fall: 0.9, life: 0.7 }));
  }

  /** Spray for so many seconds, without a finger on the button: for a wish that shows how it goes. */
  sprayFor(w: Who, sec: number): void {
    this.tank[w] = Math.max(this.tank[w], Math.min(1, (sec + 0.2) / LASTS));
    this.spray[w] = sec;
  }

  spraying(w: Who): boolean {
    return this.spray[w] > 0;
  }

  /** The nozzle turns on to the next thing. */
  turnOn(to = (this.aim + 1) % AIMS.length): void {
    const { is } = this.city;
    this.aim = to;
    this.turned++;
    this.streams[2]!.k = 0;
    is.save.set('fountain', to);
    is.sound.play('squelch', { x: FOUNTAIN.x, z: FOUNTAIN.z, pitch: 1.2 });
    is.fx.burst('drop', FOUNTAIN.x, this.nozzle.position.y + 0.8, FOUNTAIN.z, { n: 10, color: [0xffffff, 0xb8f0f6], size: 0.12, out: 1.6, up: 2.6, fall: 0.9, life: 0.9 });
  }

  /** The elephant blows: from its trunk to a point, while `on`. */
  trunk(on: boolean, x = 0, y = 0, z = 0, tx = 0, tz = 0): void {
    const st = this.streams[3]!;
    st.on = on;
    if (!on) return;
    st.a.set(x, y, z);
    st.b.set(tx, this.city.is.ground.height(tx, tz), tz);
    st.high = 1.3;
  }

  /** What every place does with water, whoever sent it. */
  private lands(x: number, z: number, r: number, who: Who | null): void {
    const { is } = this.city, y = is.ground.height(x, z);
    is.fx.burst('drop', x, y + 0.15, z, { n: 3, color: [0xffffff, 0xb8f0f6], size: 0.12, out: 1.8, up: 1.9, fall: 0.9, life: 0.5, spread: r * 0.6 });
    is.dye.wash(x, z, r * 1.1, 0.3);
    if (is.ground.depth(x, z) > 0.1) is.ripples.poke(x, z, -0.05, 1);
    is.scenery.flowers.each(x, z, r + 0.3, this.wake);
    is.scenery.greet(x, z);
    for (let i = 0; i < is.physics.bodies.length; i++) {
      const b = is.physics.bodies[i]!, dx = b.x - x, dz = b.z - z, d = Math.hypot(dx, dz);
      if (!b.on || b.held || b.moored || d > r + 0.6) continue;
      // Away from whoever sprays: a jet rolls a ball along.
      const h = who ? is.heroes[who] : null, px = h ? h.fx : dx / (d || 1), pz = h ? h.fz : dz / (d || 1);
      b.vx += (px * 1.5) / b.mass;
      b.vz += (pz * 1.5) / b.mass;
    }
    for (let i = 0; i < is.folk.friends.length; i++) {
      const f = is.folk.friends[i]!;
      if (f.on || Math.hypot(f.x - x, f.z - z) > r + 0.7) continue;
      f.hop(2);
      f.say(1.3);
      is.fx.burst('drop', f.x, f.y + 1.4, f.z, { n: 4, color: [0xffffff, 0xb8f0f6], size: 0.13, out: 1.4, up: 1.6, fall: 0.9, life: 0.6 });
    }
  }

  private readonly wake = (i: number): void => {
    const { is } = this.city, F = is.scenery.flowers;
    if (F.awake[i]) { F.shake(i, 0.3, 0.2, 0.4); return; }
    F.wake(i);
    is.fx.burst('petal', F.x[i]!, F.y[i]! + 0.5, F.z[i]!, { n: 4, color: [0xff9fc4, 0xffe066, 0x9fd6ff], size: 0.12, up: 1.8, out: 0.9, fall: 0.25, life: 1 });
    is.sound.play('plip', { x: F.x[i]!, z: F.z[i]! });
  };

  update(dt: number): void {
    const { is, onWet } = this.city;
    this.tick += dt;
    const lands = this.tick > 0.22;
    if (lands) this.tick = 0;
    for (let i = 0; i < 2; i++) {
      const w = WHO[i]!, h = is.heroes[w], st = this.streams[i]!;
      if (this.spray[w] > 0) this.spray[w] -= dt;
      st.on = this.spray[w] > 0 && this.tank[w] > 0 && !h.carried;
      // Up to the hooves in the sea fills the tank as well.
      if (h.wading && h.depth > 0.35 && this.tank[w] > 0) this.tank[w] = 1;
      if (!st.on) continue;
      this.tank[w] = Math.max(0, this.tank[w] - dt / LASTS);
      this.sprayed += dt;
      const top = w === 'truck' ? 2.3 : 2.9, out = w === 'truck' ? 1 : 0.9;
      st.a.set(h.pos.x + h.fx * out, h.pos.y + top, h.pos.z + h.fz * out);
      h.ahead(THROW, at);
      st.b.set(at.x, is.ground.height(at.x, at.z), at.z);
      st.high = 1.1;
      if (lands && st.k > 0.9) onWet.forEach((f) => f(at.x, at.z, 1.5, w));
      if (lands) is.sound.play('jet', { x: h.pos.x, z: h.pos.z });
    }

    // The fountain never stops. Its water is heard and felt only near by.
    const f = this.streams[2]!, to = AIMS[this.aim]!, n = this.nozzle;
    n.rotation.y += turn(n.rotation.y, Math.atan2(to.x - FOUNTAIN.x, to.z - FOUNTAIN.z)) * (1 - Math.exp(-5 * dt));
    f.on = true;
    f.a.set(FOUNTAIN.x + Math.sin(n.rotation.y) * 0.5, n.position.y + 0.55, FOUNTAIN.z + Math.cos(n.rotation.y) * 0.5);
    f.b.set(to.x, is.ground.height(to.x, to.z), to.z);
    f.high = 2.6;
    const c = is.camera.focus;
    if (lands && f.k > 0.95 && Math.hypot(c.x - to.x, c.z - to.z) < 24) onWet.forEach((g) => g(to.x, to.z, 1.4, null));

    this.streams[4]!.on = this.open > 0;
    this.open -= dt;
    for (let i = 0; i < STREAMS; i++) {
      const st = this.streams[i]!;
      st.k = damp(st.k, st.on ? 1.05 : 0, st.on ? 5 : 9, dt);
      st.t += dt * 1.5;
    }
  }

  draw(): void {
    const { is, balls } = this.city, c = is.camera.focus;
    for (let i = 0; i < STREAMS; i++) {
      const st = this.streams[i]!;
      if (st.k < 0.06 || Math.abs(st.a.x - c.x) > 26 || Math.abs(st.a.z - c.z) > 24) continue;
      for (let d = 0; d < DROPS; d++) {
        const u = (d / DROPS + st.t) % 1;
        if (u > st.k) continue;
        p.lerpVectors(st.a, st.b, u);
        p.y += Math.sin(u * Math.PI) * st.high;
        const big = (0.75 + u * 0.9 + (d % 3) * 0.2) * 0.13;
        balls.put(DROP, p.x, p.y, p.z, big, big * 1.25, big);
      }
    }
    // A drop over the head of whoever carries water, as with paint.
    for (let i = 0; i < 2; i++) {
      const w = WHO[i]!, h = is.heroes[w];
      if (this.tank[w] <= 0 || aboard[w]) continue;
      const big = (1.3 + this.tank[w] * 1.4) * 0.13;
      p.set(h.pos.x - h.fx * 0.2, h.pos.y + (w === 'truck' ? 3.2 : 3.8) + Math.sin(is.time * 2.6 + i) * 0.09, h.pos.z - h.fz * 0.2);
      balls.put(DROP, p.x, p.y, p.z, big, big * 1.35, big);
    }
  }

  /** The hydrant nearest to a point. */
  nearest(x: number, z: number): number {
    let best = 0;
    HYDRANTS.forEach((h, i) => { if (Math.hypot(h.x - x, h.z - z) < Math.hypot(HYDRANTS[best]!.x - x, HYDRANTS[best]!.z - z)) best = i; });
    return best;
  }

  /**
   * For wishes: a hero that has no water yet drinks first, then it drives up to a place and sprays it
   * for a while. Runs inside `then` of a goal, and stops as soon as a child leads the hero elsewhere.
   */
  bring(w: Who, x: number, z: number, sec: number): void {
    const { is } = this.city, h = is.heroes[w];
    const go = (): void => {
      const d = Math.hypot(h.pos.x - x, h.pos.z - z) || 1;
      is.folk.stay(w, 14);
      is.ground.nearestOpen(x + ((h.pos.x - x) / d) * THROW, z + ((h.pos.z - z) / d) * THROW, h.feel.r, at);
      h.goTo(at.x, at.z, { stop: 0.6, then: () => is.tasks.tween(0.5, () => { if (!h.going) h.face(x, z, 1 / 60, 11); }, () => {
        if (h.going || h.busy) return;
        h.gaze(x, z, sec);
        is.folk.stay(w, sec + 1);
        this.sprayFor(w, sec);
      }) });
    };
    if (this.tank[w] > 0.3) { go(); return; }
    const n = this.nearest(h.pos.x, h.pos.z), t = HYDRANTS[n]!;
    is.folk.stay(w, 14);
    h.goTo(t.x, t.z, { stop: 2.4, then: () => { this.fill(w, n); is.folk.stay(w, 3); is.tasks.after(0.9, () => { if (!h.going && !h.busy) go(); }); } });
  }

  state(): unknown {
    return { tank: { ...this.tank }, aim: this.aim, filled: this.filled, sprayed: +this.sprayed.toFixed(1), turned: this.turned };
  }
}

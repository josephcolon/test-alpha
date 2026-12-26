/**
 * What the neighbours do when nobody asks them for anything. The elephant calf cannot see a muddy face
 * without washing it, and waters flowers that sleep. The raccoon lives in the bins. The dog runs after
 * whatever rolls. The cat goes to the tram stop to look at people. And there is a flock of pigeons.
 */
import { damp } from '../../core/math.ts';
import { WHO, type Who } from '../../core/types.ts';
import type { Friend } from '../../life/friends.ts';
import { toss } from '../../life/asks.ts';
import type { City, Part } from './city.ts';
import { FOUNTAIN } from './water.ts';

export const BINS = [{ x: -9.8, z: 5.2 }, { x: 13, z: -7 }, { x: 24.4, z: -6.4 }] as const;
const FLOCK = 7;
/** Where the pigeons peck. */
const PECK = [{ x: -4.6, z: 3.9 }, { x: -16.8, z: -1.2 }, { x: -11.4, z: 8.4 }, { x: 0.4, z: 6.6 }, { x: 4.6, z: -1.6 }] as const;
const COATS = [0xb9c8ee, 0xd8def5, 0xc8bce8, 0xffffff] as const;

export class Habits implements Part {
  private readonly city: City;
  readonly elephant: Friend;
  readonly raccoon: Friend;
  readonly cat: Friend;
  dog: Friend | null = null;
  private think = 2;
  private blow = 0;
  private target: Who | null = null;
  private readonly aim = { x: 0, z: 0 };
  private showers = 0;
  private gifts = 0;
  private readonly bumped = BINS.map(() => 0);
  // Pigeons.
  private readonly birds: { x: number; y: number; z: number; h: number; tx: number; tz: number; t: number; up: number }[] = [];
  private spot = 0;
  private flew = 0;

  constructor(city: City) {
    this.city = city;
    const { is } = city;
    this.elephant = is.folk.add('elephant', -9.8, -1.7, 0.6);
    this.raccoon = is.folk.add('raccoon', -9.6, 7, 0.3);
    this.cat = is.folk.add('cat', 5.4, 4.6, -0.4);

    BINS.forEach((o, i) => {
      const y = is.ground.height(o.x, o.z);
      const act = { icon: 'seek', can: () => this.bumped[i]! <= 0, run: () => this.rummage(i) };
      is.interact.add({ id: 'bin', x: o.x, y: y + 0.6, z: o.z, size: 0.8, reach: 2.4, rank: 1.05, acts: { truck: act, unicorn: act } });
      is.ground.addCollider({ id: 'bin', x: o.x, z: o.z, r: 0.5, top: 1, onBump: () => this.rummage(i) });
    });
    for (let i = 0; i < FLOCK; i++) { const a = i * 2.4, o = PECK[0]; this.birds.push({ x: o.x + Math.cos(a) * 1.1, y: 0, z: o.z + Math.sin(a) * 0.9, h: a, tx: 0, tz: 0, t: 1, up: 0 }); }
    is.sound.define('coo', (k, t, o) => { k.tone(t, 380 * o.pitch, 0.18, 0.05 * o.gain, 'sine', 460 * o.pitch); k.tone(t + 0.2, 430 * o.pitch, 0.2, 0.045 * o.gain, 'sine', 350 * o.pitch); });
    for (const n of ['hello', 'city:bell'] as const) is.events.on(n, (ev) => { const f = PECK[this.spot]!; if (Math.hypot(ev.x - f.x, ev.z - f.z) < 10) this.fly(); });
  }

  /** Something flies out of a bin: the raccoon had kept it there. */
  private rummage(i: number): void {
    const { is } = this.city, o = BINS[i]!, y = is.ground.height(o.x, o.z);
    if (this.bumped[i]! > 0) return;
    this.bumped[i] = 6;
    this.gifts++;
    is.sound.play('boop', { x: o.x, z: o.z, pitch: 1.5 });
    is.fx.burst('star', o.x, y + 1.2, o.z, { n: 9, color: [0xffe28a, 0xffffff, 0xb9e4ff], size: 0.2, out: 1.8, up: 3, fall: 0.6, life: 0.9 });
    // A loose thing from somewhere far away was in there all the time.
    let far = null, fd = 9;
    for (const b of is.physics.bodies) { const d = Math.hypot(b.x - o.x, b.z - o.z); if (b.on && !b.held && !b.moored && b.r < 0.8 && d > fd) { fd = d; far = b; } }
    if (far) { far.x = o.x; far.z = o.z; far.y = y + 0.9; toss(is, far, o.x + is.rng.range(-2.6, 2.6), o.z + 2.6, 1); }
    const f = this.raccoon;
    if (!f.on && !f.going && !f.stay && !is.folk.openWish(f)) { f.put(o.x + 1.2, o.z + 0.9, 0.2); f.home(o.x + 1.6, o.z + 1.6); f.joy(1.6); is.fx.burst('dot', f.x, f.y + 0.6, f.z, { n: 9, color: 0xfff3d6, size: 0.28, out: 1.6, up: 1.2, fall: 0.1, life: 0.6 }); }
  }

  /** The elephant takes a breath and blows: at a hero, or at a place. */
  shower(x: number, z: number, who: Who | null): void {
    const f = this.elephant;
    if (f.on || f.going) return;
    f.heading = Math.atan2(x - f.x, z - f.z);
    f.hop(1);
    f.say(1.3);
    this.city.is.tasks.after(0.6, () => { this.blow = 1.8; this.target = who; this.aim.x = x; this.aim.z = z; this.showers++; });
  }

  private readonly wake = (i: number): void => { const F = this.city.is.scenery.flowers; if (!F.awake[i] && F.z[i]! > 4 && this.found < 0) this.found = i; };
  private found = -1;

  private decide(): void {
    const { is, mud } = this.city, E = this.elephant;
    if (this.blow <= 0 && !E.on && !E.going && !E.stay) {
      for (const w of WHO) { const h = is.heroes[w]; if (!h.carried && mud.on[w] > 0.3 && Math.hypot(h.pos.x - E.x, h.pos.z - E.z) < 8) { this.shower(h.pos.x, h.pos.z, w); return; } }
      // Flowers of the park only: those by the houses would cost a muddy front its dirt before a child sees it.
      this.found = -1;
      is.scenery.flowers.each(E.x, E.z, 11, this.wake);
      if (this.found >= 0 && is.rng.next() < 0.3) { this.shower(is.scenery.flowers.x[this.found]!, is.scenery.flowers.z[this.found]!, null); return; }
    }
    const D = this.dog;
    if (D && !D.on && !D.going && !D.stay && !is.folk.openWish(D)) for (const b of is.physics.bodies) if (b.on && !b.held && Math.hypot(b.vx, b.vz) > 2 && Math.hypot(b.x - D.x, b.z - D.z) < 12) { D.goTo(b.x + b.vx * 0.5, b.z + b.vz * 0.5, () => { D.joy(1); }); break; }
    const C = this.cat;
    if (!C.on && !C.going && !C.stay && is.rng.next() < 0.05 && !is.folk.openWish(C)) { const o = this.city.traffic.pegs.stops[is.rng.int(0, 2)]!; if (is.ground.open(o.x - 1.4, o.z - 1, 1, 0.8)) { C.home(o.x - 1.4, o.z - (o.z < -1 ? -1.2 : 1)); C.goTo(C.homeX, C.homeZ); } }
  }

  private fly(): void {
    const { is } = this.city;
    if (this.birds.some((b) => b.t < 1)) return;
    const from = PECK[this.spot]!;
    this.spot = (this.spot + 1 + is.rng.int(0, PECK.length - 2)) % PECK.length;
    const to = PECK[this.spot]!;
    this.flew++;
    is.sound.play('rustle', from);
    is.sound.play('coo', from);
    this.birds.forEach((b, i) => { const a = i * 2.4 + is.rng.next(); b.tx = to.x + Math.cos(a) * (0.6 + (i % 3) * 0.5); b.tz = to.z + Math.sin(a) * (0.5 + (i % 3) * 0.4); b.t = -i * 0.05; is.fx.burst('petal', b.x, b.y + 0.4, b.z, { n: 2, color: 0xffffff, size: 0.13, out: 0.8, up: 1.4, fall: 0.15, life: 1.2 }); });
  }

  private greeted = false;
  update(dt: number): void {
    const { is, water, onWet } = this.city, E = this.elephant, first = is.heroes[is.party.lead];
    // The first thing that happens in the city: the calf blows a fountain of its own for whoever sets off.
    if (!this.greeted && Math.abs(first.speed) > 1) { this.greeted = true; this.shower(FOUNTAIN.x + 0.6, FOUNTAIN.z + 2.4, null); is.fx.burst('petal', E.x, E.y + 2.6, E.z, { n: 18, color: [0xff9fc4, 0xffe28a, 0x9fd9f5, 0xa8e39a], size: 0.22, out: 2.4, up: 3.4, fall: 0.2, life: 1.9 }); }
    for (let i = 0; i < 3; i++) if (this.bumped[i]! > 0) this.bumped[i]! -= dt;
    if ((this.think -= dt) <= 0) { this.think = 1.1; this.decide(); }
    const was = this.blow;
    if (was > 0) {
      this.blow -= dt;
      if (this.target) { const h = is.heroes[this.target].pos; if (Math.hypot(h.x - E.x, h.z - E.z) < 9) { this.aim.x = h.x; this.aim.z = h.z; } }
      water.trunk(this.blow > 0 && !E.on, E.x + Math.sin(E.heading), E.y + 1.25, E.z + Math.cos(E.heading), this.aim.x, this.aim.z);
      if (this.blow < 1.3 && Math.floor(was * 5) !== Math.floor(this.blow * 5)) { onWet.forEach((f) => f(this.aim.x, this.aim.z, 1.3, null)); is.sound.play('jet', { x: E.x, z: E.z }); }
    }
    const f = PECK[this.spot]!;
    let near = false;
    for (let k = 0; k < 2; k++) { const h = is.heroes[WHO[k]!]; if (!h.carried && Math.hypot(h.pos.x - f.x, h.pos.z - f.z) < 2.7) near = true; }
    if (near) this.fly();
    for (const b of this.birds) {
      if (b.t < 1) {
        const v = Math.hypot(b.tx - b.x, b.tz - b.z);
        b.t += dt / 2.6;
        if (b.t <= 0) continue;
        const k = Math.min(1, dt * (b.t > 0.55 ? 4 : 1.3));
        b.h = Math.atan2(b.tx - b.x, b.tz - b.z);
        b.x += (b.tx - b.x) * k;
        b.z += (b.tz - b.z) * k;
        b.up = Math.sin(Math.min(1, b.t) * Math.PI) * 5 * (v > 0.02 ? 1 : 0.6);
      } else b.up = damp(b.up, 0, 6, dt);
      b.y = is.ground.height(b.x, b.z);
    }
  }

  /** A pigeon is six balls: body, head, beak, tail and two wings. */
  draw(): void {
    const { is, balls } = this.city, t = is.time;
    for (let i = 0; i < FLOCK; i++) {
      const b = this.birds[i]!, air = b.up > 0.1, tint = COATS[i % 4]!, y = b.y + b.up, a = b.h + (air ? 0 : Math.sin(t * 0.4 + i) * 0.8);
      const peck = air ? 0 : Math.max(0, Math.sin(t * 3 + i * 1.7)) ** 6, flap = air ? 0.7 * Math.sin(t * 22 + i) : 0, fx = Math.sin(a), fz = Math.cos(a), wide = air ? 0.36 : 0.22;
      balls.put(tint, b.x, y + 0.27, b.z, 0.22, 0.21, 0.31, a);
      balls.put(tint, b.x + fx * (0.24 + peck * 0.12), y + 0.52 - peck * 0.38, b.z + fz * (0.24 + peck * 0.12), 0.15, 0.15, 0.15);
      balls.put(0xffb866, b.x + fx * (0.4 + peck * 0.1), y + 0.5 - peck * 0.42, b.z + fz * (0.4 + peck * 0.1), 0.045, 0.045, 0.09, a);
      balls.put(tint, b.x - fx * 0.36, y + 0.28, b.z - fz * 0.36, 0.1, 0.05, 0.2, a);
      for (let k = -1; k < 2; k += 2) balls.put(0xe8edfd, b.x + fz * k * wide, y + 0.31 + Math.abs(flap) * 0.2, b.z - fx * k * wide, air ? 0.3 : 0.07, air ? 0.05 : 0.14, 0.21, a, flap * k);
    }
  }

  state(): unknown {
    return { showers: this.showers, gifts: this.gifts, flew: this.flew };
  }
}

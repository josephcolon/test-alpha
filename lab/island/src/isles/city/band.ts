/**
 * The bandstand. Four instruments stand round it; touching one lets it join in or changes what it
 * plays, and a friend comes running to play it. Everything keeps the same slow beat and the same five
 * notes, so any mixture is music. In a parade the band walks along.
 */
import { clamp, damp } from '../../core/math.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, toyMat } from '../../render/toy.ts';
import { note } from '../../sound/sound.ts';
import type { Friend } from '../../life/friends.ts';
import { num, type City, type Part } from './city.ts';
import { DRUM, drum } from './parade.ts';

export const STAND = { x: -14, z: 11.2 } as const;
const BEAT = 0.27;
/** Two tunes for each: a number is a note, null is silence. Sixteen beats. */
type Tune = readonly (number | null)[];
const _ = null;
const PARTS: readonly { x: number; z: number; voice: string; tunes: readonly Tune[] }[] = [
  { x: -3.9, z: 2.3, voice: 'b:drum', tunes: [[0, _, _, _, 2, _, 0, _, 0, _, _, _, 2, _, 2, _], [0, _, 2, _, 0, 0, 2, _, 0, _, 2, _, 0, 2, 2, 2]] },
  { x: -1.4, z: 4, voice: 'b:bar', tunes: [[5, _, 7, _, 8, _, 7, _, 5, _, 4, _, 5, _, _, _], [5, 7, 9, 7, 8, _, 10, _, 9, 8, 7, 5, 4, _, 5, _]] },
  { x: 1.4, z: 4, voice: 'b:horn', tunes: [[_, _, _, _, 5, _, _, _, _, _, _, _, 7, _, 5, _], [3, _, _, 5, _, _, 7, _, 5, _, _, 3, _, _, 5, _]] },
  { x: 3.9, z: 2.3, voice: 'b:bass', tunes: [[0, _, _, 0, _, _, 2, _, 3, _, _, 3, _, _, 2, _], [0, 0, 5, _, 2, 2, 5, _, 3, 3, 8, _, 2, _, 1, _]] },
];

const LIGHTS = [0xffe28a, 0xff9fc4, 0x9fd9f5, 0xa8e39a] as const;

export class Band implements Part {
  /** What each plays: 0 rests, 1 and 2 its tunes. */
  readonly plays = [0, 0, 0, 0];
  /** Where the music comes from while a parade walks; null at the stand. */
  walk: { x: number; z: number } | null = null;
  /** Everybody plays, whatever is switched on. */
  all = false;
  private readonly city: City;
  private readonly pulse = [0, 0, 0, 0];
  private t = 0;
  private step = 0;
  private notes = 0;
  private readonly players: ({ f: Friend; x: number; z: number } | null)[] = [null, null, null, null];

  constructor(city: City) {
    this.city = city;
    const { is } = city;
    is.sound.define('b:drum', (k, t, o) => { k.tone(t, 190 * o.pitch, 0.16, 0.2 * o.gain, 'sine', 120 * o.pitch); k.hiss(t, 0.05, 0.04 * o.gain, 1800, 0.8); });
    is.sound.define('b:bar', (k, t, o) => { k.tone(t, 262 * o.pitch, 0.4, 0.09 * o.gain, 'sine'); k.tone(t, 1048 * o.pitch, 0.1, 0.025 * o.gain, 'sine'); });
    is.sound.define('b:horn', (k, t, o) => { k.tone(t, 262 * o.pitch, 0.36, 0.045 * o.gain, 'triangle'); k.tone(t + 0.02, 524 * o.pitch, 0.3, 0.02 * o.gain, 'sine'); });
    is.sound.define('b:bass', (k, t, o) => { k.tone(t, 262 * o.pitch, 0.3, 0.08 * o.gain, 'triangle'); });
    const b = new Builder();
    PARTS.forEach((o, i) => {
      const x = STAND.x + o.x, z = STAND.z + o.z, y = is.ground.height(x, z);
      b.tube(0.95, 1.02, 0.18, [PAL.coral, PAL.sun, PAL.mint, PAL.lilac][i]!, { at: [x, y + 0.06, z], seg: 14 });
      if (i === 0) {
        b.tube(0.62, 0.56, 0.7, PAL.coral, { at: [x, y + 0.55, z], seg: 12 }).tube(0.6, 0.6, 0.06, PAL.cream, { at: [x, y + 0.93, z], seg: 12 }).ring(0.62, 0.06, PAL.sun, { at: [x, y + 0.88, z], rot: [Math.PI / 2, 0, 0], seg: 16 }).ring(0.6, 0.05, PAL.sun, { at: [x, y + 0.24, z], rot: [Math.PI / 2, 0, 0], seg: 16 });
      } else if (i === 1) {
        for (let k = 0; k < 5; k++) b.box(0.24, 0.12, 0.95 - k * 0.12, 0.05, [PAL.coral, PAL.sun, PAL.leaf, PAL.sky, PAL.lilac][k]!, { at: [x + (k - 2) * 0.3, y + 0.72, z], rot: [0.3, 0, 0] });
        for (const k of [-0.6, 0.6]) b.box(0.1, 0.6, 0.6, 0.04, PAL.wood, { at: [x + k, y + 0.4, z] });
      } else if (i === 2) {
        b.lathe([[0.1, 0], [0.13, 0.5], [0.24, 0.8], [0.46, 1.02], [0.4, 1.02], [0.12, 0.7]], PAL.sun, { at: [x, y + 0.5, z - 0.2], rot: [0.95, 0, 0], seg: 14 }).ring(0.24, 0.07, PAL.sun, { at: [x, y + 0.55, z - 0.1], rot: [0, Math.PI / 2, 0], seg: 12 }).tube(0.07, 0.12, 0.5, PAL.wood, { at: [x, y + 0.3, z], seg: 8 });
      } else {
        b.lathe([[0, 0], [0.5, 0.04], [0.56, 0.35], [0.34, 0.66], [0.42, 0.96], [0.3, 1.18], [0, 1.22]], PAL.orange, { at: [x, y + 0.2, z], scale: [1, 1, 0.5], seg: 14 }).box(0.13, 0.9, 0.1, 0.04, PAL.woodDark, { at: [x, y + 1.75, z] }).ball(0.13, PAL.woodDark, { at: [x, y + 2.24, z], seg: 7 }).ball(0.14, PAL.ink, { at: [x, y + 0.72, z + 0.26], scale: [1, 1, 0.3], seg: 9 });
      }
      const act = { icon: 'band', run: (): void => this.touch(i) };
      is.interact.add({ id: 'band', x, y: y + 0.8, z, size: 0.95, reach: 2.5, rank: 1.68, acts: { truck: act, unicorn: act } });
      is.ground.addCollider({ id: 'band', x, z, r: 0.62, top: 1.2, onBump: () => this.touch(i) });
      this.plays[i] = 0;
    });
    drum(b, [DRUM.x, is.ground.height(DRUM.x, DRUM.z), DRUM.z]);
    is.scene.add(b.mesh(toyMat, false));
    is.ground.collidersChanged();
    const old = is.save.get<unknown>('band', []);
    if (Array.isArray(old)) for (let i = 0; i < 4; i++) this.plays[i] = clamp(Math.floor(num(old[i], 0)), 0, 2);
    is.save.onWrite(() => is.save.set('band', [...this.plays]));
  }

  spot(i: number): { x: number; z: number } {
    return { x: STAND.x + PARTS[i]!.x, z: STAND.z + PARTS[i]!.z };
  }

  /** Somebody who has nothing to do comes to play it, and goes home when it rests. */
  private call(i: number): void {
    const { is } = this.city, at = this.spot(i), had = this.players[i];
    if (this.plays[i] && !had) {
      let best: Friend | null = null, bd = 1e9;
      for (const f of is.folk.friends) {
        const d = Math.hypot(f.x - at.x, f.z - at.z);
        if (d < bd && !f.on && !f.going && !f.stay && !this.players.some((o) => o?.f === f)) { bd = d; best = f; }
      }
      if (!best) return;
      const f = best;
      this.players[i] = { f, x: f.homeX, z: f.homeZ };
      // Behind the instrument, looking over it at whoever listens.
      f.home(at.x + (at.x - STAND.x) * 0.1, at.z - 1.25);
      f.goTo(f.homeX, f.homeZ, () => { f.heading = 0; f.joy(1); });
    } else if (!this.plays[i] && had) {
      this.players[i] = null;
      had.f.home(had.x, had.z);
      if (!had.f.on && !had.f.stay) had.f.goTo(had.x, had.z);
    }
  }

  /** Rests, first tune, second tune, rests. */
  touch(i: number): void {
    const { is } = this.city, at = this.spot(i);
    this.plays[i] = (this.plays[i]! + 1) % 3;
    this.pulse[i] = 1;
    this.call(i);
    is.sound.play(PARTS[i]!.voice, { ...at, pitch: note(i + 3) / note(0) });
    is.fx.burst(this.plays[i] ? 'star' : 'dot', at.x, is.ground.height(at.x, at.z) + 1.4, at.z, { n: 8, color: [0xffe28a, 0xffffff], size: 0.22, out: 1.6, up: 1.8, fall: 0.3, life: 0.8 });
    is.save.touch();
    is.events.emit('city:band', { on: this.playing });
  }

  get playing(): number {
    let n = 0;
    for (let i = 0; i < 4; i++) if (this.plays[i]) n++;
    return n;
  }

  update(dt: number): void {
    const { is } = this.city;
    this.t += dt;
    for (let i = 0; i < 4; i++) this.pulse[i] = damp(this.pulse[i]!, 0, 6, dt);
    if (this.t < BEAT) return;
    this.t -= BEAT;
    this.step = (this.step + 1) % 16;
    const c = is.camera.focus, w = this.walk;
    if (!w && Math.hypot(c.x - STAND.x, c.z - STAND.z) > 26) return;
    for (let i = 0; i < 4; i++) {
      const o = PARTS[i]!, k = this.all ? 2 : this.plays[i]!, n = k ? o.tunes[k - 1]![this.step] : null;
      if (n === null || n === undefined) continue;
      const x = w ? w.x : STAND.x + o.x, z = w ? w.z : STAND.z + o.z;
      this.pulse[i] = 1;
      this.notes++;
      const pl = this.players[i];
      if (pl && !w && !pl.f.on && !pl.f.going) pl.f.hop(1);
      is.sound.play(o.voice, { x, z, pitch: note(n) / note(0), gain: 0.75 });
      if (this.step % 4 === 0) is.fx.burst('star', x, is.ground.height(x, z) + 2.2, z, { n: 1, color: [PAL.coral, PAL.sun, PAL.mint, PAL.lilac][i]!, size: 0.24, out: 0.5, up: 1.6, fall: 0, life: 1.1 });
    }
    if (this.step % 4 === 0 && !w) for (let i = 0; i < is.folk.friends.length; i++) { const f = is.folk.friends[i]!; if (!f.on && !f.going && this.playing && Math.hypot(f.x - STAND.x, f.z - STAND.z) < 9) f.hop(1); }
  }

  /** Coloured lights go round whoever plays, and jump with each note. */
  draw(): void {
    const { is, balls } = this.city;
    for (let i = 0; i < 4; i++) {
      if (!this.plays[i]) continue;
      const x = STAND.x + PARTS[i]!.x, z = STAND.z + PARTS[i]!.z, r = 0.1 + this.pulse[i]! * 0.09, y = is.ground.height(x, z) + 0.26 + this.pulse[i]! * 0.2;
      for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + is.time * 0.8 * (this.plays[i] === 1 ? 1 : -1); balls.put(LIGHTS[(k + i) % 4]!, x + Math.cos(a) * 1.05, y, z + Math.sin(a) * 1.05, r, r, r); }
    }
  }

  state(): unknown {
    return { plays: [...this.plays], notes: this.notes };
  }
}

declare module '../../core/events.ts' {
  interface IslandEvents {
    'city:band': { on: number };
  }
}

/** A row of gears that must mesh: put in from the tray, then turned by hand. One turns the next, small ones faster. */
import { Group, Mesh } from 'three';
import { PAL } from '../../../render/palette.ts';
import { Builder } from '../../../render/toy.ts';
import type { Bench } from '../../bench.ts';
import { model } from '../../items.ts';
import { gear, gearRadius } from '../../pieces.ts';
import { drive, fit, type DriveSpec } from '../../steps/index.ts';
import type { Shot, StepDef, V3 } from '../../types.ts';
import { Q, STEEL, pop, v } from './common.ts';

const COLORS = [PAL.sun, PAL.coral, PAL.mint, PAL.lilac, PAL.sky, PAL.pink];
/** The middle of a tooth, seen from the first corner of the outline (see prism in shapes.ts). */
const lead = (teeth: number): number => (0.75 * Math.PI) / teeth;

export class Gearbox {
  /** In the xy plane, looking along +z. The first gear is always there and carries the crank. */
  readonly group = new Group();
  readonly teeth: number[];
  readonly at: [number, number][] = [];
  readonly wide: number;
  /** Angle of the first gear. */
  angle = 0;
  private readonly gears: (Mesh | null)[];
  private readonly crank: Group;
  private readonly b: Bench;

  /** `sizes`: how many gears, the first included; the way they climb up and down comes from the seed. */
  constructor(b: Bench, n: number) {
    this.b = b;
    const kept = b.store['~teeth'];
    const teeth = Array.isArray(kept) && kept.length === n && kept.every((t) => [8, 10, 12, 14, 16].includes(t as number)) ? (kept as number[]) : [10, ...Array.from({ length: n - 1 }, (_, i) => b.rng.pick(i % 2 ? [12, 14, 16] : [8, 10, 12]))];
    b.store['~teeth'] = this.teeth = teeth;
    this.at.push([0, 0]);
    let x = 0, y = 0, up = 1;
    for (let i = 1; i < n; i++) {
      const d = gearRadius(teeth[i - 1]!) + gearRadius(teeth[i]!), a = up * (0.35 + b.rng.next() * 0.35);
      x += Math.cos(a) * d;
      y += Math.sin(a) * d;
      up = y > 0.12 ? -1 : 1;
      this.at.push([x, y]);
    }
    this.wide = x + gearRadius(teeth[0]!) + gearRadius(teeth[n - 1]!);
    const mid = (x + gearRadius(teeth[n - 1]!) - gearRadius(teeth[0]!)) / 2, back = new Builder(), high = 1.35;
    for (const p of this.at) p[0] -= mid;
    // A deep box with a soft rim; every place shows how big its gear is.
    back.box(this.wide + 0.36, high, 0.08, 0.16, PAL.cream, { at: [0, 0.06, -0.12], seg: 3 }).box(this.wide + 0.2, high - 0.16, 0.08, 0.12, 0x9c92b8, { at: [0, 0.06, -0.1], seg: 3 });
    this.at.forEach(([gx, gy], i) => {
      const r = gearRadius(teeth[i]!);
      back.tube(r + 0.03, r + 0.03, 0.02, 0xb9b0d2, { at: [gx, gy, -0.055], rot: [Q, 0, 0], seg: 26 }).tube(r - 0.03, r - 0.03, 0.024, 0x8a80a8, { at: [gx, gy, -0.054], rot: [Q, 0, 0], seg: 24 })
        .tube(0.05, 0.05, 0.16, STEEL, { at: [gx, gy, 0], rot: [Q, 0, 0], seg: 10 });
    });
    const plate = back.mesh();
    this.group.add(plate);
    this.gears = teeth.map(() => null);
    this.crank = new Group();
    this.crank.add(new Builder().box(0.09, 0.34, 0.06, 0.03, PAL.coral, { at: [0, 0.13, 0.14], seg: 2 }).tube(0.05, 0.05, 0.2, PAL.coral, { at: [0, 0.27, 0.24], rot: [Q, 0, 0], seg: 10 }).ball(0.085, PAL.cream, { at: [0, 0.27, 0.35], seg: 12 }).mesh());
    this.crank.position.set(this.at[0]![0], this.at[0]![1], 0);
    this.group.add(this.crank);
    this.set(0, true);
  }

  set(i: number, instant: boolean, from = i): void {
    if (this.gears[i]) return;
    const b = new Builder(), t = this.teeth[i]!;
    gear(b, t, COLORS[from % COLORS.length]!);
    const m = b.mesh();
    m.position.set(this.at[i]![0], this.at[i]![1], 0);
    this.gears[i] = m;
    this.group.add(m);
    if (!instant) pop(this.b, m, 0.3);
  }
  clear(): void {
    for (let i = 1; i < this.gears.length; i++) {
      const m = this.gears[i];
      if (m) { this.group.remove(m); m.geometry.dispose(); }
      this.gears[i] = null;
    }
  }
  /** How many turn when the first one does. */
  get linked(): number {
    let n = 0;
    while (n < this.gears.length && this.gears[n]) n++;
    return n;
  }
  get whole(): boolean {
    return this.linked === this.gears.length;
  }
  /** The angle of gear `i`, so that its teeth lie in the gaps of the one before. */
  update(): void {
    let a = this.angle;
    const n = this.linked;
    for (let i = 0; i < this.gears.length; i++) {
      if (i > 0) {
        const p = this.at[i - 1]!, q = this.at[i]!, way = Math.atan2(q[1] - p[1], q[0] - p[0]), t0 = this.teeth[i - 1]!, t1 = this.teeth[i]!;
        a = way + Math.PI - Math.PI / t1 - (a + lead(t0) - way) * (t0 / t1) - lead(t1);
      }
      const m = this.gears[i];
      if (m && i < n) m.rotation.z = a;
    }
    this.crank.rotation.z = this.angle;
  }
  /** How fast the last one turns when the first does one turn. */
  get ratio(): number {
    return this.teeth[0]! / this.teeth[this.teeth.length - 1]!;
  }

  /** The step that fills it. */
  fill(o: { id: string; icon: string; shot: Shot; enter?(): void; exit?(now: boolean): void; full?(): void }): StepDef {
    const { b, teeth } = this, list = teeth.map((t, i) => ({ t, i })).slice(1), two = b.players === 2;
    return fit(b, {
      id: o.id, icon: o.icon, shot: o.shot, once: true, sound: 'seat', arrive: this.group.scale.x,
      items: () => [...list].sort((p, q) => (two ? p.i - q.i : p.t - q.t || p.i - q.i)).map(({ t, i }) =>
        model('g' + i, gearRadius(t) + 0.06, [0, 0, 0], (k) => gear(k, t, COLORS[i % COLORS.length]!), { turn: [0.25, -0.3, 0], half: two ? (i <= list.length / 2 ? 0 : 1) : 0 })),
      places: () => list.map(({ t, i }) => ({
        id: 'p' + i, on: this.group, at: [this.at[i]![0], this.at[i]![1], 0.02] as V3, r: gearRadius(t) * this.group.scale.x, half: two ? (i <= list.length / 2 ? 0 : 1) : undefined,
        // Any gear of the same size does.
        takes: (x: string) => teeth[Number(x.slice(1))] === t,
      })),
      put: (p, id, now) => {
        this.set(Number(p.id.slice(1)), now, Number(id.slice(1)));
        if (!now && this.whole) { b.sfx('purr'); o.full?.(); }
      },
      enter: () => { this.clear(); o.enter?.(); },
      exit: o.exit,
      // Whatever already hangs together turns slowly: it can be seen that it fits.
      update: (dt) => { this.angle -= dt * 0.7; this.update(); },
    });
  }

  /** The step that turns it. `beat` comes four times a turn, `spin(speed)` all the time. */
  turn(o: { id: string; icon: string; shot: Shot; need: number; beat?(i: number): void; end?(now: boolean): void; exit?(now: boolean): void }): StepDef {
    const two = this.b.players === 2;
    let from: number | null = null;
    const spec: DriveSpec = {
      mode: 'turn', on: this.group, at: [this.at[0]![0], this.at[0]![1], 0.2], r: 0.36 * this.group.scale.x, need: o.need,
      // It goes on from the angle it had.
      show: (pos) => { from ??= this.angle + pos; this.angle = from - pos; this.update(); },
      beat: (i) => {
        const last = this.at[this.at.length - 1]!;
        this.b.fx.dot(this.group.localToWorld(v.set(last[0], last[1], 0.1)), { n: 2, color: [0xfff1c4, 0xffffff], size: 0.03, out: 0.8, up: 0.4, life: 0.5, spread: 0.2 });
        o.beat?.(i);
      },
      end: o.end,
    };
    if (two) spec.half = undefined;
    return drive(this.b, { id: o.id, icon: o.icon, shot: o.shot, sound: 'ratchet', drives: () => [spec], exit: o.exit });
  }
}

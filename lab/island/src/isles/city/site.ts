/**
 * The building plots: seven of them in a row, on which rooms, doors, arches, beams and roofs stand on
 * top of each other in any order. Nothing falls over and nothing is wrong. Windows and colours come
 * next, and a house with a window and something on top gets somebody who looks out and waves.
 */
import { Color, Euler, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { clamp, easeOutBack } from '../../core/math.ts';
import { WHO, type Who } from '../../core/types.ts';
import { stayPut } from '../../render/bake.ts';
import { DYES } from '../../render/palette.ts';
import { bigMat, instances, toyMat } from '../../render/toy.ts';
import { note } from '../../sound/sound.ts';
import { ink } from '../../toys/build/shared.ts';
import type { Island } from '../../island.ts';
import { num, type City, type Part } from './city.ts';
import { LOT } from './land.ts';
import { KINDS, PANES, TENANT, pane, piece, type Kind } from './pieces.ts';

export interface Piece {
  kind: Kind;
  /** The leftmost plot it stands on. */
  plot: number;
  /** Height of its foot over the pavement. */
  y: number;
  tint: number;
  /** 0 none yet, 1 a window, 2 a window with curtains. */
  pane: number;
  painted: boolean;
  /** 0..1 while it pops: a new window, a colour, a landing. */
  pop: number;
}

export const TINTS = [0xffd3b0, 0xbfe3f7, 0xffc7d6, 0xfff0b8, 0xcdf0d6, 0xdccffa, 0xffb9a6] as const;
/** Nothing is built higher than this. */
export const TOP_Y = 8.9;
const MOST = 44;
/** z of the fronts. */
const FRONT = LOT.z + 0.95;

const m = new Matrix4(), q = new Quaternion(), e = new Euler(), p = new Vector3(), s = new Vector3(), c = new Color();

export const plotX = (i: number): number => LOT.x + (i - (LOT.plots - 1) / 2) * LOT.step;
/** The plot under an x, also outside: -1 and less, or 7 and more. */
export const plotAt = (x: number): number => Math.round((x - LOT.x) / LOT.step + (LOT.plots - 1) / 2);

export class Site implements Part {
  readonly pieces: Piece[] = [];
  readonly y: number;
  /** Drawn from here by the crane as well: what hangs on the hook and lies on the pallets. */
  private readonly meshes: InstancedMesh[];
  private readonly counts: number[] = KINDS.map(() => 0);
  private readonly panes: InstancedMesh;
  private readonly city: City;
  /** How long each plot has had somebody living in it: they come up out of the window. */
  private readonly lives = new Float32Array(LOT.plots);
  private readonly glow: number[] = [];
  private windows = 0;

  constructor(city: City) {
    this.city = city;
    const { is } = city;
    this.y = is.ground.height(LOT.x, LOT.z);
    this.meshes = KINDS.map((_, k) => {
      const o = instances(piece(k as Kind), MOST + 10, bigMat, false);
      stayPut(o, LOT.x, 5, LOT.z, 13);
      o.name = 'piece' + k;
      is.scene.add(o);
      return o;
    });
    this.panes = instances(pane(), MOST * PANES, toyMat, false);
    stayPut(this.panes, LOT.x, 4, LOT.z, 10);
    is.scene.add(this.panes);
    this.load(is.save.get<unknown>('site', []));
    is.save.onWrite(() => is.save.set('site', this.pieces.map((o) => [o.kind, o.plot, +o.y.toFixed(2), o.tint, o.pane, o.painted ? 1 : 0])));
    for (let i = 0; i < 3; i++) this.glow.push(is.fx.addLight(plotX(1 + i * 2), this.y + 0.14, FRONT + 1.2, 2.8, 0xff9440, true, 0));

    // One place to work for each hero, always at the nearest front that still wants something.
    for (const w of WHO) {
      const thing = is.interact.add({
        id: 'front', x: 0, y: 0, z: FRONT, size: 1, reach: 3.1, rank: 1.5, on: false,
        acts: { [w]: { icon: () => (this.wants(w, thing.plot) === 'window' ? (w === 'truck' ? 'hammer' : 'sparkle') : 'brush'), run: (v: Who) => this.work(v, thing.plot) } },
      }) as ReturnType<typeof is.interact.add> & { plot: number };
      thing.plot = 0;
      this.fronts.push(thing);
    }
    // Knock on a plot and it sounds: low houses low, tall ones high.
    for (let i = 0; i < LOT.plots; i++) {
      this.walls.push(is.ground.addCollider({ id: 'plot', x: plotX(i), z: LOT.z, r: 0.95, top: 3, onBump: () => this.knock(i) }));
      this.walls[i]!.on = false;
    }
    this.measure();
    is.events.on('hello', (ev) => { if (Math.hypot(ev.x - LOT.x, ev.z - LOT.z) < 9) for (let i = 0; i < LOT.plots; i++) if (this.home(i)) is.tasks.after(0.3 + i * 0.13, () => this.knock(i)); });
  }

  private readonly fronts: (ReturnType<Island['interact']['add']> & { plot: number })[] = [];
  private readonly walls: ReturnType<Island['ground']['addCollider']>[] = [];

  /** Whatever comes back from storage must still stand on something. */
  private load(v: unknown): void {
    if (!Array.isArray(v)) return;
    for (const o of v.slice(0, MOST) as unknown[]) {
      if (!Array.isArray(o)) continue;
      const kind = Math.floor(num(o[0], -1)), plot = Math.floor(num(o[1], -1));
      if (!KINDS[kind] || plot < 0 || plot + KINDS[kind]!.wide > LOT.plots) continue;
      const y = this.top(plot, KINDS[kind]!.wide);
      if (y + KINDS[kind]!.high > TOP_Y + 1) continue;
      this.pieces.push({ kind: kind as Kind, plot, y, tint: clamp(Math.floor(num(o[3], 0xffd3b0)), 0, 0xffffff), pane: clamp(Math.floor(num(o[4], 0)), 0, 2), painted: o[5] === 1, pop: 0 });
    }
  }

  // ---- Stacking ----

  /** How high it is on these plots. */
  top(plot: number, wide = 1): number {
    let y = 0;
    for (const o of this.pieces) if (o.plot < plot + wide && o.plot + KINDS[o.kind]!.wide > plot) y = Math.max(y, o.y + KINDS[o.kind]!.high);
    return y;
  }

  /** The leftmost plot a piece of this kind takes when it hangs at x. */
  under(kind: Kind, x: number): number {
    const wide = KINDS[kind]!.wide;
    return clamp(Math.round((x - LOT.x) / LOT.step + (LOT.plots - wide) / 2), 0, LOT.plots - wide);
  }

  /** Room for it there, or the nearest plot that has some; -1 when the whole site is full to the sky. */
  room(kind: Kind, plot: number): number {
    const { wide, high } = KINDS[kind]!;
    if (this.pieces.length >= MOST) return -1;
    for (let d = 0; d < LOT.plots; d++) for (const k of [plot - d, plot + d]) if (k >= 0 && k + wide <= LOT.plots && this.top(k, wide) + high <= TOP_Y) return k;
    return -1;
  }

  /** Put a piece down for good. */
  add(kind: Kind, plot: number, tint: number, who: Who | null, painted = false): Piece {
    const { is } = this.city, info = KINDS[kind]!, roof = info.cap || info.wide > 1 ? null : this.loose(plot);
    const o: Piece = { kind, plot, y: this.top(plot, info.wide), tint, pane: 0, painted, pop: 1 };
    if (roof && KINDS[roof.kind]!.cap) {
      // A house with a roof grows from inside: the roof hops up and the new floor slips in under it, so nobody who lives there has to move out.
      o.y = roof.y;
      roof.y += info.high;
      roof.pop = 1;
      this.pieces.splice(this.pieces.indexOf(roof), 0, o);
    } else this.pieces.push(o);
    const x = this.middle(o), y = this.y + o.y;
    is.fx.burst('dot', x, y + 0.1, FRONT, { n: 9, color: [0xfff3d6, 0xe6d9ea], size: 0.26, out: 2.2, up: 0.7, fall: 0.15, life: 0.6, spread: 0.8 });
    is.sound.play('boop', { x, z: LOT.z, pitch: note(Math.round(o.y / 1.4)) / note(0) });
    is.sound.play('knock', { x, z: LOT.z, pitch: 0.8 });
    this.changed();
    is.events.emit('city:piece', { plot, on: true, who });
    return o;
  }

  /** The topmost piece on a plot with nothing on it, or null. */
  loose(plot: number): Piece | null {
    let best: Piece | null = null;
    for (const o of this.pieces) if (o.plot <= plot && o.plot + KINDS[o.kind]!.wide > plot && (!best || o.y > best.y)) best = o;
    return best && this.top(best.plot, KINDS[best.kind]!.wide) <= best.y + KINDS[best.kind]!.high + 0.01 ? best : null;
  }

  take(o: Piece, who: Who | null): void {
    const i = this.pieces.indexOf(o);
    if (i < 0) return;
    this.pieces.splice(i, 1);
    this.changed();
    this.city.is.events.emit('city:piece', { plot: o.plot, on: false, who });
  }

  middle(o: Piece): number {
    return plotX(o.plot) + ((KINDS[o.kind]!.wide - 1) * LOT.step) / 2;
  }

  private changed(): void {
    this.measure();
    this.city.is.save.touch();
  }

  /** What stands on the ground is solid, an arch is not. */
  private measure(): void {
    this.windows = 0;
    for (const o of this.pieces) if (o.pane) this.windows++;
    for (let i = 0; i < LOT.plots; i++) {
      const low = this.pieces.find((o) => o.y < 0.1 && o.plot <= i && o.plot + KINDS[o.kind]!.wide > i);
      this.walls[i]!.on = !!low && !KINDS[low.kind]!.open;
      this.walls[i]!.top = Math.max(1.2, this.top(i));
    }
    this.city.is.ground.collidersChanged();
    for (let i = 0; i < 3; i++) { const l = [i * 2, i * 2 + 1, i * 2 + 2].some((k) => this.home(k)); this.city.is.fx.light(this.glow[i]!, plotX(1 + i * 2), this.y + 0.14, FRONT + 1.2, 2.8, l ? 0.6 : 0); }
  }

  // ---- Windows, colour, neighbours ----

  /** The next piece on a plot that wants a window or a colour, from the bottom up. */
  private next(plot: number, what: 'window' | 'colour'): Piece | null {
    let best: Piece | null = null;
    for (const o of this.pieces) {
      const k = KINDS[o.kind]!;
      if (o.plot > plot || o.plot + k.wide <= plot || (what === 'window' ? o.pane > 0 || !k.panes.length : o.painted)) continue;
      if (!best || o.y < best.y) best = o;
    }
    return best;
  }

  /**
   * What this hero would do at a plot: the truck builds windows first, she paints first, and whoever carries colour uses it.
   * What is unfinished always comes before painting something again, or a front would never get done.
   */
  wants(w: Who, plot: number): 'window' | 'colour' | null {
    const win = this.next(plot, 'window') !== null, col = this.next(plot, 'colour') !== null, inked = ink[w].left > 0;
    if (col && (inked || w === 'unicorn')) return 'colour';
    if (win) return 'window';
    return col || ((inked || w === 'unicorn') && this.top(plot) > 0) ? 'colour' : null;
  }

  /** Is there a window still to be put in? */
  bare(plot: number): boolean {
    return this.next(plot, 'window') !== null;
  }

  private round = 0;

  /** One press at a plot. False when there is nothing to do. */
  work(w: Who, plot: number): boolean {
    const { is } = this.city, what = this.wants(w, plot), h = is.heroes[w];
    if (!what) return false;
    const col = this.pieces.filter((k) => k.plot <= plot && k.plot + KINDS[k.kind]!.wide > plot).sort((a, b) => a.y - b.y);
    const o = this.next(plot, what) ?? col[this.round++ % col.length]!, x = this.middle(o), y = this.y + o.y + KINDS[o.kind]!.high / 2;
    h.face(x, LOT.z, 1 / 60, 30);
    h.jolt(0.5, 0, 0.6);
    o.pop = 1;
    if (what === 'window') {
      o.pane = w === 'truck' ? 1 : 2;
      is.sound.play('knock', { x, z: LOT.z, pitch: 1.5 });
      is.tasks.after(0.13, () => is.sound.play('knock', { x, z: LOT.z, pitch: 1.8 }));
      is.fx.burst('star', x, y, FRONT + 0.2, { n: 7, color: [0xffe28a, 0xffffff], size: 0.17, out: 1.5, up: 1.6, fall: 0.6, life: 0.6 });
    } else {
      o.painted = true;
      o.tint = ink[w].left > 0 ? ink[w].hex : DYES[is.rng.int(0, DYES.length - 1)]!.hex;
      is.sound.play('squelch', { x, z: LOT.z, pitch: 1.2 });
      is.fx.burst('dot', x, y, FRONT + 0.2, { n: 9, color: o.tint, size: 0.22, out: 2, up: 1.8, fall: 0.8, life: 0.7 });
    }
    is.sound.play('plip', { x, z: LOT.z, pitch: note(Math.round(o.y / 1.4) + 4) / note(0) });
    const before = this.lives[plot]!;
    this.changed();
    if (this.home(plot) && before <= 0) this.welcome(plot);
    return true;
  }

  /** Somebody can live here: a window and a roof, wherever in the pile. */
  home(plot: number): boolean {
    let window = false, roof = false;
    for (let i = 0; i < this.pieces.length; i++) {
      const o = this.pieces[i]!;
      if (o.plot !== plot) continue;
      window ||= o.pane > 0;
      roof ||= KINDS[o.kind]!.cap;
    }
    return window && roof;
  }

  get homes(): number {
    let n = 0;
    for (let i = 0; i < LOT.plots; i++) if (this.home(i)) n++;
    return n;
  }

  private welcome(plot: number): void {
    const { is } = this.city, x = plotX(plot);
    is.fx.burst('heart', x, this.y + this.top(plot), FRONT, { n: 9, color: [0xff9fc4, 0xffc7d6], size: 0.26, out: 1.8, up: 2, fall: 0.1, life: 1.4 });
    is.sound.play('chime', { x, z: LOT.z, gain: 0.7 });
  }

  knock(i: number): void {
    const { is } = this.city, x = plotX(i), t = this.top(i);
    for (const o of this.pieces) if (o.plot <= i && o.plot + KINDS[o.kind]!.wide > i) o.pop = Math.max(o.pop, 0.6);
    is.sound.play(this.pieces.some((o) => o.kind === 7 && o.plot === i) ? 'tram' : 'boop', { x, z: LOT.z, pitch: note(Math.round(t / 1.3)) / note(0) });
    if (this.home(i)) is.fx.burst('heart', x, this.y + t * 0.7, FRONT + 0.3, { n: 2, color: 0xff9fc4, size: 0.2, out: 0.6, up: 1.6, fall: 0, life: 1 });
  }

  /** The nearest plot in front of a hero that wants something of it, or -1. */
  nearest(w: Who, x: number, z: number): number {
    if (Math.abs(z - FRONT) > 4 || z < LOT.z) return -1;
    let best = -1, bd = 3;
    for (let i = 0; i < LOT.plots; i++) { const d = Math.abs(plotX(i) - x); if (d < bd && this.wants(w, i)) { bd = d; best = i; } }
    return best;
  }

  // ---- Every step, every picture ----

  private look = 0;
  update(dt: number): void {
    const { is } = this.city;
    this.look -= dt;
    if (this.look <= 0) {
      this.look = 0.15;
      for (let i = 0; i < 2; i++) {
        const w = WHO[i]!, h = is.heroes[w], t = this.fronts[i]!, n = h.carried ? -1 : this.nearest(w, h.pos.x, h.pos.z);
        t.on = n >= 0;
        if (n < 0) continue;
        t.plot = n;
        t.x = plotX(n);
        t.y = this.y + Math.min(2, this.top(n) / 2);
      }
    }
    for (let i = 0; i < this.pieces.length; i++) { const o = this.pieces[i]!; if (o.pop > 0) o.pop = Math.max(0, o.pop - dt * 1.6); }
    for (let i = 0; i < LOT.plots; i++) this.lives[i] = clamp(this.lives[i]! + (this.home(i) ? dt : -dt * 2), 0, 1.5);
  }

  /** Begin a picture; then anybody may add() pieces; then finish. */
  begin(): void {
    this.counts.fill(0);
    let n = 0;
    for (let i = 0; i < this.pieces.length; i++) {
      const o = this.pieces[i]!, k = KINDS[o.kind]!, x = this.middle(o), pop = Math.sin(o.pop * 9) * o.pop * 0.07;
      this.stamp(o.kind, o.tint, x, this.y + o.y, LOT.z, 0, 0, 0, 1 + pop, 1 - pop);
      if (!o.pane) continue;
      const a = o.pop > 0 ? easeOutBack(clamp((1 - o.pop) * 3, 0, 1)) : 1;
      for (const [px, py, size] of k.panes) {
        this.panes.setColorAt(n, c.set(o.pane === 2 ? 0xffb3cf : 0xfff6e4));
        this.panes.setMatrixAt(n++, m.compose(p.set(x + px, this.y + o.y + py, LOT.z + 0.96), q.identity(), s.setScalar(Math.max(0.01, a) * size)));
      }
    }
    this.panes.count = n;
    const t = this.city.is.time;
    for (let i = 0; i < LOT.plots; i++) {
      if (this.lives[i]! <= 0) continue;
      let at: Piece | null = null;
      for (let k = 0; k < this.pieces.length; k++) { const o = this.pieces[k]!; if (o.pane && o.plot <= i && o.plot + KINDS[o.kind]!.wide > i && KINDS[o.kind]!.panes.length && (!at || o.y > at.y)) at = o; }
      if (!at || at.plot !== i) continue;
      const a = clamp(this.lives[i]!, 0, 1), pn = KINDS[at.kind]!.panes[0]!;
      this.face(TENANT[i % TENANT.length]!, this.middle(at) + pn[0], this.y + at.y + pn[1] - 0.12 - (1 - a) * 0.4 + Math.abs(Math.sin(t * 1.6 + i)) * 0.05, LOT.z + 1.02, 0.4 + a * 0.6, Math.sin(t * 0.8 + i) * 0.4);
    }
  }

  /** One piece somewhere, turned a little: also for the hook and the pallets. */
  stamp(kind: Kind, tint: number, x: number, y: number, z: number, rx: number, ry: number, rz: number, wide = 1, high = 1): void {
    const o = this.meshes[kind]!, n = this.counts[kind]!;
    if (n >= MOST + 10) return;
    q.setFromEuler(e.set(rx, ry, rz));
    o.setColorAt(n, c.set(tint));
    o.setMatrixAt(n, m.compose(p.set(x, y, z), q, s.set(wide, high, wide)));
    const k = KINDS[kind]!;
    // The buried treasures need no shadow.
    if (y > this.y - 0.4) this.city.casters.put(0, x, y + (k.high * high) / 2, z, (k.wide > 1 ? 5.2 : 1.6) * wide, k.high * high * (k.cap ? 0.7 : 0.94), (k.wide > 1 ? 0.8 : 1.6) * wide, ry);
    this.counts[kind]!++;
  }

  /** Somebody small and round, who looks out of a window or sits in the big wheel. */
  face(tint: number, x: number, y: number, z: number, size: number, turned = 0): void {
    const { balls } = this.city, r = 0.24 * size, eye = 0.045 * size;
    balls.put(tint, x, y, z, r, r, r);
    for (let k = -1; k < 2; k += 2) {
      const a = turned + k * 0.42;
      balls.put(tint, x + k * r * 0.66, y + r * 0.92, z, r * 0.38, r * 0.38, r * 0.3);
      balls.put(0x4a4060, x + Math.sin(a) * r * 0.95, y + r * 0.14, z + Math.cos(a) * r * 0.95, eye, eye * 1.25, eye);
    }
    balls.put(0xff9fb0, x + Math.sin(turned) * r, y - r * 0.2, z + Math.cos(turned) * r, eye, eye * 0.8, eye);
  }

  /** While pieces are shown away from the building ground (on the float), they are always drawn. */
  roam(on: boolean): void {
    for (const o of this.meshes) o.frustumCulled = !on;
  }

  finish(): void {
    for (let k = 0; k < this.meshes.length; k++) { const o = this.meshes[k]!; o.count = this.counts[k]!; o.visible = o.count > 0; if (o.count) o.instanceMatrix.needsUpdate = o.instanceColor!.needsUpdate = true; }
    const o = this.panes;
    o.visible = o.count > 0;
    if (o.count) o.instanceMatrix.needsUpdate = o.instanceColor!.needsUpdate = true;
  }

  get panesUp(): number {
    return this.windows;
  }

  /** The highest house. */
  get highest(): number {
    let y = 0;
    for (let i = 0; i < LOT.plots; i++) y = Math.max(y, this.top(i));
    return y;
  }

  state(): unknown {
    return { pieces: this.pieces.length, highest: +this.highest.toFixed(1), windows: this.windows, painted: this.pieces.filter((o) => o.painted).length, homes: this.homes };
  }
}

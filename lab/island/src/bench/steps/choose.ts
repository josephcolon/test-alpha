/**
 * Carrying and choosing: take a thing from the tray and bring it to its place.
 * A tap sends it there by itself, a drag may be let go anywhere and it still
 * finds its place, and tapping the empty place fetches the next thing.
 * The same step does wheels on hubs, cloth on a dress, beads on a string and
 * colour in a pot; `put` is what makes the difference.
 */
import { Group, Mesh, Object3D, Quaternion, Vector3 } from 'three';
import { easeInOut } from '../../core/math.ts';
import type { Bench } from '../bench.ts';
import type { TrayItem, TraySpec } from '../tray.ts';
import type { Finger, Half, Hint, Holdable, Shot, Step, StepDef, V3 } from '../types.ts';

export interface PlaceSpec {
  id: string;
  on: Object3D;
  at: V3;
  r: number;
  half?: Half;
  /** Only these fit here; anything when left out. */ takes?: (item: string) => boolean;
}
/** What each place holds: by group, so a dress can have a fabric AND a colour. The group of an item is the word before its colon. */
export type Chosen = Record<string, Record<string, string>>;
export interface FitOpts {
  id: string;
  icon: string;
  shot: Shot;
  items(): TraySpec[];
  places(): PlaceSpec[];
  /** Each thing exists once and is used up (engine parts). Otherwise the tray never runs out and choices can be changed. */
  once?: boolean;
  /** Show the thing in its place. `instant` when a draft is shown. */
  put(place: PlaceSpec, item: string, instant: boolean): void;
  /** `auto` when it is over once every place is filled, `tick` for free choosing. By default `once` things are `auto`. */
  end?: 'auto' | 'tick';
  /** Size of the flying thing on arrival, 1 = as built. 0 lets it melt in. */ arrive?: number;
  /** Which way it stands when it arrives: as the place stands, turned by this. */ stand?: V3;
  sound?: string;
  /** The tick waits until every place has something (wheels!). */ all?: boolean;
  enter?(instant: boolean): void;
  exit?(instant: boolean): void;
  update?(dt: number): void;
}
const groupOf = (id: string): string => {
  const i = id.indexOf(':');
  return i < 0 ? '' : id.slice(0, i);
};
const p0 = new Vector3(),
  scr = { x: 0, y: 0 };

export class FitStep implements Step, Holdable {
  readonly end: 'auto' | 'tick';
  readonly b: Bench;
  readonly o: FitOpts;
  places: PlaceSpec[] = [];
  chosen: Chosen = {};
  private flying = 0;
  private readonly coming = new Map<string, number>();
  private lastPlace: (PlaceSpec | null)[] = [null, null];
  private readonly held = new Map<Finger, TrayItem>();
  private wait = [0, 0];
  private count = 0;
  /** Where both children may put the same kind of thing: whose is there now. */
  private readonly whose = new Map<string, Half>();
  constructor(b: Bench, o: FitOpts) {
    this.b = b;
    this.o = o;
    this.end = o.end ?? (o.once ? 'auto' : 'tick');
    this.places = o.places();
    const s = b.store[o.id];
    if (s && typeof s === 'object' && !Array.isArray(s)) this.chosen = s as Chosen;
    this.chosen = this.clean(this.chosen);
  }
  /** Keep only what still makes sense: a draft may be old. */
  private clean(c: Chosen): Chosen {
    const out: Chosen = {},
      ids = this.o.items().map((i) => i.id);
    for (const p of this.places) {
      const h = c[p.id];
      if (h && typeof h === 'object')
        for (const [g, v] of Object.entries(h)) if (ids.includes(v)) (out[p.id] ??= {})[g] = v;
    }
    return out;
  }
  enter(): void {
    const c = Math.cos(this.o.shot.yaw),
      d = -Math.sin(this.o.shot.yaw),
      at = this.o.shot.at;
    if (this.b.players === 2 && this.places.length > 1) {
      // As many for the one as for the other, from the left and from the right; an odd one lies with whoever is nearer.
      const row = this.places
        .filter((p) => p.half === undefined)
        .map((p) => {
          this.where(p, p0);
          return { p, x: (p0.x - at[0]) * c + (p0.z - at[2]) * d };
        })
        .sort((q, r) => q.x - r.x);
      const n = Math.floor(row.length / 2);
      row.forEach(({ p, x }, i) => (p.half = i < n ? 0 : i >= row.length - n ? 1 : x > 0 ? 1 : 0));
    }
    this.b.tray.show(this.o.items(), !this.o.once);
    this.o.enter?.(false);
    for (const [pl, h] of Object.entries(this.chosen)) {
      const p = this.places.find((q) => q.id === pl);
      if (p)
        for (const v of Object.values(h)) {
          this.o.put(p, v, true);
          if (this.o.once) {
            const it = this.b.tray.items.find((i) => i.id === v);
            if (it) it.gone = true;
          }
        }
    }
    this.mark();
  }
  exit(): void {
    for (const [f, it] of this.held) {
      it.held = null;
      f.hold = null;
    }
    this.held.clear();
    this.o.exit?.(false);
  }
  private where(p: PlaceSpec, out: Vector3): Vector3 {
    p.on.updateWorldMatrix(true, false);
    return p.on.localToWorld(out.set(p.at[0], p.at[1], p.at[2]));
  }
  private filled(p: PlaceSpec): boolean {
    return !!this.chosen[p.id] || (this.coming.get(p.id) ?? 0) > 0;
  }
  complete(): boolean {
    if (this.flying) return false;
    for (const p of this.places) if (!this.chosen[p.id]) return false;
    return true;
  }
  ready(): boolean {
    if (this.flying) return false;
    if (this.o.once || this.o.all) return this.complete();
    for (const p of this.places) if (this.chosen[p.id]) return true;
    return false;
  }
  private mark(): void {
    if (this.o.once) return;
    for (const it of this.b.tray.items) {
      let on = false;
      for (const h of Object.values(this.chosen)) if (h[groupOf(it.id)] === it.id) on = true;
      it.picked = on;
    }
  }

  // ---- Hands ----
  grab(f: Finger): Holdable | null {
    const it = this.b.tray.hit(f);
    if (it) {
      it.held = f;
      this.held.set(f, it);
      this.b.sfx('pick');
      return this;
    }
    const p = this.near(f.x, f.y, null, 130, f.half);
    if (!p) return null;
    const next = this.nextItem(f.half, p);
    if (!next || this.theirs(p, next.id, f.half)) return null;
    this.b.sfx('pick');
    this.send(next, p);
    return tapOnly;
  }
  up(f: Finger): void {
    const it = this.held.get(f);
    this.held.delete(f);
    if (!it) return;
    it.held = null;
    // Let go right at a place: there. Anywhere else: an empty place first, so short flicks never swap
    // the same wheel for ever (big wheels hang close to the tray).
    const far = Math.hypot(f.x - f.x0, f.y - f.y0) > 90;
    const p = (far ? this.near(f.x, f.y - 30, it.id, 70, f.half) : null) ?? this.target(it, f.half);
    if (p) this.send(it, p);
    else it.wobble = 1;
  }
  /** What the other child put there stays there, whatever this one touches. */
  private theirs(p: PlaceSpec, item: string | null, half: Half): boolean {
    if (this.b.players === 1 || this.o.once) return false;
    if (p.half !== undefined) return p.half !== half && this.filled(p);
    return item !== null && (this.whose.get(p.id + ' ' + groupOf(item)) ?? half) !== half;
  }
  private near(x: number, y: number, item: string | null, reach: number, half?: Half): PlaceSpec | null {
    let best: PlaceSpec | null = null,
      d = reach;
    for (const p of this.places) {
      if (item && p.takes && !p.takes(item)) continue;
      if ((this.o.once && this.filled(p)) || (half !== undefined && this.theirs(p, item, half))) continue;
      if (
        half !== undefined &&
        this.b.players === 2 &&
        p.half !== undefined &&
        p.half !== half &&
        this.openOn(half, item)
      )
        continue;
      this.where(p, p0);
      this.b.toScreen(p0, scr);
      const e = Math.max(0, Math.hypot(scr.x - x, scr.y - y) - p.r * this.b.pxAt(p0));
      if (e < d || (e === d && best && this.filled(best) && !this.filled(p))) {
        d = e;
        best = p;
      }
    }
    return best;
  }
  private openOn(half: Half, item: string | null): boolean {
    for (const p of this.places)
      if ((p.half ?? half) === half && !(this.o.once && this.filled(p)) && (!item || !p.takes || p.takes(item)))
        return true;
    return false;
  }
  /** Where a tapped thing goes: an empty place on this side, then one's own places in turn: what lies on the friend's side is the friend's. */
  private target(it: TrayItem, half: Half): PlaceSpec | null {
    const fits = (p: PlaceSpec): boolean => !p.takes || p.takes(it.id);
    let any: PlaceSpec | null = null;
    for (const p of this.places)
      if (fits(p) && !this.filled(p)) {
        if ((p.half ?? half) === half || this.b.players === 1) return p;
        any ??= p; // only where each thing exists once
      }
    if (this.o.once) return any;
    const mine = this.places.filter((p) => fits(p) && (this.b.players === 1 || (p.half ?? half) === half) && !this.theirs(p, it.id, half));
    if (!mine.length) return any;
    const last = this.lastPlace[half];
    const same =
      mine.find((p) => this.chosen[p.id]?.[groupOf(it.id)] !== it.id && p !== last) ??
      mine[(mine.indexOf(last!) + 1) % mine.length]!;
    return same;
  }
  private nextItem(half: Half, p: PlaceSpec): TrayItem | null {
    const now = this.chosen[p.id];
    let first: TrayItem | null = null,
      after = false;
    for (const it of this.b.tray.items) {
      if (it.gone || it.held || (this.b.players === 2 && it.half !== half) || (p.takes && !p.takes(it.id))) continue;
      first ??= it;
      if (this.o.once || after) return it;
      if (now?.[groupOf(it.id)] === it.id) after = true;
    }
    return first;
  }
  /** Two children, one thing in the middle: the other one's cloth is on it, but this one's colour is not. */
  private missing(half: Half, p: PlaceSpec): TrayItem | null {
    if (this.b.players === 1 || this.o.once || p.half !== undefined) return null;
    const now = this.chosen[p.id];
    for (const it of this.b.tray.items) if (it.half === half && !now?.[groupOf(it.id)] && (!p.takes || p.takes(it.id))) return it;
    return null;
  }
  idle(half: Half): boolean {
    let open = false;
    for (const p of this.places) {
      if ((p.half ?? half) !== half) continue;
      if (!this.filled(p)) open ||= !!this.nextItem(half, p);
      else if (p.half !== undefined) return false; // something of its own is there
      else open ||= !!this.missing(half, p);
    }
    return open;
  }
  /** The thing flies to its place in a soft arc, lands with weight, and is there. */
  send(it: TrayItem, p: PlaceSpec): void {
    if (this.o.once) {
      if (it.gone) return;
      it.gone = true;
    }
    const b = this.b,
      fly = new Group(),
      copy = it.obj.clone();
    copy.traverse((o) => {
      o.userData.shared = true;
      o.renderOrder = 6;
    });
    copy.position.set(0, 0, 0);
    copy.rotation.set(0, 0, 0);
    copy.scale.setScalar(1);
    fly.add(copy);
    const from = new Vector3(),
      q0 = new Quaternion(),
      to = new Vector3(),
      q1 = new Quaternion(),
      s0 = b.tray.world(it, from, q0),
      s1 = Math.max(0.001, this.o.arrive ?? 1);
    b.scene.add(fly);
    this.flying++;
    if (b.players === 2 && p.half === undefined) this.whose.set(p.id + ' ' + groupOf(it.id), it.half);
    this.coming.set(p.id, (this.coming.get(p.id) ?? 0) + 1);
    it.pop = this.o.once ? it.pop : -0.15;
    const st = this.o.stand ?? [0, 0, 0],
      turnBy = new Object3D();
    turnBy.rotation.set(st[0], st[1], st[2]);
    b.host.sound.play('whoosh', { gain: 0.25, pitch: 1.6 });
    let last = 0;
    b.tween(
      0.44,
      (k) => {
        last = k;
        const e = easeInOut(k);
        this.where(p, to);
        p.on.getWorldQuaternion(q1).multiply(turnBy.quaternion);
        fly.position.lerpVectors(from, to, e);
        fly.position.y += Math.sin(e * Math.PI) * 0.35;
        b.cam.getWorldDirection(p0);
        fly.position.addScaledVector(p0, -Math.sin(e * Math.PI) * 0.4);
        fly.quaternion.slerpQuaternions(q0, q1, e);
        fly.scale.setScalar(s0 + (s1 - s0) * e);
      },
      () => {
        b.scene.remove(fly);
        this.flying--;
        this.coming.set(p.id, Math.max(0, (this.coming.get(p.id) ?? 1) - 1));
        (this.chosen[p.id] ??= {})[groupOf(it.id)] = it.id;
        b.store[this.o.id] = this.chosen;
        this.lastPlace[it.half] = p;
        this.o.put(p, it.id, false);
        this.mark();
        b.sfx(this.o.sound ?? 'seat');
        this.where(p, to);
        b.fx.dot(to, {
          n: 7,
          color: 0xfff6e4,
          size: p.r * 0.16,
          out: p.r * 3,
          up: 0.5,
          fall: 0.1,
          life: 0.4,
          spread: p.r * 0.6,
        });
        b.fx.star(to, { n: 4, size: 0.045, out: 0.6, up: 0.9 });
        if (this.o.once) b.noteUp(this.count++);
        void last;
      },
    );
  }
  update(dt: number): void {
    this.o.update?.(dt);
  }
  hint(half: Half, out: Hint): boolean {
    if (this.flying) return false;
    const strict = this.b.players === 2 && this.openOn(half, null); // own places first; when they are full, lend a hand on the other side
    for (const p of this.places) {
      if (strict && (p.half ?? half) !== half) continue;
      const it = this.filled(p) ? this.missing(half, p) : this.nextItem(half, p);
      if (!it) continue;
      this.where(p, p0);
      this.b.toScreen(p0, scr);
      out.motion = 'carry';
      out.x = it.hx;
      out.y = it.hy;
      out.tx = scr.x;
      out.ty = scr.y;
      out.gx = p0.x;
      out.gy = p0.y;
      out.gz = p0.z;
      out.size = p.r * 1.1;
      out.tray = true;
      if (Math.floor(this.b.time * 1.2) % 3 === 0) it.wobble = Math.max(it.wobble, 0.2);
      return true;
    }
    return false;
  }
  /**
   * The friend fetches parts that only have to go to their places. What a child may choose, nobody
   * else chooses: there the things only dance a little, however long it takes. Once something is
   * chosen, the friend brings more of the same for the places that are still empty.
   */
  help(half: Half, dt: number): void {
    this.wait[half]! += dt;
    if (this.wait[half]! < 0.8) return;
    this.wait[half] = -1.6;
    if (!this.o.once || this.b.tray.items.length > this.places.length) {
      this.offerMore(half);
      return;
    }
    const strict = this.b.players === 2 && this.openOn(half, null);
    for (const p of this.places)
      if (!this.filled(p) && (!strict || (p.half ?? half) === half)) {
        const it = this.nextItem(half, p);
        if (it) {
          this.send(it, p);
          return;
        }
      }
  }
  private offerMore(half: Half): void {
    const { items } = this.b.tray, done = this.places.find((p) => this.chosen[p.id] && (this.b.players === 1 || (p.half ?? half) === half));
    if (done && this.o.all)
      for (const p of this.places) {
        if (this.filled(p) || (this.b.players === 2 && (p.half ?? half) !== half)) continue;
        for (const id of Object.values(this.chosen[done.id]!)) {
          const it = items.find((i) => i.id === id);
          if (it && (!p.takes || p.takes(id))) this.send(it, p);
        }
        return;
      }
    for (const it of items) if (this.b.players === 1 || it.half === half) it.wobble = Math.max(it.wobble, 0.5);
  }
  settle(): void {
    this.o.enter?.(true);
    const items = this.o.items().map((i) => i.id),
      used = new Set<string>();
    for (const h of Object.values(this.chosen)) for (const v of Object.values(h)) used.add(v);
    for (const p of this.places) {
      const h = this.chosen[p.id];
      if (h) for (const v of Object.values(h)) this.o.put(p, v, true);
      else if (this.o.once || this.o.all) {
        const v = items.find((i) => !used.has(i) && (!p.takes || p.takes(i)));
        if (v) {
          used.add(v);
          (this.chosen[p.id] ??= {})[groupOf(v)] = v;
          this.o.put(p, v, true);
        }
      }
    }
    this.b.store[this.o.id] = this.chosen;
    this.o.exit?.(true);
  }
}
/** A finger that has already done its work by coming down. */
const tapOnly: Holdable = {};
export const fit = (b: Bench, o: FitOpts): StepDef => ({
  id: o.id,
  icon: o.icon,
  shot: o.shot,
  make: () => new FitStep(b, o),
});

/** One thing in many versions: a hat, a hem, a style. One place, change as often as you like. */
export interface PickOpts extends Omit<FitOpts, 'places' | 'put' | 'once'> {
  on: Object3D;
  at: V3;
  r?: number;
  show(item: string, instant: boolean): void;
}
export const pick = (b: Bench, o: PickOpts): StepDef =>
  fit(b, {
    arrive: 0.02,
    ...o,
    end: o.end ?? 'tick',
    places: () => [{ id: 'it', on: o.on, at: o.at, r: o.r ?? 0.6 }],
    put: (_p, i, instant) => o.show(i, instant),
  });
export const meshItem = (m: Mesh, size: number, id: string, more: Partial<TraySpec> = {}): TraySpec => ({
  id,
  obj: m,
  size,
  ...more,
});

/**
 * The workshop: a cosy room seen from close by, a thing in the making, and a
 * row of steps worked by hand. It owns its scene, camera, lights, fingers,
 * hints and drafts; what happens in a step lives in steps/, what is made in
 * projects/. The game talks to it through BenchHost only.
 */
import {
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  Object3D,
  PerspectiveCamera,
  Plane,
  Quaternion,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  type Material,
} from 'three';
import { clamp, damp, easeInOut } from '../core/math.ts';
import { Rng } from '../core/rng.ts';
import { other, type Who } from '../core/types.ts';
import { shades, shared } from '../render/toy.ts';
import { BenchFx } from './fx.ts';
import { Friend } from './friend.ts';
import { Overlay, type Insets } from './overlay.ts';
import { buildRoom, type Room } from './rooms.ts';
import { defineSounds, rowPitch } from './sounds.ts';
import { ToolHand } from './tools.ts';
import { Tray } from './tray.ts';
import type { BenchHost, Finger, Half, Hint, Holdable, OpenOpts, Project, ProjectDef, Shot, Step } from './types.ts';

interface Tween {
  t: number;
  sec: number;
  run: (k: number) => void;
  end: (() => void) | undefined;
  on: boolean;
}
interface Draft {
  v: 1;
  seed: number;
  level: number;
  i: number;
  store: Record<string, unknown>;
  half: unknown;
}
/** The ring that says "here" wears its child's colour, as the trail outside does. */
const HUE: Readonly<Record<Who, number>> = { truck: 0xffb020, unicorn: 0xff6fb0 };
const newHint = (): Hint => ({ motion: 'tap', x: 0, y: 0, tx: 0, ty: 0, gx: 0, gy: 0, gz: 0, size: 0.3, tray: false });
const v = new Vector3(),
  v2 = new Vector3(),
  ndc = new Vector2(),
  plane = new Plane(),
  skyWas = new Color(),
  low = new Vector3();
/** A child whose side has been still for so long does not mind leaving. */
const STILL = 5;
/**
 * Seconds of quiet before the next thing glows, a hand shows how, the green tick calls (after
 * free making), and the friend lends a hand. A new step does not wait: its first thing glows
 * with it, and the hand is there after START.
 */
export const PATIENCE = { glow: 0.7, hand: 1.6, tick: 0.8, pass: 3.5, friend: 11, share: 27 } as const;
const START = 0.8;

export class Bench {
  readonly scene = new Scene();
  readonly cam = new PerspectiveCamera(30, 2, 0.9, 60);
  /** Put the thing in the making here. */
  readonly table = new Group();
  readonly host: BenchHost;
  readonly players: 1 | 2;
  readonly sides: readonly [Who, Who];
  readonly solo: Who;
  readonly level: number;
  readonly seed: number;
  readonly def: ProjectDef;
  readonly rng: Rng;
  readonly fx: BenchFx;
  readonly tray: Tray;
  readonly tools: readonly [ToolHand, ToolHand];
  readonly friend: Friend | null;
  readonly room: Room;
  /** What was chosen so far, by step id: goes into the draft. Plain JSON only. */
  store: Record<string, unknown> = {};
  w = 1;
  h = 1;
  time = 0;
  reduced: boolean;
  /** `arrive`, `work`, `next` (between two steps), `depart` or `over`. */
  phase: 'arrive' | 'work' | 'next' | 'depart' | 'over' = 'arrive';
  index = 0;
  step: Step | null = null;
  readonly project: Project;
  readonly fingers = new Map<number, Finger>();
  private readonly o: OpenOpts;
  private readonly ui: Overlay;
  private readonly tweens: Tween[] = [];
  private readonly ray = new Raycaster();
  private readonly sun = new DirectionalLight(0xfff0d4, 2.3);
  private readonly hemi = new HemisphereLight(0xe2efff, 0xf4d3b4, 1.38);
  private readonly aim = new Object3D();
  /** A shadowless light from the other shoulder: the soft side never turns grey. */
  private readonly fill = new DirectionalLight(0xffeede, 0.95);
  private readonly quiet = [0, 0];
  private readonly hints = [newHint(), newHint()];
  private readonly said = [false, false];
  private wait = 0;
  private readyFor = 0;
  private packed = 0;
  private readonly look = { x: 0, y: 1, z: 0, yaw: 0, pitch: 0.2, dist: 6, drop: 0 };
  private readonly goal = { x: 0, y: 1, z: 0, yaw: 0, pitch: 0.2, w: 3, h: 2 };
  private snapCam = true;
  private sheet = 1;
  private leaving = false;

  constructor(host: BenchHost, def: ProjectDef, o: OpenOpts) {
    this.host = host;
    this.def = def;
    this.o = o;
    this.players = o.players;
    this.solo = o.solo ?? def.who;
    this.reduced = host.reduced;
    const left = o.left ?? 'truck';
    this.sides = o.players === 2 ? [left, other(left)] : [this.solo, this.solo];
    const d = o.fresh ? null : this.readDraft();
    this.seed = d?.seed ?? o.seed;
    this.level = clamp(Math.round(Number(d?.level ?? o.level) || 1), 1, 5);
    this.store = d?.store ?? {};
    this.rng = new Rng(this.seed * 7919 + 17);
    defineSounds(host);
    this.scene.add(this.cam, this.table, this.hemi, this.sun, this.fill, this.aim);
    this.sun.target = this.fill.target = this.aim;
    this.light();
    this.fx = new BenchFx(this.scene, new Rng(this.seed + 5));
    this.fx.reduced = this.reduced;
    this.room = buildRoom(def.room);
    this.room.hue(0, HUE[this.sides[0]]);
    this.room.hue(1, HUE[this.sides[1]]);
    this.scene.add(this.room.root);
    this.scene.background = new Color(this.room.back);
    this.tray = new Tray(this);
    this.tools = [new ToolHand(this), new ToolHand(this)];
    this.project = def.build(this);
    const watcher = o.players === 1 ? other(this.solo) : null;
    this.friend = watcher ? new Friend(this, watcher, this.room.friend) : null;
    this.ui = new Overlay(
      host.layer,
      {
        down: (id, x, y) => this.down(id, x, y),
        move: (id, x, y) => this.move(id, x, y),
        up: (id, lost) => this.up(id, lost),
        exit: () => this.wantOut(),
        agree: () => this.leave(),
        tick: (h) => this.tick(h),
      },
      this.project.steps,
      o.players === 2,
      this.sides,
    );
    this.resize();
    if (d) this.resume(d);
    else this.arrive();
  }

  // ---- For steps and projects ----
  get insets(): Insets {
    return this.ui?.insets ?? { l: 0, r: 0, t: 0, b: 0 };
  }
  sfx(name: string, gain = 1, pitch = 1): void {
    this.host.sound.play('bench:' + name, { gain, pitch });
  }
  /** A climbing note: the i-th thing done sounds higher than the one before. */
  noteUp(i: number, gain = 0.8): void {
    this.host.sound.play('bench:note', { gain, pitch: rowPitch(i) });
  }
  tween(sec: number, run: (k: number) => void, end?: () => void): void {
    const s = this.reduced ? Math.min(sec, 0.35) : sec;
    let t = this.tweens.find((q) => !q.on);
    if (!t) {
      t = { t: 0, sec: s, run, end, on: true };
      this.tweens.push(t);
    }
    t.t = 0;
    t.sec = Math.max(0.001, s);
    t.run = run;
    t.end = end;
    t.on = true;
    run(0);
  }
  after(sec: number, fn: () => void): void {
    this.tween(sec, nothing, fn);
  }
  /** Draw `n` different things from a list, leaving out what came up lately (kept between visits). */
  vary<T extends string>(key: string, list: readonly T[], n = 1): T[] {
    const was = this.store['~' + key] as T[] | undefined;
    if (Array.isArray(was) && was.length === n && was.every((x) => list.includes(x))) return was;
    const got = this.order(key, list).slice(0, n);
    this.store['~' + key] = got;
    this.used(key, got, list.length);
    return got;
  }
  /** Like vary, for colours: each one looks clearly different from the others, so no three blues in one tray. */
  varyHues(key: string, hues: readonly { id: string; hex: number }[], n: number): string[] {
    const was = this.store['~' + key] as string[] | undefined;
    if (Array.isArray(was) && was.length === n && was.every((x) => hues.some((h) => h.id === x))) return was;
    const pool = this.order(key, hues.map((h) => h.id)), got: string[] = [];
    const rgb = (id: string): number[] => {
      const { hex } = hues.find((h) => h.id === id)!;
      return [hex >> 16, (hex >> 8) & 255, hex & 255];
    };
    const near = (id: string): number => {
      const a = rgb(id);
      return Math.min(...got.map((g) => Math.hypot(...rgb(g).map((c, i) => c - a[i]!))));
    };
    // As different as the box of colours allows: ask for less when nothing fits any more.
    for (let far = 130; got.length < n && pool.length; far -= 10) {
      for (let i = 0; i < pool.length && got.length < n; i++) if (!got.length || near(pool[i]!) >= far) got.push(...pool.splice(i--, 1));
    }
    this.store['~' + key] = got;
    this.used(key, got, hues.length);
    return got;
  }
  /** The whole list, longest not seen first, equals shuffled. Say with `used` what was taken from it. */
  order<T extends string>(key: string, list: readonly T[]): T[] {
    const late = this.lately(key),
      pool = [...list];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = this.rng.int(0, i);
      [pool[i], pool[j]] = [pool[j]!, pool[i]!];
    }
    return pool.sort((a, b) => late.indexOf(a) - late.indexOf(b)); // never drawn is -1 and comes first, then the longest ago
  }
  used(key: string, got: readonly string[], of: number): void {
    const keep = Math.max(got.length, of - 1),
      late = this.lately(key).filter((x) => !got.includes(x));
    this.host.save.set(`bench:lately:${this.def.id}:${key}`, [...late, ...got].slice(-keep));
  }
  private lately(key: string): string[] {
    const saved = this.host.save.get<unknown>(`bench:lately:${this.def.id}:${key}`, []);
    return Array.isArray(saved) ? saved.filter((x): x is string => typeof x === 'string') : [];
  }
  toScreen(p: Vector3, out: { x: number; y: number }): void {
    v.copy(p).project(this.cam);
    out.x = (v.x * 0.5 + 0.5) * this.w;
    out.y = (0.5 - v.y * 0.5) * this.h;
  }
  /** Px per world unit at a point. */
  pxAt(p: Vector3): number {
    v.copy(p).applyMatrix4(this.cam.matrixWorldInverse);
    return this.h / (2 * Math.max(0.1, -v.z) * Math.tan((this.cam.fov * Math.PI) / 360));
  }
  /** A ray through a point of the picture. Shared: use it at once. */
  rayAt(x: number, y: number): Raycaster {
    this.ray.setFromCamera(ndc.set((x / this.w) * 2 - 1, 1 - (y / this.h) * 2), this.cam);
    return this.ray;
  }
  /** Where a finger points on the plane through `through` that faces the camera. */
  facing(x: number, y: number, through: Vector3, out: Vector3): Vector3 {
    this.cam.getWorldDirection(v2);
    plane.setFromNormalAndCoplanarPoint(v2, through);
    return this.rayAt(x, y).ray.intersectPlane(plane, out) ?? out.copy(through);
  }
  /** Something useful happened on this side: the hints start over. */
  busy(half: Half): void {
    this.quiet[half] = 0;
    this.friend?.rest();
  }
  /** The free part of the picture has moved on: glide to another view. */
  view(s: Shot): void {
    const g = this.goal;
    g.x = s.at[0];
    g.y = s.at[1];
    g.z = s.at[2];
    g.yaw = s.yaw;
    g.pitch = s.pitch;
    g.w = s.w;
    g.h = s.h;
  }
  halfOf(x: number): Half {
    return this.players === 2 && x > this.w / 2 ? 1 : 0;
  }
  get halves(): number {
    return this.players;
  }

  // ---- The row of steps ----
  private get draftKey(): string {
    return `bench:draft:${this.def.id}`;
  }
  private readDraft(): Draft | null {
    const d = this.host.save.get<Partial<Draft> | null>(this.draftKey, null);
    return d &&
      d.v === 1 &&
      typeof d.seed === 'number' &&
      typeof d.i === 'number' &&
      d.store &&
      typeof d.store === 'object'
      ? (d as Draft)
      : null;
  }
  saveDraft(): void {
    if (this.phase === 'depart' || this.phase === 'over') return;
    const d: Draft = {
      v: 1,
      seed: this.seed,
      level: this.level,
      i: this.phase === 'next' ? this.index + 1 : this.index,
      store: this.store,
      half: this.phase === 'work' ? (this.step?.pack?.() ?? null) : null,
    };
    this.host.save.set(this.draftKey, JSON.parse(JSON.stringify(d)));
  }
  private arrive(): void {
    this.phase = 'arrive';
    const first = this.project.steps[0]!,
      a = this.project.arrive;
    this.view(first.shot);
    this.ui.setPlan(-1);
    this.sfx('plan');
    if (!a) {
      this.after(0.3, () => this.begin(0));
      return;
    }
    this.view({ ...first.shot, w: Math.max(4.6, first.shot.w), h: Math.max(3, first.shot.h) });
    this.tween(a.sec, a.run, () => this.begin(0));
  }
  /** Steps already done are shown as finished; the one in hand goes on where it was. An odd draft falls back to a fresh start of that step. */
  private resume(d: Draft): void {
    this.project.arrive?.run(1);
    const n = clamp(Math.floor(d.i), 0, this.project.steps.length - 1);
    for (let i = 0; i < n; i++) {
      try {
        this.project.steps[i]!.make().settle();
      } catch {
        /* an old draft may hold odd things */
      }
    }
    this.begin(n, d.half);
  }
  private begin(i: number, half: unknown = null): void {
    if (this.phase === 'over') return;
    const def = this.project.steps[i]!;
    this.index = i;
    this.phase = 'work';
    this.said[0] = this.said[1] = false;
    this.wait = 0;
    this.readyFor = 0;
    this.quiet[0] = this.quiet[1] = PATIENCE.hand - START;
    this.ui.setPlan(i);
    // Made first: a step may choose its view by what was made before.
    this.step = def.make();
    this.view(def.shot);
    this.step.enter?.();
    if (half) {
      try {
        this.step.unpack?.(half);
      } catch {
        /* go on without it */
      }
    }
    this.saveDraft();
  }
  private finish(): void {
    const s = this.step!;
    this.phase = 'next';
    for (const f of this.fingers.values()) {
      f.hold?.up?.(f, true);
      f.hold = null;
      f.live = false;
    }
    for (const t of this.tools) t.put(null);
    this.tray.hide();
    s.exit?.();
    this.step = null;
    this.ui.tick(0, false, false, false);
    this.ui.tick(1, false, false, false);
    this.ui.hand(0, null, 0);
    this.ui.hand(1, null, 0);
    this.saveDraft();
    this.sfx('done', 0.9, rowPitch(Math.min(4, this.index)));
    this.friend?.joy();
    if (this.index + 1 < this.project.steps.length) this.after(0.45, () => this.begin(this.index + 1));
    else this.after(0.35, () => this.depart());
  }
  private depart(): void {
    this.stayOn();
    this.phase = 'depart';
    const result = this.project.result(),
      d = this.project.depart;
    // Kept first, then the draft goes: a page that closes in between loses nothing.
    this.o.made?.(result);
    this.host.save.set(this.draftKey, null);
    this.ui.setPlan(this.project.steps.length);
    this.sfx('tada');
    const end = (): void => {
      this.phase = 'over';
      this.o.done(result);
    };
    if (d) this.tween(d.sec, d.run, end);
    else this.after(1.2, end);
  }
  /** Seconds since each side was last touched, and which child is asked to come along. */
  private readonly untouched = [99, 99];
  private asked: Half | null = null;
  /**
   * The big arrow. Two children leave together or not at all: whoever is still busy gets an arrow
   * too, and it goes on when that one is touched or when that side has been still for a while.
   */
  private wantOut(): void {
    const [l, r] = this.untouched as [number, number];
    // The arrow is on the left, so it is mostly the left child who touches it.
    const busy: Half | null = this.players === 1 ? null : r < STILL ? 1 : l < 0.8 ? 0 : null;
    if (busy === null || this.asked !== null) {
      if (busy === null) this.leave();
      return;
    }
    this.asked = busy;
    this.ui.askToGo(busy);
    this.sfx('pick', 1, 1.2);
  }
  /** Whoever wanted to go works on: nobody has to leave any more. */
  private stayOn(): void {
    this.asked = null;
    this.ui.askToGo(null);
  }
  /** Leaves and keeps the draft. */
  leave(): void {
    if (this.leaving || this.phase === 'over' || this.phase === 'depart') return;
    this.leaving = true;
    for (const f of this.fingers.values()) {
      f.hold?.up?.(f, true);
      f.hold = null;
    }
    this.fingers.clear();
    this.saveDraft();
    this.phase = 'over';
    this.host.sound.play('whoosh', { gain: 0.6 });
    this.o.leave();
  }
  /** The green tick. With two children the step ends when both are happy, or when the other one has been still for a while. */
  private tick(h: Half): void {
    if (this.phase !== 'work' || !this.step || !(this.step.ready?.() ?? this.step.complete())) return;
    this.host.sound.unlock();
    this.said[h] = true;
    this.sfx('pick', 1, 1.3);
    const o = h ? 0 : 1; // a friend who has not had its turn yet is waited for
    if (this.players === 1 || this.said[o] || (this.quiet[o]! > 4 && !this.step?.idle?.(o))) this.finish();
  }

  // ---- Fingers ----
  private down(id: number, x: number, y: number): void {
    this.host.sound.unlock();
    if (this.fingers.size > 14) this.fingers.clear();
    const old = this.fingers.get(id);
    if (old) this.up(id, true);
    const f: Finger = { id, half: this.halfOf(x), x, y, x0: x, y0: y, t: 0, still: 0, path: 0, live: true, hold: null };
    this.fingers.set(id, f);
    this.untouched[f.half] = 0;
    if (this.asked !== null && this.asked !== f.half) this.stayOn();
    if (this.phase !== 'work' || !this.step) {
      this.poke(f);
      return;
    }
    this.said[f.half] = false;
    f.hold = this.step.grab(f);
    if (f.hold) {
      this.busy(f.half);
      f.hold.down?.(f);
    } else {
      this.poke(f);
      this.quiet[f.half] = Math.max(this.quiet[f.half]!, PATIENCE.hand);
    }
  }
  /** Nothing to do here? It still answers: a soft puff, and the friend looks up. */
  private poke(f: Finger): void {
    this.rayAt(f.x, f.y).ray.at(2.4, v2);
    this.fx.star(v2, { n: 3, size: 0.02, out: 0.22, up: 0.22, life: 0.6, spread: 0.01 });
    this.sfx('pick', 0.4, 1.5);
    if (this.friend && this.friend.near(f.x, f.y)) this.friend.joy();
  }
  private move(id: number, x: number, y: number): void {
    const f = this.fingers.get(id);
    if (!f) return;
    const dx = x - f.x,
      dy = y - f.y,
      d = Math.hypot(dx, dy);
    if (d < 0.01) return;
    f.x = x;
    f.y = y;
    f.path += d;
    if (d > 1.2) f.still = 0;
    if (f.hold && this.phase === 'work') {
      f.hold.move?.(f, dx, dy);
      this.busy(f.half);
    } else if (!f.hold && f.live && this.phase === 'work' && this.step && f.path > 40) {
      f.hold = this.step.grab(f);
      f.path = 0;
      f.hold?.down?.(f);
    } // a swipe that comes past something takes hold of it
  }
  private up(id: number, lost: boolean): void {
    const f = this.fingers.get(id);
    if (!f) return;
    this.fingers.delete(id);
    const h = f.hold;
    f.hold = null;
    if (h && this.phase === 'work') {
      h.up?.(f, lost);
      this.busy(f.half);
    }
  }

  // ---- One step of time, one picture ----
  update(dt: number): void {
    dt = Math.min(dt, 0.1);
    const n = dt > 0.02 ? Math.ceil(dt * 60) : 1;
    for (let i = 0; i < n; i++) this.tickTime(dt / n);
  }
  private tickTime(dt: number): void {
    this.time += dt;
    this.untouched[0]! += dt;
    this.untouched[1]! += dt;
    if (this.fingers.size) for (const f of this.fingers.values()) if (f.hold) this.untouched[f.half] = 0;
    if (this.asked !== null && this.untouched[this.asked]! > STILL) this.leave();
    for (let i = 0; i < this.tweens.length; i++) {
      const t = this.tweens[i]!;
      if (!t.on) continue;
      t.t += dt;
      const k = Math.min(1, t.t / t.sec);
      t.run(k);
      if (k >= 1) {
        t.on = false;
        t.end?.();
      }
    }
    const s = this.step;
    if (s && this.phase === 'work') {
      if (this.fingers.size) for (const f of this.fingers.values()) {
        f.t += dt;
        f.still += dt;
        if (f.hold) {
          f.hold.stay?.(f, dt);
          this.quiet[f.half] = 0;
        }
      }
      s.update?.(dt);
      this.guide(s, dt);
      if (this.phase === 'work' && s.end === 'auto') {
        this.wait = s.complete() ? this.wait + dt : 0;
        if (this.wait > 0.5) this.finish();
      }
      this.packed += dt;
      if (this.packed > 1.5) {
        this.packed = 0;
        this.saveDraft();
      }
    }
    this.project.update?.(dt);
    this.tray.update(dt);
    this.tools[0].update(dt);
    this.tools[1].update(dt);
    this.friend?.update(dt);
    this.fx.update(dt, this.cam);
    this.moveCam(dt);
    if (this.sheet > 0) {
      this.sheet = Math.max(0, this.sheet - dt * 2.6);
      this.ui.sheet.style.opacity = easeInOut(this.sheet).toFixed(3);
    }
  }
  /** Glow, then a hand, then the friend: each side of the picture has its own patience. */
  private guide(s: Step, dt: number): void {
    const free = s.end === 'tick',
      ready = free && (s.ready?.() ?? s.complete()),
      two = this.players === 2,
      some = this.some;
    // A child who has not had a turn yet is shown the work; the others are shown the tick.
    for (let h = 0 as Half; h < this.halves; h++) some[h] = (!ready || (two && !!s.idle?.(h) && !this.said[h])) && s.hint(h, this.hints[h]!);
    if (two && some[0] && some[1]) this.beside(this.hints[0]!, this.hints[1]!);
    this.readyFor = ready ? this.readyFor + dt : 0;
    for (let i = 0; i < this.halves; i++) {
      const h = i as Half,
        hint = this.hints[h]!,
        q = (this.quiet[h] = this.quiet[h]! + dt),
        here = some[h]!;
      const ui = this.players === 1 ? 1 : h;
      this.ui.tick(ui, ready, this.said[h]!, !here && (q > PATIENCE.tick || (two && this.said[h ? 0 : 1]!)));
      if (here && q > PATIENCE.glow) {
        this.glow(hint, h);
      } else this.room.halo(h, null, 0, this.cam);
      if (here && q > PATIENCE.hand) this.ui.hand(h, hint, q - PATIENCE.hand);
      else if (ready && !this.said[h] && (q > PATIENCE.pass || (this.players === 2 && this.said[h ? 0 : 1] && q > 1))) {
        const p = this.ui.tickAt(ui);
        hint.motion = 'tap';
        hint.x = p.x;
        hint.y = p.y;
        this.ui.hand(h, hint, q);
      } else this.ui.hand(h, null, 0);
      // Nobody else finishes what a child is busy with, nor chooses for a child whose friend is at work.
      if (q > PATIENCE.friend && here && !ready && !(two && !hint.tray && this.near && this.quiet[h ? 0 : 1]! < PATIENCE.friend)) {
        s.help(h, dt);
        this.friend?.lend(hint, dt);
        if (q > PATIENCE.friend + 2.2) this.quiet[h] = PATIENCE.hand + 1;
      }
      // Free making never traps anybody: after a long quiet the bench goes on by itself.
      if (ready && q > PATIENCE.friend + PATIENCE.share && this.phase === 'work') {
        this.said[h] = true;
        if (this.players === 1 || this.quiet[h ? 0 : 1]! > 4) {
          this.finish();
          return;
        }
      }
      // One is done and the other sits still: it waits a while, longer when that child has not had its turn yet.
      const alone = (this.alone[h] = this.said[h ? 0 : 1] ? Math.min(this.alone[h]! + dt, q) : 0);
      if (ready && two && alone > (here ? 10 : 6) && this.phase === 'work') {
        this.finish();
        return;
      }
    }
  }
  private readonly some = [false, false];
  /** Seconds that this child has sat still since the other one was done. */
  private readonly alone = [0, 0];
  private near = false;
  /** Two hands for one and the same thing stand side by side, each on its child's side. */
  private beside(a: Hint, b: Hint): void {
    if (a.tray && b.tray && Math.hypot(a.tx - b.tx, a.ty - b.ty) < HANDS * 1.6) {
      const x = (a.tx + b.tx) / 2;
      a.tx = x - HANDS * 0.8;
      b.tx = x + HANDS * 0.8;
    }
    this.near = !a.tray && !b.tray && Math.hypot(a.x - b.x, a.y - b.y) < HANDS * 2;
    if (!this.near) return;
    const x = (a.x + b.x) / 2, dx = Math.max(0, HANDS - Math.abs(a.x - b.x) / 2);
    a.x = x - HANDS;
    b.x = x + HANDS;
    a.tx -= dx;
    b.tx += dx;
    b.size *= 1.22; // and two rings lie one round the other
  }
  private glow(h: Hint, half: Half): void {
    let { size } = h;
    if (h.tray) {
      // What is to be touched glows, and that lies in the tray; the hand shows where it goes.
      this.rayAt(h.x, h.y).ray.at(3, low);
      size = TRAY_RING / this.pxAt(low);
    } else low.set(h.gx, h.gy, h.gz);
    this.room.halo(half, low, size, this.cam, 1, this.time);
  }
  private moveCam(dt: number): void {
    const L = this.look,
      G = this.goal,
      r = this.snapCam ? 1000 : this.reduced ? 12 : 3.6,
      tray = this.tray.px,
      top = CARD,
      free = Math.max(0.4, (this.h - tray - top) / this.h),
      t = Math.tan((this.cam.fov * Math.PI) / 360);
    const dist = Math.max(G.h / (2 * t * free), G.w / (2 * t * this.cam.aspect));
    L.dist = damp(L.dist, dist, r, dt);
    L.x = damp(L.x, G.x, r, dt);
    L.y = damp(L.y, G.y, r, dt);
    L.z = damp(L.z, G.z, r, dt);
    L.yaw = damp(L.yaw, G.yaw, r, dt);
    L.pitch = damp(L.pitch, G.pitch, r, dt);
    L.drop = damp(L.drop, (tray - top) / 2 / this.h, r, dt);
    this.snapCam = false;
    const c = Math.cos(L.pitch);
    this.cam.position.set(
      L.x + Math.sin(L.yaw) * c * L.dist,
      L.y + Math.sin(L.pitch) * L.dist,
      L.z + Math.cos(L.yaw) * c * L.dist,
    );
    this.cam.lookAt(L.x, L.y, L.z);
    this.cam.translateY(-L.drop * 2 * t * L.dist);
    this.cam.updateMatrixWorld();
    // The light sits over the viewer's left shoulder, so everything has a lit side and a soft one.
    const a = L.yaw - 0.75;
    this.aim.position.set(L.x, L.y * 0.6, L.z);
    this.sun.position.set(L.x + Math.sin(a) * 7, L.y * 0.6 + 9, L.z + Math.cos(a) * 7);
    const c2 = L.yaw + 0.5;
    this.fill.position.set(L.x + Math.sin(c2) * 8, L.y + 2, L.z + Math.cos(c2) * 8);
  }
  private light(): void {
    const s = this.sun.shadow,
      c = s.camera;
    this.sun.castShadow = true;
    s.mapSize.set(1024, 1024);
    s.bias = -0.0006;
    s.normalBias = 0.03;
    s.radius = 4;
    c.left = c.bottom = -4.6;
    c.right = c.top = 4.6;
    c.near = 1;
    c.far = 26;
    c.updateProjectionMatrix();
    // The heroes' plain stand-ins come out only while the shadow map is drawn (see render/day.ts).
    const m = s.updateMatrices.bind(s);
    s.updateMatrices = (l) => {
      shades(true);
      m(l);
    };
    this.scene.onBeforeRender = () => shades(false);
    this.scene.onAfterRender = () => shades(false);
  }
  resize(): void {
    const l = this.host.layer;
    this.w = Math.max(1, l.clientWidth);
    this.h = Math.max(1, l.clientHeight);
    this.cam.aspect = this.w / this.h;
    this.cam.updateProjectionMatrix();
    this.ui.resize(0, 0);
    this.tray.layout(true);
    this.ui.resize(94 + Math.max(8, this.insets.b), 10);
    this.snapCam = true;
  }
  draw(): void {
    const night = shared.uNight.value as number;
    skyWas.copy(shared.uSky.value as Color);
    const wind = shared.uTime.value as number;
    shared.uNight.value = this.room.glow;
    (shared.uSky.value as Color).setHex(0xfff2e2);
    shared.uTime.value = this.time;
    this.host.renderer.render(this.scene, this.cam);
    shared.uNight.value = night;
    (shared.uSky.value as Color).copy(skyWas);
    shared.uTime.value = wind;
  }
  dispose(): void {
    this.phase = 'over';
    this.ui.dispose();
    this.project.dispose?.();
    this.friend?.dispose();
    this.tray.dispose();
    this.fx.dispose();
    this.tools[0].dispose();
    this.tools[1].dispose();
    this.sun.shadow.map?.dispose();
    this.sun.dispose();
    this.scene.traverse((o) => {
      if (o instanceof Mesh && !o.userData.shared) {
        o.geometry.dispose();
        const m = o.material as Material & { userData: { own?: boolean } };
        if (m.userData?.own) m.dispose();
      }
    });
    this.scene.clear();
  }
  /** For tests and the curious. */
  state(): Record<string, unknown> {
    return {
      phase: this.phase,
      index: this.index,
      steps: this.project.steps.map((s) => s.id),
      end: this.step?.end ?? null,
      done: this.step?.complete() ?? null,
      ready: this.step?.ready?.() ?? null,
      quiet: [...this.quiet],
      fingers: this.fingers.size,
      level: this.level,
      seed: this.seed,
    };
  }
}
/** Px from the middle of a thing in the tray to the ring round it. */
const TRAY_RING = 34;
/** Px at the top of the picture that belong to the card and the row of steps beside it. */
const CARD = 72;
/** Px from the middle of a thing to each of two hands that both show it. */
const HANDS = 38;
const nothing = (): void => {};

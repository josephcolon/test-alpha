/**
 * The people of an isle: who lives here, who wishes for what, and how a wish shows its way.
 *
 * Touch a wish (or the friend who has it) and the hero sets off: `goal` of the wish says where to,
 * and what to do on arrival. Stars point the way, so nobody has to know what the picture means.
 * Isles only say who lives where and what they want; everything else is here.
 */
import { Group, Mesh } from 'three';
import { easeOutBack } from '../core/math.ts';
import { WHO, other, type Who } from '../core/types.ts';
import type { Island } from '../island.ts';
import type { Spot } from '../isles/types.ts';
import { Builder, toyMat } from '../render/toy.ts';
import { ink } from '../toys/build/shared.ts';
import type { Paintable } from '../world/paintable.ts';
import { Eyes, Friend, MAX_FRIENDS, type Kind } from './friends.ts';
import { Wardrobe } from './wear.ts';
import { newGoal, type Goal, type Wish, type WishSpec } from './wishes.ts';

type Point = { x: number; y: number; z: number };

/** A hero on the way to a wish. Tapping the same picture again changes nothing while this lasts. */
interface Errand {
  wish: Wish;
  /** Still under way until then; moves on as long as the hero drives or works. */
  until: number;
  /** Seconds a finger has been leading the hero elsewhere. */
  led: number;
  /** The act of the wish has begun. */
  begun: boolean;
}
/** After so many tries that changed nothing, the friend helps. */
const HELP_AT = 3;
/** Seconds a hero may stand still between two parts of an errand. */
const PAUSE = 1.2;

export class Folk {
  /** Everybody who lives here; the evening gathering invites them all. */
  readonly friends: Friend[] = [];
  /** A puddle of paint, for a truck that has no colour yet. */
  puddle: Spot | null = null;
  /** All three of them, and a way to dip in without having to hit the middle. */
  puddles: readonly Spot[] = [];
  dip: (who: Who, x: number, z: number) => void = () => {};
  /** Paint this very thing (set by the brush), whatever else stands near. */
  brush: ((who: Who, thing: Paintable) => void) | null = null;
  /** Clothes the children made for the friends: is.folk.dress(kind, outfit). */
  readonly wardrobe: Wardrobe;
  /** Somebody is sent to a wish: it is the next step from now on (guide/guide.ts). */
  onAsked: (who: Who, w: Wish) => void = () => {};
  private readonly errands: Record<Who, Errand | null> = { truck: null, unicorn: null };
  private readonly is: Island;
  private readonly eyes: Eyes;
  private readonly goal: Goal = newGoal();
  /** The place of the step, and the time until somebody looks again who stands before it. */
  private readonly view: Goal = newGoal();
  private aside = 0;
  private readonly swaying: { g: Group; k: number }[] = [];
  /** Friends that take a tap themselves (somebody who wants to be carried). */
  private readonly busy = new Map<Friend, () => boolean>();

  constructor(is: Island) {
    this.is = is;
    this.eyes = new Eyes(is, this.friends);
    this.wardrobe = new Wardrobe(is);
    is.sound.define('hum', (k, t, o) => {
      k.tone(t, 330 * o.pitch, 0.12, 0.09 * o.gain, 'triangle', 440 * o.pitch);
      k.tone(t + 0.12, 440 * o.pitch, 0.17, 0.08 * o.gain, 'triangle', 390 * o.pitch);
    });
    is.events.on('hello', (e) => {
      for (const f of this.friends) {
        const d = Math.hypot(f.x - e.x, f.z - e.z);
        if (d < 13) is.tasks.after(0.35 + d * 0.04, () => { f.hop(2); f.say(); });
      }
    });
    is.events.on('wish', () => {
      for (const f of this.friends) if (Math.hypot(f.x - is.camera.focus.x, f.z - is.camera.focus.z) < 16) f.hop(3);
    });
    is.wishes.onAsk = (who, w) => this.ask(who, w);
    is.wishes.onHint = (who, w) => { w.goal(who, this.goal); this.point(who, this.goal.x, this.goal.y, this.goal.z); };
    is.interact.first = (who, px, py) => this.tapped(who, px, py);
  }

  // ---- Who lives here ----

  /** A friend moves in. */
  add(kind: Kind, x: number, z: number, heading = 0): Friend {
    if (this.friends.length >= MAX_FRIENDS) throw new Error('too many friends on one isle');
    const f = new Friend(this.is, kind, x, z, heading);
    this.friends.push(f);
    this.wardrobe.wear(f);
    return f;
  }

  /** Dress the friends of this kind in an `Outfit` (bench/looks/outfit.ts); null takes it off. They keep it on this isle. */
  dress(kind: Kind, outfit: unknown): void {
    this.wardrobe.keep(kind, outfit);
    for (const f of this.friends) if (f.kind === kind) this.wardrobe.wear(f);
  }

  /** While `when` is true a tap on this friend is left to your own Thing. */
  leaveTap(f: Friend, when: () => boolean): void {
    this.busy.set(f, when);
  }

  // ---- What they wish for ----

  /** The first friend of a kind. Throws when nobody of that kind lives here: a stage may only name who moved in before. */
  by(kind: Kind): Friend {
    const f = this.friends.find((q) => q.kind === kind);
    if (!f) throw new Error('no ' + kind + ' lives here');
    return f;
  }

  /** A wish of this friend; its picture floats over the head unless you say `at`. */
  wish(f: Friend, w: Omit<WishSpec, 'at' | 'by'> & { at?: WishSpec['at'] }): void {
    this.is.wishes.add({ at: this.over(f), ...w, by: f });
  }

  /** The open wish of a friend, or null. */
  openWish(f: Friend): Wish | null {
    for (const w of this.is.wishes.list) if (w.by === f && !w.granted && w.bubble) return w;
    return null;
  }

  /** For `at` of a wish: just over the head. */
  over(f: Friend): (o: Point) => void {
    return (o) => { o.x = f.x; o.y = f.y + f.look.tall; o.z = f.z; };
  }

  // ---- Building goals ----

  /** Go to within `stop` of a point. Resets everything else in the goal. */
  to(o: Goal, x: number, z: number, stop: number, y = 1): void {
    o.x = x;
    o.z = z;
    o.y = y;
    o.stop = stop;
    o.via = false;
    o.then = null;
    o.look = o.friend = false;
  }

  /** ... and turn to look at (x, z) there. */
  face(o: Goal, x: number, z: number): void {
    o.look = true;
    o.lx = x;
    o.lz = z;
  }

  /** For `then`: a verb of the shovel, the hooves or the brush, done for them on arrival. False when it is not possible. */
  doing(id: string, sec: number): ((w: Who) => boolean) & { verb?: string } {
    const run = (w: Who): boolean => {
      const v = this.is.interact.verbs.find((k) => k.id === id && k.who === w);
      return v ? this.is.interact.auto(w, v, sec) : false;
    };
    // Which verb it is, so that its picture can be on the big button (guide/side.ts).
    return Object.assign(run, { verb: id });
  }

  /** For `then`: the picture that belongs on the big button while this is what it does. */
  sign(icon: string, fn: (w: Who) => void): (w: Who) => void { return Object.assign((w: Who): void => fn(w), { icon }); }

  /** Dig at a spot, looking to (lx, lz). A full truck first tips its load out behind itself. */
  digAt(w: Who, o: Goal, x: number, z: number, lx: number, lz: number, sec: number): void {
    this.to(o, x, z, 0.35, 0.4);
    this.face(o, lx, lz);
    if (w === 'unicorn') { o.then = this.doing('paw', 0.1); return; }
    const scoop = this.doing('scoop', sec);
    o.then = Object.assign((v: Who): void => {
      if (this.doing('tip', 0.1)(v) || this.doing('tipAway', 0.1)(v)) this.whenFree(v, () => { scoop(v); });
      else scoop(v);
    }, { verb: 'scoop' });
  }

  /** Paint or wake something from (x, z). A truck without colour drives through the puddle first. */
  paintAt(w: Who, o: Goal, x: number, z: number, y: number, thing: Paintable | null = null): void {
    this.to(o, x, z, thing ? 0.4 : 0.8, y);
    if (w === 'truck' && ink.truck.left <= 0 && this.puddle) { o.via = true; o.vx = this.puddle.x; o.vz = this.puddle.z; }
    o.then = Object.assign((v: Who): void => {
      if (thing && this.brush) this.brush(v, thing);
      else if (!this.doing('brush', 0.1)(v)) this.doing('magic', 0.1)(v);
    }, { verb: w === 'truck' ? 'brush' : 'magic' });
  }

  /** As soon as this hero has finished what it does now. Not when a child leads it elsewhere meanwhile. */
  whenFree(who: Who, fn: () => void): void {
    const mine = this.errands[who];
    const look = (): void => {
      const h = this.is.heroes[who];
      if (mine && this.errands[who] !== mine) return;
      if (h.busy) this.is.tasks.after(0.12, look);
      else if (!h.going) fn();
    };
    this.is.tasks.after(0.12, look);
  }

  // ---- What a granted wish leaves behind ----

  /** A new thing pops up on the isle and stays. `again`: it was there already, so no show. */
  rise(b: Builder, x: number, z: number, again: boolean, yaw = 0): Group {
    const { is } = this, g = new Group(), m = new Mesh(b.build().geometry, toyMat);
    m.receiveShadow = true;
    g.add(m);
    g.position.set(x, is.ground.height(x, z) - 0.02, z);
    g.rotation.y = yaw;
    is.scene.add(g);
    if (!again) is.tasks.tween(0.7, (k) => g.scale.setScalar(Math.max(0.01, k)), () => {
      is.fx.burst('dot', x, g.position.y + 0.4, z, { n: 8, color: 0xfff3d6, size: 0.24, out: 1.8, up: 1, fall: 0.1, life: 0.6 });
    }, easeOutBack);
    return g;
  }

  /** Let it sway in the wind, k radians to each side. */
  sway(g: Group, k: number): Group {
    this.swaying.push({ g, k });
    return g;
  }

  // ---- Asking ----

  /** Stars where the answer is, and a dotted line of them from the hero to it. */
  point(who: Who, x: number, y: number, z: number): void {
    const { is } = this, h = is.heroes[who].pos, hx = h.x, hz = h.z, d = Math.hypot(x - hx, z - hz);
    const n = Math.min(9, Math.floor(d / 1.6)), tint = who === 'truck' ? 0xffd86e : 0xff9fc4;
    for (let i = 1; i <= n; i++) is.tasks.after(i * 0.07, () => {
      const k = i / (n + 1), px = hx + (x - hx) * k, pz = hz + (z - hz) * k;
      is.fx.burst('star', px, is.ground.height(px, pz) + 1.1, pz, { n: 1, color: tint, size: 0.24, out: 0.1, up: 0.5, fall: 0, life: 1.1, spread: 0 });
    });
    for (let i = 0; i < 4; i++) is.tasks.after(0.45 + i * 0.5, () => {
      is.fx.burst('star', x, y + 0.5, z, { n: 6, color: [0xffe28a, 0xffffff, tint], size: 0.22, out: 1.4, up: 2.2, fall: 0.2, life: 1.1, spread: 0.9 });
      is.fx.burst('ring', x, is.ground.height(x, z) + 0.12, z, { n: 1, size: 1.1, life: 0.9, color: tint });
    });
    is.sound.play('sparkle', { x, z });
  }

  /** What they were sent for is done: nobody goes on with it (guide/guide.ts). */
  drop(who: Who): void {
    const h = this.is.heroes[who];
    if (!this.errands[who]) return;
    this.errands[who] = null;
    if (h.going) h.halt();
  }

  /** Somebody touched this wish: show the way, go there and begin. */
  ask(who: Who, w: Wish): void {
    const { is } = this;
    this.onAsked(who, w);
    if (w.bubble) is.ui.bounce(w.bubble);
    w.by?.hop(2);
    w.by?.say(1.2);
    // Small fingers tap again and again. A hero who is on the way already just goes on.
    const now = this.errands[who];
    if (now?.wish === w && is.time < now.until) return;
    w.goal(who, this.goal);
    // Something only the friend can do: it goes, when no child is playing it.
    const g = { ...this.goal }, pal = is.heroes[other(who)], own = g.friend && !is.party.steered(pal.who) ? pal : is.heroes[who];
    if (g.friend && own === pal) {
      // Long enough to get there, however far it is: no bubble may bring it back half way.
      is.party.errand = 11 + Math.hypot(this.goal.x - pal.pos.x, this.goal.z - pal.pos.z) / 3.5;
      if (pal.mount) is.party.hopOff(); else is.heroes[who].gaze(pal.pos.x, pal.pos.z);
    }
    const h = own.mount ?? own, errand: Errand = { wish: w, until: is.time + 2, led: 0, begun: false };
    if (h.busy && !own.carried) return;
    this.errands[who] = this.errands[h.who] = errand;
    w.asked++;
    this.point(who, g.x, g.y, g.z);
    if (Math.hypot(g.x - h.pos.x, g.z - h.pos.z) > 6) is.camera.glance(g.x, g.z, 1.9, 24);
    const mine = (): boolean => this.errands[h.who] === errand;
    const act = (): void => {
      if (h.going || !mine()) return;
      errand.begun = true;
      if (g.then) g.then(h.who); else { h.gaze(g.x, g.z); is.ui.nudge(who); }
      if (w.asked >= HELP_AT && w.help) this.helpOut(h.who, errand);
    };
    const there = (): void => {
      if (!g.look) { act(); return; }
      is.tasks.tween(0.45, () => { if (!h.going) h.face(g.lx, g.lz, 1 / 60, 11); }, act);
    };
    const on = (): void => h.goTo(g.x, g.z, { stop: g.stop, then: there });
    const start = (): void => {
      if (h.busy || !mine()) return;
      h.idle = Math.min(h.idle, 5);
      if (g.via) h.goTo(g.vx, g.vz, { stop: 0.4, then: on }); else on();
    };
    if (own !== is.heroes[who] && own.carried) is.tasks.after(0.6, start); else start();
  }

  /** Asked often enough: let the hero finish, and if it still is not true, make it so. */
  private helpOut(who: Who, e: Errand): void {
    this.is.tasks.after(4, () => {
      if (e.wish.granted) return;
      e.wish.by?.joy(1);
      e.wish.help?.(who);
    });
  }

  /** Is this hero on the way to a wish, or at work on it? */
  onErrand(who: Who): boolean {
    const e = this.errands[who];
    return !!e && this.is.time < e.until;
  }

  /** The hero waits for something that belongs to the wish: it stays on its errand for `sec` more seconds. */
  stay(who: Who, sec: number): void {
    const e = this.errands[who];
    if (e) e.until = Math.max(e.until, this.is.time + sec);
  }

  private keepErrands(dt: number): void {
    const { is } = this;
    for (let i = 0; i < 2; i++) {
      const w = WHO[i]!, e = this.errands[w], h = is.heroes[w];
      if (!e) continue;
      if (h.going || h.busy) e.until = Math.max(e.until, is.time + PAUSE);
      // A finger that really leads somewhere else ends the errand; a tap does not.
      e.led = is.input.active(w) || (is.party.count === 1 && is.input.active(is.party.lead)) ? e.led + dt : 0;
      if (e.led > 0.4 || e.wish.granted || is.time > e.until) this.errands[w] = null;
    }
  }

  private tapped(who: Who, px: number, py: number): boolean {
    const { is } = this, w = is.wishes.under(px, py);
    if (w) { is.sound.play('tap'); this.ask(who, w); return true; }
    for (const f of this.friends) {
      if (f.on || this.busy.get(f)?.() || is.interact.miss(px, py, f.x, f.y + 0.95, f.z, 0.95) >= 1) continue;
      const q = this.openWish(f);
      is.sound.play('tap');
      if (q?.bubble?.on) { this.ask(who, q); return true; }
      // Nothing to wish for: come and say hello, at a polite distance.
      const own = is.heroes[who], h = own.mount ?? own;
      f.hop(2);
      f.say();
      is.fx.burst('heart', f.x, f.y + f.look.tall, f.z, { n: 3, color: 0xff9fc4, size: 0.18, up: 1.6, out: 0.7, fall: 0.1, life: 1 });
      h.goTo(f.x, f.z, { stop: 2.8, then: () => { h.gaze(f.x, f.z, 2.5); f.joy(1); } });
      return true;
    }
    // A tap on something else: that is what counts now.
    this.errands[who] = null;
    return false;
  }

  // ---- Every step, every picture ----

  /** Nobody stands between the picture and what the step is about: whoever happens to be there steps to the side. */
  private stepAside(): void {
    const { is, view } = this, { current } = is.adventures ?? {};
    if (!current?.target || is.camera.staged) return;
    for (let k = 0; k < WHO.length; k++) {
      const w = WHO[k]!, h = is.heroes[w].pos;
      if (is.party.count === 1 && w !== is.party.lead) continue;
      view.then = null;
      view.friend = false;
      current.target(w, view);
      if (view.friend || Math.hypot(view.x - h.x, view.z - h.z) > 14) continue;
      for (let i = 0; i < this.friends.length; i++) {
        const f = this.friends[i]!, dx = f.x - view.x, dz = f.z - view.z;
        // Whoever stands right on it is the one it is about.
        if (f.on || f.going || f.stay || f.swim !== null || dz < 0.4 || dz > 4.6 || Math.abs(dx) > 1.7 || Math.hypot(dx, dz) < 1.2) continue;
        f.goTo(view.x + (dx < 0 ? -3.4 : 3.4), f.z);
      }
    }
  }

  update(dt: number): void {
    const t = this.is.time;
    this.wardrobe.update(this.is.camera.dist);
    this.keepErrands(dt);
    if ((this.aside -= dt) <= 0) { this.aside = 0.5; this.stepAside(); }
    for (let i = 0; i < this.friends.length; i++) this.friends[i]!.update(dt);
    for (let i = 0; i < this.swaying.length; i++) {
      const s = this.swaying[i]!;
      s.g.rotation.z = Math.sin(t * 1.4 + i * 2) * s.k;
      s.g.rotation.x = Math.sin(t * 1.1 + i) * s.k * 0.6;
    }
  }

  draw(): void {
    this.eyes.draw();
  }
}

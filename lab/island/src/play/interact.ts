/**
 * What can be done, by whom, right now. Things stand somewhere and offer an
 * act to the truck, the unicorn or both; verbs belong to a hero anywhere (dig
 * the sand here). Each child sees at most one big button: the nearest act that
 * is possible. Tapping the thing itself goes there and does it.
 */
import { other, type Who } from '../core/types.ts';
import type { CameraRig } from './camera.ts';
import type { Character } from './character.ts';
import type { Body, Physics } from './physics.ts';

export interface Act {
  /** Picture on the button (see ui/icons.ts). A function may change it with the state. */
  icon: string | ((who: Who) => string);
  /** Possible now? Left out means always. */
  can?: (who: Who) => boolean;
  /** Do it. Called on touch down of the button, or on arrival after a tap. */
  run: (who: Who) => void;
  /** Called every frame while the button is held after run(). */
  held?: (who: Who, dt: number) => void;
  /** The button was let go. */
  end?: (who: Who) => void;
  /** Leads on: pressed again on the way it does not stop the hero (guide/side.ts). */
  onward?: boolean;
}
export interface Thing {
  id: string;
  /** Read every frame, so moving things simply change their numbers. y is the middle, for tapping. */
  x: number; y: number; z: number;
  /** Radius for taps, in world units. */
  size: number;
  /** How near (centre to centre) a hero must be for the button; also where it stops after a tap. */
  reach: number;
  acts: Partial<Record<Who, Act>>;
  /** false hides it from everybody. */
  on: boolean;
  /** Wins over nearer things when higher. */
  rank?: number;
  /** Only a tap on the thing itself does it; the big buttons never offer it. */
  quiet?: boolean;
}
export interface Verb extends Act { who: Who; id: string; rank?: number; /** Offered while this hero rides on the friend (and only then). */ aboard?: boolean }
export interface Offer { act: Act; thing: Thing | null; icon: string }
const s = { x: 0, y: 0, z: 0 }, g = { x: 0, z: 0 };
export class Interact {
  readonly things: Thing[] = []; readonly verbs: Verb[] = [];
  /** What each hero's button offers now. */
  readonly offer: Record<Who, Offer | null> = { truck: null, unicorn: null };
  private readonly slots: Record<Who, Offer> = { truck: { act: null as unknown as Act, thing: null, icon: '' }, unicorn: { act: null as unknown as Act, thing: null, icon: '' } };
  private readonly pressed: Record<Who, Act | null> = { truck: null, unicorn: null };
  private readonly heroes: Record<Who, Character>; private readonly cam: CameraRig; private readonly phys: Physics;
  /** Feedback for a tap: a ring on the ground, a hello from a hero. */
  onGo: (who: Who, x: number, z: number) => void = () => {}; onHello: (who: Who) => void = () => {}; /** A tap on the friend. */ onFriend: (who: Who) => void = () => {}; onRun: (who: Who, act: Act) => void = () => {};
  constructor(heroes: Record<Who, Character>, cam: CameraRig, phys: Physics) { this.heroes = heroes; this.cam = cam; this.phys = phys; }
  add(t: Omit<Thing, 'on'> & { on?: boolean }): Thing { const o = t as Thing; o.on = t.on ?? true; this.things.push(o); return o; }
  remove(t: Thing): void { const i = this.things.indexOf(t); if (i >= 0) this.things.splice(i, 1); }
  addVerb(v: Verb): Verb { this.verbs.push(v); return v; }
  update(dt: number): void {
    for (let k = 0; k < 2; k++) {
      const who: Who = k ? 'unicorn' : 'truck', h = this.heroes[who], p = this.pressed[who]; if (p?.held) p.held(who, dt); if (this.autoT[who] > 0 && (this.autoT[who] -= dt) <= 0) this.release(who);
      let act: Act | null = null, thing: Thing | null = null, best = -1e9;
      if (h.mount) { for (let i = 0; i < this.verbs.length; i++) { const v = this.verbs[i]!; if (v.aboard && v.who === who && (!v.can || v.can(who))) act = v; } }
      else if (!h.busy) {
        for (let i = 0; i < this.things.length; i++) { const t = this.things[i]!, a = t.acts[who]; if (!t.on || !a || t.quiet) continue; const d = Math.hypot(t.x - h.pos.x, t.z - h.pos.z); if (d > t.reach + 0.35 || (a.can && !a.can(who))) continue; const score = (t.rank ?? 1) * 100 - d; if (score > best) { best = score; act = a; thing = t; } }
        for (let i = 0; i < this.verbs.length; i++) { const v = this.verbs[i]!; if (v.who !== who || v.aboard || (v.can && !v.can(who))) continue; const score = (v.rank ?? 0) * 100 - 50; if (score > best) { best = score; act = v; thing = null; } }
      }
      if (act) { const o = this.slots[who]; o.act = act; o.thing = thing; o.icon = typeof act.icon === 'function' ? act.icon(who) : act.icon; this.offer[who] = o; } else this.offer[who] = null;
    }
  }
  press(who: Who): void { const o = this.offer[who], h = this.heroes[who]; h.idle = 0; if (!o || (h.busy && !h.mount)) return; this.release(who); if (!o.act.onward) h.halt(); this.pressed[who] = o.act; this.onRun(who, o.act); o.act.run(who); }
  private readonly autoT: Record<Who, number> = { truck: 0, unicorn: 0 };
  /** Do an act as if its button were held for a while. A press of the real button takes over. */
  auto(who: Who, act: Act, sec: number): boolean { const h = this.heroes[who]; if (h.busy || (act.can && !act.can(who))) return false; this.release(who); if (!act.onward) h.halt(); this.pressed[who] = act; this.autoT[who] = sec; this.onRun(who, act); act.run(who); return true; }
  release(who: Who): void { this.autoT[who] = 0; const p = this.pressed[who]; this.pressed[who] = null; if (p?.end) p.end(who); }
  /** Asked before anything else is looked for under a tap: wish pictures and friends. True when it was for them. */
  first: (who: Who, px: number, py: number) => boolean = () => false;
  /** A tap of a child whose own hero is busy: it may be meant for the other one. */
  meanwhile: (who: Who, px: number, py: number) => void = () => {};
  /** How near a tap is to a ball in the world: below 1 is a hit, 0 is the middle. Small things count as 34 px at least. */
  miss(px: number, py: number, x: number, y: number, z: number, r: number): number { const k = this.cam.height / (2 * Math.tan((this.cam.cam.fov * Math.PI) / 360)); this.cam.toScreen(x, y, z, s); if (s.z < 1) return 1e9; const d = Math.hypot(s.x - px, s.y - py), rr = Math.max(34, (r * k) / s.z); return d < rr ? d / rr : 1e9; }
  /** A tap on the picture of the world. */
  tap(who: Who, px: number, py: number): void {
    let h = this.heroes[who]; h.idle = 0; const aboard = h.mount !== null; if (h.mount) h = h.mount; if (h.busy) { this.meanwhile(who, px, py); return; } if (this.first(who, px, py)) return;
    let pick: Thing | null = null, body: Body | null = null, best = 1e9;
    const miss = (x: number, y: number, z: number, r: number): number => this.miss(px, py, x, y, z, r);
    if (!aboard) for (const t of this.things) { const a = t.acts[who]; if (!t.on || !a || (a.can && !a.can(who))) continue; const d = miss(t.x, t.y, t.z, t.size); if (d < best) { best = d; pick = t; } }
    if (miss(h.pos.x, h.pos.y + 1.1, h.pos.z, 1.1) < Math.min(best, 0.9)) { this.onHello(who); return; }
    { const f = this.heroes[other(who)]; if (!aboard && !f.mount && miss(f.pos.x, f.pos.y + 1.1, f.pos.z, 1.1) < Math.min(best, 0.8)) { this.onFriend(who); return; } }
    for (const b of this.phys.bodies) { if (!b.on || b.held) continue; const d = miss(b.x, b.y, b.z, b.r); if (d < best) { best = d; body = b; pick = null; } }
    if (pick) { const t = pick, a = t.acts[who]!; this.onGo(who, t.x, t.z); h.goTo(t.x, t.z, { stop: t.reach, then: () => { if (t.on && (!a.can || a.can(who)) && Math.hypot(t.x - h.pos.x, t.z - h.pos.z) < t.reach + 1.2) { this.onRun(who, a); a.run(who); if (a.end) a.end(who); } } }); return; }
    if (body) { this.onGo(who, body.x, body.z); h.goTo(body.x, body.z, { stop: 0.1 }); return; }
    if (!this.cam.toGround(px, py, h.pos.y, g)) return;
    // Land the ray on hills too.
    for (let i = 0; i < 4; i++) this.cam.toGround(px, py, Math.max(0, this.groundY(g.x, g.z)), g);
    this.onGo(who, g.x, g.z); h.goTo(g.x, g.z);
  }
  groundY: (x: number, z: number) => number = () => 0;
}

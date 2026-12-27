/**
 * What one can wish for in the city, made of its machines. Every ask can be done by playing, by one tap
 * on the picture (then the hero shows how it goes, and a finger may take over at any moment), and
 * helps itself when it has been asked for several times.
 */
import type { Who } from '../../core/types.ts';
import type { Friend } from '../../life/friends.ts';
import { thanks, type Ask } from '../../life/asks.ts';
import type { Goal } from '../../life/wishes.ts';
import type { City } from './city.ts';
import { PAD } from './crane.ts';
import { LOT } from './land.ts';
import { KINDS, type Kind } from './pieces.ts';
import { plotX } from './site.ts';
import { HYDRANTS } from './water.ts';
import type { Wash } from './wash.ts';
import type { Wheel } from './wheel.ts';
import { DRUM, type Parade } from './parade.ts';
import { WALL } from './mural.ts';

/** Before the fronts, near enough to paint them. */
export const FRONT_Z = LOT.z + 3;
export interface Job { kind: Kind; plot: number }

export class Asks {
  private readonly city: City;
  constructor(city: City) {
    this.city = city;
  }

  private base(f: Friend, icon: string): Pick<Ask, 'icon' | 'by' | 'at' | 'grant'> {
    return { icon, by: f, at: this.city.is.folk.over(f), grant: thanks(this.city.is, f) };
  }

  /** As soon as `ready`, and only while no child has taken over. */
  private when(ready: () => boolean, then: () => void, tries = 90): void {
    const { tasks } = this.city.is;
    const look = (left: number): void => { if (ready()) then(); else if (left > 0) tasks.after(0.35, () => look(left - 1)); };
    look(tries);
  }

  // ---- The building site ----

  /** The crane fetches these and stacks them, then `after` goes on. */
  private stack(w: Who, jobs: readonly { kind: Kind; plot: number }[], after: (() => void) | null = null): void {
    const { crane, is, posts } = this.city;
    // Asked for again while the hook is on its way: it goes on.
    if (!crane.enter(w) || crane.working) return;
    is.folk.stay(w, 10 * jobs.length + 4);
    for (const j of jobs) crane.build(j.kind, j.plot);
    this.when(() => !crane.working || posts.at[w] !== crane, () => { if (after && posts.at[w] === crane && is.heroes[w].idle > 0.5) after(); }, 200);
  }

  /** Off the crane, over to a plot, and work on its front until it is done. */
  private finish(w: Who, plot: number, done: () => boolean): void {
    const { is, site, posts } = this.city, h = is.heroes[w];
    posts.leave(w);
    is.folk.stay(w, 14);
    const blow = (left: number): void => { if (left <= 0 || done() || h.going || h.busy) return; is.folk.stay(w, 3); if (site.work(w, plot)) is.tasks.after(0.6, () => blow(left - 1)); };
    h.goTo(plotX(plot), FRONT_Z, { stop: 0.6, then: () => blow(9) });
  }

  /** The best plot to go on with: one that is begun, else an empty one near the middle. */
  lot(): number {
    const { site } = this.city;
    let best = -1, bs = -1e9;
    for (let i = 0; i < LOT.plots; i++) {
      if (site.home(i)) continue;
      const t = site.top(i), s = (t > 0 ? 5 : 0) - Math.abs(i - 3) * 0.5 - (t > 6 ? 20 : 0);
      if (s > bs) { bs = s; best = i; }
    }
    return Math.max(0, best);
  }

  private toPad(w: Who, o: Goal): void {
    this.city.posts.keep(w, this.city.crane);
    this.city.is.folk.to(o, PAD.x, PAD.z, 1.6, 1);
  }

  /** What a plot lacks before somebody can live there: a room with a door, then a roof. */
  needs(p: number): Job[] {
    const { site } = this.city, t = site.loose(p), all: Job[] = [];
    if (!site.pieces.some((o) => o.plot <= p && o.plot + KINDS[o.kind]!.wide > p && KINDS[o.kind]!.panes.length)) all.push({ kind: 1, plot: p });
    if (!t || !KINDS[t.kind]!.cap || all.length) all.push({ kind: 4, plot: p });
    return all;
  }

  /** One more house somebody can live in. */
  home(f: Friend, icon = 'crane|house'): Ask {
    const { site, is } = this.city, from = site.homes, done = (): boolean => site.homes > from, needs = (p: number) => this.needs(p);
    return {
      ...this.base(f, icon), done,
      goal: (w, o) => {
        const p = this.lot(), jobs = needs(p);
        if (!jobs.length) { is.folk.to(o, plotX(p), FRONT_Z, 0.7, 2); o.then = (v) => this.finish(v, p, done); return; }
        this.toPad(w, o);
        o.then = (v) => this.stack(v, needs(p), () => this.finish(v, p, done));
      },
      help: () => { const p = this.lot(); for (const j of needs(p)) site.add(j.kind, p, 0xffc7d6, null); for (let i = 0; i < 6 && !done(); i++) site.work('truck', p); },
    };
  }

  /** What is still missing for a beam from one house to the next but one. */
  span(): Job[] {
    const { site } = this.city;
    // Where two plots with one between them need the least.
    let p = 2, best = 1e9;
    for (let i = 0; i + 2 < LOT.plots; i++) { const a = site.top(i), b = site.top(i + 2), c = site.top(i + 1), cost = Math.abs(a - b) * 2 + (a ? 0 : 1.5) + (b ? 0 : 1.5) + Math.max(0, c - Math.max(a, b)) * 3 + (Math.max(a, b, c) > 6 ? 30 : 0); if (cost < best) { best = cost; p = i; } }
    const jobs: { kind: Kind; plot: number }[] = [];
    if (site.top(p) < 1) jobs.push({ kind: 0, plot: p });
    if (site.top(p + 2) < 1) jobs.push({ kind: 0, plot: p + 2 });
    jobs.push({ kind: 3, plot: p });
    return jobs;
  }

  /** A beam that lies over an open gap between two houses. */
  bridge(f: Friend): Ask {
    const { site } = this.city;
    const good = (): boolean => site.pieces.some((o) => o.kind === 3 && o.y > 1);
    const plan = (): Job[] => this.span();
    return {
      ...this.base(f, 'crane|highbridge'), done: good,
      goal: (w, o) => { this.toPad(w, o); o.then = (v) => this.stack(v, plan()); },
      help: () => { for (const j of plan()) site.add(j.kind, j.plot, 0xfff0b8, null); },
    };
  }

  /** As high as the crane can see. */
  tower(f: Friend, high = 6.6): Ask {
    const { site } = this.city;
    const plot = (): number => { let p = 3; for (let i = 0; i < LOT.plots; i++) if (site.top(i) > site.top(p) && site.top(i) < 7.4) p = i; return p; };
    return {
      ...this.base(f, 'crane|tower'), done: () => site.highest >= high,
      goal: (w, o) => { this.toPad(w, o); o.then = (v) => { const p = plot(); this.stack(v, [{ kind: 0, plot: p }, { kind: 2, plot: p }, { kind: 0, plot: p }]); }; },
      help: () => { for (let i = 0; i < 6 && site.highest < high; i++) site.add(0, plot(), 0xbfe3f7, null); },
    };
  }

  /** Windows and colour for what stands there already. Null when every front is finished. */
  front(f: Friend): Ask | null {
    const { site, is } = this.city;
    const open = (): number => { for (let i = 0; i < LOT.plots; i++) if (site.pieces.some((o) => o.plot === i && ((KINDS[o.kind]!.panes.length && !o.pane) || !o.painted))) return i; return -1; };
    if (open() < 0) return null;
    let n = 0;
    const count = (): number => site.pieces.reduce((k, o) => k + (o.pane ? 1 : 0) + (o.painted ? 1 : 0), 0), from = count(), done = (): boolean => count() >= from + Math.min(3, n || 1) || open() < 0;
    // Finished pieces may have been carried off meanwhile: then every front that is left counts.
    n = Math.min(3, site.pieces.reduce((k, o) => k + (KINDS[o.kind]!.panes.length && !o.pane ? 1 : 0) + (o.painted ? 0 : 1), 0));
    return {
      ...this.base(f, 'window'), done,
      goal: (_w, o) => { const p = Math.max(0, open()); is.folk.to(o, plotX(p), FRONT_Z, 0.7, 2); is.folk.face(o, plotX(p), LOT.z); o.then = (v) => this.finish(v, p, done); },
      help: () => { for (let i = 0; i < 9 && !done(); i++) { const p = open(); if (p < 0) return; site.work(i % 2 ? 'truck' : 'unicorn', p); } },
    };
  }

  /** Up on the hook, please. */
  lift(f: Friend): Ask {
    const { crane, is } = this.city;
    const spot = { x: 14.6, z: 13 };
    return {
      ...this.base(f, 'crane|heart'), done: () => crane.friend === f && crane.y > 4,
      goal: (w, o) => {
        this.toPad(w, o);
        o.then = (v) => {
          if (!crane.enter(v)) return;
          is.folk.stay(v, 20);
          if (!f.on) f.goTo(spot.x, spot.z, () => { f.home(spot.x, spot.z); f.joy(1); this.when(() => crane.lift(f), () => {}, 30); });
        };
      },
      help: () => { if (!f.on) { f.put(spot.x, spot.z); this.when(() => crane.lift(f), () => {}, 30); } },
    };
  }

  // ---- The tram ----

  /** Whoever rides already rings the bell, and the tram hurries on: every press is something to see. */
  private aboardTram(w: Who, board: (w: Who) => void): (w: Who) => void {
    const { traffic, posts, is } = this.city;
    return posts.at[w] === traffic ? is.folk.sign('bell', (v) => { is.heroes[v].jolt(1.2); traffic.press(); }) : is.folk.sign('tram', board);
  }

  /** Ride along until so many passengers have arrived. */
  tram(f: Friend, many = 2): Ask {
    const { traffic, is } = this.city;
    let n = 0;
    const off = is.events.on('city:arrived', () => { if (traffic.ridden) n++; }), base = this.base(f, 'tram|peg');
    return {
      ...base, done: () => n >= many,
      goal: (w, o) => { if (!this.city.posts.keep(w, traffic)) traffic.wait(5); const t = traffic.poses[1]!; is.folk.to(o, t.x, t.z, 3.4, 2); o.then = this.aboardTram(w, (v) => traffic.catch(v)); },
      help: () => { n = many; traffic.bell(); },
      grant: (again) => { off(); base.grant(again); },
    };
  }

  /** Through the short cut, riding. */
  cut(f: Friend): Ask {
    const { traffic, is } = this.city;
    let done = false;
    const off = is.events.on('city:cut', (e) => { if (e.ridden) done = true; }), base = this.base(f, 'tram|switch');
    return {
      ...base, done: () => done,
      goal: (w, o) => { if (!this.city.posts.keep(w, traffic)) traffic.wait(5); const t = traffic.poses[1]!; is.folk.to(o, t.x, t.z, 3.4, 2); o.then = this.aboardTram(w, (v) => { traffic.point(true, true); traffic.point(false, true); traffic.catch(v); }); },
      help: () => { traffic.point(true, true); traffic.point(false, true); this.when(() => traffic.speed > 1, () => { done = true; }, 30); },
      grant: (again) => { off(); base.grant(again); },
    };
  }

  // ---- Water ----

  private wet(o: Goal, w: Who, x: number, z: number, sec: number): void {
    const { is, water } = this.city, h = is.heroes[w].pos;
    if (water.tank[w] > 0.3) is.folk.to(o, x, z, 6, 1);
    else { const t = HYDRANTS[water.nearest(h.x, h.z)]!; is.folk.to(o, t.x, t.z, 2.4, 1); }
    o.then = (v) => water.bring(v, x, z, sec);
  }

  /** So hot: a shower, please. */
  shower(f: Friend, icon: string): Ask {
    const { is, onWet } = this.city;
    let n = 0;
    const feel = (x: number, z: number, r: number, who: Who | null): void => { if (who && Math.hypot(f.x - x, f.z - z) < r + 0.9) n++; }, base = this.base(f, icon);
    onWet.push(feel);
    return {
      ...base, done: () => n >= 4,
      goal: (w, o) => { this.wet(o, w, f.x, f.z, 2.4); f.stay = true; is.tasks.after(20, () => { f.stay = false; }); },
      help: () => { n = 9; is.fx.burst('drop', f.x, f.y + 2.4, f.z, { n: 20, color: [0xffffff, 0xb8f0f6], size: 0.16, out: 2, up: 2, fall: 0.9, life: 0.9 }); },
      grant: (again) => { const i = onWet.indexOf(feel); if (i >= 0) onWet.splice(i, 1); f.stay = false; base.grant(again); },
    };
  }

  /** Somebody has played in the mud against this house. */
  clean(f: Friend, id: string): Ask {
    const { is, mud } = this.city, at = is.paint.get(id)!.mesh.position;
    return {
      ...this.base(f, 'mud|spray'), done: () => mud.stained(id) <= 0,
      goal: (w, o) => this.wet(o, w, at.x, at.z + 1.9, 3.4),
      help: () => { for (let i = 0; i < 8; i++) is.tasks.after(i * 0.2, () => this.city.onWet.forEach((g) => g(at.x, at.z + 1.9, 1.5, null))); },
    };
  }

  /** The fish on the fountain should look at this friend, who waits at one of its places. */
  jet(f: Friend, aim: number, at: { x: number; z: number }): Ask {
    const { is, water } = this.city, F = { x: -6.2, z: -1 };
    f.goTo(at.x, at.z, () => { f.home(at.x, at.z); f.stay = true; });
    const base = this.base(f, 'jetturn|heart');
    return {
      ...base, done: () => water.aim === aim && !f.going && Math.hypot(f.x - at.x, f.z - at.z) < 3.4,
      goal: (_w, o) => {
        is.folk.to(o, F.x, F.z, 3, 1.4);
        is.folk.face(o, F.x, F.z);
        const on = (v: Who, left: number): void => { if (water.aim === aim || left <= 0 || is.heroes[v].going) return; water.turnOn(); is.folk.stay(v, 2); is.tasks.after(1, () => on(v, left - 1)); };
        o.then = (v) => { on(v, 6); if (!f.going) f.goTo(at.x, at.z); };
      },
      help: () => { f.put(at.x, at.z); water.turnOn(aim); },
      grant: (again) => { f.stay = false; base.grant(again); },
    };
  }

  /** As dirty as can be, and then through the wash. */
  bath(f: Friend, wash: Wash): Ask {
    const { is, mud } = this.city, at = { x: 14.4, z: 14.6 };
    let done = false;
    const off = is.events.on('city:clean', (e) => { if (e.wash && e.mud > 0.4) done = true; }), base = this.base(f, 'mud|soap');
    return {
      ...base, done: () => done,
      goal: (w, o) => {
        if (mud.on[w] > 0.45) { is.folk.to(o, wash.root.position.x, wash.root.position.z, 6, 2); o.then = (v) => wash.through(v); return; }
        if (!mud.pool(at.x, at.z)) mud.pools.push({ x: at.x, z: at.z, wet: 1 });
        const p = mud.pool(at.x, at.z)!;
        is.folk.to(o, p.x, p.z, 0.4, 0.5);
        o.then = (v) => this.wallow(v, () => wash.through(v));
      },
      help: () => { done = true; },
      grant: (again) => { off(); base.grant(again); },
    };
  }

  /** Splash about until there is mud up to the ears. */
  private wallow(w: Who, then: () => void): void {
    const { is, mud } = this.city, h = is.heroes[w];
    is.folk.stay(w, 6);
    for (let i = 0; i < 4; i++) is.tasks.after(i * 0.55, () => {
      if (h.going || h.busy) return;
      h.hop(3);
      mud.on[w] = Math.min(1, mud.on[w] + 0.24);
      is.sound.play('blob', { x: h.pos.x, z: h.pos.z, pitch: 0.8 + i * 0.12 });
      is.fx.burst('dot', h.pos.x, h.pos.y + 0.3, h.pos.z, { n: 10, color: [0xa87b58, 0xc49a76], size: 0.28, out: 2.8, up: 3.2, fall: 0.8, life: 0.8 });
    });
    is.tasks.after(2.5, () => { if (!h.going && !h.busy && mud.on[w] > 0.4) then(); });
  }

  // ---- Paint and music ----

  mural(f: Friend, full: number, colours: number): Ask {
    const { is } = this.city, M = this.city.mural!, was = M.look().full;
    return {
      ...this.base(f, 'mural'), done: () => { const l = M.look(); return l.full >= Math.min(0.9, was + full) && l.colours >= colours; },
      goal: (w, o) => { this.city.posts.keep(w, M); is.folk.to(o, WALL.x, WALL.z + 3, 1.2, 2); is.folk.face(o, WALL.x, WALL.z); o.then = (v) => { M.begin(v); M.show(v); }; },
      help: () => { for (let i = 0; i < 5; i++) is.tasks.after(i * 0.4, () => M.stamp(is.rng.range(0.1, 0.9), is.rng.range(0.2, 0.8), i % 4, 1 + i)); },
    };
  }

  /** At least so many instruments at once. */
  band(f: Friend, many: number): Ask {
    const { is } = this.city, B = this.city.band!;
    const silent = (): number => B.plays.findIndex((k) => k === 0);
    return {
      ...this.base(f, 'band|heart'), done: () => B.playing >= many,
      goal: (_w, o) => {
        const i = Math.max(0, silent()), s = B.spot(i);
        is.folk.to(o, s.x, s.z, 2.3, 1.4);
        const next = (v: Who): void => {
          const k = silent();
          if (k < 0 || B.playing >= many) return;
          const t = B.spot(k);
          is.folk.stay(v, 7);
          is.heroes[v].goTo(t.x, t.z, { stop: 2.3, then: () => { if (B.plays[k] === 0) B.touch(k); is.tasks.after(1.1, () => { if (!is.heroes[v].going && is.heroes[v].idle > 0.5) next(v); }); } });
        };
        o.then = next;
      },
      help: () => { for (let i = 0; i < 4; i++) if (!B.plays[i]) B.touch(i); },
    };
  }

  wheel(f: Friend, W: Wheel): Ask {
    const { is, posts } = this.city;
    let t = 0;
    return {
      ...this.base(f, 'wheel|heart'), done: () => { if (posts.at.truck === W || posts.at.unicorn === W) t++; return t > 16; },
      goal: (w, o) => { posts.keep(w, W); is.folk.to(o, W.root.position.x, W.root.position.z, 4, 3); o.then = (v) => { W.enter(v); is.folk.stay(v, 12); }; },
      help: () => { t = 99; },
    };
  }

  parade(f: Friend, P: Parade): Ask {
    const { is } = this.city;
    let far = 0;
    const off = is.events.on('city:parade', (e) => { if (!e.on && e.walked > 12) far = 99; }), base = this.base(f, 'parade');
    return {
      ...base, done: () => far > 50 || (P.on && P.walkedSoFar > 26),
      goal: (_w, o) => {
        is.folk.to(o, DRUM.x, DRUM.z, 2.6, 1.6);
        o.then = (v) => { if (!P.on) P.start(v); is.folk.stay(v, 20); is.tasks.after(1.2, () => { const h = is.heroes[v]; if (!h.going && h.idle > 0.4) h.goTo(-3, 3.6, { stop: 1, then: () => h.goTo(-16, 4.4, { stop: 1 }) }); }); };
      },
      help: () => { far = 99; },
      grant: (again) => { off(); base.grant(again); },
    };
  }
}

/**
 * Showing the way (DESIGN 9). At any second there is one next step, and this is the only thing on the
 * screen that glows, moves and points: the trail, the beam and the arrow in the world (trail.ts), the
 * bird (bird.ts), the card and the arrow at the edge (card.ts), and the one big button that counts.
 * What the step is, adventures.ts decides.
 */
import { clamp, damp } from '../core/math.ts';
import { WHO, other, type Who } from '../core/types.ts';
import type { Island } from '../island.ts';
import { newGoal, type Wish } from '../life/wishes.ts';
import type { Act } from '../play/interact.ts';
import type { Marker } from '../play/marker.ts';
import type { Running } from './adventures.ts';
import { Bird } from './bird.ts';
import { Card } from './card.ts';
import { arrowHeight, beside, clearing, draws, lane } from './lead.ts';
import { Side, actionOf, idle, nativeAct } from './side.ts';
import { Trail } from './trail.ts';
import type { Each, StepSpec } from './types.ts';
import { frames } from './words.ts';

/** So far away the button is there already: pressing it drives the last bit, and nobody has to park a truck. Where being there is all, one goes nearer. */
const NEAR = 4, MORE = 1.8, THERE = 2;
/** Two children go to the same place when their own ones are farther apart than this: the ribbon between them would pull. */
const APART = 10;
/** Seconds at the place without a press until the friend begins it with them; and until help comes after presses that changed nothing. */
const TOGETHER = 13, HELP = 5;
/** So many presses without anything having changed, and the friend helps at once: whoever hammers on the button must never wait. */
const HAMMER = 3, SOON = 1.6;
/** Seconds for which other things show their own buttons and pictures to somebody who went off to play. */
const PLAYTIME = 9;
/** Seconds of trying, wherever they are, until help comes; and then again. */
const TRYING = 40, AGAIN = 20;
/** So long into a new step a child may go on with the machine of the last one. */
const PLAYS = 8;
/** Seconds after which a step that will not come true is let go: never stuck. */
const ENOUGH = 150;
/** How strong the way is: always, while somebody plays something else, and when a grown-up wants it softly. */
const FREE = 0.3, SOFT = 0.5;
/** A wish that is not the next step shows its picture only this near. */
const CLOSE = 6.5;
/** Seconds the card shows a tick, and a lantern that was won. */
const TICKED = 0.9, WON = 2.8;

const one = newGoal(), two = newGoal(), s = { x: 0, y: 0, z: 0 }, ahead = { x: 0, z: 0, dx: 0, dz: 1 };

export class Guide {
  readonly bird: Bird;
  private readonly is: Island;
  private readonly marker: Marker;
  private readonly trail: Trail;
  private readonly card: Card;
  private readonly sides: Record<Who, Side>;
  /** The step as something folk.ask can send a hero to. */
  private errand: Wish | null = null;
  private shared: { of: Wish; who: Who; wish: Wish } | null = null;
  private look = 0;
  private hold = 0;
  private lantern = false;
  private age = 0;
  private helps = 0;
  private sinceHelp = 0;
  private started = false;
  /** Whose way the bird flies. */
  private led: Who = 'truck';
  private wasOn = false;
  /** Seconds the longest while without anything that shows the way. */
  private blind = 0;

  constructor(is: Island, marker: Marker) {
    this.is = is;
    this.marker = marker;
    this.trail = new Trail(is.scene, is.ground);
    this.bird = new Bird(is.scene);
    this.card = new Card(is.ui, (who) => this.go(who));
    this.sides = { truck: new Side('truck', () => this.press('truck'), () => this.go('truck')), unicorn: new Side('unicorn', () => this.press('unicorn'), () => this.go('unicorn')) };
    is.onLeave(() => { is.adventures.current?.end?.(); this.card.dispose(); });
    is.sound.define('chirp', (k, t, o) => {
      k.tone(t, 1180 * o.pitch, 0.07, 0.05 * o.gain, 'sine', 1560 * o.pitch);
      k.tone(t + 0.1, 1400 * o.pitch, 0.1, 0.05 * o.gain, 'sine', 1760 * o.pitch);
    });
    const A = is.adventures;
    A.onStep = (step) => this.fresh(step);
    A.onTick = (r, step) => this.ticked(r, step);
    A.onOver = (r, won) => this.over(r, won);
    const first = is.interact.first, ran = is.interact.onRun;
    is.interact.first = (who, x, y) => this.touched(x, y, who) || first(who, x, y);
    is.interact.onRun = (who, act) => { ran(who, act); this.ran(who, act); };
    is.folk.onAsked = (_who, w) => { if (this.on && w !== this.errand && w !== this.shared?.wish) A.want(w); };
    // The map was open and they stayed: something else first.
    is.events.on('landing', (e) => { if (!e.on && this.started) A.stayed(); });
  }

  /** Wanted by the grown-ups, and there is somebody to show it to. */
  private get on(): boolean {
    const { is } = this;
    return is.settings.all.way !== 'never' && is.party.on && !is.ui.choosing;
  }

  private plays(w: Who): boolean {
    const { party } = this.is;
    return party.count === 2 || w === party.lead;
  }

  // ---- What the adventures tell ----

  private fresh(step: StepSpec): void {
    const { is } = this, own = step.wish?.() ?? null;
    this.age = this.helps = this.sinceHelp = 0;
    for (const w of WHO) this.sides[w].fresh();
    this.look = 0;
    // folk.ask walks up to it, turns and does it, whether there is a wish behind the step or not. The step says what is done, never the wish.
    this.errand = {
      id: 'way', icon: step.picture, by: own?.by ?? null, passing: true, at: (o) => { o.x = this.sides[this.led].x; o.y = 1; o.z = this.sides[this.led].z; },
      done: step.done, goal: (w, o) => { step.target(w, o); beside(is, this.sides[w], o); }, help: (w) => step.help?.(w), grant: () => {}, granted: false, bubble: null, asked: 0,
    };
    is.sound.play('chirp', { gain: 0.8 });
  }

  private ticked(r: Running, step: StepSpec): void {
    const { is } = this, h = is.heroes[is.party.lead];
    if (this.errand) this.errand.granted = true;
    // Two may be on their way to what one of them has just done.
    for (const w of WHO) is.folk.drop(w);
    this.card.tick(r);
    this.hold = TICKED;
    this.bird.cheer();
    is.global.set('begun', true);
    if (step.wish) return;
    is.sound.play('chime', { gain: 0.8 });
    is.fx.burst('star', h.pos.x, h.pos.y + 2, h.pos.z, { n: 12, color: [0xffe28a, 0xffffff, 0xffb9d6], size: 0.2, out: 2, up: 2.6, fall: 0.25, life: 1.1 });
  }

  /** A whole adventure: short, seen by everybody, and the next one is there already. */
  private over(r: Running, won: boolean): void {
    if (r.spec.id === 'ferry') return;
    const { is } = this, f = r.spec.friend?.() ?? null;
    f?.joy(3);
    f?.say(1.2);
    for (const w of WHO) if (!is.heroes[w].busy) is.heroes[w].cheer();
    const at = f ?? is.heroes[is.party.lead].pos;
    is.fx.burst('heart', at.x, at.y + 2, at.z, { n: 14, color: [0xff8dbd, 0xffc94d, 0xb99aee], size: 0.24, up: 3, out: 2, fall: 0.2, life: 1.5 });
    if (!won) return;
    this.lantern = true;
    this.hold = WON;
    this.card.lanterns(is.adventures.thread.won, is.id);
    is.sound.play('sparkle');
    for (let i = 0; i < 3; i++) is.tasks.after(0.3 + i * 0.4, () => {
      const p = is.heroes[is.party.lead].pos;
      is.fx.burst('star', p.x, p.y + 2.6, p.z, { n: 14, color: [0xffd267, 0xff9f5a, 0xffffff], size: 0.24, out: 3, up: 3.4, fall: 0.2, life: 1.5 });
    });
  }

  // ---- What the children do ----

  /** The card, the arrow at the edge, the bird or the big arrow: go there. Who is there already does it. */
  private go(who: Who | null): void {
    const { is } = this;
    if (!this.on || is.doors.busy) return;
    is.sound.play('tap');
    for (const w of WHO) {
      if (!this.plays(w) || (who && w !== who)) continue;
      const a = this.sides[w], own = is.heroes[w], h = own.mount ?? own;
      if (h.busy || is.folk.onErrand(w)) continue;
      own.idle = h.idle = 0;
      a.free = 0;
      if (a.at) {
        // They arrived a moment after the button was laid out: it still says "go there", and pressing that would only ask again.
        if (is.interact.offer[w]?.act !== a.walk) is.interact.press(w); else if (a.goal.then) this.press(w);
        continue;
      }
      is.interact.release(w);
      h.goTo(a.tx, a.tz, is.adventures.current?.drive ? { stop: a.stop } : { stop: a.stop, then: () => h.gaze(a.x, a.z, 2) });
      a.walks = true;
    }
  }

  private touched(x: number, y: number, who: Who): boolean {
    if (!this.on || !this.is.adventures.current) return false;
    const a = this.sides[who], b = this.bird, { camera } = this.is;
    camera.toScreen(b.x, b.y, b.z, s);
    let hit = b.mesh.visible && Math.hypot(s.x - x, s.y - y) < 40;
    camera.toScreen(a.x, a.tip + 1, a.z, s);
    hit ||= a.show > 0.1 && Math.hypot(s.x - x, s.y - y) < 42;
    // The thing under the arrow itself, and the ring round it: whoever touches what is pointed at means just that, whatever else it could do.
    hit ||= !a.via && this.is.interact.miss(x, y, a.x, this.is.ground.height(a.x, a.z) + 0.9, a.z, 1.5) < 1;
    if (hit) this.go(who);
    return hit;
  }

  /** The big button of the step, for one hero. */
  private press(who: Who): void {
    const { is } = this, a = this.sides[who];
    a.tries++;
    a.quiet = 0;
    if (!a.goal.then && !is.party.atWork[who]) is.interact.onHello(who);
    // Aboard something the ride goes on; else up to it.
    if (this.errand && !(is.party.atWork[who] && !a.goal.then)) is.folk.ask(who, a.follow ? this.joint(a.follow) : this.errand);
  }

  /** Any act at all. One that is not the step's is play, and play is not disturbed. */
  private ran(who: Who, act: Act): void {
    const a = this.sides[who];
    if (act === a.native) { a.tries++; a.quiet = 0; } else if (act !== a.act && act !== a.walk && !this.is.folk.onErrand(who)) { a.play = 4; a.free = PLAYTIME; }
  }

  /**
   * Right after interact.update. One big button, and it always leads on: at the place it is the step's own
   * act, on the way it goes there. What other things could do is shown only to somebody who went off to play.
   */
  hands(): void {
    this.is.ui.aside(this.on);
    const { is } = this, step = this.on ? is.adventures.current : null, { offer } = is.interact;
    for (let i = 0; i < 2; i++) {
      const w = WHO[i]!, a = this.sides[w], h = is.heroes[w];
      let mine = false, goes = false;
      if (step && this.plays(w) && this.errand) {
        const own = offer[w];
        if (is.folk.onErrand(w)) offer[w] = null;
        // This one has done its part; the other child is still at it.
        else if (a.finished) offer[w] = a.free > 0 && own && !idle(own) ? own : null;
        else if (is.party.atWork[w] && !a.at) {
          // In a machine: its own button while it is the matter of this step, else the way out to the step.
          // Still busy with it after its step: then the button is the machine's own for a while, without the hand. Not for ever: who presses without a pause gets on too.
          const plays = !step.aboard && a.machine < 0 && a.goal.then !== null && a.play > 0 && this.age < PLAYS && own?.icon !== 'off';
          if ((a.machine < 0 || step.aboard) && a.goal.then && !plays) offer[w] = a.fill(a.act, a.icon);
          // Driving is the step: no button beside it, least of all the one that hops off.
          else if (step.drive && !a.goal.then) offer[w] = null;
          mine = offer[w] !== null && !plays;
        } else if (a.at && !(h.busy && !h.mount)) {
          if (a.native && (!a.native.can || a.native.can(w))) offer[w] = a.fill(a.native, a.icon);
          else if (a.goal.then) offer[w] = a.fill(a.act, a.icon);
          // The goal only points at something that has its own act; or it is enough to be there. Then hello, and a little nearer: nobody stands there with nothing to press.
          // What is needed comes by itself in a moment: no other button meanwhile.
          else if (this.age < 2.5) offer[w] = null;
          else if (!own?.thing || Math.hypot(own.thing.x - a.goal.x, own.thing.z - a.goal.z) > 3.5) offer[w] = a.fill(a.act, 'hello');
          mine = offer[w] !== null;
        } else if (!h.mount && !h.busy) {
          // A toy that shows the very picture of the step but does something else would only mislead.
          const other = own && (a.free > 0 || own.thing?.id === 'ferry') && !idle(own) && own.icon !== a.icon && own.icon !== a.pic;
          if (!other) {
            goes = !a.walks && !is.camera.staged;
            offer[w] = goes ? a.fill(a.walk, a.pic) : null;
          }
        }
      }
      is.ui.step(w, mine);
      is.ui.goes(w, goes, a.aim);
      is.ui.gauge(w, mine && step?.progress ? step.progress() : 0);
    }
  }

  // ---- Every step ----

  update(dt: number): void {
    const { is } = this, A = is.adventures, on = this.on;
    this.marker.update(dt);
    A.guiding = on;
    if (on !== this.wasOn) { this.wasOn = on; this.quiet(on); }
    if (!on || is.camera.shot === is.def.title) { this.away(); return; }
    if (!this.started) { this.started = true; A.begin(is.party.lead); }
    if (is.doors.busy) { this.away(); return; }
    this.hold -= dt;
    this.age += dt;
    if (this.hold <= 0) this.lantern = false;
    if ((this.look -= dt) <= 0) {
      this.look = 0.2;
      A.update();
      this.quiet(true);
      if (is.party.count === 2) this.pair();
      // The other one's way comes a moment later, when both need a new one.
      let may = true;
      for (let i = 0; i < 2; i++) if (this.plays(WHO[i]!) && this.aim(this.sides[WHO[i]!], may)) { may = false; this.look = 0.05; }
    }
    const step = A.current;
    if (!step || !A.now) return;
    for (let i = 0; i < 2; i++) {
      const w = WHO[i]!, a = this.sides[w];
      if (this.plays(w)) this.mind(a, step, dt); else a.show = 0;
    }
    if (this.hold <= 0) {
      this.card.step(A.now, step.picture, step.caption);
      this.card.does(this.sides[is.party.lead].icon);
    }
    this.fly(dt);
    this.point();
    this.blind = this.sides[is.party.lead].show > 0.2 || this.sides[other(is.party.lead)].show > 0.2 ? 0 : this.blind + dt;
  }

  /** Nothing of the guide is there: title, workshop door, the setting never. */
  private away(): void {
    for (const w of WHO) this.is.heroes[w].lane.on = false;
    this.bird.mesh.visible = false;
    this.card.show(this.on);
    for (const w of WHO) { this.sides[w].show = 0; this.is.ui.showing[w] = false; this.card.edge(w, false, 0, 0, ''); }
  }

  /** One thing at a time: other wishes show their picture only to somebody who stands beside them. */
  private quiet(on: boolean): void {
    const { is } = this, { list } = is.wishes;
    for (let i = 0; i < list.length; i++) {
      const b = list[i]!.bubble;
      if (!b) continue;
      b.mini = on && !b.call;
      if (!b.mini) { b.quiet = false; continue; }
      let far = true;
      for (let k = 0; k < 2; k++) {
        const w = WHO[k]!, a = this.sides[w], p = is.heroes[w].pos;
        if (!this.plays(w)) continue;
        // Not on the way to the step: every picture in sight looks like something that has to be done.
        if (a.free > 0 && Math.hypot(b.x - p.x, b.z - p.z) < CLOSE) far = false;
        // Where the big arrow stands there is no room for a second picture.
        if (Math.hypot(b.x - a.x, b.z - a.z) < 2.5) { far = true; break; }
      }
      b.quiet = far;
    }
  }

  /** One step for both: whoever is nearer to its own place goes there, and the other comes along to do its part. */
  private pair(): void {
    const { truck: T, unicorn: U } = this.sides, step = this.is.adventures.current;
    if (!step) return;
    Object.assign(one, BLANK);
    Object.assign(two, BLANK);
    step.target('truck', one);
    step.target('unicorn', two);
    if (Math.hypot(one.x - two.x, one.z - two.z) < APART) { T.follow = U.follow = null; return; }
    if (T.follow || U.follow) return;
    const { truck: t, unicorn: u } = this.is.heroes, near = Math.hypot(one.x - t.pos.x, one.z - t.pos.z) <= Math.hypot(two.x - u.pos.x, two.z - u.pos.z);
    if (near) U.follow = 'truck'; else T.follow = 'unicorn';
  }

  /** The errand of the one who follows: the other's place. */
  private joint(who: Who): Wish {
    const w = this.errand!;
    if (this.shared?.of !== w || this.shared.who !== who) this.shared = { of: w, who, wish: { ...w, bubble: null, goal: (_v, o) => w.goal(who, o) } };
    return this.shared.wish;
  }

  /** Where this hero goes now, and what it will do there. */
  private aim(a: Side, may: boolean): boolean {
    const { is } = this, step = is.adventures.current, g = a.goal;
    if (!step) return false;
    Object.assign(g, BLANK);
    step.target(a.follow ?? a.who, g);
    beside(is, a, g);
    a.set(is);
    a.finished = is.party.count === 2 && ((step.done as Partial<Each>).has?.(a.who) ?? false);
    a.pic = frames(step.picture)[0]!;
    a.native = step.button ? nativeAct(is, step.button, a.who) : null;
    a.icon = actionOf(is, step, a);
    const h = is.heroes[a.who], own = h.mount ?? h, { x, z } = own.pos, d = Math.hypot(a.tx - x, a.tz - z);
    const sought = a.lay(is, x, z, d, may);
    const near = (step.near ?? (g.then ? Math.max(a.stop + MORE, NEAR) : Math.max(a.stop + 0.6, THERE))) + (a.at ? 1 : 0);
    const at = !a.via && (d < near || (!a.way.reached && a.way.left < (g.then ? 3.5 : 1.8)));
    if (at !== a.at) {
      a.at = at;
      a.quiet = 0;
      if (at && g.then) a.caught = 1.1;
    }
    if (d < 9) clearing(is, a, is.adventures.now?.spec.friend?.());
    return sought;
  }

  /** How a child gets on: a brighter or a softer way, and help when it is wanted. */
  private mind(a: Side, step: StepSpec, dt: number): void {
    const { is } = this, w = a.who, h = is.heroes[w], leads = is.input.active(w), errand = is.folk.onErrand(w);
    a.stray(dt, leads);
    lane(is, a);
    a.caught -= dt;
    if (a.away || a.play > 0) a.free = PLAYTIME; else a.free -= dt;
    if (!(h.mount ?? h).going) a.walks = false;
    if (step.progress && a.level !== step.progress()) { a.level = step.progress(); a.tries = 0; }
    const soft = is.settings.all.way === 'softly' ? SOFT : 1, free = a.away || a.finished || (a.play > 0 && !a.at);
    a.show = damp(a.show, soft * (free ? FREE : 1), free ? 1.6 : 5, dt);
    a.quiet += dt;
    if (!is.party.atWork[w]) a.machine = 0; else if (a.machine >= 0) a.machine += dt;
    // The hand draws the way beside a hero that stands still.
    is.ui.showing[w] = !a.at && !errand && !h.busy && h.idle > (is.input.used[w] ? 5 : 0.6) && !is.camera.staged;
    if (is.ui.showing[w] || !is.ui.learnt[w]) draws(is, a);
    this.sinceHelp += dt / (is.party.count === 2 ? 2 : 1);
    if (this.hold > 0 || h.busy || errand || is.camera.staged) return;
    const here = is.input.calm < 45;
    if ((a.at || a.machine > TOGETHER) && here && !step.own && a.quiet > (a.tries > 2 ? HELP : TOGETHER)) {
      // Pressed several times, or not at all: the friend does it with them.
      if (a.tries > 2 || !a.goal.then) this.help(w, step); else this.press(w);
      a.quiet = 0;
    }
    // Pressed again and again, and nothing has come of it.
    if (a.at && here && !step.own && a.tries >= HAMMER && a.quiet > SOON && this.sinceHelp > HELP) this.help(w, step);
    // Never while a finger leads the hero: it would be taken out of the child's hand.
    if (here && !leads && !step.own && step.help && this.age > TRYING && this.sinceHelp > AGAIN) this.help(w, step);
    if ((this.helps > 2 && this.sinceHelp > HELP) || this.age > ENOUGH) { this.age = 0; is.adventures.giveUp(); }
  }

  private help(w: Who, step: StepSpec): void {
    this.helps++;
    this.sinceHelp = 0;
    this.sides[w].tries = 1;
    const { is } = this;
    is.heroes[w].mate?.cheer();
    // Nobody knows how to do it for them: then it is simply over, and the next thing comes.
    if (step.help) step.help(w); else if (this.helps > 1) is.adventures.giveUp();
  }

  /** The bird: ahead on the way, or hopping on the place. Always in the picture. */
  private fly(dt: number): void {
    const { is } = this, b = this.bird, T = this.sides[this.led];
    // It stays with one child until the other needs it more.
    if (!this.plays(this.led) || (T.at && is.party.count === 2 && !this.sides[other(this.led)].at && this.sides[other(this.led)].goal.then)) this.led = this.plays(other(this.led)) ? other(this.led) : this.led;
    const a = this.sides[this.led], h = is.heroes[this.led].mount ?? is.heroes[this.led], p = h.pos, size = 0.95 * clamp(is.camera.dist / 23, 1, 1.7);
    const beyond = 1.5 / Math.max(0.5, Math.hypot(a.x - p.x, a.z - p.z));
    // Behind the place, seen from the hero: there it hides neither of them.
    let x = a.x + (a.x - p.x) * beyond, y = is.ground.height(a.x, a.z) + 2.1, z = a.z + (a.z - p.z) * beyond;
    if (!a.at) {
      a.way.ahead(p.x, p.z, clamp(3.6 + h.speed * 0.35, 1, Math.max(1.2, a.way.left - 0.5)), ahead);
      x = ahead.x;
      z = ahead.z;
      y = Math.max(0, is.ground.height(x, z)) + 2.2;
    }
    is.camera.toScreen(x, y, z, s);
    if (s.z < 1 || s.x < 40 || s.x > is.camera.width - 40 || s.y < 118 || s.y > is.camera.height - 40) {
      // Out of the picture, or behind the card: nearer to the child then.
      const l = Math.hypot(x - p.x, z - p.z) || 1;
      x = p.x + ((x - p.x) / l) * 2.4;
      z = p.z + ((z - p.z) / l) * 2.4;
      y = p.y + 2;
    }
    if (!b.mesh.visible) { b.mesh.visible = true; b.put(p.x, p.y + 5, p.z - 2); }
    b.update(dt, is.time, x, y, z, p.x, p.z, a.at, size, is.reduced);
  }

  /** The arrow at the edge, for a place that cannot be seen from here. */
  private point(): void {
    const { is } = this, { camera } = is, f = camera.focus, step = is.adventures.current!;
    let shown: Side | null = null;
    for (let i = 0; i < 2; i++) {
      const w = WHO[i]!, a = this.sides[w];
      let out = false, card = false;
      const seen = arrowHeight(is, a);
      if (this.plays(w) && !a.at && !camera.staged) {
        camera.toScreen(a.x, a.tip, a.z, s);
        out = s.z < 1 || s.x < 10 || s.x > camera.width - 10 || s.y < 0 || s.y > camera.height - 6;
        // Even the ground there is behind the card: straight up, then.
        if (!out && !seen) out = card = true;
        // Both to the same place: one arrow says it.
        if (out && shown && Math.hypot(shown.x - a.x, shown.z - a.z) < 4) out = false;
        if (out) shown = a;
      }
      camera.toScreen(a.tx, a.y, a.tz, s);
      a.aim = Math.round((Math.atan2(a.tz - f.z, a.tx - f.x) * 180) / Math.PI);
      if (card) this.card.edge(w, out, s.x, -200, step.picture, true);
      else this.card.edge(w, out, camera.width / 2 + (a.x - f.x) * 100, camera.height / 2 + (a.z - f.z) * 72, step.picture);
    }
  }

  // ---- Every picture ----

  draw(): void {
    const { is, trail, sides } = this, on = this.on && !is.doors.busy, { time } = is;
    trail.begin();
    this.marker.draw(trail, time);
    this.card.show(on);
    this.card.soft(is.settings.all.way === 'softly');
    if (on && is.adventures.current) {
      const two = is.party.count === 2, T = sides.truck, U = sides.unicorn, same = two && Math.hypot(T.x - U.x, T.z - U.z) < 2.6;
      for (let i = 0; i < 2; i++) {
        const w = WHO[i]!, a = sides[w];
        if (!this.plays(w) || a.show < 0.02) continue;
        const p = (is.heroes[w].mount ?? is.heroes[w]).pos, errand = is.folk.onErrand(w);
        if (!a.at) trail.row(a.way, p.x, p.z, p.y, w, is.reduced ? 0 : time, a.show);
        if (same && i) continue;
        const k = same ? Math.max(T.show, U.show) : a.show;
        trail.place(a.x, a.tip, a.z, same ? null : w, time, k * 0.85, errand || a.finished ? 0 : k, is.reduced);
      }
      if (this.bird.mesh.visible) { this.bird.draw(); trail.flat('shadow', this.bird.x, this.bird.z, 0.55, 0, 1); }
    }
    trail.end();
  }

  state(): unknown {
    const { is } = this, one = (a: Side): unknown => {
      const p = (is.heroes[a.who].mount ?? is.heroes[a.who]).pos, dots: number[][] = [];
      // As the arrows on the ground are seen: screen points, nearest first.
      if (!a.at) for (let d = 1.5; d < 12; d += 1.35) { if (!a.way.ahead(p.x, p.z, d, ahead)) break; is.camera.toScreen(ahead.x, is.ground.height(ahead.x, ahead.z), ahead.z, s); dots.push([Math.round(s.x), Math.round(s.y)]); }
      is.camera.toScreen(a.x, a.tip + 1, a.z, s);
      return { at: a.at, icon: a.icon, x: +a.x.toFixed(1), z: +a.z.toFixed(1), left: +a.way.left.toFixed(1), show: +a.show.toFixed(2), tries: a.tries, free: +a.free.toFixed(1), finished: a.finished, dots, arrow: [Math.round(s.x), Math.round(s.y)], reached: a.way.reached, then: !!a.goal.then };
    };
    return { on: this.on, ...(is.adventures.state() as object), age: +this.age.toFixed(1), helps: this.helps, blind: +this.blind.toFixed(1), lantern: this.lantern, pieces: this.trail.count, bird: this.bird.mesh.visible, truck: one(this.sides.truck), unicorn: one(this.sides.unicorn), edge: this.card.edgeOn };
  }
}
/** What every goal starts from. */
const BLANK = Object.freeze(newGoal());

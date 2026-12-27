/**
 * Showing the way (DESIGN 9). At any second there is one next step, and this is the only thing on the
 * screen that glows, moves and points: the trail, the beam and the arrow in the world (trail.ts), the
 * bird (bird.ts), the card (card.ts), and the one big button. Touching the thing itself does the same as
 * the button (touch.ts). What the step is, adventures.ts decides.
 */
import { damp } from '../core/math.ts';
import { WHO, other, type Who } from '../core/types.ts';
import type { Island } from '../island.ts';
import { newGoal, type Goal, type Wish } from '../life/wishes.ts';
import type { Act } from '../play/interact.ts';
import type { Marker } from '../play/marker.ts';
import type { Running } from './adventures.ts';
import { Bird } from './bird.ts';
import { Card } from './card.ts';
import { along, boarded, shared } from './both.ts';
import { gladly, shine } from './cheers.ts';
import { Flight } from './flight.ts';
import { Frame, looked } from './frame.ts';
import { hush } from './hush.ts';
import { around, arrowHeight, beside, clearing, cornered, draws, lane } from './lead.ts';
import { Side, actionOf, idle, nativeAct } from './side.ts';
import { Grip, behind, onThing, serves, stepAside, whose, type Lead } from './touch.ts';
import { told } from './told.ts';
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
/** Seconds after which a step that will not come true is let go: never stuck. */
const ENOUGH = 150;
/** How strong the way is: always, while somebody plays something else, and when a grown-up wants it softly. */
const FREE = 0.3, SOFT = 0.5;
/** Seconds the card shows a tick, and a lantern that was won. */
const TICKED = 0.9, WON = 2.8;
/** So long a touch on the thing is remembered: on arrival it is done at once. */
const WANTS = 14;
/** So long one that came while the hero was busy with something else. */
const LATER = 6;

/** Seconds of a look at a step that begins far away, and how far away (units of way) that may be: farther, and the picture would only rush. */
const GLANCE = 1.7, SEEN = 45;

const one = newGoal(), two = newGoal(), s = { x: 0, y: 0, z: 0 };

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
  /** This step has been shown from afar. */
  private shown = false;
  private hold = 0;
  private lantern = false;
  private age = 0;
  private helps = 0;
  private sinceHelp = 0;
  private started = false;
  private readonly flight: Flight;
  private wasOn = false;
  /** Seconds the longest while without anything that shows the way. */
  private blind = 0;
  private readonly frame = new Frame();
  private readonly grips: Record<Who, Grip> = { truck: new Grip(), unicorn: new Grip() };

  constructor(is: Island, marker: Marker) {
    this.is = is;
    this.marker = marker;
    this.trail = new Trail(is.scene, is.ground);
    this.bird = new Bird(is.scene);
    this.card = new Card(is.ui, () => { for (const w of WHO) if (this.plays(w) && !is.folk.onErrand(w)) this.send(this.sides[w]); });
    this.sides = { truck: new Side('truck', () => this.press('truck'), () => this.go('truck')), unicorn: new Side('unicorn', () => this.press('unicorn'), () => this.go('unicorn')) };
    this.flight = new Flight(is, this.bird, this.sides);
    is.onLeave(() => { is.ui.behind = () => false; is.adventures.current?.end?.(); this.card.dispose(); });
    is.sound.define('chirp', (k, t, o) => {
      k.tone(t, 1180 * o.pitch, 0.07, 0.05 * o.gain, 'sine', 1560 * o.pitch);
      k.tone(t + 0.1, 1400 * o.pitch, 0.1, 0.05 * o.gain, 'sine', 1760 * o.pitch);
    });
    const A = is.adventures;
    A.onStep = (step) => this.fresh(step);
    A.onTick = (r, step) => this.ticked(r, step);
    A.onOver = (r, won) => this.over(r, won);
    is.interact.meanwhile = (who, x, y) => { this.touched(x, y, who); };
    is.ui.behind = (x, y) => this.on && is.adventures.current !== null && !is.doors.busy && (/* While the picture moves by itself a touch on the small one that changes places was aimed at something in the world. */ (is.camera.glancing && x < is.camera.width / 2) || WHO.some((w) => this.plays(w) && behind(is, this.sides[w], x, y)));
    is.input.guided = (who, f) => this.held(who, f);
    is.events.on('players', () => { this.look = 0; });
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

  private readonly playing = (w: Who): boolean => this.plays(w);

  // ---- What the adventures tell ----

  private fresh(step: StepSpec): void {
    const { is } = this, own = step.wish?.() ?? null;
    this.age = this.helps = this.sinceHelp = 0;
    this.shown = false;
    // A finger that lies on the old place, or came down for it in this very moment, does not mean anything new.
    for (const w of WHO) { const g = this.grips[w]; g.led = 0; g.spent(is, this.sides[w], is.input.finger(w)); this.sides[w].fresh(); }
    this.look = 0;
    // folk.ask walks up to it, turns and does it, whether there is a wish behind the step or not. The step says what is done, never the wish.
    this.errand = {
      id: 'way', icon: step.picture, by: own?.by ?? null, passing: true, at: (o) => { o.x = this.sides[this.flight.led].x; o.y = 1; o.z = this.sides[this.flight.led].z; },
      done: step.done, goal: (w, o) => { this.target(step, this.sides[w], w, o); beside(is, this.sides[w], o); }, help: (w) => step.help?.(w), grant: () => {}, granted: false, bubble: null, asked: 0,
    };
    is.sound.play('chirp', { gain: 0.8 });
  }

  /** Where this child does it: at the thing it has chosen itself, or else where the step says. `of` is whose place: two may go to the same one. */
  private target(step: StepSpec, a: Side, of: Who, o: Goal): void {
    step.target(of, o);
    if (a.pick && !a.pick(o)) { a.pick = null; step.target(of, o); }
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

  /** A whole adventure: short, and seen by everybody. Then a breath (adventures.ts). */
  private over(r: Running, won: boolean): void {
    if (r.spec.id === 'ferry') return;
    const { is } = this;
    gladly(is, r.spec.friend?.() ?? null);
    if (!won) return;
    this.lantern = true;
    this.hold = WON;
    this.card.lanterns(is.adventures.thread.won, is.id);
    shine(is);
  }

  // ---- What the children do ----

  /** The big button on the way: go there. Who is there already does it. */
  private go(w: Who): void {
    const { is } = this;
    if (!this.on || is.doors.busy) return;
    is.sound.play('tap');
    const a = this.sides[w], own = is.heroes[w], h = own.mount ?? own;
    if (!this.plays(w) || h.busy || is.folk.onErrand(w)) return;
    if (a.finished) { is.interact.onHello(w); return; }
    own.idle = h.idle = 0;
    a.free = 0;
    if (a.at) {
      const o = is.interact.offer[w];
      // They arrived a moment after the button was laid out: it still says "go there", and pressing that would only ask again.
      if (o && o.act !== a.walk) is.interact.auto(w, o.act, 0.9); else if (a.goal.then) this.press(w);
      return;
    }
    is.interact.release(w);
    h.goTo(a.tx, a.tz, is.adventures.current?.drive ? { stop: a.stop } : { stop: a.stop, then: () => h.gaze(a.x, a.z, 2) });
    a.walks = true;
  }

  /** A tap: the thing, its ring, arrow, beam or house, the trail, the bird. It means the same as the button, all the way (touch.ts). */
  private touched(x: number, y: number, who: Who): boolean {
    const { is } = this, b = this.bird, two = is.party.count === 2;
    if (!this.on || !is.adventures.current || is.doors.busy) return false;
    const q = whose(is, this.sides[who], two ? this.sides[other(who)] : null, x, y);
    if (q?.thing) { this.both(q.side); return true; }
    if (this.instead(this.sides[who], x, y)) { this.both(this.sides[who]); return true; }
    if (q) { this.send(q.side); return true; }
    // Meant for the place of the last step, which was over in this moment: nobody walks back there for it.
    if (this.grips[who].stale(is, x, y)) return true;
    is.camera.toScreen(b.x, b.y, b.z, s);
    if (b.mesh.visible && Math.hypot(s.x - x, s.y - y) < 44) { this.send(this.sides[who]); return true; }
    // On the hero itself: whatever it could do right here.
    const a = this.sides[who], h = is.heroes[who];
    if (boarded(is, a)) return true;
    if (!a.own || h.mount || is.interact.miss(x, y, h.pos.x, h.pos.y + 1.1, h.pos.z, 1.1) >= 1) return false;
    return is.interact.auto(who, a.own, 0.8);
  }

  /** Another thing that serves as well as the one under the arrow: the child's own choice, and the arrow goes there. */
  private instead(a: Side, x: number, y: number): boolean {
    const step = this.is.adventures.current, had = a.pick;
    if (!step || !serves(this.is, a, step, x, y)) return false;
    if (a.pick !== had) { a.renew(); this.aim(a, true); }
    return true;
  }

  /** The thing itself was touched. One that is for both takes both of them there. */
  private both(a: Side): void {
    const { is } = this, mate = this.sides[other(a.who)], too = shared(is, a, mate) && along(is, mate);
    this.send(a);
    if (too) this.send(mate);
  }

  /** Off to the step, and there it is done at once. Touched again on the way nothing changes. */
  private send(a: Side): void {
    if (!this.on || this.is.doors.busy) return;
    const { is } = this, w = a.who, own = is.heroes[w], h = own.mount ?? own;
    own.idle = h.idle = 0;
    a.free = 0;
    // Every touch is answered where it was meant, also when the hero is on its way or still busy.
    is.fx.burst('ring', a.x, Math.max(0, is.ground.height(a.x, a.z)) + 0.15, a.z, { n: 1, size: 1.5, life: 0.6, color: w === 'truck' ? 0xffe08a : 0xffb9d6 });
    if (h.busy || is.folk.onErrand(w)) { if (!a.finished) a.later = LATER; is.sound.play('tap'); return; }
    if (a.walks && h.going) { if (!a.finished) a.wants = WANTS; return; }
    if (a.goal.then && !a.native && !a.finished) { is.sound.play('tap'); this.press(w); return; }
    a.wants = !a.at && !a.finished ? WANTS : 0;
    this.go(w);
  }

  /** A finger that stays down on the thing, or has led up to it: there, and no farther. A door is gone through. */
  private held(who: Who, f: Lead): boolean {
    const { is } = this, a = this.sides[who], own = is.heroes[who], h = own.mount ?? own;
    const step = is.adventures.current, g = this.grips[who];
    if (!this.on || !step || is.doors.busy || !this.plays(who) || a.finished) return g.keeps(is, f);
    if (g.asks(f) && !onThing(is, a, f.x, f.y) && g.stale(is, f.x, f.y)) { g.lay(is, f); return true; }
    // (A finger that rests on the sea wants to swim there; only a tap on it asks for the ferry.)
    if (g.asks(f) && !onThing(is, a, f.x, f.y)) { g.serves(f, is.adventures.now?.spec.id !== 'ferry' && this.instead(a, f.x, f.y)); }
    if (h.busy && !step.drive) return g.waits(is, a, f);
    if (h.busy || (is.party.atWork[who] && !a.goal.then)) return g.keeps(is, f);
    return g.takes(is, a, f, (onIt) => {
      if (is.folk.onErrand(who) || a.walks) return;
      // Pressed and held is the same as tapped: small children do not let go.
      if (onIt) { this.both(a); return; }
      if (!a.at) { h.goTo(a.tx, a.tz, { stop: a.stop, then: () => h.gaze(a.x, a.z, 2) }); a.walks = h.going; } else h.halt();
    });
  }

  /** The big button of the step, for one hero. */
  private press(who: Who): void {
    const { is } = this, a = this.sides[who];
    if (a.finished) { is.interact.onHello(who); return; }
    if (!is.folk.onErrand(who)) a.tries++;
    a.quiet = 0;
    a.goesOn(is.adventures.current);
    if (!a.goal.then && !is.party.atWork[who]) is.interact.onHello(who);
    if (a.native?.can && !a.native.can(who)) a.wants = WANTS;
    // Aboard something the ride goes on; else up to it.
    if (this.errand && !(is.party.atWork[who] && !a.goal.then)) is.folk.ask(who, a.follow ? this.joint(a.follow) : this.errand);
  }

  /** Any act at all. One that is not the step's is play, and play is not disturbed. */
  private ran(who: Who, act: Act): void {
    const a = this.sides[who];
    if (act === a.native) { a.tries++; a.quiet = 0; a.goesOn(this.is.adventures.current); } else if (act !== a.act && act !== a.walk && !this.is.folk.onErrand(who)) { a.play = 4; a.free = PLAYTIME; }
  }

  /**
   * Right after interact.update. One big button, always there, always about the step and always in the same
   * place: at the thing it does it, on the way it goes there. Whatever else could be done here is done by
   * touching it, or the hero itself; between two adventures the button offers it again.
   */
  hands(): void {
    this.is.ui.aside(this.on);
    const { is } = this, step = this.on && !is.doors.busy ? is.adventures.current : null, { offer } = is.interact;
    for (let i = 0; i < 2; i++) {
      const w = WHO[i]!, a = this.sides[w], h = is.heroes[w];
      let mine = false, calm = false;
      a.own = null;
      if (step && this.plays(w) && this.errand) {
        const own = offer[w], errand = is.folk.onErrand(w), free = !h.busy || h.mount !== null;
        a.own = own && !idle(own) ? own.act : null;
        // While the hero does it, or has done its part, the button waits: still there, without the hand.
        calm = errand || a.walks || a.finished || !free || (step.rides?.() ?? false);
        if (is.party.atWork[w] && !a.at) {
          // In a machine: its own button while it is the matter of this step, else the way out to the step.
          mine = true;
          if (a.goal.then && (a.machine < 0 || step.aboard)) offer[w] = a.fill(a.act, a.icon);
          else if (!own || own.icon === 'off') offer[w] = a.fill(a.walk, a.pic);
        } else if (a.at && !a.finished) {
          mine = true;
          if (a.native && free && (!a.native.can || a.native.can(w))) offer[w] = a.fill(a.native, a.icon);
          else if (a.goal.then || !free) offer[w] = a.fill(a.act, a.icon || a.pic);
          // The goal only points at something that has its own act; or it is enough to be there. Then hello, and a little nearer: nobody stands there with nothing to press.
          else if (this.age < 2.5 || !own?.thing || Math.hypot(own.thing.x - a.goal.x, own.thing.z - a.goal.z) > 3.5) offer[w] = a.fill(a.act, this.age < 2.5 ? a.icon || a.pic : 'hello');
        } else offer[w] = a.fill(a.walk, a.finished ? other(w) : a.pic); // Done: now it is the friend's turn, and the button says for whom one waits.
      }
      const shown = step !== null && this.plays(w) && offer[w] !== null;
      is.ui.step(w, shown && mine);
      is.ui.goes(w, shown && !mine, a.aim, !a.finished);
      is.ui.calm(w, calm);
      is.ui.gauge(w, mine && step?.progress ? step.progress() : 0);
    }
  }

  // ---- Every step ----

  update(dt: number): void {
    const { is } = this, A = is.adventures, on = this.on;
    this.marker.update(dt);
    A.guiding = on;
    if (on !== this.wasOn) { this.wasOn = on; hush(is, this.sides, this.playing, on); }
    if (!on || is.camera.shot === is.def.title) { this.away(); return; }
    if (!this.started) { this.started = true; A.begin(is.party.lead); }
    if (is.doors.busy) { this.away(); return; }
    this.hold -= dt;
    this.age += dt;
    if (this.hold <= 0) this.lantern = false;
    if ((this.look -= dt) <= 0) {
      this.look = 0.2;
      A.update();
      hush(is, this.sides, this.playing, true);
      if (is.party.count === 2) this.pair();
      // The other one's way comes a moment later, when both need a new one.
      let may = true;
      for (let i = 0; i < 2; i++) if (this.plays(WHO[i]!) && this.aim(this.sides[WHO[i]!], may)) { may = false; this.look = 0.05; }
    }
    const step = A.current;
    if (!step || !A.now) { this.breathe(dt); return; }
    for (let i = 0; i < 2; i++) {
      const w = WHO[i]!, a = this.sides[w];
      if (this.plays(w)) this.mind(a, step, dt); else a.show = 0;
    }
    if (this.hold <= 0) this.card.step(A.now, step.picture, step.caption);
    this.flight.update(dt, (w) => this.plays(w));
    const { truck: T, unicorn: U } = this.sides, two = is.party.count === 2, f = is.camera.focus;
    for (const a of two ? [T, U] : [this.sides[is.party.lead]]) { arrowHeight(is, a); a.aim = Math.round((Math.atan2(a.tz - f.z, a.tx - f.x) * 180) / Math.PI); a.point.update(is, a, two, dt); }
    this.present(step, two);
    is.ui.room(two ? (T.corners | U.corners) & 2 : this.sides[is.party.lead].corners);
    this.frame.update(is, two ? looked(is, T, U) : this.sides[is.party.lead], dt, two);
    this.blind = this.sides[is.party.lead].show > 0.2 || this.sides[other(is.party.lead)].show > 0.2 ? 0 : this.blind + dt;
  }

  /** Something far away is shown once when its step begins: a look over there, and back to the child. Any finger ends it. */
  private present(step: StepSpec, two: boolean): void {
    if (this.shown || this.hold > 0 || this.age < 0.25) return;
    const { is } = this, a = two ? looked(is, this.sides.truck, this.sides.unicorn) : this.sides[is.party.lead];
    // Not yet out of the tree or the boat: a little later then.
    if (a && (is.camera.shot || is.heroes[a.who].busy || is.party.atWork[a.who]) && this.age < 8) return;
    this.shown = true;
    if (!a || a.at || a.point.seen || step.drive || is.camera.staged || is.input.active('truck') || is.input.active('unicorn') || a.way.left > SEEN) return;
    is.camera.glance(a.x, a.z, GLANCE, 24);
  }

  /** Between two adventures: nothing points anywhere, the bird sits with them, and everything on the isle can be played with. */
  private breathe(dt: number): void {
    const { is } = this;
    for (const w of WHO) {
      const a = this.sides[w];
      is.heroes[w].lane.on = is.ui.showing[w] = false;
      a.show = damp(a.show, 0, 5, dt);
      a.at = a.walks = a.finished = false;
      a.wants = 0;
      a.free = PLAYTIME;
    }
    is.ui.room(0);
    this.frame.update(is, null, dt, false);
    this.flight.update(dt, (w) => this.plays(w));
    this.blind = 0;
  }

  /** Nothing of the guide is there: title, workshop door, the setting never. */
  private away(): void {
    for (const w of WHO) this.is.heroes[w].lane.on = false;
    this.bird.mesh.visible = false;
    this.card.show(this.on);
    for (const w of WHO) { const a = this.sides[w]; a.show = a.wants = a.later = 0; /* Out of a door again nobody is sent straight back in. */ this.is.ui.showing[w] = false; }
    this.frame.update(this.is, null, 1 / 60, false);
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
    this.target(step, a, a.follow ?? a.who, g);
    beside(is, a, g);
    a.set(is);
    a.finished = is.party.count === 2 && ((step.done as Partial<Each>).has?.(a.who) ?? false);
    a.pic = frames(step.picture)[0]!;
    a.native = step.button ? nativeAct(is, step.button, a.who) : null;
    a.icon = actionOf(is, step, a);
    const h = is.heroes[a.who], own = h.mount ?? h, { x, z } = own.pos, d = Math.hypot(a.tx - x, a.tz - z);
    const sought = a.lay(is, x, z, d, may);
    const said = typeof step.near === 'function' ? step.near(a.who) : step.near, near = (said ?? (g.then ? Math.max(a.stop + MORE, NEAR) : Math.max(a.stop + 0.6, THERE))) + (a.at ? 1 : 0);
    around(a, d);
    const at = !a.via && (d < near || (!a.way.reached && a.way.left < (g.then ? 3.5 : 1.8)));
    a.corners = cornered(is, a);
    if (at !== a.at) {
      a.at = at;
      a.quiet = 0;
      if (at && g.then) a.caught = 1.1;
    }
    if (d < 9) clearing(is, a, is.adventures.now?.spec.friend?.());
    const mate = other(a.who);
    if (!(is.party.count === 2 && this.sides[mate].at && !this.sides[mate].finished)) stepAside(is, a, a.who, mate);
    return sought;
  }

  /** How a child gets on: a brighter or a softer way, and help when it is wanted. */
  private mind(a: Side, step: StepSpec, dt: number): void {
    const { is } = this, w = a.who, h = is.heroes[w], leads = is.input.active(w), errand = is.folk.onErrand(w);
    a.stray(dt, leads);
    lane(is, a);
    const grip = this.grips[w];
    if (!leads) grip.led = 0; else if (h.lane.on || (h.mount?.lane.on ?? false)) grip.led += dt;
    if (leads) a.wants = a.more = 0;
    a.caught -= dt;
    if (a.away || a.play > 0) a.free = PLAYTIME; else a.free -= dt;
    if (!(h.mount ?? h).going) a.walks = false;
    if (step.progress && a.level !== step.progress()) { a.level = step.progress(); a.tries = 0; }
    const soft = is.settings.all.way === 'softly' ? SOFT : 1, free = a.away || a.finished || (a.play > 0 && !a.at);
    a.show = damp(a.show, soft * (free ? FREE : 1), free ? 1.6 : 5, dt);
    a.quiet += dt;
    if (!is.party.atWork[w]) a.machine = 0; else if (a.machine === 0 && a.play > 0) a.machine = -1; else if (a.machine >= 0) a.machine += dt;
    // The hand draws the way beside a hero that stands still.
    is.ui.showing[w] = !a.at && !errand && !h.busy && h.idle > (is.input.used[w] ? 5 : 0.6) && !is.camera.staged;
    if (is.ui.showing[w] || !is.ui.learnt[w]) draws(is, a);
    this.sinceHelp += dt / (is.party.count === 2 ? 2 : 1);
    if (a.later > 0) a.later -= dt;
    if (this.hold > 0 || h.busy || errand || is.camera.staged) return;
    // The thing was touched while the hero was still at something else.
    if (a.later > 0 && !leads) { a.later = 0; if (!a.finished) { this.send(a); return; } }
    // The first place of two is done (the cloud is fetched): on to the second one without another touch.
    if (a.more > 0 && ((a.more -= dt), a.icon !== a.from) && a.goal.then && !a.finished && !(h.mount ?? h).going) { a.more = 0; this.send(a); return; }
    const here = is.input.calm < 45;
    if ((a.at || a.machine > TOGETHER) && here && !step.own && a.quiet > (a.tries > 2 ? HELP : TOGETHER)) {
      // Pressed several times, or not at all: the friend does it with them.
      if (a.tries > 2 || !a.goal.then) this.help(w, step); else this.press(w);
      a.quiet = 0;
    }
    // Pressed again and again, and nothing has come of it.
    // The thing itself was touched, and here they are.
    if (a.wants > 0 && (a.wants -= dt) > 0 && a.at && !(h.mount ?? h).going) {
      // Up the tree first, or into the crane: then the touch still counts for what is done from there.
      a.wants = a.native?.can && !a.native.can(w) && a.goal.then ? Math.max(a.wants, 5) : 0;
      if (!a.finished) this.go(w);
    }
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

  // ---- Every picture ----

  draw(): void {
    const { is, trail, sides } = this, on = this.on && !is.doors.busy, { time } = is;
    trail.begin();
    this.marker.draw(trail, time);
    this.card.show(on && (is.adventures.current !== null || this.hold > 0));
    this.card.soft(is.settings.all.way === 'softly');
    if (on && this.bird.mesh.visible) { this.bird.draw(); trail.flat('shadow', this.bird.x, this.bird.z, 0.55, 0, 1); }
    if (on && is.adventures.current) {
      const two = is.party.count === 2, T = sides.truck, U = sides.unicorn, same = shared(is, T, U);
      trail.sit(is.input.left);
      for (let i = 0; i < 2; i++) {
        const w = WHO[i]!, a = sides[w];
        if (!this.plays(w) || a.show < 0.02) continue;
        const p = (is.heroes[w].mount ?? is.heroes[w]).pos, errand = is.folk.onErrand(w);
        // Driving is the step: then the arrows lie before the wheels all the time.
        if (!a.at || (is.adventures.current.drive && is.party.atWork[w])) trail.row(a.way, p.x, p.z, p.y, w, is.reduced ? 0 : time, a.show);
        if (is.adventures.current.rides?.()) continue;
        const k = same ? Math.max(T.show, U.show) : a.show, { point: q } = a, one = same && Math.hypot(T.point.x - U.point.x, T.point.z - U.point.z) < 1.6;
        if (!same || !i) trail.place(a.x, a.z, same ? null : w, time, k * 0.85, is.reduced);
        // Two that stand apart, each on the way of its own hero, show each its own colour.
        if (!one || !i) trail.arrow(q.x, q.y, q.z, one ? null : w, time, (errand && !(one && !is.folk.onErrand(U.who))) || a.finished ? 0 : k, is.reduced);
      }
    }
    trail.end();
  }

  state(): unknown {
    const { is, sides } = this;
    return { on: this.on, ...(is.adventures.state() as object), age: +this.age.toFixed(1), helps: this.helps, blind: +this.blind.toFixed(1), lantern: this.lantern, pieces: this.trail.count, bird: this.bird.mesh.visible, truck: told(is, sides.truck), unicorn: told(is, sides.unicorn) };
  }
}
/** What every goal starts from. */
const BLANK = Object.freeze(newGoal());

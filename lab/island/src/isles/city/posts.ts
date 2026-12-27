/**
 * A hero at a post: in the crane, on the tram, before the painting wall, up in the wheel. While it is
 * there its child's finger does not steer the hero but the thing, and the hero keeps all its own ways
 * for afterwards. A post can always be left: a tap somewhere else, or a wish, takes the hero away.
 */
import { WHO, type Who } from '../../core/types.ts';
import type { Island } from '../../island.ts';
import type { StepSpec } from '../../guide/types.ts';
import { newGoal } from '../../life/wishes.ts';
import type { Verb } from '../../play/interact.ts';
import { aboard } from '../../toys/build/shared.ts';

export interface Post {
  id: string;
  /**
   * The finger leads, every step it is down: (dx, dz) is the way from the hero to the place under the
   * finger; with `stick` only the direction means something.
   */
  lead(who: Who, dx: number, dz: number, stick: boolean): void;
  /** A tap on the world. False: it was not meant for the thing, so the hero gets off and goes there. */
  tap(who: Who, x: number, z: number): boolean;
  /** The big button. */
  icon(who: Who): string;
  press(who: Who): void;
  /** Where the hero stands now: called every step, writes into the hero. */
  hold(who: Who, dt: number): void;
  /** The hero has got off. Write where it should stand. */
  left(who: Who, spot: { x: number; z: number }): void;
}

const spot = { x: 0, z: 0 }, goal = newGoal();
/** A step whose place is farther than this from the post is not about it; and so many seconds what was done stays to be seen. */
const ELSEWHERE = 6, SEEN = 1.4;

export class Posts {
  readonly at: Record<Who, Post | null> = { truck: null, unicorn: null };
  /** Seconds a hero has not been led at its post. */
  readonly still: Record<Who, number> = { truck: 0, unicorn: 0 };
  /** Seconds since a finger steered it. A press of the button does not count: the crane aims by itself between two presses, however quick they are. */
  readonly led: Record<Who, number> = { truck: 9, unicorn: 9 };
  /** When a wish last said that this hero is in the right place already. */
  private readonly kept: Record<Who, number> = { truck: -1, unicorn: -1 };
  private readonly is: Island;

  constructor(is: Island) {
    this.is = is;
    for (const w of WHO) this.borrow(w);
  }

  /** The hero's own ways, kept behind ours. */
  private borrow(w: Who): void {
    const { is, at } = this, h = is.heroes[w], steer = h.steer.bind(h), go = h.goTo.bind(h), up = h.update.bind(h);
    h.steer = (x, z, m) => {
      const p = at[w];
      if (!p) { steer(x, z, m); return; }
      this.still[w] = this.led[w] = 0;
      // A stick always asks for the same distance; a finger on the world hardly ever does.
      p.lead(w, x, z, Math.abs(Math.hypot(x, z) - 12) < 0.001 || (Math.abs(x) + Math.abs(z) <= 2 && m === 1));
    };
    h.goTo = (x, z, o = {}) => {
      const p = at[w];
      if (!p) { go(x, z, o); return; }
      if (o.then && this.kept[w] === is.time) { o.then(); return; }
      // The friend who only tags along is not called away from its work.
      if (!o.then && h.idle > 0.5) return;
      if (!o.then && p.tap(w, x, z)) return;
      this.leave(w);
      go(x, z, o);
    };
    h.update = (dt) => {
      const p = at[w];
      if (!p) { up(dt); return; }
      h.carried = true;
      p.hold(w, dt);
      up(dt);
      h.carried = false;
      h.pusher.ghost = true;
      h.air = false;
      h.depth = 0;
    };
    const verb: Verb = {
      id: 'post', who: w, rank: 3, icon: () => at[w]?.icon(w) ?? 'sparkle', can: () => at[w] !== null, run: () => { this.still[w] = 0; at[w]?.press(w); },
    };
    is.interact.addVerb(verb);
  }

  /**
   * For the goal of a wish: whoever works this machine already stays at it. Small fingers tap a picture
   * again and again, and without this every tap would call the hero off and begin the job anew.
   */
  keep(w: Who, p: Post): boolean {
    if (this.at[w] !== p) return false;
    this.kept[w] = this.is.time;
    return true;
  }

  /** True when the hero could take a post now. */
  free(w: Who): boolean {
    const h = this.is.heroes[w];
    return !this.at[w] && !h.busy && !h.mount && !aboard[w];
  }

  take(w: Who, p: Post): boolean {
    const h = this.is.heroes[w];
    if (this.at[w] === p) return true;
    // Whoever rides on this hero gets off first.
    if (h.mate?.mount === h) this.is.party.hopOff();
    if (!this.free(w)) return false;
    h.halt();
    this.at[w] = p;
    this.still[w] = 0;
    aboard[w] = true;
    this.is.sound.play('pop', { x: h.pos.x, z: h.pos.z });
    return true;
  }

  leave(w: Who): void {
    const p = this.at[w], h = this.is.heroes[w];
    if (!p) return;
    this.at[w] = null;
    aboard[w] = false;
    spot.x = h.pos.x;
    spot.z = h.pos.z;
    p.left(w, spot);
    this.is.ground.nearestOpen(spot.x, spot.z, h.feel.r + 0.1, spot);
    h.pusher.ghost = false;
    h.carried = false;
    h.rig.root.scale.setScalar(1);
    h.put(spot.x, spot.z);
    h.jolt(0, 0, 2);
    this.is.sound.play('pop', { x: spot.x, z: spot.z, pitch: 0.85 });
  }

  on(p: Post): Who | null {
    return this.at.truck === p ? 'truck' : this.at.unicorn === p ? 'unicorn' : null;
  }

  update(dt: number): void {
    this.still.truck += dt;
    this.still.unicorn += dt;
    this.led.truck += dt;
    this.led.unicorn += dt;
    const { adventures } = this.is, step = adventures.guiding ? adventures.current : null;
    if (step !== this.step) { this.step = step; this.calls = SEEN; }
    if (step && this.calls > 0 && (this.calls -= dt) <= 0) for (const w of WHO) if (this.at[w] && !this.about(step, w)) this.leave(w);
  }

  /** The step under way, and the time until whoever still sits at the machine of the last one gets off. */
  private step: StepSpec | null = null;
  private calls = 0;

  /** Is this step done at the post where this hero is? Then it stays. */
  private about(step: StepSpec, w: Who): boolean {
    if (step.button || step.near !== undefined) return true;
    goal.then = null;
    step.target(w, goal);
    const { pos } = this.is.heroes[w];
    return this.kept[w] === this.is.time || Math.hypot(goal.x - pos.x, goal.z - pos.z) < ELSEWHERE;
  }
}

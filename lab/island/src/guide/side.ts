/** One hero and its way to the step: where it goes, what its button does there, how it gets on. */
import type { Who } from '../core/types.ts';
import type { Island } from '../island.ts';
import { newGoal } from '../life/wishes.ts';
import type { Act, Offer, Verb } from '../play/interact.ts';
import { Point } from './point.ts';
import { Way } from './trail.ts';
import type { Choice, StepSpec } from './types.ts';
import { frames } from './words.ts';

/** Farther from the row than this, and a new one is laid from where the hero is. */
const LOST = 2.2;
/** A thing one looks at from farther away than this is not where to go: the arrow stands where the hero goes. From a machine (a crane) one looks far. */
const SIGHT = 9;
/** What a button does when there is nothing to do: never the answer to a step. */
const IDLE = new Set(['jump', 'horn', 'ride', 'off', 'nibble']);

/** Seconds in which the first place of a step has to be done for the hero to go on to the second one. */
const ONWARD = 9;

/** folk.doing() says which verb it will use, so that its picture can be on the button. */
export type Tagged = ((who: Who) => unknown) & { verb?: string; icon?: string };

export class Side {
  readonly who: Who;
  readonly goal = newGoal();
  readonly way = new Way();
  /** Where the big arrow is seen: over the thing, or on the way to it. */
  readonly point = new Point();
  /** Where the trail ends (tx, tz), and the thing itself under the big arrow. */
  tx = 0; tz = 0; stop = 1;
  x = 0; y = 2; z = 0;
  /** Height of the big arrow: lower where the card would hide it. */
  tip = 4;
  /** Side on which it stands beside a thing, and of which thing (lead.ts). */
  flank = 1; fromLX = NaN; fromLZ = NaN;
  /** It stands close enough, and the better side is a long way round. */
  close = false;
  /** Seconds for which it is held at the place it has just come to. */
  caught = 0;
  /** Seconds left of free play: only then do other things offer themselves. */
  free = 0;
  /** Walks by itself to the place, after a press. */
  walks = false;
  /** Seconds for which a touch on the thing itself is remembered. */
  wants = 0;
  /** Seconds for which a touch is kept that came while the hero was busy: then it goes. */
  later = 0;
  /** Which small buttons in the upper corners lie over the way or the thing (lead.ts, cornered). */
  corners = 0;
  /** Pressed once, and the step has a second place (types.ts, onward): so long it goes on there by itself, once the picture on the button is no longer this one. */
  more = 0; from = '';
  /** What this hero could do here besides the step: a touch on the hero does it. */
  own: Act | null = null;
  /** The child has touched another thing that serves as well: it goes there (types.ts, also). */
  pick: Choice | null = null;
  /** The way round to the better side of a thing was so long, and the other side is tried; -1: it is no better (lead.ts, around). */
  turned = 0;
  /** Two children: this one has done its part. */
  finished = false;
  /** Picture of the step, and the way to it on the screen (degrees), for the button that goes there. */
  pic = ''; aim = 0;
  /** How far the step was when it was looked at last. */
  level = 0;
  readonly walk: Act;
  /** Two children: whose place it goes to, when their own places are too far apart. */
  follow: Who | null = null;
  /** On the way to a puddle or a place to tip out first. */
  via = false;
  private viaX = NaN;
  at = false;
  /** 0..1 how strongly its way is drawn. */
  show = 0;
  /** Picture on the button. */
  icon = '';
  /** What the button does: the step, or a thing's own act. */
  readonly act: Act;
  native: Act | null = null;
  tries = 0;
  /** Seconds since it came here, or pressed last. */
  quiet = 0;
  /** Seconds left of playing with something else. */
  play = 0;
  /** A finger leads somewhere else. */
  away = false;
  private lost = 0;
  private was = 0;
  private tick = 0;
  /** The place before this one, and seconds for which a change back to it is not believed. */
  private lastX = NaN; private lastZ = NaN; private firm = 0; private sure = 0;
  /** Works a machine: since when, and for which step it got on (-1: an earlier one). */
  machine = 0;
  private fromX = NaN; private fromZ = NaN; private old = 9;
  private readonly offer: Offer;

  constructor(who: Who, run: () => void, go: () => void) {
    this.who = who;
    this.act = { icon: '', run, onward: true };
    this.walk = { icon: '', run: go, onward: true };
    this.offer = { act: this.act, thing: null, icon: '' };
  }

  fill(act: Act, icon: string): Offer { this.offer.act = act; this.offer.icon = icon; return this.offer; }

  fresh(): void {
    this.point.fresh();
    this.more = 0;
    this.at = this.away = false;
    this.follow = this.pick = null;
    this.turned = this.later = this.corners = 0;
    this.finished = this.walks = false;
    this.caught = this.level = this.free = this.wants = 0;
    this.fromLX = this.fromLZ = NaN;
    // Whoever still sits in something from before has to come out of it first.
    this.machine = this.machine ? -1 : 0;
    this.tries = this.quiet = this.lost = this.firm = 0;
    // Nothing of the last step is offered in this one, also not the machine they still sit in.
    this.play = 0;
    this.lastX = this.lastZ = NaN;
    this.viaX = this.fromX = NaN;
  }

  /** The goal has changed for good (the child has chosen another thing): believed at once. */
  renew(): void { this.lastX = this.lastZ = this.fromX = NaN; this.firm = this.sure = 0; }

  /** Something was done here. Where the step has a second place, the hero goes on by itself (guide.ts, mind). */
  goesOn(step: StepSpec | null): void { this.more = step?.onward ? ONWARD : 0; this.from = this.icon; }

  /** From the goal: where to go first, and where the arrow stands. */
  set(is: Island): void {
    const g = this.goal, h = is.heroes[this.who].pos;
    this.via = g.via && this.viaX !== g.vx;
    if (this.via && Math.hypot(g.vx - h.x, g.vz - h.z) < 1.3) { this.viaX = g.vx; this.via = false; }
    if (!g.via) this.viaX = NaN;
    const x = this.via ? g.vx : g.x, z = this.via ? g.vz : g.z;
    // Whoever is there has done something, and the next place is real: at once, also when it is where they were before.
    if (this.at) { this.lastX = this.lastZ = NaN; this.firm = this.sure = 0; }
    // Some wishes look at where the hero is and change their mind half way: to and fro is no way to follow.
    if ((this.firm -= 0.2) > 0 && !this.via) return;
    if (Math.hypot(x - this.tx, z - this.tz) > 3) {
      // Not at once either: what is nearest changes with every step one takes. After a press it is real.
      if (this.lastX === this.lastX && !this.at && !this.via && (this.sure += 0.2) < 1.4) return;
      this.sure = 0;
      if (Math.hypot(x - this.lastX, z - this.lastZ) < 1.5) { this.firm = 6; return; }
      this.lastX = this.tx;
      this.lastZ = this.tz;
    }
    this.tx = x;
    this.tz = z;
    this.stop = this.via ? 0.5 : g.stop;
    const look = g.look && !this.via && (is.party.atWork[this.who] || Math.hypot(g.lx - g.x, g.lz - g.z) < SIGHT);
    this.x = look ? g.lx : this.tx;
    this.z = look ? g.lz : this.tz;
    const low = Math.max(0, is.ground.height(this.x, this.z)) + 2.3;
    this.y = this.via ? low : Math.max(low, g.y + 0.4);
  }

  /** Lay the row anew when the place has moved or the hero has left it. True when it looked for a way: that is dear, and `may` is false for the second one in a step. */
  lay(is: Island, x: number, z: number, d: number, may: boolean): boolean {
    this.old += 0.2;
    const moved = !(Math.hypot(this.tx - this.fromX, this.tz - this.fromZ) < 0.8);
    this.way.follow(x, z);
    if (!moved && (this.way.off < LOST || this.old < 0.5) && this.old < 6) return false;
    if (d < 0.6) { this.way.n = 0; this.way.reached = true; this.way.left = d; return false; }
    if (!may) return false;
    this.old = 0;
    this.fromX = this.tx;
    this.fromZ = this.tz;
    this.way.find(is.ground, x, z, this.tx, this.tz);
    return true;
  }

  /** Is this finger on its way there, or does it play? */
  stray(dt: number, leads: boolean): void {
    this.play = Math.max(0, this.play - dt);
    if (!leads) { if ((this.lost -= dt * 3) <= 0) { this.lost = 0; this.away = false; } return; }
    if ((this.tick += dt) < 0.8) return;
    this.tick = 0;
    const { left } = this.way;
    this.lost = left > this.was - 0.6 && !this.at ? this.lost + 0.8 : 0;
    this.was = left;
    this.away = this.lost > 2.3;
  }
}

/** The act of a Thing or a Verb with this id, for this hero. The nearest thing, when there are several. */
export function nativeAct(is: Island, id: string, who: Who): Act | null {
  const { verbs, things } = is.interact, h = is.heroes[who].pos;
  for (let i = 0; i < verbs.length; i++) if (verbs[i]!.id === id && verbs[i]!.who === who) return verbs[i]!;
  let best: Act | null = null, bd = 1e9;
  for (let i = 0; i < things.length; i++) {
    const t = things[i]!, d = Math.hypot(t.x - h.x, t.z - h.z);
    if (t.id === id && t.on && t.acts[who] && d < bd) { bd = d; best = t.acts[who]!; }
  }
  return best;
}

/** What one can always do anyway: not worth a button while there is something to go to. The big lantern is touched by who means it. */
export const idle = (o: Offer): boolean => IDLE.has(o.thing ? o.thing.id : (o.act as Partial<Verb>).id ?? '') || o.thing?.id === 'lantern';

const iconOf = (a: Act, who: Who): string => (typeof a.icon === 'function' ? a.icon(who) : a.icon);

/** The picture of what is to be done: the step says so, or it is found out from the goal and from what stands there. */
export function actionOf(is: Island, step: StepSpec, a: Side): string {
  const { who, goal: g } = a, said = typeof step.action === 'function' ? step.action(who) : step.action;
  if (said) return said;
  if (a.native) return iconOf(a.native, who);
  const sign = (g.then as Tagged | null)?.icon;
  if (sign) return sign;
  const verb = (g.then as Tagged | null)?.verb, { verbs, things } = is.interact;
  if (verb) for (let i = 0; i < verbs.length; i++) if (verbs[i]!.id === verb && verbs[i]!.who === who) return iconOf(verbs[i]!, who);
  // Whatever stands there says what is done with it.
  let best = '', bd = 2.4;
  for (let i = 0; i < things.length; i++) {
    const t = things[i]!, act = t.acts[who], d = Math.hypot(t.x - (g.look ? g.lx : g.x), t.z - (g.look ? g.lz : g.z));
    if (!t.on || !act || IDLE.has(t.id) || d >= bd) continue;
    bd = d;
    best = iconOf(act, who);
  }
  if (best) return best;
  if (!g.then) return '';
  const all = frames(step.wish?.()?.icon ?? 'sparkle');
  return all[all.length - 1]!;
}

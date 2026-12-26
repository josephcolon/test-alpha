/**
 * Some ways lead both of them somewhere else: into a workshop, away on the ferry. When two children
 * play, nobody is simply taken along. The one who is busy elsewhere gets a big round button on its
 * own side of the screen, and it goes on when that child touches it, comes near, or has not steered
 * for a while. The first one is free all the time, and walking away calls it off.
 */
import { other, type Who } from '../core/types.ts';
import type { Island } from '../island.ts';

export interface Outing {
  /** Who wants to go. */
  who: Who;
  /** Picture on the button of the other child. */
  icon: string;
  /** Where it goes from. */
  x: number;
  z: number;
  /** Both set off. */
  go: () => void;
}

/** A child who has not steered for so long does not mind coming along. */
const STILL = 5;
/** This near the other one is there already. */
const THERE = 5;
/** This far away the first one has changed its mind. */
const AWAY = 9;

/** After so many seconds nobody waits any more. It can be asked again. */
const LONG = 40;

export class Together {
  private readonly is: Island;
  private asked = 0;
  private now: Outing | null = null;
  private close: (() => void) | null = null;

  constructor(is: Island) {
    this.is = is;
  }

  /** Somebody is being asked just now. */
  get asking(): boolean {
    return this.now !== null;
  }

  /** The other child agrees already: it plays alone, stands by, rides along or rests. */
  private agrees(o: Outing): boolean {
    const { party, heroes } = this.is, mate = heroes[other(o.who)];
    if (party.count === 1 || mate.mount || heroes[o.who].mount) return true;
    return mate.idle > STILL || Math.hypot(mate.pos.x - o.x, mate.pos.z - o.z) < THERE;
  }

  /** Go now if the other one agrees, or ask. Asking again while a question is open does nothing. */
  ask(o: Outing): void {
    if (this.agrees(o)) {
      this.drop();
      o.go();
      return;
    }
    if (this.now) return;
    const { ui, heroes, sound } = this.is, mate = other(o.who);
    this.now = o;
    this.is.party.waits = o.who;
    this.asked = 0;
    sound.play('chime', { gain: 0.6, pitch: 1.2 });
    heroes[mate].gaze(o.x, o.z, 2);
    this.close = ui.invite(mate, o.icon, () => this.go());
  }

  private go(): void {
    const o = this.now;
    this.drop();
    o?.go();
  }

  /** Nobody goes anywhere. */
  drop(): void {
    this.close?.();
    this.close = null;
    this.now = null;
    this.is.party.waits = null;
  }

  update(dt: number): void {
    const o = this.now;
    if (!o) return;
    const h = this.is.heroes[o.who];
    if (h.carried || Math.hypot(h.pos.x - o.x, h.pos.z - o.z) > AWAY || (this.asked += dt) > LONG) this.drop();
    else if (this.agrees(o)) this.go();
  }
}

/** Small wishes shown as a picture in a bubble. Any order, never timed, never wrong. A granted wish stays granted. */
import type { Events } from '../core/events.ts';
import type { Save } from '../core/save.ts';
import type { Who } from '../core/types.ts';
import type { Bubble, Ui } from '../ui/ui.ts';
import type { Friend } from './friends.ts';

/** Where the answer to a wish begins, for one hero. */
export interface Goal {
  x: number;
  y: number;
  z: number;
  /** How near is near enough. */
  stop: number;
  /** Pass (vx, vz) first: a puddle of paint, a place to tip out the load. */
  via: boolean;
  vx: number;
  vz: number;
  /** What to do on arrival. Null only points at it. */
  then: ((who: Who) => void) | null;
  /** Turn to look at (lx, lz) on arrival. */
  look: boolean;
  lx: number;
  lz: number;
  /** The other hero is asked to do it, when no child plays it. */
  friend: boolean;
}
export const newGoal = (): Goal => ({ x: 0, y: 0, z: 0, stop: 1, via: false, vx: 0, vz: 0, then: null, look: false, lx: 0, lz: 0, friend: false });

export interface WishSpec {
  /** Kept in the save: never rename it. */
  id: string;
  /** One picture, or two with an arrow between them: 'greyhouse|house'. */
  icon: string;
  /** Who has it. Null or left out: a place or an animal that is no friend. */
  by?: Friend | null;
  /** Only asked once the isle has grown this far. 0 when left out. */
  stage?: number;
  /** An endless wish: it counts for nothing and is not kept as granted. */
  passing?: boolean;
  /** Points the way from anywhere, even while other wishes are in sight. For one thing at a time: bedtime has it. */
  call?: boolean;
  /** The friend waits for a ball: a kicked one flies there by itself. */
  wantsBall?: boolean;
  /** Where the bubble floats; asked for every frame. */
  at: (out: { x: number; y: number; z: number }) => void;
  /** Looked at twice a second: is it true yet? */
  done: () => boolean;
  /** What would help now, for this hero. */
  goal: (who: Who, out: Goal) => void;
  /**
   * Makes it come true in plain sight, for a hand that has asked several times and something was always
   * in the way. Every wish that depends on where things are should have one.
   */
  help?: (who: Who) => void;
  /** Change the isle. `again` is true when this comes back from an earlier visit: then do it at once, without a show. */
  grant: (again: boolean) => void;
}
export interface Wish extends WishSpec {
  granted: boolean;
  bubble: Bubble | null;
  /** How often a hero has set off for it. */
  asked: number;
}

const p = { x: 0, y: 0, z: 0 };

/** The ids in a save, whatever came back from storage. */
export const wishesIn = (save: Save): string[] => {
  const v = save.get<unknown>('wishes', []);
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
};

export class Wishes {
  readonly list: Wish[] = [];
  private t = 0;
  private readonly save: Save;
  private readonly events: Events;
  private readonly ui: Ui;
  /** How far the isle has grown; set by the world. */
  stage: () => number = () => 0;
  /** The show when a wish comes true (sound, hearts); set by the game. */
  onGrant: (x: number, y: number, z: number) => void = () => {};
  /** A child touched the picture, or the one who wishes; set by folk.ts. */
  onAsk: (who: Who, w: Wish) => void = () => {};
  /** Only show the way, without sending anybody. */
  onHint: (who: Who, w: Wish) => void = () => {};

  constructor(save: Save, events: Events, ui: Ui) {
    this.save = save;
    this.events = events;
    this.ui = ui;
  }

  add(spec: WishSpec): void {
    const had = !spec.passing && wishesIn(this.save).includes(spec.id), w: Wish = { ...spec, granted: had, bubble: null, asked: 0 };
    this.list.push(w);
    if (had) w.grant(true); else this.show(w);
  }

  /** Take back a passing wish that was never granted. */
  drop(id: string): void {
    const i = this.list.findIndex((w) => w.id === id);
    if (i < 0) return;
    const w = this.list[i]!;
    if (w.bubble) this.ui.removeBubble(w.bubble);
    this.list.splice(i, 1);
  }

  /** Its picture appears once the isle is ready for it. One at a time over each head. */
  private show(w: Wish): void {
    if (w.bubble || w.granted || (w.stage ?? 0) > this.stage()) return;
    if (w.by) for (const o of this.list) if (o !== w && o.by === w.by && o.bubble) return;
    w.at(p);
    w.bubble = this.ui.addBubble(w.icon, p.x, p.y, p.z);
    w.bubble.call = w.call ?? false;
  }

  /** Its turn now: whatever else this friend was thinking of waits and comes back afterwards. */
  first(w: Wish): void {
    if (w.by && !w.bubble && !w.granted) for (const o of this.list) if (o.by === w.by && o.bubble) { this.ui.removeBubble(o.bubble); o.bubble = null; }
    this.show(w);
  }

  /** Is the isle ready for it? */
  ready(w: Wish): boolean { return w.granted || (w.stage ?? 0) <= this.stage(); }

  get granted(): number {
    let n = 0;
    for (const w of this.list) if (w.granted) n++;
    return n;
  }

  /** The open wish whose picture is under this tap. */
  under(px: number, py: number): Wish | null {
    const b = this.ui.bubbleAt(px, py);
    if (b) for (const w of this.list) if (w.bubble === b) return w;
    return null;
  }

  update(dt: number): void {
    this.t += dt;
    const look = this.t > 0.5;
    if (look) this.t = 0;
    // The list may grow while it is walked: granting a wish often adds the next one.
    for (let i = 0; i < this.list.length; i++) {
      const w = this.list[i]!;
      if (w.granted) continue;
      if (!w.bubble) { if (look) this.show(w); continue; }
      w.at(w.bubble);
      if (look && w.done()) this.fulfil(w);
    }
  }

  private fulfil(w: Wish): void {
    w.granted = true;
    if (w.bubble) this.ui.removeBubble(w.bubble);
    w.bubble = null;
    if (!w.passing) this.save.set('wishes', [...wishesIn(this.save), w.id]);
    w.at(p);
    this.onGrant(p.x, p.y, p.z);
    w.grant(false);
    this.events.emit('wish', { id: w.id });
  }
}

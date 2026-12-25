/** Small wishes shown as a picture in a bubble. Any order, never timed, never wrong. A granted wish stays granted. */
import type { Events } from '../core/events.ts';
import type { Save } from '../core/save.ts';
import type { Who } from '../core/types.ts';
import type { Bubble, Ui } from '../ui/ui.ts';
/** Where the answer to a wish begins, for one hero. `via` is a place to pass first (a puddle of paint, the far side of a ball). */
export interface Goal { x: number; y: number; z: number; stop: number; via: boolean; vx: number; vz: number; then: ((who: Who) => void) | null; /** Turn to look here on arrival. */ look: boolean; lx: number; lz: number; /** The friend is asked to do it, when nobody plays it. */ friend: boolean }
export interface WishSpec {
  id: string; icon: string;
  /** Where the bubble floats; ask for it every frame. */
  at: (out: { x: number; y: number; z: number }) => void;
  /** Looked at twice a second: is it true yet? */
  done: () => boolean;
  /** What would help now, for this hero. */
  goal: (who: Who, out: Goal) => void;
  /** Change the island. `again` is true when this comes back from an earlier visit: then do it at once, without a show. */
  grant: (again: boolean) => void;
}
export interface Wish extends WishSpec { granted: boolean; bubble: Bubble | null }
const p = { x: 0, y: 0, z: 0 };
/** The ids in a save, whatever came back from storage. */
export const wishesIn = (save: Save): string[] => { const v = save.get<unknown>('wishes', []); return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []; };
export class Wishes {
  readonly list: Wish[] = []; private t = 0;
  private readonly save: Save; private readonly events: Events; private readonly ui: Ui;
  /** The show when a wish comes true (sound, hearts); set by the game. */
  onGrant: (x: number, y: number, z: number) => void = () => {};
  /** A child touched the picture, or the one who wishes; set by residents.ts. */
  onAsk: (who: Who, w: Wish) => void = () => {};
  /** Only show the way, without sending anybody. */
  onHint: (who: Who, w: Wish) => void = () => {};
  constructor(save: Save, events: Events, ui: Ui) { this.save = save; this.events = events; this.ui = ui; }
  add(w: WishSpec): void {
    const had = wishesIn(this.save).includes(w.id); w.at(p); this.list.push({ ...w, granted: had, bubble: had ? null : this.ui.addBubble(w.icon, p.x, p.y, p.z) }); if (had) w.grant(true);
  }
  get granted(): number { let n = 0; for (const w of this.list) if (w.granted) n++; return n; }
  /** The open wish whose picture is under this tap. */
  under(px: number, py: number): Wish | null { const b = this.ui.bubbleAt(px, py); if (b) for (const w of this.list) if (w.bubble === b) return w; return null; }
  update(dt: number): void {
    this.t += dt; const look = this.t > 0.5; if (look) this.t = 0;
    for (let i = 0; i < this.list.length; i++) {
      const w = this.list[i]!; if (w.granted) continue; if (w.bubble) { w.at(w.bubble); }
      if (look && w.done()) { w.granted = true; if (w.bubble) this.ui.removeBubble(w.bubble); w.bubble = null; this.save.set('wishes', [...wishesIn(this.save), w.id]); w.at(p); this.onGrant(p.x, p.y, p.z); w.grant(false); this.events.emit('wish', { id: w.id }); }
    }
  }
}

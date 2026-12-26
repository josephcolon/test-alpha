import type { Who } from './types.ts';
/**
 * Things that happened, so toys and residents can react without importing each
 * other. Add your own by declaration merging:
 *   declare module '../core/events.ts' { interface IslandEvents { 'bridge:mended': { by: Who } } }
 */
export interface IslandEvents {
  /** A paintable got a new colour (or woke up from grey). */
  painted: { id: string; by: Who | null };
  woke: { id: string };
  /** Sand was moved; volume is positive for a pile, negative for a scoop. */
  sand: { x: number; z: number; volume: number };
  /** A character bumped a body or a collider. */
  bump: { who: Who; id: string; force: number };
  /** Somebody splashed into the water. */
  splash: { x: number; z: number; force: number };
  /** Something was put on a character. */
  dressed: { who: Who; slot: string; item: string | null };
  wish: { id: string };
  /** Somebody honked or whinnied. */
  hello: { who: Who; x: number; z: number };
  dusk: { on: boolean };
  /** The number of players or who is steered changed. */
  players: { count: 1 | 2; lead: Who };
}
type Fn<K extends keyof IslandEvents> = (e: IslandEvents[K]) => void;
export class Events {
  private map = new Map<string, ((e: never) => void)[]>();
  on<K extends keyof IslandEvents>(k: K, fn: Fn<K>): () => void {
    let l = this.map.get(k);
    if (!l) this.map.set(k, (l = []));
    l.push(fn as (e: never) => void);
    return () => { const i = l.indexOf(fn as (e: never) => void); if (i >= 0) l.splice(i, 1); };
  }
  /** Forget every listener: the world they belonged to is gone. */
  clear(): void { this.map.clear(); }
  emit<K extends keyof IslandEvents>(k: K, e: IslandEvents[K]): void {
    const l = this.map.get(k);
    if (l) for (let i = 0; i < l.length; i++) (l[i] as unknown as Fn<K>)(e);
  }
}

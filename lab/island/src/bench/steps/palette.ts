/** What each hand works with while it makes something: yarn colours, patterns, pots. A touch on the tray changes it at any time. */
import type { Bench } from '../bench.ts';
import type { TraySpec } from '../tray.ts';
import type { Finger, Half, Holdable } from '../types.ts';

/** A finger that has already done its work by coming down. */
export const nothingMore: Holdable = {};

export class Palette {
  private readonly b: Bench;
  /** The chosen thing of each group (the word before the colon), for each side. */
  private readonly now: [Record<string, string>, Record<string, string>] = [{}, {}];
  /** Groups where a second touch puts the thing back. */
  private readonly loose: readonly string[];
  changed: ((half: Half, group: string, value: string) => void) | null = null;

  constructor(b: Bench, loose: readonly string[] = []) {
    this.b = b;
    this.loose = loose;
  }

  /** Fill the tray and take the first thing of every group that is not loose. */
  show(items: readonly TraySpec[], was?: unknown): void {
    this.b.tray.show(items);
    const old = Array.isArray(was) ? (was as Record<string, string>[]) : [];
    for (const h of [0, 1] as const) {
      this.now[h] = {};
      for (const it of this.b.tray.items) {
        if (this.b.players === 2 && it.half !== h) continue;
        const [g, v] = split(it.id), kept = old[h]?.[g];
        if (kept === v || (!(g in this.now[h]) && !this.loose.includes(g))) this.now[h][g] = v;
      }
    }
    if (this.b.players === 1) this.now[1] = this.now[0];
    this.mark();
  }

  get(half: Half, group: string): string {
    return this.now[half][group] ?? '';
  }

  /** The finger is on the tray: take what lies there. */
  take(f: Finger): boolean {
    const it = this.b.tray.hit(f);
    if (!it) return false;
    const [g, v] = split(it.id), mine = this.now[f.half];
    mine[g] = mine[g] === v && this.loose.includes(g) ? '' : v;
    it.wobble = 1;
    this.b.sfx('pick', 1, 1.1);
    this.mark();
    this.changed?.(f.half, g, mine[g]!);
    return true;
  }

  private mark(): void {
    for (const it of this.b.tray.items) {
      const [g, v] = split(it.id);
      it.picked = this.now[this.b.players === 1 ? 0 : it.half][g] === v;
    }
  }

  pack(): unknown {
    return [{ ...this.now[0] }, { ...this.now[1] }];
  }
}
const split = (id: string): [string, string] => {
  const i = id.indexOf(':');
  return i < 0 ? ['', id] : [id.slice(0, i), id.slice(i + 1)];
};

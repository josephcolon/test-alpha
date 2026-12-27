/**
 * The thread through the whole game: tonight there is a lantern party at the treehouse. Every isle has
 * one lantern to win; with all five the party happens, and then there are new ones to win for another
 * evening. Nothing is locked: this only says where the bird would like to go next.
 */
import type { Save } from '../core/save.ts';
import { ISLES, type IsleId } from '../isles/types.ts';

const SLOT = 'lanterns';
/** Where it leads first: two green isles, then the big ones. Any other order is as good. */
const ORDER: readonly IsleId[] = ['home', 'farm', 'seaside', 'city', 'snow'];

interface Kept { round: number; won: IsleId[] }

export class Thread {
  private readonly save: Save;
  constructor(global: Save) { this.save = global; }

  private get now(): Kept {
    const r = this.save.record<unknown>(SLOT), round = Number(r.round);
    return { round: Number.isInteger(round) && round > 0 ? round : 0, won: ISLES.filter((id) => Array.isArray(r.won) && r.won.includes(id)) };
  }

  /** How many parties there have been. */
  get round(): number { return this.now.round; }
  get won(): readonly IsleId[] { return this.now.won; }
  has(id: IsleId): boolean { return this.now.won.includes(id); }
  get all(): boolean { return this.now.won.length === ISLES.length; }

  win(id: IsleId): void {
    const k = this.now;
    if (!k.won.includes(id)) this.save.set(SLOT, { round: k.round, won: [...k.won, id] });
  }

  /** The party is over: another evening, other lanterns. */
  again(): void { this.save.set(SLOT, { round: this.now.round + 1, won: [] }); }

  /** Where the bird would fly from here. Home, when all lanterns are there. */
  next(here: IsleId): IsleId {
    if (this.all) return 'home';
    const { won } = this.now, i = ORDER.indexOf(here);
    for (let k = 1; k < ORDER.length; k++) { const id = ORDER[(i + k) % ORDER.length]!; if (!won.includes(id)) return id; }
    return 'home';
  }
}

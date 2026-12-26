/**
 * Things the children made in a workshop: a boat, a cape, a cake. Kept for the whole journey, not
 * for one isle, so that what was made in the city can stand on the lawn at home.
 */
import type { Events } from '../core/events.ts';
import type { Save } from '../core/save.ts';

export interface Made {
  id: number;
  /** 'boat', 'necklace', 'tractor', ... one word per family of things. */
  kind: string;
  /** Everything needed to build the same thing again: colours, parts, patterns. Plain JSON. */
  choices: Record<string, unknown>;
  /** Where it was made. */
  isle: string;
}

declare module '../core/events.ts' {
  interface IslandEvents {
    /** Something new was made. */
    made: { thing: Made };
  }
}

/** The oldest thing of a kind makes room when there are more than this. */
const PER_KIND = 12;

const isMade = (v: unknown): v is Made => {
  const m = v as Partial<Made> | null;
  return !!m && typeof m === 'object' && typeof m.id === 'number' && typeof m.kind === 'string'
    && typeof m.isle === 'string' && !!m.choices && typeof m.choices === 'object' && !Array.isArray(m.choices);
};

export class MadeBox {
  /** Everything, oldest first. */
  readonly list: Made[] = [];
  private readonly save: Save;
  private readonly events: Events;
  private readonly isle: string;

  constructor(global: Save, events: Events, isle: string) {
    this.save = global;
    this.events = events;
    this.isle = isle;
    const old = global.get<unknown>('made', []);
    if (Array.isArray(old)) this.list = old.filter(isMade);
  }

  /** A new thing. It is saved at once. */
  add(kind: string, choices: Record<string, unknown>): Made {
    const thing: Made = { id: this.list.reduce((n, m) => Math.max(n, m.id), 0) + 1, kind, choices, isle: this.isle };
    this.list.push(thing);
    const same = this.of(kind);
    if (same.length > PER_KIND) this.list.splice(this.list.indexOf(same[0]!), 1);
    this.keep();
    this.events.emit('made', { thing });
    return thing;
  }

  /** All of one kind, oldest first. */
  of(kind: string): Made[] {
    return this.list.filter((m) => m.kind === kind);
  }

  /** The newest of a kind, or null. */
  last(kind: string): Made | null {
    for (let i = this.list.length - 1; i >= 0; i--) if (this.list[i]!.kind === kind) return this.list[i]!;
    return null;
  }

  /** Changed afterwards (painted again): give the new choices. */
  change(id: number, choices: Record<string, unknown>): void {
    const m = this.list.find((v) => v.id === id);
    if (!m) return;
    m.choices = choices;
    this.keep();
  }

  private keep(): void {
    this.save.set('made', this.list);
  }
}

/**
 * What a grown-up has chosen, for the whole journey. is.settings on every isle; app.settings in the shell.
 * It lies in the global drawer under 'settings'. Whatever comes back from there is checked: an old or
 * odd save gives the defaults, never an error.
 */
import type { Save } from '../core/save.ts';
import type { Who } from '../core/types.ts';

/** How much learning there is: now and then, about half, or in most of the endless wishes. */
export type Style = 'cozy' | 'mixed' | 'school';
export const STYLES: readonly Style[] = ['cozy', 'mixed', 'school'];
/** Whether the bird and its trail show the next step: always, faintly, or not at all. */
export type Show = 'always' | 'softly' | 'never';
export const SHOWS: readonly Show[] = ['always', 'softly', 'never'];
/** Minutes until the evening rest; 0 is no limit. */
export const LIMITS = [0, 10, 15, 20, 30] as const;
export const ALPHABET = 'abcdefghijklmnopqrstuvwxyz';

export interface Choices {
  names: Record<Who, string>;
  /** Whose half of the screen is the left one when two play. */
  left: Who;
  style: Style;
  /** Letters that are known or being learned, in order. */
  letters: string;
  /** Extra words for signs, beside those in the curriculum. */
  words: string[];
  /** Largest sum of two loads. */
  sums: number;
  /** Most things to count at once. */
  count: number;
  sound: boolean;
  music: boolean;
  /** Less motion, whatever the phone says. */
  calm: boolean;
  limit: number;
  way: Show;
}

const DEFAULTS: Choices = {
  names: { truck: 'Jojo', unicorn: 'Lina' },
  left: 'unicorn', style: 'mixed', letters: 'maspticdnobfu', words: [], sums: 5, count: 5,
  sound: true, music: false, calm: false, limit: 0, way: 'always',
};
const SLOT = 'settings';

/** Letters, spaces and a few marks; short enough for a number plate. */
export const cleanName = (v: unknown, fallback: string): string => {
  const s = typeof v === 'string' ? v.replace(/[^\p{L} '-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 10) : '';
  return s || fallback;
};
export const cleanLetters = (v: unknown): string => {
  const s = typeof v === 'string' ? [...new Set(v.toLowerCase().split(''))].filter((c) => ALPHABET.includes(c)).join('') : '';
  return s || DEFAULTS.letters;
};
export const cleanWords = (v: unknown): string[] => {
  const list = typeof v === 'string' ? v.split(/[\s,;]+/) : Array.isArray(v) ? v : [];
  return [...new Set(list.filter((w): w is string => typeof w === 'string').map((w) => w.toLowerCase().replace(/[^a-z]/g, '')).filter((w) => w.length > 1 && w.length < 8))].slice(0, 24);
};
const whole = (v: unknown, a: number, b: number, fallback: number): number => {
  const n = typeof v === 'number' ? Math.round(v) : NaN;
  return n >= a && n <= b ? n : fallback;
};

export function cleanChoices(raw: Record<string, unknown>): Choices {
  const names = (raw.names && typeof raw.names === 'object' ? raw.names : {}) as Record<string, unknown>;
  const flag = (k: 'sound' | 'music' | 'calm'): boolean => (typeof raw[k] === 'boolean' ? (raw[k] as boolean) : DEFAULTS[k]);
  return {
    names: { truck: cleanName(names.truck, DEFAULTS.names.truck), unicorn: cleanName(names.unicorn, DEFAULTS.names.unicorn) },
    left: raw.left === 'truck' ? 'truck' : 'unicorn',
    style: STYLES.find((s) => s === raw.style) ?? DEFAULTS.style,
    letters: cleanLetters(raw.letters),
    words: cleanWords(raw.words),
    sums: whole(raw.sums, 2, 10, DEFAULTS.sums),
    count: whole(raw.count, 2, 5, DEFAULTS.count),
    sound: flag('sound'), music: flag('music'), calm: flag('calm'),
    limit: LIMITS.find((m) => m === raw.limit) ?? 0,
    way: SHOWS.find((w) => w === raw.way) ?? DEFAULTS.way,
  };
}

export class Settings {
  private now: Choices;
  private readonly save: Save;
  private readonly listeners: ((now: Choices) => void)[] = [];

  constructor(save: Save) {
    this.save = save;
    this.now = cleanChoices(save.record<unknown>(SLOT));
  }

  get all(): Readonly<Choices> {
    return this.now;
  }
  get names(): Readonly<Record<Who, string>> {
    return this.now.names;
  }
  get left(): Who {
    return this.now.left;
  }
  get style(): Style {
    return this.now.style;
  }

  /** Change some of it. Saved at once; everybody who listens hears of it. */
  set(part: Partial<Choices>): void {
    this.now = cleanChoices({ ...this.now, ...part });
    this.save.set(SLOT, this.now);
    for (const fn of this.listeners) fn(this.now);
  }

  /** Read the drawer again, after it was emptied. */
  reload(): void {
    this.now = cleanChoices(this.save.record<unknown>(SLOT));
    for (const fn of this.listeners) fn(this.now);
  }

  /** For the shell, which lives as long as the page. An isle asks when it needs to know. */
  onChange(fn: (now: Choices) => void): void {
    this.listeners.push(fn);
    fn(this.now);
  }
}

/**
 * is.learn: asks for something to learn that fits this child just now. Any isle, toy or bench may use it:
 *
 *   const n = is.learn.count('truck');          // 3
 *   const { word, letter } = is.learn.letter('unicorn');   // 'moon', 'm'
 *   is.learn.note('count', 'truck', clean);     // afterwards: did it work without help?
 *
 * It adapts quietly: two in a row without help make the next one a little richer, two with help a
 * little plainer. No child ever sees that, and nothing is ever counted against anybody. The grown-up's
 * settings are the frame: which letters, how far sums go, how much there is of all this.
 */
import type { Rng } from '../core/rng.ts';
import type { Save } from '../core/save.ts';
import { WHO, type Who } from '../core/types.ts';
import type { Job } from './job.ts';
import type { Settings } from '../shell/settings.ts';
import { COLOURS, PATTERNS, SHAPES, WORDS, soundsLike, type ColourId, type ShapeId, type Word } from './curriculum.ts';

export type Skill = 'count' | 'letter' | 'sum' | 'pattern' | 'shape';
export interface Letter { letter: string; /** The picture that begins with it. */ word: string; /** Another picture with the same first sound, or null. */ twin: string | null }
export interface Sum { a: number; b: number; total: number }
export interface Pattern { /** Colours in the order in which they repeat. */ unit: { id: ColourId; hex: number }[]; name: string }

interface Mark { level: number; run: number }
/** Where each of them begins: 0 is the plainest, 4 the richest. */
const START: Record<Who, Record<Skill, number>> = {
  truck: { count: 1, letter: 0, sum: 0, pattern: 0, shape: 1 },
  unicorn: { count: 3, letter: 2, sum: 1, pattern: 1, shape: 3 },
};
const TOP = 4, TWICE = 2;
/** How often a learning wish may come when it is its turn. */
const SHARE = { cozy: 0.3, mixed: 0.65, school: 1 } as const;
const SLOT = 'learn';

export class Learn {
  /** What stands about on this isle just now (asks.ts). */
  readonly jobs: Job[] = [];
  private readonly save: Save;
  private readonly settings: Settings;
  private readonly rng: Rng;
  private readonly marks: Record<Who, Record<Skill, Mark>>;
  /** The last few answers of each kind, so that they do not come back at once. */
  private readonly lately = new Map<string, string[]>();

  constructor(global: Save, settings: Settings, rng: Rng) {
    this.save = global;
    this.settings = settings;
    this.rng = rng;
    const old = global.record<unknown>(SLOT);
    this.marks = { truck: this.read(old, 'truck'), unicorn: this.read(old, 'unicorn') };
  }

  private read(old: Record<string, unknown>, who: Who): Record<Skill, Mark> {
    const had = (old[who] && typeof old[who] === 'object' ? old[who] : {}) as Record<string, unknown>, out = {} as Record<Skill, Mark>;
    for (const skill of Object.keys(START[who]) as Skill[]) {
      const v = had[skill], level = typeof v === 'number' && v >= 0 && v <= TOP ? Math.round(v) : START[who][skill];
      out[skill] = { level, run: 0 };
    }
    return out;
  }

  /** 0..4, for a toy that wants to choose for itself. */
  level(who: Who, skill: Skill): number {
    return this.marks[who][skill].level;
  }

  /** How it went. `clean` is true when it worked without help. */
  note(skill: Skill, who: Who, clean: boolean): void {
    const m = this.marks[who][skill];
    m.run = clean ? Math.max(1, m.run + 1) : Math.min(-1, m.run - 1);
    if (Math.abs(m.run) < TWICE) return;
    const next = Math.max(0, Math.min(TOP, m.level + Math.sign(m.run)));
    m.run = 0;
    if (next === m.level) return;
    m.level = next;
    const all: Record<string, Record<string, number>> = {};
    for (const w of WHO) all[w] = Object.fromEntries(Object.entries(this.marks[w]).map(([k, v]) => [k, v.level]));
    this.save.set(SLOT, all);
  }

  /** Something is being carried about already. One such job at a time is enough. */
  get busy(): boolean {
    return this.jobs.some((j) => !j.done);
  }

  /** Whether an endless wish may be a learning one this time. The grown-up's style decides. */
  get turn(): boolean {
    return this.rng.next() < SHARE[this.settings.style];
  }

  private pick<T>(kind: string, pool: readonly T[], name: (v: T) => string): T {
    const last = this.lately.get(kind) ?? [], fresh = pool.filter((v) => !last.includes(name(v))), got = this.rng.pick(fresh.length ? fresh : pool);
    last.push(name(got));
    if (last.length > Math.min(3, pool.length >> 1)) last.shift();
    this.lately.set(kind, last);
    return got;
  }

  /** How many: 2 up to what the grown-up allows, never above 5. */
  count(who: Who): number {
    const top = Math.max(2, Math.min(this.settings.all.count, 2 + this.level(who, 'count'))), low = Math.max(2, top - 1);
    return this.pick('count' + who, low === top ? [top] : [low, top], String);
  }

  /** A letter with a picture that begins with it. */
  letter(who: Who): Letter {
    const known = this.settings.all.letters.split('').filter((l) => soundsLike(l).length > 0);
    // Early on only letters whose twin picture is there, and the first ones that were learned.
    const twins = known.filter((l) => soundsLike(l).length > 1), many = 4 + this.level(who, 'letter') * 3, pool = (twins.length ? twins : known).slice(0, many);
    const letter = this.pick('letter', pool.length ? pool : ['m'], String), words = soundsLike(letter), word = this.pick('word' + letter, words, (w) => w.word);
    return { letter, word: word.word, twin: words.find((w) => w !== word)?.word ?? null };
  }

  /** Pictures that begin with none of these letters: for the other doors. */
  others(letters: string, n: number): string[] {
    const out: string[] = [], pool = WORDS.filter((w) => !letters.includes(w.sound));
    while (out.length < n) {
      const w = this.rng.pick(pool);
      if (!out.some((o) => o[0] === w.sound)) out.push(w.word);
    }
    return out;
  }

  /** A word to read, with a picture if there is one: three letters that can be sounded out, or one of the grown-up's own. */
  word(who: Who): { word: string; picture: string | null } {
    const own = this.settings.all.words, short = WORDS.filter((w) => w.short), list: Word[] = who === 'unicorn' ? short : short.slice(0, 5);
    if (own.length && this.rng.next() < 0.5) {
      const word = this.pick('own', own, String);
      return { word, picture: WORDS.some((w) => w.word === word) ? word : null };
    }
    const { word } = this.pick('read', list, (w) => w.word);
    return { word, picture: word };
  }

  /** Two loads that are put together. */
  sum(who: Who): Sum {
    const top = Math.min(this.settings.all.sums, 3 + this.level(who, 'sum') * 2), all: Sum[] = [];
    for (let a = 1; a <= 5; a++) for (let b = 1; b <= a; b++) if (a + b <= top && a + b >= Math.max(2, top - 3)) all.push({ a, b, total: a + b });
    return this.pick('sum', all.length ? all : [{ a: 1, b: 1, total: 2 }], (s) => `${s.a}+${s.b}`);
  }

  /** What repeats, and in which colours. */
  pattern(who: Who): Pattern {
    const name = this.pick('pattern', PATTERNS.slice(0, 1 + this.level(who, 'pattern')), String), own: Record<string, { id: ColourId; hex: number }> = {}, pool = [...COLOURS.slice(0, 4)];
    for (const c of name) own[c] ??= pool.splice(this.rng.int(0, pool.length - 1), 1)[0]!;
    return { name, unit: name.split('').map((c) => own[c]!) };
  }

  colour(who: Who): { id: ColourId; hex: number } {
    return this.pick('colour', who === 'truck' ? COLOURS.slice(0, 4) : COLOURS, (c) => c.id);
  }

  /** Different shapes, the plain ones first. */
  shapes(who: Who): ShapeId[] {
    const n = Math.min(4, 2 + (this.level(who, 'shape') + 1 >> 1)), pool = [...SHAPES.slice(0, Math.max(3, 2 + this.level(who, 'shape')))], out: ShapeId[] = [];
    while (out.length < n && pool.length) out.push(pool.splice(this.rng.int(0, pool.length - 1), 1)[0]!);
    return out;
  }

  shape(who: Who): ShapeId {
    return this.pick('shape', SHAPES.slice(0, 2 + Math.max(1, this.level(who, 'shape'))), String);
  }

  /** The name on the plate, lowercase as all letters here. */
  name(who: Who): string {
    return this.settings.names[who].toLowerCase();
  }

  state(): unknown {
    return Object.fromEntries(WHO.map((w) => [w, Object.fromEntries(Object.entries(this.marks[w]).map(([k, v]) => [k, v.level]))]));
  }
}

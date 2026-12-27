/**
 * Which step is the next one. There always is exactly one: authored adventures first (near, new, and in
 * turns what suits each hero), then little rounds of whatever the friends wish for, then the ferry to
 * the next lantern. guide.ts shows it; nothing here draws.
 */
import type { Who } from '../core/types.ts';
import { other } from '../core/types.ts';
import type { Island } from '../island.ts';
import type { IsleId } from '../isles/types.ts';
import type { Friend } from '../life/friends.ts';
import type { Wish } from '../life/wishes.ts';
import { stepsOf, type Steps } from './steps.ts';
import { Thread } from './thread.ts';
import type { AdventureSpec, StepSpec } from './types.ts';

/** Wishes in one round when nobody wrote an adventure. */
const ROUND = 3;
/** So many adventures on an isle win its lantern when none of them says so itself. */
const EARNED = 3;
/** For so many seconds after an isle has opened what calls may still take the place of a story that has just begun. */
const SETTLED = 6;
/** Calm seconds between two adventures: the bird only sits there, and they may play. */
const BREATH = 9;

interface Kept {
  /** In which round of the lanterns each adventure was finished last. */
  done: Record<string, number>;
  /** The one under way and its step. */
  now: string;
  step: number;
  /** Finished here in this round of lanterns. */
  count: number;
  round: number;
}

export interface Running { spec: AdventureSpec; step: number; /** Ticked, by index. */ ticks: boolean[] }

export class Adventures {
  readonly list: AdventureSpec[] = [];
  readonly thread: Thread;
  readonly step: Steps;
  /** The one under way. Null only before the first look. */
  now: Running | null = null;
  /** The way is being shown just now; set by guide.ts. */
  guiding = false;
  /** The night was called by a story: whoever sails on now arrives in a new morning. */
  dawn = false;
  /** Something was ticked; a whole adventure is over (`won`: and with it the lantern); a new step begins. */
  onTick: (r: Running, step: StepSpec) => void = () => {};
  onOver: (r: Running, won: boolean) => void = () => {};
  onStep: (step: StepSpec) => void = () => {};

  private readonly is: Island;
  private readonly kept: Kept;
  /** What did not want to come true on this visit: others first. */
  private readonly tired = new Set<string>();
  /** Would not begin on this visit, because everything in them is true already. */
  private readonly over = new Set<string>();
  /** Stories that never run out, and which one is next. */
  private readonly tales: { id: string; make: () => AdventureSpec | null }[] = [];
  private told = 0;
  private nextTale = 0;
  private turn: Who;
  private lastBy: Friend | null = null;
  /** Adventures since the isle was opened, and the count at which the ferry is offered again. */
  private since = 0;
  private sail = 1;
  private n = 0;
  /** Until then nothing new begins. */
  private rest = 0;
  /** Something that calls (bedtime) and waits until the adventure under way is over. */
  private due: Wish | null = null;
  /** An adventure that was interrupted by something a child touched. */
  private waiting: { spec: AdventureSpec; step: number } | null = null;

  constructor(is: Island) {
    this.is = is;
    this.thread = new Thread(is.global);
    this.step = stepsOf(is);
    this.turn = 'truck';
    const r = is.save.record<unknown>('adventures'), done = r.done && typeof r.done === 'object' ? (r.done as Record<string, unknown>) : {}, whole = (v: unknown): number => (Number.isInteger(v) && (v as number) > 0 ? (v as number) : 0);
    this.kept = { done: {}, now: typeof r.now === 'string' ? r.now : '', step: whole(r.step), count: whole(r.count), round: whole(r.round) };
    for (const [k, v] of Object.entries(done)) if (typeof v === 'number') this.kept.done[k] = v;
    // The game was closed while the party still glowed: then the new evening has begun meanwhile.
    if (is.id === 'home' && this.thread.all && this.partied) this.thread.again();
    if (this.kept.round !== this.thread.round) { this.kept.round = this.thread.round; this.kept.count = 0; }
  }

  /** Called by an isle while it is built. */
  add(spec: AdventureSpec): void {
    if (!spec.steps.length) throw new Error('adventure without steps: ' + spec.id);
    this.list.push(spec);
  }

  /**
   * A small adventure of 2 to 4 steps that can be told again and again, a little different each time.
   * They are asked in turn when the authored ones are done; `make` gives null when it does not fit just now.
   */
  endless(id: string, make: () => AdventureSpec | null): void { this.tales.push({ id, make }); }

  get current(): StepSpec | null { return this.now ? this.now.spec.steps[this.now.step] ?? null : null; }

  /** An adventure is over, and the next one has not begun. */
  get resting(): boolean { return !this.now && this.is.time < this.rest; }

  /** The wish that is the next step, for its bubble. */
  get wish(): Wish | null { return this.current?.wish?.() ?? null; }

  /** The hero who leads gets something of its own first. */
  begin(who: Who): void { this.turn = who; }

  /** A child touched a wish: that is what comes next. The other adventure waits. */
  want(w: Wish): void {
    if (w.granted || this.wish === w) return;
    const r = this.now;
    if (r && this.list.includes(r.spec)) this.waiting = { spec: r.spec, step: r.step };
    this.start(this.only(w), 0);
  }

  private only(w: Wish): AdventureSpec { return { id: 'wish:' + w.id, friend: () => w.by ?? null, steps: [this.step.wish(w.id)] }; }

  /** It is time for bed: on every isle the way leads home then. */
  get bedtime(): boolean { return this.is.day.t > 0.6 && !this.dawn; }

  /** Where the bird leads from here: home when it is late, else to the next lantern. */
  get heading(): IsleId {
    const { id, session: { later } } = this.is;
    return this.bedtime && id !== 'home' ? 'home' : later && later !== id && !this.bedtime ? later : this.thread.next(id);
  }

  /** Look whether the step is done. Five times a second. */
  update(): void {
    const { list } = this.is.wishes, r = this.now;
    this.due = null;
    for (let i = 0; i < list.length; i++) {
      const w = list[i]!;
      if (w.call && !w.granted && w.bubble && this.wish !== w && !this.tired.has(w.id)) this.due = w;
    }
    // Bedtime comes between two adventures: nobody is sent somewhere and turned round half way. Only what has just been said, or the ferry, gives way.
    if (this.due && (!r || r.spec.id === 'ferry' || this.is.time < SETTLED)) this.want(this.due);
    if (!this.now) { if (!this.resting) this.choose(); return; }
    const step = this.current;
    if (step && step.can?.() !== false && !step.done()) return;
    if (step) this.tick(step);
  }

  /** It cannot be done just now, however hard they try: go on. */
  giveUp(): void {
    const w = this.wish, step = this.current;
    if (w) this.tired.add(w.id);
    if (step) this.tick(step);
  }

  private tick(step: StepSpec): void {
    const r = this.now!;
    r.ticks[r.step] = true;
    step.end?.();
    this.onTick(r, step);
    r.step++;
    if (this.enter()) return;
    this.finish(r);
  }

  /** Go to the first step that is not true yet. False when there is none. */
  private enter(): boolean {
    const r = this.now!, { steps } = r.spec;
    for (; r.step < steps.length; r.step++) {
      const s = steps[r.step]!;
      if (s.can?.() !== false) {
        s.begin?.();
        if (!s.done()) { this.keep(); this.onStep(s); return true; }
        s.end?.();
      }
      r.ticks[r.step] = true;
    }
    return false;
  }

  private start(spec: AdventureSpec, step: number): boolean {
    if (this.now) this.current?.end?.();
    this.now = { spec, step, ticks: spec.steps.map((_, i) => i < step) };
    if (this.enter()) return true;
    this.now = null;
    return false;
  }

  private finish(r: Running): void {
    const { id } = this.is, { spec } = r, round = this.thread.round;
    this.now = null;
    this.since++;
    this.lastBy = spec.friend?.() ?? null;
    if (spec.suits) this.turn = other(spec.suits);
    // One wish that was only touched in between counts as well: they did it.
    if (this.kept.round !== round) { this.kept.round = round; this.kept.count = 0; }
    if (spec.id !== 'ferry') this.kept.count++;
    // After the party it is a new evening already, a moment before the lanterns say so: nothing done now comes round twice.
    if (this.list.includes(spec)) this.kept.done[spec.id] = round + (id === 'home' && this.thread.all && this.partied ? 1 : 0);
    // On another evening its own adventure may have nothing left to do: then it is won like anywhere else.
    const own = this.list.some((a) => a.lantern && !this.over.has(a.id)), won = !this.thread.has(id) && (spec.lantern === true || (!own && this.kept.count >= EARNED));
    if (won) this.thread.win(id);
    this.kept.now = '';
    this.kept.step = 0;
    this.keep();
    spec.payoff?.();
    this.is.grow.rise();
    this.onOver(r, won);
    if (won) this.sail = this.since;
    // Within an adventure there is never a gap; between two there is a breath.
    if (spec.id === 'ferry') this.choose(); else this.rest = this.is.time + BREATH;
  }

  private get partied(): boolean { return this.kept.done.party === this.thread.round; }

  private keep(): void {
    const { kept, now } = this;
    if (now) { kept.now = this.list.includes(now.spec) ? now.spec.id : ''; kept.step = now.step; }
    this.is.save.set('adventures', { ...kept, done: { ...kept.done } });
  }

  // ---- What comes next ----

  private choose(): void {
    const { kept, is } = this;
    if (this.due && !this.due.granted && !this.tired.has(this.due.id) && this.start(this.only(this.due), 0)) return;
    if (kept.now) {
      const a = this.list.find((s) => s.id === kept.now), step = kept.step;
      kept.now = '';
      if (a && a.when?.() !== false && step < a.steps.length && this.start(a, step)) return;
    }
    const w = this.waiting;
    this.waiting = null;
    if (w && this.start(w.spec, w.step)) return;
    // The lantern of this isle is won: the ferry waits. Whoever would rather stay gets another round first.
    if (this.thread.has(is.id) && !(this.thread.all && is.id === 'home') && this.since >= this.sail && this.ferry()) return;
    for (const a of this.ranked()) { if (this.start(a, 0)) return; this.over.add(a.id); }
    // Two stories, then a round of what the friends wish for.
    if (this.told++ % 3 < 2 ? this.tale() || this.friends() : this.friends() || this.tale()) return;
    this.ferry();
  }

  private friends(): boolean {
    const round = this.round();
    return round !== null && this.start(round, 0);
  }

  private tale(): boolean {
    const { tales } = this, n = tales.length;
    for (let i = 0; i < n; i++) {
      const k = (this.nextTale + i) % n, spec = tales[k]!.make();
      if (!spec || !this.start({ ...spec, id: `${tales[k]!.id}#${this.n++}` }, 0)) continue;
      this.nextTale = (k + 1) % n;
      return true;
    }
    return false;
  }

  private ferry(): boolean {
    this.sail = this.since + 2;
    return this.start({ id: 'ferry', steps: [this.step.ferry(() => this.heading)] }, 0);
  }

  /** They were on the map and stayed here: then something else first. */
  stayed(): void {
    if (this.now?.spec.id !== 'ferry') return;
    this.since++;
    this.sail = this.since + 1;
    this.now = null;
    this.rest = 0;
  }

  /** Is its friend there already? A stage counts as reached a second before those who come with it have moved in. */
  private moved(a: AdventureSpec): boolean {
    try { a.friend?.(); return true; } catch { return false; }
  }

  private ranked(): AdventureSpec[] {
    const { round } = this.thread, h = this.is.heroes[this.is.party.lead].pos;
    const score = (a: AdventureSpec): number => {
      const f = a.friend?.() ?? null, first = this.turn;
      return (a.order ?? 0) * 10 + (a.suits && a.suits !== first ? 6 : 0) + (f && f === this.lastBy ? 4 : 0) + (f ? Math.hypot(f.x - h.x, f.z - h.z) * 0.15 : 0);
    };
    return this.list.filter((a) => (this.kept.done[a.id] ?? -1) < round && a.when?.() !== false && !this.tired.has(a.id) && this.moved(a)).sort((a, b) => score(a) - score(b));
  }

  /** What the friends wish for just now, from one to the next: at most ROUND of them. */
  private round(): AdventureSpec | null {
    const p = { x: 0, y: 0, z: 0 }, at = { ...this.is.heroes[this.is.party.lead].pos }, picked: Wish[] = [];
    let open = this.is.wishes.list.filter((w) => !w.granted && w.bubble && !w.call && !this.tired.has(w.id));
    // Everything was too hard? Then try it all again, and the ferry in between.
    if (!open.length && this.tired.size) { this.tired.clear(); return null; }
    while (open.length && picked.length < ROUND) {
      let best = open[0]!, bd = 1e9;
      for (const w of open) {
        w.at(p);
        const d = Math.hypot(p.x - at.x, p.z - at.z) + (w.by && w.by === this.lastBy ? 12 : 0);
        if (d < bd) { bd = d; best = w; }
      }
      best.at(p);
      at.x = p.x;
      at.z = p.z;
      picked.push(best);
      open = open.filter((w) => w !== best);
    }
    if (!picked.length) return null;
    return { id: 'round:' + this.n++, friend: () => picked[picked.length - 1]!.by ?? null, steps: picked.map((w) => this.step.wish(w.id)) };
  }

  /** For tests, and for whoever wants to know. */
  state(): unknown {
    const r = this.now;
    return { id: r?.spec.id ?? null, step: r?.step ?? -1, of: r?.spec.steps.length ?? 0, caption: this.current?.caption ?? '', resting: this.resting, done: Object.keys(this.kept.done), since: this.since, won: this.thread.won, round: this.thread.round };
  }
}

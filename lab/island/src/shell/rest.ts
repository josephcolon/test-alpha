/**
 * The end of the day, when a grown-up has set one. The evening comes, everything may be finished in
 * peace, and a little later the picture grows dark and both sleep. It says how to go on: a grown-up
 * holds the sun. Without a limit none of this ever happens.
 */
import type { Save } from '../core/save.ts';
import { addIcon, icon } from '../ui/icons.ts';
import { Hold } from './hold.ts';
import type { Settings } from './settings.ts';

addIcon('sleepers', '<path d="M43 5a13 13 0 1 0 14 17A11 11 0 0 1 43 5z" fill="#ffd86e"/><path d="M4 40c0-7 5-11 12-11s12 4 12 11v4H4z" fill="#ffc94d"/><path d="M34 40c0-7 5-11 12-11s12 4 12 11v4H34z" fill="#ffc6de"/><path d="M9 38c2 2 4 2 6 0M18 38c2 2 4 2 6 0M39 38c2 2 4 2 6 0M48 38c2 2 4 2 6 0" stroke="#4a4060" stroke-width="2.500" stroke-linecap="round" fill="none"/><path d="M2 44h60v12H2z" fill="#a98bf0"/>');

const SLOT = 'today';
/** Seconds between the coming of the evening and the rest: time for lanterns, and to finish something. */
const LAST = 150;

export interface RestWorld {
  /** Somebody is playing just now. */
  playing: boolean;
  /** In the middle of something: a workshop, a trip, bedtime. */
  busy: boolean;
  /** Both lie in bed at home already. */
  asleep: boolean;
  dusk(): void;
  sleep(on: boolean): void;
}

export class Rest {
  resting = false;
  private readonly save: Save;
  private readonly settings: Settings;
  private readonly el: HTMLElement;
  private readonly hold: Hold;
  private readonly world: () => RestWorld;
  /** Seconds played today. */
  private sec: number;
  private evening = -1;
  /** The limit was over before this page was opened. */
  private late: boolean;
  private kept = 0;

  constructor(save: Save, settings: Settings, root: HTMLElement, world: () => RestWorld) {
    this.save = save;
    this.settings = settings;
    this.world = world;
    const old = save.record<unknown>(SLOT);
    this.sec = old.day === this.day() && typeof old.sec === 'number' && old.sec >= 0 ? old.sec : 0;
    this.late = this.over;
    this.el = document.createElement('div');
    this.el.className = 'rest';
    this.el.innerHTML = `${icon('sleepers')}<p>Good night. See you soon.</p>`;
    this.hold = new Hold('sun', 'hold for a new day', 'Grown-ups: hold for a new day', 'wake', () => this.wake());
    this.el.append(this.hold.el);
    root.append(this.el);
    for (const t of ['pointerdown', 'pointermove', 'pointerup'] as const) this.el.addEventListener(t, (e) => e.stopPropagation());
  }

  private day(): string {
    const d = new Date();
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  }

  private keep(): void {
    this.save.set(SLOT, { day: this.day(), sec: Math.round(this.sec) });
  }

  /** The bed at home asks: may a new morning simply be tapped? Not when the day is over. */
  get over(): boolean {
    const { limit } = this.settings.all;
    return limit > 0 && this.sec >= limit * 60;
  }

  tick(dt: number): void {
    this.hold.tick(dt);
    const w = this.world();
    if (this.resting) {
      if (!this.over) this.wake();
      return;
    }
    if (!w.playing) return;
    this.sec += dt;
    if ((this.kept += dt) > 10) {
      this.kept = 0;
      this.keep();
    }
    if (!this.over) { this.evening = -1; return; }
    if (this.evening < 0) {
      // Rested already today and only closed and opened again: then it is soon time.
      this.evening = this.late ? LAST - 6 : 0;
      this.late = false;
      w.dusk();
    }
    this.evening += dt;
    if (w.busy || (this.evening < LAST && !w.asleep)) return;
    this.resting = true;
    this.keep();
    this.el.classList.add('on');
    w.sleep(true);
  }

  private wake(): void {
    this.sec = 0;
    this.evening = -1;
    this.resting = false;
    this.keep();
    this.el.classList.remove('on');
    this.world().sleep(false);
  }
}

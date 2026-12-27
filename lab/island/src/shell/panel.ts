/**
 * The page for grown-ups, behind a button that is held for three seconds. Five leaves, because the
 * phone lies on its side and nothing here may need scrolling. Everything counts at once; there is
 * nothing to confirm except starting fresh, which is held again.
 */
import type { Who } from '../core/types.ts';
import { addIcon, icon } from '../ui/icons.ts';
import { Hold } from './hold.ts';
import { ALPHABET, LIMITS, cleanWords, type Settings } from './settings.ts';

addIcon('leaf:who', '<circle cx="21" cy="21" r="11" fill="#ffa9ca"/><circle cx="43" cy="21" r="11" fill="#ffc94d"/><path d="M4 56c0-26 34-26 34 0zM26 56c0-26 34-26 34 0z" fill="#8a80a8"/>');
addIcon('leaf:learn', '<rect x="6" y="10" width="52" height="44" rx="9" fill="#8fdcb4"/><text x="32" y="43" text-anchor="middle" font-family="Andika, sans-serif" font-weight="700" font-size="32" fill="#4a4060">a b</text>');
addIcon('leaf:phone', '<rect x="17" y="4" width="30" height="56" rx="8" fill="#8a80a8"/><rect x="21" y="11" width="22" height="38" rx="3" fill="#d8f2fb"/><path d="M32 40V21M24 29l8-8 8 8" stroke="#4a4060" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>');

export interface PanelHooks {
  /** Everything of this isle, or of the whole journey, begins again. */
  freshIsle(): void;
  freshAll(): void;
  /** Address of the older game, or null when this page is served without it. */
  classic: string | null;
  installed: boolean;
  closed(): void;
}
type Leaf = 'who' | 'learn' | 'sound' | 'evening' | 'phone';
const LEAVES: readonly { id: Leaf; icon: string; name: string }[] = [
  { id: 'who', icon: 'leaf:who', name: 'Players' },
  { id: 'learn', icon: 'leaf:learn', name: 'Learning' },
  { id: 'sound', icon: 'soundOn', name: 'Sound' },
  { id: 'evening', icon: 'moon', name: 'Evening' },
  { id: 'phone', icon: 'leaf:phone', name: 'Phone' },
];

const make = (tag: string, cls = '', html = ''): HTMLElement => {
  const e = document.createElement(tag);
  e.className = cls;
  e.innerHTML = html;
  return e;
};

export class Panel {
  readonly el = make('div', 'grown');
  private readonly page = make('div', 'page');
  private readonly tabs: HTMLElement[] = [];
  private readonly settings: Settings;
  private readonly hooks: PanelHooks;
  private readonly holds: Hold[] = [];
  /** Something here was pressed since it opened. */
  private pressed = false;

  constructor(root: HTMLElement, settings: Settings, hooks: PanelHooks) {
    this.settings = settings;
    this.hooks = hooks;
    const sheet = make('div', 'sheet'), side = make('div', 'side');
    for (const l of LEAVES) {
      const b = this.button('tab', icon(l.icon) + `<em>${l.name}</em>`, 'grown-ups: ' + l.name.toLowerCase(), () => this.turn(l.id));
      b.dataset.leaf = l.id;
      side.append(b);
      this.tabs.push(b);
    }
    sheet.append(side, this.page, this.button('shut', '<svg viewBox="0 0 64 64"><path d="M16 34l11 11 21-26" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>', 'grown-ups: done', () => this.open(false)));
    this.el.append(sheet);
    root.append(this.el);
    // The finger that held the wheel is lifted over this page: its click belongs to nothing here.
    this.el.addEventListener('pointerdown', () => { this.pressed = true; }, true);
    this.el.addEventListener('keydown', () => { this.pressed = true; }, true);
    this.el.addEventListener('click', (e) => { if (!this.pressed) { e.stopPropagation(); e.preventDefault(); } }, true);
    // Nothing from here reaches the game underneath.
    for (const t of ['pointerdown', 'pointermove', 'pointerup'] as const) this.el.addEventListener(t, (e) => e.stopPropagation());
    for (const t of ['keydown', 'keyup'] as const) this.el.addEventListener(t, (e) => e.stopPropagation());
  }

  get isOpen(): boolean {
    return this.el.classList.contains('on');
  }

  open(on: boolean): void {
    if (on === this.isOpen) return;
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.pressed = false;
    this.el.classList.toggle('on', on);
    if (on) this.turn('who'); else this.hooks.closed();
  }

  tick(dt: number): void {
    if (this.isOpen) for (const h of this.holds) h.tick(dt);
  }

  private button(cls: string, html: string, label: string, run: () => void): HTMLButtonElement {
    const b = make('button', cls, html) as HTMLButtonElement;
    b.type = 'button';
    b.dataset.tap = label;
    b.setAttribute('aria-label', label);
    b.addEventListener('click', run);
    return b;
  }

  private line(title: string, ...rest: HTMLElement[]): HTMLElement {
    const r = make('div', 'line'), box = make('div', 'opts');
    box.append(...rest);
    r.append(make('span', '', title), box);
    return r;
  }

  /** One of several: the chosen one is filled. */
  private choose<T>(title: string, all: readonly { v: T; name: string }[], now: () => T, set: (v: T) => void): HTMLElement {
    const list = all.map((o) => {
      const b = this.button('opt', o.name, `${title.toLowerCase()}: ${o.name.toLowerCase()}`, () => { set(o.v); show(); });
      return { b, v: o.v };
    });
    const show = (): void => { for (const o of list) { const on = o.v === now(); o.b.classList.toggle('sel', on); o.b.setAttribute('aria-pressed', String(on)); } };
    show();
    return this.line(title, ...list.map((o) => o.b));
  }

  private onOff(title: string, key: 'sound' | 'music' | 'calm'): HTMLElement {
    return this.choose(title, [{ v: true, name: 'On' }, { v: false, name: 'Off' }], () => this.settings.all[key], (v) => this.settings.set({ [key]: v }));
  }

  private field(title: string, value: string, max: number, done: (v: string) => string): HTMLElement {
    const i = document.createElement('input');
    i.type = 'text';
    i.maxLength = max;
    i.value = value;
    i.autocomplete = 'off';
    i.spellcheck = false;
    i.setAttribute('autocapitalize', 'off');
    i.setAttribute('aria-label', title);
    i.addEventListener('change', () => { i.value = done(i.value); });
    i.addEventListener('keydown', (e) => { if (e.key === 'Enter') i.blur(); });
    return i;
  }

  private turn(leaf: Leaf): void {
    this.holds.length = 0;
    for (const t of this.tabs) t.classList.toggle('sel', t.dataset.leaf === leaf);
    this.page.replaceChildren(...this[leaf]());
  }

  private who(): HTMLElement[] {
    const { settings } = this, name = (w: Who, title: string): HTMLElement => this.line(title, this.field(title, settings.names[w], 10, (v) => {
      settings.set({ names: { ...settings.names, [w]: v } });
      return settings.names[w];
    }));
    return [
      name('unicorn', 'Rides the unicorn'), name('truck', 'Drives the truck'),
      this.choose<Who>('On the left', [{ v: 'unicorn', name: 'Unicorn' }, { v: 'truck', name: 'Truck' }], () => settings.left, (v) => settings.set({ left: v })),
      this.choose('Show the way', [{ v: 'always' as const, name: 'Always' }, { v: 'softly' as const, name: 'Softly' }, { v: 'never' as const, name: 'Never' }], () => settings.all.way, (v) => settings.set({ way: v })),
      make('p', '', 'The names stay on this phone. The truck can earn a plate with its driver’s name.'),
    ];
  }

  private learn(): HTMLElement[] {
    const { settings } = this, letters = make('div', 'letters');
    for (const l of ALPHABET) {
      const b = this.button('letter', l, 'letter ' + l, () => {
        const has = settings.all.letters.includes(l), next = has ? settings.all.letters.replace(l, '') : settings.all.letters + l;
        if (next) settings.set({ letters: next });
        b.classList.toggle('sel', settings.all.letters.includes(l));
      });
      b.classList.toggle('sel', settings.all.letters.includes(l));
      letters.append(b);
    }
    return [
      this.choose('How much', [{ v: 'cozy' as const, name: 'A little' }, { v: 'mixed' as const, name: 'Some' }, { v: 'school' as const, name: 'A lot' }], () => settings.style, (v) => settings.set({ style: v })),
      letters,
      this.line('Own words', this.field('Own words', settings.all.words.join(' '), 120, (v) => { settings.set({ words: cleanWords(v) }); return settings.all.words.join(' '); })),
      this.choose('Counts to', [3, 4, 5].map((v) => ({ v, name: String(v) })), () => settings.all.count, (v) => settings.set({ count: v })),
      this.choose('Adds up to', [3, 5, 7, 10].map((v) => ({ v, name: String(v) })), () => settings.all.sums, (v) => settings.set({ sums: v })),
    ];
  }

  private sound(): HTMLElement[] {
    return [
      this.onOff('Sounds', 'sound'), this.onOff('Music box', 'music'), this.onOff('Less motion', 'calm'),
      make('p', '', 'The game never needs sound. If you hear nothing, look at the silent switch of the phone.'),
    ];
  }

  private evening(): HTMLElement[] {
    const { settings } = this;
    return [
      this.choose('Rest after', LIMITS.map((v) => ({ v: v as number, name: v ? `${v} min` : 'Never' })), () => settings.all.limit, (v) => settings.set({ limit: v })),
      make('p', '', 'Without a limit, evening comes after about ten minutes and play may go on. With one, evening comes at that time; a little later both fall asleep, and a grown-up wakes them by holding the sun.'),
    ];
  }

  private phone(): HTMLElement[] {
    const { hooks } = this, share = '<svg class="share" viewBox="0 0 64 64"><path d="M20 26h-6v32h36V26h-6M32 40V6M21 16 32 5l11 11" stroke="#2f7fd6" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>';
    const out = [make('p', 'how', hooks.installed ? 'The game is on the Home Screen. It works without the internet.' : `To play full screen: open this page in Safari, tap ${share} Share, then <b>Add to Home Screen</b>.`)];
    const one = new Hold('fresh', 'hold to start this isle fresh', 'Hold: this isle new', 'wide', () => { this.open(false); hooks.freshIsle(); });
    const all = new Hold('fresh', 'hold to start everything fresh', 'Hold: everything new', 'wide', () => { this.open(false); hooks.freshAll(); });
    this.holds.push(one, all);
    out.push(this.line('Start fresh', one.el, all.el));
    if (hooks.classic) {
      const a = document.createElement('a');
      a.href = hooks.classic;
      a.className = 'opt';
      a.dataset.tap = 'the older road home';
      a.textContent = 'Road Home';
      out.push(this.line('The first game', a));
    }
    out.push(make('p', '', 'Everything is kept only on this phone. No accounts, no advertising, nothing is sent.'));
    return out;
  }
}

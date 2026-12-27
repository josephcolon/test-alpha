/** The thin layer of pictures over the world: start cards, one big button per child, swap, menu and wish bubbles. */
import { Color } from 'three';
import type { CameraRig } from '../play/camera.ts';
import { WHO, other, type Who } from '../core/types.ts';
import { icon } from './icons.ts';
import './ui.css';

export interface Bubble {
  /** Always shown: when it is out of sight, at the edge with an arrow, also while others are in sight. */
  call?: boolean;
  /** Picture name from icons.ts. Two names with a bar between them take turns: before | after. */
  icon: string;
  /** World point it floats over. Change the numbers whenever you like. */
  x: number; y: number; z: number; on: boolean;
  /** @internal */ el: HTMLElement; shown: string; px: number; py: number; vis: boolean; tail: number; dim: boolean; frames: string[]; hey: number; away: boolean; aim: number;
  /** Not the next step: small, and only for somebody who stands beside it (guide/guide.ts). */ mini: boolean; quiet: boolean; tiny: boolean;
}
/** Bubbles: how wide, and how far their middle floats above the point (px). */
const BUB = 74, LIFT = 50;
/** So far (px) a finger on a button moves before it is meant to steer. */
const SLIP = 18;
/** Seconds a grown-up holds the button that empties an island. */
const HOLD = 3;
/** So long (seconds) a press is still meant for what lay under the finger before. */
const MEANT = 0.4;
const s = { x: 0, y: 0, z: 0 };
const el = (cls: string, html = '', tag = 'div'): HTMLElement => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
export interface UiHooks { /** The picture map, from the menu. */ map(): void; act(who: Who, down: boolean): void; swap(): void; start(count: 1 | 2, lead: Who): void; menu(open: boolean): void; /** A finger on the menu button also steers, in case it was never meant for the button. */ finger(kind: 'down' | 'move' | 'up', id: number, x: number, y: number): void; mute(): boolean; dusk(): boolean; fresh(): void;
  /** A finger that came down on a round button slides away from it: from there it is a little stick for that hero. */
  stick(id: number, who: Who, x0: number, y0: number, x: number, y: number): void }
/** A phone that turns, over everything while it is held upright. */
const TURN = '<svg viewBox="0 0 64 64"><rect x="19" y="6" width="26" height="52" rx="7" fill="#fffaf0"/><rect x="23" y="12" width="18" height="38" rx="3" fill="#8fd2f5"/><circle cx="32" cy="54" r="2" fill="#b99aee"/></svg>';
export const HAND_UP = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M24 34V12a6 6 0 0 1 12 0v16l12 3c5 1 7 4 6 9l-2 12c-1 5-4 8-9 8H32c-4 0-7-2-9-5l-9-14c-3-5 3-10 7-6z" fill="#fffaf0" stroke="#e0cdb8" stroke-width="3" stroke-linejoin="round"/></svg>', TAP = `<i class="tapper">${HAND_UP}</i>`;
const HAND = '<span><i></i><svg viewBox="0 0 64 64" aria-hidden="true"><path d="M24 34V12a6 6 0 0 1 12 0v16l12 3c5 1 7 4 6 9l-2 12c-1 5-4 8-9 8H32c-4 0-7-2-9-5l-9-14c-3-5 3-10 7-6z" fill="#fffaf0" stroke="#e9d9c8" stroke-width="2" stroke-linejoin="round"/></svg></span>';
export class Ui {
  private readonly button = (cls: string, html: string, label: string, down: () => void, up: (() => void) | null = null): HTMLElement => {
    const b = el(cls, html, 'button'); b.setAttribute('type', 'button'); b.setAttribute('aria-label', label); b.dataset.tap = label;
    b.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); b.classList.add('down'); try { b.setPointerCapture(e.pointerId); } catch { /* gone */ } down(); });
    const off = (): void => { if (b.classList.contains('down')) { b.classList.remove('down'); if (up) up(); } }; b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off);
    b.addEventListener('click', (e) => { if (e.detail === 0) { down(); if (up) up(); } }); return b;
  };
  readonly root: HTMLElement; private readonly cam: CameraRig; private readonly hooks: UiHooks;
  private readonly title: HTMLElement; private readonly panel: HTMLElement; private readonly swapB: HTMLElement; private readonly menuB: HTMLElement; private readonly layer: HTMLElement;
  private readonly acts: Record<Who, HTMLElement>; private readonly shown: Record<Who, string> = { truck: '', unicorn: '' }; private readonly bubbles: Bubble[] = [];
  /** Where the heroes' heads are on the screen; the game fills it in. */
  readonly faceAt = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }];
  private count: 1 | 2 = 1; private lead: Who = 'truck'; private readonly faces: Record<Who, HTMLCanvasElement>; private playing = false; private muteB: HTMLElement; private duskB: HTMLElement; private readonly whoB: HTMLElement;
  constructor(root: HTMLElement, cam: CameraRig, faces: Record<Who, HTMLCanvasElement>, hooks: UiHooks) {
    root.append(el('turn', TURN)); this.root = root; this.cam = cam; this.hooks = hooks; this.faces = faces; this.layer = el('bubbles'); root.append(this.layer);
    const button = this.button;
    this.acts = { truck: button('act truck', '', 'truck does it', () => hooks.act('truck', true), () => hooks.act('truck', false)), unicorn: button('act unicorn', '', 'unicorn does it', () => hooks.act('unicorn', true), () => hooks.act('unicorn', false)) };
    // A thumb that rests or slides here holds the phone or steers: only a short tap changes places.
    let still = false, came = 0, x0 = 0, y0 = 0;
    this.swapB = button('swap', '', 'be the friend', () => { still = true; came = this.clock; }, () => { if (still && this.clock - came < 0.7 && !this.through(x0, y0)) hooks.swap(); });
    for (const w of WHO) this.slides(this.acts[w], () => w, () => {});
    for (const w of WHO) this.acts[w].innerHTML = `<span class="ic"></span><i class="nose"></i>${TAP}`;
    let since = 0; // The menu opens on letting go of a short press, so a hand that rests or steers into the corner never stops the game.
    this.menuB = button('menu', icon('menu'), 'menu', () => { since = this.clock; }, () => { if (this.clock - since < 0.6 && !this.through(x0, y0)) this.openMenu(true); }); root.append(this.acts.truck, this.acts.unicorn, this.swapB, this.menuB);
    for (const b of [this.menuB, this.swapB]) for (const [ev, kind] of [['pointerdown', 'down'], ['pointermove', 'move'], ['pointerup', 'up'], ['pointercancel', 'up']] as const) b.addEventListener(ev, (e) => { hooks.finger(kind, e.pointerId, e.clientX, e.clientY); if (kind === 'move' && Math.hypot(e.clientX - x0, e.clientY - y0) > SLIP) still = false; if (kind === 'down') { x0 = e.clientX; y0 = e.clientY; } });
    this.title = el('title', '<h1>Road Home Islands</h1>'); const row = el('cards');
    const card = (list: Who[], count: 1 | 2, lead: Who, label: string): void => { const b = button('card ' + (count === 2 ? 'both' : lead), '', label, () => hooks.start(count, lead)); void list; row.append(b); };
    card(['unicorn'], 1, 'unicorn', 'play as the unicorn'); card(['unicorn', 'truck'], 2, 'truck', 'play together'); card(['truck'], 1, 'truck', 'play as the truck'); this.title.append(row); root.append(this.title);
    this.panel = el('panel'); const box = el('box'), sure = el('sure'); this.muteB = button('pick', icon('soundOn'), 'sound', () => { this.muteB.innerHTML = icon(hooks.mute() ? 'soundOff' : 'soundOn'); }); this.duskB = button('pick', icon('moon'), 'evening or day', () => { this.setDusk(hooks.dusk()); this.openMenu(false); });
    const who = button('pick', '', 'choose who plays', () => { this.panel.classList.remove('on'); this.showTitle(true); }); who.append(this.face('unicorn'), this.face('truck')); this.whoB = who;
    const map = button('pick', icon('map'), 'the picture map', () => { this.openMenu(false); hooks.map(); });
    const fresh = button('pick', icon('fresh'), 'start fresh', () => { sure.classList.toggle('on'); }); // Three seconds with the finger down, and a ring that fills: no child empties an island by tapping about.
    const yes = button('pick yes', '<svg class="ring" viewBox="0 0 64 64"><circle cx="32" cy="32" r="28"/><circle class="fill" cx="32" cy="32" r="28" pathLength="100"/></svg>' + icon('fresh') + '<span>Hold for a new island</span>', 'hold for a new island', () => { this.holding = 0; yes.classList.add('held'); }, () => { this.holding = -1; yes.classList.remove('held'); });
    this.yesB = yes;
    sure.append(yes, button('pick', icon('house') + '<span>Keep mine</span>', 'keep my island', () => sure.classList.remove('on')));
    box.append(button('pick go', icon('play'), 'play on', () => this.openMenu(false)), who, map, this.duskB, this.muteB, fresh); this.panel.append(box, sure); this.panel.addEventListener('pointerdown', (e) => { if (e.target === this.panel) this.openMenu(false); }); root.append(this.panel);
  }
  /** Thumbs live in the corners. One that slides off a button leads the hero, while the button stays pressed. */
  private slides(b: HTMLElement, who: () => Who, begun: () => void, when: () => boolean = () => true): void {
    let id = -1, x0 = 0, y0 = 0, on = false;
    b.addEventListener('pointerdown', (e) => { if (!when()) return; id = e.pointerId; x0 = e.clientX; y0 = e.clientY; on = false; });
    b.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      if (on) { this.hooks.finger('move', id, e.clientX, e.clientY); return; }
      if (Math.hypot(e.clientX - x0, e.clientY - y0) < SLIP) return;
      on = true;
      begun();
      this.hooks.stick(id, who(), x0, y0, e.clientX, e.clientY);
    });
    const end = (e: PointerEvent): void => {
      if (e.pointerId !== id) return;
      if (on) this.hooks.finger('up', id, e.clientX, e.clientY);
      id = -1;
    };
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) b.addEventListener(t, end);
  }
  get leader(): Who { return this.lead; }
  /**
   * A picture that says "this way": a tap sends the hero (`run`), and a finger that stays down on it leads
   * like any other finger. Small children press and hold what glows; it must never feel dead under them.
   */
  leads(b: HTMLElement, who: () => Who, run: () => void): void {
    let id = -1, since = 0;
    // Two players: whose half it lies in says nothing about whose picture it is. They slide, and it is their stick.
    this.slides(b, who, () => {}, () => this.count === 2);
    b.addEventListener('pointerdown', (e) => {
      try { b.setPointerCapture(e.pointerId); } catch { /* gone already */ }
      run();
      if (this.count === 2) return;
      id = e.pointerId; since = performance.now();
      this.hooks.finger('down', id, e.clientX, e.clientY);
    });
    b.addEventListener('pointermove', (e) => { if (e.pointerId === id) this.hooks.finger('move', id, e.clientX, e.clientY); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) b.addEventListener(t, (e) => {
      if (e.pointerId !== id) return;
      this.hooks.finger('up', id, e.clientX, e.clientY);
      id = -1;
      // It was a tap after all: all the way there.
      if (t === 'pointerup' && performance.now() - since < 500) run();
    });
  }
  private holding = -1;
  private clock = 0;
  private yesB!: HTMLElement;
  /** Called every step, also while the game rests behind the menu. */
  tick(dt: number): void {
    this.clock += dt;
    if (this.holding < 0) return;
    this.holding += dt;
    if (this.holding < HOLD) return;
    this.holding = -1;
    this.yesB.classList.remove('held');
    this.hooks.fresh();
  }
  private face(w: Who): HTMLCanvasElement { const a = this.faces[w], c = document.createElement('canvas'); c.width = a.width; c.height = a.height; c.className = 'face ' + w; c.getContext('2d')?.drawImage(a, 0, 0); return c; }
  /** The cards are up (stage.ts draws what is in them). */
  get choosing(): boolean { return !this.playing; }
  /** The grown-up menu is open. */
  get paused(): boolean { return this.panel.classList.contains('on'); }
  /** An isle is left: its pictures go with it. */
  clearBubbles(): void { for (const b of this.bubbles) b.el.remove(); this.bubbles.length = 0; for (const w of WHO) { this.shown[w] = ''; this.acts[w].classList.remove('on'); } }
  /** The heroes were painted or dressed since the last picture. */
  newFaces(): void { this.whoB.replaceChildren(this.face('unicorn'), this.face('truck')); this.swapB.replaceChildren(this.face(other(this.lead))); }
  /** Colour of the soft ground in the pictures: sand, soil or snow. */
  stuff(hex: number): void { this.root.style.setProperty('--stuff', '#' + new Color(hex).lerp(new Color(0xc9d6f2), hex > 0xf5f5f5 ? 0.45 : 0).getHexString()); }
  /** While the ferry sails there are no buttons over the sea. */
  sailing(on: boolean): void { this.root.classList.toggle('sailing', on); }
  showTitle(on: boolean): void { this.title.classList.toggle('on', on); this.playing = !on; this.root.classList.toggle('playing', !on); this.hooks.menu(on); }
  openMenu(on: boolean): void { this.panel.classList.toggle('on', on); this.panel.querySelector('.sure')?.classList.remove('on'); this.hooks.menu(on); }
  setMuted(on: boolean): void { this.muteB.innerHTML = icon(on ? 'soundOff' : 'soundOn'); }
  /** Buttons have moved (the children changed sides): look again where they are. */
  measureAgain(): void { this.w = 0; }
  setDusk(on: boolean): void { this.duskB.innerHTML = icon(on ? 'sun' : 'moon'); }
  players(count: 1 | 2, lead: Who): void { this.w = 0; this.count = count; this.lead = lead; this.root.classList.toggle('two', count === 2); this.swapB.replaceChildren(this.face(other(lead))); this.shown.truck = this.shown.unicorn = ''; this.acts.truck.classList.remove('on'); this.acts.unicorn.classList.remove('on'); }
  /** Pictures over things: a wish, a hint. Returns a handle; set on = false to hide it. */
  addBubble(name: string, x: number, y: number, z: number): Bubble { const e = el('bubble', `<b>${icon(name.split('|')[0]!)}</b><i></i>`); this.layer.append(e); const frames = name.split('|'), b: Bubble = { icon: name, x, y, z, on: true, el: e, shown: frames[0]!, px: -999, py: -999, vis: false, tail: 0, dim: false, frames, hey: 0, away: false, aim: 999, mini: false, quiet: false, tiny: false }; this.bubbles.push(b); return b; }
  removeBubble(b: Bubble): void { const i = this.bubbles.indexOf(b); if (i >= 0) { this.bubbles.splice(i, 1); b.el.remove(); } }
  /** The picture under a point of the screen, if any. The whole circle counts, and a little more. */
  bubbleAt(x: number, y: number): Bubble | null { let best: Bubble | null = null, d = BUB / 2 + 6; for (const b of this.bubbles) { if (!b.vis) continue; const q = Math.hypot(b.px - x, b.py - LIFT - y); if (q < d) { d = q; best = b; } } return best; }
  /**
   * A big round question on the side of one child: come along? Used when the other one wants to go
   * somewhere both have to go. Returns a function that takes it away.
   */
  invite(who: Who, name: string, yes: () => void): () => void {
    // It takes the place of this child's own button. A press that was still meant for that one does not count.
    const since = this.clock, b = this.button('invite ' + who, icon(name), 'come along, ' + who, () => { if (this.clock - since < MEANT) return; close(); yes(); });
    const close = (): void => { b.remove(); this.root.classList.remove('asked-' + who); };
    this.root.classList.add('asked-' + who);
    this.root.append(b);
    return close;
  }
  /** One big calm button in the middle, while everything else is gone: good morning. Returns a function that takes it away. */
  offer(name: string, label: string, yes: () => void): () => void {
    const b = this.button('offer', icon(name), label, () => { close(); yes(); });
    const close = (): void => { b.remove(); };
    this.root.append(b);
    return close;
  }
  /** It hops: yes, this one. */
  bounce(b: Bubble): void { b.hey = 0.9; b.el.classList.remove('hey'); void b.el.offsetWidth; b.el.classList.add('hey'); }
  /** The big button asks to be pressed, for a moment. */
  nudge(who: Who): void { const b = this.acts[who]; b.classList.remove('hey'); void b.offsetWidth; b.classList.add('hey'); }
  /** The button of the next step: bigger, breathing, with a hand on it. */
  step(who: Who, on: boolean): void { const l = this.acts[who].classList; if (on !== l.contains('step')) l.toggle('step', on); }
  /** The picture that changes places (1) and the menu button (2) make room for what lies under them. */
  room(corners: number): void { const l = this.root.classList, a = (corners & 1) > 0, b = (corners & 2) > 0; if (a !== l.contains('room')) l.toggle('room', a); if (b !== l.contains('nook')) l.toggle('nook', b); }
  /** Does the next step lie behind the small button at this point? Set by the guide. */
  behind: (x: number, y: number) => boolean = () => false;
  private passed = 0; private passedAt = -9;
  /** A short press on a corner button that was meant for the goal behind it: the world gets it (hooks.finger). Whoever goes on pressing means the button. */
  private through(x: number, y: number): boolean {
    if (!this.behind(x, y)) return false;
    if (this.clock - this.passedAt > 4) this.passed = 0;
    this.passedAt = this.clock;
    return ++this.passed < 4;
  }
  /** While the hero does it: the button stays where it is, but it does not call. */
  calm(who: Who, on: boolean): void { const l = this.acts[who].classList; if (on !== l.contains('waits')) l.toggle('waits', on); }
  /** The button that goes there: the picture of the place with a nose that points to it. */
  goes(who: Who, on: boolean, aim: number, nose = true): void {
    const b = this.acts[who], l = b.classList;
    if (nose === l.contains('blunt')) l.toggle('blunt', !nose);
    if (on !== l.contains('goes')) l.toggle('goes', on);
    if (on && Math.abs(aim - this.aims[who]) > 5) { this.aims[who] = aim; b.style.setProperty('--aim', aim + 'deg'); }
  }
  /** How far a step with several presses is: a ring round its button fills. */
  gauge(who: Who, k: number): void {
    const pc = Math.round(k * 100);
    if (pc === this.gauges[who]) return;
    this.gauges[who] = pc;
    this.acts[who].style.setProperty('--full', pc + '%');
    this.acts[who].classList.toggle('fills', pc > 0);
  }
  private readonly aims: Record<Who, number> = { truck: 999, unicorn: 999 }; private readonly gauges: Record<Who, number> = { truck: 0, unicorn: 0 };
  /** While the way is shown, whatever else the button can do is there, but small. */
  aside(on: boolean): void { if (on !== this.root.classList.contains('aside')) this.root.classList.toggle('aside', on); }
  get width(): number { return this.w; }
  get height(): number { return this.h; }
  /** What the bubbles must not cover: the corners with buttons. Measured again when the screen or the players change. */
  private w = 0; private h = 0; private low = 0; private left = 0; private right = 0; private top = 0; private menuX = 0;
  private measure(): void {
    this.w = this.cam.width; this.h = this.cam.height; const o = this.root.getBoundingClientRect(), swapped = this.root.classList.contains('swapped'), a = this.acts[this.count === 2 && swapped ? 'unicorn' : 'truck'].getBoundingClientRect(), m = this.menuB.getBoundingClientRect(), c = this.count === 2 ? this.acts[swapped ? 'truck' : 'unicorn'].getBoundingClientRect() : null;
    this.low = a.top + a.height / 2 - 58 - o.top; this.right = a.left + a.width / 2 - 58 - o.left; this.left = c ? c.left + c.width / 2 + 58 - o.left : -999; this.menuX = m.left - o.left; this.top = m.bottom - o.top;
  }
  private time = 0;
  /** A little hand shows how a finger leads: once, beside each hero that has not moved yet. Set by the game. */
  /** The hand shows it again: this hero stands still and does not know where to go. Set by the guide. */ readonly showing: Record<Who, boolean> = { truck: false, unicorn: false };
  learnt: Record<Who, boolean> = { truck: false, unicorn: false }; private readonly hands: Record<Who, HTMLElement> = { truck: el('hand truck', HAND), unicorn: el('hand unicorn', HAND) }; private waited = 0;
  /** Where the hand leads each hero, in pixels from its head: the first game points it at something lovely. Set by the game. */
  readonly guideTo: Record<Who, { x: number; y: number }> = { truck: { x: 84, y: 16 }, unicorn: { x: 84, y: 16 } };
  private guide(dt: number): void {
    this.waited = this.playing ? this.waited + dt : 0;
    for (let i = 0; i < 2; i++) {
      const w = WHO[i]!, e = this.hands[w], f = this.faceAt[i]!, go = this.guideTo[w], half = this.count === 2, right = half && this.root.classList.contains('swapped') !== (w === 'truck');
      const on = this.waited > 1.2 && (this.showing[w] || !this.learnt[w]) && !this.acts[w].classList.contains('step') && !this.acts[w].classList.contains('goes') && (half || w === this.lead) && f.z > 0;
      if (!e.parentNode) this.layer.append(e);
      if (on !== e.classList.contains('on')) e.classList.toggle('on', on);
      if (!on) continue;
      // It stays on this child's own half, all the way.
      const lo = (right ? this.w / 2 + 14 : 14) - Math.min(0, go.x), hi = (half && !right ? this.w / 2 - 66 : this.w - 72) - Math.max(0, go.x);
      e.style.setProperty('--hx', go.x + 'px');
      e.style.setProperty('--hy', go.y + 'px');
      e.style.transform = `translate(${Math.round(Math.max(lo, Math.min(hi, f.x - 10)))}px,${Math.round(Math.max(8 - Math.min(0, go.y), Math.min(this.h - 64 - Math.max(0, go.y), f.y + 40)))}px)`;
    }
  }

  /** The wish that calls from beyond the edge, when none is in sight. */
  private far: Bubble | null = null; private lonely = 0;
  private inSight(b: Bubble): boolean { this.cam.toScreen(b.x, b.y + 0.45, b.z, s); return s.z > 0 && s.x > -26 && s.x < this.w + 26 && s.y > -40 && s.y < this.h + 60; }
  private pickFar(dt: number): void {
    const f = this.cam.focus, may = this.playing && !this.cam.staged && !this.cam.glancing;
    let best: Bubble | null = null, bd = 1e9, seen = false, call: Bubble | null = null;
    for (let i = 0; i < this.bubbles.length; i++) {
      const b = this.bubbles[i]!;
      if (!b.on || b.quiet || b.mini) continue;
      if (this.inSight(b)) { seen = true; continue; }
      if (b.call) call = b;
      const d = Math.hypot(b.x - f.x, b.z - f.z) - (b === this.far ? 4 : 0);
      if (d < bd) { bd = d; best = b; }
    }
    this.lonely = seen ? 0 : this.lonely + dt;
    this.far = !may ? null : call ?? (this.lonely > 1.2 ? best : null);
  }
  /** Where the line from the middle of the picture to a far wish crosses its edge, in `s`; its arrow turns that way. */
  private edge(b: Bubble): void {
    const f = this.cam.focus, dx = b.x - f.x, dz = (b.z - f.z) * 0.72, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, k = Math.min((this.w / 2) / Math.max(0.01, Math.abs(ux)), (this.h / 2) / Math.max(0.01, Math.abs(uz)));
    s.x = this.w / 2 + ux * k; s.y = this.h / 2 + LIFT + uz * k; s.z = 1;
    const aim = Math.round(Math.atan2(uz, ux) * 57.3); if (Math.abs(aim - b.aim) > 2) { b.aim = aim; b.el.style.setProperty('--aim', aim + 'deg'); }
  }
  /** Icon to show on each hero's button, or empty for none. */
  update(offer: Record<Who, { icon: string } | null>, dt: number): void {
    this.time += dt; this.guide(dt); if (this.w !== this.cam.width || this.h !== this.cam.height) this.measure();
    for (const w of WHO) { const want = this.playing && (this.count === 2 || w === this.lead) ? offer[w]?.icon ?? '' : ''; if (want !== this.shown[w]) { const b = this.acts[w]; if (want) { b.firstElementChild!.innerHTML = icon(want); if (!this.shown[w]) b.classList.add('on'); } else b.classList.remove('on'); this.shown[w] = want; } }
    this.pickFar(dt);
    for (let i = 0; i < this.bubbles.length; i++) {
      const b = this.bubbles[i]!; let v = b.on && !b.quiet && this.playing, real = 0; if (b.mini !== b.tiny) { b.tiny = b.mini; b.el.classList.toggle('mini', b.mini); } if (v) { this.cam.toScreen(b.x, b.y + 0.45, b.z, s); v = s.z > 0 && s.x > -26 && s.x < this.w + 26 && s.y > -40 && s.y < this.h + 60; }
      const far = !v && b === this.far; if (far) { this.edge(b); v = true; } if (far !== b.away) { b.away = far; b.el.classList.toggle('far', far); }
      if (v) {
        real = s.x; const R = BUB / 2 + 6; s.x = Math.max(R, Math.min(this.w - R, s.x)); s.y = Math.max(LIFT + R + 6, Math.min(this.h - 22, s.y));
        if (s.x > this.menuX - R && s.y - LIFT < this.top + R) s.x = this.menuX - R; else if (this.count === 1 && s.x < this.w - this.menuX + R && s.y - LIFT < this.top + R) s.x = this.w - this.menuX + R;
        if (s.y > this.low - 12) { if (s.x > this.right - R) { if (s.x - (this.right - R) < s.y - (this.low - 12)) s.x = this.right - R; else s.y = this.low - 12; } else if (s.x < this.left + R) { if (this.left + R - s.x < s.y - (this.low - 12)) s.x = this.left + R; else s.y = this.low - 12; } }
      }
      if (v !== b.vis) { b.vis = v; b.el.classList.toggle('on', v); } if (!v) continue;
      const pic = b.frames[b.frames.length > 1 && !b.call ? ((this.time / 2.1) | 0) % b.frames.length : 0]!; if (pic !== b.shown) { b.shown = pic; b.el.firstElementChild!.innerHTML = icon(pic); }
      // Never in front of a hero's face.
      const cx = s.x, cy = s.y - LIFT; let dim = false; for (let k = 0; k < 2; k++) { const h = this.faceAt[k]!; if (h.z > 0 && Math.hypot(h.x - cx, h.y - cy) < 54) dim = true; } if (b.hey > 0) { b.hey -= dt; dim = false; } if (dim !== b.dim) { b.dim = dim; b.el.classList.toggle('dim', dim); }
      const tail = Math.round(Math.max(-20, Math.min(20, real - cx))); if (tail !== b.tail) { b.tail = tail; b.el.style.setProperty('--tail', tail + 'px'); }
      if (Math.abs(cx - b.px) + Math.abs(s.y - b.py) > 0.4) { b.px = cx; b.py = s.y; b.el.style.transform = `translate(${cx.toFixed(1)}px,${s.y.toFixed(1)}px)`; }
    }
  }
}

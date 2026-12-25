/** The thin layer of pictures over the world: start cards, one big button per child, swap, menu and wish bubbles. */
import type { CameraRig } from '../play/camera.ts';
import { WHO, other, type Who } from '../core/types.ts';
import { icon } from './icons.ts';
import './ui.css';

export interface Bubble {
  /** Picture name from icons.ts. Two names with a bar between them take turns: before | after. */
  icon: string;
  /** World point it floats over. Change the numbers whenever you like. */
  x: number; y: number; z: number; on: boolean;
  /** @internal */ el: HTMLElement; shown: string; px: number; py: number; vis: boolean; tail: number; dim: boolean; frames: string[]; hey: number;
}
/** Bubbles: how wide, and how far their middle floats above the point (px). */
const BUB = 74, LIFT = 50;
const s = { x: 0, y: 0, z: 0 };
const el = (cls: string, html = '', tag = 'div'): HTMLElement => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
export interface UiHooks { act(who: Who, down: boolean): void; swap(): void; start(count: 1 | 2, lead: Who): void; menu(open: boolean): void; /** A finger on the menu button also steers, in case it was never meant for the button. */ finger(kind: 'down' | 'move' | 'up', id: number, x: number, y: number): void; mute(): boolean; dusk(): boolean; fresh(): void }
const HAND = '<span><i></i><svg viewBox="0 0 64 64" aria-hidden="true"><path d="M24 34V12a6 6 0 0 1 12 0v16l12 3c5 1 7 4 6 9l-2 12c-1 5-4 8-9 8H32c-4 0-7-2-9-5l-9-14c-3-5 3-10 7-6z" fill="#fffaf0" stroke="#e9d9c8" stroke-width="2" stroke-linejoin="round"/></svg></span>';
export class Ui {
  readonly root: HTMLElement; private readonly cam: CameraRig; private readonly hooks: UiHooks;
  private readonly title: HTMLElement; private readonly panel: HTMLElement; private readonly swapB: HTMLElement; private readonly menuB: HTMLElement; private readonly layer: HTMLElement;
  private readonly acts: Record<Who, HTMLElement>; private readonly shown: Record<Who, string> = { truck: '', unicorn: '' }; private readonly bubbles: Bubble[] = [];
  /** Where the heroes' heads are on the screen; the game fills it in. */
  readonly faceAt = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }];
  private count: 1 | 2 = 1; private lead: Who = 'truck'; private readonly faces: Record<Who, HTMLCanvasElement>; private playing = false; private muteB: HTMLElement; private duskB: HTMLElement;
  constructor(root: HTMLElement, cam: CameraRig, faces: Record<Who, HTMLCanvasElement>, hooks: UiHooks) {
    this.root = root; this.cam = cam; this.hooks = hooks; this.faces = faces; this.layer = el('bubbles'); root.append(this.layer);
    const button = (cls: string, html: string, label: string, down: () => void, up: (() => void) | null = null): HTMLElement => {
      const b = el(cls, html, 'button'); b.setAttribute('type', 'button'); b.setAttribute('aria-label', label); b.dataset.tap = label;
      b.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); b.classList.add('down'); try { b.setPointerCapture(e.pointerId); } catch { /* gone */ } down(); });
      const off = (): void => { if (b.classList.contains('down')) { b.classList.remove('down'); if (up) up(); } }; b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off);
      b.addEventListener('click', (e) => { if (e.detail === 0) { down(); if (up) up(); } }); return b;
    };
    this.acts = { truck: button('act truck', '', 'truck does it', () => hooks.act('truck', true), () => hooks.act('truck', false)), unicorn: button('act unicorn', '', 'unicorn does it', () => hooks.act('unicorn', true), () => hooks.act('unicorn', false)) };
    this.swapB = button('swap', '', 'be the friend', () => hooks.swap()); let since = 0; // The menu opens on letting go of a short press, so a hand that rests or steers into the corner never stops the game.
    this.menuB = button('menu', icon('menu'), 'menu', () => { since = performance.now(); }, () => { if (performance.now() - since < 600) this.openMenu(true); }); root.append(this.acts.truck, this.acts.unicorn, this.swapB, this.menuB);
    for (const [ev, kind] of [['pointerdown', 'down'], ['pointermove', 'move'], ['pointerup', 'up'], ['pointercancel', 'up']] as const) this.menuB.addEventListener(ev, (e) => hooks.finger(kind, e.pointerId, e.clientX, e.clientY));
    this.title = el('title', '<h1>Road Home Island</h1><div class="rock" aria-hidden="true"><svg viewBox="0 0 64 64"><rect x="19" y="6" width="26" height="52" rx="7" fill="#fffaf0"/><rect x="23" y="12" width="18" height="38" rx="3" fill="#8fd2f5"/><circle cx="32" cy="54" r="2" fill="#b99aee"/></svg></div>'); const row = el('cards');
    const card = (list: Who[], count: 1 | 2, lead: Who, label: string): void => { const b = button('card ' + (count === 2 ? 'both' : lead), '', label, () => hooks.start(count, lead)); void list; row.append(b); };
    card(['unicorn'], 1, 'unicorn', 'play as the unicorn'); card(['unicorn', 'truck'], 2, 'truck', 'play together'); card(['truck'], 1, 'truck', 'play as the truck'); this.title.append(row); root.append(this.title);
    this.panel = el('panel'); const box = el('box'), sure = el('sure'); this.muteB = button('pick', icon('soundOn'), 'sound', () => { this.muteB.innerHTML = icon(hooks.mute() ? 'soundOff' : 'soundOn'); }); this.duskB = button('pick', icon('moon'), 'evening or day', () => { this.setDusk(hooks.dusk()); this.openMenu(false); });
    const who = button('pick', '', 'choose who plays', () => { this.panel.classList.remove('on'); this.showTitle(true); }); who.append(this.face('unicorn'), this.face('truck'));
    const fresh = button('pick', icon('fresh'), 'start fresh', () => { sure.classList.toggle('on'); }); sure.append(button('pick yes', icon('fresh') + '<span>New island</span>', 'yes, a new island', () => hooks.fresh()), button('pick', icon('house') + '<span>Keep mine</span>', 'keep my island', () => sure.classList.remove('on')));
    box.append(button('pick go', icon('play'), 'play on', () => this.openMenu(false)), who, this.duskB, this.muteB, fresh); this.panel.append(box, sure); this.panel.addEventListener('pointerdown', (e) => { if (e.target === this.panel) this.openMenu(false); }); root.append(this.panel);
  }
  private face(w: Who): HTMLCanvasElement { const a = this.faces[w], c = document.createElement('canvas'); c.width = a.width; c.height = a.height; c.className = 'face ' + w; c.getContext('2d')?.drawImage(a, 0, 0); return c; }
  /** The cards are up (stage.ts draws what is in them). */
  get choosing(): boolean { return !this.playing; }
  showTitle(on: boolean): void { this.title.classList.toggle('on', on); this.playing = !on; this.root.classList.toggle('playing', !on); this.hooks.menu(on); }
  openMenu(on: boolean): void { this.panel.classList.toggle('on', on); this.panel.querySelector('.sure')?.classList.remove('on'); this.hooks.menu(on); }
  setDusk(on: boolean): void { this.duskB.innerHTML = icon(on ? 'sun' : 'moon'); }
  players(count: 1 | 2, lead: Who): void { this.w = 0; this.count = count; this.lead = lead; this.root.classList.toggle('two', count === 2); this.swapB.replaceChildren(this.face(other(lead))); this.shown.truck = this.shown.unicorn = ''; this.acts.truck.classList.remove('on'); this.acts.unicorn.classList.remove('on'); }
  /** Pictures over things: a wish, a hint. Returns a handle; set on = false to hide it. */
  addBubble(name: string, x: number, y: number, z: number): Bubble { const e = el('bubble', `<b>${icon(name.split('|')[0]!)}</b>`); this.layer.append(e); const frames = name.split('|'), b: Bubble = { icon: name, x, y, z, on: true, el: e, shown: frames[0]!, px: -999, py: -999, vis: false, tail: 0, dim: false, frames, hey: 0 }; this.bubbles.push(b); return b; }
  removeBubble(b: Bubble): void { const i = this.bubbles.indexOf(b); if (i >= 0) { this.bubbles.splice(i, 1); b.el.remove(); } }
  /** The picture under a point of the screen, if any. The whole circle counts, and a little more. */
  bubbleAt(x: number, y: number): Bubble | null { let best: Bubble | null = null, d = BUB / 2 + 6; for (const b of this.bubbles) { if (!b.vis) continue; const q = Math.hypot(b.px - x, b.py - LIFT - y); if (q < d) { d = q; best = b; } } return best; }
  /** It hops: yes, this one. */
  bounce(b: Bubble): void { b.hey = 0.9; b.el.classList.remove('hey'); void b.el.offsetWidth; b.el.classList.add('hey'); }
  /** The big button asks to be pressed, for a moment. */
  nudge(who: Who): void { const b = this.acts[who]; b.classList.remove('hey'); void b.offsetWidth; b.classList.add('hey'); }
  /** What the bubbles must not cover: the corners with buttons. Measured again when the screen or the players change. */
  private w = 0; private h = 0; private low = 0; private left = 0; private right = 0; private top = 0; private menuX = 0;
  private measure(): void {
    this.w = this.cam.width; this.h = this.cam.height; const o = this.root.getBoundingClientRect(), a = this.acts.truck.getBoundingClientRect(), m = this.menuB.getBoundingClientRect(), c = (this.count === 2 ? this.acts.unicorn : this.swapB).getBoundingClientRect();
    this.low = Math.min(a.top + a.height / 2 - 50, c.top + c.height / 2 - 50) - o.top; this.right = a.left + a.width / 2 - 50 - o.left; this.left = c.left + c.width / 2 + 50 - o.left; this.menuX = m.left - o.left; this.top = m.bottom - o.top;
  }
  private time = 0;
  /** A little hand shows how a finger leads: once, beside each hero that has not moved yet. Set by the game. */
  learnt: Record<Who, boolean> = { truck: false, unicorn: false }; private readonly hands: Record<Who, HTMLElement> = { truck: el('hand truck', HAND), unicorn: el('hand unicorn', HAND) }; private waited = 0;
  private guide(dt: number): void {
    this.waited = this.playing ? this.waited + dt : 0;
    for (let i = 0; i < 2; i++) { const w = WHO[i]!, e = this.hands[w], f = this.faceAt[i]!, on = this.waited > 1.7 && !this.learnt[w] && (this.count === 2 || w === this.lead) && f.z > 0; if (!e.parentNode) this.layer.append(e); if (on !== e.classList.contains('on')) e.classList.toggle('on', on); if (on) e.style.transform = `translate(${Math.round(Math.max(20, Math.min(this.w - 170, f.x - 10)))}px,${Math.round(Math.min(this.h - 110, f.y + 48))}px)`; }
  }
  /** Icon to show on each hero's button, or empty for none. */
  update(offer: Record<Who, { icon: string } | null>, dt: number): void {
    this.time += dt; this.guide(dt); if (this.w !== this.cam.width || this.h !== this.cam.height) this.measure();
    for (const w of WHO) { const want = this.playing && (this.count === 2 || w === this.lead) ? offer[w]?.icon ?? '' : ''; if (want !== this.shown[w]) { const b = this.acts[w]; if (want) { b.innerHTML = icon(want); if (!this.shown[w]) b.classList.add('on'); } else b.classList.remove('on'); this.shown[w] = want; } }
    for (let i = 0; i < this.bubbles.length; i++) {
      const b = this.bubbles[i]!; let v = b.on && this.playing, real = 0; if (v) { this.cam.toScreen(b.x, b.y + 0.45, b.z, s); v = s.z > 0 && s.x > -26 && s.x < this.w + 26 && s.y > -40 && s.y < this.h + 60; }
      if (v) {
        real = s.x; const R = BUB / 2 + 6; s.x = Math.max(R, Math.min(this.w - R, s.x)); s.y = Math.max(LIFT + R + 6, Math.min(this.h - 22, s.y));
        if (s.x > this.menuX - R && s.y - LIFT < this.top + R) s.x = this.menuX - R;
        if (s.y > this.low - 12) { if (s.x > this.right - R) { if (s.x - (this.right - R) < s.y - (this.low - 12)) s.x = this.right - R; else s.y = this.low - 12; } else if (s.x < this.left + R) { if (this.left + R - s.x < s.y - (this.low - 12)) s.x = this.left + R; else s.y = this.low - 12; } }
      }
      if (v !== b.vis) { b.vis = v; b.el.classList.toggle('on', v); } if (!v) continue;
      const pic = b.frames[b.frames.length > 1 ? ((this.time / 2.1) | 0) % b.frames.length : 0]!; if (pic !== b.shown) { b.shown = pic; b.el.firstElementChild!.innerHTML = icon(pic); }
      // Never in front of a hero's face.
      const cx = s.x, cy = s.y - LIFT; let dim = false; for (let k = 0; k < 2; k++) { const h = this.faceAt[k]!; if (h.z > 0 && Math.hypot(h.x - cx, h.y - cy) < 54) dim = true; } if (b.hey > 0) { b.hey -= dt; dim = false; } if (dim !== b.dim) { b.dim = dim; b.el.classList.toggle('dim', dim); }
      const tail = Math.round(Math.max(-20, Math.min(20, real - cx))); if (tail !== b.tail) { b.tail = tail; b.el.style.setProperty('--tail', tail + 'px'); }
      if (Math.abs(cx - b.px) + Math.abs(s.y - b.py) > 0.4) { b.px = cx; b.py = s.y; b.el.style.transform = `translate(${cx.toFixed(1)}px,${s.y.toFixed(1)}px)`; }
    }
  }
}

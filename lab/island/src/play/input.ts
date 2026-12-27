/**
 * Fingers. Put one down and your hero goes that way; tap a place or a thing
 * and it goes there. With two players each half of the screen belongs to one
 * child (unicorn left, truck right); with one player the whole screen steers.
 */
import { other, type Who } from '../core/types.ts';
import type { CameraRig } from './camera.ts';
import type { Character } from './character.ts';

interface Finger {
  id: number; x: number; y: number; sx: number; sy: number; t: number; far: number; who: Who;
  /** Seconds since it last moved. */ quiet: number;
  /** A palm, a thumb holding the phone, or a finger a newer one took over from: ignored until it really moves. */ rest: boolean; rx: number; ry: number; /** It has slid, and steers like a stick now. */ stick: boolean; /** It lies on what the guide points at: the hero goes there by itself. */ kept: boolean;
}
/** Contacts wider than this (CSS px) are palms. A finger this quiet for so long has probably been lost by the browser. */
const PALM = 64, LOST = 14, WAKE = 22;
/** Up to so many seconds a touch that hardly moves is a tap. Small fingers are slow. */
const TAP = 0.5, STILL = 22;
/** With two players: how far (px) a finger slides before it is a stick, and how far the stick leans at most. */
const SLIDE = 20, REACH = 56;
/** kind says how the child did it; amount 1 is about three taps, one good swipe or a second of holding. */
export type WorkFn = (amount: number, kind: 'tap' | 'swipe' | 'hold') => void;
const g = { x: 0, z: 0 }, s = { x: 0, y: 0, z: 0 };
export class Input {
  private readonly fingers: Finger[] = []; private readonly keys = new Set<string>(); private readonly work = new Map<Who, WorkFn>();
  private readonly cam: CameraRig; private heroes: Record<Who, Character> | null = null;
  /** Whose half of the screen is the left one (a setting for grown-ups). */ left: Who = 'unicorn';
  count: 1 | 2 = 1; lead: Who = 'truck'; on = false;
  onTap: (who: Who, x: number, y: number) => void = () => {}; /** Where a finger leads its hero, every step (for the ring on the ground). */ onLead: (who: Who, x: number, z: number) => void = () => {}; onTouch: () => void = () => {}; onKeyAct: (who: Who, down: boolean) => void = () => {};
  /** The heroes of the isle that is open; null while they sail, and then no finger leads anybody. */
  steerWith(heroes: Record<Who, Character> | null): void { this.heroes = heroes; this.clear(); this.work.clear(); }
  constructor(el: HTMLElement, cam: CameraRig) {
    this.cam = cam;
    el.addEventListener('pointerdown', (e) => { this.onTouch(); if (!this.on) return; const r = el.getBoundingClientRect(); // The first finger of a new touch means every earlier one is gone, whatever the browser forgot to say.
      if (e.isPrimary && e.pointerType === 'touch' && e.isTrusted) for (let i = this.fingers.length - 1; i >= 0; i--) this.up(this.fingers[i]!.id, true);
      this.down(e.pointerId, e.clientX - r.left, e.clientY - r.top, Math.max(e.width || 0, e.height || 0)); try { el.setPointerCapture(e.pointerId); } catch { /* the pointer is gone already */ } });
    el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); this.move(e.pointerId, e.clientX - r.left, e.clientY - r.top); });
    const up = (e: PointerEvent): void => this.up(e.pointerId, e.type === 'pointercancel'); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
    window.addEventListener('keydown', (e) => { if (e.repeat) return; this.onTouch(); this.keys.add(e.code); if (e.code === 'Space' || e.code === 'Enter') this.onKeyAct(this.count === 2 ? 'truck' : this.lead, true); if (e.code === 'KeyE') this.onKeyAct(this.count === 2 ? 'unicorn' : this.lead, true); });
    window.addEventListener('keyup', (e) => { this.keys.delete(e.code); if (e.code === 'Space' || e.code === 'Enter') this.onKeyAct(this.count === 2 ? 'truck' : this.lead, false); if (e.code === 'KeyE') this.onKeyAct(this.count === 2 ? 'unicorn' : this.lead, false); });
    window.addEventListener('blur', () => this.clear());
  }
  /** Whose finger is this? */
  owner(x: number, y = -1): Who {
    if (this.count === 1) return this.lead; const mine: Who = x < this.cam.width / 2 ? this.left : other(this.left), friend = other(mine);
    // Two hands in one half: the second one, put down right on the friend, is the friend's.
    if (y >= 0 && this.active(mine) && !this.touching(friend)) { const h = this.heroes?.[friend]; if (!h) return mine; this.cam.toScreen(h.pos.x, h.pos.y + 1, h.pos.z, s); if (Math.hypot(s.x - x, s.y - y) < 78) return friend; }
    return mine;
  }
  /** A finger of this child really leads just now; a resting palm does not count. */
  active(who: Who): boolean { for (let i = 0; i < this.fingers.length; i++) if (this.fingers[i]!.who === who && !this.fingers[i]!.rest && !this.fingers[i]!.kept) return true; return false; }
  /** Asked before a finger steers: does it mean the next step (guide/touch.ts)? Then the hero is on its way there, and the finger only rests. */
  guided: (who: Who, f: Readonly<Finger>) => boolean = () => false;
  /** Every finger up (menu, background, change of players). */
  clear(): void { this.fingers.length = 0; this.keys.clear(); }
  /**
   * While a hero works on something (a bolt, a rope), any gesture of its child
   * counts as work instead of steering. Returns a function that ends it. Also
   * lock the hero with hold().
   */
  startWork(who: Who, fn: WorkFn): () => void { this.work.set(who, fn); return () => { if (this.work.get(who) === fn) this.work.delete(who); }; }
  working(who: Who): boolean { return this.work.has(who); }
  /** The finger of this child that counts just now, whether it steers or lies on the step. */
  finger(who: Who): Readonly<Finger> | null { for (let i = 0; i < this.fingers.length; i++) { const f = this.fingers[i]!; if (f.who === who && !f.rest) return f; } return null; }
  touching(who: Who): boolean { for (let i = 0; i < this.fingers.length; i++) if (this.fingers[i]!.who === who) return true; return false; }
  down(id: number, x: number, y: number, size = 0): void {
    this.up(id, true); if (this.fingers.length > 9) return; const who = this.owner(x, y), palm = size > PALM;
    if (!palm) for (let i = 0; i < this.fingers.length; i++) { const f = this.fingers[i]!; if (f.who === who) { f.rest = true; f.rx = f.x; f.ry = f.y; } }
    this.fingers.push({ id, x, y, sx: x, sy: y, t: 0, far: 0, who, quiet: 0, rest: palm, rx: x, ry: y, stick: false, kept: false }); if (palm || !this.heroes) return; this.heroes[who].idle = 0;
    // A look over at something goes on until the finger steers: a tap means what lay under it when it came down.
    if (this.cam.staged) this.cam.release(); this.calm = 0; const w = this.work.get(who); if (w) w(0.34, 'tap');
  }
  /** A finger that slid off a button: a stick for that hero, with one player too. */
  stick(id: number, who: Who, x0: number, y0: number, x: number, y: number): void {
    if (!this.on || this.fingers.length > 9) return;
    this.up(id, true);
    this.fingers.push({ id, x, y, sx: x0, sy: y0, t: 1, far: SLIDE, who, quiet: 0, rest: false, rx: x, ry: y, stick: true, kept: false });
    this.cam.release();
  }
  move(id: number, x: number, y: number): void {
    for (const f of this.fingers) if (f.id === id) { const d = Math.hypot(x - f.x, y - f.y); f.x = x; f.y = y; f.far = Math.max(f.far, Math.hypot(x - f.sx, y - f.sy)); if (d > 0.7) f.quiet = 0; if (f.rest) { if (Math.hypot(x - f.rx, y - f.ry) < WAKE) continue; f.rest = false; f.sx = f.x; f.sy = f.y; for (const o of this.fingers) if (o !== f && o.who === f.who && !o.rest) { o.rest = true; o.rx = o.x; o.ry = o.y; } } const w = this.work.get(f.who); if (w && d > 0.5) w(d / 210, 'swipe'); }
  }
  up(id: number, lost: boolean): void {
    for (let i = 0; i < this.fingers.length; i++) { const f = this.fingers[i]!; if (f.id !== id) continue; this.fingers.splice(i, 1); if (!lost && !f.rest && !f.kept && f.t < TAP && f.far < STILL && this.on && !this.work.has(f.who)) this.onTap(f.who, f.x, f.y); return; }
  }
  /** Seconds since the last finger steered. */
  calm = 0;
  /** Who has already found out that a finger leads the way. */
  readonly used: Record<Who, boolean> = { truck: false, unicorn: false };
  update(dt: number): void {
    this.calm += dt; if (!this.on) return;
    for (let i = 0; i < this.fingers.length; i++) {
      const f = this.fingers[i]!, own = this.heroes![f.who], h = this.count === 1 && own.mount ? own.mount : own; f.t += dt; f.quiet += dt; if (f.quiet > LOST) { f.rest = true; f.rx = f.x; f.ry = f.y; } if (f.rest) continue; this.calm = 0; this.used[f.who] = true; own.idle = h.idle = 0; if (this.count === 2 && Math.hypot(f.x - f.sx, f.y - f.sy) > SLIDE) f.stick = true; h.wish.stick = this.count === 2 || f.stick;
      const w = this.work.get(f.who); if (w) { if (f.t > 0.25) w(dt * 0.9, 'hold'); continue; }
      if (f.t < 0.1) continue;
      // A tap that takes a little longer never stops a hero who is on its way.
      if (h.going && !f.kept && f.t < 0.36 && f.far < STILL) continue;
      if (this.guided(f.who, f)) { f.kept = true; continue; }
      f.kept = false; this.cam.release(); // A look elsewhere never pulls the world away under a finger that leads.
      // Two players: once the finger slides, it is a little stick. Where it slides is where they go, however far, also past the middle of the screen.
      if (this.count === 2 || f.stick) { const mx = f.x - f.sx, my = f.y - f.sy, m = Math.hypot(mx, my); if (f.stick) {
        if (m > REACH) { f.sx = f.x - (mx / m) * REACH; f.sy = f.y - (my / m) * REACH; }
        if (m < 7) continue; const ux = mx / m, uz = my / m; this.onLead(f.who, h.pos.x + ux * 5, h.pos.z + uz * 5); h.steer(ux * 12, uz * 12, Math.min(1, 0.35 + (m - 7) / 30)); continue; } }
      // Else towards the finger.
      if (!this.cam.toGround(f.x, f.y, h.pos.y + 0.5, g)) continue;
      const dx = g.x - h.pos.x, dz = g.z - h.pos.z, d = Math.hypot(dx, dz); this.onLead(f.who, d > 9 ? h.pos.x + (dx / d) * 9 : g.x, d > 9 ? h.pos.z + (dz / d) * 9 : g.z); if (d < 0.75) { h.steer(dx, dz, 0); continue; }
      h.steer(dx, dz, Math.min(1, 0.3 + (d - 0.75) / 3.2));
    }
    if (this.keys.size) { this.key(this.count === 2 ? 'truck' : this.lead, 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'); this.key(this.count === 2 ? 'unicorn' : this.lead, 'KeyA', 'KeyD', 'KeyW', 'KeyS'); }
  }
  private key(who: Who, l: string, r: string, u: string, d: string): void {
    const x = (this.keys.has(r) ? 1 : 0) - (this.keys.has(l) ? 1 : 0), z = (this.keys.has(d) ? 1 : 0) - (this.keys.has(u) ? 1 : 0);
    if (x || z) { const heroes = this.heroes!; heroes[who].idle = 0; const w = this.work.get(who); if (w) w(0.02, 'hold'); else heroes[who].steer(x, z, 1); }
  }
}

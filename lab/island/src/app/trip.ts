/**
 * Travelling. The ferry leaves, a veil, the picture map; a little isle is touched and the ferry sails
 * there while the old isle is thrown away and the new one is built, one piece at a time; a veil, and
 * the ferry comes in. At every moment there is a way on: an arrow stays here.
 */
import type { IsleId } from '../isles/types.ts';
import { ISLES } from '../isles/types.ts';
import { isleOf } from '../isles/index.ts';
import { grownIn } from '../life/grow.ts';
import { addIcon, icon } from '../ui/icons.ts';
import type { App } from './app.ts';
import { MapBird } from '../guide/mapbird.ts';
import { PictureMap } from './map.ts';
import { World } from './world.ts';
import './trip.css';

addIcon('stay', '<path d="M27 12 8 31l19 19V38h12c9 0 14 4 17 12 3-18-5-27-17-27H27z" fill="#8f7fd6"/>');
addIcon('map', '<path d="M4 12h56v42H4z" fill="#8fd8f2"/><path d="M4 46c7-4 12-4 19 0s12 4 19 0 12-4 18 0v8H4z" fill="#6cc4ea"/><ellipse cx="20" cy="30" rx="12" ry="7" fill="#ffe3a8"/><ellipse cx="20" cy="27" rx="9" ry="5" fill="#8fdb8e"/><ellipse cx="46" cy="24" rx="9" ry="5.500" fill="#ffe3a8"/><ellipse cx="46" cy="21.500" rx="7" ry="4" fill="#ffb9d6"/><path d="M32 40h14l-4 6h-7z" fill="#ff8a7a"/><path d="M38 30v9h7z" fill="#fffaf0"/>');

/** How long the veil needs to close (its CSS transition takes a little less). */
const VEIL = 0.4;
/** Pause between two pieces of building, so that the little ferry sails smoothly in between. */
const PIECE = 0.1;
/** Pixels between two little isles that can be touched. */
const GAP = 16;

declare module '../core/events.ts' {
  interface IslandEvents {
    /** The ferry comes in (true), and both are ashore (false). */
    landing: { on: boolean };
  }
}

type Phase = 'home' | 'leaving' | 'map' | 'sailing' | 'closing' | 'landing' | 'renewing';

export class Trip {
  private readonly app: App;
  private readonly map = new PictureMap();
  private readonly veil: HTMLElement;
  private readonly layer: HTMLElement;
  private readonly bird: MapBird;
  private readonly isles = new Map<IsleId, HTMLElement>();
  private phase: Phase = 'home';
  private t = 0;
  private to: IsleId | null = null;
  private pieces: Generator<void> | null = null;
  private last: (() => void) | null = null;
  private wait = 0;
  private open = false;

  constructor(app: App, root: HTMLElement) {
    this.app = app;
    const make = (cls: string, tag = 'div'): HTMLElement => { const e = document.createElement(tag); e.className = cls; return e; };
    this.layer = make('map');
    this.bird = new MapBird(this.layer);
    const button = (cls: string, label: string, run: () => void): HTMLElement => {
      const b = make(cls, 'button');
      b.setAttribute('type', 'button');
      b.setAttribute('aria-label', label);
      b.dataset.tap = label;
      b.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); b.classList.add('down'); app.sound.unlock(); run(); });
      for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, () => b.classList.remove('down'));
      b.addEventListener('click', (e) => { if (e.detail === 0) run(); });
      this.layer.append(b);
      return b;
    };
    for (const id of ISLES) this.isles.set(id, button('isle', 'sail to ' + id, () => this.pick(id)));
    button('stay', 'stay here', () => this.pick(null)).innerHTML = icon('stay');
    this.veil = make('veil');
    root.append(this.layer, this.veil);
  }

  /** The map is drawn instead of the isle. */
  get atSea(): boolean {
    return this.open;
  }

  /** Anywhere between two moments of play. */
  get away(): boolean {
    return this.phase !== 'home';
  }

  private go(phase: Phase): void {
    this.phase = phase;
    this.t = 0;
  }

  /** The ferry leaves with both of them. Does nothing when they are on their way already. */
  board(): void {
    const { app } = this, { is, ferry } = app.world;
    if (this.away || !app.world.ready || app.ui.choosing || app.shop.busy || is.doors.busy) return;
    is.together.drop();
    app.input.on = false;
    app.input.clear();
    app.ui.sailing(true);
    app.book.flush();
    ferry.depart(1.9);
    const d = is.def.dock;
    app.camera.shot = { x: d.x + Math.sin(d.yaw) * 9, y: 0, z: d.z + Math.cos(d.yaw) * 9, dist: 40, pitch: 1.0, yaw: 0 };
    this.go('leaving');
  }

  /** A little isle was touched, or null for the arrow. */
  pick(id: IsleId | null): void {
    const { app } = this;
    if (this.phase === 'sailing' && id && id !== this.to && app.input.count === 2) {
      // Two children, two wishes: the second one is kept, and can be seen. The bird waits there already.
      app.sound.play('chirp');
      app.session.later = id;
      this.bird.show(app.world.is.adventures?.thread ?? null, id, false, (k) => this.map.place(k), true);
      return;
    }
    if (this.phase !== 'map') return;
    this.layer.classList.remove('free');
    if (id === null || id === app.world.def.id) {
      app.sound.play('pop');
      this.to = null;
      this.go('closing');
      this.veil.classList.add('on');
      return;
    }
    app.sound.play('chime');
    this.bird.hide();
    this.to = id;
    if (app.session.later === id) app.session.later = null;
    this.layer.classList.toggle('two', app.input.count === 2);
    this.map.sail(id);
    this.go('sailing');
    this.change(id);
  }

  /** Throw the isle away and begin to build another. */
  private change(id: IsleId, before: () => void = () => {}): void {
    const { app } = this, { day: now, adventures, session } = app.world.is,
      // Late in the evening the way home leads to bed. Any other isle is reached in the morning: whoever would rather sail on finds a new day there, and is not sent to bed on every beach.
      day = adventures.dawn || (now.t > 0.6 && id !== 'home') ? 0 : now.t, count = app.input.count, lead = app.input.lead;
    if (now.t > 0.6 && day === 0) session.play = 0;
    this.last = app.world.dispose();
    before();
    const next = new World(app, isleOf(id));
    app.world = next;
    const { sound } = app;
    this.pieces = (function* () {
      yield* next.build();
      // The time of day travels along.
      if (day > 0.02) next.is.day.to(day, 0.01);
      app.renderer.compile(next.is.scene, app.camera.cam);
      yield;
      app.input.count = count;
      app.input.lead = lead;
      app.moveIn(false);
      yield;
      app.face('truck');
      yield;
      app.face('unicorn');
      yield;
      next.is.party.on = true;
      sound.hum(0, 1, 0, 0);
    })();
    this.wait = 0;
  }

  /** Build one more piece. True when all is there. */
  private work(): boolean {
    if (this.pieces?.next().done) this.pieces = null;
    return !this.pieces;
  }

  private showMap(on: boolean): void {
    this.open = on;
    this.layer.classList.remove('two');
    this.layer.classList.toggle('on', on);
    this.layer.classList.toggle('free', on);
    if (!on) { this.map.close(); this.bird.hide(); return; }
    const { global } = this.app.book;
    this.map.open(this.app.world.def.id, (id) => grownIn(global, id), this.app.world.is.day.t);
    this.lay();
  }

  /** The buttons lie over the little isles, never smaller than a small hand needs. */
  private lay(): void {
    const all = [...this.isles].map(([id, b]) => ({ b, ...this.map.place(id), narrow: 1 }));
    for (const p of all) {
      p.w = Math.max(120, p.w);
      p.h = Math.max(100, p.h);
    }
    // On a small screen neighbours would overlap: each gives up as much height as it takes to leave a gap.
    for (const p of all) for (const q of all) {
      if (p === q || Math.abs(p.x - q.x) >= (p.w + q.w) / 2 + GAP || p.y >= q.y) continue;
      const over = (p.h + q.h) / 2 + GAP - (q.y - p.y);
      if (over > 0) { p.h -= over / 2; p.y -= over / 4; q.h -= over / 2; q.y += over / 4; }
    }
    for (const p of all) {
      p.b.style.left = p.x + 'px';
      p.b.style.top = p.y + 'px';
      p.b.style.width = p.w + 'px';
      p.b.style.height = p.h + 'px';
    }
    if (this.phase !== 'sailing') this.point();
  }

  /** The bird sits on the next isle. */
  private point(): void {
    const { is } = this.app.world;
    const lead = is.settings.all.way !== 'never';
    const to = lead ? is.adventures.heading : null;
    this.map.next = to;
    this.bird.show(is.adventures.thread, to, is.adventures.bedtime && to === 'home' && is.id !== 'home', (id) => this.map.place(id));
  }

  resize(w: number, h: number): void {
    this.map.resize(w, h);
    if (this.open) this.lay();
  }

  update(dt: number): void {
    if (this.phase === 'home') return;
    const { app } = this;
    this.t += dt;
    if (this.open) this.map.update(dt, app.reduced);
    switch (this.phase) {
      case 'leaving':
        if (this.t > 1.9 - VEIL) this.veil.classList.add('on');
        if (this.t > 1.9) { this.showMap(true); this.veil.classList.remove('on'); this.go('map'); }
        break;
      case 'sailing':
        if ((this.wait -= dt) <= 0 && this.pieces) { this.wait = PIECE; this.work(); }
        if (this.map.arrived && !this.pieces) { this.veil.classList.add('on'); this.go('closing'); }
        break;
      case 'renewing':
        if (this.t < VEIL) break;
        if ((this.wait -= dt) <= 0) { this.wait = PIECE; if (this.work()) this.go('closing'); }
        break;
      case 'closing':
        if (this.t > VEIL) this.land();
        break;
      case 'landing':
        // The old isle's materials go once the new one has been drawn.
        if (this.t > 0.5 && this.last) { this.last(); this.last = null; }
        break;
    }
  }

  /** The veil lifts, and the ferry comes in. */
  private land(): void {
    const { app } = this, { ferry, def } = app.world, d = def.dock, s = Math.sin(d.yaw), c = Math.cos(d.yaw), new_ = this.to !== null;
    if (this.open) this.showMap(false);
    if (new_) app.session.trips++;
    this.to = null;
    app.camera.snap(d.x + s * 11, 1, d.z + c * 11, 34);
    app.camera.shot = { x: d.x + s * 4, y: 1, z: d.z + c * 4, dist: 25, pitch: 0.74, yaw: 0 };
    this.go('landing');
    this.veil.classList.remove('on');
    app.world.is.events.emit('landing', { on: true });
    ferry.arrive(() => this.ashore());
  }

  private ashore(): void {
    const { app } = this;
    app.camera.shot = null;
    app.ui.sailing(false);
    app.input.on = !app.paused;
    this.last?.();
    this.last = null;
    this.go('home');
    app.world.is.events.emit('landing', { on: false });
  }

  /** At once, without the map: for tests. */
  jump(id: IsleId): void {
    if (this.away || this.app.shop.busy) return;
    this.change(id);
    while (!this.work());
    this.last?.();
    this.last = null;
    const { is } = this.app.world, { start } = is.def.places;
    this.app.camera.shot = null;
    this.app.camera.snap(start!.x, 1, start!.z, 24);
    this.app.input.on = !this.app.paused;
  }

  /** The same isle, new from the beginning. `before` clears its save. */
  renew(before: () => void): void {
    const { app } = this;
    if (this.away || app.shop.busy || app.world.is.doors.busy) return;
    app.ui.openMenu(false);
    app.input.on = false;
    app.ui.sailing(true);
    this.veil.classList.add('on');
    this.go('renewing');
    this.wait = 0;
    this.pieces = null;
    const id = app.world.def.id, trip = this;
    // The first piece of work is to clear away, when the veil has closed.
    this.pieces = (function* (): Generator<void> { trip.change(id, before); yield; })();
  }

  draw(): void {
    this.map.draw(this.app.renderer);
  }

  state(): unknown {
    return { phase: this.phase, t: +this.t.toFixed(2), building: this.pieces !== null, map: this.open };
  }
}

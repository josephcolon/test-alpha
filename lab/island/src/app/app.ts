/**
 * What stays while the isles come and go: the renderer, the sound, the camera, the buttons, the
 * children's hands, the save and the loop. The isle itself is a World, and travelling is a Trip.
 */
import { NoToneMapping, PCFShadowMap, SRGBColorSpace, WebGLRenderer, type IUniform } from 'three';
import { SaveBook } from '../core/save.ts';
import { WHO, type Who } from '../core/types.ts';
import type { Session } from '../island.ts';
import { isleOf } from '../isles/index.ts';
import { ISLES, type IsleId } from '../isles/types.ts';
import { CameraRig } from '../play/camera.ts';
import { Input } from '../play/input.ts';
import { noiseTexture } from '../render/noise.ts';
import { Quality } from '../render/quality.ts';
import { Settings } from '../shell/settings.ts';
import { Shell } from '../shell/shell.ts';
import { Sound } from '../sound/sound.ts';
import { Stage } from '../ui/stage.ts';
import { Ui } from '../ui/ui.ts';
import { blankFace, portrait } from './portrait.ts';
import { Trip } from './trip.ts';
import { Workshop } from './workshop.ts';
import { World } from './world.ts';

/** After so many milliseconds away it is a new day. */
const PAUSE = 30 * 60_000;

export interface Options {
  seed: number;
  /** Start on this isle; otherwise where the last visit ended, or at home. */
  isle: IsleId | null;
  save: boolean;
  /** Fixed sharpness, for tests; null adapts by itself. */
  ratio: number | null;
  /** Time of day to begin with. */
  day: number | null;
}

export class App {
  readonly renderer: WebGLRenderer;
  readonly sound = new Sound();
  readonly camera = new CameraRig();
  readonly book: SaveBook;
  readonly settings: Settings;
  readonly shell: Shell;
  readonly ui: Ui;
  readonly input: Input;
  readonly quality: Quality;
  readonly trip: Trip;
  readonly shop: Workshop;
  /** The live cards of the title. */
  readonly cards: Stage;
  readonly noise: IUniform = { value: noiseTexture() };
  readonly session: Session = { play: 0, trips: 0, later: null };
  readonly seed: number;
  /** The menu or the title is open. */
  paused = true;
  /** The phone itself asks for less motion. */
  private phoneCalm: boolean;
  world!: World;

  private readonly root: HTMLElement;
  private readonly pics: Record<Who, HTMLCanvasElement> = { truck: blankFace(), unicorn: blankFace() };
  private odd = 1;
  /** Seconds since the clock was last put into the drawer. */
  private ticked = 0;
  /** Milliseconds without a picture, after the graphics were taken away. */
  private blind = 0;
  private last = 0;
  private raf = 0;
  private lost = false;
  /** Milliseconds one game step takes, smoothed. */
  cpu = 0;
  /** Tests drive the game by hand. */
  manual = false;
  onFrame: (ms: number) => void = () => {};

  constructor(root: HTMLElement, canvas: HTMLCanvasElement, uiRoot: HTMLElement, reduced: boolean, o: Options) {
    this.root = root;
    this.phoneCalm = reduced;
    this.seed = o.seed;
    const r = (this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false, stencil: false }));
    r.outputColorSpace = SRGBColorSpace;
    r.toneMapping = NoToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = PCFShadowMap;
    r.info.autoReset = false;
    this.book = new SaveBook(o.save);
    this.settings = new Settings(this.book.global);
    this.input = new Input(canvas, this.camera);
    this.input.onTouch = () => this.sound.unlock();
    this.ui = this.makeUi(uiRoot, canvas);
    this.ui.learnt = this.input.used;
    this.cards = new Stage(uiRoot);
    this.trip = new Trip(this, uiRoot);
    this.shop = new Workshop(this, root);
    this.shell = new Shell(this, uiRoot);
    this.quality = new Quality(r, o.ratio, () => this.size());

    const last = this.book.global.get<unknown>('isle', null), known = ISLES.find((id) => id === last);
    this.world = new World(this, isleOf(o.isle ?? known ?? 'home'));
    for (const _ of this.world.build()) { /* at the start there is nothing to keep smooth */ }
    this.moveIn();
    const s = this.world.def.title;
    this.camera.shot = { ...s };
    this.camera.snap(s.x, s.y, s.z, s.dist + 4, s.pitch + 0.06, s.yaw + 0.18);
    this.world.is.party.set(1, 'truck');
    this.world.restoreSpots();
    this.takeClock(o.day);

    new ResizeObserver(() => this.size()).observe(root);
    this.ui.showTitle(true);
    this.watch(canvas);
    this.raf = requestAnimationFrame(this.frame);
  }

  /** Closed at dusk and opened again soon: still dusk. After a longer pause it is a new bright afternoon. */
  private takeClock(day: number | null): void {
    const c = this.book.global.record<unknown>('clock'), { is } = this.world;
    const play = Number(c.play), t = Number(c.day), at = Number(c.at), age = Date.now() - at;
    if (day !== null) is.day.to(day, 0.01);
    else if (age >= 0 && age < PAUSE && play >= 0 && play < 7200 && t >= 0 && t <= 1) {
      this.session.play = play;
      if (t > 0.02) is.day.to(t, 0.01);
    }
  }

  private keepClock(): void {
    if (!this.world.ready) return;
    const { is } = this.world;
    this.book.global.set('clock', { play: Math.round(this.session.play), day: +is.day.goalT.toFixed(2), at: Date.now() });
  }

  private makeUi(root: HTMLElement, canvas: HTMLCanvasElement): Ui {
    const { input, sound, camera } = this;
    return new Ui(root, camera, this.pics, {
      act: (who, down) => {
        sound.unlock();
        if (!this.world.ready) return;
        if (down) this.world.is.interact.press(who);
        else this.world.is.interact.release(who);
      },
      swap: () => {
        if (this.trip.away || this.shop.busy) return;
        const { party, heroes } = this.world.is;
        sound.play('pop');
        input.clear();
        party.swap();
        heroes[party.lead].cheer();
        this.world.hello(party.lead);
      },
      start: (count, lead) => {
        sound.unlock();
        if (this.trip.away) return;
        this.play(count, lead);
        if (count === 2) this.sideBySide();
        const { heroes } = this.world.is;
        if (count === 2) for (const w of WHO) heroes[w].cheer();
        else heroes[lead].cheer();
        sound.play('chime');
        // The bird shows where to go, and a picture that wanders off would hide its trail.
        if (this.settings.all.way === 'never') this.lookRound();
      },
      menu: (open) => {
        this.paused = open;
        input.on = !open && !this.trip.away && !this.shop.busy;
        input.clear();
        for (const w of WHO) if (this.world.ready) this.world.is.interact.release(w);
        this.book.flush();
      },
      finger: (kind, id, x, y) => {
        const r = canvas.getBoundingClientRect();
        if (!input.on) return;
        if (kind === 'down') input.down(id, x - r.left, y - r.top);
        else if (kind === 'move') input.move(id, x - r.left, y - r.top);
        else input.up(id, true);
      },
      stick: (id, who, x0, y0, x, y) => {
        const r = canvas.getBoundingClientRect();
        input.stick(id, who, x0 - r.left, y0 - r.top, x - r.left, y - r.top);
      },
      mute: () => { sound.unlock(); this.settings.set({ sound: !this.settings.all.sound }); return !this.settings.all.sound; },
      dusk: () => {
        if (this.trip.away) return false;
        const { day } = this.world.is, evening = !(day.t > 0.6);
        day.to(evening ? 1 : 0, this.reduced ? 4 : 9);
        return evening;
      },
      fresh: () => this.fresh(),
      map: () => { sound.unlock(); this.trip.board(); },
    });
  }

  /** Two children begin: each hero stands on the side of its own thumbs, so nobody reaches across the other. */
  private sideBySide(): void {
    const { truck, unicorn } = this.world.is.heroes, a = truck.pos, b = unicorn.pos, left = this.settings.left === 'truck';
    if (a.x < b.x === left || truck.carried || unicorn.carried || Math.hypot(a.x - b.x, a.z - b.z) > 7 || Math.abs(a.y - b.y) > 0.5) return;
    const { x, z } = a;
    truck.put(b.x, b.z);
    unicorn.put(x, z);
  }

  /** No workshop in the first picture? Then one wide look that has the nearest one and the heroes in it. A finger ends it. */
  private lookRound(): void {
    const { doors, party, heroes } = this.world.is, { x, z } = heroes[party.lead].pos;
    if (doors.ahead(x, z) > 0) return;
    const d = doors.nearest(x, z);
    if (d) this.camera.glance((x + d.x) / 2, (z + d.z) / 2 - 1, 3.4, 33);
  }

  /** Fewer particles, no sweeping cameras: the phone or a grown-up asks for it. */
  get reduced(): boolean { return this.phoneCalm || this.settings.all.calm; }
  set reduced(v: boolean) { this.phoneCalm = v; this.shell?.calm(); }

  /** Begin: who plays, and who leads. */
  play(count: 1 | 2, lead: Who): void {
    // Half an isle has no heroes yet.
    if (this.trip.away || this.shop.busy) return;
    const { party, heroes } = this.world.is;
    this.camera.shot = null;
    this.input.count = count;
    this.input.lead = lead;
    party.set(count, lead);
    party.on = true;
    this.ui.showTitle(false);
    heroes.truck.idle = heroes.unicorn.idle = 0;
  }

  /** A world has been built: hands, cards and pictures belong to it. */
  moveIn(faces = true): void {
    const { world } = this, { heroes, ground, party, day } = world.is;
    world.takeHands();
    party.set(this.input.count, this.input.lead);
    this.cards.show(heroes, (h) => ground.height(h.pos.x, h.pos.z, h.pos.y));
    this.ui.setDusk(day.t > 0.6);
    if (faces) this.faces();
    this.book.global.set('isle', world.def.id);
  }

  /** New pictures of the heroes for the buttons. It draws to the canvas: only while something covers it. */
  faces(): void {
    this.face('truck');
    this.face('unicorn');
  }

  /** One of them, for when there is no time for both in the same moment. */
  face(who: Who): void {
    portrait(this.renderer, this.world.rigs[who], who === 'truck' ? -0.5 : 0.42, this.pics[who]);
    this.renderer.setPixelRatio(this.quality.ratio);
    this.size();
    this.ui.newFaces();
  }

  /** This isle starts again from the beginning. Heroes keep their looks, and the other isles stay as they are. */
  fresh(): void {
    const id = this.world.def.id, all = this.book.global.record<unknown>('grow');
    delete all[id];
    this.trip.renew(() => {
      this.book.global.set('grow', all);
      this.book.isle(id).renew();
    });
  }

  /** A phone held upright. The same rule as in ui.css. */
  private upright = false;

  size(): void {
    const w = Math.max(1, this.root.clientWidth), h = Math.max(1, this.root.clientHeight);
    this.upright = h > w && w <= 900;
    if (this.upright) this.input.clear();
    this.renderer.setSize(w, h, false);
    this.camera.resize(w, h);
    this.trip.resize(w, h);
    this.shop.resize();
  }

  // ---- The loop ----

  /** One step of the game, 1/60 s or a little more. */
  step(dt: number): void {
    this.ui.tick(dt);
    this.shell.tick(dt);
    this.trip.update(dt);
    this.shop.update(dt);
    // Time at the workbench counts as play, so that the evening still comes when it should.
    if (this.shop.inside) this.session.play += dt;
    else if (!this.trip.atSea && this.world.ready) {
      this.world.step(dt);
      if (this.ui.choosing) this.cards.update(dt, this.reduced);
    }
    if ((this.ticked += dt) > 10) { this.ticked = 0; this.keepClock(); }
    this.book.update(dt);
  }

  draw(): void {
    const r = this.renderer;
    r.info.reset();
    if (this.trip.atSea) { this.trip.draw(); return; }
    if (this.shop.inside) { this.shop.draw(); return; }
    if (!this.world.ready) return;
    this.world.draw();
    if (this.ui.choosing) this.cards.hide(true);
    r.render(this.world.is.scene, this.camera.cam);
    if (this.ui.choosing) this.cards.draw(r, this.world.is.time, this.reduced);
  }

  private readonly frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    if (this.lost && !this.manual && (this.blind += Math.min(200, now - this.last)) > 4000) {
      // The graphics never came back. Everything is in the drawers: a new page has them again.
      this.blind = -1e9;
      this.keepClock();
      this.book.close();
      location.reload();
    }
    if (this.lost || this.manual) { this.last = now; return; }
    const ms = Math.min(1000, now - this.last || 16.7), a = performance.now(), sec = Math.min(ms / 1000, 0.1);
    this.last = now;
    this.quality.frame(ms);
    // Held upright there is only the picture that asks to turn it: the game waits underneath.
    const n = this.upright ? 0 : Math.max(1, Math.ceil(sec * 60 - 0.25));
    for (let i = 0; i < n; i++) this.step(sec / n);
    this.cpu += (performance.now() - a - this.cpu) * 0.05;
    // Behind the cards the island needs no more than every other picture, and its shadows hardly move.
    if (this.ui.choosing && !this.trip.atSea) {
      this.odd++;
      if (this.odd % 2 && ms < 30) return;
      this.renderer.shadowMap.autoUpdate = this.odd % 12 < 2;
    } else this.renderer.shadowMap.autoUpdate = true;
    this.draw();
    this.onFrame(ms);
  };

  private watch(canvas: HTMLCanvasElement): void {
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.blind = 0; this.world.is.dye.texture.clearUpdateRanges(); this.last = 0; });
    const hide = (): void => {
      this.input.clear();
      if (this.world.ready) for (const w of WHO) this.world.is.interact.release(w);
      this.shop.rest();
      this.keepClock();
      this.book.close();
      this.sound.sleep(true);
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    };
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) hide();
      else if (!this.raf) { this.last = 0; this.sound.sleep(false); this.raf = requestAnimationFrame(this.frame); }
    });
    window.addEventListener('pagehide', () => { this.shop.rest(); this.keepClock(); this.book.close(); });
    // No zoom, no menus, no rubber band.
    for (const t of ['contextmenu', 'gesturestart', 'dblclick', 'selectstart', 'dragstart']) document.addEventListener(t, (e) => e.preventDefault());
    document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  }
}

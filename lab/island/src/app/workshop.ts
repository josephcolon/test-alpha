/**
 * Going to work. A door on an isle opens a workshop (src/bench): the world outside stands still and
 * is not drawn, the bench takes the whole picture, and what was made there goes home with the heroes.
 *
 *   is.bench.at(door, 'truck-garage');            // what lies behind a door
 *   is.bench.open('truck-garage', 'truck', door); // the same by hand
 *
 * Workshop lives as long as the page, like Trip. IsleBench is the part one isle can see.
 */
import { other, type Who } from '../core/types.ts';
import { openBench, projectOf, type Bench, type BenchHost, type HeroRig, type ProjectDef } from '../bench/index.ts';
import type { Island } from '../island.ts';
import type { Made } from '../life/made.ts';
import { HATS } from '../toys/dress/hats.ts';
import { truckRig, unicornRig } from '../play/models.ts';
import { Builder, toyMat } from '../render/toy.ts';
import type { Door } from '../world/doors.ts';
import { coatRig } from '../world/paintable.ts';
import { Mesh, type Object3D } from 'three';
import type { App } from './app.ts';
import './workshop.css';

declare module '../core/events.ts' {
  interface IslandEvents {
    /** The heroes are back from a workshop. `thing` is null when they left something half made. */
    worked: { project: string; who: Who; thing: Made | null };
  }
}

/** The sheet's CSS transition takes a little less. */
const SHUT = 0.4;
type Phase = 'out' | 'closing' | 'in' | 'leaving';

interface Job {
  def: ProjectDef;
  who: Who;
  door: Door | null;
}

export class Workshop {
  /** The bench while somebody works there. */
  bench: Bench | null = null;
  private readonly app: App;
  private readonly layer: HTMLElement;
  private readonly host: BenchHost;
  private phase: Phase = 'out';
  private t = 0;
  private job: Job | null = null;
  private made: Made | null = null;

  constructor(app: App, stage: HTMLElement) {
    this.app = app;
    const make = (cls: string, into: HTMLElement): HTMLElement => {
      const e = document.createElement('div');
      e.className = cls;
      into.append(e);
      return e;
    };
    this.layer = make('shop', stage);
    const table = make('shop-table', this.layer);
    table.style.cssText = 'position:absolute;inset:0';
    make('shop-sheet', this.layer);
    const { global } = app.book;
    this.host = {
      renderer: app.renderer,
      layer: table,
      sound: app.sound,
      rig: (who) => this.rig(who),
      look: (who) => global.record<unknown>('looks')[who] ?? null,
      save: {
        // A copy: the bench writes in what it reads.
        get: <T>(key: string, fallback: T): T => {
          const v = global.get<T>(key, fallback);
          return v && typeof v === 'object' ? (JSON.parse(JSON.stringify(v)) as T) : v;
        },
        set: (key, value) => global.set(key, value),
      },
      get reduced() { return app.reduced; },
    };
  }

  /** From the moment the sheet begins to close until the heroes stand outside again. */
  get busy(): boolean {
    return this.phase !== 'out';
  }

  /** The bench is drawn and stepped instead of the isle. */
  get inside(): boolean {
    return this.bench !== null;
  }

  /** A new copy of a hero with the colours and the hat of today. */
  private rig(who: Who): HeroRig {
    const { global } = this.app.book, rig = (who === 'truck' ? truckRig() : unicornRig()) as HeroRig;
    coatRig(rig, who, global);
    // Whoever only watches keeps the hat from the hat tree on; whoever is worked on takes it off.
    const hat = who === this.job?.def.wears ? null : HATS.find((h) => h.id === global.record<{ hat?: unknown }>('wear')[who]?.hat);
    if (hat && rig.slots.hat) {
      const b = new Builder();
      hat.build(b, 0, 0, 0, 1);
      const m = b.mesh(toyMat, false);
      m.scale.setScalar(who === 'truck' ? 1.42 : 1.02);
      if (who === 'unicorn') m.rotation.x = -0.2;
      rig.slots.hat.add(m);
    }
    return rig;
  }

  /** Close the sheet and open that workshop behind it. False when it cannot be done now. */
  open(project: string, who: Who, door: Door | null): boolean {
    const { app } = this, def = projectOf(project);
    if (!def || this.busy || app.trip.away || app.ui.choosing || !app.world.ready) return false;
    this.job = { def, who, door };
    this.made = null;
    app.world.is.together.drop();
    app.ui.openMenu(false);
    app.ui.sailing(true);
    app.input.on = false;
    app.input.clear();
    for (const w of ['truck', 'unicorn'] as const) app.world.is.interact.release(w);
    this.layer.classList.add('on', 'shut');
    this.go('closing');
    return true;
  }

  private go(phase: Phase): void {
    this.phase = phase;
    this.t = 0;
  }

  private build(): void {
    const { app } = this, { def, who } = this.job!, { global } = app.book, { party, made } = app.world.is;
    const visits = global.record<number>('visits'), n = Number(visits[def.id]) || 0, done = made.of(def.kind ?? def.id).length;
    visits[def.id] = n + 1;
    global.set('visits', visits);
    let code = 7;
    for (let i = 0; i < def.id.length; i++) code = (code * 31 + def.id.charCodeAt(i)) % 65521;
    app.sound.hum(0, 0.1, 0, 0);
    this.bench = openBench(this.host, {
      project: def.id,
      players: party.count,
      // As outside: she has the left half of the picture, he the right one.
      left: 'unicorn',
      // The hero on the table cannot also stand by and watch.
      solo: def.wears ?? who,
      seed: code + n * 131 + app.seed,
      level: Math.min(5, 1 + Math.floor((done + 1) / 2)),
      made: (result) => this.keep(result),
      done: () => this.out(),
      leave: () => this.out(),
    });
  }

  /** The last step is over. Saved now, before the good-bye, so that nothing can get lost any more. */
  private keep(result: unknown): void {
    const { is } = this.app.world, { def } = this.job!;
    if (def.wears) is.looks.set(def.wears, result, true);
    this.made = is.made.add(def.kind ?? def.id, result as Record<string, unknown>);
    this.app.book.flush();
  }

  private out(): void {
    this.layer.classList.add('shut');
    this.go('leaving');
  }

  /** Before each step of the game. */
  update(dt: number): void {
    if (this.phase === 'out') return;
    this.t += dt;
    try {
      if (this.phase === 'closing' && this.t > SHUT) {
        this.build();
        this.layer.classList.remove('shut');
        this.go('in');
      }
      this.bench?.update(dt);
    } catch (e) {
      // Never stuck: whatever went wrong in there, the way out is always open.
      console.error('workshop ' + this.job?.def.id, e);
      this.app.book.global.set('bench:draft:' + this.job?.def.id, null);
      if (this.phase !== 'leaving') this.out();
    }
    if (this.phase === 'leaving' && this.t > SHUT) this.home();
  }

  private home(): void {
    const { app } = this, { is } = app.world, { def, who, door } = this.job!, thing = this.made;
    this.clear();
    if (thing && def.wears) app.faces();
    app.input.on = !app.paused;
    this.go('out');
    this.job = null;
    this.layer.classList.remove('shut');
    this.layer.classList.remove('on');
    if (door) door.leave();
    else app.ui.sailing(false);
    is.bench.back(def, who, door, thing);
  }

  private clear(): void {
    const b = this.bench;
    this.bench = null;
    try { b?.dispose(); } catch (e) { console.error('workshop did not tidy up', e); }
    this.layer.firstElementChild!.replaceChildren();
  }

  /** The page is hidden or closed: what is half made stays. */
  rest(): void {
    this.bench?.saveDraft();
  }

  resize(): void {
    this.bench?.resize();
  }

  draw(): void {
    this.bench?.draw();
  }

  state(): unknown {
    return { phase: this.phase, project: this.job?.def.id ?? null, bench: this.bench?.state() ?? null };
  }
}

/** What an isle knows of the workshops: is.bench. */
export class IsleBench {
  private readonly is: Island;
  private readonly shop: Workshop;
  /** Things on show beside a door, by door id. */
  private readonly shown = new Map<string, Object3D>();

  constructor(is: Island, shop: Workshop) {
    this.is = is;
    this.shop = shop;
  }

  get busy(): boolean {
    return this.shop.busy;
  }

  /** Go to work. With a door, its door.leave() is called afterwards. False when that is not possible now. */
  open(project: string, who: Who, door: Door | null = null): boolean {
    return this.shop.open(project, who, door);
  }

  /** This workshop lies behind this door from now on. */
  at(door: Door, project: string): void {
    const def = projectOf(project);
    if (!def) throw new Error('no project ' + project);
    door.open = (who) => { if (!this.open(project, who, door)) door.leave(); };
    const last = this.is.made.last(def.kind ?? def.id);
    if (def.show && last?.isle === this.is.id) this.exhibit(def, door, last, true);
  }

  /** @internal The heroes come out: show what they have. */
  back(def: ProjectDef, who: Who, door: Door | null, thing: Made | null): void {
    const { is } = this;
    is.events.emit('worked', { project: def.id, who, thing });
    if (!thing) return;
    const proud = is.heroes[def.wears ?? who], colors = [0xffe28a, 0xffb9d6, 0xb9e4ff, 0xc9b0f7];
    is.tasks.after(door ? 1.45 : 0.4, () => {
      const { x, y, z } = proud.pos;
      is.sound.play('sparkle', { x, z });
      is.sound.play('chime');
      proud.cheer();
      // Once round, slowly, so that it is seen from every side. Any finger that leads somewhere ends it.
      if (def.wears) {
        let was = 0;
        is.tasks.tween(is.reduced ? 0.01 : 2.4, (k) => {
          if (k >= 1 || (!proud.going && !proud.carried && proud.speed < 0.3 && proud.idle > 0.2)) proud.heading += (k - was) * Math.PI * 2;
          was = k;
        });
      }
      is.heroes[other(proud.who)].gaze(x, z, 3);
      is.fx.burst('star', x, y + 1.6, z, { n: 18, color: colors, size: 0.2, out: 2.6, up: 3, fall: 0.3, life: 1.3 });
      is.scenery.greet(x, z);
      if (def.show && door) this.exhibit(def, door, thing, false);
    });
  }

  /** Put the made thing on a small table beside the door. */
  private exhibit(def: ProjectDef, door: Door, thing: Made, again: boolean): void {
    const { is } = this, p = door.beside, old = this.shown.get(door.id);
    let o: Object3D;
    try { o = def.show!(thing.choices); } catch (e) { console.error('cannot show ' + def.id, e); return; }
    if (old) {
      old.removeFromParent();
      old.traverse((m) => { if (m instanceof Mesh) m.geometry.dispose(); });
    } else {
      is.ground.addCollider({ id: 'show', x: p.x, z: p.z, r: 0.7, top: 1.4 });
      is.ground.collidersChanged();
    }
    o.position.set(p.x, is.ground.height(p.x, p.z), p.z);
    is.scene.add(o);
    this.shown.set(door.id, o);
    if (again) return;
    is.fx.burst('heart', p.x, o.position.y + 1.6, p.z, { n: 8, color: [0xff9fc4, 0xffe28a], size: 0.2, out: 1.4, up: 2, fall: 0.2, life: 1.2 });
    is.tasks.tween(0.6, (k) => o.scale.setScalar(Math.max(0.01, k * (1 + Math.sin(k * Math.PI) * 0.25))));
  }
}

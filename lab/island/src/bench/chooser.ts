/**
 * What shall we make? A door with more than one project behind it opens here first: the room, and
 * each project standing on its own round stand as a real little thing that turns. One touch takes it.
 * It has the same few calls as a Bench, so that the game can treat both alike.
 */
import {
  Box3,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  PerspectiveCamera,
  Scene,
  Vector3,
  type Material,
  type Object3D,
} from 'three';
import { Spring, clamp, easeInOut, easeOutBack } from '../core/math.ts';
import { Rng } from '../core/rng.ts';
import type { Who } from '../core/types.ts';
import { PAL } from '../render/palette.ts';
import { Builder, shades, shared } from '../render/toy.ts';
import { icon } from '../ui/icons.ts';
import { applyLook, type LookHandle } from './looks/index.ts';
import { BenchFx } from './fx.ts';
import { Overlay } from './overlay.ts';
import { buildRoom, type Room } from './rooms.ts';
import { defineSounds, rowPitch } from './sounds.ts';
import type { BenchHost, ProjectDef } from './types.ts';

/** From one stand to the next, how high they are, and how big a thing on one may be. */
const GAP = 1.75, TALL = 0.42, WIDE = 1.35, HIGH = 1.3;
/** On a table a flat plate is enough. */
const PLATE = 0.12;
/** They sway to and fro and never turn their back: a flag or a jewel seen from its edge is no picture. */
const FRONT = 0.42, SWAY = 0.5;
/** Between the touch and the way to the bench: long enough to change one's mind, or for the other child to look up. */
const LEAP = 1.05;
const TOPS = [PAL.sun, PAL.pink, PAL.mint, PAL.sky, PAL.lilac];
const v = new Vector3(), skyWas = new Color();

interface Stand {
  def: ProjectDef;
  at: Group;
  /** Turns and hops. */
  thing: Group;
  button: HTMLButtonElement;
  hop: Spring;
  /** Turned on beyond the swaying, once it is chosen. */
  spin: number;
}
export interface ChooserOpts {
  defs: readonly ProjectDef[];
  players: 1 | 2;
  /** This project is half made: it comes first and hops now and then. */
  waiting?: string | null;
  pick(id: string): void;
  leave(): void;
}

export class Chooser {
  readonly stands: Stand[] = [];
  private readonly host: BenchHost;
  private readonly o: ChooserOpts;
  private readonly scene = new Scene();
  private readonly cam = new PerspectiveCamera(30, 2, 0.9, 60);
  private readonly sun = new DirectionalLight(0xfff0d4, 2.3);
  private readonly room: Room;
  private readonly fx: BenchFx;
  private readonly ui: Overlay;
  private readonly yaw: number;
  /** What the stands stand on, and how high they are there. */
  private readonly base: number;
  private readonly tall: number;
  private readonly worn: LookHandle[] = [];
  private time = 0;
  private quiet = 0;
  private sheet = 1;
  private chosen: Stand | null = null;
  private since = 0;
  private over = false;
  private readonly hand = { motion: 'tap' as const, x: 0, y: 0, tx: 0, ty: 0, gx: 0, gy: 0, gz: 0, size: 0, tray: false };

  constructor(host: BenchHost, o: ChooserOpts) {
    this.host = host;
    this.o = o;
    defineSounds(host);
    const { scene } = this, room = o.defs[0]!.room;
    this.room = buildRoom(room);
    this.yaw = room === 'garage' ? Math.PI / 2 : 0;
    this.base = this.room.top;
    this.tall = this.base > 0.5 ? PLATE : TALL;
    scene.background = new Color(this.room.back);
    this.light();
    this.fx = new BenchFx(scene, new Rng(11));
    this.fx.reduced = host.reduced;
    scene.add(this.room.root, this.cam);
    this.ui = new Overlay(host.layer, {
      down: (_id, x) => this.touch(x),
      move: () => {},
      up: () => {},
      exit: () => this.leave(),
      agree: () => {},
      tick: () => {},
    }, [{ id: 'choose', icon: 'bn:idea' }], false);
    this.ui.setPlan(0);
    const row = new Group();
    row.rotation.y = this.yaw;
    row.position.y = this.base;
    scene.add(row);
    const defs = [...o.defs].sort((a, b) => Number(b.id === o.waiting) - Number(a.id === o.waiting));
    for (const [i, def] of defs.entries()) this.stand(def, i, defs.length, row);
    this.resize();
    host.sound.play('bench:plan');
  }

  private stand(def: ProjectDef, i: number, n: number, row: Group): void {
    const { tall } = this, low = tall < TALL, at = new Group(), thing = new Group(), color = TOPS[i % TOPS.length]!;
    at.position.set((i - (n - 1) / 2) * GAP, 0, -Math.abs(i - (n - 1) / 2) * 0.12);
    at.add(new Builder()
      .tube(low ? 0.6 : 0.72, low ? 0.66 : 0.78, tall - 0.06, PAL.cream, { at: [0, (tall - 0.06) / 2, 0], seg: 28 })
      .tube(low ? 0.66 : 0.76, low ? 0.64 : 0.74, 0.08, color, { at: [0, tall - 0.04, 0], seg: 28 })
      .mesh());
    thing.position.y = tall;
    at.add(thing);
    row.add(at);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'bn-choice';
    button.dataset.tap = 'bench-pick';
    button.dataset.project = def.id;
    let model: Object3D | null = null;
    try { model = def.poster?.(this.host) ?? (def.wears ? this.hero(def.wears) : def.show?.({})) ?? null; } catch (e) { console.error('no picture of ' + def.id, e); }
    if (model) thing.add(this.sized(model));
    else button.innerHTML = icon(def.icon ?? 'hammer');
    const s: Stand = { def, at, thing, button, hop: new Spring(0, 150, 9), spin: 0 };
    button.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.take(s);
    });
    this.ui.root.insertBefore(button, this.ui.sheet);
    this.stands.push(s);
  }

  /** A project that dresses a hero is shown by that hero, as it looks today. */
  private hero(who: Who): Object3D {
    const rig = this.host.rig(who), worn = applyLook(who, rig, this.host.look(who));
    if (worn) this.worn.push(worn);
    return rig.root;
  }

  /** Any model, made as big as its stand likes, feet on the ground, in the middle. */
  private sized(o: Object3D): Object3D {
    const box = new Box3(), size = new Vector3(), holder = new Group();
    holder.add(o);
    o.updateWorldMatrix(true, true);
    box.setFromObject(o);
    if (box.isEmpty()) return holder;
    box.getSize(size);
    const k = Math.min(WIDE / Math.max(size.x, size.z * 0.8, 0.01), HIGH / Math.max(size.y, 0.01));
    holder.scale.setScalar(k);
    o.position.x -= (box.min.x + box.max.x) / 2;
    o.position.z -= (box.min.z + box.max.z) / 2;
    o.position.y -= box.min.y;
    return holder;
  }

  /** A touch beside the stands still means the nearest one. */
  private touch(x: number): void {
    let best: Stand | null = null, d = 1e9;
    for (const s of this.stands) {
      const e = Math.abs(s.button.offsetLeft + s.button.offsetWidth / 2 - x);
      if (e < d) { d = e; best = s; }
    }
    if (best) this.take(best);
  }

  private take(s: Stand): void {
    if (this.over) return;
    this.host.sound.unlock();
    this.quiet = 0;
    s.hop.v += 6;
    if (this.chosen === s) return;
    this.chosen = s;
    this.since = 0;
    this.host.sound.play('bench:note', { gain: 0.8, pitch: rowPitch(this.stands.indexOf(s) + 1) });
    s.thing.getWorldPosition(v);
    v.y += 0.7;
    this.fx.star(v, { n: 12, size: 0.07, out: 1.5, up: 1.1 });
  }

  leave(): void {
    if (this.over) return;
    this.over = true;
    this.host.sound.play('whoosh', { gain: 0.6 });
    this.o.leave();
  }
  /** Nothing to keep here. */
  saveDraft(): void {}

  update(dt: number): void {
    dt = Math.min(dt, 0.1);
    this.time += dt;
    this.quiet += dt;
    // One after the other; a half-made thing is always the one, it stands first.
    const calm = this.host.reduced, shown = this.quiet < 1.2 ? -1 : this.o.waiting ? 0 : Math.floor(this.time / 3.4) % this.stands.length;
    for (const [i, s] of this.stands.entries()) {
      const mine = this.chosen === s, born = easeOutBack(clamp((this.time - 0.15 - i * 0.12) / 0.45, 0, 1));
      // The one the hand points at hops along with it: one thing at a time asks to be touched.
      if (!this.chosen && i === shown && this.quiet % 1.7 < dt) s.hop.v += 2.4;
      const h = s.hop.step(0, dt);
      if (mine && !calm) s.spin = easeInOut(clamp(this.since / LEAP, 0, 1)) * Math.PI * 2;
      s.thing.rotation.y = FRONT + SWAY * Math.sin(this.time * (calm ? 0.3 : 0.9) + i * 1.3) + s.spin;
      s.thing.position.y = this.tall + Math.max(0, h) * 0.35;
      const size = born * (mine ? 1.12 : this.chosen ? 0.86 : 1);
      s.thing.scale.set(size * (1 - h * 0.12), Math.max(0.001, size * (1 + h * 0.16)), size * (1 - h * 0.12));
    }
    if (this.chosen && !this.over) {
      this.since += dt;
      if (this.since > LEAP) {
        this.over = true;
        this.o.pick(this.chosen.def.id);
      }
    }
    // Nobody chooses for the child: the hand only shows that these can be touched.
    if (shown >= 0 && !this.chosen) {
      const b = this.stands[shown]!.button;
      this.hand.x = b.offsetLeft + b.offsetWidth / 2;
      this.hand.y = b.offsetTop + b.offsetHeight * 0.55;
      this.ui.hand(0, this.hand, this.quiet);
    } else this.ui.hand(0, null, 0);
    this.fx.update(dt, this.cam);
    if (this.sheet > 0) {
      this.sheet = Math.max(0, this.sheet - dt * 2.6);
      this.ui.sheet.style.opacity = easeInOut(this.sheet).toFixed(3);
    }
  }

  private light(): void {
    const { sun, scene, yaw } = this, fill = new DirectionalLight(0xffeede, 0.95), s = sun.shadow, c = s.camera;
    const a = yaw - 0.75, b = yaw + 0.5;
    sun.position.set(Math.sin(a) * 7, 9.4, Math.cos(a) * 7);
    fill.position.set(Math.sin(b) * 8, 3, Math.cos(b) * 8);
    sun.castShadow = true;
    s.mapSize.set(1024, 1024);
    s.bias = -0.0006;
    s.normalBias = 0.03;
    s.radius = 4;
    c.left = c.bottom = -5;
    c.right = c.top = 5;
    c.near = 1;
    c.far = 26;
    c.updateProjectionMatrix();
    const m = s.updateMatrices.bind(s);
    s.updateMatrices = (l) => { shades(true); m(l); };
    scene.onBeforeRender = scene.onAfterRender = () => shades(false);
    scene.add(new HemisphereLight(0xe2efff, 0xf4d3b4, 1.38), sun, fill);
  }

  resize(): void {
    const l = this.host.layer, w = Math.max(1, l.clientWidth), h = Math.max(1, l.clientHeight), { cam } = this;
    cam.aspect = w / h;
    const t = Math.tan((cam.fov * Math.PI) / 360), wide = this.stands.length * GAP + 0.5;
    const dist = Math.max(2.75 / (2 * t), wide / (2 * t * cam.aspect)), pitch = 0.16, mid = this.base + this.tall + 0.6;
    cam.position.set(Math.sin(this.yaw) * Math.cos(pitch) * dist, mid + Math.sin(pitch) * dist, Math.cos(this.yaw) * Math.cos(pitch) * dist);
    cam.lookAt(0, mid, 0);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    this.ui.resize(0, 0);
    // The buttons lie over the things: unseen, but as big as they are.
    const px = h / (2 * t * dist);
    for (const s of this.stands) {
      s.at.getWorldPosition(v);
      v.y = mid;
      v.project(cam);
      const bw = Math.min(GAP * px - 16, 240), bh = Math.min(2.1 * px, h - 30);
      s.button.style.cssText = `left:${((v.x * 0.5 + 0.5) * w - bw / 2).toFixed(1)}px;top:${((0.5 - v.y * 0.5) * h - bh / 2).toFixed(1)}px;width:${bw.toFixed(1)}px;height:${bh.toFixed(1)}px`;
    }
  }

  draw(): void {
    const night = shared.uNight.value as number;
    skyWas.copy(shared.uSky.value as Color);
    shared.uNight.value = this.room.glow;
    (shared.uSky.value as Color).setHex(0xfff2e2);
    this.host.renderer.render(this.scene, this.cam);
    shared.uNight.value = night;
    (shared.uSky.value as Color).copy(skyWas);
  }

  dispose(): void {
    this.over = true;
    this.ui.dispose();
    for (const w of this.worn) w.dispose();
    this.fx.dispose();
    this.sun.shadow.map?.dispose();
    this.sun.dispose();
    this.scene.traverse((o) => {
      if (o instanceof Mesh && !o.userData.shared) {
        o.geometry.dispose();
        const m = o.material as Material & { userData: { own?: boolean } };
        if (m.userData?.own) m.dispose();
      }
    });
    this.scene.clear();
  }

  state(): Record<string, unknown> {
    return { choosing: this.stands.map((s) => s.def.id), chosen: this.chosen?.def.id ?? null };
  }
}

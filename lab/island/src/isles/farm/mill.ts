/**
 * Grinding and baking. The river turns the water wheel by itself; the windmill needs a good blow
 * (her magic, his horn), and then a gust runs over the whole farm. Whatever goes into a hopper comes
 * out as a sack in its colour. The kitchen takes anything one can eat and bakes a pie of it.
 */
import { Group, Mesh, Object3D } from 'three';
import { damp } from '../../core/math.ts';
import type { Who } from '../../core/types.ts';
import type { InstallToy, Island } from '../../island.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, instances, toyMat } from '../../render/toy.ts';
import { inView } from '../../toys/build/shared.ts';
import { addIcon } from '../../ui/icons.ts';
import { millSails } from '../../world/models.ts';
import { natural, type Good } from './goods.ts';
import { farmOf } from './hub.ts';
import { KITCHEN, PLACES } from './land.ts';
import { millWheel } from './models.ts';

addIcon('hopper', '<path d="M8 8h48L40 32v10H24V32z" fill="#e0b583"/><path d="M8 8h48l-5 8H13z" fill="#c4925f"/><path d="M20 48h24l4 12H16z" fill="#fff3dc"/><path d="M22 48h20" stroke="#ff8a7a" stroke-width="5" stroke-linecap="round"/>');
addIcon('sack', '<path d="M22 18c-12 10-16 36-6 41h32c10-5 6-31-6-41z" fill="#fff3dc"/><path d="M20 8c6 5 18 5 24 0l-3 11H23z" fill="#fff3dc"/><path d="M22 18h20" stroke="#ff8a7a" stroke-width="6" stroke-linecap="round"/><path d="M32 30v18M26 34l6 5 6-5" stroke="#f0c45f" stroke-width="4" fill="none" stroke-linecap="round"/>');
addIcon('pie', '<path d="M6 34h52l-8 20H14z" fill="#e2ab68"/><path d="M6 34c4-22 48-22 52 0z" fill="#ff9a7a"/><path d="M20 20l8 13M32 17v16M44 20l-8 13" stroke="#f0bf7c" stroke-width="5" stroke-linecap="round"/><g fill="#f0bf7c"><circle cx="9" cy="35" r="5"/><circle cx="21" cy="37" r="5"/><circle cx="33" cy="37" r="5"/><circle cx="45" cy="37" r="5"/><circle cx="56" cy="35" r="5"/></g>');
addIcon('gust', '<path d="M6 24h32c10 0 10-14 1-14-5 0-7 3-7 6M6 36h44c11 0 11 15 1 15-5 0-7-3-7-6M6 48h22" stroke="#8fd2f5" stroke-width="7" fill="none" stroke-linecap="round"/>');

const GRIND: readonly Good[] = ['wheat', 'corn', 'sunflower', 'carrot', 'pumpkin', 'apple'];
const BAKE: readonly Good[] = ['sack', 'carrot', 'pumpkin', 'corn', 'apple'];

interface Job { kind: Good; hex: number; who: Who | null }
interface Hopper { x: number; z: number; y: number; jobs: Job[]; busy: number; out: { x: number; z: number }; shake: number }

function hopperModel(): Builder {
  const b = new Builder();
  b.add(new Builder().lathe([[0.3, 0], [0.42, 0.05], [1.0, 0.72], [1.06, 0.8], [0.94, 0.78], [0.3, 0.12]], 0xffffff, { seg: 8 }).build().geometry, PAL.wood, { at: [0, 1.15, 0] });
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; b.box(0.13, 1.6, 0.13, 0.04, PAL.woodDark, { at: [Math.sin(a) * 0.55, 0.78, Math.cos(a) * 0.55] }); }
  return b.ring(1.0, 0.07, PAL.sun, { at: [0, 1.94, 0], rot: [Math.PI / 2, 0, 0], seg: 12 }).box(0.5, 0.1, 1.3, 0.04, PAL.wood, { at: [0, 0.62, 0.7], rot: [0.5, 0, 0] });
}

const o = new Object3D();

export class Mills {
  private readonly hoppers = instances(hopperModel().build(), 2, toyMat, false);
  private readonly wheel: Mesh; private readonly sails = new Group(); private readonly is: Island;
  readonly water: Hopper; readonly wind: Hopper;
  /** How fast the sails go round, 0..3. */
  spin = 0.3; private turning = 0; private flow = 0.6;
  ground = 0; baked = 0;
  private readonly pot: Job[] = []; private oven = 0; private steam = 0;
  readonly kitchen = KITCHEN;

  constructor(is: Island) {
    this.is = is;
    const W = PLACES.watermill, M = PLACES.windmill;
    this.wheel = new Mesh(millWheel().geometry, toyMat);
    this.wheel.position.set(W.x - 1.3, 1.15, W.z);
    this.wheel.receiveShadow = true;
    is.scene.add(this.wheel);
    const sails = new Mesh(millSails().geometry, toyMat);
    sails.receiveShadow = true;
    this.sails.add(sails);
    const yaw = -0.3, y = is.ground.height(M.x, M.z) - 0.02;
    this.sails.position.set(M.x + Math.sin(yaw) * 1.5, y + 3.72, M.z + Math.cos(yaw) * 1.5);
    this.sails.rotation.y = yaw;
    is.scene.add(this.sails);
    this.water = this.hopper('watermill', W.x + 4.6, W.z + 0.2, { x: W.x + 3.4, z: W.z + 3.4 });
    this.wind = this.hopper('windmill', M.x - 3.4, M.z + 2.4, { x: M.x - 1.6, z: M.z + 4.6 });
    this.hoppers.count = 2;
    is.scene.add(this.hoppers);
    this.blowing();
    this.cooking();
  }

  private hopper(id: string, x: number, z: number, out: { x: number; z: number }): Hopper {
    const { is } = this, y = is.ground.height(x, z), h: Hopper = { x, z, y, jobs: [], busy: 0, out, shake: 0 };
    is.ground.addCollider({ id: 'hopper', x, z, r: 0.75, top: 1.9, onBump: () => { h.shake = 1; is.sound.play('knock', { x, z, pitch: 0.8 }); } });
    farmOf(is).takers.push({
      id, x, z, reach: 4.2, icon: 'hopper', wants: (c) => GRIND.includes(c.kind) && h.jobs.length < 5,
      mouth: (p) => { p.x = x; p.y = y + 2; p.z = z; },
      take: (c, w) => { h.jobs.push({ kind: c.kind, hex: c.hex || (c.kind === 'wheat' ? 0 : natural(c.kind)), who: w }); farmOf(is).goods.gone(c); h.shake = 1; is.sound.play('boop', { x, z, pitch: 1.2 }); },
    });
    return h;
  }

  // ---- Wind ----

  private blowing(): void {
    const { is } = this, M = PLACES.windmill, act = { icon: 'gust', can: (): boolean => this.spin < 2.2, run: (w: Who): void => { is.heroes[w].jolt(-1.5); is.heroes[w].gaze(M.x, M.z, 1.6); this.gust(w); } };
    is.interact.add({ id: 'windmill-blow', x: M.x, y: is.ground.height(M.x, M.z) + 3, z: M.z, size: 2, reach: 5, rank: 1.14, acts: { truck: act, unicorn: act } });
  }

  /** The sails fly, and everything light on the farm feels it. */
  gust(w: Who | null): void {
    const { is } = this, M = PLACES.windmill, farm = farmOf(is);
    this.spin = Math.min(3, this.spin + 1.6);
    is.sound.play('whoosh', { x: M.x, z: M.z, pitch: 0.7 });
    if (w) is.fx.burst('ring', M.x, 1.2, M.z + 2, { n: 1, size: 3, life: 1.2, color: 0xcdeefb });
    for (let i = 0; i < 10; i++) is.tasks.after(i * 0.12, () => { const z = M.z + is.rng.range(-1, 15), x = M.x - 2 - i * 1.4; is.fx.burst('petal', x, is.ground.height(x, z) + is.rng.range(0.8, 2.6), z, { n: 2, color: [0xffffff, 0xffe28a, 0xb7e69a], size: 0.14, out: 2.6, up: 0.8, fall: 0.05, life: 1.5 }); });
    is.scenery.greet(M.x - 4, M.z + 6);
    for (const c of farm.goods.all) {
      const b = c.body, d = Math.hypot(b.x - M.x, b.z - M.z);
      if (c.where === 'free' && d < 16 && c.kind !== 'sack') is.tasks.after(d * 0.06, () => { if (c.where !== 'free') return; b.vx -= 3.4 / b.mass ** 0.5; b.vy += 1.6; b.vz += is.rng.range(0, 2); });
    }
    for (const s of farm.flock.all) if (Math.hypot(s.x - M.x, s.z - M.z) < 15) { s.hop = 1; farm.flock.say(s, 1.3); }
  }

  // ---- The kitchen ----

  private cooking(): void {
    const { is } = this, k = this.kitchen, y = is.ground.height(k.x, k.z);
    is.ground.addCollider({ id: 'sill', x: k.x, z: k.z, r: 0.6, top: 1.3 });
    farmOf(is).takers.push({
      id: 'kitchen', x: k.x, z: k.z, reach: 3.8, icon: 'pie', wants: (c) => BAKE.includes(c.kind) && this.pot.length < 4,
      mouth: (p) => { p.x = k.x; p.y = y + 1.5; p.z = k.z; },
      take: (c, w) => { this.pot.push({ kind: c.kind, hex: c.hex || natural(c.kind), who: w }); farmOf(is).goods.gone(c); this.oven = Math.max(this.oven, 3.2); is.sound.play('plip', { x: k.x, z: k.z }); is.fx.burst('drop', k.x, y + 1.6, k.z, { n: 6, color: c.hex || natural(c.kind), size: 0.14, out: 1, up: 1.8, fall: 0.8, life: 0.6 }); },
    });
  }

  private bake(dt: number): void {
    const { is } = this, k = this.kitchen, K = PLACES.kitchen;
    if (!this.pot.length) return;
    this.oven -= dt;
    this.steam -= dt;
    if (this.steam <= 0) { this.steam = 0.3; is.fx.burst('dot', K.x + 1, is.ground.height(K.x, K.z) + 5, K.z, { n: 1, color: this.pot[(is.time * 3 | 0) % this.pot.length]!.hex, size: 0.5, out: 0.2, up: 1.4, fall: -0.04, life: 1.6, spread: 0.2 }); }
    if (this.oven > 0) return;
    // The filling has the colour of what went in; flour alone makes a bun of its own colour.
    const fruit = this.pot.find((j) => j.kind !== 'sack') ?? this.pot[0]!, who = fruit.who, two = this.pot.length > 1;
    this.pot.length = 0;
    this.baked++;
    const g = farmOf(is).goods.make('pie', k.x, k.z + 0.2, fruit.hex, is.ground.height(k.x, k.z) + 1.6);
    if (g) farmOf(is).goods.free(g, is.rng.range(-0.6, 0.6), 3.4, 2.6);
    is.sound.play('chime', { x: k.x, z: k.z, gain: 0.7 });
    is.fx.burst('heart', k.x, 2.6, k.z, { n: two ? 9 : 4, color: [0xffc94d, 0xff9fc4], size: 0.2, up: 2, out: 1.4, fall: 0.1, life: 1.1 });
    is.events.emit('farm', { what: 'baked', kind: two ? 'pie' : 'bun', who, hex: fruit.hex, x: k.x, z: k.z });
  }

  get baking(): boolean { return this.pot.length > 0; }

  // ---- Every step ----

  private work(h: Hopper, power: number, dt: number): void {
    const { is } = this;
    h.shake = Math.max(0, h.shake - dt * 1.6);
    if (!h.jobs.length) { h.busy = 0; return; }
    const was = h.busy;
    h.busy += dt * power;
    h.shake = Math.max(h.shake, 0.18);
    if (((was * 4) | 0) !== ((h.busy * 4) | 0)) { is.fx.burst('dot', h.x, h.y + 2, h.z, { n: 2, color: h.jobs[0]!.hex || 0xfff3dc, size: 0.24, out: 0.7, up: 1, fall: 0.1, life: 0.8 }); is.sound.play('pad', { x: h.x, z: h.z, pitch: 0.7 }); }
    if (h.busy < 2.6) return;
    h.busy = 0;
    const j = h.jobs.shift()!, goods = farmOf(is).goods, ox = h.out.x, oz = h.out.z;
    this.ground++;
    const g = goods.make('sack', h.x, h.z + 0.6, j.hex, h.y + 1);
    if (g) goods.fly(g, (p) => { p.x = ox + (this.ground % 3) * 0.7 - 0.7; p.z = oz; p.y = is.ground.height(p.x, p.z) + 0.45; }, () => { goods.free(g); is.sound.play('boop', { x: ox, z: oz, pitch: 0.6 }); is.fx.burst('dot', ox, h.y + 0.3, oz, { n: 8, color: j.hex || 0xfff3dc, size: 0.3, out: 1.6, up: 0.8, life: 0.7 }); }, 0.7);
    // Straw is what is left of the wheat.
    if (j.kind === 'wheat') is.tasks.after(0.5, () => { if (goods.count('hay') < 8) { const b = goods.make('hay', h.x, h.z + 0.6, 0, h.y + 1.4); if (b) goods.free(b, 1.2, 3, 3.2); } });
    is.events.emit('farm', { what: 'ground', kind: j.kind, who: j.who, hex: j.hex, x: ox, z: oz });
  }

  update(dt: number): void {
    // Never quite still: with something in the hopper the wind comes up by itself after a while.
    if (this.wind.jobs.length && this.spin < 0.6 && this.is.rng.next() < dt / 7) this.gust(null);
    this.spin = damp(this.spin, 0.3, 0.14, dt);
    this.turning = damp(this.turning, this.spin, 1.6, dt);
    this.flow = damp(this.flow, this.water.jobs.length ? 1.9 : 0.6, 1.4, dt);
    this.wheel.rotation.x += dt * this.flow;
    this.sails.rotation.z -= dt * this.turning * 1.25;
    this.work(this.water, 1, dt);
    this.work(this.wind, this.spin > 0.55 ? 1.5 : 0, dt);
    this.bake(dt);
    this.burst(dt);
  }

  private far = 0;
  /** A coloured sack that is kicked hard enough bursts: a cloud of colour over grass and sheep. */
  private burst(dt: number): void {
    if ((this.far += dt) < 0.12) return;
    this.far = 0;
    const { is } = this, farm = farmOf(is);
    for (let i = 0; i < farm.goods.all.length; i++) {
      const c = farm.goods.all[i]!, b = c.body;
      if (c.kind !== 'sack' || !c.hex || c.where !== 'free' || c.age < 1.4 || Math.hypot(b.vx, b.vz) < 3.6) continue;
      farm.goods.gone(c);
      is.sound.play('pop', { x: b.x, z: b.z, pitch: 0.5 });
      is.fx.burst('dot', b.x, b.y + 0.3, b.z, { n: 26, color: [c.hex, 0xffffff], size: 0.6, out: 3.6, up: 2, fall: 0.05, life: 1.6 });
      for (let k = 0; k < 7; k++) is.dye.dab(b.x + Math.sin(k) * (k ? 1.6 : 0), b.z + Math.cos(k) * (k ? 1.6 : 0), 1.3, c.hex, 0.6);
      farm.flock.shower(b.x, b.z, 3.4, c.hex, null);
      return;
    }
  }

  private shakeHopper(i: number, h: Hopper): void {
    o.position.set(h.x, h.y, h.z);
    o.rotation.z = Math.sin(this.is.time * 22) * h.shake * 0.05;
    o.updateMatrix();
    this.hoppers.setMatrixAt(i, o.matrix);
    this.hoppers.instanceMatrix.needsUpdate = true;
  }
  draw(): void {
    this.shakeHopper(0, this.water);
    this.shakeHopper(1, this.wind);
    this.hoppers.visible = inView(this.is, this.water.x, this.water.z, 2) || inView(this.is, this.wind.x, this.wind.z, 2);
    this.wheel.visible = inView(this.is, this.wheel.position.x, this.wheel.position.z, 3);
    this.sails.visible = inView(this.is, this.sails.position.x, this.sails.position.z, 6);
  }
  state(): unknown { return { spin: +this.spin.toFixed(2), water: this.water.jobs.length, wind: this.wind.jobs.length, ground: this.ground, baked: this.baked, pot: this.pot.length }; }
}

export const installMills: InstallToy = (is) => {
  const m = (farmOf(is).mills = new Mills(is));
  return { id: 'mills', update: (dt) => m.update(dt), draw: () => m.draw(), state: () => m.state() };
};

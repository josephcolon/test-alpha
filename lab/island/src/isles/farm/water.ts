/**
 * Water for the field, three ways. She has a small cloud for a friend: it follows her, rains where
 * she stands, and drinks from the river when it is empty. The truck fills its bed by wading and
 * sprays. The third way is a ditch from the creek; that is the soft ground's own water (crops.ts
 * looks for it). Whoever carries a colour makes coloured rain.
 */
import { Group, Mesh } from 'three';
import { clamp, damp } from '../../core/math.ts';
import { SAND } from '../../world/land.ts';
import { SandField } from '../../world/sand.ts';
import type { Who } from '../../core/types.ts';
import type { InstallToy, Island } from '../../island.ts';
import { DYES } from '../../render/palette.ts';
import { Builder, instances, toyMat } from '../../render/toy.ts';
import { aboard, inView, ink } from '../../toys/build/shared.ts';
import { addIcon } from '../../ui/icons.ts';
import { farmOf } from './hub.ts';
import { riverX } from './land.ts';
import { Color, Object3D } from 'three';

const HOME = { x: 7.4, z: 3.8 }, HIGH = 4.7, WET = 2.6;
const o = new Object3D(), c = new Color(), spot = { x: 0, z: 0 }, BLUE = 0x9fdcf7;

addIcon('cloud', '<path d="M16 44a12 12 0 0 1 0-24 17 17 0 0 1 32-2 13 13 0 0 1 0 26z" fill="#fff"/><path d="M16 44a12 12 0 0 1-10-8c10 4 40 5 54-2-2 6-7 10-12 10z" fill="#cfe8f7"/><circle cx="25" cy="29" r="3" fill="#4a4060"/><circle cx="40" cy="29" r="3" fill="#4a4060"/><path d="M28 35c3 3 6 3 9 0" stroke="#4a4060" stroke-width="2.500" fill="none" stroke-linecap="round"/>');
addIcon('rain', '<path d="M16 34a11 11 0 0 1 0-22 16 16 0 0 1 31-1 12 12 0 0 1 0 23z" fill="#fff"/><g fill="#5fbdf0"><path d="M18 40c4 6 5 8 5 11a5 5 0 0 1-10 0c0-3 1-5 5-11zM33 44c4 6 5 8 5 11a5 5 0 0 1-10 0c0-3 1-5 5-11zM48 40c4 6 5 8 5 11a5 5 0 0 1-10 0c0-3 1-5 5-11z"/></g>');
addIcon('spray', '<path d="M4 44h24v14H4z" fill="#ff8a7a"/><circle cx="12" cy="58" r="5" fill="#5b5470"/><path d="M26 42C30 18 46 12 58 30" stroke="#7cc8ee" stroke-width="8" fill="none" stroke-linecap="round"/><g fill="#5fbdf0"><circle cx="50" cy="42" r="4"/><circle cx="59" cy="42" r="4"/><circle cx="54" cy="53" r="4"/></g>');

function cloudModel(): Builder {
  const b = new Builder();
  for (const [x, y, z, r] of [[0, 0, 0, 0.85], [-0.85, -0.12, 0, 0.62], [0.88, -0.1, 0, 0.66], [-0.4, 0.42, -0.1, 0.62], [0.42, 0.5, -0.12, 0.66], [0, -0.18, 0.4, 0.6]] as const) b.ball(r, 0xffffff, { at: [x, y, z], scale: [1, 0.86, 0.9], seg: 11 });
  for (const s of [-1, 1]) b.ball(0.11, 0x4a4060, { at: [s * 0.27, 0.04, 0.97], scale: [0.85, 1.15, 0.5], seg: 7, pat: 'fixed' }).ball(0.12, 0xffb7c4, { at: [s * 0.52, -0.16, 0.85], scale: [1, 0.6, 0.5], seg: 6, pat: 'fixed' });
  return b;
}

export class Water {
  /** Where the cloud is, whom it follows, how much it holds (0..1). */
  x = HOME.x; z = HOME.z; y = HIGH; owner: Who | null = null; full = 1;
  private readonly cloud = instances(cloudModel().build(), 1, toyMat, false);
  private rainT = 0; private drip = 0; private idle = 0; private thirst = false; private sip = 0; private hue = 0xffffff; private far = 0;
  /** How much the truck carries, and what shows it. */
  tank = 0;
  private readonly pool: Mesh;
  private sprayT = 0; private squirt = 0; private gulp = 0;
  private readonly bow = new Group(); private bowT = 0; private rained = 0;
  private readonly is: Island;

  constructor(is: Island) {
    this.is = is;
    this.cloud.count = 1;
    is.scene.add(this.cloud);
    this.pool = new Mesh(new Builder().box(1.25, 0.16, 1.5, 0.06, 0x7ccdf2, { at: [0, 0.2, -0.02] }).ball(0.16, 0xffffff, { at: [-0.3, 0.28, 0.3], scale: [1.3, 0.2, 0.7], seg: 7 }).build().geometry, toyMat);
    this.pool.visible = false;
    is.heroes.truck.slot.bed!.add(this.pool);
    const arc = new Builder();
    DYES.forEach((d, i) => arc.ring(6.2 - i * 0.36, 0.19, [DYES[0], DYES[1], DYES[2], DYES[3], DYES[4], DYES[5]][i]!.hex, { seg: 26, arc: Math.PI, scale: [1, 0.86, 1] }));
    this.bow.add(arc.mesh(toyMat, false));
    this.bow.visible = false;
    is.scene.add(this.bow);
    this.verbs();
  }

  private verbs(): void {
    const { is } = this, U = is.heroes.unicorn, T = is.heroes.truck;
    const call = (): void => {
      this.owner = 'unicorn';
      this.idle = 0;
      is.sound.play('sparkle', { x: this.x, z: this.z });
      is.fx.burst('heart', this.x, this.y + 1, this.z, { n: 4, color: 0xff9fc4, size: 0.2, up: 1.4, out: 0.9, fall: 0, life: 1 });
    };
    const ask = { icon: 'cloud', can: (): boolean => this.owner === null, run: call };
    this.thing = is.interact.add({ id: 'cloud', x: this.x, y: this.y, z: this.z, size: 1.4, reach: 4.2, rank: 1.15, acts: { unicorn: ask } });
    is.interact.addVerb({
      id: 'rain', who: 'unicorn', rank: 1.12, icon: 'rain', can: () => this.owner === 'unicorn' && !aboard.unicorn && !this.thirst && Math.hypot(this.x - U.pos.x, this.z - U.pos.z) < 5,
      run: () => { this.rainT = 1.5; this.idle = 0; U.jolt(-1); },
      held: () => { this.rainT = Math.max(this.rainT, 0.25); },
    });
    is.interact.addVerb({
      id: 'spray', who: 'truck', rank: 1.12, icon: 'spray', can: () => this.tank > 0.04 && !aboard.truck && !T.wading,
      run: () => { this.sprayT = 1.3; T.jolt(1); },
      held: () => { this.sprayT = Math.max(this.sprayT, 0.2); },
    });
    is.sound.define('shower', (k, t, g) => { k.hiss(t, 0.5, 0.06 * g.gain, 3200 * g.pitch, 0.5, 2300); });
  }
  private thing!: import('../../play/interact.ts').Thing;

  /** Rain stays standing in every hollow that is deep enough: a pond, a mud bath. */
  pour(x: number, z: number, r: number): void {
    const S = this.is.sand, c = SAND.cell, wide = Math.round((SAND.x1 - SAND.x0) / c) + 1;
    if (!SandField.inside(x - r, z - r) || !SandField.inside(x + r, z + r)) return;
    for (let j = Math.floor((z - r - SAND.z0) / c); j <= (z + r - SAND.z0) / c; j++) for (let i = Math.floor((x - r - SAND.x0) / c); i <= (x + r - SAND.x0) / c; i++) {
      const n = j * wide + i, hole = -S.h[n]!;
      if (hole > S.w[n]!) S.w[n] = Math.min(hole, S.w[n]! + 0.07);
    }
    S.waterDirty = true;
  }

  /** Everything that likes a shower gets one: plants, sheep, flowers, friends. */
  private wetting(x: number, z: number, r: number, sec: number, who: Who): void {
    const { is } = this, farm = farmOf(is), hex = ink[who].left > 0 ? ink[who].hex : 0;
    farm.crops.water(x, z, r, sec, who);
    this.pour(x, z, r);
    farm.flock.shower(x, z, r, hex, who);
    if (hex) { is.dye.dab(x + is.rng.range(-r, r) * 0.7, z + is.rng.range(-r, r) * 0.7, 0.8, hex, 0.4); ink[who].left = Math.max(0, ink[who].left - sec * 4); }
    for (const f of is.folk.friends) if (Math.hypot(f.x - x, f.z - z) < r && !f.on) { f.hop(1); f.say(1.3); }
    is.events.emit('farm', { what: 'rain', kind: '', who, hex, x, z });
  }

  private rain(dt: number): void {
    const { is } = this;
    this.rainT -= dt;
    this.full = Math.max(0, this.full - dt / 11);
    this.rained += dt;
    this.idle = 0;
    const gy = is.ground.height(this.x, this.z), hex = ink.unicorn.left > 0 ? ink.unicorn.hex : BLUE;
    this.drip += dt;
    if (this.drip > 0.055) {
      this.drip = 0;
      const a = is.rng.range(0, 6.28), d = Math.sqrt(is.rng.next()) * 1.7;
      is.fx.burst('drop', this.x + Math.cos(a) * d, this.y - 0.5, this.z + Math.sin(a) * d, { n: 3, color: [hex, hex, 0xffffff], size: 0.2, out: 0.1, up: -3, fall: 0.9, life: 0.85, spread: 0.7 });
      if (is.rng.next() < 0.3) is.fx.burst('ring', this.x + Math.cos(a) * d, gy + 0.08, this.z + Math.sin(a) * d, { n: 1, size: 0.5, life: 0.6, color: hex });
    }
    this.far += dt;
    if (this.far > 0.3) { this.far = 0; this.wetting(this.x, this.z, WET, 0.3, 'unicorn'); is.sound.play('shower', { x: this.x, z: this.z, pitch: is.rng.range(0.9, 1.15) }); }
    if (this.full <= 0) { this.thirst = true; this.rainT = 0; }
    if (this.rained > 3.2 && this.bowT <= 0) this.rainbow();
  }

  /** Rain and sun: a rainbow stands over the field for a while. */
  private rainbow(): void {
    if (this.is.day.night > 0.3) return;
    this.rained = 0;
    this.bowT = 11;
    this.bow.position.set(this.x, this.is.ground.height(this.x, this.z) - 0.4, this.z - 3.4);
    this.is.sound.play('chime', { x: this.x, z: this.z, gain: 0.7 });
  }

  /** What the truck sucked up comes out in a high arc in front of it. */
  private hose(dt: number): void {
    const { is } = this, T = is.heroes.truck, hex = ink.truck.left > 0 ? ink.truck.hex : BLUE;
    this.sprayT -= dt;
    this.tank = Math.max(0, this.tank - dt / 9);
    this.squirt += dt;
    if (this.squirt > 0.04) {
      this.squirt = 0;
      const k = is.rng.range(0, 1), d = 1.2 + k * 3.2;
      is.fx.burst('drop', T.pos.x + T.fx * d, T.pos.y + 1.9 + Math.sin(k * Math.PI * 0.8) * 1.3 - k * 0.6, T.pos.z + T.fz * d, { n: 2, color: [hex, 0xffffff], size: 0.15, out: 0.9, up: 0.4, fall: 1, life: 0.55, spread: 0.3 });
    }
    this.gulp += dt;
    if (this.gulp > 0.3) { this.gulp = 0; T.ahead(3.9, spot); this.wetting(spot.x, spot.z, 2.1, 0.3, 'truck'); is.sound.play('shower', { x: spot.x, z: spot.z, pitch: 0.8 }); }
  }

  update(dt: number): void {
    const { is } = this, U = is.heroes.unicorn, T = is.heroes.truck;
    // ---- The cloud ----
    let tx = HOME.x, tz = HOME.z, ty = HIGH, quick = 1.1;
    if (this.thirst) {
      // It knows the way to the river, and is back before anybody misses it.
      const rz = clamp(this.z, -8, 10);
      tx = riverX(rz);
      tz = rz;
      ty = 2.1;
      quick = 2.2;
      if (Math.hypot(this.x - tx, this.z - tz) < 1.2) {
        this.full = Math.min(1, this.full + dt / 1.6);
        if ((this.sip -= dt) <= 0) { this.sip = 0.16; is.fx.burst('drop', this.x, 0.3, this.z, { n: 2, color: [BLUE, 0xffffff], size: 0.14, out: 0.5, up: 3.4, fall: 0.5, life: 0.6 }); is.ripples.poke(this.x, this.z, -0.05, 1); }
        if (this.full >= 1) { this.thirst = false; is.sound.play('pop', { x: this.x, z: this.z, pitch: 0.7 }); }
      }
    } else if (this.owner) {
      tx = U.pos.x + U.fx * 0.9;
      tz = U.pos.z + U.fz * 0.9 - 0.4;
      ty = U.pos.y + HIGH;
      quick = 2.6;
      if ((this.idle += dt) > 26) { this.owner = null; this.thirst = this.full < 0.9; }
    }
    this.x = damp(this.x, tx + Math.sin(is.time * 0.7) * 0.25, quick, dt);
    this.z = damp(this.z, tz, quick, dt);
    this.y = damp(this.y, ty + Math.sin(is.time * 1.3) * 0.14, 2, dt);
    this.thing.x = this.x;
    this.thing.z = this.z;
    this.thing.y = this.y;
    if (this.rainT > 0 && this.owner && !this.thirst) this.rain(dt); else this.rained = Math.max(0, this.rained - dt * 0.2);
    this.hue = this.owner && ink.unicorn.left > 0 ? ink.unicorn.hex : 0xffffff;
    // ---- The truck's tank ----
    const free = !farmOf(is).goods.carried.truck.length && !T.part.load?.visible;
    if (T.wading && T.depth > 0.2 && free && this.tank < 1 && !aboard.truck) {
      const was = this.tank;
      this.tank = Math.min(1, this.tank + dt / 1.8);
      if (((was * 5) | 0) !== ((this.tank * 5) | 0)) { is.sound.play('plip', { x: T.pos.x, z: T.pos.z, pitch: 0.7 + this.tank }); is.fx.burst('drop', T.pos.x - T.fx, T.pos.y + 1.6, T.pos.z - T.fz, { n: 4, color: BLUE, size: 0.13, out: 0.8, up: 1.6, fall: 0.8, life: 0.5 }); }
    }
    if (!free) this.tank = 0;
    if (this.sprayT > 0 && this.tank > 0) this.hose(dt);
    this.pool.visible = this.tank > 0.03;
    this.pool.scale.y = 0.35 + this.tank * 2.2;
    // ---- The rainbow ----
    if (this.bowT > 0) this.bowT -= dt;
  }

  draw(): void {
    const { is } = this, k = 0.55 + this.full * 0.5 + (this.rainT > 0 ? Math.sin(is.time * 13) * 0.03 : 0);
    this.cloud.visible = inView(is, this.x, this.z, 5);
    if (this.cloud.visible) {
      o.position.set(this.x, this.y, this.z);
      o.rotation.set(0, Math.sin(is.time * 0.5) * 0.12, 0);
      o.scale.set(k, k * (0.96 + Math.sin(is.time * 1.9) * 0.03), k);
      o.updateMatrix();
      this.cloud.setMatrixAt(0, o.matrix);
      this.cloud.setColorAt(0, c.set(0xffffff).lerp(TINT.set(this.hue), 0.55));
      this.cloud.instanceMatrix.needsUpdate = true;
      this.cloud.instanceColor!.needsUpdate = true;
    }
    const up = clamp(Math.min(11 - this.bowT, this.bowT) / 1.3, 0, 1);
    this.bow.visible = this.bowT > 0 && up > 0.01;
    this.bow.scale.set(1, Math.max(0.01, up * up * (3 - 2 * up)), 1);
  }

  state(): unknown {
    return { owner: this.owner, full: +this.full.toFixed(2), tank: +this.tank.toFixed(2), thirst: this.thirst, rainbow: this.bowT > 0, x: +this.x.toFixed(1), z: +this.z.toFixed(1) };
  }
}
const TINT = new Color();

export const installWater: InstallToy = (is) => {
  const w = (farmOf(is).water = new Water(is));
  return { id: 'water', update: (dt) => w.update(dt), draw: () => w.draw(), state: () => w.state() };
};

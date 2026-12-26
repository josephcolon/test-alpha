/**
 * The car wash: a short lane with rollers on both sides. Driving through takes off mud and the paint on
 * the tyres and leaves a coat of foam. Standing inside, the button scrubs: every scrub takes one of
 * the colours off that somebody has painted on the hero.
 */
import { Mesh } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { damp } from '../../core/math.ts';
import { WHO, type Who } from '../../core/types.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, toyMat } from '../../render/toy.ts';
import type { Paintable } from '../../world/paintable.ts';
import { stop } from './models.ts';
import { rails } from './rails.ts';
import type { City, Part } from './city.ts';

export const WASH = { x: 5.2, z: 6.6, long: 5.2 } as const;
const SKINS: Record<Who, readonly string[]> = { truck: ['truck:cab', 'truck:bed', 'truck:scoop'], unicorn: ['unicorn:torso', 'unicorn:head', 'unicorn:tail', 'unicorn:legs'] };
const SUDS = [0xffffff, 0xffd0e2, 0xcfeaff, 0xfff0b8, 0xdccffa] as const;

export class Wash implements Part {
  readonly root: Mesh;
  private readonly city: City;
  private readonly at: [number, number][] = [];
  private spin = 0;
  private speed = 0;
  private tick = 0;
  private readonly inside: Record<Who, number> = { truck: 0, unicorn: 0 };
  private hue = 0;
  private scrubs = 0;
  private washed = 0;
  private readonly y: number;

  constructor(city: City) {
    this.city = city;
    const { is } = city, y = (this.y = is.ground.height(WASH.x, WASH.z)), b = new Builder(), L = WASH.long / 2;
    b.box(WASH.long + 1.4, 0.12, 3.5, 0.05, 0xd9eef8, { at: [0, 0.03, 0] });
    for (let i = 0; i < 5; i++) b.box(0.3, 0.05, 2.6, 0.02, 0xa9d8ee, { at: [(i - 2) * 1.15, 0.1, 0] });
    // Three arches one can see through from above.
    for (const [i, x] of [-L, 0, L].entries()) {
      const col = [PAL.pink, PAL.sky, PAL.mint][i]!;
      for (const z of [-1.95, 1.95]) b.tube(0.2, 0.24, 3.5, col, { at: [x, 1.75, z], seg: 10 });
      b.pill(0.2, 3.9, col, { at: [x, 3.5, 0], rot: [Math.PI / 2, 0, 0], seg: 10 });
      for (let k = 0; k < 5; k++) b.ball(0.2, 0xffffff, { at: [x, 3.75 + (k % 2) * 0.12, (k - 2) * 0.8], seg: 8 });
      for (const z of [-1.95, 1.95]) is.ground.addCollider({ id: 'wash', x: WASH.x + x, z: WASH.z + z, r: 0.3, top: 3 });
    }
    // A bar of soap with a face on top of the middle arch.
    b.box(1.5, 0.8, 1, 0.34, PAL.pink, { at: [0, 4.3, 0.1], seg: 2 }).eye(0.14, [-0.28, 4.4, 0.62]).eye(0.14, [0.28, 4.4, 0.62]).pill(0.05, 0.22, 0xffffff, { at: [0, 4.14, 0.6], rot: [0, 0, Math.PI / 2], seg: 6 });
    // The short cut of the tram comes on the same day, in the same mesh.
    const track = rails(new Builder(), ['down', 'up'], is.ground);
    stop(track, 0, 0x7fd0a2, [11.6, is.ground.height(11.6, -1.9), -1.9]);
    const root = new Mesh(mergeGeometries([b.build().geometry, track.build().geometry.translate(-WASH.x, -y, -WASH.z)]), toyMat);
    root.receiveShadow = true;
    root.position.set(WASH.x, y, WASH.z);
    is.scene.add(root);
    this.root = root;
    for (const x of [-L / 2, L / 2]) for (const z of [-1.75, 1.75]) this.at.push([WASH.x + x, WASH.z + z]);
    is.ground.collidersChanged();

    const scrub = { icon: 'soap', run: (w: Who) => { if (this.inside[w] > 0) this.scrub(w); else this.through(w); } };
    is.interact.add({ id: 'wash', x: WASH.x, y: y + 1.6, z: WASH.z, size: 2, reach: 3.7, rank: 1.75, acts: { truck: scrub, unicorn: scrub } });
  }

  /** Drive in at the nearer end and out at the other. */
  through(w: Who): void {
    const { is } = this.city, h = is.heroes[w], side = h.pos.x < WASH.x ? -1 : 1;
    is.folk.stay(w, 14);
    h.goTo(WASH.x + side * 4.2, WASH.z, { stop: 0.7, then: () => h.goTo(WASH.x, WASH.z, { stop: 0.4, then: () => {
      this.scrub(w);
      is.tasks.after(1.6, () => { if (!h.going && !h.busy) h.goTo(WASH.x - side * 5, WASH.z, { stop: 0.6 }); });
    } }) });
  }

  private scrub(w: Who): void {
    const { is, mud } = this.city, h = is.heroes[w];
    this.scrubs++;
    this.hue = (this.hue + 1) % SUDS.length;
    this.speed = 9;
    h.jolt(0, 0, 1.6);
    mud.rinse(w, 0.5, true);
    is.sound.play('squelch', { x: WASH.x, z: WASH.z, pitch: 1.5 });
    for (let i = 0; i < 2; i++) is.fx.burst('dot', h.pos.x, h.pos.y + 1 + i, h.pos.z, { n: 8, color: [0xffffff, SUDS[this.hue]!, 0xd9f2fb], size: 0.36, out: 2.4, up: 1.8, fall: 0.1, life: 1.3, spread: 0.9 });
    // One coat of paint less, the last part first.
    for (const id of SKINS[w]) {
      const o = is.paint.get(id), part = o ? Object.keys(o.coats).pop() : undefined;
      if (!o || part === undefined) continue;
      delete o.coats[part];
      o.run(h.pos, 0.9);
      this.keep(o);
      break;
    }
  }

  private keep(o: Paintable): void {
    const { global } = this.city.is, all = global.record<unknown>('coats');
    all[o.id] = { awake: o.awake, coats: o.coats };
    global.set('coats', all);
  }

  update(dt: number): void {
    const { is, mud } = this.city;
    this.tick -= dt;
    let busy = false;
    for (let i = 0; i < 2; i++) {
      const w = WHO[i]!, h = is.heroes[w], on = !h.carried && Math.abs(h.pos.x - WASH.x) < WASH.long / 2 + 0.6 && Math.abs(h.pos.z - WASH.z) < 1.5;
      if (on) {
        busy = true;
        this.inside[w] += dt;
        mud.rinse(w, dt * 0.55, true);
        if (this.tick <= 0) {
          is.fx.burst('dot', h.pos.x, h.pos.y + 1.6, h.pos.z, { n: 4, color: [0xffffff, SUDS[this.hue]!], size: 0.3, out: 1.8, up: 1.4, fall: 0.15, life: 1, spread: 1 });
          is.fx.burst('drop', h.pos.x, this.y + 3.3, h.pos.z, { n: 5, color: [0xffffff, 0xb8f0f6], size: 0.13, out: 0.8, up: 0.2, fall: 1, life: 0.7, spread: 1.1 });
        }
      } else {
        if (this.inside[w] > 0.5) { mud.lather(w, SUDS[this.hue]!); this.washed++; is.sound.play('chime', { x: WASH.x, z: WASH.z, gain: 0.5 }); is.events.emit('city:washed', { who: w }); }
        this.inside[w] = 0;
      }
    }
    if (this.tick <= 0) { this.tick = 0.24; if (busy) is.sound.play('jet', { x: WASH.x, z: WASH.z }); }
    this.speed = damp(this.speed, busy ? 5.5 : 0.25, 2.5, dt);
    this.spin += this.speed * dt;
  }

  draw(): void {
    for (let i = -1; i < 2; i++) this.city.casters.put(0, WASH.x + (i * WASH.long) / 2, this.y + 3.5, WASH.z, 0.4, 0.4, 4.2);
    // Four turning brushes, soft and square, each of five slices.
    const { boxes } = this.city;
    for (let i = 0; i < 4; i++) {
      const o = this.at[i]!, a = i % 2 ? this.spin : -this.spin;
      for (let k = 0; k < 5; k++) boxes.put(k % 2 ? 0x9fd9f5 : 0xffb3cf, o[0], this.y + 0.42 + k * 0.48, o[1], 0.74, 0.4, 0.74, a + k * 0.5);
    }
  }

  state(): unknown {
    return { scrubs: this.scrubs, washed: this.washed, inside: { ...this.inside } };
  }
}

declare module '../../core/events.ts' {
  interface IslandEvents {
    'city:washed': { who: Who };
  }
}

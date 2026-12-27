/**
 * The building box for scenery. An isle's build() makes one Kit, puts houses, trees, lamps and
 * meadows with it, and returns kit.finish().
 *
 * It takes care of what is easy to forget: colliders, one merged shadow stand-in for everything
 * that never moves (one draw call), lamplight at dusk, colours a child can change, leaves that fall
 * when something is bumped, and plants that stay clear of roads and named places.
 */
import { fixed } from '../render/bake.ts';
import { Color, Group, Mesh, type MeshStandardMaterial } from 'three';
import type { Rng } from '../core/rng.ts';
import type { BuildSite } from '../isles/types.ts';
import { clamp } from '../core/math.ts';
import type { Body } from '../play/physics.ts';
import { Builder, bigMat, leafMat, shadeMesh, toyMat, type Model, type V3 } from '../render/toy.ts';
import type { Building } from './buildings.ts';
import { PLACES, SAND, baseGrass, basePath, sampleBase } from './land.ts';
import { boat as boatModel, house as houseModel, lamp as lampModel } from './models.ts';
import type { Paintable } from './paintable.ts';
import { bush, flower, leafy, palm, pine, plantShade, rock, tuft } from './plants.ts';
import { Scatter } from './scatter.ts';

export interface Boat { body: Body; paint: Paintable; root: Group }

/** What stands on the isle that is open. */
export interface Scenery {
  /** Round trees, pines, palms. */
  trees: Scatter[];
  flowers: Scatter;
  tufts: Scatter;
  bushes: Scatter;
  rocks: Scatter;
  lamps: Scatter;
  houses: Paintable[];
  boats: Boat[];
  /** Every batch of plants and posts, for culling. */
  batches: Scatter[];
  /** Batches that are left out while the camera is far away. */
  small: Scatter[];
  /** Somebody called or jumped here: petals, leaves, animals answer. */
  greet(x: number, z: number): void;
  update(dt: number, t: number, night: number): void;
}

/** Tells that something was bumped: leaves or sparks fly and it makes its sound. */
export type Shake = (kind: string, x: number, y: number, z: number, force: number) => void;

export interface Capacity { round?: number; pine?: number; palm?: number; flowers?: number; tufts?: number; bushes?: number; rocks?: number; lamps?: number }

export interface HouseSpec extends Place { wall: number; roof: number; door: number; /** 0 a home, 1 a shop with an awning. */ kind?: number }
export interface Place { x: number; z: number; yaw?: number; /** Still waiting for its colours. */ grey?: boolean }

export interface BlockSpec extends Place {
  id: string;
  model: Model;
  /** Footprint and height: colliders and the shadow come from it. */
  w: number;
  d: number;
  h: number;
  /** Parts that take paint, in the order a brush reaches them. None: it cannot be painted. */
  parts?: readonly string[];
  /** Lamplight on the ground in front of it at dusk. */
  glow?: boolean;
  material?: MeshStandardMaterial;
  /** Own shadow stand-in, in the coordinates of the model; a plain box otherwise. */
  shade?: (b: Builder, at: (x: number, y: number, z: number) => V3, yaw: number) => void;
  /** Leave the front open, for a building with a drive-in door. */
  open?: boolean;
}

const PETALS = [0xff9fc4, 0xffb35e, 0xffe066, 0x9fd6ff, 0xc9a8ff, 0xffffff];
const TREES = ['leafy', 'pine', 'palm'] as const;

export class Kit {
  readonly is: BuildSite;
  readonly rng: Rng;
  /** Everything that never moves hangs in here. */
  readonly still = new Group();
  /** Shadow stand-ins of everything that never moves. Add your own pieces to it. */
  readonly shade = new Builder();
  readonly trees: Scatter[];
  readonly flowers: Scatter;
  readonly tufts: Scatter;
  readonly bushes: Scatter;
  readonly rocks: Scatter;
  readonly lamps: Scatter;
  readonly houses: Paintable[] = [];
  readonly boats: Boat[] = [];
  private readonly limit: Required<Capacity>;
  private readonly kept: (readonly [number, number, number])[] = [];
  private readonly squashed: { m: Mesh; t: number; f: number }[] = [];
  private readonly leafColours: Record<string, readonly number[]>;

  constructor(is: BuildSite, capacity: Capacity = {}) {
    this.is = is;
    this.rng = is.rng;
    const c = (this.limit = { round: 26, pine: 26, palm: 12, flowers: 170, tufts: 240, bushes: 40, rocks: 26, lamps: 14, ...capacity });
    const l = is.look.leaves;
    this.leafColours = {
      tree: [l.round[2], l.round[1]], pine: [l.pine[2], l.pine[0]], palm: [0x74cb82, 0xd9b27e], bush: [l.bush[2], l.bush[0]],
      house: [0xfff6e4, 0xffe3c2], lamp: [0xffe6a0],
    };
    const batch = (name: string, model: Model, max: number, mat = leafMat): Scatter => {
      const s = new Scatter(model, Math.max(1, max), mat, false);
      s.mesh.name = name;
      is.scene.add(s.mesh);
      return s;
    };
    is.scene.add(this.still);
    this.trees = [batch('leafy', leafy(...l.round), c.round), batch('pine', pine(...l.pine), c.pine), batch('palm', palm(), c.palm)];
    this.flowers = batch('flowers', flower(), c.flowers);
    this.tufts = batch('tufts', tuft(l.tuft[1]), c.tufts);
    this.bushes = batch('bushes', bush(...l.bush), c.bushes);
    this.rocks = batch('rocks', rock(), c.rocks, toyMat);
    this.lamps = batch('lamps', lampModel(), c.lamps, toyMat);
  }

  // ---- Answers ----

  /** Leaves or sparks and a sound, where something was bumped. */
  readonly shake: Shake = (kind, x, y, z, f) => {
    const soft = kind !== 'house' && kind !== 'lamp';
    this.is.fx.burst(soft ? 'petal' : 'star', x, y, z, {
      n: 5 + Math.round(f), color: this.leafColours[kind] ?? 0xffffff, size: soft ? 0.15 : 0.12, out: 1.7, up: 1.4, fall: soft ? 0.16 : 0.4, life: 1.2, spread: 0.7,
    });
    this.is.sound.play(soft ? 'rustle' : 'knock', { x, z, gain: clamp(f / 5, 0.3, 1) });
  };

  /** A building that was bumped wobbles like jelly. */
  readonly squash = (m: Mesh, f: number): void => {
    for (const s of this.squashed) if (s.m === m) { s.t = 0; return; }
    this.squashed.push({ m, t: 0, f: Math.min(1, f / 7) });
  };

  // ---- Room ----

  /** No named place of the isle within r. */
  roomy(x: number, z: number, r: number): boolean {
    for (const k in PLACES) if (Math.hypot(PLACES[k]!.x - x, PLACES[k]!.z - z) < r) return false;
    return true;
  }

  /** Room for what comes later or is built elsewhere: x, z, radius. Nothing is scattered there. */
  reserve(...spots: readonly (readonly [number, number, number])[]): void { this.kept.push(...spots); }

  /** Nothing solid within r, and nobody has reserved the spot. */
  free(x: number, z: number, r: number): boolean {
    for (const [kx, kz, kr] of this.kept) if (Math.hypot(kx - x, kz - z) < kr + r) return false;
    for (const c of this.is.ground.colliders) if (Math.hypot(c.x - x, c.z - z) < c.r + r) return false;
    return true;
  }

  // ---- Buildings ----

  /** The little house of the seaside: walls, roof, door and awning can be painted. */
  house(id: string, s: HouseSpec): Paintable {
    const { still, shade, is } = this, yaw = s.yaw ?? 0, kind = s.kind ?? 0, model = houseModel(s.wall, s.roof, s.door, kind);
    const m = new Mesh(model.geometry, bigMat), y = is.ground.height(s.x, s.z) - 0.02;
    m.receiveShadow = true;
    m.position.set(s.x, y, s.z);
    m.rotation.y = yaw;
    still.add(m);
    const slope = Math.atan2(1.15, 1.55), at = (lx: number, ly: number): V3 => [s.x + Math.cos(yaw) * lx, y + ly, s.z - Math.sin(yaw) * lx];
    shade.crate(3.2, 1.8, 2.7, { at: at(0, 1), rot: [0, yaw, 0] });
    for (const k of [-1, 1]) shade.crate(2.5, 0.26, 3.3, { at: at(k * 0.9, 2.52), rot: [0, yaw, -k * slope] });
    shade.crate(0.5, 1, 0.5, { at: at(-0.85, 3) });
    for (const k of [-0.75, 0.75]) is.ground.addCollider({
      id, x: s.x + Math.cos(yaw) * k, z: s.z - Math.sin(yaw) * k, r: 1.55, top: 3,
      onBump: (_w, _x, _z, f) => { this.squash(m, f); this.shake('house', s.x, y + 3, s.z, f); },
    });
    is.fx.addLight(s.x + Math.sin(yaw) * 1.8, y + 0.12, s.z + Math.cos(yaw) * 2.4, 2.6, 0xff9440, true, 0.55);
    const p = is.paint.add({ id, mesh: m, model, parts: kind === 1 ? ['walls', 'roof', 'awning', 'door'] : ['walls', 'roof', 'door'], grey: s.grey ?? false, reach: 4.3 });
    this.houses.push(p);
    return p;
  }

  /** Any other building or big thing, from your own model (its foot at y 0, its front towards +z). */
  block(s: BlockSpec): { mesh: Mesh; paint: Paintable | null; y: number } {
    const { is } = this, yaw = s.yaw ?? 0, y = is.ground.height(s.x, s.z) - 0.02, m = new Mesh(s.model.geometry, s.material ?? bigMat);
    m.receiveShadow = true;
    m.position.set(s.x, y, s.z);
    m.rotation.y = yaw;
    m.name = s.id;
    this.still.add(m);
    const c = Math.cos(yaw), n = Math.sin(yaw);
    const at = (lx: number, ly: number, lz: number): V3 => [s.x + c * lx + n * lz, y + ly, s.z - n * lx + c * lz];
    if (s.shade) s.shade(this.shade, at, yaw);
    else this.shade.crate(s.w, s.h, s.d, { at: at(0, s.h / 2, 0), rot: [0, yaw, 0] });
    this.wall(s.id, s.x, s.z, yaw, s.w, s.d, s.h, (f) => { this.squash(m, f * 0.7); this.shake('house', s.x, y + s.h, s.z, f); });
    if (s.glow !== false) {
      const [gx, , gz] = at(0, 0, s.d / 2 + 0.9);
      is.fx.addLight(gx, is.ground.height(gx, gz) + 0.12, gz, 2.6, 0xff9440, true, 0.55);
    }
    const paint = s.parts ? is.paint.add({ id: s.id, mesh: m, model: s.model, parts: [...s.parts], grey: s.grey ?? false, reach: Math.max(s.w, s.d) / 2 + 2.6 }) : null;
    return { mesh: m, paint, y };
  }

  /**
   * A model from buildings.ts: paintable, solid, with its lamplight. `front` is where a drive-in
   * door goes: is.door({ id, icon, ...front }).
   */
  building(id: string, b: Building, s: Place): { mesh: Mesh; paint: Paintable; front: { x: number; z: number; facing: number } } {
    const yaw = s.yaw ?? 0, r = this.block({ ...s, id, model: b.model, w: b.w, d: b.d, h: b.h * 0.86, parts: b.parts });
    this.houses.push(r.paint!);
    return { mesh: r.mesh, paint: r.paint!, front: { x: s.x + Math.sin(yaw) * (b.d / 2), z: s.z + Math.cos(yaw) * (b.d / 2), facing: yaw } };
  }

  /** Colliders that fill a turned rectangle w x d with circles. */
  wall(id: string, x: number, z: number, yaw: number, w: number, d: number, top: number, onBump: ((force: number) => void) | null = null): void {
    const long = Math.max(w, d), r = Math.min(w, d) / 2, n = Math.max(1, Math.ceil((long - 2 * r) / (r * 1.1)) + 1);
    for (let i = 0; i < n; i++) {
      const k = n === 1 ? 0 : (i / (n - 1) - 0.5) * (long - 2 * r), lx = w >= d ? k : 0, lz = w >= d ? 0 : k;
      this.is.ground.addCollider({
        id, x: x + Math.cos(yaw) * lx + Math.sin(yaw) * lz, z: z - Math.sin(yaw) * lx + Math.cos(yaw) * lz, r, top,
        onBump: onBump ? (_w, _dx, _dz, f) => onBump(f) : null,
      });
    }
  }

  // ---- Plants and posts ----

  /** 0 a round tree, 1 a pine, 2 a palm. */
  tree(kind: 0 | 1 | 2, x: number, z: number, size = 1): void {
    const { is, rng } = this, y = is.ground.height(x, z), s = this.trees[kind]!, yaw = rng.range(0, 6.28), i = s.add(x, y - 0.05, z, yaw, size);
    s.setTint(i, new Color().setHSL(rng.range(0.2, 0.34), 0.35, rng.range(0.86, 0.95)).getHex());
    plantShade(this.shade, TREES[kind], x, y - 0.05, z, yaw, size);
    is.ground.addCollider({
      id: 'tree', x, z, r: 0.34 * size, top: 3,
      onBump: (_w, dx, dz, f) => { s.shake(i, dx, dz, Math.min(1.6, f / 3.5)); this.shake((['tree', 'pine', 'palm'] as const)[kind], x, y + 2.1 * size, z, f); },
    });
  }

  lamp(x: number, z: number): void {
    const { is, lamps } = this, y = is.ground.height(x, z), i = lamps.add(x, y, z);
    plantShade(this.shade, 'lamp', x, y, z, 0, 1);
    is.ground.addCollider({ id: 'lamp', x, z, r: 0.14, top: 2.4, onBump: (_w, dx, dz, f) => { lamps.shake(i, dx, dz, f / 6); this.shake('lamp', x, y + 2, z, f); } });
    is.fx.addLight(x, y + 2.04, z, 1.3, 0xffb050, false, 0.7);
    is.fx.addLight(x, y + 0.12, z, 3.0, 0xff9440, true, 0.55);
  }

  bush(x: number, z: number, size = 1, yaw = 0): void {
    const { is, bushes } = this, y = is.ground.height(x, z) - 0.04, i = bushes.add(x, y, z, yaw, size);
    plantShade(this.shade, 'bush', x, y, z, yaw, size);
    is.ground.addCollider({ id: 'bush', x, z, r: 0.4, top: 0.8, onBump: (_w, dx, dz, f) => { bushes.shake(i, dx, dz, f / 3); this.shake('bush', x, y + 0.74, z, f); } });
  }

  rock(x: number, z: number, size = 1): void {
    this.rocks.add(x, this.is.ground.land(x, z), z, this.rng.range(0, 6), size);
    this.is.ground.addCollider({ id: 'rock', x, z, r: 0.62 * size, top: 0.6 * size });
  }

  /** Bushes here and there on free turf inside a rectangle. */
  scatterBushes(n: number, x0: number, z0: number, x1: number, z1: number): void {
    const { rng } = this;
    for (let tries = 0, k = 0; tries < 900 && k < n; tries++) {
      const x = rng.range(x0, x1), z = rng.range(z0, z1);
      // Room to drive round it, as with the rocks: five bushes close together once made a pen.
      if (sampleBase(baseGrass, x, z) <= 0.75 || sampleBase(basePath, x, z) >= 0.05 || !this.free(x, z, 2.2) || !this.roomy(x, z, 5)) continue;
      const yaw = rng.range(0, 6);
      this.bush(x, z, rng.range(0.75, 1.15), yaw);
      k++;
    }
  }

  /** Rocks along the shore inside a rectangle, never in the field. */
  scatterRocks(n: number, x0: number, z0: number, x1: number, z1: number, ok: (x: number, z: number) => boolean = () => true): void {
    const { rng, is } = this;
    for (let tries = 0, k = 0; tries < 900 && k < n; tries++) {
      const x = rng.range(x0, x1), z = rng.range(z0, z1), h = is.ground.land(x, z);
      const field = x > SAND.x0 - 1 && x < SAND.x1 + 1 && z > SAND.z0 - 1 && z < SAND.z1 + 1;
      if (h <= -0.5 || h >= 0.75 || field || !ok(x, z)) continue;
      // Room to drive round it: a rock beside a bush would fence off a corner of the beach.
      if (!this.free(x, z, 2.2)) continue;
      const s = rng.range(0.6, 1.25);
      this.rocks.add(x, h, z, rng.range(0, 6), s);
      is.ground.addCollider({ id: 'rock', x, z, r: 0.62 * s, top: 0.6 * s });
      k++;
    }
  }

  /** A round patch of flowers, blooming or still asleep. */
  meadow(mx: number, mz: number, r: number, n: number, awake = false, cols: readonly number[] | null = null): void {
    const { rng, flowers, is } = this, pick = cols ?? [rng.pick(PETALS), rng.pick(PETALS)];
    for (let i = 0; i < n; i++) {
      const a = rng.range(0, 6.28), d = Math.sqrt(rng.next()) * r, x = mx + Math.cos(a) * d, z = mz + Math.sin(a) * d;
      if (sampleBase(baseGrass, x, z) < 0.7 || sampleBase(basePath, x, z) > 0.2 || !this.free(x, z, 0.25) || flowers.count >= this.limit.flowers) continue;
      flowers.add(x, is.ground.height(x, z) - 0.02, z, rng.range(0, 6), rng.range(0.9, 1.35), rng.pick([...pick]), awake);
    }
  }

  /** Grass tufts on all turf inside a rectangle, as many as there is room for. */
  scatterTufts(x0: number, z0: number, x1: number, z1: number): void {
    const { rng, tufts, is } = this;
    for (let n = 0; n < 2400 && tufts.count < this.limit.tufts; n++) {
      const x = rng.range(x0, x1), z = rng.range(z0, z1);
      if (sampleBase(baseGrass, x, z) > 0.62 && sampleBase(basePath, x, z) < 0.1 && this.free(x, z, 0.1)) tufts.add(x, is.ground.height(x, z) - 0.02, z, rng.range(0, 6), rng.range(0.7, 1.25));
    }
  }

  /**
   * A low fence from one point to another: rails that bend round nothing, posts, and colliders that
   * a finger slides along. Keep the ends open (or leave gaps of 3 units): a fence is never a pen.
   */
  fence(x0: number, z0: number, x1: number, z1: number, color = 0xfff6e4): void {
    const { is, still, shade } = this, n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.5)), b = new Builder();
    const yaw = Math.atan2(-(z1 - z0), x1 - x0), long = Math.hypot(x1 - x0, z1 - z0) / n;
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n, y = is.ground.height(x, z);
      b.box(0.2, 0.95, 0.2, 0.07, color, { at: [x, y + 0.4, z], rot: [0, yaw, 0] });
      shade.crate(0.2, 0.9, 0.2, { at: [x, y + 0.45, z] });
      is.ground.addCollider({ id: 'fence', x, z, r: 0.3, top: 0.8 });
      if (i === n) break;
      const mx = x + (x1 - x0) / n / 2, mz = z + (z1 - z0) / n / 2, y2 = is.ground.height(x + (x1 - x0) / n, z + (z1 - z0) / n);
      is.ground.addCollider({ id: 'fence', x: mx, z: mz, r: 0.3, top: 0.8 });
      for (const h of [0.36, 0.7]) b.box(long, 0.13, 0.1, 0.05, color, { at: [mx, (y + y2) / 2 + h, mz], rot: [0, yaw, Math.atan2(y2 - y, long)] });
    }
    still.add(fixed(b.mesh(toyMat, false)));
  }

  /** Loose toys to bump: `kind` from world/toybox.ts or props.define(); ids are kind + number, or `name` + number. */
  loose(kind: string, spots: readonly (readonly [number, number])[], o: { name?: string; tints?: readonly number[]; scale?: number } = {}): void {
    spots.forEach(([x, z], i) => {
      const b = this.is.props.spawn(kind, { id: (o.name ?? kind) + i, x, z, tint: o.tints?.[i % o.tints.length] ?? 0xffffff, scale: o.scale ?? 1 });
      b.yaw = i * 1.1;
    });
  }

  // ---- On the water ----

  /** A little boat on its mooring, a real floating body. */
  boat(id: string, x: number, z: number, yaw: number, hull: number, sail: number | null, grey = false): Boat {
    const { is } = this, model = boatModel(hull, sail), root = new Group(), m = new Mesh(model.geometry, toyMat);
    m.receiveShadow = true;
    m.position.y = -0.12;
    root.add(m);
    is.scene.add(root);
    is.props.stand(root, [0, sail === null ? 0.3 : 0.9, 0], [0.9, sail === null ? 0.5 : 1.4, 1.6]);
    const body = is.physics.add({ id, x, z, y: 0, r: 1.15, shape: 'float', mass: 14, sink: 0.42, moored: true });
    body.yaw = yaw;
    const b = { body, root, paint: is.paint.add({ id, mesh: m, model, parts: sail === null ? ['hull', 'rim'] : ['hull', 'sail', 'rim'], grey, reach: 3.8 }) };
    this.boats.push(b);
    return b;
  }

  // ---- Done ----

  /** Close the box. `more` may bring extra batches, an update and an answer to greetings. */
  finish(more: { batches?: Scatter[]; update?: Scenery['update']; greet?: Scenery['greet'] } = {}): Scenery {
    const { trees, flowers, tufts, bushes, rocks, lamps, houses, boats, still, squashed } = this, extra = more.batches ?? [];
    still.add(fixed(shadeMesh(this.shade)));
    const swaying = [...trees, flowers, bushes, lamps, tufts, rocks];
    return {
      trees, flowers, tufts, bushes, rocks, lamps, houses, boats,
      batches: [...swaying, ...extra],
      small: extra,
      greet: (x, z) => {
        more.greet?.(x, z);
        let n = 0;
        flowers.each(x, z, 5.5, (i) => {
          flowers.shake(i, flowers.x[i]! - x, flowers.z[i]! - z, 0.5);
          if (flowers.awake[i] && n++ < 5) this.shake('flower', flowers.x[i]!, flowers.y[i]! + 0.8, flowers.z[i]!, 1);
        });
        bushes.each(x, z, 5, (i) => bushes.shake(i, bushes.x[i]! - x, bushes.z[i]! - z, 0.35));
        for (const s of trees) s.each(x, z, 6, (i) => s.shake(i, s.x[i]! - x, s.z[i]! - z, 0.12));
      },
      update: (dt, t, night) => {
        for (let i = 0; i < swaying.length; i++) swaying[i]!.update(dt);
        for (let i = squashed.length - 1; i >= 0; i--) {
          const s = squashed[i]!;
          s.t += dt;
          const k = Math.sin(s.t * 16) * Math.exp(-s.t * 5) * 0.06 * s.f;
          s.m.scale.set(1 + k, 1 - k, 1 + k);
          if (s.t > 1.2) { s.m.scale.set(1, 1, 1); squashed.splice(i, 1); }
        }
        for (let i = 0; i < boats.length; i++) {
          const b = boats[i]!, o = b.body;
          b.root.position.set(o.x, o.y, o.z);
          b.root.quaternion.set(o.qx, o.qy, o.qz, o.qw);
        }
        more.update?.(dt, t, night);
      },
    };
  }
}

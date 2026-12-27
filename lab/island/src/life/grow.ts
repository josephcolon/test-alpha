/**
 * How a place grows. Every isle has stages 0..3. When most wishes of a stage have come true the isle
 * BLOOMS: the camera looks over, a new part of the place rises, friends move in and new wishes
 * appear. After the last stage come endless wishes. Nothing of this is ever shown as a number, a
 * bar or a lock.
 *
 * Toys and scenery say what belongs to a stage with at(). It is built right away when the isle has
 * already grown that far, and rises in front of the children when it happens now.
 */
import { Object3D } from 'three';
import { easeInOut } from '../core/math.ts';
import type { Save } from '../core/save.ts';
import { ISLES, type IsleDef, type IsleId, type Stage } from '../isles/types.ts';
import type { Island } from '../island.ts';
import { wishesIn, type WishSpec } from './wishes.ts';

declare module '../core/events.ts' {
  interface IslandEvents {
    /** The isle has just grown to this stage; its new parts are standing. */
    bloom: { isle: string; stage: number };
  }
}

export interface Growth {
  /** Where the camera looks while it rises. */
  x: number;
  z: number;
  /** How far away the camera stands; 26 when left out. */
  dist?: number;
  /**
   * Build it: add meshes to the scene, colliders, friends, wishes, anything. Return what should rise
   * out of the ground (it is squeezed flat first and then grows). `again` is true when it was there
   * already: then nothing moves.
   */
  build: (again: boolean) => Object3D | readonly Object3D[] | void;
}

/** Makes a fresh wish, or null when it does not fit just now. The id is set for you. */
export interface EndlessTemplate {
  id: string;
  make: () => Omit<WishSpec, 'id' | 'passing'> | null;
}

/** Share of a stage's wishes that makes it bloom: most, so nobody has to find the last one. */
const MOST = 0.6;
/**
 * And so many wishes of any kind, the passing ones included, since the last bloom: the first bloom comes soon, the
 * later ones have more play in between. While hand-made wishes run low the endless templates fill in.
 */
const ENOUGH = [4, 7, 10] as const;
/** Endless wishes open at the same time, and the pause before a new one. */
const OPEN = 2;
const PAUSE = 4;

const slotOf = (save: Save): Record<string, unknown> => save.record<unknown>('grow');
const asStage = (v: unknown): Stage => (v === 1 || v === 2 || v === 3 ? v : 0);

/** How far any isle has grown, for the picture map. */
export const grownIn = (global: Save, id: IsleId): Stage => asStage(slotOf(global)[id]);

export class Grow {
  private now: Stage;
  private readonly is: Island;
  private readonly def: IsleDef;
  private readonly parts: { stage: number; g: Growth }[] = [];
  private readonly templates: EndlessTemplate[] = [];
  private readonly lately: string[] = [];
  private wait = PAUSE;
  private made = 0;
  /** Seconds until the bloom that is due begins; below 0 when none is. */
  private due = -1;
  /** Wishes that came true since the last bloom. */
  private since: number;

  constructor(is: Island, def: IsleDef) {
    this.is = is;
    this.def = def;
    this.now = grownIn(is.global, def.id);
    const n = Number(is.save.get<unknown>('since', 0));
    this.since = Number.isFinite(n) && n > 0 ? n : 0;
    is.events.on('wish', () => {
      is.save.set('since', ++this.since);
      this.count(2.6);
    });
  }

  /** How far this isle has grown. */
  get stage(): Stage {
    return this.now;
  }

  /** How far each isle has grown. */
  of(id: IsleId): Stage {
    return grownIn(this.is.global, id);
  }

  /** Of all isles together, 0..15: for a home that grows with the journey. */
  get journey(): number {
    let n = 0;
    for (const id of ISLES) n += this.of(id);
    return n;
  }

  /** Nothing more to bloom into: the last stage, or an isle whose next stages have no wishes yet. */
  get full(): boolean {
    return this.now === 3 || !(this.def.wishes[this.now]?.length);
  }

  /** What belongs to a stage. */
  at(stage: 1 | 2 | 3, g: Growth): void {
    if (this.now >= stage) this.build(g, true);
    else this.parts.push({ stage, g });
  }

  /** A template for wishes that never run out. */
  endless(t: EndlessTemplate): void {
    this.templates.push(t);
  }

  /** Call once when everything is installed: an older save may have earned a bloom already. */
  ready(): void {
    this.count(5);
  }

  /** For tests and for the lead's tools: bloom to the next stage now. */
  bloom(): boolean {
    if (this.now >= 3) return false;
    this.now = (this.now + 1) as Stage;
    const all = slotOf(this.is.global);
    all[this.def.id] = this.now;
    this.is.global.set('grow', all);
    this.is.save.set('since', (this.since = 0));
    const mine = this.parts.filter((p) => p.stage === this.now);
    this.show(mine.map((p) => p.g));
    return true;
  }

  /** An adventure is over, and its place rises as the reward: the isle has grown to this stage at least. */
  to(stage: Stage): void {
    if (this.now >= stage) return;
    // The bloom that the wishes had earned meanwhile is this one.
    this.due = -1;
    this.bloom();
  }

  /** A story is over: what the wishes have earned meanwhile rises now, never in the middle of one. */
  rise(): void {
    if (this.due < 0 || this.now >= 3) return;
    this.due = -1;
    this.bloom();
  }

  private count(delay: number): void {
    const want = this.def.wishes[this.now];
    if (this.now >= 3 || !want?.length || this.due >= 0) return;
    const had = wishesIn(this.is.save), n = want.filter((id) => had.includes(id)).length;
    if (n < Math.ceil(want.length * MOST)) return;
    // At night no passing wishes come, and an isle without templates has none: then the hand-made ones are enough.
    if (this.since >= (this.def.enough ?? ENOUGH)[this.now as 0 | 1 | 2] || !this.templates.length || this.is.day.night > 0.5) this.due = delay;
  }

  private build(g: Growth, again: boolean): Object3D[] {
    const o = g.build(again);
    return !o ? [] : o instanceof Object3D ? [o] : [...o];
  }

  private show(parts: readonly Growth[]): void {
    const { is } = this, stage = this.now, first = parts[0];
    is.sound.play('chime');
    if (first) {
      const y = is.ground.height(first.x, first.z) + 1;
      is.camera.cinema({ x: first.x, y, z: first.z, dist: first.dist ?? 26, pitch: 0.62, yaw: 0.14 }, 5.2);
    }
    // The camera arrives first, then the place answers.
    is.tasks.after(first ? 1.3 : 0.1, () => {
      for (const g of parts) for (const o of this.build(g, false)) this.raise(o);
      this.makeRoom();
      is.events.emit('bloom', { isle: this.def.id, stage });
      this.count(6);
    });
  }

  /** Grow out of the ground, softly, with petals all round. */
  private raise(o: Object3D): void {
    const { is } = this, s = o.scale.clone(), { x, z } = o.position, y = is.ground.height(x, z);
    o.scale.set(s.x * 0.7, s.y * 0.01, s.z * 0.7);
    is.sound.play('whoosh', { x, z, gain: 0.7, pitch: 0.8 });
    is.tasks.tween(1.5, (k) => {
      const over = 1 + Math.sin(k * Math.PI) * 0.08;
      o.scale.set(s.x * (0.7 + 0.3 * k) * over, s.y * Math.max(0.01, k) * over, s.z * (0.7 + 0.3 * k) * over);
    }, () => o.scale.copy(s), easeInOut);
    for (let i = 0; i < 4; i++) is.tasks.after(0.2 + i * 0.35, () => {
      is.fx.burst(i % 2 ? 'petal' : 'star', x, y + 0.8 + i * 0.6, z, { n: 9, color: [0xff9fc4, 0xffe28a, 0x9fd6ff, 0xffffff], size: 0.22, out: 2.6, up: 2.4, fall: 0.18, life: 1.5, spread: 1.4 });
    });
  }

  /** Whoever stands where a house has just risen hops aside. */
  private makeRoom(): void {
    const { is } = this, spot = { x: 0, z: 0 };
    is.ground.collidersChanged();
    for (const h of [is.heroes.truck, is.heroes.unicorn]) {
      if (h.carried || is.ground.open(h.pos.x, h.pos.z, h.pos.y, h.feel.r * 0.8)) continue;
      is.ground.nearestOpen(h.pos.x, h.pos.z, h.feel.r, spot);
      h.put(spot.x, spot.z);
      h.cheer();
    }
  }

  update(dt: number): void {
    const { is } = this;
    if (this.due >= 0) {
      // Not while somebody chooses, sails or watches something else.
      if (is.ui.choosing || is.camera.staged || is.camera.glancing || !is.party.on) return;
      if (is.adventures.guiding && is.adventures.now && is.adventures.now.spec.id !== 'ferry') return;
      this.due -= dt;
      if (this.due < 0) this.bloom();
      return;
    }
    if (!this.templates.length || is.day.night > 0.5) return;
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = PAUSE;
    // The evening that came meanwhile, or an old save.
    this.count(1);
    let open = 0;
    for (let i = 0; i < is.wishes.list.length; i++) if (!is.wishes.list[i]!.granted) open++;
    if (open < OPEN) this.another();
  }

  /** One more small wish, of another kind than the last ones. */
  private another(): void {
    const { is, templates, lately } = this, fresh = templates.filter((t) => !lately.includes(t.id));
    const pool = fresh.length ? fresh : templates, start = is.rng.int(0, pool.length - 1);
    for (let i = 0; i < pool.length; i++) {
      const t = pool[(start + i) % pool.length]!, w = t.make();
      if (!w) continue;
      is.wishes.add({ ...w, id: `${t.id}#${this.made++}`, passing: true });
      lately.push(t.id);
      if (lately.length > Math.max(1, templates.length >> 1)) lately.shift();
      return;
    }
  }

  state(): unknown {
    return { stage: this.now, since: this.since, full: this.full, due: this.due, passing: this.made };
  }
}

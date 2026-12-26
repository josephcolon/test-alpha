/** Three special pieces lie buried on the building ground: a dome, a clock and a bell. One corner of each looks out. */
import { WHO } from '../../core/types.ts';
import { num, type City, type Part } from './city.ts';
import type { Kind } from './pieces.ts';

export const HOARD: readonly { x: number; z: number; kind: Kind; tint: number }[] = [
  { x: 19.6, z: 12.9, kind: 7, tint: 0x9fd9f5 }, { x: 22.8, z: 12.3, kind: 6, tint: 0xffc7d6 }, { x: 16, z: 13.3, kind: 5, tint: 0xb99aee },
];
const DEEP = 0.5;
/** The building ground is flat. */
const LEVEL = 1.42;

export class Treasure implements Part {
  private readonly city: City;
  private readonly out: boolean[];
  private readonly level: number[];
  private wink = 0;
  private shown = 0;

  constructor(city: City) {
    this.city = city;
    const { is } = city, had = is.save.get<unknown>('hoard', []);
    this.out = HOARD.map((_, i) => Array.isArray(had) && num(had[i], 0) === 1);
    this.level = HOARD.map(() => LEVEL);
    is.events.on('sand', () => this.look());
  }

  /** The nearest one that is still down there, or null. */
  next(x: number, z: number): { x: number; z: number } | null {
    let best: { x: number; z: number } | null = null, bd = 1e9;
    HOARD.forEach((o, i) => { const d = Math.hypot(o.x - x, o.z - z); if (!this.out[i] && d < bd) { bd = d; best = o; } });
    return best;
  }

  private look(): void {
    const { is } = this.city;
    HOARD.forEach((o, i) => { if (!this.out[i] && is.sand.sample(is.sand.h, o.x, o.z) < this.level[i]! - DEEP) this.up(i); });
  }

  up(i: number): void {
    const { is, crane } = this.city, o = HOARD[i]!, y = is.ground.land(o.x, o.z);
    if (this.out[i]) return;
    this.out[i] = true;
    is.save.set('hoard', this.out.map((k) => (k ? 1 : 0)));
    this.fly = { i, t: 0, y };
    is.sound.play('chime', o);
    is.fx.burst('star', o.x, y + 1, o.z, { n: 18, color: [0xffe28a, 0xffffff, o.tint], size: 0.26, out: 2.6, up: 3.6, fall: 0.4, life: 1.3 });
    for (const w of WHO) if (Math.hypot(is.heroes[w].pos.x - o.x, is.heroes[w].pos.z - o.z) < 10) is.heroes[w].cheer();
    is.tasks.after(1.5, () => crane.treasure(o.kind));
  }
  private fly: { i: number; t: number; y: number } | null = null;

  update(dt: number): void {
    if (this.fly && (this.fly.t += dt / 1.6) >= 1) this.fly = null;
    this.wink -= dt;
    if (this.wink > 0) return;
    this.wink = 3.4;
    const { is } = this.city, h = is.heroes[is.party.lead].pos, near = this.next(h.x, h.z);
    this.shown = HOARD.findIndex((o) => o === near);
    HOARD.forEach((o, i) => { if (!this.out[i]) is.fx.burst('star', o.x, is.ground.land(o.x, o.z) + 0.7, o.z, { n: 3, color: [0xffe28a, 0xffffff], size: 0.2, out: 0.6, up: 1.4, fall: 0.1, life: 1 }); });
  }

  draw(): void {
    const { site } = this.city;
    // One at a time shows a corner, the one nearest to whoever leads; the others only glitter.
    const i = this.shown;
    if (i >= 0 && !this.out[i]) { const o = HOARD[i]!; site.stamp(o.kind, o.tint, o.x, this.level[i]! - (o.kind === 7 ? 1.25 : 1.2), o.z, 0.22, 0.5 + i, 0.3); }
    const f = this.fly;
    if (!f) return;
    const o = HOARD[f.i]!, k = f.t * f.t * (3 - 2 * f.t);
    site.stamp(o.kind, o.tint, o.x + (26.6 - o.x) * k, f.y + Math.sin(k * Math.PI) * 5, o.z + (10 - o.z) * k, 0, k * 6.28, 0, 1 - k * 0.1, 1 - k * 0.1);
  }

  get left(): number {
    return this.out.filter((k) => !k).length;
  }

  state(): unknown {
    return { left: this.left };
  }
}

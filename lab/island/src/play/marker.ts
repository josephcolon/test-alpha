/**
 * Where each finger is leading: a soft ring on the ground in the hero's colour, so a child sees what
 * the touch means. It is drawn with the trail (guide/trail.ts), in the same draw call.
 */
import { damp } from '../core/math.ts';
import { WHO, type Who } from '../core/types.ts';
import type { Trail } from '../guide/trail.ts';

const COLOR: Record<Who, number> = { truck: 0xffd35c, unicorn: 0xff9fc8 };
interface Lead { x: number; z: number; /** 0..1 how much it shows. */ k: number; want: boolean }

export class Marker {
  private readonly at: Record<Who, Lead> = { truck: { x: 0, z: 0, k: 0, want: false }, unicorn: { x: 0, z: 0, k: 0, want: false } };

  /** The finger leads here now. */
  lead(who: Who, x: number, z: number): void {
    const a = this.at[who];
    if (a.k < 0.05) { a.x = x; a.z = z; }
    a.want = true;
    a.x = damp(a.x, x, 18, 1 / 60);
    a.z = damp(a.z, z, 18, 1 / 60);
  }

  update(dt: number): void {
    for (let i = 0; i < 2; i++) {
      const a = this.at[WHO[i]!];
      a.k = damp(a.k, a.want ? 1 : 0, a.want ? 14 : 9, dt);
      a.want = false;
    }
  }

  draw(trail: Trail, time: number): void {
    for (let i = 0; i < 2; i++) {
      const w = WHO[i]!, a = this.at[w];
      if (a.k > 0.03) trail.flat('ring', a.x, a.z, 0.62 * a.k * (1 + Math.sin(time * 5) * 0.06), COLOR[w], 0.8);
    }
  }
}

/** How the bird flies: ahead of the child on the way, looking back, or hopping on the place. Always in the picture. */
import { clamp } from '../core/math.ts';
import { other, type Who } from '../core/types.ts';
import type { Island } from '../island.ts';
import type { Bird } from './bird.ts';
import type { Side } from './side.ts';

const s = { x: 0, y: 0, z: 0 }, ahead = { x: 0, z: 0, dx: 0, dz: 1 };

export class Flight {
  /** Whose way it flies. */
  led: Who = 'truck';
  private readonly is: Island;
  private readonly bird: Bird;
  private readonly sides: Record<Who, Side>;

  constructor(is: Island, bird: Bird, sides: Record<Who, Side>) {
    this.is = is;
    this.bird = bird;
    this.sides = sides;
  }

  update(dt: number, plays: (w: Who) => boolean): void {
    const { is, bird: b, sides } = this, T = sides[this.led], mate = other(this.led);
    // It stays with one child until the other needs it more.
    if ((!plays(this.led) || (T.at && is.party.count === 2 && !sides[mate].at && sides[mate].goal.then)) && plays(mate)) this.led = mate;
    const a = sides[this.led], h = is.heroes[this.led].mount ?? is.heroes[this.led], p = h.pos, size = 0.95 * clamp(is.camera.dist / 23, 1, 1.7);
    const rests = is.adventures.resting, beyond = 1.5 / Math.max(0.5, Math.hypot(a.x - p.x, a.z - p.z));
    // Behind the place, seen from the hero: there it hides neither of them.
    let x = a.x + (a.x - p.x) * beyond, y = is.ground.height(a.x, a.z) + 2.1, z = a.z + (a.z - p.z) * beyond;
    if (rests) {
      x = p.x + 1.9;
      z = p.z - 1.5;
      y = Math.max(0, is.ground.height(x, z)) + 1.4;
    } else if (!a.at) {
      a.way.ahead(p.x, p.z, clamp(3.6 + h.speed * 0.35, 1, Math.max(1.2, a.way.left - 0.5)), ahead);
      x = ahead.x;
      z = ahead.z;
      y = Math.max(0, is.ground.height(x, z)) + 2.2;
    }
    is.camera.toScreen(x, y, z, s);
    if (s.z < 1 || s.x < 40 || s.x > is.camera.width - 40 || s.y < 118 || s.y > is.camera.height - 40) {
      // Out of the picture, or behind the card: nearer to the child then.
      const l = Math.hypot(x - p.x, z - p.z) || 1;
      x = p.x + ((x - p.x) / l) * 2.4;
      z = p.z + ((z - p.z) / l) * 2.4;
      y = p.y + 2;
    }
    if (!b.mesh.visible) { b.mesh.visible = true; b.put(p.x, p.y + 5, p.z - 2); }
    b.update(dt, is.time, x, y, z, p.x, p.z, a.at && !rests, size, is.reduced);
  }
}

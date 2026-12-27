/**
 * Where the big arrow is seen. Over the thing itself, whenever that lies clear in the picture. Else, because
 * it is far away, behind a round button or cut off by the rim, at the last point of the way that can be seen:
 * a child presses what the arrow points at, so there is always one to press, and a whole one.
 */
import { damp } from '../core/math.ts';
import type { Island } from '../island.ts';
import type { Side } from './side.ts';

/** Clear of the rims (px): at the sides, below. So much more until the arrow goes back to a thing that was hidden. */
const SIDE = 34, FOOT = 22, SURE = 16;
/** The small round buttons in the upper corners, and the big ones in the lower ones (px from the corner). */
const NOOK = 86, HAND = 118;
/** So far down (px) the card with its dots reaches, and so far to each side of the middle, with half an arrow. */
const CARD = 84, WIDE = 160;
/** On the way: how near to the hero and how far ahead it may stand, in steps of so much (units). */
const NEAR = 2.2, FAR = 30, STEP = 0.9;
/** How high it floats over the way, and how fast it moves there. */
const HIGH = 1.5, RATE = 4;
/** The top of the arrow above its tip (units). */
const TOP = 2;

const s = { x: 0, y: 0, z: 0 }, p = { x: 0, z: 0, dx: 0, dz: 1 };

export class Point {
  x = 0;
  y = 0;
  z = 0;
  /** It stands on the way and not over the thing. */
  way = false;
  /** The thing itself is in the picture, whole. */
  seen = false;
  private none = true;

  /** A new step: it does not glide there from the old one, across the whole isle. */
  fresh(): void { this.none = true; }

  update(is: Island, a: Side, two: boolean, dt: number): void {
    const { ground } = is, low = Math.max(0, ground.height(a.x, a.z)), was = this.way;
    let x = a.x, y = a.tip, z = a.z, found = clear(is, x, low, y, z, two, was ? SURE : 0);
    this.seen = found;
    this.way = !found;
    if (!found && (!a.at || a.way.left > 3)) {
      const h = (is.heroes[a.who].mount ?? is.heroes[a.who]).pos, end = Math.min(FAR, a.way.left);
      let gy = h.y;
      for (let d = NEAR; d < end; d += STEP) {
        if (!a.way.ahead(h.x, h.z, d, p)) break;
        gy = Math.max(0, ground.height(p.x, p.z, gy + 0.6));
        if (clear(is, p.x, gy, gy + HIGH, p.z, two, 0)) { x = p.x; y = gy + HIGH; z = p.z; found = true; } else if (found) break;
      }
    }
    // Nothing to be seen of it: over the thing all the same, as far as it goes.
    if (!found) this.way = false;
    // It glides there; but never in from outside, while the child looks at a picture without one.
    if (this.none || is.camera.staged || (found && !clear(is, this.x, Math.max(0, ground.height(this.x, this.z)), this.y, this.z, false, -30))) { this.x = x; this.y = y; this.z = z; } else {
      this.x = damp(this.x, x, RATE, dt);
      this.y = damp(this.y, y, RATE, dt);
      this.z = damp(this.z, z, RATE, dt);
    }
    // Over the thing it moves with the thing: a sheep that walks does not leave it behind.
    if (!this.way && Math.hypot(this.x - a.x, this.z - a.z) < 0.6) { this.x = a.x; this.z = a.z; }
    this.none = false;
  }
}

/** Can the arrow and the ground under it be seen here, whole, and pressed? */
function clear(is: Island, x: number, low: number, tip: number, z: number, two: boolean, more: number): boolean {
  const { camera } = is, w = camera.width, h = camera.height;
  camera.toScreen(x, tip + TOP, z, s);
  if (s.z < 1 || s.y < 4 + Math.max(0, more) || s.x < SIDE + more || s.x > w - SIDE - more) return false;
  if (s.y < CARD && Math.abs(s.x - w / 2) < WIDE) return false;
  if (s.y < NOOK + more && (s.x < NOOK + more || s.x > w - NOOK - more)) return false;
  camera.toScreen(x, low, z, s);
  if (s.y > h - FOOT - more || s.x < SIDE + more || s.x > w - SIDE - more) return false;
  return !(s.y > h - HAND - more && (s.x > w - HAND - more || (two && s.x < HAND + more)));
}

/**
 * The picture keeps the next step in sight: its place, the ring and the arrow over it lie clear of the
 * card, the big buttons and the rim. It only ever moves the camera a little and slowly, never away
 * from the hero, and never while a finger steers, because that would move the ground under the finger.
 */
import { clamp, damp } from '../core/math.ts';
import type { Island } from '../island.ts';
import type { Side } from './side.ts';

/** The clear part of the picture (px from each rim), and the corner a big button takes. */
const SIDE = 74, TOP = 178, FOOT = 46, CORNER = 200;
/** Farther from the hero than this it is not pulled into the picture: the trail leads there. */
const REACH = 18;
/** So far (units) the picture moves at most, and how fast. The second is the camera's own rate (play/camera.ts). */
const MOST = 6.5, RATE = 1.7, LAG = 2.6;

const s = { x: 0, y: 0, z: 0 };

export class Frame {
  /** How much of the shift the camera has made already. */
  private x = 0;
  private z = 0;

  /** `who`: whose step is looked at. Null: nothing to show, back to the middle. */
  update(is: Island, a: Side | null, dt: number, two: boolean): void {
    const { camera } = is, { keep } = camera, steers = is.input.active('truck') || is.input.active('unicorn');
    let gx = 0, gz = 0;
    if (a && !camera.staged && !steers) {
      const h = (is.heroes[a.who].mount ?? is.heroes[a.who]).pos, d = Math.hypot(a.x - h.x, a.z - h.z);
      if (d < REACH) {
        camera.toScreen(a.x, Math.max(0, is.ground.height(a.x, a.z)), a.z, s);
        const unit = camera.height / (2 * Math.tan((camera.cam.fov * Math.PI) / 360)) / Math.max(4, s.z), up = unit * 0.71, w = camera.width, hh = camera.height;
        // Where it would lie without the shift.
        const px = s.x + this.x * unit, py = s.y + this.z * up;
        let x = clamp(px, SIDE, w - SIDE), y = clamp(py, TOP, hh - FOOT);
        if (y > hh - CORNER && (x > w - CORNER || (two && x < CORNER))) {
          // Beside the button or above it, whichever is nearer.
          const over = x > w / 2 ? x - (w - CORNER) : CORNER - x;
          if (over < y - (hh - CORNER)) x += x > w / 2 ? -over : over; else y = hh - CORNER;
        }
        // The hero itself stays well inside.
        camera.toScreen(h.x, h.y + 1, h.z, s);
        const hx = s.x + this.x * unit, hy = s.y + this.z * up, fade = clamp((REACH - d) / 3, 0, 1);
        gx = clamp((clamp((px - x) / unit, (hx - (w - 60)) / unit, (hx - 60) / unit)) * fade, -MOST, MOST);
        gz = clamp((clamp((py - y) / up, (hy - (hh - 60)) / up, (hy - 100) / up)) * fade, -MOST, MOST);
      }
    }
    if (!steers) { keep.x = damp(keep.x, gx, RATE, dt); keep.z = damp(keep.z, gz, RATE, dt); }
    this.x = damp(this.x, keep.x, LAG, dt);
    this.z = damp(this.z, keep.z, LAG, dt);
  }
}

/** Of two children the one whose step is most in need of it: nearest to its place, and not finished. */
export const looked = (is: Island, T: Side, U: Side): Side | null => {
  const far = (a: Side): number => (a.finished ? 99 : Math.hypot(a.x - is.heroes[a.who].pos.x, a.z - is.heroes[a.who].pos.z));
  return far(T) <= far(U) ? T : U;
};

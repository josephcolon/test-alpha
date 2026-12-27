/** One gentle high camera for everybody. It frames both heroes, looks a little ahead and never needs a child's help. */
import { PerspectiveCamera, Vector3 } from 'three';
import { clamp, damp, lerp } from '../core/math.ts';
const v = new Vector3();
/** How steeply it looks down while playing (radians). */
const PITCH = 0.79;
export class CameraRig {
  readonly cam = new PerspectiveCamera(30, 2, 1, 260);
  readonly focus = new Vector3(-3, 0.6, 4); dist = 24; pitch = PITCH; yaw = 0;
  width = 1; height = 1;
  private glanceT = 0; private gx = 0; private gz = 0; private gd = 24;
  /** Title and ending moments: a fixed framing instead of the heroes, or null. */
  shot: { x: number; y: number; z: number; dist: number; pitch: number; yaw: number } | null = null;
  reduced = false; private shotT = 0;
  /** A staged view for a few seconds. Any new finger ends it gently. */
  cinema(s: NonNullable<CameraRig['shot']>, sec: number): void { this.shot = s; this.shotT = sec; this.glanceT = 0; }
  get staged(): boolean { return this.shotT > 0; }
  /** A child wants to play on: give the view back. The title's own framing stays. */
  release(): void { if (this.shotT > 0) { this.shotT = 0; this.shot = null; } this.glanceT = 0; }
  /**
   * What the picture should show besides the heroes: moves the focus by (x, z) and stands at least
   * `dist` away. The world sets it every step: towards the land when they swim, up to the signs over
   * the doors when they stand in front of a house.
   */
  readonly lean = { x: 0, z: 0, dist: 0 };
  /** So much farther the guide moves the picture, so that the next step is not behind a button or the card (guide/frame.ts). */
  readonly keep = { x: 0, z: 0 };
  resize(w: number, h: number): void {
    this.width = w; this.height = h; const a = w / h; this.cam.aspect = a;
    // Keep the same width of world in view on narrow screens.
    const half = Math.tan((30 * Math.PI) / 360); this.cam.fov = (2 * Math.atan(Math.max(half, (half * 1.35) / a)) * 180) / Math.PI; this.cam.updateProjectionMatrix();
  }
  /** Look over at something for a moment, then come back by itself. */
  glance(x: number, z: number, sec = 2.4, dist = 24): void { this.gx = x; this.gz = z; this.glanceT = sec; this.gd = dist; }
  get glancing(): boolean { return this.glanceT > 0; }
  /** a leads; b is the other hero; `share` is how much b matters (0.5 with two players). */
  follow(ax: number, ay: number, az: number, avx: number, avz: number, bx: number, by: number, bz: number, bvx: number, bvz: number, share: number, dt: number): void {
    if (this.shotT > 0 && (this.shotT -= dt) <= 0) this.shot = null;
    const s = this.shot; let x: number, y: number, z: number, d: number, p = PITCH, yaw = 0, rate = 2.6;
    if (s) { x = s.x; y = s.y; z = s.z; d = s.dist; p = s.pitch; yaw = s.yaw; rate = 1.1; }
    else if (this.glanceT > 0) { this.glanceT -= dt; x = this.gx; z = this.gz; y = 0.8; d = this.gd; rate = 2; }
    else {
      const sx = Math.abs(ax - bx), sz = Math.abs(az - bz), near = share < 0.5 ? clamp(1 - (Math.hypot(sx, sz) - 9) / 8, 0, 1) * share : share;
      x = lerp(ax, bx, near) + lerp(avx, bvx, near) * 0.42; z = lerp(az, bz, near) + lerp(avz, bvz, near) * 0.34 + 0.3; y = lerp(ay, by, near) * 0.75 + 0.6;
      const half = Math.tan((this.cam.fov * Math.PI) / 360), needX = (sx * (share < 0.5 ? near * 2 : 1) + 8.5) / (2 * half * this.cam.aspect) / 0.86, needZ = ((sz * (share < 0.5 ? near * 2 : 1)) * Math.sin(p) + 7) / (2 * half) / 0.86;
      x += this.lean.x + this.keep.x; z += this.lean.z + this.keep.z;
      d = clamp(Math.max(needX, needZ, this.lean.dist), 22, 46) + Math.hypot(avx, avz) * 0.12;
    }
    const k = this.reduced ? rate * 0.6 : rate;
    this.focus.set(damp(this.focus.x, x, k, dt), damp(this.focus.y, y, k * 0.7, dt), damp(this.focus.z, z, k, dt)); this.dist = damp(this.dist, d, k * 0.6, dt); this.pitch = damp(this.pitch, p, k * 0.6, dt); this.yaw = damp(this.yaw, yaw, k * 0.6, dt); this.place();
  }
  snap(x: number, y: number, z: number, dist: number, pitch = PITCH, yaw = 0): void { this.focus.set(x, y, z); this.dist = dist; this.pitch = pitch; this.yaw = yaw; this.place(); }
  private place(): void { const f = this.focus, c = Math.cos(this.pitch) * this.dist; this.cam.position.set(f.x + Math.sin(this.yaw) * c, f.y + Math.sin(this.pitch) * this.dist, f.z + Math.cos(this.yaw) * c); this.cam.lookAt(f); this.cam.updateMatrixWorld(); }
  /** Screen point (CSS px) to the level plane at height y. False when it misses. */
  toGround(px: number, py: number, y: number, out: { x: number; z: number }): boolean {
    v.set((px / this.width) * 2 - 1, 1 - (py / this.height) * 2, 0.5).unproject(this.cam).sub(this.cam.position); if (v.y > -0.001) return false;
    const t = (y - this.cam.position.y) / v.y; out.x = this.cam.position.x + v.x * t; out.z = this.cam.position.z + v.z * t; return true;
  }
  /** World to screen. out.z is the distance from the camera; negative when behind. */
  toScreen(x: number, y: number, z: number, out: { x: number; y: number; z: number }): void {
    v.set(x, y, z).applyMatrix4(this.cam.matrixWorldInverse); const d = -v.z; v.applyMatrix4(this.cam.projectionMatrix); out.x = (v.x * 0.5 + 0.5) * this.width; out.y = (0.5 - v.y * 0.5) * this.height; out.z = d;
  }
}

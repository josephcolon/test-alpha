/**
 * Colour on the ground: a paint map over the whole world, 4 dots per unit,
 * kept on the CPU so it can be read, saved and restored after a lost context.
 */
import { DataTexture, LinearFilter, RGBAFormat, UnsignedByteType, Color } from 'three';
import { clamp } from '../core/math.ts';
import { WORLD } from '../world/land.ts';
const PER = 4, W = WORLD.w * PER, H = WORLD.d * PER, SMALL = 1;
const c = new Color();
export class GroundPaint {
  /** Colour times strength, and strength. */
  private readonly data = new Uint8Array(W * H * 4);
  readonly texture = new DataTexture(this.data, W, H, RGBAFormat, UnsignedByteType);
  private z0 = H; private z1 = -1; private x0 = W; private x1 = -1;
  constructor() { const t = this.texture; t.magFilter = t.minFilter = LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; }
  /** Brush a soft round dab. strength 0..1 is how much of the new colour shows. */
  dab(x: number, z: number, radius: number, hex: number, strength = 0.8): void {
    c.set(hex); this.blend(x, z, radius, c.r, c.g, c.b, strength);
  }
  /** Wash the ground clean again. */
  wash(x: number, z: number, radius: number, strength = 1): void { this.blend(x, z, radius, -1, 0, 0, strength); }
  private blend(x: number, z: number, radius: number, r: number, g: number, b: number, strength: number): void {
    const cx = (x - WORLD.x0) * PER - 0.5, cz = (z - WORLD.z0) * PER - 0.5, rr = radius * PER, d = this.data;
    const i0 = clamp(Math.ceil(cx - rr), 0, W - 1), i1 = clamp(Math.floor(cx + rr), 0, W - 1), j0 = clamp(Math.ceil(cz - rr), 0, H - 1), j1 = clamp(Math.floor(cz + rr), 0, H - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const q = Math.hypot(i - cx, j - cz) / rr; if (q >= 1) continue;
      const k = Math.min(1, (1 - q) * 2.2) * strength, n = (j * W + i) * 4;
      if (r < 0) { d[n] = d[n]! * (1 - k); d[n + 1] = d[n + 1]! * (1 - k); d[n + 2] = d[n + 2]! * (1 - k); d[n + 3] = d[n + 3]! * (1 - k); continue; }
      d[n] = d[n]! * (1 - k) + 255 * r * k; d[n + 1] = d[n + 1]! * (1 - k) + 255 * g * k; d[n + 2] = d[n + 2]! * (1 - k) + 255 * b * k; d[n + 3] = d[n + 3]! * (1 - k) + 255 * k;
    }
    if (j0 < this.z0) this.z0 = j0; if (j1 > this.z1) this.z1 = j1; if (i0 < this.x0) this.x0 = i0; if (i1 > this.x1) this.x1 = i1;
  }
  /** How much paint lies here, 0..1. */
  amount(x: number, z: number): number {
    const i = clamp(Math.floor((x - WORLD.x0) * PER), 0, W - 1), j = clamp(Math.floor((z - WORLD.z0) * PER), 0, H - 1);
    return this.data[(j * W + i) * 4 + 3]! / 255;
  }
  /** Sends the touched rows to the graphics card. Once a frame. */
  sync(): void {
    if (this.z1 < this.z0) return;
    // One range per row: that is all the renderer can send. Many rows go as a whole.
    if (this.z1 - this.z0 < 60) for (let j = this.z0; j <= this.z1; j++) this.texture.addUpdateRange((j * W + this.x0) * 4, (this.x1 - this.x0 + 1) * 4); else this.texture.clearUpdateRanges();
    this.texture.needsUpdate = true;
    this.z0 = H; this.z1 = -1; this.x0 = W; this.x1 = -1;
  }
  /** One coarse dot per unit, 4 bytes each: small enough for localStorage. */
  save(): Uint8Array {
    const out = new Uint8Array(WORLD.w * WORLD.d * 4 * SMALL);
    for (let j = 0; j < WORLD.d; j++) for (let i = 0; i < WORLD.w; i++) for (let k = 0; k < 4; k++) {
      let s = 0; for (let a = 0; a < PER; a++) for (let b = 0; b < PER; b++) s += this.data[((j * PER + a) * W + i * PER + b) * 4 + k]!;
      out[(j * WORLD.w + i) * 4 + k] = s / (PER * PER);
    }
    return out;
  }
  static get savedLength(): number { return WORLD.w * WORLD.d * 4; }
  load(s: Uint8Array): void {
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const fx = clamp((i + 0.5) / PER - 0.5, 0, WORLD.w - 1.001), fz = clamp((j + 0.5) / PER - 0.5, 0, WORLD.d - 1.001), a = fx | 0, b = fz | 0, u = fx - a, v = fz - b;
      for (let k = 0; k < 4; k++) {
        const n = (b * WORLD.w + a) * 4 + k, m = n + WORLD.w * 4;
        this.data[(j * W + i) * 4 + k] = (s[n]! * (1 - u) + s[n + 4]! * u) * (1 - v) + (s[m]! * (1 - u) + s[m + 4]! * u) * v;
      }
    }
    this.z0 = 0; this.z1 = H - 1; this.x0 = 0; this.x1 = W - 1;
  }
}

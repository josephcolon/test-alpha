import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, RepeatWrapping, UnsignedByteType } from 'three';
import { Rng } from '../core/rng.ts';
/** One small tiling texture made at start: R soft clouds, G light ripples (caustics), B fine grain. */
export function noiseTexture(size = 128): DataTexture {
  const rng = new Rng(77), data = new Uint8Array(size * size * 4);
  const lattice = (n: number): Float32Array => { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = rng.next(); return a; };
  const layer = (a: Float32Array, n: number, u: number, v: number): number => {
    const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g);
    const at = (p: number, r: number): number => a[(r % n) * n + (p % n)]!;
    return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g;
  };
  const l4 = lattice(4), l8 = lattice(8), l16 = lattice(16), l32 = lattice(32);
  const pts: number[] = [], cells = 6;
  for (let i = 0; i < cells * cells; i++) pts.push(((i % cells) + rng.range(0.1, 0.9)) / cells, (Math.floor(i / cells) + rng.range(0.1, 0.9)) / cells);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, n = (y * size + x) * 4;
    data[n] = 255 * (layer(l4, 4, u, v) * 0.5 + layer(l8, 8, u, v) * 0.3 + layer(l16, 16, u, v) * 0.2);
    let d1 = 9, d2 = 9;
    for (let p = 0; p < pts.length; p += 2) {
      let dx = Math.abs(u - pts[p]!), dy = Math.abs(v - pts[p + 1]!); if (dx > 0.5) dx = 1 - dx; if (dy > 0.5) dy = 1 - dy;
      const d = Math.hypot(dx, dy); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    const e = 1 - Math.min(1, (d2 - d1) * cells * 1.7);
    data[n + 1] = 255 * e * e * e;
    data[n + 2] = 255 * (layer(l32, 32, u, v) * 0.6 + layer(l16, 16, u, v) * 0.4);
    data[n + 3] = 255;
  }
  const t = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType);
  t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true;
  return t;
}

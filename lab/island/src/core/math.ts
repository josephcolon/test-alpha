/** Small maths helpers. None of them allocate. */
export const TAU = Math.PI * 2;
export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smoothstep = (a: number, b: number, v: number): number => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const easeInOut = (t: number): number => t * t * (3 - 2 * t);
/** Fast at first, then slower and slower: something that arrives. */
export const easeOut = (t: number): number => 1 - (1 - t) * (1 - t);
export const easeOutBack = (t: number): number => { const u = t - 1; return 1 + 2.2 * u * u * u + 1.2 * u * u; };
/** Frame-rate independent smoothing: rate is roughly "how many times per second". */
export const damp = (a: number, b: number, rate: number, dt: number): number => b + (a - b) * Math.exp(-rate * dt);
/** Smallest signed turn from a to b. */
export const turn = (a: number, b: number): number => {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};

/** A damped spring on one number. Safe at any dt used by the game (sub-steps of 1/60 s). */
export class Spring {
  x: number;
  v = 0;
  k: number;
  c: number;
  constructor(x = 0, k = 120, c = 12) { this.x = x; this.k = k; this.c = c; }
  step(target: number, dt: number): number {
    this.v += ((target - this.x) * this.k - this.v * this.c) * dt;
    this.x += this.v * dt;
    return this.x;
  }
}

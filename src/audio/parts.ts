/**
 * What an effect is made of: notes, tones and noise puffs, as plain data.
 * The shared effects (recipes.ts) and each lane's own (lanes/<lane>.ts) are
 * written with these.
 */

/**
 * Envelope shapes.
 *  - pluck: rise to `g` over `a`, then fall away exponentially; silent by `a + d`.
 *  - swell: rise to `g` over `a` in a straight line, then fall to 0 over `d`.
 */
export type Shape = 'pluck' | 'swell';

export interface Part {
  kind: 'tone' | 'noise';
  /** Frequency in Hz (tone), or band-pass centre (noise). */
  f: number;
  /** Glide target in Hz, reached `glide` seconds after the start. */
  to?: number;
  glide?: number;
  /** Start, in seconds after the effect begins. */
  at: number;
  /** Attack in seconds. */
  a: number;
  /** Decay (pluck) or release (swell) in seconds. */
  d: number;
  /** Peak gain. */
  g: number;
  shape: Shape;
  /** Band-pass Q (noise only). */
  q?: number;
}

/* Note frequencies (equal temperament, A4 = 440). */
export const D4 = 293.66;
export const E4 = 329.63;
export const G4 = 392.0;
export const A4 = 440.0;
export const B4 = 493.88;
export const C5 = 523.25;
export const D5 = 587.33;
export const E5 = 659.25;
export const F5 = 698.46;
export const G5 = 783.99;
export const A5 = 880.0;
export const B5 = 987.77;
export const C6 = 1046.5;
export const D6 = 1174.66;
export const E6 = 1318.51;
export const G6 = 1567.98;
export const A6 = 1760.0;
export const C7 = 2093.0;
export const D7 = 2349.32;

/** Hops and counting climb C major. */
export const MAJOR_SCALE: readonly number[] = [C5, D5, E5, F5, G5, A5, B5, C6];
/** Rainbow stripes climb C pentatonic. */
export const PENTATONIC: readonly number[] = [C5, D5, E5, G5, A5, C6, D6];
/** Bubble start pitches, walked in order so repeats never sound mechanical. */
export const BUBBLE_PITCHES: readonly number[] = [520, 620, 560, 700, 480, 660];

export const pick = (list: readonly number[], step: number | undefined): number => {
  const n = Number.isFinite(step) ? Math.round(step as number) : 1;
  return list[Math.min(list.length - 1, Math.max(0, n - 1))];
};

export const tone = (f: number, at: number, g: number, d: number, a = 0.008): Part => ({
  kind: 'tone',
  f,
  at,
  a,
  d,
  g,
  shape: 'pluck',
});

export const slide = (f: number, to: number, glide: number, at: number, g: number, d: number, a = 0.008): Part => ({
  ...tone(f, at, g, d, a),
  to,
  glide,
});

export const noise = (f: number, q: number, at: number, g: number, d: number, a = 0.004): Part => ({
  kind: 'noise',
  f,
  q,
  at,
  a,
  d,
  g,
  shape: 'pluck',
});

/** A small bell: the note plus a quieter, shorter octave above it. */
export const bell = (f: number, at: number, g: number, d: number): Part[] => [
  tone(f, at, g, d),
  tone(f * 2, at, g * 0.2, d * 0.5),
];

/** A warm note: the note plus a quiet octave below it. */
export const warm = (f: number, at: number, g: number, d: number): Part[] => [
  tone(f, at, g, d, 0.012),
  tone(f / 2, at, g * 0.35, d, 0.012),
];

export const swell = (f: number, to: number, g: number, a: number, d: number): Part => ({
  kind: 'tone',
  f,
  to,
  glide: a + d,
  at: 0,
  a,
  d,
  g,
  shape: 'swell',
});

/** One effect: its parts. `step` climbs a scale (1..7); `variation` counts up, for a sound that should never repeat exactly. */
export type Recipe = (step: number, variation: number) => Part[];

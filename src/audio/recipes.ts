/**
 * Effect recipes: every sound effect as plain data (a short list of tones and
 * band-passed noise puffs). Pure: no Web Audio here, so levels and lengths can
 * be checked by arithmetic (`peakBound`, `duration`) in the unit tests, since
 * nobody can listen to a test run.
 *
 * Palette: C major / C pentatonic between C5 and C6, with a few supporting
 * notes from G4 up and sparkles up to C7, so overlapping effects stay
 * consonant. Nothing lives below 196 Hz and no effect is carried by a low
 * sound alone: phone speakers would drop it and a rumble is never a signal.
 *
 * Levels. `g` is a part's peak gain before the effects bus. `peakBound` adds
 * the envelopes of all parts as if their peaks lined up, which is an upper
 * bound for the tones and a generous one for the noise (band-passing white
 * noise removes most of its power). Signal path after that (see graph.ts):
 * effects bus 0.9 -> limiter (threshold -14 dB = 0.20, ratio 20; Web Audio
 * adds about +8 dB make-up gain, a factor of 2.5) -> master 0.8.
 * So one effect reaches the speaker at about bound x 1.8 (measured: 0.10 to
 * 0.25 of full scale), and whatever piles up, the limiter holds the output
 * near half of full scale.
 *
 *   effect      bound   length   what it is
 *   ----------  -----   ------   ------------------------------------------
 *   tap         0.07    0.05 s   one tiny tick, E6
 *   wobble      0.10    0.21 s   round "bloop", G4 sliding to E4; not a buzzer
 *   buckle      0.12    0.15 s   click-clack: two bright ticks
 *   go          0.14    0.59 s   C5 then G5, bell tone
 *   roll        0.07    0.47 s   five shaker ticks that slow down
 *   step        0.12    0.29 s   one note of C major (step 1..5 = C D E F G)
 *   count       0.13    0.23 s   same scale, brighter (more overtones)
 *   starStop    0.12    0.83 s   G5, C6 and a quiet E6
 *   right       0.13    0.50 s   E5 then G5
 *   glow        0.07    0.78 s   three slow high notes, A5 C6 E6
 *   star        0.12    1.41 s   slow arpeggio C5 E5 G5 C6 E6
 *   starLand    0.14    0.71 s   one bell, C6
 *   pop         0.10    0.08 s   quick upward blip
 *   bubble      0.08    0.12 s   upward blip; pitch walks through six values
 *   splash      0.10    0.40 s   two soft noise puffs sliding down
 *   crate       0.16    0.09 s   wooden knock at A4 with a click
 *   tip         0.12    0.65 s   rising whoosh with an E4-B4 body
 *   chime2      0.11    0.79 s   G5 then E5 (the fire truck)
 *   sparkle     0.06    0.46 s   five quick high notes
 *   paint       0.11    0.41 s   one pentatonic bell (step 1..7)
 *   breathIn    0.07    4.00 s   two sines swelling and rising a tone
 *   breathOut   0.07    4.00 s   two sines falling away and down a tone
 *   door        0.11    0.89 s   slide from E5 to E4, then a soft stop
 *   flump       0.16    0.32 s   airy puff plus a G4-D4 tone
 *   hook        0.08    0.41 s   tiny bell, E6
 *   home        0.14    1.18 s   G5, E5, C5, slowly, with a low octave
 *   pick        0.11    0.40 s   D5 then A5
 *   ratchet     0.09    0.14 s   three tiny clicks, a little higher each step (1..7)
 *   screw       0.08    0.19 s   soft rising squeak (step 1..7)
 *   hammer      0.15    0.11 s   wooden tock, a little higher each step (1..7)
 *   seat        0.13    0.40 s   snug tock and a C6 bell: the fastener is home
 *   pump        0.10    0.31 s   puff of air, higher each step (1..7)
 *   sand        0.07    0.20 s   one soft paper stroke
 *   snip        0.10    0.12 s   two light scissor ticks
 *   brush       0.08    0.29 s   one wet brush stroke with a faint note (step 1..7)
 *   rustle      0.08    0.39 s   two soft cloth sweeps
 *   fit         0.13    0.21 s   click and a small G5: a part snaps into place
 *
 * (The unit tests recompute these and hold every bound at or under 0.18.)
 */

export type SfxName =
  | 'tap'
  | 'wobble'
  | 'buckle'
  | 'go'
  | 'roll'
  | 'step'
  | 'count'
  | 'starStop'
  | 'right'
  | 'glow'
  | 'star'
  | 'starLand'
  | 'pop'
  | 'bubble'
  | 'splash'
  | 'crate'
  | 'tip'
  | 'chime2'
  | 'sparkle'
  | 'paint'
  | 'breathIn'
  | 'breathOut'
  | 'door'
  | 'flump'
  | 'hook'
  | 'home'
  | 'pick'
  // Hands-on tools
  | 'ratchet'
  | 'screw'
  | 'hammer'
  | 'seat'
  | 'pump'
  | 'sand'
  | 'snip'
  | 'brush'
  | 'rustle'
  | 'fit';

export const SFX_NAMES: readonly SfxName[] = [
  'tap',
  'wobble',
  'buckle',
  'go',
  'roll',
  'step',
  'count',
  'starStop',
  'right',
  'glow',
  'star',
  'starLand',
  'pop',
  'bubble',
  'splash',
  'crate',
  'tip',
  'chime2',
  'sparkle',
  'paint',
  'breathIn',
  'breathOut',
  'door',
  'flump',
  'hook',
  'home',
  'pick',
  'ratchet',
  'screw',
  'hammer',
  'seat',
  'pump',
  'sand',
  'snip',
  'brush',
  'rustle',
  'fit',
];

/** The two long, very soft pads. They are the only effects over 1.5 s. */
export const PAD_NAMES: readonly SfxName[] = ['breathIn', 'breathOut'];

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
const D4 = 293.66;
const E4 = 329.63;
const G4 = 392.0;
const A4 = 440.0;
const B4 = 493.88;
const C5 = 523.25;
const D5 = 587.33;
const E5 = 659.25;
const F5 = 698.46;
const G5 = 783.99;
const A5 = 880.0;
const B5 = 987.77;
const C6 = 1046.5;
const D6 = 1174.66;
const E6 = 1318.51;
const G6 = 1567.98;
const A6 = 1760.0;
const C7 = 2093.0;
const D7 = 2349.32;

/** Hops and counting climb C major. */
export const MAJOR_SCALE: readonly number[] = [C5, D5, E5, F5, G5, A5, B5, C6];
/** Rainbow stripes climb C pentatonic. */
export const PENTATONIC: readonly number[] = [C5, D5, E5, G5, A5, C6, D6];
/** Bubble start pitches, walked in order so repeats never sound mechanical. */
const BUBBLE_PITCHES: readonly number[] = [520, 620, 560, 700, 480, 660];

const pick = (list: readonly number[], step: number | undefined): number => {
  const n = Number.isFinite(step) ? Math.round(step as number) : 1;
  return list[Math.min(list.length - 1, Math.max(0, n - 1))];
};

const tone = (f: number, at: number, g: number, d: number, a = 0.008): Part => ({
  kind: 'tone',
  f,
  at,
  a,
  d,
  g,
  shape: 'pluck',
});

const slide = (f: number, to: number, glide: number, at: number, g: number, d: number, a = 0.008): Part => ({
  ...tone(f, at, g, d, a),
  to,
  glide,
});

const noise = (f: number, q: number, at: number, g: number, d: number, a = 0.004): Part => ({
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
const bell = (f: number, at: number, g: number, d: number): Part[] => [
  tone(f, at, g, d),
  tone(f * 2, at, g * 0.2, d * 0.5),
];

/** A warm note: the note plus a quiet octave below it. */
const warm = (f: number, at: number, g: number, d: number): Part[] => [
  tone(f, at, g, d, 0.012),
  tone(f / 2, at, g * 0.35, d, 0.012),
];

const swell = (f: number, to: number, g: number, a: number, d: number): Part => ({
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

/**
 * The parts of one effect.
 * @param step      1-based scale step for 'step', 'count' and 'paint'.
 * @param variation a small counter; 'bubble' uses it to vary its pitch.
 */
export function recipe(name: SfxName, step?: number, variation = 0): Part[] {
  switch (name) {
    case 'tap':
      return [tone(E6, 0, 0.07, 0.045, 0.004)];
    case 'wobble':
      return [slide(G4, E4, 0.14, 0, 0.1, 0.2, 0.012)];
    case 'buckle':
      return [
        noise(2600, 2, 0, 0.08, 0.03, 0.002),
        tone(A5, 0, 0.05, 0.05, 0.003),
        noise(3200, 2, 0.075, 0.05, 0.025, 0.002),
        tone(G6, 0.075, 0.06, 0.07, 0.003),
      ];
    case 'go':
      return [...bell(C5, 0, 0.1, 0.35), ...bell(G5, 0.13, 0.1, 0.45)];
    case 'roll':
      return [
        noise(3200, 1.2, 0, 0.07, 0.05),
        noise(3600, 1.2, 0.08, 0.07, 0.05),
        noise(3000, 1.2, 0.17, 0.07, 0.05),
        noise(3400, 1.2, 0.28, 0.065, 0.05),
        noise(3100, 1.2, 0.42, 0.06, 0.05),
      ];
    case 'step': {
      const f = pick(MAJOR_SCALE, step);
      return [tone(f, 0, 0.1, 0.28), tone(f * 2, 0, 0.02, 0.12)];
    }
    case 'count': {
      const f = pick(MAJOR_SCALE, step);
      return [tone(f, 0, 0.085, 0.22), tone(f * 2, 0, 0.03, 0.15), tone(f * 3, 0, 0.012, 0.08)];
    }
    case 'starStop':
      return [...bell(G5, 0, 0.09, 0.45), ...bell(C6, 0.16, 0.09, 0.55), tone(E6, 0.32, 0.045, 0.5)];
    case 'right':
      return [...bell(E5, 0, 0.09, 0.28), ...bell(G5, 0.11, 0.095, 0.38)];
    case 'glow':
      return [
        tone(A5, 0, 0.04, 0.55, 0.09),
        tone(C6, 0.07, 0.04, 0.55, 0.09),
        tone(E6, 0.14, 0.04, 0.55, 0.09),
      ];
    case 'star':
      return [
        ...bell(C5, 0, 0.085, 0.6),
        ...bell(E5, 0.2, 0.085, 0.6),
        ...bell(G5, 0.4, 0.085, 0.6),
        ...bell(C6, 0.6, 0.085, 0.6),
        ...bell(E6, 0.8, 0.085, 0.6),
      ];
    case 'starLand':
      return [...bell(C6, 0, 0.1, 0.7), tone(G6, 0, 0.02, 0.3)];
    case 'pop':
      return [slide(520, 940, 0.05, 0, 0.1, 0.075, 0.004)];
    case 'bubble': {
      const f = BUBBLE_PITCHES[Math.abs(Math.trunc(variation)) % BUBBLE_PITCHES.length];
      return [slide(f, f * 1.7, 0.07, 0, 0.08, 0.11, 0.006)];
    }
    case 'splash':
      return [
        { ...noise(2000, 0.8, 0, 0.1, 0.38, 0.015), to: 900, glide: 0.35 },
        { ...noise(2600, 0.8, 0.07, 0.05, 0.3, 0.02), to: 1400, glide: 0.28 },
      ];
    case 'crate':
      return [tone(A4, 0, 0.09, 0.09, 0.003), tone(E5, 0, 0.04, 0.05, 0.003), noise(1200, 3, 0, 0.04, 0.03, 0.002)];
    case 'tip':
      return [
        { ...noise(600, 1, 0, 0.08, 0.5, 0.15), to: 1500, glide: 0.5 },
        slide(E4, B4, 0.5, 0, 0.06, 0.5, 0.12),
      ];
    case 'chime2':
      return [...bell(G5, 0, 0.09, 0.45), ...bell(E5, 0.28, 0.09, 0.5)];
    case 'sparkle':
      return [
        tone(E6, 0, 0.04, 0.25, 0.005),
        tone(G6, 0.05, 0.04, 0.25, 0.005),
        tone(C7, 0.1, 0.04, 0.25, 0.005),
        tone(A6, 0.15, 0.04, 0.25, 0.005),
        tone(D7, 0.2, 0.035, 0.25, 0.005),
      ];
    case 'paint':
      return bell(pick(PENTATONIC, step), 0, 0.095, 0.4);
    case 'breathIn':
      return [swell(G4, A4, 0.04, 3.6, 0.4), swell(D5, E5, 0.03, 3.6, 0.4)];
    case 'breathOut':
      return [swell(A4, G4, 0.04, 0.35, 3.65), swell(E5, D5, 0.03, 0.35, 3.65)];
    case 'door':
      return [
        { kind: 'tone', f: E5, to: E4, glide: 0.72, at: 0, a: 0.08, d: 0.66, g: 0.07, shape: 'swell' },
        tone(G4, 0.74, 0.08, 0.14, 0.005),
        noise(900, 1.5, 0.74, 0.04, 0.04, 0.003),
      ];
    case 'flump':
      return [noise(700, 0.7, 0, 0.11, 0.3, 0.02), slide(G4, D4, 0.18, 0, 0.06, 0.25, 0.015)];
    case 'hook':
      return bell(E6, 0, 0.07, 0.4);
    case 'home':
      return [...warm(G5, 0, 0.09, 0.5), ...warm(E5, 0.36, 0.09, 0.5), ...warm(C5, 0.72, 0.1, 0.45)];
    case 'ratchet': {
      const f = pick(PENTATONIC, step) * 2;
      return [0, 0.045, 0.09].flatMap((at) => [noise(3400, 2, at, 0.04, 0.02, 0.002), tone(f, at, 0.05, 0.035, 0.003)]);
    }
    case 'screw': {
      const f = pick(PENTATONIC, step);
      return [slide(f, f * 1.26, 0.13, 0, 0.055, 0.17, 0.02), noise(2800, 3, 0, 0.022, 0.12, 0.02)];
    }
    case 'hammer': {
      const f = pick(PENTATONIC, step);
      return [tone(f, 0, 0.09, 0.09, 0.003), tone(f * 2, 0, 0.03, 0.05, 0.003), noise(1500, 2.5, 0, 0.03, 0.03, 0.002)];
    }
    case 'seat':
      return [tone(G5, 0, 0.07, 0.08, 0.003), noise(1800, 2.5, 0, 0.03, 0.03, 0.002), tone(C6, 0.07, 0.07, 0.32, 0.006)];
    case 'pump': {
      const f = pick(PENTATONIC, step);
      return [{ ...noise(1300, 0.9, 0, 0.05, 0.26, 0.05), to: 2600, glide: 0.22 }, slide(f, f * 1.2, 0.2, 0, 0.05, 0.24, 0.03)];
    }
    case 'sand':
      return [{ ...noise(3000, 1.1, 0, 0.07, 0.16, 0.04), to: 2300, glide: 0.16 }];
    case 'snip':
      return [noise(4200, 2.5, 0, 0.05, 0.03, 0.002), tone(E6, 0, 0.03, 0.03, 0.003), noise(3500, 2.5, 0.08, 0.04, 0.03, 0.002), tone(G6, 0.08, 0.03, 0.035, 0.003)];
    case 'brush': {
      const f = pick(PENTATONIC, step);
      return [{ ...noise(2100, 0.9, 0, 0.05, 0.24, 0.05), to: 1500, glide: 0.24 }, tone(f, 0.03, 0.03, 0.2, 0.03)];
    }
    case 'rustle':
      return [{ ...noise(2600, 0.8, 0, 0.06, 0.2, 0.05), to: 1700, glide: 0.2 }, { ...noise(2000, 0.8, 0.14, 0.045, 0.2, 0.05), to: 2900, glide: 0.2 }];
    case 'fit':
      return [noise(2600, 2, 0, 0.035, 0.03, 0.002), tone(C6, 0, 0.045, 0.05, 0.003), tone(G5, 0.05, 0.06, 0.15, 0.005)];
    case 'pick':
      return [...bell(D5, 0, 0.08, 0.22), ...bell(A5, 0.09, 0.085, 0.3)];
  }
}

/** Time constant of the pluck decay: the note is at 0.7 % of its peak by the end. */
export const pluckTau = (p: Part): number => p.d / 5;

/** Envelope gain of one part at time t (seconds after the effect begins). */
export function envelopeAt(p: Part, t: number): number {
  const local = t - p.at;
  if (local <= 0 || local >= p.a + p.d) return 0;
  if (local < p.a) return (p.g * local) / p.a;
  if (p.shape === 'swell') return p.g * (1 - (local - p.a) / p.d);
  return p.g * Math.exp(-(local - p.a) / pluckTau(p));
}

/** Seconds from the start of the effect until its last part has ended. */
export function duration(parts: readonly Part[]): number {
  return parts.reduce((end, p) => Math.max(end, p.at + p.a + p.d), 0);
}

/** An upper bound for the peak of the summed parts (envelopes added, sampled every millisecond). */
export function peakBound(parts: readonly Part[]): number {
  const end = duration(parts);
  let peak = 0;
  for (let t = 0; t <= end; t += 0.001) {
    let sum = 0;
    for (const p of parts) sum += envelopeAt(p, t);
    if (sum > peak) peak = sum;
  }
  // Attack peaks can fall between samples; check them exactly.
  for (const q of parts) {
    const t = q.at + q.a;
    let sum = 0;
    for (const p of parts) sum += p === q ? p.g : envelopeAt(p, t);
    if (sum > peak) peak = sum;
  }
  return peak;
}

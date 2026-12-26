/** The workshop's own sounds: short, soft, never sudden. `playRow` climbs a happy scale so finishing sounds like getting somewhere. */
import type { BenchHost, BenchVoice } from './types.ts';

const VOICES: Record<string, BenchVoice> = {
  ratchet: (k, t, o) => {
    k.tone(t, 900 * o.pitch, 0.035, 0.07 * o.gain, 'triangle', 700 * o.pitch);
    k.hiss(t, 0.03, 0.05 * o.gain, 3800, 2);
    k.tone(t + 0.05, 980 * o.pitch, 0.03, 0.04 * o.gain, 'triangle', 800 * o.pitch);
  },
  whirr: (k, t, o) => {
    k.tone(t, 300 * o.pitch, 0.16, 0.05 * o.gain, 'triangle', 430 * o.pitch);
    k.hiss(t, 0.15, 0.025 * o.gain, 2600, 1.4, 3400);
  },
  clink: (k, t, o) => {
    k.tone(t, 1700 * o.pitch, 0.22, 0.055 * o.gain);
    k.tone(t, 2560 * o.pitch, 0.13, 0.025 * o.gain);
    k.tone(t + 0.07, 1900 * o.pitch, 0.14, 0.022 * o.gain);
  },
  bonk: (k, t, o) => {
    k.tone(t, 330 * o.pitch, 0.13, 0.17 * o.gain, 'sine', 210 * o.pitch);
    k.tone(t, 1150 * o.pitch, 0.07, 0.05 * o.gain, 'triangle', 900 * o.pitch);
    k.hiss(t, 0.03, 0.05 * o.gain, 2200);
  },
  pumpDown: (k, t, o) => {
    k.hiss(t, 0.2, 0.1 * o.gain, 900 * o.pitch, 0.9, 2300 * o.pitch);
    k.tone(t + 0.02, 220 * o.pitch, 0.16, 0.06 * o.gain, 'sine', 380 * o.pitch);
  },
  pumpUp: (k, t, o) => k.hiss(t, 0.16, 0.035 * o.gain, 2400 * o.pitch, 0.9, 1100),
  sizzle: (k, t, o) => {
    k.hiss(t, 0.16, 0.035 * o.gain, 5200 * o.pitch, 0.7, 4200);
    k.tone(t, 1250 * o.pitch, 0.05, 0.014 * o.gain, 'sine', 1500 * o.pitch);
  },
  scrub: (k, t, o) => k.hiss(t, 0.13, 0.065 * o.gain, 2700 * o.pitch, 0.8, 3700),
  sawing: (k, t, o) => {
    k.hiss(t, 0.17, 0.08 * o.gain, 1500 * o.pitch, 1.6, 2300 * o.pitch);
    k.tone(t, 260 * o.pitch, 0.12, 0.02 * o.gain, 'triangle', 320 * o.pitch);
  },
  spray: (k, t, o) => k.hiss(t, 0.2, 0.05 * o.gain, 4300 * o.pitch, 0.6, 3600),
  snip: (k, t, o) => {
    k.hiss(t, 0.05, 0.06 * o.gain, 5200 * o.pitch, 2);
    k.tone(t + 0.045, 1500 * o.pitch, 0.04, 0.035 * o.gain, 'triangle', 1100 * o.pitch);
  },
  stitch: (k, t, o) => {
    k.tone(t, 700 * o.pitch, 0.05, 0.05 * o.gain, 'sine', 980 * o.pitch);
    k.hiss(t + 0.02, 0.07, 0.02 * o.gain, 3000, 1.2);
  },
  squish: (k, t, o) => {
    k.tone(t, 240 * o.pitch, 0.12, 0.13 * o.gain, 'sine', 420 * o.pitch);
    k.hiss(t, 0.09, 0.04 * o.gain, 900, 1.1, 1700);
  },
  drip: (k, t, o) => {
    k.tone(t, 520 * o.pitch, 0.1, 0.08 * o.gain, 'sine', 1040 * o.pitch);
    k.tone(t + 0.1, 760 * o.pitch, 0.09, 0.05 * o.gain, 'sine', 1300 * o.pitch);
  },
  bead: (k, t, o) => k.bell(t, 1046 * o.pitch, 0.075 * o.gain, 0.35),
  pick: (k, t, o) => {
    k.tone(t, 460 * o.pitch, 0.08, 0.1 * o.gain, 'sine', 640 * o.pitch);
  },
  seat: (k, t, o) => {
    k.tone(t, 260 * o.pitch, 0.12, 0.17 * o.gain, 'sine', 190 * o.pitch);
    k.tone(t + 0.01, 820 * o.pitch, 0.07, 0.05 * o.gain, 'triangle', 620 * o.pitch);
  },
  cloth: (k, t, o) => {
    k.hiss(t, 0.28, 0.06 * o.gain, 1900 * o.pitch, 0.7, 3200);
  },
  combing: (k, t, o) => {
    for (let i = 0; i < 4; i++) k.tone(t + i * 0.022, (820 + i * 60) * o.pitch, 0.03, 0.022 * o.gain, 'triangle');
    k.hiss(t, 0.14, 0.025 * o.gain, 3600, 0.9);
  },
  lift: (k, t, o) => {
    k.tone(t, 200 * o.pitch, 0.9, 0.035 * o.gain, 'triangle', 330 * o.pitch);
    k.hiss(t, 0.9, 0.02 * o.gain, 900, 0.8, 1500);
  },
  purr: (k, t, o) => {
    for (let i = 0; i < 5; i++)
      k.tone(t + i * 0.055, (210 + i * 18) * o.pitch, 0.07, 0.05 * o.gain, 'triangle', 260 * o.pitch);
  },
  plan: (k, t, o) => {
    k.hiss(t, 0.16, 0.05 * o.gain, 2600, 0.7, 4200);
    k.bell(t + 0.08, 659 * o.pitch, 0.06 * o.gain, 0.5);
  },
  clank: (k, t, o) => {
    k.tone(t, 1250 * o.pitch, 0.16, 0.05 * o.gain, 'triangle', 1190 * o.pitch);
    k.tone(t + 0.01, 610 * o.pitch, 0.1, 0.06 * o.gain, 'sine', 560 * o.pitch);
  },
  tick: (k, t, o) => {
    k.tone(t, 1400 * o.pitch, 0.04, 0.06 * o.gain, 'triangle', 900 * o.pitch);
    k.hiss(t, 0.025, 0.05 * o.gain, 3400, 1.6);
  },
  plop: (k, t, o) => k.tone(t, 330 * o.pitch, 0.14, 0.15 * o.gain, 'sine', 760 * o.pitch),
  crunch: (k, t, o) => {
    for (let i = 0; i < 3; i++) k.hiss(t + i * 0.05, 0.04, 0.05 * o.gain, (1900 + i * 500) * o.pitch, 1.2);
    k.tone(t, 420 * o.pitch, 0.08, 0.06 * o.gain, 'sine', 300 * o.pitch);
  },
  ding: (k, t, o) => k.bell(t, 1318 * o.pitch, 0.1 * o.gain, 1.2),
  pop: (k, t, o) => k.tone(t, 480 * o.pitch, 0.09, 0.12 * o.gain, 'sine', 900 * o.pitch),
  whoosh: (k, t, o) => k.hiss(t, 0.32, 0.05 * o.gain, 900 * o.pitch, 0.8, 2600 * o.pitch),
};
const ROW = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.7, 1318.5];
export function defineSounds(h: BenchHost): void {
  for (const [n, v] of Object.entries(VOICES)) h.sound.define('bench:' + n, v);
  h.sound.define('bench:note', (k, t, o) => k.bell(t, 523.25 * o.pitch, 0.1 * o.gain, 0.8));
  h.sound.define('bench:done', (k, t, o) => {
    [0, 2, 4].forEach((n, i) => k.bell(t + i * 0.09, ROW[n]! * o.pitch, 0.085 * o.gain, 0.8));
  });
  h.sound.define('bench:tada', (k, t, o) => {
    [0, 2, 3, 5, 7].forEach((n, i) => k.bell(t + i * 0.11, ROW[n]! * o.pitch, 0.09 * o.gain, 1.1));
  });
}
/** Pitch of the i-th note of a happy row. */
export const rowPitch = (i: number): number => ROW[Math.min(7, Math.max(0, i % 8))]! / 523.25;

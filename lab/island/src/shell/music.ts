/**
 * A quiet music box, made in code and off unless a grown-up wants it. A slow tune of sixteen bars in
 * the scale of the islands, so that every sound of the game fits over it; each time round a few notes
 * are left out, always different ones. In the evening it grows slower and lower.
 */
import type { Rng } from '../core/rng.ts';
import { Kit, note, type Sound } from '../sound/sound.ts';

/** Two notes a bar and a pick-up: steps of the scale, or null for a rest. */
const TUNE: readonly (number | null)[] = [
  4, null, 5, 7, 5, null, 4, null, 2, null, 4, 5, 4, null, null, null,
  2, null, 4, 5, 7, null, 5, 4, 2, null, 1, 2, 0, null, null, null,
  5, null, 7, 8, 7, null, 5, null, 4, null, 5, 7, 5, null, null, null,
  4, null, 2, 4, 5, null, 4, 2, 1, null, 2, 1, 0, null, null, null,
];
const BASS = [0, 3, 1, 0, 1, 3, 1, 0, 3, 0, 1, 3, 0, 1, 3, 0] as const;
/** Seconds of one step, by day. */
const STEP = 0.42, LEVEL = 0.34;

export class MusicBox {
  on = false;
  private readonly sound: Sound;
  private readonly rng: Rng;
  private kit: Kit | null = null;
  private gain: GainNode | null = null;
  private at = 0;
  private next = 0;

  constructor(sound: Sound, rng: Rng) {
    this.sound = sound;
    this.rng = rng;
  }

  /** Called every step. `evening` is 0..1. */
  tick(evening: number, quiet: boolean): void {
    const line = this.sound.line;
    if (!line) return;
    const { ac, out } = line, t = ac.currentTime;
    if (this.gain) this.gain.gain.setTargetAtTime(this.on && !quiet ? LEVEL * (1 - evening * 0.35) : 0, t, 0.8);
    if (!this.on) { this.next = 0; return; }
    if (!this.kit) {
      this.gain = ac.createGain();
      this.gain.gain.value = 0;
      this.gain.connect(out);
      this.kit = new Kit(ac, this.gain);
    }
    // After a pause it goes on where it was, a moment from now.
    if (this.next < t) this.next = t + 0.15;
    const step = STEP * (1 + evening * 0.45), low = 1 - evening * 0.25;
    while (this.next < t + 0.3) {
      const i = this.at % TUNE.length, n = TUNE[i]!, bar = Math.floor(i / 4);
      if (n !== null && (i % 8 === 0 || this.rng.next() > 0.16)) this.kit.bell(this.next, note(n) * low, 0.085, 1.5);
      if (i % 4 === 0) this.kit.tone(this.next, (note(BASS[bar]!) / 2) * low, 1.7, 0.045);
      if (i % 4 === 2 && this.rng.next() > 0.5) this.kit.bell(this.next, note(BASS[bar]! + 5) * low, 0.02, 1.2);
      this.at++;
      this.next += step;
    }
  }
}

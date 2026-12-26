/**
 * Soft little sounds made on the spot. Nothing is needed to play: every sound
 * has something to see beside it. Starts only after the first touch.
 */
export interface PlayOpts { gain?: number; /** 1 is as written, 2 an octave up. */ pitch?: number; /** Where in the world: pans and fades with the camera. */ x?: number; z?: number }
export type Voice = (k: Kit, t: number, o: { gain: number; pitch: number }) => void;
/** The building blocks a voice may use. */
export class Kit {
  readonly ac: AudioContext; out: AudioNode; private readonly noise: AudioBuffer;
  constructor(ac: AudioContext, out: AudioNode) {
    this.ac = ac; this.out = out; this.noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = this.noise.getChannelData(0); let s = 12345; for (let i = 0; i < d.length; i++) { s = (Math.imul(s, 1103515245) + 12345) | 0; d[i] = s / 2147483648; }
  }
  /** A tone with a soft start and end; `to` slides the pitch. */
  tone(t: number, freq: number, dur: number, gain: number, type: OscillatorType = 'sine', to = freq): void {
    const o = this.ac.createOscillator(), g = this.ac.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t); if (to !== freq) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + Math.min(0.015, dur * 0.25)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(this.out); o.start(t); o.stop(t + dur + 0.02);
  }
  /** Filtered noise: water, sand, wind. */
  hiss(t: number, dur: number, gain: number, freq: number, q = 1, to = freq, type: BiquadFilterType = 'bandpass'): void {
    const s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), g = this.ac.createGain(); s.buffer = this.noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); if (to !== freq) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + Math.min(0.03, dur * 0.3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f).connect(g).connect(this.out); s.start(t, (t * 7.3) % 0.9); s.stop(t + dur + 0.02);
  }
  /** A wooden music-box note. */
  bell(t: number, freq: number, gain: number, dur = 0.7): void { this.tone(t, freq, dur, gain); this.tone(t, freq * 3.01, dur * 0.35, gain * 0.22); }
  loop(freq: number, q: number): { gain: GainNode; filter: BiquadFilterNode } { const s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), g = this.ac.createGain(); s.buffer = this.noise; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.value = freq; g.gain.value = 0; s.connect(f).connect(g).connect(this.out); s.start(); return { gain: g, filter: f }; }
}
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.7, 1318.5];
/** A note of the island's scale (pentatonic C), so anything may sound together. */
export const note = (i: number): number => { const n = SCALE.length - 3, o = Math.floor(i / n); return SCALE[((i % n) + n) % n]! * 2 ** o; };
const VOICES: Record<string, Voice> = {
  tap: (k, t, o) => k.tone(t, 620 * o.pitch, 0.09, 0.1 * o.gain, 'sine', 820 * o.pitch),
  pop: (k, t, o) => k.tone(t, 380 * o.pitch, 0.12, 0.2 * o.gain, 'sine', 900 * o.pitch),
  boop: (k, t, o) => { k.tone(t, 300 * o.pitch, 0.16, 0.2 * o.gain, 'sine', 210 * o.pitch); k.tone(t, 600 * o.pitch, 0.08, 0.05 * o.gain, 'triangle'); },
  knock: (k, t, o) => { k.tone(t, 420 * o.pitch, 0.07, 0.16 * o.gain, 'triangle', 330 * o.pitch); k.hiss(t, 0.05, 0.05 * o.gain, 1600); },
  rustle: (k, t, o) => { k.hiss(t, 0.3, 0.09 * o.gain, 3600 * o.pitch, 0.8, 2400); k.hiss(t + 0.09, 0.26, 0.06 * o.gain, 4600, 0.8, 3000); },
  splash: (k, t, o) => { k.hiss(t, 0.42, 0.17 * o.gain, 1500 * o.pitch, 0.7, 700); k.tone(t + 0.05, 520 * o.pitch, 0.13, 0.05 * o.gain, 'sine', 980); k.tone(t + 0.14, 680 * o.pitch, 0.1, 0.035 * o.gain, 'sine', 1200); },
  plip: (k, t, o) => k.tone(t, 700 * o.pitch, 0.09, 0.06 * o.gain, 'sine', 1300 * o.pitch),
  hoof: (k, t, o) => k.tone(t, 760 * o.pitch, 0.045, 0.05 * o.gain, 'triangle', 520 * o.pitch),
  pad: (k, t, o) => k.hiss(t, 0.09, 0.05 * o.gain, 1100 * o.pitch, 0.9, 600),
  sand: (k, t, o) => { k.hiss(t, 0.34, 0.13 * o.gain, 2300 * o.pitch, 0.6, 1100); k.hiss(t + 0.12, 0.3, 0.07 * o.gain, 3400 * o.pitch, 0.7, 1600); },
  sparkle: (k, t, o) => { for (let i = 0; i < 4; i++) k.bell(t + i * 0.055, note(5 + i * 2) * o.pitch, 0.05 * o.gain, 0.5); },
  chime: (k, t, o) => { [0, 2, 4, 7].forEach((n, i) => k.bell(t + i * 0.1, note(n) * o.pitch, 0.1 * o.gain, 0.9)); },
  honk: (k, t, o) => { k.tone(t, 392 * o.pitch, 0.16, 0.08 * o.gain, 'triangle'); k.tone(t + 0.17, 523 * o.pitch, 0.24, 0.08 * o.gain, 'triangle'); },
  whinny: (k, t, o) => { for (let i = 0; i < 5; i++) k.tone(t + i * 0.07, (900 - i * 55 + (i % 2) * 130) * o.pitch, 0.08, 0.055 * o.gain, 'triangle'); },
  boing: (k, t, o) => { k.tone(t, 210 * o.pitch, 0.34, 0.16 * o.gain, 'sine', 520 * o.pitch); k.tone(t + 0.05, 420 * o.pitch, 0.3, 0.05 * o.gain, 'triangle', 760 * o.pitch); },
  whoosh: (k, t, o) => k.hiss(t, 0.5, 0.08 * o.gain, 700 * o.pitch, 0.8, 1900),
};
export class Sound {
  private ac: AudioContext | null = null; private kit: Kit | null = null; private master: GainNode | null = null;
  private readonly voices = new Map<string, Voice>(Object.entries(VOICES)); private readonly last = new Map<string, number>();
  private engine: { o: OscillatorNode; o2: OscillatorNode; f: BiquadFilterNode; g: GainNode } | null = null; private sea: ReturnType<Kit['loop']> | null = null; private wash: ReturnType<Kit['loop']> | null = null;
  private lx = 0; private lz = 0; muted = false;
  /** Add your own: sound.define('hammer', (k, t, o) => k.tone(t, 500, .1, .2 * o.gain)). Peak gains of 0.05 to 0.2. */
  define(name: string, v: Voice): void { this.voices.set(name, v); }
  /** Forget what the toys of an isle added: such a recipe would keep its whole isle in memory. */
  forget(): void { this.voices.clear(); for (const [n, v] of Object.entries(VOICES)) this.voices.set(n, v); }
  get names(): string[] { return [...this.voices.keys()]; }
  /** Called from a touch: browsers only allow sound then. */
  unlock(): void {
    if (this.ac) { if (this.ac.state !== 'running' && this.ac.state !== 'closed') this.ac.resume().catch(() => {}); return; }
    try {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!AC) return;
      const ac = new AC(); this.ac = ac; const lim = ac.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 14; lim.attack.value = 0.004; lim.release.value = 0.2; this.master = ac.createGain(); this.master.gain.value = this.muted ? 0 : 0.9; this.master.connect(lim).connect(ac.destination); this.kit = new Kit(ac, this.master);
      const f = ac.createBiquadFilter(), g = ac.createGain(), o = ac.createOscillator(), o2 = ac.createOscillator(); f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0; o.type = 'triangle'; o2.type = 'triangle'; o.frequency.value = 82; o2.frequency.value = 124; o.connect(f); o2.connect(f); f.connect(g).connect(this.master); o.start(); o2.start(); this.engine = { o, o2, f, g };
      this.sea = this.kit.loop(480, 0.5); this.wash = this.kit.loop(1500, 0.6); void ac.resume().catch(() => {});
    } catch { this.ac = null; this.kit = null; }
  }
  /** Whether anything can be heard yet: browsers wait for a touch, and phones take the sound away now and then. */
  get awake(): boolean { return this.ac?.state === 'running'; }
  /** Where something that plays for long may plug in (the music box). Null until there is sound. */
  get line(): { ac: AudioContext; out: AudioNode } | null { return this.ac && this.master && this.ac.state === 'running' ? { ac: this.ac, out: this.master } : null; }
  setMuted(m: boolean): void { this.muted = m; if (this.ac && this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ac.currentTime, 0.05); }
  sleep(on: boolean): void { if (!this.ac) return; (on ? this.ac.suspend() : this.ac.resume()).catch(() => {}); }
  listen(x: number, z: number): void { this.lx = x; this.lz = z; }
  play(name: string, o: PlayOpts = {}): void {
    const k = this.kit, ac = this.ac, m = this.master; if (!k || !ac || !m || this.muted || ac.state !== 'running') return;
    const v = this.voices.get(name); if (!v) return; const t = ac.currentTime; if (t - (this.last.get(name) ?? -1) < 0.045) return; this.last.set(name, t);
    let gain = o.gain ?? 1;
    if (o.x !== undefined && o.z !== undefined) { const dx = o.x - this.lx; gain *= Math.max(0, 1 - Math.hypot(dx, o.z - this.lz) / 34); if (gain < 0.04) return; const p = ac.createStereoPanner(); p.pan.value = Math.max(-0.6, Math.min(0.6, dx / 22)); p.connect(m); k.out = p; }
    v(k, t + 0.005, { gain, pitch: o.pitch ?? 1 }); k.out = m;
  }
  /** The steady sounds: engine 0..1, how much sea is near, how much wading. Once a frame. */
  hum(engine: number, sea: number, wade: number, time: number): void {
    const ac = this.ac, e = this.engine; if (!ac || !e || ac.state !== 'running') return; const t = ac.currentTime;
    e.o.frequency.setTargetAtTime(82 + engine * 62, t, 0.09); e.o2.frequency.setTargetAtTime(124 + engine * 92, t, 0.09); e.f.frequency.setTargetAtTime(300 + engine * 520, t, 0.1); e.g.gain.setTargetAtTime(0.012 + engine * 0.05, t, 0.12);
    this.sea!.gain.gain.setTargetAtTime(sea * 0.05 * (0.6 + 0.4 * Math.sin(time * 0.7)), t, 0.4); this.wash!.gain.gain.setTargetAtTime(wade * 0.06, t, 0.08);
  }
}

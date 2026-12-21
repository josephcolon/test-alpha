/**
 * The one AudioContext and its fixed signal path:
 *
 *   effects bus (0.9) ----------------------\
 *   voice bus (0.4) -------------------------+-> limiter -> master (0.8) -> speaker
 *   music level (0..0.5) -> duck (0..1) ----/
 *
 * The limiter is a DynamicsCompressor: threshold -14 dB (0.20), hard knee,
 * ratio 20, 3 ms attack. Web Audio compressors add make-up gain of
 * (1 / gainAtFullScale)^0.6, which for these settings is about 2.5 (+8 dB).
 * Quiet material therefore leaves at about input x 2.5 x 0.8 = input x 2, and
 * anything loud settles near 0.54 x 0.8 = 0.43 of full scale (-7 dBFS).
 * Per-source levels are kept low enough that the limiter rarely has to work;
 * it is there so that ten fingers at once can never be loud.
 *
 * Measured by rendering through this exact chain offline (WebKit and
 * Chromium agree): single effects peak between 0.10 and 0.25 of full scale
 * (-20 to -12 dBFS), the music box about 0.11, and all 27 effects started
 * together four times in a row peak at 0.52 (-5.7 dBFS). Nothing clips.
 */

export interface Graph {
  ctx: AudioContext;
  fx: GainNode;
  voice: GainNode;
  /** Music on/off level (fades). */
  music: GainNode;
  /** Music ducking under voice. */
  duck: GainNode;
}

export const FX_BUS_GAIN = 0.9;
export const VOICE_BUS_GAIN = 0.4;
export const MUSIC_BUS_GAIN = 0.5;
export const MASTER_GAIN = 0.8;

type Ctor = typeof AudioContext;

function contextCtor(): Ctor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AudioContext?: Ctor; webkitAudioContext?: Ctor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

/** Build the context and the buses. Throws when Web Audio is missing or blocked. */
export function createGraph(): Graph {
  const C = contextCtor();
  if (!C) throw new Error('Web Audio is not available');
  const ctx = new C();

  const master = ctx.createGain();
  master.gain.value = MASTER_GAIN;
  master.connect(ctx.destination);

  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -14;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.25;
  limiter.connect(master);

  const bus = (gain: number, into: AudioNode): GainNode => {
    const g = ctx.createGain();
    g.gain.value = gain;
    g.connect(into);
    return g;
  };

  const fx = bus(FX_BUS_GAIN, limiter);
  const voice = bus(VOICE_BUS_GAIN, limiter);
  const duck = bus(1, limiter);
  const music = bus(0, duck);

  return { ctx, fx, voice, music, duck };
}

/**
 * Glide a gain to a value over about `seconds`, from wherever it is now.
 * (An exponential approach needs no knowledge of the current value, so it
 * cannot click when fades overlap.)
 */
export function fadeTo(ctx: AudioContext, param: AudioParam, value: number, seconds: number): void {
  const t = ctx.currentTime;
  param.cancelScheduledValues(t);
  param.setTargetAtTime(value, t, Math.max(0.005, seconds / 4));
}

/** One sample of silence, played inside a gesture: this is what unlocks audio on iOS. */
export function playSilence(ctx: AudioContext): void {
  const src = ctx.createBufferSource();
  src.buffer = ctx.createBuffer(1, 1, 22050);
  src.connect(ctx.destination);
  src.start(0);
}

const noiseBuffers = new WeakMap<AudioContext, AudioBuffer>();

/** One second of white noise, made once per context from a fixed sequence (so every run sounds the same). */
export function noiseBuffer(ctx: AudioContext): AudioBuffer {
  let buf = noiseBuffers.get(ctx);
  if (!buf) {
    buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate), ctx.sampleRate);
    const data = buf.getChannelData(0);
    let s = 0x2f6e2b1;
    for (let i = 0; i < data.length; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      data[i] = s / 2147483648 - 1;
    }
    noiseBuffers.set(ctx, buf);
  }
  return buf;
}

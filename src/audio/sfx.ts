/**
 * Plays an effect recipe (see recipes.ts) on the effects bus.
 * Each call gets its own small output (gain, optional pan); every part is an
 * oscillator or a band-passed noise source with a soft envelope.
 */
import { fadeTo, noiseBuffer, type Graph } from './graph';
import { PAD_NAMES, pluckTau, recipe, type Part, type SfxName } from './recipes';

export interface SfxOpts {
  step?: number;
  /** -1 left .. 1 right */
  pan?: number;
  /** 0..1 multiplier */
  gain?: number;
}

/** The same effect is not restarted more often than this (ten fingers landing together make one sound). */
const MIN_REPEAT_S = 0.03;
/** Sources allowed to sound at once; beyond this new effects are dropped until some finish. */
const MAX_SOURCES = 48;
/** Pan is kept gentle so a cue is never only on the far player's side. */
const PAN_WIDTH = 0.7;

const lastStart = new Map<SfxName, number>();
let sources = 0;
let variation = 0;
let pad: { out: GainNode; ends: number } | null = null;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

function track(node: AudioScheduledSourceNode): void {
  sources++;
  node.onended = () => {
    sources = Math.max(0, sources - 1);
    node.onended = null;
  };
}

function envelope(ctx: AudioContext, p: Part, t: number): GainNode {
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(p.g, t + p.a);
  if (p.shape === 'swell') env.gain.linearRampToValueAtTime(0, t + p.a + p.d);
  else env.gain.setTargetAtTime(0, t + p.a, pluckTau(p));
  return env;
}

function glide(param: AudioParam, p: Part, t: number): void {
  param.setValueAtTime(p.f, t);
  if (p.to !== undefined && p.glide) param.exponentialRampToValueAtTime(p.to, t + p.glide);
}

function playPart(ctx: AudioContext, p: Part, t0: number, out: AudioNode, offset: number): void {
  const t = t0 + p.at;
  const end = t + p.a + p.d + 0.02;
  const env = envelope(ctx, p, t);
  env.connect(out);

  if (p.kind === 'tone') {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    glide(osc.frequency, p, t);
    osc.connect(env);
    track(osc);
    osc.start(t);
    osc.stop(end);
    return;
  }

  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  src.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.Q.value = p.q ?? 1;
  glide(band.frequency, p, t);
  src.connect(band);
  band.connect(env);
  track(src);
  src.start(t, offset % 0.9);
  src.stop(end);
}

/**
 * Schedule one effect now.
 * @param skipPads leave out the 4 s breath pads (fast mode).
 */
export function playSfx(graph: Graph, name: SfxName, opts: SfxOpts | undefined, skipPads: boolean): void {
  const { ctx } = graph;
  const isPad = PAD_NAMES.includes(name);
  if (isPad && skipPads) return;

  const now = ctx.currentTime;
  const last = lastStart.get(name);
  if (last !== undefined && now >= last && now - last < MIN_REPEAT_S) return;
  if (sources >= MAX_SOURCES) return;
  lastStart.set(name, now);

  const parts = recipe(name, opts?.step, variation);
  if (name === 'bubble') variation++;

  const out = ctx.createGain();
  out.gain.value = clamp(Number.isFinite(opts?.gain) ? (opts?.gain as number) : 1, 0, 1);
  const pan = clamp(Number.isFinite(opts?.pan) ? (opts?.pan as number) : 0, -1, 1);
  if (pan !== 0 && typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan * PAN_WIDTH;
    out.connect(panner);
    panner.connect(graph.fx);
  } else {
    out.connect(graph.fx);
  }

  // A breath out takes over from the breath in (and the other way round), so
  // letting go early never leaves two pads sounding.
  if (isPad) {
    if (pad && pad.ends > now) fadeTo(ctx, pad.out.gain, 0, 0.2);
    pad = { out, ends: now + 4.1 };
  }

  const t0 = now + 0.005;
  parts.forEach((p, i) => playPart(ctx, p, t0, out, variation * 0.137 + i * 0.211));
}

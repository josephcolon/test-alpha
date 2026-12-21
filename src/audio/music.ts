/**
 * The music box: an original, slow lullaby generated in code.
 *
 * Three beats to the bar at 63 beats a minute, eight bars (about 23 seconds),
 * C pentatonic (C D E G A), one soft bell line over one bass note per bar.
 * The phrase rises gently twice and comes to rest on C.
 *
 * Scheduling uses the audio clock only. Two bars are scheduled at a time and
 * a silent marker placed half a bar before they run out asks for the next
 * two, so there are no timers and the music freezes and continues exactly
 * with the AudioContext (page hidden, phone call).
 *
 * Levels: a melody note peaks at 0.07 and a bass note at 0.05; with their
 * tails the sum stays under about 0.16 before the music bus (0.5), so the
 * music sits near 0.08 at the limiter, well under every effect and the voice.
 */
import { fadeTo, MUSIC_BUS_GAIN, type Graph } from './graph';

const BPM = 63;
const BEAT = 60 / BPM;
const BAR = BEAT * 3;
const BARS_PER_CHUNK = 2;

const A3 = 220.0;
const G3 = 196.0;
const C4 = 261.63;
const C5 = 523.25;
const D5 = 587.33;
const E5 = 659.25;
const G5 = 783.99;
const A5 = 880.0;
const C6 = 1046.5;

interface Note {
  f: number;
  /** Beat within the bar: 0, 1 or 2. */
  beat: number;
}

interface Bar {
  bass: number;
  notes: Note[];
}

/** The tune. */
const PHRASE: readonly Bar[] = [
  { bass: C4, notes: [{ f: E5, beat: 0 }, { f: G5, beat: 2 }] },
  { bass: A3, notes: [{ f: A5, beat: 0 }, { f: G5, beat: 2 }] },
  { bass: C4, notes: [{ f: E5, beat: 0 }, { f: D5, beat: 1 }, { f: C5, beat: 2 }] },
  { bass: G3, notes: [{ f: D5, beat: 0 }] },
  { bass: C4, notes: [{ f: E5, beat: 0 }, { f: G5, beat: 2 }] },
  { bass: A3, notes: [{ f: C6, beat: 0 }, { f: A5, beat: 2 }] },
  { bass: G3, notes: [{ f: G5, beat: 0 }, { f: E5, beat: 1 }, { f: D5, beat: 2 }] },
  { bass: C4, notes: [{ f: C5, beat: 0 }] },
];

const MELODY_GAIN = 0.07;
const BASS_GAIN = 0.05;

let playing = false;
let generation = 0;
let nextBar = 0;
let nextTime = 0;
const live = new Set<AudioScheduledSourceNode>();

function keep(node: AudioScheduledSourceNode): void {
  live.add(node);
  node.addEventListener('ended', () => live.delete(node), { once: true });
}

function partial(graph: Graph, f: number, t: number, peak: number, tau: number, length: number): void {
  const { ctx } = graph;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = f;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(peak, t + 0.006);
  env.gain.setTargetAtTime(0, t + 0.006, tau);
  osc.connect(env);
  env.connect(graph.music);
  keep(osc);
  osc.start(t);
  osc.stop(t + length);
}

/** A music-box tine: the note, plus a quick bright overtone for the pluck. */
function bellNote(graph: Graph, f: number, t: number): void {
  partial(graph, f, t, MELODY_GAIN, 0.5, 2.6);
  partial(graph, f * 3, t, MELODY_GAIN * 0.12, 0.07, 0.4);
}

function bassNote(graph: Graph, f: number, t: number): void {
  partial(graph, f, t, BASS_GAIN, 0.8, 3.4);
  partial(graph, f * 2, t, BASS_GAIN * 0.25, 0.4, 2);
}

function scheduleChunk(graph: Graph, gen: number): void {
  if (!playing || gen !== generation) return;
  const { ctx } = graph;
  // If the page stalled and the marker came late, pick the tune up from now.
  if (nextTime < ctx.currentTime + 0.05) nextTime = ctx.currentTime + 0.12;

  for (let i = 0; i < BARS_PER_CHUNK; i++) {
    const bar = PHRASE[nextBar];
    bassNote(graph, bar.bass, nextTime);
    for (const n of bar.notes) bellNote(graph, n.f, nextTime + n.beat * BEAT);
    nextBar = (nextBar + 1) % PHRASE.length;
    nextTime += BAR;
  }

  const marker = ctx.createBufferSource();
  marker.buffer = ctx.createBuffer(1, 1, 22050);
  marker.connect(graph.music);
  marker.onended = () => {
    marker.onended = null;
    try {
      scheduleChunk(graph, gen);
    } catch {
      playing = false;
    }
  };
  keep(marker);
  marker.start(nextTime - BAR / 2);
}

export const musicBox = {
  get playing(): boolean {
    return playing;
  },

  start(graph: Graph): void {
    if (playing) return;
    playing = true;
    generation++;
    nextBar = 0;
    nextTime = graph.ctx.currentTime + 0.25;
    fadeTo(graph.ctx, graph.music.gain, MUSIC_BUS_GAIN, 1.2);
    scheduleChunk(graph, generation);
  },

  stop(graph: Graph): void {
    if (!playing) return;
    playing = false;
    generation++;
    const { ctx } = graph;
    fadeTo(ctx, graph.music.gain, 0, 0.4);
    const end = ctx.currentTime + 0.6;
    for (const node of [...live]) {
      node.onended = null;
      try {
        node.stop(end);
      } catch {
        /* a node that has already finished */
      }
    }
  },
};

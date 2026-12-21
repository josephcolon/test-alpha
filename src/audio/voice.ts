/**
 * Voice slots. A narrator clip plays only when its file was present at build
 * time (so nothing is ever requested that is not precached); otherwise the
 * line is carried by its caption alone. There is no speech synthesis.
 *
 * One clip at a time: a new line fades out the one before it. While a clip
 * plays the music ducks to silence. Every promise resolves, whatever happens.
 */
import { Scope } from '../core/time';
import { fadeTo, type Graph } from './graph';

/** If a clip has not loaded by then, the line goes by without it. */
const LOAD_PATIENCE_MS = 4000;
/** Extra time allowed past a clip's length before its promise is released anyway. */
const END_GRACE_MS = 1500;
const DUCK_DOWN_S = 0.3;
const DUCK_UP_S = 0.6;

const scope = new Scope();
const buffers = new Map<string, Promise<AudioBuffer | null>>();

interface Job {
  finish(): void;
}
let job: Job | null = null;

function load(graph: Graph, url: string): Promise<AudioBuffer | null> {
  let p = buffers.get(url);
  if (!p) {
    p = fetch(url)
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(String(res.status)))))
      .then(
        (data) =>
          new Promise<AudioBuffer | null>((resolve, reject) => {
            // The callback form works on every Safari; the returned promise is ignored on purpose.
            const maybe = graph.ctx.decodeAudioData(data, resolve, reject) as Promise<AudioBuffer> | undefined;
            maybe?.catch?.(() => {});
          }),
      )
      .catch(() => {
        buffers.delete(url); // allow another try later
        return null;
      });
    buffers.set(url, p);
  }
  return p;
}

export const voice = {
  /** Play the clip at `url`. Resolves when it ends, is replaced, is stopped, or cannot play. */
  play(graph: Graph, url: string, canPlay: () => boolean): Promise<void> {
    return new Promise<void>((resolve) => {
      job?.finish();

      let done = false;
      let src: AudioBufferSourceNode | null = null;
      let gain: GainNode | null = null;
      let cancelGuard: () => void = () => {};

      const me: Job = {
        finish(): void {
          if (done) return;
          done = true;
          cancelGuard();
          try {
            if (src && gain) {
              src.onended = null;
              fadeTo(graph.ctx, gain.gain, 0, 0.08);
              src.stop(graph.ctx.currentTime + 0.12);
            }
            if (job === me) {
              job = null;
              fadeTo(graph.ctx, graph.duck.gain, 1, DUCK_UP_S);
            }
          } catch {
            /* silence is always an acceptable outcome */
          }
          resolve();
        },
      };
      job = me;
      cancelGuard = scope.after(LOAD_PATIENCE_MS, me.finish);

      load(graph, url).then(
        (buffer) => {
          if (done) return;
          if (!buffer || !canPlay()) return me.finish();
          try {
            cancelGuard();
            cancelGuard = scope.after(buffer.duration * 1000 + END_GRACE_MS, me.finish);
            const { ctx } = graph;
            gain = ctx.createGain();
            gain.connect(graph.voice);
            src = ctx.createBufferSource();
            src.buffer = buffer;
            src.connect(gain);
            src.onended = me.finish;
            fadeTo(ctx, graph.duck.gain, 0, DUCK_DOWN_S);
            src.start();
          } catch {
            me.finish();
          }
        },
        () => me.finish(),
      );
    });
  },

  stop(): void {
    job?.finish();
  },
};

/**
 * Sound for Road Home. Rule one: nothing in the game depends on it.
 * Every function here is safe to call at any time, on any device, with the
 * phone on mute or with no Web Audio at all; the worst outcome is silence.
 *
 *  - effects: short synthesized sounds (recipes.ts, sfx.ts)
 *  - voice:   narrator clips that play only when their file exists (voice.ts)
 *  - music:   a slow music box, off by default (music.ts)
 *
 * All three go through one limiter (graph.ts). Settings are read live from
 * `state.settings`. In fast mode (tests) voice and music are skipped and
 * effects play without the long breath pads, so nothing ever waits on audio.
 */
import { clipAvailable } from '../content/lines';
import { clock } from '../core/time';
import { onStateChange, state } from '../state';
import { createGraph, playSilence, type Graph } from './graph';
import { musicBox } from './music';
import type { SfxName } from './recipes';
import { playSfx, type SfxOpts } from './sfx';
import { voice } from './voice';

export type { SfxName } from './recipes';
export type { SfxOpts } from './sfx';

let graph: Graph | null = null;
let broken = false;
let hidden = false;
let lastAvailable = false;
const watchers = new Set<(ok: boolean) => void>();

const fast = (): boolean => clock.animScale < 1;

/** Run something that touches Web Audio; any error becomes silence. */
function quietly(fn: () => void): void {
  try {
    fn();
  } catch {
    /* sound is optional */
  }
}

function available(): boolean {
  return graph !== null && graph.ctx.state === 'running';
}

function refresh(): void {
  const ok = available();
  if (!ok) voice.stop(); // a clip that can no longer be heard must not keep anyone waiting
  if (ok !== lastAvailable) {
    lastAvailable = ok;
    for (const fn of [...watchers]) quietly(() => fn(ok));
  }
  syncMusic();
}

function ensureGraph(): Graph | null {
  if (graph || broken) return graph;
  try {
    graph = createGraph();
    graph.ctx.addEventListener('statechange', refresh);
  } catch {
    broken = true;
    graph = null;
  }
  return graph;
}

function unlock(): void {
  quietly(() => {
    const g = ensureGraph();
    if (!g || hidden) return;
    // 'suspended' before the first gesture, 'interrupted' after a phone call on iOS.
    if (g.ctx.state !== 'running') {
      playSilence(g.ctx);
      const resumed = g.ctx.resume();
      if (resumed && typeof resumed.then === 'function') resumed.then(refresh, () => {});
    }
    refresh();
  });
}

function sfx(name: SfxName, opts?: SfxOpts): void {
  quietly(() => {
    if (!state.settings.effects || !graph || !available()) return;
    playSfx(graph, name, opts, fast());
  });
}

function say(lineId: string): Promise<void> {
  try {
    if (fast() || !state.settings.voice || !graph || !available() || !clipAvailable(lineId)) {
      return Promise.resolve();
    }
    const url = `${import.meta.env.BASE_URL}audio/vo/${lineId}.mp3`;
    return voice.play(graph, url, () => available() && state.settings.voice).catch(() => {});
  } catch {
    return Promise.resolve();
  }
}

function stopVoice(): void {
  quietly(() => voice.stop());
}

function syncMusic(): void {
  quietly(() => {
    if (!graph) return;
    const want = state.settings.music && available() && !hidden && !fast();
    if (want) musicBox.start(graph);
    else musicBox.stop(graph);
  });
}

function setHidden(isHidden: boolean): void {
  quietly(() => {
    if (hidden === isHidden) return;
    hidden = isHidden;
    if (!graph) return;
    if (hidden) {
      voice.stop();
      void graph.ctx.suspend().then(refresh, () => {});
    } else {
      // May be refused without a gesture; the next tap resumes it through unlock().
      void graph.ctx.resume().then(refresh, () => {});
    }
  });
}

export const audio = {
  /** Call inside every early user gesture; creates/resumes the AudioContext (iOS unlock) and plays a silent buffer. Safe to call repeatedly. */
  unlock,
  /** True when an AudioContext exists and is running. */
  available,
  /** Subscribe to availability changes (the HUD shows a muted-speaker icon while false). Called once immediately. */
  onAvailability(fn: (ok: boolean) => void): () => void {
    watchers.add(fn);
    quietly(() => fn(available()));
    return () => {
      watchers.delete(fn);
    };
  },
  /** Play an effect if effects are on and audio is available; otherwise do nothing. Never throws. */
  sfx,
  /** Play the narrator clip for a voice-line id if voice is on, the clip exists and audio is available. Resolves when the clip ends, or at once when skipped. A new say() fades out the previous clip. Never rejects. */
  say,
  stopVoice,
  /** Start or stop the music box to match settings; call after settings change. */
  syncMusic,
  /** Pause sound when the page is hidden; resume when it returns. */
  setHidden,
};

// Settings changed in the grown-up panel take effect at once.
onStateChange(() => {
  if (!state.settings.voice) stopVoice();
  syncMusic();
});

// iOS can drop the context back to 'suspended' or 'interrupted' at any time
// (phone call, alarm, app switch). Any later touch brings it back. Touch end,
// pointer up and click are the events Safari accepts as a gesture for audio.
if (typeof window !== 'undefined') {
  for (const type of ['pointerup', 'touchend', 'click', 'keydown'] as const) {
    window.addEventListener(type, unlock, { capture: true, passive: true });
  }
}

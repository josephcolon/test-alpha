/**
 * The game clock. All waits in the game go through here so that:
 *  - `?fast=1` can shorten every animation and idle timer for the bots,
 *  - everything pauses while the page is hidden, the phone is in portrait or
 *    the grown-up panel is open,
 *  - a Scope can cancel everything it started when a scene goes away.
 *
 * Logic never waits on `transitionend` / `animationend`; it waits on these timers.
 */

type Kind = 'anim' | 'idle';

interface Timer {
  remaining: number; // real ms left
  startedAt: number; // performance.now() when (re)started
  handle: ReturnType<typeof setTimeout> | null;
  fire: () => void;
}

const timers = new Set<Timer>();
const pauseReasons = new Set<string>();

let gameNow = 0; // game-clock ms; advances faster in fast mode, stops while paused
let lastReal = typeof performance !== 'undefined' ? performance.now() : 0;

export const clock = {
  /** Multiplier for animation durations (1 normally, small in fast mode). */
  animScale: 1,
  /** Multiplier for idle, hint and auto-advance timers. */
  idleScale: 1,
  get paused(): boolean {
    return pauseReasons.size > 0;
  },
  /** Monotonic game time in "design" ms: idle thresholds compare against this. */
  now(): number {
    sync();
    return gameNow;
  },
  /** Pause for a named reason ('hidden', 'portrait', 'panel'). Reasons stack. */
  pause(reason: string): void {
    if (pauseReasons.has(reason)) return;
    sync();
    const wasPaused = pauseReasons.size > 0;
    pauseReasons.add(reason);
    if (!wasPaused) {
      const t = performance.now();
      for (const tm of timers) {
        if (tm.handle !== null) {
          clearTimeout(tm.handle);
          tm.handle = null;
          tm.remaining = Math.max(0, tm.remaining - (t - tm.startedAt));
        }
      }
    }
  },
  resume(reason: string): void {
    if (!pauseReasons.delete(reason)) return;
    if (pauseReasons.size === 0) {
      lastReal = performance.now();
      for (const tm of timers) arm(tm);
    }
  },
  setFast(on: boolean): void {
    clock.animScale = on ? 0.12 : 1;
    clock.idleScale = on ? 0.2 : 1;
  },
};

function sync(): void {
  const t = performance.now();
  if (pauseReasons.size === 0) gameNow += (t - lastReal) / clock.idleScale;
  lastReal = t;
}

function arm(tm: Timer): void {
  tm.startedAt = performance.now();
  tm.handle = setTimeout(() => {
    tm.handle = null;
    timers.delete(tm);
    tm.fire();
  }, tm.remaining);
}

function startTimer(realMs: number, fire: () => void): () => void {
  const tm: Timer = { remaining: Math.max(0, realMs), startedAt: 0, handle: null, fire };
  timers.add(tm);
  if (!clock.paused) arm(tm);
  return () => {
    if (tm.handle !== null) clearTimeout(tm.handle);
    tm.handle = null;
    timers.delete(tm);
  };
}

/** Scaled animation duration in real ms. */
export const ms = (designMs: number): number => designMs * clock.animScale;
/** Scaled idle duration in real ms. */
export const idleMs = (designMs: number): number => designMs * clock.idleScale;

/**
 * A Scope owns timers, listeners and cleanups for one scene, activity or
 * component. After `dispose()` its pending waits never resolve, so an async
 * flow that belongs to a dead scene simply stops.
 */
export class Scope {
  private cleanups: Array<() => void> = [];
  private dead = false;

  get alive(): boolean {
    return !this.dead;
  }

  /** Resolves after a (scaled, pausable) animation-length wait. */
  wait(designMs: number): Promise<void> {
    return this.sleep(designMs, 'anim');
  }

  /** Resolves after a (scaled, pausable) idle-length wait. */
  idle(designMs: number): Promise<void> {
    return this.sleep(designMs, 'idle');
  }

  private sleep(designMs: number, kind: Kind): Promise<void> {
    return new Promise<void>((resolve) => {
      if (this.dead) return;
      const real = kind === 'anim' ? ms(designMs) : idleMs(designMs);
      const cancel = startTimer(real, () => {
        this.remove(cancel);
        if (!this.dead) resolve();
      });
      this.cleanups.push(cancel);
    });
  }

  /** Run fn after an idle-length wait. Returns a cancel function. */
  after(designMs: number, fn: () => void, kind: Kind = 'idle'): () => void {
    if (this.dead) return () => {};
    const real = kind === 'anim' ? ms(designMs) : idleMs(designMs);
    const cancel = startTimer(real, () => {
      this.remove(cancel);
      if (!this.dead) fn();
    });
    this.cleanups.push(cancel);
    return () => {
      cancel();
      this.remove(cancel);
    };
  }

  /** addEventListener that is removed on dispose. */
  listen<K extends keyof HTMLElementEventMap>(
    target: EventTarget,
    type: K | string,
    handler: (ev: any) => void,
    options?: AddEventListenerOptions | boolean,
  ): () => void {
    if (this.dead) return () => {};
    target.addEventListener(type, handler as EventListener, options);
    const off = (): void => target.removeEventListener(type, handler as EventListener, options);
    this.cleanups.push(off);
    return () => {
      off();
      this.remove(off);
    };
  }

  /** Register any cleanup. */
  add(cleanup: () => void): void {
    if (this.dead) {
      cleanup();
      return;
    }
    this.cleanups.push(cleanup);
  }

  /** A child scope that dies with this one (or earlier). */
  child(): Scope {
    const c = new Scope();
    const kill = (): void => c.dispose();
    this.add(kill);
    // A child that ends first unregisters itself, so a long-lived parent does not grow.
    c.add(() => this.remove(kill));
    return c;
  }

  dispose(): void {
    if (this.dead) return;
    this.dead = true;
    const list = this.cleanups;
    this.cleanups = [];
    for (let i = list.length - 1; i >= 0; i--) {
      try {
        list[i]();
      } catch {
        /* a failing cleanup must not block the rest */
      }
    }
  }

  private remove(fn: () => void): void {
    const i = this.cleanups.indexOf(fn);
    if (i >= 0) this.cleanups.splice(i, 1);
  }
}

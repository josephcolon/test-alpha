import { easeInOut } from './math.ts';
/**
 * Everything timed runs on game time through here, so it pauses with the game
 * and can be stepped by tests. Never use setTimeout in the lab.
 */
interface Job { t: number; dur: number; tick: ((k: number) => void) | null; done: (() => void) | null; dead: boolean; ease: (t: number) => number }
export type Cancel = () => void;
export class Tasks {
  private jobs: Job[] = [];
  /** Calls fn once, after `sec` seconds of game time. */
  after(sec: number, fn: () => void): Cancel { return this.add(sec, null, fn, easeInOut); }
  /** Calls tick(k) with k eased 0..1 for `sec` seconds, always ending on exactly 1, then done. */
  tween(sec: number, tick: (k: number) => void, done: (() => void) | null = null, ease: (t: number) => number = easeInOut): Cancel {
    return this.add(sec, tick, done, ease);
  }
  /** Promise forms, for actions with several beats. A cancelled wait never resolves. */
  wait(sec: number): Promise<void> { return new Promise((r) => { this.after(sec, r); }); }
  glide(sec: number, tick: (k: number) => void, ease: (t: number) => number = easeInOut): Promise<void> {
    return new Promise((r) => { this.tween(sec, tick, r, ease); });
  }
  private add(dur: number, tick: Job['tick'], done: Job['done'], ease: Job['ease']): Cancel {
    const job: Job = { t: 0, dur: Math.max(dur, 0.0001), tick, done, dead: false, ease };
    this.jobs.push(job);
    return () => { job.dead = true; };
  }
  /** Drop everything that was planned; nothing of it is called any more. */
  clear(): void { for (const j of this.jobs) j.dead = true; }
  update(dt: number): void {
    const n = this.jobs.length;
    for (let i = 0; i < n; i++) {
      const j = this.jobs[i]!;
      if (j.dead) continue;
      j.t += dt;
      const k = j.t >= j.dur ? 1 : j.t / j.dur;
      if (j.tick) j.tick(k >= 1 ? 1 : j.ease(k));
      if (k >= 1) { j.dead = true; if (j.done) j.done(); }
    }
    let w = 0;
    for (let i = 0; i < this.jobs.length; i++) { const j = this.jobs[i]!; if (!j.dead) this.jobs[w++] = j; }
    this.jobs.length = w;
  }
}

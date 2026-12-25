/** Watches how long frames take and trades sharpness for smoothness, in small steps nobody notices. */
import type { WebGLRenderer } from 'three';
const STEPS = [2, 1.75, 1.5, 1.25, 1];
export class Quality {
  /** Pixel ratio in use. */ ratio = 1; fps = 60;
  private step = 0; private avg = 16.7; private slow = 0; private good = 0; private tried = 0; private hold = 2; readonly fixed: boolean; private readonly r: WebGLRenderer; private readonly max: number; private readonly onChange: () => void;
  constructor(r: WebGLRenderer, fixed: number | null, onChange: () => void) { this.r = r; this.onChange = onChange; this.fixed = fixed !== null; this.max = Math.min(2, window.devicePixelRatio || 1); this.ratio = fixed ?? this.max; while (this.step < STEPS.length - 1 && STEPS[this.step]! > this.max) this.step++; r.setPixelRatio(this.ratio); }
  /** ms: real time between two frames. */
  frame(ms: number): void {
    if (ms > 250) return; this.avg += (ms - this.avg) * 0.06; this.fps = 1000 / this.avg; if (this.fixed) return; const s = ms / 1000; if (this.hold > 0) { this.hold -= s; return; }
    if (this.avg > 20.5) { this.slow += s; this.good = 0; if (this.slow > 1.2 && this.step < STEPS.length - 1) this.set(this.step + 1); } else { this.slow = 0; this.good += s; if (this.good > 25 && this.tried < 1 && this.step > 0 && STEPS[this.step - 1]! <= this.max) { this.tried++; this.set(this.step - 1); } }
  }
  private set(i: number): void { this.step = i; this.ratio = Math.min(this.max, STEPS[i]!); this.r.setPixelRatio(this.ratio); this.slow = this.good = 0; this.hold = 2; this.onChange(); }
}

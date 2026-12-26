/**
 * A button that a finger has to hold for three seconds, with a ring that fills. Children tap and
 * mash; grown-ups hold. It runs on the steps of the game, so tests can drive it.
 */
import { addIcon, icon } from '../ui/icons.ts';

addIcon('gear', '<path d="M27 5h10l2 8 6 3 8-3 5 9-6 6v8l6 6-5 9-8-3-6 3-2 8H27l-2-8-6-3-8 3-5-9 6-6v-8l-6-6 5-9 8 3 6-3z" fill="#8a80a8"/><circle cx="32" cy="32" r="9" fill="#fffaf0"/>');

export const HOLD = 3;

export class Hold {
  readonly el: HTMLButtonElement;
  private t = -1;
  private readonly fill: SVGCircleElement;
  private readonly done: () => void;

  constructor(name: string, label: string, text: string, cls: string, done: () => void) {
    const b = (this.el = document.createElement('button'));
    b.type = 'button';
    b.className = 'hold ' + cls;
    b.dataset.tap = label;
    b.setAttribute('aria-label', label);
    b.innerHTML = `<span class="dial"><svg class="round" viewBox="0 0 64 64"><circle cx="32" cy="32" r="29"/><circle class="full" cx="32" cy="32" r="29" pathLength="100"/></svg>${icon(name)}</span>${text ? `<em>${text}</em>` : ''}`;
    this.fill = b.querySelector('.full')!;
    this.done = done;
    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      this.t = 0;
      try { b.setPointerCapture(e.pointerId); } catch { /* gone already */ }
    });
    const off = (): void => { this.t = -1; this.show(0); };
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) b.addEventListener(t, off);
  }

  private show(k: number): void {
    this.fill.style.strokeDashoffset = String(100 - 100 * k);
  }

  tick(dt: number): void {
    if (this.t < 0) return;
    this.t += dt;
    this.show(Math.min(1, this.t / HOLD));
    if (this.t < HOLD) return;
    this.t = -1;
    this.show(0);
    this.done();
  }
}

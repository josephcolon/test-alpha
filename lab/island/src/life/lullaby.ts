/**
 * The last little game of the day. While both sleep, a few stars come out over the house. Each one
 * that is touched lights up, plays the next note of a lullaby, and holds hands with the one before,
 * until together they are a picture in the sky: a heart, a boat, a house, a fish, a crown. Nothing
 * waits for it: the stars that nobody touches join by themselves.
 */
import type { Island } from '../island.ts';

/** Pictures as points in a box of 100 x 60, in the order they are joined; closed ones end where they began. */
const PICTURES: readonly (readonly (readonly [number, number])[])[] = [
  [[50, 56], [22, 32], [26, 10], [50, 20], [74, 10], [78, 32], [50, 56]],
  [[20, 40], [32, 56], [68, 56], [80, 40], [50, 40], [50, 6], [74, 32], [50, 32]],
  [[28, 56], [28, 30], [50, 8], [72, 30], [72, 56], [28, 56]],
  [[14, 14], [14, 48], [36, 31], [58, 12], [84, 31], [58, 50], [36, 31], [14, 14]],
  [[24, 52], [18, 16], [36, 34], [50, 10], [64, 34], [82, 16], [76, 52], [24, 52]],
];
/** A slow tune of my own, three notes to a sigh: steps of the scale of "chime". */
const TUNE = [1, 1.25, 1.5, 1.25, 1.125, 1.333, 1.5, 1.125, 1];
/** Seconds until the first star joins by itself, and between the next ones. */
const PATIENCE = 9, NEXT = 1.6;

const STAR = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 8c3 14 8 20 22 24-14 4-19 10-22 24-3-14-8-20-22-24 14-4 19-10 22-24z"/></svg>';

export class Lullaby {
  private readonly el = document.createElement('div');
  private readonly line: SVGPolylineElement;
  private readonly stars: HTMLElement[] = [];
  private readonly points: readonly (readonly [number, number])[];
  /** Stars of the picture without doubles, and which of them each point is. */
  private readonly own: number[] = [];
  private readonly lit = new Set<number>();
  private note = 0;
  private quiet = 0;
  private done = false;
  private readonly is: Island;
  private readonly then: () => void;

  constructor(is: Island, then: () => void) {
    this.is = is;
    this.then = then;
    // Another picture every night, in turn.
    const n = is.global.get<number>('nights', 0), at = Number.isFinite(n) ? n : 0;
    is.global.set('nights', at + 1);
    this.points = PICTURES[at % PICTURES.length]!;
    this.el.className = 'lullaby';
    this.el.innerHTML = '<svg class="line" viewBox="0 0 100 60" preserveAspectRatio="none"><polyline points="" vector-effect="non-scaling-stroke"/></svg>';
    this.line = this.el.querySelector('polyline')!;
    this.points.forEach((p, i) => {
      const same = this.points.findIndex((q) => q[0] === p[0] && q[1] === p[1]);
      if (same < i) { this.own.push(this.own[same]!); return; }
      const b = document.createElement('button'), k = this.stars.length;
      b.type = 'button';
      b.innerHTML = STAR;
      b.dataset.tap = 'a star';
      b.setAttribute('aria-label', 'a star');
      b.style.left = p[0] + '%';
      b.style.top = (p[1] / 60) * 100 + '%';
      b.style.animationDelay = `${(k * 0.35).toFixed(2)}s`;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.light(k); });
      this.stars.push(b);
      this.own.push(k);
      this.el.append(b);
    });
    is.ui.root.append(this.el);
  }

  private light(k: number): void {
    this.quiet = 0;
    // A star that shines already still sings: it can be played like a music box.
    this.is.sound.play('chime', { gain: 0.45, pitch: TUNE[this.note++ % TUNE.length]! * 0.75 });
    const s = this.stars[k]!;
    s.classList.remove('sung');
    void s.offsetWidth;
    s.classList.add('lit', 'sung');
    if (this.lit.has(k) || this.done) return;
    this.lit.add(k);
    this.draw();
    if (this.lit.size === this.stars.length) this.finish();
  }

  /** Lines between neighbours of the picture that shine both. */
  private draw(): void {
    let d = '';
    // A polyline cannot jump, so only the first unbroken run is drawn; the rest comes with the missing star.
    let from = 0;
    for (let i = 0; i < this.own.length; i++) if (!this.lit.has(this.own[i]!)) { if (d) break; from = i + 1; } else if (i >= from) d += `${this.points[i]![0]},${this.points[i]![1]} `;
    this.line.setAttribute('points', d.trim());
  }

  private finish(): void {
    this.done = true;
    this.el.classList.add('whole');
    this.is.sound.play('sparkle', { gain: 0.4, pitch: 0.7 });
    this.is.tasks.after(2.2, this.then);
  }

  update(dt: number): void {
    if (this.done) return;
    this.quiet += dt;
    if (this.quiet < PATIENCE) return;
    this.quiet = PATIENCE - NEXT;
    const k = this.own.find((i) => !this.lit.has(i));
    if (k !== undefined) { const keep = this.quiet; this.light(k); this.quiet = keep; }
  }

  close(): void {
    this.el.remove();
  }

  state(): unknown {
    return { stars: this.stars.length, lit: this.lit.size, whole: this.done };
  }
}

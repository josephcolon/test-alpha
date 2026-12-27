/** The thin layer over the picture: touch surface, big arrow, green tick, the plan in small pictures, and the showing hand. */
import { addIcon, icon } from '../ui/icons.ts';
import type { Half, Hint } from './types.ts';
import { sayStep } from './words.ts';
import './bench.css';

addIcon(
  'bn:exit',
  '<path d="M27 12 9 32l18 20" fill="none" stroke="#ff8a7a" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 32h30c8 0 13 5 13 13" fill="none" stroke="#ff8a7a" stroke-width="11" stroke-linecap="round"/>',
);
addIcon(
  'bn:tick',
  '<path d="m12 34 14 14 27-31" fill="none" stroke="#fffaf0" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>',
);
const HAND =
  '<svg viewBox="0 0 64 64"><path d="M24 34V12a6 6 0 0 1 12 0v16l12 3c5 1 7 4 6 9l-2 12c-1 5-4 8-9 8H32c-4 0-7-2-9-5l-9-14c-3-5 3-10 7-6z" fill="#fffaf0" stroke="#e3cfbb" stroke-width="2.5" stroke-linejoin="round"/></svg>';
export interface OverlayHooks {
  down(id: number, x: number, y: number): void;
  move(id: number, x: number, y: number): void;
  up(id: number, lost: boolean): void;
  exit(): void;
  /** The other child agrees to go. */
  agree(): void;
  tick(half: Half): void;
}
export interface Insets {
  l: number;
  r: number;
  t: number;
  b: number;
}

export class Overlay {
  readonly root: HTMLElement;
  readonly sheet: HTMLElement;
  readonly insets: Insets = { l: 0, r: 0, t: 0, b: 0 };
  private readonly ticks: HTMLButtonElement[] = [];
  /** The step in hand, as on the guide's card out on the isle: its picture and what to do. */
  private readonly card: HTMLElement;
  private readonly plan: HTMLElement;
  private readonly steps: readonly { id: string; icon: string }[];
  private readonly hands: HTMLElement[] = [];
  private readonly also: HTMLElement;
  private left = 0;
  private top = 0;
  private readonly shown = [false, false];
  constructor(layer: HTMLElement, hooks: OverlayHooks, steps: readonly { id: string; icon: string }[], two: boolean) {
    const root = document.createElement('div');
    root.className = 'bn';
    this.root = root;
    const at = (e: PointerEvent): [number, number] => [e.clientX - this.left, e.clientY - this.top];
    root.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      e.preventDefault();
      try {
        root.setPointerCapture(e.pointerId);
      } catch {
        /* the finger is gone already */
      }
      hooks.down(e.pointerId, ...at(e));
    });
    root.addEventListener('pointermove', (e) => {
      hooks.move(e.pointerId, ...at(e));
    });
    root.addEventListener('pointerup', (e) => hooks.up(e.pointerId, false));
    for (const t of ['pointercancel', 'lostpointercapture'] as const)
      root.addEventListener(t, (e) => hooks.up(e.pointerId, true));
    for (const t of ['contextmenu', 'selectstart', 'dragstart', 'touchmove', 'touchstart'])
      root.addEventListener(
        t,
        (e) => {
          if (e.cancelable) e.preventDefault();
        },
        { passive: false },
      );
    // The arrow acts when the finger leaves it, so a resting palm does nothing; the tick acts at once.
    const exit = this.button('bn-exit', 'bn:exit', 'bench-exit', (down) => {
      if (!down) hooks.exit();
    });
    root.append(exit);
    this.also = this.button('bn-exit bn-also', 'bn:exit', 'bench-exit-too', (down) => {
      if (!down) hooks.agree();
    });
    root.append(this.also);
    this.plan = document.createElement('div');
    this.plan.className = 'bn-plan';
    this.card = document.createElement('div');
    this.card.className = 'bn-card';
    this.steps = steps;
    for (const s of steps) {
      const i = document.createElement('i');
      i.innerHTML = icon(s.icon) + `<b>${icon('bn:tick')}</b>`;
      this.plan.append(i);
    }
    root.append(this.card, this.plan);
    for (const h of [0, 1] as const) {
      const t = this.button('bn-tick', 'bn:tick', 'bench-done', (down) => {
        if (down && this.shown[h]) hooks.tick(h);
      });
      t.dataset.half = String(h);
      this.ticks.push(t);
      if (h === 0 && !two) t.style.display = 'none';
      root.append(t);
      const g = document.createElement('div');
      g.className = 'bn-hand';
      g.innerHTML = HAND;
      this.hands.push(g);
      root.append(g);
    }
    this.sheet = document.createElement('div');
    this.sheet.className = 'bn-sheet';
    root.append(this.sheet);
    layer.append(root);
  }
  private button(cls: string, pic: string, tap: string, act: (down: boolean) => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.innerHTML = icon(pic);
    b.dataset.tap = tap;
    let on = -1;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      on = e.pointerId;
      b.classList.add('down');
      act(true);
    });
    b.addEventListener('pointerup', (e) => {
      e.stopPropagation();
      b.classList.remove('down');
      if (on === e.pointerId) {
        on = -1;
        const r = b.getBoundingClientRect();
        if (e.clientX > r.left - 20 && e.clientX < r.right + 20 && e.clientY > r.top - 20 && e.clientY < r.bottom + 20)
          act(false);
      }
    });
    b.addEventListener('pointercancel', () => {
      on = -1;
      b.classList.remove('down');
    });
    return b;
  }
  resize(trayPx: number, pickTop: number): void {
    const r = this.root.getBoundingClientRect(),
      s = getComputedStyle(this.root);
    this.left = r.left;
    this.top = r.top;
    this.insets.l = parseFloat(s.paddingLeft) || 0;
    this.insets.r = parseFloat(s.paddingRight) || 0;
    this.insets.t = parseFloat(s.paddingTop) || 0;
    this.insets.b = parseFloat(s.paddingBottom) || 0;
    for (const [h, t] of this.ticks.entries()) {
      t.style.bottom = `${Math.max(trayPx, this.insets.b + 24) + pickTop}px`;
      t.style[h ? 'right' : 'left'] = `${Math.max(14, h ? this.insets.r : this.insets.l) + 4}px`;
    }
  }
  setPlan(now: number): void {
    const s = this.steps[now];
    this.card.classList.toggle('on', s !== undefined);
    if (s) {
      this.card.innerHTML = `<span>${icon(s.icon)}</span><em>${sayStep(s)}</em>`;
      this.card.dataset.step = s.id;
      // The same card again, but a new thing: it swells once.
      this.card.classList.remove('new');
      void this.card.offsetWidth;
      this.card.classList.add('new');
    }
    for (let i = 0; i < this.plan.children.length; i++)
      this.plan.children[i]!.className = i < now ? 'done' : i === now ? 'now' : '';
  }
  tick(h: Half, on: boolean, said: boolean, call: boolean): void {
    if (this.shown[h] !== on) {
      this.shown[h] = on;
      this.ticks[h]!.classList.toggle('on', on);
    }
    this.ticks[h]!.classList.toggle('said', said);
    this.ticks[h]!.classList.toggle('call', call && on && !said);
  }
  /** A second arrow on the side of the child who is still working: come along? Null takes it away. */
  askToGo(h: Half | null): void {
    this.also.classList.toggle('on', h !== null);
    if (h !== null) this.also.classList.toggle('right', h === 1);
  }
  private readonly tickSpot = { x: 0, y: 0 };
  tickAt(h: Half): { x: number; y: number } {
    const r = this.ticks[h]!.getBoundingClientRect();
    // The same object every time: this is asked in every frame while the hand points at the tick.
    this.tickSpot.x = r.left - this.left + r.width / 2;
    this.tickSpot.y = r.top - this.top + r.height / 2;
    return this.tickSpot;
  }
  /** The little hand shows the motion of a hint over and over; `t` is how long it has been showing. */
  hand(h: Half, hint: Hint | null, t: number): void {
    const e = this.hands[h]!;
    if (!hint) {
      if (e.classList.contains('on')) e.classList.remove('on');
      return;
    }
    let x = hint.x,
      y = hint.y,
      s = 1;
    const c = (t % 1.7) / 1.7,
      w = Math.sin(t * 5.2),
      ease = c * c * (3 - 2 * c);
    switch (hint.motion) {
      case 'turn':
        x += Math.cos(t * 3.4) * 30;
        y += Math.sin(t * 3.4) * 30;
        break;
      case 'tap':
        s = 1 - Math.max(0, w) * 0.16;
        y += Math.max(0, w) * 7;
        break;
      case 'pump':
        y += w * 26;
        break;
      case 'rub':
        x += w * 38;
        y += Math.sin(t * 2.6) * 10;
        break;
      case 'line':
      case 'carry':
        x += (hint.tx - hint.x) * ease;
        y += (hint.ty - hint.y) * ease;
        s = c < 0.08 || c > 0.92 ? 1.08 : 0.94;
        break;
    }
    e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${s.toFixed(3)})`;
    if (!e.classList.contains('on')) e.classList.add('on');
  }
  dispose(): void {
    this.root.remove();
  }
}

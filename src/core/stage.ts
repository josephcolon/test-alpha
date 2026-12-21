/**
 * The stage: one fixed-ratio play field that scales to any landscape screen.
 *
 * - The play FIELD is 694 x 390 design units and always fully visible and
 *   centred. Every control lives inside the field.
 * - 1rem = 10 design units, so CSS sizes written in rem scale with the screen
 *   and stay crisp (no transform scaling). Use U(n) from dom.ts.
 * - Wider screens (notched phones are ~845 units wide) show up to 75.5 units
 *   of scenery "bleed" on each side. Nothing interactive goes there, which
 *   keeps controls clear of the notch and gives hands a place to hold.
 * - Safe-area insets shrink the field further if they are ever larger than
 *   the bleed. The bottom inset is exposed as --safe-b for the HUD.
 */
import { flags } from './flags';
import type { Side } from './types';

export const FIELD_W = 694;
export const FIELD_H = 390;
export const STAGE_MAX_W = 845;

type ResizeListener = () => void;
const listeners = new Set<ResizeListener>();

let rootEl: HTMLElement;
let fieldEl: HTMLElement;
let probeEl: HTMLElement;

export const stage = {
  /** #stage: the visible area including scenery bleed. Clips its content. */
  get root(): HTMLElement {
    return rootEl;
  },
  /** #field: the 694 x 390 unit play field. Scenes and HUD mount here. */
  get field(): HTMLElement {
    return fieldEl;
  },
  /** CSS px per design unit. */
  u: 1,
  /** Design units of scenery visible beyond each side of the field (0..75.5). */
  bleed: 0,
  /** Safe-area insets in CSS px. */
  safe: { left: 0, right: 0, top: 0, bottom: 0 },

  mount(parent: HTMLElement): void {
    probeEl = document.createElement('div');
    probeEl.setAttribute('aria-hidden', 'true');
    probeEl.style.cssText =
      'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
      'padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);';
    rootEl = document.createElement('div');
    rootEl.id = 'stage';
    fieldEl = document.createElement('div');
    fieldEl.id = 'field';
    rootEl.append(fieldEl);
    parent.append(probeEl, rootEl);
    layout();
    window.addEventListener('resize', layout);
    window.addEventListener('orientationchange', () => setTimeout(layout, 60));
    window.visualViewport?.addEventListener('resize', layout);
  },

  onResize(fn: ResizeListener): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  /** Client (CSS px) coordinates -> field design units. */
  toField(clientX: number, clientY: number): { x: number; y: number } {
    const r = fieldEl.getBoundingClientRect();
    return { x: (clientX - r.left) / stage.u, y: (clientY - r.top) / stage.u };
  },

  /** Which half of the screen a client x coordinate is on. */
  sideOf(clientX: number): Side {
    const r = fieldEl.getBoundingClientRect();
    return clientX < r.left + r.width / 2 ? 'left' : 'right';
  },

  /** True when the viewport is taller than it is wide. */
  isPortrait(): boolean {
    return window.innerHeight > window.innerWidth;
  },
};

function readSafe(): { left: number; right: number; top: number; bottom: number } {
  if (flags.safe.length >= 2) {
    return { left: flags.safe[0], right: flags.safe[1], top: 0, bottom: flags.safe[2] ?? 0 };
  }
  const cs = getComputedStyle(probeEl);
  const n = (v: string): number => {
    const x = parseFloat(v);
    return Number.isFinite(x) ? x : 0;
  };
  return { left: n(cs.paddingLeft), right: n(cs.paddingRight), top: n(cs.paddingTop), bottom: n(cs.paddingBottom) };
}

function layout(): void {
  const W = Math.max(1, window.innerWidth);
  const H = Math.max(1, window.innerHeight);
  const safe = readSafe();
  // In portrait the "turn me sideways" card covers the game; size for the rotated screen.
  const w = Math.max(W, H);
  const h = Math.min(W, H);
  const portrait = H > W;
  const sideInset = portrait ? 0 : Math.max(safe.left, safe.right);
  const u = Math.max(0.2, Math.min(h / FIELD_H, (w - 2 * sideInset) / FIELD_W));
  stage.u = u;
  stage.safe = safe;
  stage.bleed = Math.max(0, Math.min((w / u - FIELD_W) / 2, (STAGE_MAX_W - FIELD_W) / 2));
  const html = document.documentElement;
  html.style.fontSize = `${u * 10}px`;
  html.style.setProperty('--safe-b', `${portrait ? 0 : safe.bottom}px`);
  html.style.setProperty('--safe-l', `${portrait ? 0 : safe.left}px`);
  html.style.setProperty('--safe-r', `${portrait ? 0 : safe.right}px`);
  html.classList.toggle('is-portrait', portrait);
  for (const fn of listeners) fn();
}

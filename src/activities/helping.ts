/**
 * What the waiting player's help leaves behind: a string of bunting on their
 * own side of the sky, one little flag for every time they helped. It hangs
 * there until the stop ends and waves at the celebration, so waiting makes
 * something too. It is only a picture: never a button, a score or a goal.
 */
import { animate, EASE, motion } from '../core/anim';
import { el, U } from '../core/dom';
import type { Scope } from '../core/time';
import type { DyeColor, Side } from '../core/types';
import { DYE, dyeDeep, dyeLight } from '../art';
import { circle, ellipse, path, rect, soft, starPath, stroke, svg } from '../art/toy';
import { popIn } from '../ui/fx';

/** Flags on a full string. Further helps make the flags wave instead. */
export const FLAGS = 6;
/** Beside the caption, under the banner: nothing else of a stop is up here. */
const W = 126;
const TOP = 68;
const COLOURS: readonly DyeColor[] = ['pink', 'yellow', 'aqua', 'purple', 'orange', 'green'];

/** How far the string hangs down at x (0..W). */
const sag = (x: number): number => 5 + 13 * (1 - ((2 * x) / W - 1) ** 2);
const flagX = (i: number): number => 14 + (i * (W - 28)) / (FLAGS - 1);

function flagSvg(i: number): string {
  const c = COLOURS[i % COLOURS.length];
  const mark = [
    soft(starPath(13, 11, 4.6), '#ffffff', 1.4),
    path('M13 16C7.6 12 6 9.4 7 7C8.2 4.8 11.6 4.8 13 7.4C14.4 4.8 17.8 4.8 19 7C20 9.4 18.4 12 13 16Z', '#ffffff'),
    circle(13, 10.4, 4.4, '#ffffff'),
  ][i % 3];
  return svg('0 0 26 30', soft('M3 3H23L13 26Z', dyeDeep(c), 4, { transform: 'translate(0 1.6)' }) + soft('M3 3H23L13 26Z', DYE[c], 4) + rect(2, 1.4, 22, 3.6, 1.8, dyeLight(c)) + mark);
}

export interface Bunting {
  add(): void;
  /** All together, once. */
  wave(): void;
}

export function makeBunting(parent: HTMLElement, side: Side, scope: Scope): Bunting {
  let line: HTMLElement | null = null;
  const flags: HTMLElement[] = [];
  let next = 0;
  const swing = (f: HTMLElement, delay = 0): void => {
    if (motion.reduced) return;
    void animate(f, [{ transform: 'rotate(0deg)' }, { transform: 'rotate(9deg)', offset: 0.3 }, { transform: 'rotate(-7deg)', offset: 0.7 }, { transform: 'rotate(0deg)' }], { duration: 900, delay, easing: EASE, hold: false }, scope);
  };
  const place = (w: number, h: number, x: number, y: number, markup: string, cls = ''): HTMLElement => {
    const d = el('div', { class: `act-flag ${cls}`.trim() });
    d.style.cssText = `left:${U(x)};top:${U(y)};width:${U(w)};height:${U(h)};`;
    d.innerHTML = markup;
    return d;
  };
  return {
    add() {
      if (!line) {
        line = place(W, 48, side === 'left' ? 4 : 694 - 4 - W, TOP, svg(`0 0 ${W} 48`, stroke(`M2 5Q${W / 2} 31 ${W - 2} 5`, '#fffaf2', 3)), 'act-bunting');
        parent.append(line);
        scope.add(() => line?.remove());
        void animate(line, [{ opacity: 0 }, { opacity: 1 }], { duration: 400 }, scope);
      }
      if (flags.length < FLAGS) {
        // From the middle of the field outwards or inwards makes no odds: left to right, like reading.
        const i = flags.length;
        const x = flagX(i);
        const f = place(22, 25, x - 11, sag(x) - 1, flagSvg(i));
        line.append(f);
        flags.push(f);
        void popIn(f.firstElementChild as Element, scope, 420);
        return;
      }
      swing(flags[next % FLAGS]);
      next += 1;
    },
    wave() {
      flags.forEach((f, i) => swing(f, i * 70));
    },
  };
}

/* ---------- Pictures the helper sends ---------- */

/** A note of a little tune (viewBox 0 0 30 34). */
export const tuneSvg = (c: DyeColor): string => svg('0 0 30 34', ellipse(9, 27, 7, 5.4, DYE[c], { transform: 'rotate(-16 9 27)' }) + stroke('M15 26V6Q24 7 25 15', DYE[c], 3.6));

/** A hand mirror to look into (viewBox 0 0 60 86). */
export const mirrorSvg = (): string =>
  svg('0 0 60 86', rect(24, 50, 12, 34, 6, dyeDeep('gold')) + rect(24, 48, 12, 34, 6, DYE.gold) + ellipse(30, 30, 27, 29, dyeDeep('gold')) + ellipse(30, 28, 27, 28, DYE.gold) + ellipse(30, 28, 20.5, 21.5, '#d9f0fb') + stroke('M20 32L32 14M25 41L42 17', '#ffffff', 4.4, { opacity: 0.85 }) + circle(30, 1.8, 3.4, DYE.pink));

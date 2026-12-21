/**
 * The demonstration hand: it shows what to tap, so nothing depends on reading
 * or on sound. One shared hand so it looks and moves the same in every scene.
 */
import { HAND, handSvg } from '../art';
import { animate, EASE, motion } from '../core/anim';
import { at, el, sprite, U } from '../core/dom';
import type { Scope } from '../core/time';

export interface Point {
  x: number;
  y: number;
}

export interface DemoHand {
  /** One demonstration tap at a point (design units, relative to the layer). Resolves when the hand has gone again. */
  tap(x: number, y: number): Promise<void>;
  /**
   * Keep demonstrating at the point `where()` returns (null skips a round):
   * first after `firstMs` of idle time, then every `everyMs`.
   */
  loop(where: () => Point | null, opts?: { firstMs?: number; everyMs?: number }): void;
  /** Stop looping and hide the hand. */
  stop(): void;
}

/** Create a hand inside `layer` (an element whose top-left is the origin of the coordinates you will pass). */
export function createDemoHand(layer: HTMLElement, scope: Scope): DemoHand {
  const hand = sprite(handSvg(), HAND.w, HAND.h, HAND.tipX / HAND.w, HAND.tipY / HAND.h);
  hand.classList.add('rh-hand');
  hand.style.opacity = '0';
  hand.style.zIndex = '5';
  const ring = el('div', { class: 'rh-hand-ring' });
  ring.style.cssText =
    `position:absolute;left:0;top:0;width:${U(44)};height:${U(44)};margin:${U(-22)} 0 0 ${U(-22)};` +
    'border-radius:50%;border:0.4rem solid var(--gold);opacity:0;pointer-events:none;will-change:transform;z-index:4;';
  layer.append(ring, hand);
  scope.add(() => {
    hand.remove();
    ring.remove();
  });

  let run: Scope | null = null;

  const one = async (x: number, y: number, s: Scope): Promise<void> => {
    const far = at(x + 30, y + 34, 1);
    const near = at(x, y, 1);
    const down = at(x, y, 0.9);
    if (motion.reduced) {
      hand.style.transform = near;
      await animate(hand, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 }, s);
    } else {
      hand.style.transform = far;
      await animate(
        hand,
        [
          { transform: far, opacity: 0 },
          { transform: near, opacity: 1 },
        ],
        { duration: 520, easing: EASE },
        s,
      );
    }
    ring.style.transform = `translate(${U(x)}, ${U(y)}) scale(0.4)`;
    void animate(
      ring,
      [
        { transform: `translate(${U(x)}, ${U(y)}) scale(0.4)`, opacity: 0.9 },
        { transform: `translate(${U(x)}, ${U(y)}) scale(1.5)`, opacity: 0 },
      ],
      { duration: 600, easing: EASE },
      s,
    );
    await animate(hand, [{ transform: near }, { transform: down }], { duration: 180, easing: EASE }, s);
    await animate(hand, [{ transform: down }, { transform: near }], { duration: 220, easing: EASE }, s);
    await s.wait(320);
    await animate(hand, [{ opacity: 1 }, { opacity: 0 }], { duration: 320 }, s);
  };

  const stop = (): void => {
    run?.dispose();
    run = null;
    hand.style.opacity = '0';
    ring.style.opacity = '0';
  };

  return {
    tap(x, y) {
      stop();
      const s = (run = scope.child());
      return one(x, y, s);
    },
    loop(where, opts = {}) {
      stop();
      const s = (run = scope.child());
      const first = opts.firstMs ?? 4000;
      const every = opts.everyMs ?? 3200;
      const cycle = async (): Promise<void> => {
        await s.idle(first);
        while (s.alive) {
          const p = where();
          if (p) await one(p.x, p.y, s);
          await s.idle(every);
        }
      };
      void cycle();
    },
    stop,
  };
}

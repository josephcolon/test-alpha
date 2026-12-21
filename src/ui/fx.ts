/**
 * Small shared motions, so every lane moves the same way. They animate only
 * transform and opacity, run 200-600 ms with calm easing, and never flash or
 * shake. With motion reduced they become soft fades.
 *
 * Pass an element that is NOT positioned with an inline transform. Sprites
 * are: animate the sprite's inner element (its <svg>) instead.
 */
import { animate, EASE, EASE_OUT, motion } from '../core/anim';
import type { Scope } from '../core/time';

/** "Not this one": two small tilts. Never a shake, never red. */
export function wobble(node: Element, scope?: Scope): Promise<void> {
  if (motion.reduced) {
    return animate(node, [{ opacity: 1 }, { opacity: 0.6 }, { opacity: 1 }], { duration: 400, hold: false }, scope);
  }
  return animate(
    node,
    [
      { transform: 'rotate(0deg)' },
      { transform: 'rotate(-5deg)', offset: 0.25 },
      { transform: 'rotate(4deg)', offset: 0.6 },
      { transform: 'rotate(0deg)' },
    ],
    { duration: 480, easing: EASE, hold: false },
    scope,
  );
}

/** Tap feedback: a soft press and release. */
export function press(node: Element, scope?: Scope): Promise<void> {
  if (motion.reduced) return Promise.resolve();
  return animate(
    node,
    [{ transform: 'scale(1)' }, { transform: 'scale(0.94)', offset: 0.4 }, { transform: 'scale(1)' }],
    { duration: 260, easing: EASE, hold: false },
    scope,
  );
}

/** Appear: grow from small and settle (no overshoot). Leaves the element visible. */
export function popIn(node: Element, scope?: Scope, duration = 380): Promise<void> {
  const from = motion.reduced ? 'scale(1)' : 'scale(0.6)';
  return animate(
    node,
    [
      { transform: from, opacity: 0 },
      { transform: 'scale(1)', opacity: 1 },
    ],
    { duration, easing: EASE_OUT },
    scope,
  );
}

/** Disappear: shrink a little and fade. Leaves the element invisible. */
export function popOut(node: Element, scope?: Scope, duration = 320): Promise<void> {
  const to = motion.reduced ? 'scale(1)' : 'scale(0.8)';
  return animate(
    node,
    [
      { transform: 'scale(1)', opacity: 1 },
      { transform: to, opacity: 0 },
    ],
    { duration, easing: EASE },
    scope,
  );
}

/** A small happy hop on the spot. `lift` is in rem (1rem = 10 units). */
export function bounce(node: Element, scope?: Scope, lift = 1): Promise<void> {
  if (motion.reduced) return Promise.resolve();
  return animate(
    node,
    [
      { transform: 'translateY(0)' },
      { transform: `translateY(${-lift}rem)`, offset: 0.45 },
      { transform: 'translateY(0)' },
    ],
    { duration: 520, easing: EASE, hold: false },
    scope,
  );
}

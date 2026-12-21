/**
 * One-shot animations on transform and opacity only (compositor friendly).
 * Completion is driven by the game clock, never by animation events.
 * Looping idle motion (soft pulses) is done with CSS classes instead.
 */
import { ms, Scope } from './time';

/** Calm default easing: ease-in-out. */
export const EASE = 'cubic-bezier(0.45, 0, 0.55, 1)';
/** Gentle settle for things that land. */
export const EASE_OUT = 'cubic-bezier(0.22, 0.8, 0.36, 1)';

export const motion = {
  /** True when the grown-up setting or the OS asks for reduced motion. */
  reduced: false,
};

export interface AnimOpts {
  /** Design ms (300-600 for most things). */
  duration: number;
  delay?: number;
  easing?: string;
  /** Keep the last keyframe as inline style when done (default true). */
  hold?: boolean;
}

const fallbackScope = new Scope();

/**
 * Animate an element through keyframes. Only `transform` and `opacity` may be
 * animated. Resolves when the (scaled) duration has passed on the game clock.
 */
export function animate(
  node: Element,
  keyframes: Keyframe[],
  opts: AnimOpts,
  scope: Scope = fallbackScope,
): Promise<void> {
  const delay = opts.delay ?? 0;
  const hold = opts.hold ?? true;
  const last = keyframes[keyframes.length - 1] ?? {};
  let anim: Animation | null = null;
  if (typeof (node as HTMLElement).animate === 'function') {
    try {
      anim = (node as HTMLElement).animate(keyframes, {
        duration: Math.max(1, ms(opts.duration)),
        delay: ms(delay),
        easing: opts.easing ?? EASE,
        fill: 'both',
      });
    } catch {
      anim = null;
    }
  }
  const finish = (): void => {
    if (hold) {
      const style = (node as HTMLElement).style;
      if (typeof last.transform === 'string') style.transform = last.transform;
      if (last.opacity !== undefined && last.opacity !== null) style.opacity = String(last.opacity);
    }
    try {
      anim?.cancel();
    } catch {
      /* already gone */
    }
  };
  // The animation lives in a child scope, so its cleanup goes away with it and long-lived scopes do not grow.
  const own = scope.child();
  own.add(() => {
    try {
      anim?.cancel();
    } catch {
      /* already gone */
    }
  });
  return own.wait(opts.duration + delay).then(() => {
    finish();
    own.dispose();
  });
}

/** Fade an element in or out. */
export function fade(node: Element, to: 0 | 1, duration = 400, scope?: Scope): Promise<void> {
  const from = to === 1 ? 0 : 1;
  return animate(node, [{ opacity: from }, { opacity: to }], { duration }, scope);
}

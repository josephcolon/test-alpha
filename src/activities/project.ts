/**
 * Little projects. CONTRACT for defs with several steps.
 *
 *   project(ctx, steps)      ordered steps, each with a caption and a picture
 *   openMaking(ctx, opts)    free making that ends with the big done button
 *
 * A stop is 3 to 6 steps, 30 to 60 seconds in all, and ends with the result
 * being used or shown off. The one star comes from the frame, at the end.
 */
import './hands.css';
import { audio } from '../audio';
import { starSvg } from '../art';
import { animate, EASE_OUT, motion } from '../core/anim';
import { el, U } from '../core/dom';
import { onTap } from '../core/input';
import type { Scope } from '../core/time';
import { popIn, press } from '../ui/fx';
import type { Rect } from '../world/layout';
import { sideOf } from '../state';
import { helpLadder, tapButton, type NextThing } from './hands';
import { CONTENT_TOP, CORNERS, HINT_AFTER, innerOf, PLAY, progressed, type ActivityCtx, type HelpFn, type Point } from './kit';

export interface Step {
  /** Short id, for tests and logs. */
  id: string;
  /** The caption's id in voice-lines.json. */
  caption: string;
  /** A small picture of the step (SVG markup): the tool or the part. */
  icon: string;
  /** Do the step. It resolves when the step is finished; the hands-on helpers all do. */
  run(ctx: ActivityCtx): Promise<unknown>;
  /** What the waiting player's tap does during this step, instead of the activity's own (see kit `onHelp`). */
  help?: HelpFn;
}

export interface ProjectOpts {
  /** Where the strip of pictures goes. Default: above the actor's portrait (keep x 10..122 or 572..684, y 150..236 clear there). */
  strip?: Rect;
  /**
   * Lets the stop go on after the app was closed in the middle. `save` gives
   * plain data after every step; `load` gets it back (it may be damaged:
   * check it, and answer false to start from the beginning) together with the
   * number of steps already done, and draws the scene as it was then. The
   * steps must come out the same from the same seed.
   */
  draft?: { save(): unknown; load(data: unknown, done: number): boolean };
}

/** The place above a corner portrait. */
const overPortrait = (side: 'left' | 'right'): Rect => ({ x: CORNERS[side].x - 4, y: CONTENT_TOP + 26, w: CORNERS[side].w + 8, h: 92 });

/** Run the steps in order. A step that fails is skipped: the project always reaches its end. */
export async function project(ctx: ActivityCtx, steps: readonly Step[], opts: ProjectOpts = {}): Promise<void> {
  const r = opts.strip ?? overPortrait(ctx.actor ? sideOf(ctx.actor) : 'left');
  const strip = el('div', { class: 'act-steps', 'aria-hidden': 'true' });
  strip.style.left = U(r.x);
  strip.style.top = U(r.y);
  strip.style.width = U(r.w);
  // Six in a narrow row: a little smaller, so that they stay in one line.
  if (r.h < 80 && steps.length * 41 - 4 > r.w) strip.dataset.many = 'true';
  strip.style.height = U(r.h);
  const marks = steps.map((step) => {
    const mark = el('div', { class: 'act-stepmark', 'data-state': 'todo' });
    mark.innerHTML = `<div class="act-stepicon">${step.icon}</div><div class="act-stepstar">${starSvg('both', true)}</div>`;
    strip.append(mark);
    return mark;
  });
  ctx.root.append(strip);
  ctx.root.dataset.steps = String(steps.length);

  let first = 0;
  const before = ctx.req.resume;
  if (opts.draft && before && Number.isInteger(before.step) && before.step > 0 && before.step < steps.length) {
    try {
      if (opts.draft.load(before.data, before.step)) first = before.step;
    } catch (err) {
      if (import.meta.env.DEV) console.warn('[activities] the draft could not be used', err);
    }
  }
  for (let i = 0; i < first; i += 1) {
    marks[i].dataset.state = 'done';
    (marks[i].querySelector('.act-stepstar') as HTMLElement).style.opacity = '1';
  }

  for (let i = first; i < steps.length; i += 1) {
    const step = steps[i];
    ctx.root.dataset.step = String(i + 1);
    ctx.root.dataset.stepId = step.id;
    marks[i].dataset.state = 'now';
    ctx.caption(step.caption);
    ctx.onHelp(step.help ?? null, true);
    // Every step gets its own "this is how".
    const inner = innerOf(ctx);
    if (inner) inner.introDone = false;
    try {
      await step.run(ctx);
    } catch (err) {
      if (import.meta.env.DEV) console.error(`[activities] step "${step.id}" failed`, err);
    }
    marks[i].dataset.state = 'done';
    progressed(ctx);
    if (opts.draft && i < steps.length - 1) ctx.req.saveDraft?.({ step: i + 1, data: opts.draft.save() });
    const star = marks[i].querySelector('.act-stepstar');
    if (star) void animate(star, [{ opacity: 0, transform: motion.reduced ? 'scale(1)' : 'scale(0.3)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 420, easing: EASE_OUT }, ctx.scope);
    if (i < steps.length - 1) {
      audio.sfx('right');
      await ctx.scope.wait(420);
    }
  }
  ctx.onHelp(null, true);
}

/* ---------- Open-ended making ---------- */

export interface MakingOpts {
  /** The done button appears once this is true (asked after every touch). Default: at the first touch. */
  ready?(): boolean;
  /** Something to do next, for the hand to show (and at last to do) while nobody touches anything. */
  next?(): NextThing | null;
  /** The middle of the done button (root units). Default: the bottom of PLAY, on the actor's side. */
  doneAt?: Point;
  idleMs?: number;
  /** After this long since the first touch the hand presses done (default 75 s). */
  maxMs?: number;
}

export interface Making {
  /** Lives until the making is done: hang listeners on it. */
  scope: Scope;
  /** Call it for every touch that made something. */
  touch(): void;
  /** Settles when the done button is pressed (by the child, or calmly by the game). */
  finished: Promise<void>;
}

const DONE = 104;
const TICK = '<svg viewBox="0 0 60 60"><path d="M12 32L25 45L49 17" fill="none" stroke="#ffffff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/**
 * Free making: nothing is right or wrong, and the child says when it is done.
 * Left alone, the hand shows the next thing, then does it; once enough is made
 * the done button glows, and at last the hand presses it. Never "assisted".
 */
export function openMaking(ctx: ActivityCtx, opts: MakingOpts = {}): Making {
  const s = ctx.scope.child();
  const side = ctx.actor ? sideOf(ctx.actor) : 'right';
  const c = opts.doneAt ?? { x: side === 'left' ? PLAY.x + DONE / 2 : PLAY.x + PLAY.w - DONE / 2, y: PLAY.y + PLAY.h - DONE / 2 };
  let button: HTMLButtonElement | null = null;
  let shownAt = Infinity;
  let touched = false;
  let over = false;
  let timeUp = false;
  let settle: () => void = () => {};
  const finished = new Promise<void>((resolve) => {
    settle = resolve;
  });

  const end = (): void => {
    if (over || !button) return;
    over = true;
    button.dataset.done = 'true';
    progressed(ctx);
    audio.sfx('right');
    const b = button;
    void press(b, ctx.scope)
      .then(() => animate(b, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, ctx.scope))
      .then(() => b.remove());
    s.dispose();
    void ctx.scope.wait(420).then(settle);
  };

  const offer = (): void => {
    if (button || over || !s.alive || (opts.ready && !opts.ready())) return;
    button = tapButton(ctx.root, { x: c.x - DONE / 2, y: c.y - DONE / 2, w: DONE, h: DONE }, 'done', 'act-done', TICK);
    shownAt = performance.now();
    progressed(ctx);
    void popIn(button, s);
    // A finger already on its way to the paints does not end the making.
    onTap(button, () => {
      if (performance.now() - shownAt > 380) end();
    }, s);
  };

  const ladder = helpLadder(ctx, s, {
    idleMs: opts.idleMs ?? HINT_AFTER,
    open: true,
    next() {
      const more = timeUp ? null : (button ? null : opts.next?.() ?? null);
      if (more) {
        const run = more.run;
        return {
          ...more,
          run: () => {
            run();
            offer();
          },
        };
      }
      if (!button) forceOffer();
      // (forceOffer sets it; the compiler cannot see that.)
      const button_ = button as HTMLButtonElement | null;
      return button_ ? { el: button_, at: { x: c.x + 8, y: c.y + 12 }, run: end } : null;
    },
  });

  /** Nothing more to show, or time is up: the button comes whatever `ready` says. */
  function forceOffer(): void {
    const ready = opts.ready;
    opts = { ...opts, ready: undefined };
    offer();
    opts = { ...opts, ready };
  }

  return {
    scope: s,
    touch() {
      if (over) return;
      ladder.touch();
      if (!touched) {
        touched = true;
        s.after(opts.maxMs ?? 75000, () => {
          timeUp = true;
          forceOffer();
          // Even under never-ending taps the making comes to its calm end.
          void ctx.demoAt({ x: c.x + 8, y: c.y + 12 }, { onPress: end }).then(end);
          s.after(4000, end, 'anim');
        });
      }
      // `ready` looks at what this touch made, so ask just after it.
      s.after(1, offer, 'anim');
    },
    finished,
  };
}

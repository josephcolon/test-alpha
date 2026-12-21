/**
 * The activity kit. CONTRACT for everything in `defs/`.
 *
 * An activity is one small scene with no way to fail: a caption of a few
 * words, a picture that explains itself with the sound off, two or three big
 * choices (or one simple action), help that escalates (the teammate's hint,
 * then a demonstration), and it always finishes by itself.
 *
 * Layout (design units, the field is 694 x 390):
 *   y < 62            the HUD strip (banner, lock, star rail): keep it empty
 *   y 64 .. 112       the caption
 *   WIDE              the full-width band above the corner portraits
 *   PLAY              the region between the corner portraits
 *   bottom corners    the actor's portrait on the actor's side, the helper's on the other
 * Choices are <button data-tap="choice" data-correct="true|false">, at least
 * 80 units, at least 18 apart and at least 24 above the bottom edge.
 */
import './activities.css';
import { audio } from '../audio';
import { NUMBER_LINE_IDS, line } from '../content/lines';
import { animate, EASE, EASE_OUT, motion } from '../core/anim';
import { el, sprite, U } from '../core/dom';
import { onTap } from '../core/input';
import type { Rng } from '../core/rng';
import { ms, type Scope } from '../core/time';
import type { ActivityKind, Curriculum, PlayerId, Side, TripDecor } from '../core/types';
import { sideOf } from '../state';
import { characterSvg } from '../ui/character';
import { bounce, popIn, press, wobble } from '../ui/fx';
import type { DemoHand, Point } from '../ui/hand';
import { FIELD, ZONES, type Rect } from '../world/layout';
import { sparkleSvg } from './draw';
import type { ActivityRequest } from './index';

export type { Point } from '../ui/hand';

/* ---------- Layout ---------- */

/** Nothing of the activity goes above this line (the HUD strip). */
export const HUD_BOTTOM = ZONES.horizonY;
/** Minimum clear space between tappable things, and below them. */
export const GAP = 18;
export const BOTTOM_CLEAR = 24;
/** Where content may start, just under the caption. */
export const CONTENT_TOP = 120;

/** The two bottom corners (the GO button zones on the board). */
export const CORNERS: Record<Side, Rect> = { left: ZONES.goLeft, right: ZONES.goRight };

/** The region between the corner portraits. */
export const PLAY: Rect = {
  x: ZONES.goLeft.x + ZONES.goLeft.w + GAP,
  y: CONTENT_TOP,
  w: ZONES.goRight.x - GAP - (ZONES.goLeft.x + ZONES.goLeft.w + GAP),
  h: FIELD.h - BOTTOM_CLEAR - CONTENT_TOP,
};

/** The full-width band above the corner portraits. */
export const WIDE: Rect = {
  x: ZONES.goLeft.x,
  y: CONTENT_TOP,
  w: ZONES.goRight.x + ZONES.goRight.w - ZONES.goLeft.x,
  h: ZONES.goLeft.y - GAP - CONTENT_TOP,
};

/* ---------- Types ---------- */

export interface ActivityOutcome {
  decor?: Partial<TripDecor>;
}

export interface ActivityDef {
  id: string;
  track: PlayerId | 'both';
  kind: ActivityKind;
  run(ctx: ActivityCtx): Promise<ActivityOutcome | void>;
}

export interface ActivityCtx {
  readonly req: ActivityRequest;
  readonly owner: PlayerId | 'both';
  /** Whose activity this is; null when it belongs to both. */
  readonly actor: PlayerId | null;
  /** The teammate who gives the hints (also in a solo ride); null when it belongs to both. */
  readonly helper: PlayerId | null;
  readonly rng: Rng;
  /** Difficulty 1..3. */
  readonly level: 1 | 2 | 3;
  /** Dies when the activity closes: every wait, listener and animation hangs off it. */
  readonly scope: Scope;
  /** A field-sized element (694 x 390 units) above the backdrop. Lay the scene out in here. */
  readonly root: HTMLElement;
  readonly curriculum: Curriculum;
  /** The elements that hold the characters' drawings in the corner portraits (null when there are none). */
  readonly actorChar: HTMLElement | null;
  readonly helperChar: HTMLElement | null;
  /** Show a line as the caption (and say it, when a clip exists). */
  caption(lineId: string, opts?: { say?: boolean }): void;
  /** Record that help was needed (picks the praise line and feeds the difficulty). */
  markAssisted(): void;
  /** The teammate's hint: their character reacts, sparkles travel to `target`, and it glows. */
  hintAt(target: HTMLElement): void;
  /** The shared demonstration hand taps the centre of `target`. */
  demoTap(target: HTMLElement): Promise<void>;
  /** The demonstration hand taps a point (root units). */
  demoAt(point: Point): Promise<void>;
  /** Count out loud and on screen: a big numeral pops near `near` (or mid-screen). */
  count(n: number, near?: HTMLElement): void;
  /** A few sparkles rise slowly and the actor's character gives one hop. */
  cheer(): Promise<void>;
  /** A small burst of sparkles at a point (root units). */
  sparkles(point: Point, count?: number): void;
  /** The centre of an element in root units. */
  centreOf(target: Element): Point;
}

/* ---------- Building blocks for defs ---------- */

/** An absolutely placed box inside the root. Position with left/top so fx may animate its transform. */
export function box(parent: HTMLElement, r: Rect, cls = '', markup = ''): HTMLDivElement {
  const d = el('div', { class: `act-box ${cls}`.trim() });
  d.style.left = U(r.x);
  d.style.top = U(r.y);
  d.style.width = U(r.w);
  d.style.height = U(r.h);
  if (markup) d.innerHTML = markup;
  parent.append(d);
  return d;
}

/** A choice button: `<button data-tap="choice" data-correct>` placed in root units. */
export function choice(parent: HTMLElement, r: Rect, correct: boolean, cls = '', markup = ''): HTMLButtonElement {
  const b = el('button', {
    class: `act-choice ${cls}`.trim(),
    type: 'button',
    'data-tap': 'choice',
    'data-correct': correct ? 'true' : 'false',
  });
  b.style.left = U(r.x);
  b.style.top = U(r.y);
  b.style.width = U(r.w);
  b.style.height = U(r.h);
  if (markup) b.innerHTML = markup;
  parent.append(b);
  return b;
}

/** Lay `count` boxes of `size` in a centred row inside `area`. Returns their rects. */
export function row(area: Rect, count: number, size: number, gap: number, y: number, h = size): Rect[] {
  const total = count * size + (count - 1) * gap;
  const x0 = area.x + (area.w - total) / 2;
  return Array.from({ length: count }, (_, i) => ({ x: x0 + i * (size + gap), y, w: size, h }));
}

/** A corner portrait: the player's character on their cushion. `size` is in units. */
export function portrait(
  player: PlayerId,
  size: number,
  decor: TripDecor | null,
  tag: 'div' | 'button' = 'div',
): { node: HTMLElement; char: HTMLElement } {
  const node = el(tag, { class: 'act-portrait rh-cushion', 'data-player': player });
  if (tag === 'button') node.setAttribute('type', 'button');
  node.style.width = U(size);
  node.style.height = U(size);
  const face = el('div', { class: 'act-portrait-face' });
  const char = el('div', { class: 'act-portrait-char' });
  char.innerHTML = characterSvg(player, { decor });
  face.append(char);
  node.append(face);
  return { node, char };
}

/** Where a portrait of `size` sits in a player's corner (bottom aligned, centred). */
export function cornerRect(side: Side, size: number): Rect {
  const z = CORNERS[side];
  return { x: z.x + (z.w - size) / 2, y: z.y + z.h - size, w: size, h: size };
}

/* ---------- Context ---------- */

export interface CtxParts {
  req: ActivityRequest;
  def: ActivityDef;
  scope: Scope;
  root: HTMLElement;
  /** Above the content, for sparkles, numerals and the hand. Same origin as root. */
  fx: HTMLElement;
  captionEl: HTMLElement;
  rng: Rng;
  curriculum: Curriculum;
  hand: DemoHand;
}

export interface CtxHandle {
  ctx: ActivityCtx;
  assisted(): boolean;
}

export function createCtx(p: CtxParts): CtxHandle {
  const { req, def, scope, root, fx } = p;
  const owner = req.owner;
  const actor: PlayerId | null = def.track === 'both' || owner === 'both' ? null : owner;
  const helper: PlayerId | null = actor ? (actor === 'p1' ? 'p2' : 'p1') : null;
  let assisted = false;
  let captionId = '';

  let actorChar: HTMLElement | null = null;
  let helperChar: HTMLElement | null = null;
  let helperNode: HTMLElement | null = null;
  if (actor && helper) {
    const a = portrait(actor, 112, req.decor);
    const ra = cornerRect(sideOf(actor), 112);
    a.node.classList.add('act-portrait--actor');
    a.node.style.left = U(ra.x);
    a.node.style.top = U(ra.y);
    const h = portrait(helper, 92, req.decor);
    const rh = cornerRect(sideOf(helper), 92);
    h.node.classList.add('act-portrait--helper');
    h.node.style.left = U(rh.x);
    h.node.style.top = U(rh.y);
    root.append(a.node, h.node);
    actorChar = a.char;
    helperChar = h.char;
    helperNode = h.node;
  }

  const centreOf = (target: Element): Point => {
    const r = target.getBoundingClientRect();
    const o = root.getBoundingClientRect();
    const u = o.width / FIELD.w || 1;
    return { x: (r.left + r.width / 2 - o.left) / u, y: (r.top + r.height / 2 - o.top) / u };
  };

  /** One sparkle sprite flying from a to b. */
  const fly = (a: Point, b: Point, size: number, duration: number, delay: number, lift = 0): void => {
    const s = sprite(sparkleSvg(), size, size, 0.5, 0.5);
    s.classList.add('act-sparkle');
    s.style.opacity = '0';
    fx.append(s);
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - lift };
    const t = (pt: Point, sc: number): string => `translate(${U(pt.x)}, ${U(pt.y)}) scale(${sc})`;
    const frames: Keyframe[] = motion.reduced
      ? [
          { transform: t(b, 1), opacity: 0 },
          { transform: t(b, 1), opacity: 1, offset: 0.4 },
          { transform: t(b, 1), opacity: 0 },
        ]
      : [
          { transform: t(a, 0.5), opacity: 0 },
          { transform: t(mid, 1), opacity: 1, offset: 0.5 },
          { transform: t(b, 0.7), opacity: 0 },
        ];
    void animate(s, frames, { duration, delay, easing: EASE }, scope).then(() => s.remove());
  };

  const sparkles = (pt: Point, count = 5): void => {
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2 + 0.6;
      const r = 26 + (i % 2) * 12;
      fly(pt, { x: pt.x + Math.cos(a) * r, y: pt.y + Math.sin(a) * r * 0.8 - 10 }, 16 + (i % 3) * 4, 620, i * 50);
    }
  };

  const ctx: ActivityCtx = {
    req,
    owner,
    actor,
    helper,
    rng: p.rng,
    level: Math.min(3, Math.max(1, Math.round(req.level) || 1)) as 1 | 2 | 3,
    scope,
    root,
    curriculum: p.curriculum,
    actorChar,
    helperChar,

    caption(lineId, opts = {}) {
      const text = line(lineId);
      if (lineId !== captionId) {
        const first = captionId === '';
        captionId = lineId;
        p.captionEl.textContent = text;
        p.captionEl.dataset.line = lineId;
        p.captionEl.style.visibility = text ? 'visible' : 'hidden';
        // A new line eases in over the old one's place; only the very first comes from nothing.
        void animate(p.captionEl, [{ opacity: first ? 0 : 0.35 }, { opacity: 1 }], { duration: 300 }, scope);
      }
      if (opts.say !== false) void audio.say(lineId);
    },

    markAssisted() {
      assisted = true;
    },

    hintAt(target) {
      const to = centreOf(target);
      const land = (): void => {
        if (scope.alive) target.classList.add('is-hint');
      };
      if (!helper || !helperChar || !helperNode) {
        audio.sfx('glow');
        land();
        return;
      }
      const from = centreOf(helperNode);
      if (helper === 'p2') {
        // The truck flashes its lamps twice, slowly, with its soft two-note chime.
        audio.sfx('chime2');
        const holder = helperChar;
        holder.classList.add('is-lit');
        scope.after(450, () => holder.classList.remove('is-lit'), 'anim');
        scope.after(750, () => holder.classList.add('is-lit'), 'anim');
        scope.after(1250, () => holder.classList.remove('is-lit'), 'anim');
      } else {
        // The unicorn's horn sparkles.
        audio.sfx('sparkle');
        const r = centreOf(helperChar);
        sparkles({ x: r.x + 26, y: r.y - 30 }, 4);
        helperChar.classList.add('is-shimmer');
        const holder = helperChar;
        scope.after(1200, () => holder.classList.remove('is-shimmer'), 'anim');
      }
      void bounce(helperChar, scope, 0.5);
      for (let i = 0; i < 4; i += 1) fly(from, to, 22, 760, 150 + i * 110, 30 + i * 6);
      scope.after(700, land, 'anim');
    },

    demoTap(target) {
      const c = centreOf(target);
      return p.hand.tap(c.x, c.y);
    },

    demoAt(point) {
      return p.hand.tap(point.x, point.y);
    },

    count(n, near) {
      const k = Math.min(Math.max(1, Math.round(n)), 9);
      audio.sfx('count', { step: Math.min(k, 5) });
      const id = NUMBER_LINE_IDS[k - 1];
      if (id) void audio.say(id);
      const c = near ? centreOf(near) : { x: FIELD.w / 2, y: 190 };
      const half = near ? near.getBoundingClientRect().height / (root.getBoundingClientRect().width / FIELD.w || 1) / 2 : 0;
      const x = Math.min(FIELD.w - 40, Math.max(40, c.x));
      const y = Math.max(CONTENT_TOP + 30, c.y - half - 30);
      const badge = el('div', { class: 'act-count' }, [String(k)]);
      badge.style.left = U(x);
      badge.style.top = U(y);
      fx.append(badge);
      const from = motion.reduced ? 'scale(1)' : 'scale(0.5)';
      void animate(
        badge,
        [
          { transform: `translate(-50%, -50%) ${from}`, opacity: 0 },
          { transform: 'translate(-50%, -50%) scale(1)', opacity: 1, offset: 0.2 },
          { transform: 'translate(-50%, -50%) scale(1)', opacity: 1, offset: 0.8 },
          { transform: 'translate(-50%, -60%) scale(1)', opacity: 0 },
        ],
        { duration: 1500, easing: EASE_OUT },
        scope,
      ).then(() => badge.remove());
    },

    async cheer() {
      const xs = [250, 300, 347, 394, 444];
      xs.forEach((x, i) => {
        const y0 = 250 - (i % 2) * 16;
        fly({ x, y: y0 }, { x: x + (i - 2) * 6, y: y0 - 70 }, 20 + (i % 2) * 6, 1300, i * 90);
      });
      if (actorChar) await bounce(actorChar, scope, 1);
      else await scope.wait(520);
    },

    sparkles,
    centreOf,
  };

  return { ctx, assisted: () => assisted };
}

/* ---------- Interaction helpers ---------- */

const HINT_AFTER = 8000;
const DEMO_AFTER = 8000;

export interface ChooseOpts {
  /** Idle time before the hint, and again before the demonstration (design ms). */
  idleMs?: number;
}

/**
 * One right answer among a few choices. A wrong tap wobbles and fades that
 * choice. After two misses or 8 s idle the teammate hints; after one more miss
 * or 8 more seconds the game demonstrates and the answer counts as chosen.
 *
 * The right answer is taken the moment it is tapped, also while a wrong
 * choice is still wobbling (a quick self-correction, or two fingers landing
 * together). Only a choice that is itself mid-wobble ignores taps.
 */
export function chooseOne(
  ctx: ActivityCtx,
  choices: Array<{ el: HTMLButtonElement; correct: boolean }>,
  opts: ChooseOpts = {},
): Promise<void> {
  return new Promise<void>((resolve) => {
    const s = ctx.scope.child();
    const answer = choices.find((c) => c.correct) ?? choices[0];
    if (!answer) {
      resolve();
      return;
    }
    const idle = opts.idleMs ?? HINT_AFTER;
    const wobbling = new Set<HTMLButtonElement>();
    let done = false;
    let misses = 0;
    let help: 0 | 1 | 2 = 0;
    let cancelIdle: () => void = () => {};

    const armIdle = (): void => {
      cancelIdle();
      if (!done) cancelIdle = s.after(idle, escalate);
    };

    const finish = async (): Promise<void> => {
      done = true;
      cancelIdle();
      audio.sfx('right');
      answer.el.classList.remove('is-hint');
      answer.el.classList.add('rh-glow', 'is-right');
      answer.el.dataset.chosen = 'true';
      await press(answer.el, s);
      await s.wait(360);
      resolve();
      s.dispose();
    };

    const demonstrate = async (): Promise<void> => {
      done = true;
      cancelIdle();
      ctx.markAssisted();
      ctx.caption('together');
      await ctx.demoTap(answer.el);
      await finish();
    };

    function escalate(): void {
      if (done) return;
      if (help === 0) {
        help = 1;
        misses = 0;
        ctx.markAssisted();
        ctx.hintAt(answer.el);
        armIdle();
      } else {
        help = 2;
        void demonstrate();
      }
    }

    for (const c of choices) {
      onTap(
        c.el,
        () => {
          if (done || wobbling.has(c.el) || c.el.classList.contains('is-wrong')) return;
          if (c.correct) {
            void finish();
            return;
          }
          wobbling.add(c.el);
          cancelIdle();
          audio.sfx('wobble');
          void wobble(c.el, s).then(() => {
            wobbling.delete(c.el);
            c.el.classList.add('is-wrong');
            c.el.setAttribute('aria-disabled', 'true');
            // The answer may have been tapped while this one was still wobbling.
            if (done) return;
            misses += 1;
            if ((help === 0 && misses >= 2) || (help === 1 && misses >= 1)) escalate();
            else if (wobbling.size === 0) armIdle();
          });
        },
        s,
      );
    }
    armIdle();
  });
}

export interface TapEachOpts {
  idleMs?: number;
}

/**
 * Any target is right until `need` have been tapped (counting, loading).
 * 8 s idle: the teammate hints at one that is left; 8 s more: the hand does
 * one, and keeps going every few seconds, so it always completes.
 *
 * No tap is dropped: a target is taken the moment it is tapped (it presses
 * and gets `data-used` and `data-queued`), and `onEach` then runs for the
 * taken targets one at a time, in the order they were tapped. Taps beyond
 * `need` only press, so they are still answered.
 */
export function tapEach(
  ctx: ActivityCtx,
  targets: HTMLButtonElement[],
  need: number,
  onEach: (target: HTMLButtonElement, n: number) => Promise<void> | void,
  opts: TapEachOpts = {},
): Promise<void> {
  return new Promise<void>((resolve) => {
    const s = ctx.scope.child();
    const goal = Math.min(need, targets.length);
    if (goal <= 0) {
      resolve();
      return;
    }
    const idle = opts.idleMs ?? HINT_AFTER;
    const used = new Set<HTMLButtonElement>();
    const queue: HTMLButtonElement[] = [];
    let n = 0;
    let running = false;
    let showing = false;
    let done = false;
    let help: 0 | 1 | 2 = 0;
    let cancelIdle: () => void = () => {};

    const left = (): HTMLButtonElement[] => targets.filter((t) => !used.has(t));
    const armIdle = (wait: number): void => {
      cancelIdle();
      if (!done) cancelIdle = s.after(wait, onIdle);
    };

    /** Take a target at once, so the tap is answered and cannot be given twice. */
    const reserve = (target: HTMLButtonElement): void => {
      cancelIdle();
      for (const t of targets) t.classList.remove('is-hint');
      used.add(target);
      target.dataset.used = 'true';
      target.dataset.queued = 'true';
    };

    const drain = async (): Promise<void> => {
      if (running) return;
      running = true;
      while (queue.length > 0 && s.alive) {
        const target = queue.shift() as HTMLButtonElement;
        n += 1;
        delete target.dataset.queued;
        await onEach(target, n);
      }
      running = false;
      if (!s.alive) return;
      if (n >= goal) {
        done = true;
        resolve();
        s.dispose();
        return;
      }
      if (!showing) armIdle(help === 2 ? 2600 : idle);
    };

    function onIdle(): void {
      if (done || running || showing || used.size >= goal) return;
      const next = left()[0];
      if (!next) return;
      if (help === 0) {
        help = 1;
        ctx.markAssisted();
        ctx.hintAt(next);
        armIdle(DEMO_AFTER);
        return;
      }
      help = 2;
      showing = true;
      ctx.markAssisted();
      reserve(next);
      void ctx.demoTap(next).then(() => {
        showing = false;
        queue.push(next);
        void drain();
      });
    }

    for (const t of targets) {
      onTap(
        t,
        () => {
          if (done || used.has(t)) return;
          void press(t, s);
          // Spare ones still answer the finger, but only `need` are taken.
          if (used.size >= goal) return;
          help = 0;
          reserve(t);
          queue.push(t);
          void drain();
        },
        s,
      );
    }
    armIdle(idle);
  });
}

export interface FreePlayOpts {
  /** How many taps finish the play. */
  taps: number;
  onTap(point: Point, n: number): void;
  /** Idle time before the game adds a tap itself (default 6 s). */
  idleHelpMs?: number;
  /** Where the game's own tap number n lands (default: the middle of the area). */
  autoPoint?(n: number): Point;
  /** Also count a finger sliding across (rate limited). Never needed. */
  slide?: boolean;
}

/**
 * A delight: every tap counts, nothing is wrong, never assisted. If nobody
 * taps for a while the game adds a tap itself, so it always completes.
 */
export function freePlay(ctx: ActivityCtx, area: HTMLElement, opts: FreePlayOpts): Promise<void> {
  return new Promise<void>((resolve) => {
    const s = ctx.scope.child();
    const first = opts.idleHelpMs ?? 6000;
    let n = 0;
    let done = false;
    let lastAt = -Infinity;
    let lastPoint: Point = { x: -999, y: -999 };
    const down = new Set<number>();
    let cancelIdle: () => void = () => {};

    const toPoint = (ev: PointerEvent): Point => {
      const o = ctx.root.getBoundingClientRect();
      const u = o.width / FIELD.w || 1;
      if (!ev.clientX && !ev.clientY) return ctx.centreOf(area);
      return { x: (ev.clientX - o.left) / u, y: (ev.clientY - o.top) / u };
    };

    const armIdle = (wait: number): void => {
      cancelIdle();
      if (!done) cancelIdle = s.after(wait, auto);
    };

    const add = (pt: Point, byGame: boolean): void => {
      if (done) return;
      n += 1;
      lastAt = performance.now();
      lastPoint = pt;
      opts.onTap(pt, n);
      if (n >= opts.taps) {
        done = true;
        cancelIdle();
        resolve();
        s.dispose();
        return;
      }
      armIdle(byGame ? 2200 : first);
    };

    function auto(): void {
      if (done) return;
      const c = ctx.centreOf(area);
      const pt = opts.autoPoint?.(n + 1) ?? c;
      cancelIdle();
      void ctx.demoAt(pt).then(() => add(pt, true));
      // If the hand is interrupted by a real tap, that tap re-arms the idle timer.
    }

    // Ten fingers landing together count as one tap.
    const spaced = (gap: number): boolean => performance.now() - lastAt >= ms(gap);

    onTap(
      area,
      (ev) => {
        down.add(ev.pointerId);
        if (done || !spaced(110)) return;
        add(toPoint(ev), false);
      },
      s,
    );
    if (opts.slide) {
      s.listen(area, 'pointermove', (ev: PointerEvent) => {
        if (done || !down.has(ev.pointerId) || !spaced(170)) return;
        const pt = toPoint(ev);
        if (Math.hypot(pt.x - lastPoint.x, pt.y - lastPoint.y) < 26) return;
        add(pt, false);
      });
    }
    const up = (ev: PointerEvent): void => {
      down.delete(ev.pointerId);
    };
    s.listen(area, 'pointerup', up);
    s.listen(area, 'pointercancel', up);
    s.listen(area, 'pointerleave', up);
    armIdle(first);
  });
}

export interface PickAnyOpts {
  /** The pick settles this long after the last tap (default 3 s). */
  settleMs?: number;
  /** Called on every pick (the player may change their mind). */
  onPick?(index: number): void;
  /** After this many picks the last one stays (default 6). */
  maxPicks?: number;
  /** The pick settles at the latest this long after the first one (default 15 s). */
  maxMs?: number;
}

/**
 * Any option is right. The player may change their mind until the pick
 * settles. 10 s idle: the hand shows how; 18 s idle: the game picks one.
 * Nothing waits for ever: after `maxPicks` picks, or `maxMs` after the first
 * one, the current pick stays and the scene moves on.
 */
export function pickAny(ctx: ActivityCtx, options: HTMLButtonElement[], opts: PickAnyOpts = {}): Promise<number> {
  return new Promise<number>((resolve) => {
    const s = ctx.scope.child();
    const settle = opts.settleMs ?? 3000;
    const maxPicks = Math.max(1, opts.maxPicks ?? 6);
    let picked = -1;
    let picks = 0;
    let locked = false;
    let done = false;
    let lastAt = -Infinity;
    let cancelSettle: () => void = () => {};
    let cancelShow: () => void = () => {};
    let cancelAuto: () => void = () => {};

    const finish = (): void => {
      if (done) return;
      done = true;
      resolve(picked);
      s.dispose();
    };

    const pick = (i: number, byGame: boolean): void => {
      // Tapping the same one again changes nothing, so mashing cannot hold the scene open.
      if (done || locked || i === picked) return;
      cancelShow();
      cancelAuto();
      cancelSettle();
      picks += 1;
      // The first pick starts the longest the scene may stay open.
      if (picks === 1) {
        s.after(opts.maxMs ?? 15000, () => {
          locked = true;
          finish();
        });
      }
      if (picks >= maxPicks) locked = true;
      cancelSettle = s.after(byGame || locked ? 1400 : settle, finish);
      picked = i;
      lastAt = performance.now();
      options.forEach((o, k) => {
        o.classList.toggle('rh-glow', k === i);
        o.classList.toggle('is-picked', k === i);
        o.dataset.picked = k === i ? 'true' : 'false';
      });
      void press(options[i], s);
      opts.onPick?.(i);
    };

    options.forEach((o, i) => {
      onTap(
        o,
        () => {
          if (done || performance.now() - lastAt < ms(260)) return;
          pick(i, false);
        },
        s,
      );
    });

    const auto = ctx.rng.int(0, Math.max(0, options.length - 1));
    cancelShow = s.after(10000, () => {
      if (picked < 0 && options[auto]) void ctx.demoTap(options[auto]);
    });
    cancelAuto = s.after(18000, () => {
      if (picked >= 0 || !options[auto]) return;
      void ctx.demoTap(options[auto]).then(() => pick(auto, true));
    });
    if (options.length === 0) finish();
  });
}

/* ---------- Small motions shared by defs ---------- */

/** Move an element from where it is by (dx, dy) units along a little hop, ending at `scale`. */
export function hopBy(
  node: Element,
  dx: number,
  dy: number,
  scale: number,
  scope: Scope,
  duration = 520,
): Promise<void> {
  const lift = motion.reduced ? 0 : 34;
  const mid = `translate(${U(dx / 2)}, ${U(Math.min(0, dy) - lift + (dy > 0 ? dy * 0.2 : 0))}) scale(${(1 + scale) / 2})`;
  const end = `translate(${U(dx)}, ${U(dy)}) scale(${scale})`;
  return animate(
    node,
    [{ transform: 'translate(0, 0) scale(1)' }, { transform: mid, offset: 0.5 }, { transform: end }],
    { duration, easing: EASE },
    scope,
  );
}

export { popIn };

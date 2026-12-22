/**
 * What player two's little projects share: a thing to tap again and again
 * (`tapTool`), work that queues up behind quick taps (`Line`), the road out of
 * the yard (`makeWorld`, `driveStep`), the player's truck on the stage, and the
 * waiting player's present (`gift`). Everything here goes by the rules of
 * hands.ts: the tap counts at once, the picture catches up.
 */
import './two.css';
import { CHAR, truckSvg } from '../art';
import { audio } from '../audio';
import { animate, EASE, EASE_OUT, motion } from '../core/anim';
import { el, sprite, U } from '../core/dom';
import { onDrag } from '../core/input';
import type { Scope } from '../core/time';
import { rides, sideOf, state } from '../state';
import { characterSvg } from '../ui/character';
import { FIELD, type Rect } from '../world/layout';
import { countrySvg, dashesSvg, puffSvg, roadsideSvg } from './draw-two';
import { moveTo, tapButton, workAll, type Handy } from './hands';
import { box, progressed, type ActivityCtx, type Point } from './kit';

export { stepAside } from './kit';

/** +1 when player two sits on the right (as usual), -1 when the sides are swapped. */
export const sideSign = (ctx: ActivityCtx): 1 | -1 => (ctx.actor && sideOf(ctx.actor) === 'left' ? -1 : 1);
/** A rect laid out for the usual sides, mirrored when they are swapped. */
export const sided = (ctx: ActivityCtx, r: Rect): Rect => (sideSign(ctx) > 0 ? r : { ...r, x: FIELD.w - r.x - r.w });

/* ---------- Tapping something again and again ---------- */

export interface TapToolOpts {
  rect: Rect;
  /** Taps until it is finished. */
  taps: number;
  cls?: string;
  markup?: string;
  /** Tap number n (1, 2, 3 ...) at a point in root units. */
  onTap(n: number, at: Point): void;
  /** Where the hand taps when it helps (default: the middle). */
  aim?(): Point;
  /** A finger sliding this many units counts as one more tap (never needed). */
  slide?: number;
}

/** One big thing to tap, for `workAll`. */
export function tapTool(ctx: ActivityCtx, parent: HTMLElement, o: TapToolOpts): Handy {
  const node = tapButton(parent, o.rect, 'tool', `two-tool ${o.cls ?? ''}`, o.markup);
  const middle = (): Point => ({ x: o.rect.x + o.rect.w / 2, y: o.rect.y + o.rect.h / 2 });
  let count = 0;
  return {
    el: node,
    total: o.taps,
    get count() {
      return count;
    },
    step(at) {
      if (count >= o.taps) return false;
      count += 1;
      progressed(ctx);
      node.dataset.count = String(count);
      if (count === o.taps) node.dataset.done = 'true';
      o.onTap(count, at ?? o.aim?.() ?? middle());
      return true;
    },
    hold() {},
    at: () => o.aim?.() ?? middle(),
    ...(o.slide
      ? {
          follow(s: Scope, stepped: (at?: Point) => void) {
            let from: Point | null = null;
            const here = (ev: PointerEvent): Point => {
              const r = ctx.root.getBoundingClientRect();
              const u = r.width / FIELD.w || 1;
              return { x: (ev.clientX - r.left) / u, y: (ev.clientY - r.top) / u };
            };
            onDrag(node, {
              onDown(ev) {
                from = here(ev);
              },
              onMove(ev) {
                const p = here(ev);
                if (!from || Math.hypot(p.x - from.x, p.y - from.y) < (o.slide ?? 40)) return;
                from = p;
                stepped(p);
              },
            }, s);
          },
        }
      : {}),
  };
}

/** Pictures that follow taps one after another. When several wait, each hurries a little. */
export class Line {
  private last: Promise<void> = Promise.resolve();
  private waiting = 0;
  constructor(private readonly scope: Scope) {}
  /** `quick` is 1 at a calm pace and less while more taps are already waiting. */
  add(run: (quick: number) => Promise<unknown>): void {
    this.waiting += 1;
    this.last = this.last.then(async () => {
      if (!this.scope.alive) return;
      const quick = this.waiting > 1 ? 0.6 : 1;
      this.waiting -= 1;
      await run(quick);
    });
  }
  /** Settles when everything asked for so far has been shown. */
  done(): Promise<void> {
    return this.last;
  }
}

/** Move an element from wherever it is to an offset (units) and scale. */
export const glide = (node: HTMLElement, x: number, y: number, scale: number, duration: number, scope: Scope, easing = EASE): Promise<void> =>
  moveTo(node, `translate(${U(x)}, ${U(y)}) scale(${scale})`, duration, scope, easing);

/** A little picture that flies in an arc from a to b and then stays there. It is centred on the points. */
export async function toss(ctx: ActivityCtx, parent: HTMLElement, markup: string, a: Point, b: Point, o: { size: number; endSize?: number; duration?: number; lift?: number }): Promise<HTMLElement> {
  const node = sprite(markup, o.size, o.size, 0.5, 0.5);
  parent.append(node);
  const k = (o.endSize ?? o.size) / o.size;
  const t = (p: Point, s: number): string => `translate(${U(p.x)}, ${U(p.y)}) scale(${s})`;
  const mid = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - (o.lift ?? 30) };
  await animate(
    node,
    motion.reduced ? [{ transform: t(b, k), opacity: 0 }, { transform: t(b, k), opacity: 1 }] : [{ transform: t(a, 1) }, { transform: t(mid, (1 + k) / 2), offset: 0.5 }, { transform: t(b, k) }],
    { duration: o.duration ?? 560, easing: EASE },
    ctx.scope,
  );
  return node;
}

/** The waiting player hands something over: it flies to the work and settles in sparkles. */
export function gift(ctx: ActivityCtx, picture: () => string): void {
  ctx.onHelp((m) => {
    audio.sfx('pop');
    void m.send(picture(), { size: 42 }).then(() => ctx.sparkles(m.to, 4));
  });
}

/* ---------- The truck on the stage ---------- */

export interface StageTruck {
  /** Positioned box: move this one. */
  el: HTMLElement;
  /** Holds the drawing: state classes and hops go here. */
  body: HTMLElement;
  rect: Rect;
}

/** The player's truck, standing with its wheels on `groundY`. `dump` asks for one with a tipping bed. */
export function stageTruck(ctx: ActivityCtx, parent: HTMLElement, o: { x: number; groundY: number; scale: number; dump?: boolean; shiny?: boolean }): StageTruck {
  const w = CHAR.w * o.scale;
  const h = CHAR.h * o.scale;
  const rect = { x: o.x, y: o.groundY - CHAR.groundY * o.scale, w, h };
  const node = box(parent, rect, 'two-truck');
  const body = el('div', { class: 'two-fill' });
  const decor = { ...ctx.req.decor, truckShiny: o.shiny ?? ctx.req.decor.truckShiny };
  body.innerHTML = o.dump && rides().p2 !== 'dump' ? truckSvg('dump', { load: 'dirt', shiny: decor.truckShiny, build: state.progress.creations.truck }) : characterSvg('p2', { decor, load: o.dump ? 'dirt' : 'none' });
  node.append(body);
  return { el: node, body, rect };
}

/* ---------- The road out of the yard ---------- */

export interface World {
  /** Fade the country in over the yard. */
  show(): Promise<void>;
  /** Roll on to a part of the way (0..1). */
  to(part: number, duration: number): void;
  /** Put something at the end of the road; it arrives at `r` (root units) when the way is done. */
  place(r: Rect, markup?: string, cls?: string): HTMLElement;
}

/** Hills, a road and what stands beside it, behind everything else in the scene. */
export function makeWorld(ctx: ActivityCtx, length: number): World {
  const { rng, scope, root } = ctx;
  const still = el('div', { class: 'act-box two-world' });
  still.innerHTML = countrySvg();
  const strip = (cls: string, y: number, h: number, w: number, markup: string): HTMLElement => {
    const d = el('div', { class: `act-box two-strip ${cls}` });
    d.style.cssText = `left:${U(-80)};top:${U(y)};width:${U(w)};height:${U(h)};`;
    d.innerHTML = markup;
    still.append(d);
    return d;
  };
  const full = FIELD.w + 160;
  const picks = Array.from({ length: 17 }, () => rng.next());
  const far = strip('two-far', 112, 130, full + length * 0.45, roadsideSvg(full + length * 0.45, picks, true));
  const near = strip('two-near', 192, 130, full + length, roadsideSvg(full + length, picks.slice().reverse(), false));
  const dashes = strip('two-dashes', 344, 6, full + length, dashesSvg(full + length));
  const end = el('div', { class: 'act-box two-strip' });
  end.style.cssText = `left:${U(length)};top:0;width:${U(FIELD.w)};height:${U(FIELD.h)};`;
  still.append(end);
  still.style.opacity = '0';
  root.prepend(still);
  // What waits at the end is there only once the road has come near enough for it to be on its way in.
  const waiting: Array<{ node: HTMLElement; x: number }> = [];
  const inSight = (x: number, part: number): string => (x + length * (1 - part) < FIELD.w + 80 ? '' : 'hidden');
  return {
    show: () => animate(still, [{ opacity: 0 }, { opacity: 1 }], { duration: 600 }, scope),
    to(part, duration) {
      for (const w of waiting) w.node.style.visibility = inSight(w.x, part);
      const d = (node: HTMLElement, by: number): void => void moveTo(node, `translateX(${U(-by * part)})`, duration, scope, EASE);
      d(far, length * 0.45);
      d(near, length);
      d(dashes, length);
      d(end, length);
    },
    place(r, markup = '', cls = '') {
      const node = box(end, r, cls, markup);
      node.style.visibility = inSight(r.x, 0);
      waiting.push({ node, x: r.x });
      return node;
    },
  };
}

/** Roll along the road: every tap on the truck is one stretch of the way. Resolves on arrival. */
export async function driveStep(
  ctx: ActivityCtx,
  o: { world: World; truck: HTMLElement; body: HTMLElement; tap: Rect; stretches: number; exhaust: Point; onStretch?(k: number): void },
): Promise<void> {
  const { scope, root } = ctx;
  let rolling = 0;
  const each = motion.reduced ? 300 : 1500;
  const pad = tapTool(ctx, root, {
    rect: o.tap,
    taps: o.stretches,
    cls: 'two-pad',
    onTap(k) {
      audio.sfx(k === 1 ? 'go' : 'step', { step: k });
      rolling += 1;
      const mine = rolling;
      o.body.classList.add('is-rolling');
      o.world.to(k / o.stretches, each);
      o.onStretch?.(k);
      if (!motion.reduced) {
        void animate(o.truck, [{ transform: 'translate(0, 0) rotate(0deg)' }, { transform: `translate(${U(10)}, ${U(-3)}) rotate(-1.2deg)`, offset: 0.3 }, { transform: 'translate(0, 0) rotate(0deg)' }], { duration: 1100, easing: EASE, hold: false }, scope);
        for (let i = 0; i < 2; i += 1) {
          const p = sprite(puffSvg(), 26, 26, 0.5, 0.5);
          root.append(p);
          const t = (x: number, y: number, s: number): string => `translate(${U(o.exhaust.x + x)}, ${U(o.exhaust.y + y)}) scale(${s})`;
          void animate(p, [{ transform: t(0, 0, 0.4), opacity: 0 }, { transform: t(-16, -8, 0.9), opacity: 0.9, offset: 0.35 }, { transform: t(-46, -22, 1.3), opacity: 0 }], { duration: 900, delay: i * 220, easing: EASE_OUT }, scope).then(() => p.remove());
        }
      }
      scope.after(each, () => {
        if (rolling === mine) o.body.classList.remove('is-rolling');
      }, 'anim');
    },
  });
  await workAll(ctx, [pad]);
  pad.el.remove();
  await scope.wait(Math.max(0, each - 700));
}

/** A soft bob for somebody who is glad. */
export function glad(node: HTMLElement, scope: Scope, times = 2): Promise<void> {
  if (motion.reduced) return scope.wait(400);
  const frames: Keyframe[] = [];
  for (let i = 0; i < times; i += 1) frames.push({ transform: 'translateY(0)' }, { transform: `translateY(${U(-10)})` });
  frames.push({ transform: 'translateY(0)' });
  return animate(node, frames, { duration: 520 * times, easing: EASE, hold: false }, scope);
}


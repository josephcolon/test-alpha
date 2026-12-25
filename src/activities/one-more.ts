/**
 * What player one's games do more of once they have grown:
 *
 *   strew(ctx, ...)   take a picture, touch a place, and there it is: open-ended
 *   tryOn(ctx, ...)   three more things to wear, tried on at once
 *   edges(ctx, ...)   the same piece with three different trimmings
 *
 * All of it is free making: nothing here is ever right or wrong.
 */
import { animate } from '../core/anim';
import './one-more.css';
import { garmentSvg } from '../art/wear';
import { audio } from '../audio';
import { onTap } from '../core/input';
import { COLOURS, TRIMS_SHELF } from '../core/supplies';
import { ms } from '../core/time';
import type { DyeColor, Outfit, OutfitSlot, Piece } from '../core/types';
import { sideOf } from '../state';
import { popIn, press } from '../ui/fx';
import type { Rect } from '../world/layout';
import { carrySwatch, makeRegion, makeSwatch } from './hands';
import { box, PLAY, progressed, row, stepAside, type ActivityCtx, type Point } from './kit';
import { pickOne, sheet, unicorn, wearInCorner } from './one';
import { freeSpot, type Pt } from './place-free';
import { openMaking } from './project';

export interface StrewOpts {
  /** The button that takes the touches: at least 80 units high. */
  rect: Rect;
  /** Where the middle of a thing may be (root units). */
  area: readonly Pt[];
  /** Three pictures to choose from. */
  things: readonly string[];
  /** How big one is, and how far apart two are kept (default 0.9 of the size). */
  size: number;
  gap?: number;
  /** This many before the done button comes, and this many at most: then the first one makes room. */
  least: number;
  most: number;
  onReady?(swatches: readonly HTMLElement[]): void;
}

/** Things put wherever she likes. They stay in `parent` when it is done. */
export async function strew(ctx: ActivityCtx, parent: HTMLElement, o: StrewOpts): Promise<void> {
  const { root, scope } = ctx;
  const left = !ctx.actor || sideOf(ctx.actor) === 'left';
  const x0 = left ? 262 : 140;
  const swatches = o.things.map((t, i) => makeSwatch(root, { x: x0 + i * 104, y: 282, w: 84, h: 84 }, t));
  swatches.forEach((b) => void popIn(b, scope));
  o.onReady?.(swatches);
  const region = makeRegion(root, o.rect, 'one-strew');
  const placed: Array<{ at: Pt; el: HTMLElement }> = [];
  let total = 0;
  let hand = 0;
  let chosen = false;
  const pick = (i: number): void => {
    hand = i;
    swatches.forEach((b, k) => (b.dataset.picked = String(k === i)));
  };
  pick(0);
  const put = (p: Point): void => {
    if (placed.length >= o.most) placed.shift()?.el.remove();
    const spot = freeSpot([p.x, p.y], placed.map((q) => q.at), o.area, o.gap ?? o.size * 0.9);
    const node = box(parent, { x: spot[0] - o.size / 2, y: spot[1] - o.size / 2, w: o.size, h: o.size }, 'one-strewn', o.things[hand]);
    placed.push({ at: spot, el: node });
    total += 1;
    if (total >= o.least) region.dataset.filled = 'true';
    void popIn(node, scope);
    audio.sfx('fit', { step: (total % 5) + 1 });
    ctx.sparkles({ x: spot[0], y: spot[1] }, 3);
    progressed(ctx);
    // Until she takes one herself the next picture comes by itself: a bit of everything.
    if (!chosen) pick((hand + 1) % o.things.length);
  };
  /** Somewhere nice for the hand to put one. */
  const somewhere = (): Point => ({ x: o.rect.x + o.rect.w * [0.2, 0.78, 0.5, 0.34, 0.65][total % 5], y: o.rect.y + o.rect.h * [0.45, 0.4, 0.2, 0.7, 0.75][total % 5] });
  const making = openMaking(ctx, {
    ready: () => total >= o.least,
    next: () => (total >= o.least ? null : { el: region, at: somewhere(), run: () => put(somewhere()), rest: o.least - total }),
    maxMs: 30000,
  });
  let last = -Infinity;
  onTap(region, (ev) => {
    const now = performance.now();
    if (now - last < ms(140)) return;
    last = now;
    const r = root.getBoundingClientRect();
    const u = r.width / 694 || 1;
    put(ev.clientX || ev.clientY ? { x: (ev.clientX - r.left) / u, y: (ev.clientY - r.top) / u } : somewhere());
    making.touch();
  }, making.scope);
  swatches.forEach((b, i) =>
    carrySwatch(ctx, making.scope, b, {
      art: () => o.things[i],
      take() {
        chosen = true;
        pick(i);
        audio.sfx('tap');
        void press(b, making.scope);
        making.touch();
      },
      target: () => o.rect,
      drop(at) {
        put(at);
        making.touch();
      },
    }),
  );
  await making.finished;
  region.remove();
  for (const b of swatches) b.remove();
}

/** Three things for one place on the unicorn, tried on at once over what it wears already. */
export async function tryOn(ctx: ActivityCtx, slot: OutfitSlot, options: readonly Piece[], worn: Partial<Outfit>, onShow?: (tiles: HTMLElement[]) => void, stay = false): Promise<Piece> {
  const s = sheet(ctx);
  void stepAside(ctx);
  const model = unicorn(ctx, s.el, 347, 262, 176, { ...worn, [slot]: options[0] });
  const picked = pickOne(ctx, s.el, row(PLAY, options.length, 90, 48, PLAY.y + PLAY.h - 90), options.map((o) => garmentSvg(slot, o)), (i) => {
    model.wear({ ...worn, [slot]: options[i] });
    ctx.sparkles({ x: 347, y: 200 }, 4);
  });
  onShow?.([...s.el.querySelectorAll<HTMLElement>('button')]);
  const i = await picked;
  wearInCorner(ctx, { ...worn, [slot]: options[i] });
  // At the very end she stays on the stage in it, for the praise.
  if (stay) for (const b of s.el.querySelectorAll('button')) void animate(b, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, ctx.scope);
  else await s.leave();
  return options[i];
}

/** The same piece with three trimmings that are on the shelf today. */
export async function edges(ctx: ActivityCtx, slot: OutfitSlot, p: Piece, worn: Partial<Outfit>): Promise<Piece> {
  const kinds = ctx.rng.sample(ctx.supplies(TRIMS_SHELF).filter((t) => t !== 'none'), 3);
  const colours = ctx.rng.sample<DyeColor>(ctx.supplies(COLOURS).filter((c) => c !== p.fabric.color && c !== 'brown'), 3);
  return tryOn(ctx, slot, kinds.map((kind, i): Piece => ({ ...p, trim: { kind, color: colours[i] } })), worn, (tiles) => tiles.forEach((t, i) => ctx.somethingNew(TRIMS_SHELF, kinds[i], t)));
}

/**
 * Shared by player one's paint and design games: hair-salon, room-maker and
 * flower-studio. One table for all three: a big picture made of layers, a few
 * swatches with a "more" button, and the done button above the portrait.
 *
 *   openRoom       the backdrop
 *   picture        the layered picture on the table
 *   chooseCard     two or three big picture cards, any of them right
 *   paintTable     colours and cloths onto the parts of the picture
 *   placeTable     little things, exactly where one likes
 *   makeSweep      rubbing, brushing, rinsing: every spot changes under the tool
 *
 * Laid out for a player on the left and mirrored for one on the right (the
 * picture itself keeps its left and right). Geometry, design units:
 *   picture  x 132..372, y 116..366     swatches x 381..657, y 118..296
 *   done     above the portrait (14..118, 132..236)
 *   steps    beside the helper (372..577, 314..366)
 */
import './hands.css';
import './makeover.css';
import { audio, type SfxName } from '../audio';
import { animate, EASE, EASE_OUT, motion } from '../core/anim';
import { el, U } from '../core/dom';
import { onTap } from '../core/input';
import { ms, type Scope } from '../core/time';
import { popIn, press } from '../ui/fx';
import { FIELD, type Rect } from '../world/layout';
import { moreSvg } from './draw-studio';
import { carrySwatch, helpLadder, makeRegion, makeSwatch, moveTo, paintRegions, tapButton, WAY_RUB, type Handy, type Painter } from './hands';
import { box, choice, pickAny, PLAY, progressed, row, type ActivityCtx, type Point } from './kit';
import { freeSpot, type Pt } from './place-free';
import { openMaking } from './project';
import { mx } from './studio';

/* ---------- The table ---------- */

export const PIC: Rect = { x: 132, y: 116, w: 240, h: 250 };
/** The part of the picture that buttons may cover (its own units): 18 clear of the done button and the swatches. */
export const REACH: Rect = { x: 4, y: 0, w: 227, h: 250 };
/** A part of the picture as a button on the field. With player one on the right the swatches lie on the other side, so everything moves over a little. */
function partRect(ctx: ActivityCtx, r: Rect): Rect {
  const pic = picAt(ctx);
  return { ...r, x: pic.x + r.x + (pic.x === PIC.x ? 0 : 5), y: pic.y + r.y };
}
export const STEPS: Rect = { x: 372, y: 314, w: 205, h: 52 };
const CELL = 80;
const CELLS: readonly Rect[] = [
  { x: 381, y: 118, w: CELL, h: CELL },
  { x: 479, y: 118, w: CELL, h: CELL },
  { x: 577, y: 118, w: CELL, h: CELL },
  { x: 381, y: 216, w: CELL, h: CELL },
];
const MORE: Rect = { x: 479, y: 216, w: CELL, h: CELL };
const DONE: Point = { x: 66, y: 184 };
/** Swatches on the table at once. */
export const HANDFUL = 4;

export const doneAt = (ctx: ActivityCtx): Point => {
  const r = mx(ctx, { ...DONE, w: 0, h: 0 });
  return { x: r.x, y: r.y };
};
/** How far the picture moves over when player one sits on the right. */
export const picAt = (ctx: ActivityCtx): Rect => mx(ctx, PIC);
/** The four places for swatches, or for parts waiting to go in. */
export const cellsAt = (ctx: ActivityCtx): Rect[] => CELLS.map((r) => mx(ctx, r));

/** Put a room of one's own behind the activity. */
export function openRoom(ctx: ActivityCtx, markup: string): void {
  const room = el('div', { class: 'stage-fill act-backdrop mk-room' });
  room.innerHTML = markup;
  ctx.root.before(room);
}

export interface Picture<L extends string> {
  el: HTMLElement;
  layer: Record<L, HTMLElement>;
  set(l: L, markup: string): void;
}
/** A box with one layer over the other, the first at the back. */
export function picture<L extends string>(ctx: ActivityCtx, r: Rect, layers: readonly L[], cls = ''): Picture<L> {
  const node = box(ctx.root, r, `mk-picture ${cls}`);
  const layer = {} as Record<L, HTMLElement>;
  for (const l of layers) {
    layer[l] = el('div', { class: 'mk-layer', 'data-layer': l });
    node.append(layer[l]);
  }
  return {
    el: node,
    layer,
    set(l, markup) {
      layer[l].innerHTML = markup;
    },
  };
}

export async function fadeOut(ctx: ActivityCtx, nodes: ReadonlyArray<HTMLElement | null>): Promise<void> {
  const all = nodes.filter((n): n is HTMLElement => n !== null);
  await Promise.all(all.map((n) => animate(n, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, ctx.scope)));
  for (const n of all) n.remove();
}

/** The strip of steps makes room (the done button comes where it stands) and comes back. */
export function stripAside(ctx: ActivityCtx): () => void {
  const strip = ctx.root.querySelector<HTMLElement>('.act-steps');
  const fade = (from: number, to: number): void => {
    if (strip) void animate(strip, [{ opacity: from }, { opacity: to }], { duration: 320 }, ctx.scope);
  };
  fade(1, 0);
  return () => fade(0, 1);
}

/* ---------- Picture cards ---------- */

/** Three (or fewer) big cards; any of them is right. The cards go when one is chosen. */
export async function chooseCard(ctx: ActivityCtx, pictures: readonly string[], h = 170, onStage?: (cards: HTMLButtonElement[]) => void): Promise<number> {
  const cards = row(PLAY, pictures.length, 126, 18, PLAY.y + 4 + (184 - h) / 2, h).map((r, i) => {
    const b = choice(ctx.root, r, true, 'rh-tile mk-card', pictures[i]);
    const art = b.querySelector('svg');
    if (art) void popIn(art, ctx.scope, 360 + i * 60);
    return b;
  });
  onStage?.(cards);
  const i = Math.max(0, await pickAny(ctx, cards, { settleMs: 1100, maxPicks: 8, onPick: () => audio.sfx('pick') }));
  for (const c of cards) c.dataset.used = 'true';
  progressed(ctx);
  await fadeOut(ctx, cards);
  return i;
}

/* ---------- The shelf: a handful of swatches and "more" ---------- */

export interface ShelfOpts<V> {
  items: readonly V[];
  art(v: V): string;
  /** A thing came on the table: the place for `ctx.somethingNew`. */
  shown?(v: V, on: HTMLElement): void;
}
interface Table<V> {
  buttons: HTMLButtonElement[];
  at(i: number): V;
  remove(): HTMLElement[];
}

function layTable<V>(ctx: ActivityCtx, s: Scope, touch: () => void, o: ShelfOpts<V>): Table<V> {
  const pages = Math.max(1, Math.ceil(o.items.length / HANDFUL));
  let page = 0;
  const at = (i: number): V => o.items[(page * HANDFUL + i) % o.items.length];
  const buttons = CELLS.slice(0, Math.min(HANDFUL, o.items.length)).map((r) => makeSwatch(ctx.root, mx(ctx, r), '', 'mk-swatch'));
  const lay = (): void =>
    buttons.forEach((b, i) => {
      (b.firstElementChild as HTMLElement).innerHTML = o.art(at(i));
      o.shown?.(at(i), b);
    });
  lay();
  let more: HTMLButtonElement | null = null;
  if (pages > 1) {
    const m = (more = makeSwatch(ctx.root, mx(ctx, MORE), moreSvg(), 'mk-swatch mk-more'));
    let turned = -Infinity;
    onTap(m, () => {
      touch();
      const now = performance.now();
      if (now - turned < ms(260)) return;
      turned = now;
      page = (page + 1) % pages;
      audio.sfx('rustle');
      void press(m, s);
      lay();
      buttons.forEach((b, i) => {
        const art = b.firstElementChild;
        if (art) void animate(art, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: i * 40 }, s);
      });
    }, s);
  }
  return { buttons, at, remove: () => (more ? [...buttons, more] : buttons) };
}

/* ---------- Painting the parts of a picture ---------- */

/** Until she chooses for herself, every part gets the next thing on the table, so that a quick tap here and there looks lively too. */
function byTurns(count: number, pick: (i: number) => void): { onPick(): void; painted(): void; open(): void } {
  let own = false;
  let on = 0;
  let turning = true;
  return {
    open: () => void (turning = false),
    onPick() {
      if (!turning) own = true;
    },
    painted() {
      if (own) return;
      turning = true;
      pick((on = (on + 1) % count));
      turning = false;
    },
  };
}

export interface PaintPart<V> {
  id: string;
  /** Its button, in the picture's own units (at least 80 x 80, 18 apart, inside `REACH`). */
  at: Rect;
  apply(v: V): void;
}
export interface PaintTableOpts<V> extends ShelfOpts<V> {
  parts: ReadonlyArray<PaintPart<V>>;
  /** Every part before the done button comes (default), or any one. */
  any?: boolean;
  sound?: SfxName;
}

/** Pick a swatch, tap a part: it changes at once. Any order, any number of times. Ends with the done button. */
export async function paintTable<V>(ctx: ActivityCtx, o: PaintTableOpts<V>): Promise<void> {
  let painter: Painter | null = null;
  const making = openMaking(ctx, {
    ready: () => (o.any ? (painter?.filled() ?? 0) > 0 : (painter?.full() ?? false)),
    next: () => painter?.next() ?? null,
    doneAt: doneAt(ctx),
  });
  const regions = o.parts.map((p) => {
    const b = makeRegion(ctx.root, partRect(ctx, p.at), 'mk-part');
    b.dataset.part = p.id;
    return { el: b, paint: (v: V) => p.apply(v) };
  });
  const table = layTable(ctx, making.scope, making.touch, o);
  const turns = byTurns(table.buttons.length, (i) => painter?.pick(i));
  painter = paintRegions<V>(ctx, making.scope, making.touch, {
    swatches: table.buttons.map((b, i) => ({
      el: b,
      get value() {
        return table.at(i);
      },
    })),
    regions,
    start: 0,
    sound: o.sound,
    onPick: turns.onPick,
    onPaint: (i) => {
      const c = ctx.centreOf(regions[i].el);
      ctx.sparkles(c, 3);
      turns.painted();
    },
  });
  turns.open();
  await making.finished;
  for (const node of [...regions.map((r) => r.el), ...table.remove()]) node.remove();
}

/** The same without a done button: it ends by itself, a moment after every region has something. */
export function fillAll<V>(ctx: ActivityCtx, o: { swatches: ReadonlyArray<{ el: HTMLButtonElement; value: V }>; regions: ReadonlyArray<{ el: HTMLButtonElement; paint(v: V): void }>; sound?: SfxName }): Promise<void> {
  return new Promise((resolve) => {
    const s = ctx.scope.child();
    let over = false;
    const look = (): void => {
      if (over || !painter.full()) return;
      over = true;
      // Time for one change of mind.
      s.after(900, () => {
        s.dispose();
        resolve();
      }, 'anim');
    };
    const turns = byTurns(o.swatches.length, (i) => painter.pick(i));
    const painter: Painter = paintRegions<V>(ctx, s, () => ladder.touch(), {
      ...o,
      start: 0,
      onPick: turns.onPick,
      onPaint() {
        turns.painted();
        s.after(1, look, 'anim');
      },
    });
    turns.open();
    const ladder = helpLadder(ctx, s, { open: true, next: () => (over ? null : painter.next()) });
  });
}

/* ---------- Putting little things where one likes ---------- */

export interface Placed<V> {
  what: V;
  at: [number, number];
}
export interface PlaceTableOpts<V> extends ShelfOpts<V> {
  /** Where they may go, in the picture's own units. A touch beside it comes in to the nearest place. */
  area: readonly Pt[];
  /** How far apart they stay. */
  gap: number;
  least: number;
  most: number;
  /** Nice places for the hand (and for a tap from a keyboard), one after the other. */
  nice: readonly Pt[];
  things: Placed<V>[];
  draw(): void;
  sound?: SfxName;
}

/** Tap the picture and the thing in the hand goes just there; the next kind comes to the hand until one is chosen. */
export async function placeTable<V>(ctx: ActivityCtx, o: PlaceTableOpts<V>): Promise<void> {
  const pic = picAt(ctx);
  const region = makeRegion(ctx.root, partRect(ctx, REACH), 'mk-part');
  let hand = 0;
  let chosen = false;
  const niceNow = (): Point => {
    const [x, y] = o.nice[o.things.length % o.nice.length];
    return { x: pic.x + x, y: pic.y + y };
  };
  const making = openMaking(ctx, {
    ready: () => o.things.length >= o.least,
    next: () => (o.things.length >= o.least ? null : { el: region, at: niceNow(), run: () => put(niceNow()), rest: o.least - o.things.length }),
    doneAt: doneAt(ctx),
    maxMs: 60000,
  });
  const table = layTable(ctx, making.scope, making.touch, o);
  const pick = (i: number): void => {
    hand = i;
    table.buttons.forEach((b, k) => (b.dataset.picked = String(k === i)));
  };
  pick(0);
  function put(p: Point): void {
    // When there is no more room the oldest one makes way.
    if (o.things.length >= o.most) o.things.shift();
    const at = freeSpot([p.x - pic.x, p.y - pic.y], o.things.map((t) => t.at), o.area, o.gap);
    o.things.push({ what: table.at(hand), at });
    o.draw();
    region.dataset.count = String(o.things.length);
    if (o.things.length >= o.least) region.dataset.filled = 'true';
    audio.sfx(o.sound ?? 'fit', { step: (o.things.length % 5) + 1 });
    progressed(ctx);
    ctx.sparkles({ x: pic.x + at[0], y: pic.y + at[1] }, 3);
    if (!chosen) pick((hand + 1) % table.buttons.length);
  }
  let last = -Infinity;
  onTap(region, (ev) => {
    const now = performance.now();
    if (now - last < ms(140)) return;
    last = now;
    const r = ctx.root.getBoundingClientRect();
    const u = r.width / FIELD.w || 1;
    put(ev.clientX || ev.clientY ? { x: (ev.clientX - r.left) / u, y: (ev.clientY - r.top) / u } : niceNow());
    making.touch();
  }, making.scope);
  table.buttons.forEach((b, i) =>
    carrySwatch(ctx, making.scope, b, {
      art: () => o.art(table.at(i)),
      take() {
        chosen = true;
        pick(i);
        audio.sfx('tap');
        void press(b, making.scope);
        making.touch();
      },
      target: () => pic,
      drop(at) {
        put(at);
        making.touch();
      },
    }),
  );
  ctx.focus(region);
  await making.finished;
  for (const node of [region, ...table.remove()]) node.remove();
}

/* ---------- Sweeping over spots ---------- */

export interface SweepSpot {
  /** In the button's own units. */
  x: number;
  y: number;
  r: number;
  markup: string;
}
export interface SweepOpts {
  rect: Rect;
  spots: readonly SweepSpot[];
  /** What is in the hand, and how big (units). */
  tool: string;
  size?: number;
  /** The spots come under the tool (foam) or go away (a tangle). */
  way: 'come' | 'go';
  sound: SfxName;
  /** Instead of a plain fade when a spot goes. */
  leave?(spot: HTMLElement, i: number): void;
}
export interface Sweep extends Handy {
  /** The spots, so that the next tool can work on the same ones. */
  spots: HTMLElement[];
}

/** Like `makeRub`, but the spots may come as well as go, and the tool is whatever the job needs. */
export function makeSweep(ctx: ActivityCtx, parent: HTMLElement, o: SweepOpts): Sweep {
  const node = tapButton(parent, o.rect, 'tool', 'mk-sweep');
  const total = o.spots.length;
  const nodes = o.spots.map((p) => {
    const d = el('div', { class: 'mk-spot' });
    d.style.cssText = `left:${U(p.x - p.r)};top:${U(p.y - p.r)};width:${U(p.r * 2)};height:${U(p.r * 2)};opacity:${o.way === 'come' ? 0 : 1}`;
    d.innerHTML = p.markup;
    node.append(d);
    return d;
  });
  const T = o.size ?? 78;
  const hand = el('div', { class: 'mk-tool act-toolhold' });
  hand.style.width = hand.style.height = U(T);
  const swing = el('div');
  swing.innerHTML = o.tool;
  hand.append(swing);
  node.append(hand);
  const place = (x: number, y: number): string => `translate(${U(x - T / 2)}, ${U(y - T / 2)})`;
  hand.style.transform = place(o.rect.w / 2, o.rect.h / 2);
  const held = (p: Point): string => place(Math.min(o.rect.w, Math.max(0, p.x - o.rect.x)), Math.min(o.rect.h, Math.max(0, p.y - o.rect.y - 16)));
  const left = new Set(o.spots.map((_, i) => i));
  const change = (i: number): void => {
    const d = nodes[i];
    const p = o.spots[i];
    if (o.way === 'come') {
      void animate(d, [{ opacity: 0, transform: motion.reduced ? 'scale(1)' : 'scale(0.4)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 420, easing: EASE_OUT }, ctx.scope);
      d.style.opacity = '1';
    } else if (o.leave) o.leave(d, i);
    else {
      void animate(d, [{ opacity: 1 }, { opacity: 0 }], { duration: 380 }, ctx.scope);
      d.style.opacity = '0';
      ctx.sparkles({ x: o.rect.x + p.x, y: o.rect.y + p.y }, 3);
    }
  };
  return {
    el: node,
    spots: nodes,
    total,
    get count() {
      return total - left.size;
    },
    step(at, dragged) {
      if (left.size === 0) return false;
      const x = at ? at.x - o.rect.x : -1;
      const y = at ? at.y - o.rect.y : -1;
      const next = at ? [...left].reduce((a, b) => (Math.hypot(o.spots[b].x - x, o.spots[b].y - y) < Math.hypot(o.spots[a].x - x, o.spots[a].y - y) ? b : a)) : [...left][0];
      left.delete(next);
      progressed(ctx);
      node.dataset.count = String(total - left.size);
      audio.sfx(o.sound, { step: total - left.size });
      change(next);
      if (!dragged) void moveTo(hand, place(o.spots[next].x, o.spots[next].y), 260, ctx.scope);
      if (!motion.reduced) void animate(swing, [{ transform: 'rotate(0deg)' }, { transform: 'rotate(8deg)', offset: 0.3 }, { transform: 'rotate(-8deg)', offset: 0.7 }, { transform: 'rotate(0deg)' }], { duration: 380 }, ctx.scope);
      if (left.size === 0) {
        node.dataset.done = 'true';
        ctx.scope.after(420, () => node.classList.remove('is-held'), 'anim');
      }
      return true;
    },
    hold(on) {
      node.classList.toggle('is-held', on);
    },
    at() {
      const p = o.spots[[...left][0] ?? 0];
      return { x: o.rect.x + p.x, y: o.rect.y + p.y };
    },
    drag(p) {
      hand.style.transform = held(p);
    },
    stride: 44,
    tail: total > 3 ? 1 : 0,
    way: WAY_RUB,
  };
}

/* ---------- Small motions ---------- */

/** A happy hop on the spot. */
export async function hop(ctx: ActivityCtx, node: HTMLElement, times = 2, lift = 16): Promise<void> {
  if (motion.reduced) {
    await ctx.scope.wait(500);
    return;
  }
  for (let i = 0; i < times; i += 1) {
    await animate(node, [{ transform: 'translateY(0)' }, { transform: `translateY(${U(-lift)})`, offset: 0.45 }, { transform: 'translateY(0)' }], { duration: 480, easing: EASE }, ctx.scope);
  }
}
/** Slide a node over by (dx, dy) and leave it there. */
export async function slideBy(ctx: ActivityCtx, node: HTMLElement, dx: number, dy = 0, scale = 1, duration = 600): Promise<void> {
  const to = `translate(${U(dx)}, ${U(dy)}) scale(${scale})`;
  await animate(node, [{ transform: 'translate(0, 0) scale(1)' }, { transform: to }], { duration: motion.reduced ? 160 : duration, easing: EASE }, ctx.scope);
  node.style.transform = to;
}

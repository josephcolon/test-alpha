/**
 * The fix-it shop: what both fixing activities share (player two track).
 *
 *   openShop(ctx, ...)   the garage; the visitor rolls in, tired; the broken place comes close
 *   shop.*               the close-up bench, the tray, parts that fly to their places
 *   shop.finish(...)     the visitor wakes up glad, tries the mended part and stays for the praise
 *
 * Kit rules apply (hands.ts, project.ts). Buttons live on `ctx.root`; the
 * pictures behind them live on the bench, in the same root units.
 */
import './fix-it.css';
import { DYE, dyeSvg } from '../art';
import { audio } from '../audio';
import { animate, EASE, EASE_OUT, motion } from '../core/anim';
import { el, U } from '../core/dom';
import type { DyeColor } from '../core/types';
import { rides, sideOf, state } from '../state';
import { characterSvg } from '../ui/character';
import { bounce, popIn } from '../ui/fx';
import type { Rect } from '../world/layout';
import {
  archSvg,
  BENCH,
  benchBack,
  benchSvg,
  floorSvg,
  garageSvg,
  LOOKS,
  photoSvg,
  spotSvg,
  tone,
  VISITOR_TONE,
  visitorSvg,
  type Back,
  type Tone,
  type VisitorLook,
} from './draw-fix-it';
import { lately, planFinishes, planTools, type Finish, type Level, type Option, type Reward, type Tool, type Visitor } from './fix-it-plan';
import { boltHeadSvg, hammerSvg, screwHeadSvg, TOOL_PICTURES } from './hands-art';
import { makeRegion, makeRub, makeSwatch, paintRegions, tapButton, workAll, type Handy } from './hands';
import { tuneSvg } from './helping';
import { box, choice, chooseOne, CORNERS, PLAY, progressed, row, stepAside, type ActivityCtx, type ActivityOutcome, type Point } from './kit';
import { carDecoSvg } from './draw-two';
import { pickOneOf } from './together-parts';
import { DECO_SHELF } from './plan-two';
import { COLOURS } from '../core/supplies';
import { openMaking, type Step } from './project';

export type Trouble = 'wheel' | 'panel' | 'lamp' | 'bumper';

const TOOL_ART: Record<Tool, () => string> = {
  spanner: TOOL_PICTURES.spanner,
  driver: TOOL_PICTURES.driver,
  hammer: TOOL_PICTURES.hammer,
  pump: TOOL_PICTURES.pump,
  brush: TOOL_PICTURES.brush,
};

/** The colour of the player's own truck: its paint, else the ride's. */
function truckTone(): Tone {
  const paint = state.progress.creations.truck.body;
  if (paint) return tone(DYE[paint.fabric.color]);
  return tone({ dump: '#ffd65e', fire: '#f1837e', tow: '#64c4c8' }[rides().p2]);
}

export interface TrayOpts<T extends string> {
  options: ReadonlyArray<Option<T>>;
  art(key: T): string;
  /** Where the right one goes, and what it looks like there (default: the tile's picture). */
  to: Rect;
  placed?(key: T): string;
  tiles?: readonly Rect[];
  /** Another round follows with the rest of the tray: the other tiles stay where they are. */
  more?: boolean;
  /** Leave the flown piece where it landed (default: it goes, because the bench now shows it). */
  stay?: boolean;
}

export interface Shop {
  readonly tone: Tone;
  readonly visitor: Visitor;
  /** The picture on the bench. Setting it replaces everything there. */
  draw(back: Back, body: string): void;
  /** A layer of its own over the bench picture, for things that move or fade. `r` in root units. */
  layer(r: Rect, markup: string, cls?: string): HTMLDivElement;
  /** Slide the bench picture aside (true) so the tray has room, or back to the middle. */
  aside(on: boolean): Promise<void>;
  /** A point of the bench picture while it is aside. */
  asidePoint(p: Point): Point;
  /** Choose the right thing from the tray; it flies to its place. */
  pick<T extends string>(o: TrayOpts<T>): Promise<void>;
  /** Clear buttons that have done their work. */
  tidy(): void;
  /** Make finished buttons part of the bench picture. */
  adopt(els: readonly HTMLElement[], into?: HTMLElement): void;
  /** The cart's wheels wear the flower that was picked. */
  flower(c: DyeColor): void;
  /** Something the visitor wears on its side from now on. */
  wear(markup: string): void;
  /** What the waiting player hands over from now on. */
  gift(markup: string): void;
  finish(fix: { test?: 'drive' | 'light' | 'work'; reward?: Reward | null }): Promise<ActivityOutcome | void>;
}

/** The tray's four places, on the right of the bench. */
export const TRAY: Rect[] = [
  { x: 352, y: 136, w: 88, h: 88 },
  { x: 458, y: 136, w: 88, h: 88 },
  { x: 352, y: 252, w: 88, h: 88 },
  { x: 458, y: 252, w: 88, h: 88 },
];
export const trayFor = (n: number): Rect[] => {
  if (n === 2) return [{ ...TRAY[0], y: 194 }, { ...TRAY[1], y: 194 }];
  if (n === 3) return [TRAY[0], TRAY[1], { ...TRAY[2], x: 405 }];
  return TRAY;
};

/** How far the bench picture moves aside, and how big it is there. */
const ASIDE = { dx: -103, k: 0.8 } as const;
const MID: Point = { x: BENCH.x + BENCH.w / 2, y: BENCH.y + BENCH.h / 2 };

/** A visitor's picture, or the part of it with the face. */
function visitorArt(ctx: ActivityCtx, v: Visitor, crop = false, more: { flower?: DyeColor; flat?: boolean; track?: boolean } = {}): string {
  const look = LOOKS[v];
  if (v !== 'truck') return visitorSvg(v, { ...more, viewBox: crop ? look.face : undefined });
  const art = characterSvg('p2', { decor: ctx.req.decor, photo: !crop });
  const f = look.face;
  return crop ? art.replace('viewBox="0 0 120 100"', `viewBox="${f.x} ${f.y} ${f.w} ${f.h}"`) : art;
}

const GROUND = 336;

export async function openShop(ctx: ActivityCtx, visitor: Visitor, trouble: Trouble, flat = false, track = false): Promise<Shop> {
  const { root, scope } = ctx;
  const look: VisitorLook = LOOKS[visitor];
  const t = visitor === 'truck' ? truckTone() : VISITOR_TONE[visitor];
  const side = ctx.actor ? sideOf(ctx.actor) : 'right';

  /* The garage stands behind the characters. */
  const backdrop = root.parentElement?.querySelector('.act-backdrop');
  if (backdrop) {
    backdrop.innerHTML = garageSvg();
    // The tool rack stays on the teammate's side, away from the strip of steps.
    if (side === 'left') (backdrop as HTMLElement).style.transform = 'scaleX(-1)';
  }
  // The player's own truck is the visitor: then it is not in the corner as well.
  const aside = visitor === 'truck' ? stepAside(ctx) : null;
  const photos = el('div', { class: 'fix-layer' });
  const wide = visitor === 'truck' ? 236 : 316;
  const k = wide / look.w;
  const at: Rect = { x: MID.x - wide / 2, y: GROUND - look.ground * k, w: wide, h: look.h * k };
  const front = el('div', { class: 'fix-layer' });
  root.prepend(photos, front);
  const before = lately(ctx.req.recentJobs);
  const photoAt = (i: number): Rect => ({ x: 206 + i * 74, y: 118, w: 60, h: 52 });
  before.forEach((v, i) => box(photos, photoAt(i), 'fix-photo', photoSvg(visitorArt(ctx, v))));

  const holder = box(front, at, 'fix-visitor-holder is-asleep is-rolling', visitorArt(ctx, visitor, false, { flat, track }));
  const spot = look[trouble];
  const spotAt: Point = { x: at.x + spot.x * k, y: at.y + spot.y * k };

  /* It rolls in, tired. */
  ctx.caption(visitor === 'cart' ? 'fixit_cart' : visitor === 'truck' ? 'fixit_truck' : 'fixit_help');
  const from = `translateX(${U(-560)})`;
  audio.sfx('roll', { gain: 0.6 });
  await animate(holder, motion.reduced ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: from }, { transform: 'translateX(0)' }], { duration: motion.reduced ? 400 : 1300, easing: EASE_OUT }, scope);
  holder.classList.remove('is-rolling');

  /* Here is the trouble. */
  const R = Math.max(34, spot.r * k * 1.15);
  const ring = box(front, { x: spotAt.x - R, y: spotAt.y - R, w: R * 2, h: R * 2 }, 'fix-piece', spotSvg());
  audio.sfx('glow');
  await animate(ring, [{ opacity: 0, transform: motion.reduced ? 'scale(1)' : 'scale(0.6)' }, { opacity: 1, transform: 'scale(1)', offset: 0.45 }, { opacity: 1, transform: motion.reduced ? 'scale(1)' : 'scale(1.1)' }], { duration: 900 }, scope);

  /* The card with the close-up grows out of it. */
  const card = box(root, BENCH, 'fix-card');
  const clip = el('div', { class: 'fix-clip' });
  const back = el('div', { class: 'fix-bench' });
  const arch = el('div', { class: 'fix-bench' });
  const floor = el('div', { class: 'fix-bench' });
  const bench = el('div', { class: 'fix-bench' });
  clip.append(back, arch, floor, bench);
  card.append(clip);
  card.style.opacity = '0';
  card.style.transformOrigin = `${U(spotAt.x - BENCH.x)} ${U(spotAt.y - BENCH.y)}`;
  const grow = (on: boolean): Promise<void> => {
    const small = { transform: motion.reduced ? 'scale(1)' : 'scale(0.16)', opacity: 0 };
    const mid = { transform: motion.reduced ? 'scale(1)' : 'scale(0.4)', opacity: 1, offset: on ? 0.35 : 0.65 };
    const full = { transform: 'scale(1)', opacity: 1 };
    return animate(card, on ? [small, mid, full] : [full, mid, small], { duration: 560, easing: EASE }, scope);
  };

  /* The visitor's face looks on from above the teammate. */
  const c = CORNERS[side === 'left' ? 'right' : 'left'];
  const face = box(root, { x: c.x + c.w / 2 - 41, y: 148, w: 82, h: 82 }, 'fix-face is-asleep', visitorArt(ctx, visitor, true));
  face.style.opacity = '0';

  /* The waiting player hands things over. */
  let gift = TOOL_PICTURES.bolt();
  ctx.onHelp((m) => {
    audio.sfx('pop');
    void m.send(gift, { size: 42 }).then(() => ctx.sparkles(m.to, 4));
    if (!motion.reduced) void bounce(face, scope, 0.5);
  });
  /** On the way out the teammate sings along with the horn. */
  const tootAlong = (): void =>
    ctx.onHelp((m) => {
      audio.sfx('chime2', { gain: 0.7 });
      void m.send(tuneSvg(m.n % 2 ? 'pink' : 'blue'), { size: 34, to: { x: MID.x - 60 + ((m.n * 53) % 120), y: 176 } });
      if (!motion.reduced) void bounce(holder, scope, 0.4);
    });

  let opened = false;
  let isAside = false;
  let flower: DyeColor | undefined;
  let worn = '';
  /** The visitor as it is now, with whatever was put on its side. */
  const dressed = (more: { flower?: DyeColor; flat?: boolean } = {}): string => {
    if (!worn) return visitorArt(ctx, visitor, false, { track, ...more });
    const half = look.panel.r * k * 0.8;
    return `${visitorArt(ctx, visitor, false, { track, ...more })}<div class="fix-worn" style="left:${U(look.panel.x * k - half)};top:${U(look.panel.y * k - half)};width:${U(half * 2)};height:${U(half * 2)}">${worn}</div>`;
  };
  let left: HTMLElement[] = [];
  let tray: HTMLElement | null = null;
  const wake = (): void => face.classList.remove('is-asleep');

  const shop: Shop = {
    tone: t,
    visitor,
    draw(kind, body) {
      back.innerHTML = benchSvg(benchBack(t, kind));
      arch.innerHTML = kind === 'arch' ? archSvg(t) : '';
      floor.innerHTML = kind === 'arch' ? floorSvg() : '';
      bench.innerHTML = benchSvg(body);
    },
    layer(r, markup, cls = '') {
      return box(bench, { x: r.x - BENCH.x, y: r.y - BENCH.y, w: r.w, h: r.h }, `fix-piece ${cls}`, markup);
    },
    async aside(on) {
      if (isAside === on) return;
      isAside = on;
      const tf = (v: boolean): string => (v ? `translate(${U(ASIDE.dx)}, 0) scale(${ASIDE.k})` : 'translate(0, 0) scale(1)');
      void animate(arch, [{ transform: tf(!on) }, { transform: tf(on) }], { duration: 480, easing: EASE }, scope);
      await animate(bench, [{ transform: tf(!on) }, { transform: tf(on) }], { duration: 480, easing: EASE }, scope);
    },
    asidePoint: (p) => ({ x: MID.x + ASIDE.dx + (p.x - MID.x) * ASIDE.k, y: MID.y + (p.y - MID.y) * ASIDE.k }),
    async pick(o) {
      const tiles = o.tiles ?? trayFor(o.options.length);
      const again = left.length > 0;
      // The tiles lie on a paper tray, so the picture behind them stays quiet.
      if (!tray?.isConnected) {
        const [x0, x1, y0, y1] = [Math.min(...tiles.map((r) => r.x)), Math.max(...tiles.map((r) => r.x + r.w)), Math.min(...tiles.map((r) => r.y)), Math.max(...tiles.map((r) => r.y + r.h))];
        tray = box(root, { x: x0 - 9, y: y0 - 9, w: x1 - x0 + 18, h: y1 - y0 + 24 }, 'fix-tray');
        void animate(tray, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 }, scope);
      }
      const under = tray;
      for (const e of left) e.remove();
      left = [];
      const choices = o.options.map((q, i) => {
        const b = choice(root, tiles[i], q.correct, 'rh-tile fix-tile', `<div class="fix-tile-art">${o.art(q.key)}</div>`);
        b.dataset.key = q.key;
        if (!again) void popIn(b, scope);
        return { el: b, correct: q.correct, key: q.key, tile: tiles[i] };
      });
      ctx.focus({ x: o.to.x + o.to.w / 2, y: o.to.y + o.to.h / 2 });
      await chooseOne(ctx, choices);
      wake();
      const right = choices.find((q) => q.correct) ?? choices[0];
      for (const q of choices) {
        const shown = q.el.classList.contains('is-wrong') ? 0.36 : 1;
        q.el.dataset.used = 'true';
        if (q !== right && o.more) {
          left.push(q.el);
          continue;
        }
        void animate(q.el, [{ opacity: q === right ? 0 : shown }, { opacity: 0 }], { duration: 320 }, scope).then(() => q.el.remove());
      }
      if (!o.more) void animate(under, [{ opacity: 1 }, { opacity: 0 }], { duration: 320 }, scope).then(() => under.remove());
      const piece = box(root, o.to, 'fix-piece', o.placed?.(right.key) ?? o.art(right.key));
      const f: Rect = { x: right.tile.x + 7, y: right.tile.y + 7, w: right.tile.w - 14, h: right.tile.h - 14 };
      const dx = f.x + f.w / 2 - (o.to.x + o.to.w / 2);
      const dy = f.y + f.h / 2 - (o.to.y + o.to.h / 2);
      const s = Math.min(f.w / o.to.w, f.h / o.to.h);
      await animate(piece, motion.reduced ? [{ opacity: 0 }, { opacity: 1 }] : [
        { transform: `translate(${U(dx)}, ${U(dy)}) scale(${s})` },
        { transform: `translate(${U(dx / 2)}, ${U(Math.min(0, dy) / 2 - 22)}) scale(${(s + 1) / 2})`, offset: 0.5 },
        { transform: 'translate(0, 0) scale(1)' },
      ], { duration: 560, easing: EASE }, scope);
      audio.sfx('fit');
      progressed(ctx);
      ctx.sparkles({ x: o.to.x + o.to.w / 2, y: o.to.y + o.to.h / 2 }, 5);
      if (!o.stay) scope.after(60, () => piece.remove(), 'anim');
    },
    tidy() {
      for (const b of root.querySelectorAll('.act-work, .fix-tile, .act-root > .fix-piece')) b.remove();
    },
    adopt(els, into = bench) {
      for (const e of els) {
        e.style.left = U(parseFloat(e.style.left) * 10 - BENCH.x);
        e.style.top = U(parseFloat(e.style.top) * 10 - BENCH.y);
        e.style.zIndex = '3';
        into.append(e);
      }
    },
    flower(c) {
      flower = c;
      holder.innerHTML = dressed({ flower: c });
    },
    wear(markup) {
      worn = markup;
    },
    gift(markup) {
      gift = markup;
    },
    async finish({ test = 'drive', reward = null }) {
      shop.tidy();
      ctx.caption('all_fixed');
      tootAlong();
      // The stage belongs to the visitor now.
      const steps = root.querySelector('.act-steps');
      if (steps) void animate(steps, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 }, scope);
      if (!aside) void stepAside(ctx);
      if (flat || worn) holder.innerHTML = dressed({ flower });
      holder.classList.remove('is-asleep');
      holder.classList.add('is-glad');
      void animate(face, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 }, scope);
      await grow(false);
      card.remove();
      face.remove();
      ctx.sparkles(spotAt, 6);
      // A happy hop and a toot; then the mended part shows what it can do.
      holder.classList.add('is-lit');
      audio.sfx('chime2');
      await bounce(holder, scope, 1);
      if (test === 'work') holder.classList.add('is-testing');
      if (test === 'drive') {
        holder.classList.add('is-rolling');
        await animate(holder, [{ transform: 'translateX(0)' }, { transform: motion.reduced ? 'translateX(0)' : `translateX(${U(-46)})` }], { duration: 700 }, scope);
        holder.classList.remove('is-rolling');
      } else await scope.wait(1100);
      // The player's own truck keeps something new.
      if (reward) {
        ctx.keep({ truck: { [reward.slot]: reward.piece } });
        ctx.caption('fixit_new_part');
        holder.innerHTML = dressed();
        audio.sfx('star');
        ctx.sparkles({ x: at.x + at.w * 0.6, y: at.y + at.h * 0.35 }, 8);
        await bounce(holder, scope, 1);
        await scope.wait(900);
      }
      // Its picture goes up on the wall; it rolls back onto its mat and is there, mended, for the praise.
      const frame = box(photos, photoAt(before.length), 'fix-photo', photoSvg(visitorArt(ctx, visitor, false, { flower, track })));
      void popIn(frame, scope, 460);
      audio.sfx('pop');
      await scope.wait(360);
      audio.sfx('go');
      holder.classList.add('is-rolling');
      if (test === 'drive' && !motion.reduced) await animate(holder, [{ transform: `translateX(${U(-46)})` }, { transform: 'translateX(0)' }], { duration: 700, easing: EASE }, scope);
      holder.classList.remove('is-rolling');
      await bounce(holder, scope, 1);
      if (reward) return { creations: { truck: { [reward.slot]: reward.piece } } };
    },
  };

  /** Called by the first `draw` through `begin` below. */
  shopOpeners.set(shop, async () => {
    if (opened) return;
    opened = true;
    void animate(face, [{ opacity: 0 }, { opacity: 1 }], { duration: 500 }, scope);
    audio.sfx('door', { gain: 0.6 });
    void animate(ring, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, scope).then(() => ring.remove());
    await grow(true);
  });
  return shop;
}

const shopOpeners = new WeakMap<Shop, () => Promise<void>>();
/** Once the bench is drawn: bring it close. */
export const lookClosely = (shop: Shop): Promise<void> => shopOpeners.get(shop)?.() ?? Promise.resolve();

/* ---------- Steps both activities use ---------- */

/** "Which tool fits?": the fastener waits, big, and the right tool goes to it. */
export function toolStep(ctx: ActivityCtx, shop: Shop, need: 'spanner' | 'driver', level: Level): Step {
  return {
    id: 'tool',
    caption: 'fixit_tool',
    icon: need === 'spanner' ? TOOL_PICTURES.bolt() : TOOL_PICTURES.screw(),
    async run() {
      await shop.aside(true);
      const c: Point = { x: 246, y: 243 };
      const big = box(ctx.root, { x: c.x - 58, y: c.y - 58, w: 116, h: 116 }, 'fix-piece', need === 'spanner' ? boltHeadSvg('silver') : screwHeadSvg('silver'));
      void popIn(big, ctx.scope);
      await shop.pick({
        options: planTools(need, level, ctx.rng),
        art: (k) => TOOL_ART[k](),
        to: { x: c.x - 6, y: c.y - 84, w: 90, h: 90 },
        stay: true,
      });
      audio.sfx(need === 'spanner' ? 'ratchet' : 'screw', { step: 2 });
      await ctx.scope.wait(300);
      for (const p of ctx.root.querySelectorAll('.act-root > .fix-piece')) void animate(p, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, ctx.scope).then(() => p.remove());
      await shop.aside(false);
    },
  };
}

/** The side of the visitor, close up: a panel to polish, paint or stick something on. */
const panelSvg = (t: Tone, body = ''): string => `<rect x="172" y="142" width="350" height="206" rx="34" fill="${t.deep}"/><rect x="172" y="136" width="350" height="206" rx="34" fill="${t.light}"/><rect x="194" y="146" width="306" height="10" rx="5" fill="#ffffff" opacity="0.6"/>${body}`;
/** Three soft bands of colour, viewBox 0 0 60 60. */
const bandsSvg = (c: readonly DyeColor[]): string => `<svg viewBox="0 0 60 60">${c.map((d, i) => `<rect x="${3 + i * 18.5}" y="4" width="17" height="52" rx="8" fill="${DYE[d]}"/>`).join('')}</svg>`;

/** The last touches a repair gets from level 4 on: polish, a sticker or painted stripes, which the visitor then wears. */
export function finishSteps(ctx: ActivityCtx, shop: Shop, words: { sticker: string; before: number }): Step[] {
  const { root, scope } = ctx;
  const start = (body = ''): void => {
    shop.tidy();
    shop.draw('plain', panelSvg(shop.tone, body));
  };
  const make: Record<Finish, () => Step> = {
    wax: () => ({
      id: 'wax',
      caption: 'fixit_wipe',
      icon: TOOL_PICTURES.cloth(),
      async run() {
        start();
        shop.gift(TOOL_PICTURES.cloth());
        const spots = ctx.rng.sample([[74, 66], [176, 58], [282, 68], [116, 150], [232, 154], [310, 146]] as const, 4).map(([x, y]) => ({ x, y, r: 34 }));
        const rub = makeRub(ctx, root, { rect: { x: 160, y: 132, w: 374, h: 216 }, spots, passes: 1, look: 'dust', tool: 'cloth' });
        await workAll(ctx, [rub]);
        rub.el.remove();
        ctx.sparkles({ x: 347, y: 220 }, 8);
        await scope.wait(500);
      },
    }),
    sticker: () => ({
      id: 'sticker',
      caption: words.sticker,
      icon: carDecoSvg('star').replace('<svg', '<svg style="background:#8fc4f0;border-radius:30%"'),
      async run() {
        const kinds = ctx.rng.sample(ctx.supplies(DECO_SHELF), 3);
        start('<rect x="198" y="168" width="140" height="140" rx="30" fill="#ffffff" opacity="0.45"/>');
        const at = (i: number): Rect => [{ x: 356, y: 142, w: 84, h: 84 }, { x: 460, y: 142, w: 84, h: 84 }, { x: 408, y: 252, w: 84, h: 84 }][i];
        const got = await pickOneOf(ctx, kinds.map((d, i) => ({ rect: at(i), markup: `<div class="fix-sticker" style="background:${shop.tone.deep}">${carDecoSvg(d)}</div>`, to: { x: 206, y: 176, w: 124, h: 124 } })), { keep: true });
        shop.wear(carDecoSvg(kinds[got.index]));
        shop.gift(carDecoSvg(kinds[got.index]));
        ctx.sparkles({ x: 268, y: 238 }, 6);
        await scope.wait(500);
      },
    }),
    stripes: () => ({
      id: 'stripes',
      caption: 'your_way',
      icon: TOOL_PICTURES.brush(),
      async run() {
        start();
        shop.gift(TOOL_PICTURES.brush());
        const paints = ctx.rng.sample(ctx.supplies(COLOURS).filter((c) => c !== 'white' && c !== 'brown'), 4);
        const bands: DyeColor[] = ['white', 'white', 'white'];
        const rects = [0, 1, 2].map((i): Rect => ({ x: 158 + i * 98, y: 228, w: 88, h: 112 }));
        const layers = rects.map((r) => shop.layer(r, ''));
        const show = (i: number): void => {
          layers[i].innerHTML = `<div class="fix-band" style="background:${DYE[bands[i]]}"></div>`;
        };
        rects.forEach((_, i) => show(i));
        const swatches = row(PLAY, 4, 80, 20, 134).map((r, i) => ({ el: makeSwatch(root, r, dyeSvg(paints[i])), value: paints[i] }));
        for (const s of swatches) void popIn(s.el, scope, 420);
        const making = openMaking(ctx, { ready: () => painter.full(), next: () => painter.next() });
        const regions = rects.map((r, i) => ({
          el: makeRegion(root, r),
          paint(c: DyeColor) {
            bands[i] = c;
            show(i);
            void animate(layers[i], [{ opacity: 0.3 }, { opacity: 1 }], { duration: 320 }, scope);
          },
        }));
        const painter = paintRegions<DyeColor>(ctx, making.scope, making.touch, { swatches, regions });
        await making.finished;
        for (const x of [...regions, ...swatches]) x.el.remove();
        shop.wear(bandsSvg(bands));
      },
    }),
  };
  return planFinishes(ctx.making, ctx.rng.fork('finish')).slice(0, Math.max(1, 7 - words.before)).map((f) => make[f]());
}

/** Something bent to tap flat with the hammer. Works with `workAll` like the kit's own tools. */
export function makeDent(ctx: ActivityCtx, parent: HTMLElement, o: { x: number; y: number; art: string; taps?: number; onTap?(n: number): void }): Handy {
  const S = 88;
  const total = o.taps ?? 3;
  const node = tapButton(parent, { x: o.x - S / 2, y: o.y - S / 2, w: S, h: S }, 'tool', 'act-nail');
  const mark = el('div', { class: 'act-layer' });
  mark.style.cssText = `left:${U(2)};top:${U(14)};width:${U(84)};height:${U(63)}`;
  mark.innerHTML = o.art;
  const hammer = el('div', { class: 'act-layer act-toolhold fix-hammer' });
  hammer.style.cssText = `left:${U(S * 0.28)};top:${U(-S * 0.1)};width:${U(S * 0.95)};height:${U(S * 0.57)}`;
  hammer.innerHTML = hammerSvg();
  hammer.style.transform = 'rotate(20deg)';
  node.append(mark, hammer);
  let count = 0;
  return {
    el: node,
    total,
    get count() {
      return count;
    },
    step() {
      if (count >= total) return false;
      const was = 1 - count / total;
      count += 1;
      const n = count;
      progressed(ctx);
      node.dataset.count = String(n);
      if (n === total) node.dataset.done = 'true';
      void animate(hammer, motion.reduced ? [{ transform: 'rotate(20deg)' }, { transform: 'rotate(20deg)' }] : [{ transform: 'rotate(20deg)' }, { transform: 'rotate(-3deg)', offset: 0.3 }, { transform: 'rotate(20deg)' }], { duration: 420 }, ctx.scope);
      ctx.scope.after(120, () => {
        audio.sfx('hammer', { step: n });
        o.onTap?.(n);
        const now = 1 - n / total;
        void animate(mark, [{ transform: `scale(${0.7 + 0.3 * was})`, opacity: was }, { transform: `scale(${0.7 + 0.3 * now})`, opacity: now }], { duration: 300 }, ctx.scope);
        if (n === total) {
          audio.sfx('seat');
          ctx.sparkles({ x: o.x, y: o.y }, 5);
        }
      }, 'anim');
      if (n === total) ctx.scope.after(460, () => node.classList.remove('is-held'), 'anim');
      return true;
    },
    hold(on) {
      node.classList.toggle('is-held', on);
    },
  };
}


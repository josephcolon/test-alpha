/**
 * The carpentry bench (player two track, learning: shapes, sizes, counting).
 * One of eight things is built from start to finish: saw and sand the plank,
 * fit the pieces that match, count the nails in, screw on the hinge, paint it
 * and try it out (the boat floats, a bird moves in, the wagon rolls). What is
 * built is kept, and stands on the shelf here on later visits.
 */
import '../bench.css';
import { audio } from '../../audio';
import { characterSvg } from '../../ui/character';
import { DYE, swatchSvg } from '../../art';
import { animate, EASE, motion } from '../../core/anim';
import { el, sprite, U } from '../../core/dom';
import { safeFabric } from '../../core/creations';
import type { Fabric, HomePiece } from '../../core/types';
import { sideOf, state } from '../../state';
import type { Rect } from '../../world/layout';
import { BENCH_FRIENDS, BENCH_SHELF, fits, GEOMETRY, pieceKey, planBench, RAMP, rampAngle, STOOL, THING, type BenchPiece, type BenchStep, type BenchThing } from '../bench-plan';
import {
  benchSvg, benchThingSvg, birdFaceSvg, birdSvg, cutGapSvg, cutLineSvg, cutX, friendSvg, hingeSvg, lawnSvg, noteSvg, pieceBox, pieceSvg, PLANK, planCardSvg, plankSvg, plateSvg, poleSvg, pondSvg, roadSvg, sawIcon, sawSvg, shelfSvg, thingSvg,
} from '../draw-bench';
import { FINGER_SETTLE, makeFastener, makeNail, makeRegion, makeRub, makeSwatch, paintRegions, smooth, TAP_SETTLE, tapButton, workAll, type Handy } from '../hands';
import { TOOL_PICTURES } from '../hands-art';
import { box, choice, chooseOne, hopBy, PLAY, progressed, row, stepAside, type ActivityCtx, type ActivityDef, type HelpFn, type Point } from '../kit';
import { openMaking, project, type Step } from '../project';

/* ---------- Layout (design units, the owner on the right) ---------- */

/** The thing at full size: hammering and screwing happen here. */
const WORK = { x: 177, y: 126, k: 1 };
const FIT = { x: 228, y: 118, k: 0.7 };
const PAINT_K = 0.72;
const PLANK_AT = { x: 169, y: 206 };
const BENCH: Rect = { x: 132, y: 250, w: 430, h: 142 };
const PLAN_CARD: Rect = { x: 14, y: 126, w: 104, h: 100 };
const TILE = 84;

interface View {
  x: number;
  y: number;
  k: number;
}
const place = (v: View): string => `translate(${U(v.x - v.k * WORK.x)}, ${U(v.y - v.k * WORK.y)}) scale(${v.k})`;

/* ---------- Two more things to work on ---------- */

/** The saw: every tap is one stroke along the line (sliding to and fro works too). */
function makeSaw(ctx: ActivityCtx, x: number, slant: number, strokes: number): Handy {
  const r: Rect = { x: x - 59, y: PLANK_AT.y - 18, w: 118, h: 158 };
  const node = tapButton(ctx.root, r, 'tool', 'bench-saw');
  const gap = el('div', { class: 'act-layer bench-gap' });
  gap.style.cssText = `left:${U(29)};top:${U(20)};width:${U(60)};height:${U(PLANK.h - 6)};transform:scaleY(0)`;
  gap.innerHTML = cutGapSvg(slant);
  const hold = el('div', { class: 'act-layer act-toolhold bench-saw-tool' });
  hold.style.cssText = `left:${U(54)};top:${U(6)};width:${U(56)};height:${U(150)};transform:rotate(${slant}deg)`;
  const blade = el('div', { class: 'act-layer' });
  blade.style.cssText = `inset:0`;
  blade.innerHTML = sawSvg();
  hold.append(blade);
  node.append(gap, hold);
  let count = 0;
  const line = smooth(ctx.scope, 0, (p) => (gap.style.transform = `scaleY(${p / strokes})`));
  const lean = smooth(ctx.scope, 0, (d) => (blade.style.transform = `translateY(${U(d)})`));
  const y = (d: number): string => `translateY(${U(motion.reduced ? 0 : d)})`;
  return {
    el: node,
    total: strokes,
    get count() {
      return count;
    },
    step(_at, dragged) {
      if (count >= strokes) return false;
      count += 1;
      node.dataset.count = String(count);
      progressed(ctx);
      audio.sfx('sand');
      line.to(count, dragged ? FINGER_SETTLE : TAP_SETTLE);
      // Under a finger the blade goes to and fro with it.
      if (!dragged) void animate(blade, [{ transform: y(0) }, { transform: y(-15), offset: 0.35 }, { transform: y(9), offset: 0.8 }, { transform: y(0) }], { duration: 340, easing: EASE }, ctx.scope);
      if (count === strokes) {
        node.dataset.done = 'true';
        ctx.scope.after(360, () => node.classList.remove('is-held'), 'anim');
      }
      return true;
    },
    hold(on) {
      node.classList.toggle('is-held', on);
    },
    drag(p) {
      if (!motion.reduced) lean.to(Math.min(18, Math.max(-18, (p.y - r.y - r.h / 2) * 0.5)), FINGER_SETTLE);
    },
    show: (p) => line.to(p, FINGER_SETTLE),
    // Any direction saws; a stroke is about half the plank.
    stride: 44,
    way: [{ x: 0, y: -34 }, { x: 0, y: 26 }, { x: 0, y: -34 }, { x: 0, y: 26 }],
  };
}

/** Trying it out: every tap anywhere in the scene brings the next bit of the story. */
function makeTry(ctx: ActivityCtx, aimAt: Point, stages: Array<() => Promise<unknown>>): Handy & { settled(): Promise<unknown> } {
  const node = tapButton(ctx.root, { x: PLAY.x, y: PLAY.y, w: PLAY.w, h: PLAY.h }, 'tool', 'bench-try');
  let count = 0;
  let tail: Promise<unknown> = Promise.resolve();
  return {
    el: node,
    total: stages.length,
    get count() {
      return count;
    },
    step() {
      if (count >= stages.length) return false;
      const stage = stages[count];
      count += 1;
      node.dataset.count = String(count);
      if (count === stages.length) node.dataset.done = 'true';
      progressed(ctx);
      // Quick taps queue up: the pictures follow one after the other.
      tail = tail.then(stage);
      return true;
    },
    hold() {},
    at: () => aimAt,
    settled: () => tail,
  };
}

/* ---------- The activity ---------- */

const homePieces = (): HomePiece[] => state.progress.creations.home.pieces.filter((p) => p.id.startsWith('bench.'));

const def: ActivityDef = {
  id: 'workbench',
  track: 'p2',
  kind: 'learning',
  favourite: true,
  cozy: true,
  hasWrong: true,

  async run(ctx) {
    const { root, scope } = ctx;
    const thing = ctx.draw(ctx.supplies(BENCH_SHELF));
    const plan = planBench(ctx.curriculum, ctx.level, ctx.rng, thing, ctx.making);
    const g = GEOMETRY[thing];
    root.dataset.thing = thing;
    /** The scene is laid out for an owner on the right; with swapped sides it is mirrored. */
    const flip = ctx.actor !== null && sideOf(ctx.actor) === 'left';
    const m = (r: Rect): Rect => (flip ? { ...r, x: 694 - r.x - r.w } : r);

    // The workshop: a shelf with earlier work, the plan, the bench.
    const back = box(root, { x: 0, y: 0, w: 694, h: 390 });
    const shelf = box(back, { x: 0, y: 0, w: 694, h: 390 });
    const earlier = homePieces().filter((p) => p.style !== thing).slice(-3);
    if (earlier.length) {
      box(shelf, { x: 217, y: 172, w: 260, h: 14 }, '', shelfSvg());
      earlier.forEach((p, i) => box(shelf, { x: 347 - (earlier.length * 84) / 2 + i * 84 + 5, y: 172 - 47, w: 74, h: 49 }, 'bench-box', benchThingSvg(p.style, p.fabric, p.trim.color)));
    }
    const plansCard = box(back, m(PLAN_CARD), '', planCardSvg(thing, plan.sockets));
    ctx.somethingNew(BENCH_SHELF, thing, plansCard);
    const bench = box(back, BENCH, '', benchSvg());

    // The thing itself. Its layer covers the field, so nails and screws made at full size can move in with it.
    const layer = el('div', { class: 'bench-thing' });
    root.append(layer);
    const inside = box(layer, { ...WORK, w: THING.w, h: THING.h });
    const picture = box(layer, { ...WORK, w: THING.w, h: THING.h }, 'bench-box');
    const look: { a: Fabric | null; b: Fabric | null; fitted: boolean[]; now: number } = { a: null, b: null, fitted: [false, false], now: -1 };
    const draw = (): void => {
      picture.innerHTML = thingSvg(thing, { ...look, sockets: plan.sockets });
    };
    draw();
    layer.style.opacity = '0';
    let at: View = { ...FIT };
    const view = async (v: View, duration = 520, tilt = 0): Promise<void> => {
      const from = place(at);
      at = v;
      await animate(layer, [{ transform: from }, { transform: `${place(v)}${tilt ? ` rotate(${tilt}deg)` : ''}` }], { duration }, scope);
    };
    layer.style.transform = place(at);

    /* The plank, in up to three pieces until it is sawn. */
    const plank = box(root, { ...PLANK_AT, w: PLANK.w, h: PLANK.h });
    const sawn = plan.steps.includes('saw');
    const cut = (end: 0 | 1): { x: number; slant: number } | null => {
      const c = sawn ? plan.cuts.find((q) => q.end === end) : undefined;
      return c ? { x: cutX(end), slant: c.slant } : null;
    };
    const bit = (markup: string): HTMLElement => box(plank, { x: 0, y: 0, w: PLANK.w, h: PLANK.h }, 'bench-box', markup);
    bit(plankSvg(cut(0), cut(1)));
    const offcuts = plan.cuts.map((c) => (sawn ? bit(c.end === 0 ? plankSvg(null, cut(0)) : plankSvg(cut(1), null)) : null));

    // The waiting player hands over what is needed, or blows the dust away with sparkles.
    let gift: string | null = null;
    const help: HelpFn = (h) => {
      if (!gift) {
        audio.sfx('sparkle', { gain: 0.7 });
        ctx.sparkles(h.to, 6);
        return;
      }
      audio.sfx('pop');
      void h.send(gift, { size: 40 }).then(() => ctx.sparkles(h.to, 3));
    };
    ctx.onHelp(help);

    /** The plank goes up to its place and the rest of the thing joins it. */
    let assembled = false;
    const assemble = async (): Promise<void> => {
      if (assembled) return;
      assembled = true;
      audio.sfx('fit');
      void animate(shelf, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 }, scope);
      void animate(plank, [{ transform: 'translateY(0) scale(1)', opacity: 1 }, { transform: `translateY(${U(-52)}) scale(${motion.reduced ? 1 : 0.66})`, opacity: 0 }], { duration: 480 }, scope).then(() => plank.remove());
      await animate(layer, [{ opacity: 0 }, { opacity: 0, offset: 0.3 }, { opacity: 1 }], { duration: 640 }, scope);
    };

    const makeNails = (parent: HTMLElement, done: boolean): Handy[] =>
      plan.nails.map((p) => {
        // 80 leaves a finger's gap wherever they stand.
        const size = 80;
        return makeNail(ctx, parent, { x: WORK.x + p.x, y: WORK.y + p.y - size * 0.28, size, taps: 3, metal: 'gold', done });
      });
    const makeScrews = (parent: HTMLElement, done: boolean): Handy[] =>
      g.screws.map((s) => makeFastener(ctx, parent, { x: WORK.x + s.x, y: WORK.y + s.y - 84 * 0.16, size: 84, kind: g.screwKind, turns: plan.screwTurns, noHole: g.screwKind === 'bolt', done }));
    const makePlates = (): HTMLElement[] => {
      const [p, q] = g.screws;
      if (g.plate === 'none') return [];
      return g.plate === 'hinge'
        ? [box(layer, { x: WORK.x + (p.x + q.x) / 2 - 80, y: WORK.y + p.y - 16, w: 160, h: 34 }, 'bench-box', hingeSvg())]
        : g.screws.map((s) => box(layer, { x: WORK.x + s.x - 22, y: WORK.y + s.y - 21, w: 44, h: 44 }, 'bench-box', plateSvg()));
    };

    const run: Record<BenchStep, () => Promise<unknown>> = {
      async saw() {
        const saws = plan.cuts.map((c) => {
          const x = PLANK_AT.x + cutX(c.end);
          const lineBox = box(root, { x: x - 30, y: PLANK_AT.y, w: 60, h: PLANK.h }, 'bench-box', cutLineSvg(c.slant));
          return { lineBox, saw: makeSaw(ctx, x, c.slant, plan.strokes) };
        });
        await workAll(ctx, saws.map((s) => s.saw), {
          onDone(item) {
            const i = saws.findIndex((s) => s.saw === item);
            scope.after(380, () => {
              audio.sfx('crate');
              const dir = plan.cuts[i].end === 0 ? -1 : 1;
              const off = offcuts[i];
              void animate(saws[i].lineBox, [{ opacity: 1 }, { opacity: 0 }], { duration: 240 }, scope);
              void animate(item.el, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, scope);
              if (off) void animate(off, [{ transform: 'translate(0, 0)', opacity: 1 }, { transform: `translate(${U(dir * 26)}, ${U(8)})`, opacity: 1, offset: 0.5 }, { transform: `translate(${U(dir * 40)}, ${U(16)})`, opacity: 0 }], { duration: 560 }, scope);
            }, 'anim');
          },
        });
        for (const s of saws) {
          s.saw.el.remove();
          s.lineBox.remove();
        }
      },

      async sand() {
        const x0 = cut(0) ? PLANK.off + 8 : 6;
        const x1 = cut(1) ? PLANK.w - PLANK.off - 8 : PLANK.w - 6;
        const w = x1 - x0;
        const n = plan.rough;
        const rub = makeRub(ctx, root, {
          rect: { x: PLANK_AT.x + x0, y: PLANK_AT.y - 4, w, h: PLANK.h + 4 },
          spots: Array.from({ length: n }, (_, i) => ({ x: (w * (i + 0.5)) / n, y: 42 + (i % 2 ? 5 : -3), r: 27 })),
        });
        await workAll(ctx, [rub]);
        rub.el.remove();
      },

      async fit() {
        await assemble();
        const tray: Array<BenchPiece | null> = [...plan.tray];
        const spots = row(PLAY, tray.length, TILE, 18, PLAY.y + PLAY.h - TILE);
        for (let i = 0; i < plan.sockets.length; i += 1) {
          const need = plan.sockets[i];
          look.now = i;
          draw();
          const tiles = tray.flatMap((p, k) => {
            if (!p) return [];
            const b = choice(root, spots[k], fits(p, need.piece), 'rh-tile bench-tile');
            b.dataset.piece = pieceKey(p);
            const size = pieceBox(p);
            const art = el('div', { class: 'bench-piece' });
            const [w, h] = [size.w * FIT.k, size.h * FIT.k];
            art.style.cssText = `left:${U((TILE - w) / 2)};top:${U((TILE - h) / 2)};width:${U(w)};height:${U(h)}`;
            art.innerHTML = pieceSvg(p, thing);
            b.append(art);
            return [{ el: b, correct: fits(p, need.piece), art, k }];
          });
          ctx.focus({ x: FIT.x + FIT.k * need.x, y: FIT.y + FIT.k * need.y });
          await chooseOne(ctx, tiles);
          const right = tiles.find((t) => t.correct) ?? tiles[0];
          const from = ctx.centreOf(right.art);
          right.el.classList.remove('rh-glow', 'is-hint', 'is-right');
          right.el.style.zIndex = '4';
          right.el.style.background = 'none';
          right.el.style.boxShadow = 'none';
          const to = { x: FIT.x + FIT.k * need.x, y: FIT.y + FIT.k * need.y };
          await hopBy(right.art, to.x - from.x, to.y - from.y, 1, scope, 560);
          audio.sfx('fit');
          progressed(ctx);
          tray[right.k] = null;
          look.fitted[i] = true;
          look.now = -1;
          draw();
          ctx.sparkles(to, 4);
          for (const t of tiles) {
            if (t === right || i < plan.sockets.length - 1) t.el.remove();
            else void animate(t.el, [{ opacity: t.el.classList.contains('is-wrong') ? 0.36 : 1 }, { opacity: 0 }], { duration: 300 }, scope).then(() => t.el.remove());
          }
          await scope.wait(260);
        }
      },

      async hammer() {
        await view(WORK);
        gift = nailPicture();
        const nails = makeNails(root, false);
        await workAll(ctx, nails, { onDone: (item, k) => ctx.count(k, item.el) });
        for (const n of nails) layer.append(n.el);
        gift = null;
      },

      async screw() {
        await view(WORK);
        gift = g.screwKind === 'bolt' ? TOOL_PICTURES.bolt() : TOOL_PICTURES.screw();
        if (g.plate !== 'none') {
          const plates = makePlates();
          audio.sfx('fit');
          await Promise.all(plates.map((e) => animate(e, [{ opacity: 0, transform: `translateY(${U(motion.reduced ? 0 : -14)})` }, { opacity: 1, transform: 'translateY(0)' }], { duration: 360 }, scope)));
        }
        const items = makeScrews(root, false);
        await workAll(ctx, items);
        for (const s of items) layer.append(s.el);
        gift = null;
      },

      async paint() {
        const y = Math.max(114, 196 - PAINT_K * g.split);
        const x = flip ? 694 - 242 - PAINT_K * THING.w : 242;
        void animate(plansCard, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 }, scope);
        await view({ x, y, k: PAINT_K });
        const line = y + PAINT_K * g.split;
        const spots: Rect[] = [{ x: 140, y: 240, w: 84, h: 84 }, { x: 140, y: 134, w: 84, h: 84 }, { x: 24, y: 134, w: 84, h: 84 }];
        const swatches = plan.paints.map((f, i) => ({ el: makeSwatch(root, m(spots[i]), swatchSvg(f)), value: f }));
        const region = (key: 'a' | 'b', r: Rect) => ({
          el: makeRegion(root, m(r)),
          paint(f: Fabric) {
            look[key] = f;
            draw();
          },
        });
        const making = openMaking(ctx, { ready: () => painter.full(), next: () => painter.next() });
        const painter = paintRegions(ctx, making.scope, making.touch, {
          swatches,
          regions: [region('a', { x: 242, y: line - 9 - 80, w: 245, h: 80 }), region('b', { x: 242, y: line + 9, w: 190, h: 82 })],
        });
        await making.finished;
        for (const e of root.querySelectorAll('.act-swatch, .act-region')) e.remove();
        look.a ??= plan.paints[0];
        look.b ??= look.a;
        draw();
        // Kept at once: it stands on the shelf from now on.
        ctx.keep({ home: [saved()] });
      },

      async try() {
        const h = tryOut();
        ctx.focus(h.at?.() ?? h.el);
        await workAll(ctx, [h], { idleMs: 5000 });
        await h.settled();
        await scope.wait(300);
      },
    };

    const saved = (): HomePiece => ({
      id: `bench.${thing}`,
      style: thing,
      by: 'p2',
      fabric: look.a ?? plan.paints[0],
      trim: { kind: 'none', color: (look.b ?? look.a ?? plan.paints[0]).color },
    });

    /* ---------- What each thing is for ---------- */

    function tryOut(): ReturnType<typeof makeTry> {
      const behind = box(back, { x: 0, y: 0, w: 694, h: 390 });
      const front = box(root, { x: 0, y: 0, w: 694, h: 390 });
      behind.style.opacity = '0';
      front.style.opacity = '0';
      for (const e of [behind, front]) void animate(e, [{ opacity: 0 }, { opacity: 1 }], { duration: 520 }, scope);
      void animate(bench, [{ opacity: 1 }, { opacity: 0 }], { duration: 420 }, scope);

      /** A figure that stands on (x, y) and hops from place to place. */
      const figure = (parent: HTMLElement, markup: string, w: number, h: number, footY: number, p: Point) => {
        const node = sprite(markup, w, h, 0.5, footY);
        let now = p;
        const t = (q: Point, r = 0): string => `translate(${U(q.x)}, ${U(q.y)}) rotate(${r}deg)`;
        let turn = 0;
        node.style.transform = t(p);
        parent.append(node);
        return {
          node,
          async go(to: Point, duration = 620, lift = 0, r = 0): Promise<void> {
            const from = now;
            const was = turn;
            now = to;
            turn = r;
            const mid = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - (motion.reduced ? 0 : lift) };
            await animate(node, [{ transform: t(from, was) }, ...(lift ? [{ transform: t(mid, r), offset: 0.5 }] : []), { transform: t(to, r) }], { duration, easing: EASE }, scope);
          },
        };
      };
      const K = (v: View, p: Point): Point => ({ x: v.x + v.k * p.x, y: v.y + v.k * p.y });
      const friend = friendSvg(plan.friend);
      const toot = (): void => audio.sfx('chime2');

      switch (thing) {
        case 'boat': {
          const v: View = { x: 150, y: 192, k: 0.62 };
          box(behind, { x: 132, y: 262, w: 430, h: 110 }, '', pondSvg(false));
          box(front, { x: 142, y: 292, w: 410, h: 68 }, '', pondSvg(true));
          void view(v, 700);
          const crew = figure(inside, friend, 84, 112, 0.95, { x: 170, y: 250 });
          crew.node.style.opacity = '0';
          const sail = async (x: number): Promise<void> => {
            audio.sfx('splash', { gain: 0.6 });
            const y = v.y;
            await view({ ...v, x: at.x + (x - at.x) / 2, y: y - 5 }, 620, motion.reduced ? 0 : -2);
            await view({ ...v, x, y }, 620);
          };
          return makeTry(ctx, { x: 300, y: 250 }, [
            async () => {
              audio.sfx('pop');
              crew.node.style.opacity = '1';
              await crew.go({ x: 40, y: 138 }, 700, 10);
              await scope.wait(200);
            },
            () => sail(242),
            () => sail(330),
          ]);
        }
        case 'racer':
        case 'wagon': {
          const v: View = { x: 150, y: 188, k: 0.66 };
          box(behind, { x: 132, y: 306, w: 430, h: 60 }, '', roadSvg());
          void view(v, 700);
          const rider = figure(inside, friend, 96, 128, 0.95, { x: 170, y: 190 });
          rider.node.style.opacity = '0';
          const roll = async (x: number): Promise<void> => {
            audio.sfx('go');
            layer.classList.add('is-rolling');
            await view({ ...v, x }, 1000);
            layer.classList.remove('is-rolling');
          };
          return makeTry(ctx, { x: 270, y: 270 }, [
            async () => {
              audio.sfx('pop');
              rider.node.style.opacity = '1';
              await rider.go(thing === 'racer' ? { x: 132, y: 112 } : { x: 170, y: 62 }, 600, 20);
            },
            () => roll(290),
            () => roll(200),
          ]);
        }
        case 'birdhouse': {
          const v: View = { x: 224, y: 122, k: 0.72 };
          box(behind, { x: 132, y: 310, w: 430, h: 70 }, '', lawnSvg());
          box(behind, { x: 332, y: 262, w: 30, h: 92 }, '', poleSvg());
          void view(v, 700);
          const holes = plan.sockets.map((s) => K(v, { x: s.x, y: s.y + (s.piece.kind === 'shape' && s.piece.shape === 'triangle' ? 5 : 0) }));
          const bird = figure(front, birdSvg(true), 58, 50, 0.92, { x: 540, y: 158 });
          const peek = async (i: 0 | 1): Promise<void> => {
            const p = holes[i];
            const hole = plan.sockets[i].piece;
            const size = hole.kind === 'shape' && (hole.shape === 'triangle' || hole.shape === 'rectangle') ? 20 : 27;
            const face = sprite(birdFaceSvg(), size, size, 0.5, 0.5);
            face.style.transform = `translate(${U(p.x)}, ${U(p.y + 1)})`;
            front.append(face);
            await animate(face, [{ opacity: 0, transform: `translate(${U(p.x)}, ${U(p.y + 7)})` }, { opacity: 1, transform: `translate(${U(p.x)}, ${U(p.y + 1)})` }], { duration: 420 }, scope);
          };
          const sing = (p: Point, i: number): void => {
            audio.sfx('step', { step: 5 + i });
            const n = sprite(noteSvg(), 22, 25, 0.5, 0.5);
            front.append(n);
            const t = (d: number): string => `translate(${U(p.x + (i ? 22 : -22))}, ${U(p.y - 26 - d)})`;
            void animate(n, [{ opacity: 0, transform: t(0) }, { opacity: 1, transform: t(12), offset: 0.3 }, { opacity: 0, transform: t(40) }], { duration: 1200 }, scope).then(() => n.remove());
          };
          return makeTry(ctx, { x: 347, y: 230 }, [
            async () => {
              audio.sfx('step', { step: 5 });
              await bird.go(K(v, { x: 250, y: 58 }), 900, 26);
              bird.node.innerHTML = birdSvg(false);
            },
            async () => {
              bird.node.innerHTML = birdSvg(true);
              await bird.go({ x: holes[1].x + 6, y: holes[1].y + 16 }, 620, 8);
              audio.sfx('pop');
              void animate(bird.node.firstElementChild ?? bird.node, [{ opacity: 1 }, { opacity: 0 }], { duration: 260 }, scope);
              await peek(1);
            },
            async () => {
              // Somebody else has moved in already: both of them sing.
              await peek(0);
              sing(holes[1], 0);
              await scope.wait(360);
              sing(holes[0], 1);
              await scope.wait(800);
            },
          ]);
        }
        case 'castle': {
          const v: View = { x: 212, y: 128, k: 0.8 };
          box(behind, { x: 132, y: 292, w: 430, h: 70 }, '', lawnSvg());
          void view(v, 700);
          // They look out from behind the wall, then walk round to the gate and wave.
          const lookout = (markup: string, x: number): { up(): Promise<unknown> } => {
            const node = box(root, { x: v.x + v.k * x - 22, y: v.y + v.k * 38, w: 44, h: 40 }, 'bench-lookout', markup);
            node.style.opacity = '0';
            return { up: () => animate(node, [{ opacity: 0, transform: `translateY(${U(motion.reduced ? 0 : 16)})` }, { opacity: 1, transform: 'translateY(0)' }], { duration: 520 }, scope) };
          };
          const one = lookout(friend, 140);
          const two = lookout(friendSvg(BENCH_FRIENDS.filter((f) => f !== plan.friend)[0]), 204);
          const kid = figure(front, friendSvg(BENCH_FRIENDS.filter((f) => f !== plan.friend)[1]), 62, 83, 0.95, { x: 164, y: 356 });
          return makeTry(ctx, { x: 347, y: 250 }, [
            async () => {
              audio.sfx('step', { step: 2 });
              await one.up();
            },
            async () => {
              audio.sfx('step', { step: 4 });
              await two.up();
            },
            async () => {
              await kid.go({ x: v.x + v.k * 170, y: v.y + v.k * 214 + 12 }, 1000, 16);
              toot();
              ctx.sparkles({ x: v.x + v.k * 170, y: v.y + 20 }, 8);
              await scope.wait(400);
            },
          ]);
        }
        case 'stool': {
          const v: View = { x: 220, y: 182, k: 0.78 };
          box(behind, { x: 132, y: 310, w: 430, h: 70 }, '', lawnSvg());
          void view(v, 700);
          const top = K(v, { x: 264, y: STOOL.high });
          const balloon = figure(front, balloonSvg(), 44, 96, 1, { x: top.x + 46, y: 214 });
          const kid = figure(front, friend, 62, 83, 0.95, { x: 182, y: 352 });
          return makeTry(ctx, { x: 300, y: 270 }, [
            async () => {
              audio.sfx('step', { step: 1 });
              await kid.go(K(v, { x: 88, y: STOOL.low + 4 }), 620, 30);
            },
            async () => {
              audio.sfx('step', { step: 3 });
              await kid.go({ x: top.x, y: top.y + 3 }, 620, 30);
            },
            async () => {
              audio.sfx('step', { step: 5 });
              await balloon.go({ x: top.x + 24, y: top.y - 22 }, 460);
              await Promise.all([kid.go({ x: top.x, y: top.y + 3 }, 620, 14), balloon.go({ x: top.x + 24, y: top.y - 22 }, 620, 14)]);
              ctx.sparkles({ x: top.x, y: top.y - 60 }, 6);
            },
          ]);
        }
        case 'sign': {
          const v: View = { x: 224, y: 122, k: 0.72 };
          box(behind, { x: 132, y: 256, w: 430, h: 70 }, '', lawnSvg());
          box(behind, { x: 132, y: 306, w: 430, h: 60 }, '', roadSvg());
          void view(v, 700);
          // The player's own truck tries the ramp, so it is not in the corner as well.
          void stepAside(ctx);
          const truck = figure(front, characterSvg('p2', { decor: ctx.req.decor }), 92, 77, 0.92, { x: 180, y: 346 });
          const pal = figure(front, characterSvg('p1', { decor: ctx.req.decor }), 88, 73, 0.92, { x: 176, y: 342 });
          pal.node.style.opacity = '0';
          const drive = async (x: number): Promise<void> => {
            truck.node.classList.add('is-rolling');
            await truck.go({ x, y: 346 }, 900);
            truck.node.classList.remove('is-rolling');
          };
          return makeTry(ctx, { x: 300, y: 290 }, [
            async () => {
              audio.sfx('go');
              await drive(330);
            },
            async () => {
              toot();
              truck.node.classList.add('is-lit');
              pal.node.style.opacity = '1';
              await pal.go({ x: 214, y: 342 }, 620, 14);
              truck.node.classList.remove('is-lit');
            },
            async () => {
              // Which way? The way it points: home.
              audio.sfx('go');
              await Promise.all([drive(504), pal.go({ x: 398, y: 342 }, 900, 10)]);
              toot();
            },
          ]);
        }
        default: {
          const v: View = { x: 206, y: 160, k: 0.88 };
          box(behind, { x: 132, y: 310, w: 430, h: 70 }, '', lawnSvg());
          void view(v, 700);
          const foot = K(v, { x: RAMP.x0 + 20, y: RAMP.y0 - 10 });
          const high = K(v, { x: RAMP.x1, y: RAMP.y1 - 1 });
          const truck = figure(front, characterSvg('p2', { decor: ctx.req.decor }), 88, 73, 0.92, { x: 182, y: 352 });
          const drive = async (p: Point, r: number, duration = 700): Promise<void> => {
            truck.node.classList.add('is-rolling');
            await truck.go(p, duration, 0, r);
            truck.node.classList.remove('is-rolling');
          };
          return makeTry(ctx, { x: 300, y: 270 }, [
            async () => {
              audio.sfx('go');
              await drive({ x: foot.x + 36, y: foot.y - 14 }, rampAngle);
            },
            async () => {
              audio.sfx('go');
              await drive({ x: high.x - 14, y: high.y + 12 }, rampAngle);
              await drive({ x: high.x + 86, y: high.y + 1 }, 0, 620);
            },
            async () => {
              toot();
              truck.node.classList.add('is-lit');
              await truck.go({ x: high.x + 86, y: high.y + 1 }, 520, 10);
              ctx.sparkles({ x: high.x + 86, y: high.y - 46 }, 6);
              await scope.wait(400);
            },
          ]);
        }
      }
    }

    const icons: Record<BenchStep, string> = {
      saw: sawIcon(),
      sand: TOOL_PICTURES.sander(),
      fit: pieceSvg(plan.sockets[0].piece, thing),
      hammer: TOOL_PICTURES.hammer(),
      screw: g.screwKind === 'bolt' ? TOOL_PICTURES.spanner() : TOOL_PICTURES.driver(),
      paint: swatchSvg(plan.paints[1]),
      try: thingSvg(thing, { sockets: plan.sockets }),
    };
    const captions: Record<BenchStep, string> = {
      saw: 'workbench_saw', sand: 'rub_smooth', fit: 'act_fix_truck', hammer: 'hammer_in', screw: g.screwKind === 'bolt' ? 'tighten_bolts' : 'screw_in', paint: 'your_way', try: 'workbench_try',
    };
    await project(ctx, plan.steps.map((id): Step => ({ id, caption: captions[id], icon: icons[id], run: run[id] })), {
      draft: {
        save: () => ({ a: look.a, b: look.b }),
        load(data, count) {
          const done = plan.steps.slice(0, count);
          if (done.includes('paint')) {
            const d = (data ?? {}) as { a?: unknown; b?: unknown };
            [look.a, look.b] = [safeFabric(d.a), safeFabric(d.b)];
            if (!look.a || !look.b) return false;
            plansCard.style.opacity = '0';
          }
          if (done.includes('saw')) for (const o of offcuts) o?.remove();
          if (!done.includes('fit')) return true;
          assembled = true;
          shelf.style.opacity = '0';
          plank.remove();
          look.fitted = [true, true];
          layer.style.opacity = '1';
          at = done.includes('paint') ? { x: flip ? 694 - 242 - PAINT_K * THING.w : 242, y: Math.max(114, 196 - PAINT_K * g.split), k: PAINT_K } : { ...WORK };
          layer.style.transform = place(at);
          if (done.includes('hammer')) makeNails(layer, true);
          if (done.includes('screw')) {
            makePlates();
            makeScrews(layer, true);
          }
          draw();
          return true;
        },
      },
    });

    return { creations: { home: [saved()] } };
  },
};

const nailPicture = (): string =>
  `<svg viewBox="0 0 40 40" aria-hidden="true"><g transform="rotate(35 20 20)"><path d="M17.6 8H22.4V32L20 37L17.6 32Z" fill="${DYE.gold}"/><rect x="11" y="4" width="18" height="6" rx="3" fill="#dd9a2c"/></g></svg>`;

/** A balloon on a string (viewBox 0 0 44 96): something worth climbing for. */
const balloonSvg = (): string =>
  `<svg viewBox="0 0 44 96" aria-hidden="true"><path d="M22 52Q14 70 22 96" fill="none" stroke="#a9a8c6" stroke-width="2.4" stroke-linecap="round"/><path d="M22 2C34 2 42 11 42 24S32 50 22 50S2 37 2 24S10 2 22 2Z" fill="${DYE.red}"/><path d="M17 50H27L22 45Z" fill="#dc686b"/><ellipse cx="14" cy="17" rx="5" ry="7.5" fill="#ffffff" opacity="0.5"/></svg>`;

export default def;

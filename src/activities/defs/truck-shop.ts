/**
 * The truck workshop (player two track, delight). The player's own truck is up
 * on the ramp: choose a part and see it on the truck at once, fasten it with
 * the right tool, twice over; paint the truck; then beep the horn, try the
 * lights and the wheels, and drive off. Once the shop has grown there is a road
 * to choose for the test drive. Everything stays on the truck, on
 * every screen and every trip.
 */
import '../bench.css';
import { audio } from '../../audio';
import { DYE, dyeDeep, swatchSvg, truckPartSvg } from '../../art';
import { circle, ellipse, path, rect, soft, stroke, svg } from '../../art/toy';
import { animate, EASE, motion } from '../../core/anim';
import { emptyTruck, fabric, piece, safeTruck } from '../../core/creations';
import { el, sprite, U } from '../../core/dom';
import { onTap } from '../../core/input';
import { ms } from '../../core/time';
import { COLOURS, PATTERNS_SHELF } from '../../core/supplies';
import type { Fabric, Piece, TruckBuild } from '../../core/types';
import { rides, sideOf, state } from '../../state';
import { characterSvg } from '../../ui/character';
import { press } from '../../ui/fx';
import type { Rect } from '../../world/layout';
import { makeFastener, makeNail, makeRegion, makeRub, makeSwatch, paintRegions, tapButton, workAll } from '../hands';
import { TOOL_PICTURES } from '../hands-art';
import { box, progressed, stepAside, type ActivityDef, type Point } from '../kit';
import { openMaking, project, type Step } from '../project';
import { bodyColour, FIXING, HIGH_SLOTS, keepStripeVisible, LOW_SLOTS, offerPaints, offerParts, planShop, ROAD_RIDE, ROAD_SHELF, truckCloth, type HighSlot, type LowSlot, type TestRoad } from '../truck-shop-plan';

/* ---------- Layout (design units, the owner on the right) ---------- */

/** The truck is drawn large and shrunk, so a close-up stays crisp. One truck unit is k x this. */
const BASE = 3.4;
interface View {
  x: number;
  y: number;
  k: number;
}
const SHOW: View = { x: 236, y: 152, k: 1.76 };
/** Three tiles or paints: two beside the truck, one above the helper. The done button takes the owner's corner. */
const SPOTS: Rect[] = [{ x: 140, y: 240, w: 84, h: 84 }, { x: 140, y: 134, w: 84, h: 84 }, { x: 24, y: 134, w: 84, h: 84 }];
/** The middle of each part on the truck's 120 x 100 box, where its fixing goes, and how close the view comes. */
const CLOSE: Record<LowSlot | HighSlot, { at: Point[]; k: number; to: Point; framed?: true; plate?: true }> = {
  wheels: { at: [{ x: 30, y: 78 }, { x: 90, y: 78 }], k: 2.2, to: { x: 347, y: 290 } },
  stripe: { at: [{ x: 50, y: 57 }], k: 2.9, to: { x: 330, y: 246 } },
  bumper: { at: [{ x: 111, y: 74 }], k: 4.4, to: { x: 392, y: 268 }, framed: true },
  // On the roof: one fixing on either side of the part, so the part itself stays in sight.
  horn: { at: [{ x: 79, y: 25 }, { x: 113, y: 25 }], k: 4.6, to: { x: 347, y: 292 }, framed: true, plate: true },
  light: { at: [{ x: 59.4, y: 25 }, { x: 93.4, y: 25 }], k: 4.6, to: { x: 347, y: 292 }, framed: true, plate: true },
  flag: { at: [{ x: 49.5, y: 25 }, { x: 79.5, y: 25 }], k: 4.6, to: { x: 347, y: 292 }, framed: true, plate: true },
};
/** The window a close-up is seen through, clear of both corners. */
const FRAME: Rect = { x: 148, y: 120, w: 398, h: 244 };

/* ---------- The workshop, drawn ---------- */

/** An open garage with a tool wall. */
const garageSvg = (): string => {
  let holes = '';
  for (let y = 0; y < 3; y += 1) for (let x = 0; x < 13; x += 1) holes += circle(46 + x * 26, 40 + y * 26, 2.2, '#c3d5e8');
  return svg(
    '0 0 404 230',
    rect(4, 6, 396, 224, 26, '#9db4cf') + rect(4, 0, 396, 224, 26, '#c3d5e8') + rect(18, 14, 368, 216, 18, '#e4eef7') + holes +
      rect(18, 188, 368, 42, 0, '#d5dfec') +
      // tools on their hooks, pale so they stay in the background
      `<g opacity="0.55">${stroke('M52 36V70', '#8fa6c4', 7)}${circle(52, 34, 9, '#8fa6c4')}${rect(340, 34, 9, 40, 4, '#ffb070')}${rect(328, 26, 33, 14, 6, '#8fa6c4')}</g>`,
  );
};
/** The plate a part on the roof stands on. */
const footSvg = (w: number): string => svg(`0 0 ${w} 26`, rect(1, 6, w - 2, 20, 9, dyeDeep('silver')) + rect(1, 0, w - 2, 21, 9, DYE.silver) + rect(12, 3.6, w - 24, 4, 2, '#ffffff', { opacity: 0.6 }));
const liftSvg = (): string => svg('0 0 250 40', rect(94, 14, 62, 24, 6, '#8fa6c4') + rect(4, 6, 242, 16, 8, '#eda92f') + rect(4, 2, 242, 15, 7.5, '#ffd65e') + [30, 80, 130, 180].map((x) => path(`M${x} 2H${x + 18}L${x + 8} 17H${x - 10}Z`, '#fff1c9')).join(''));
const roadSvg = (): string => svg('0 0 430 60', rect(0, 8, 430, 48, 22, '#9990c8') + rect(0, 3, 430, 48, 22, '#cdc7ee') + [44, 130, 216, 302].map((x) => rect(x, 26, 48, 6, 3, '#ffffff', { opacity: 0.75 })).join(''));
/** What lies on the test road, viewBox 0 0 170 60, the road's surface at y = 46. */
const obstacleSvg = (r: TestRoad): string => {
  const bump = (x: number): string => `<g transform="translate(${x} 30)">${path('M2 18Q8 3 35 3T68 18Z', '#f0995a') + path('M2 15Q8 0 35 0T68 15Z', '#ffb070') + rect(24, 3, 8, 12, 3, '#fff7e8') + rect(42, 4, 8, 11, 3, '#fff7e8')}</g>`;
  const what = {
    bump: () => bump(50),
    bumps: () => bump(8) + bump(92),
    puddle: () => ellipse(85, 48, 62, 9, '#8cc7e2') + ellipse(85, 46.4, 58, 7.4, '#bfe4f3') + ellipse(66, 44.6, 16, 2.4, '#ffffff', { opacity: 0.8 }) + ellipse(112, 48.6, 10, 1.8, '#ffffff', { opacity: 0.7 }),
    bridge: () => path('M4 50Q85 6 166 50V58H4Z', '#c99368') + path('M4 47Q85 2 166 47L160 52Q85 14 10 52Z', '#f3c592') + ellipse(85, 58, 32, 15, '#a6d9ee') + [34, 60, 85, 110, 136].map((x, i) => rect(x - 2, [15, 7, 4, 7, 15][i], 4, 20, 2, '#e2b184')).join('') + stroke('M20 26Q85 -12 150 26', '#f3c592', 5),
    hill: () => path('M2 50Q40 48 56 28Q85 2 114 28Q130 48 168 50V56H2Z', '#8fcf9d') + path('M12 49Q44 46 60 27Q85 8 108 26Q92 20 78 30Q56 48 12 49Z', '#b9e4bf') + [[62, 38], [104, 40], [86, 26]].map(([x, y], i) => circle(x, y, 3.4, (['#ffffff', '#ffd65e', '#f9c0d6'] as const)[i])).join(''),
  } satisfies Record<TestRoad, () => string>;
  return svg('0 0 170 60', what[r]());
};
const noteSvg = (c: 'purple' | 'blue'): string => svg('0 0 30 34', ellipse(9, 27, 7, 5.4, DYE[c], { transform: 'rotate(-16 9 27)' }) + stroke('M15 26V6Q24 7 25 15', DYE[c], 3.6));
const nailSvg = (): string => svg('0 0 40 40', `<g transform="rotate(35 20 20)">${path('M17.6 8H22.4V32L20 37L17.6 32Z', DYE.gold)}${rect(11, 4, 18, 6, 3, dyeDeep('gold'))}</g>`);
const lampSvg = (): string => svg('0 0 60 60', soft('M24 14L52 8V52L24 46Z', '#fff3c4', 6) + rect(6, 16, 24, 28, 9, dyeDeep('gold')) + rect(6, 13, 24, 28, 9, DYE.gold) + rect(11, 17, 7, 14, 3.5, '#ffffff', { opacity: 0.6 }));

/** A road on its tile. */
const roadTile = (r: TestRoad): string => svg('0 0 60 60', rect(0, 0, 60, 60, 12, '#dff1fb') + rect(0, 38, 60, 22, 0, '#cdc7ee') + rect(4, 50, 14, 3, 1.5, '#ffffff') + rect(24, 50, 14, 3, 1.5, '#ffffff') + rect(44, 50, 14, 3, 1.5, '#ffffff') + obstacleSvg(r).replace('<svg', '<svg x="2" y="19" width="56" height="24"'));
/** A part on its tile. A stripe is shown on a bit of the truck's side, close enough to see its pattern. */
const tileArt = (slot: LowSlot | HighSlot, p: Piece, body: string): string => {
  const art = truckPartSvg(slot, p);
  if (slot === 'stripe') return svg('0 0 60 60', rect(0, 4, 60, 56, 12, dyeDeep('silver')) + rect(0, 0, 60, 56, 12, body) + art.replace('<svg', '<svg x="2" y="8" width="56" height="42" style="overflow:hidden"').replace('0 0 60 24', '12 0 36 24'));
  return slot === 'flag' ? art.replace('<svg', '<svg style="overflow:hidden"') : art;
};

/* ---------- The activity ---------- */

const def: ActivityDef = {
  id: 'truck-shop',
  track: 'p2',
  kind: 'delight',
  favourite: true,

  async run(ctx) {
    const { root, scope, rng } = ctx;
    const kind = rides().p2;
    const plan = planShop(ctx.level, ctx.draw(LOW_SLOTS), ctx.draw(HIGH_SLOTS));
    const cloth = truckCloth(ctx.supplies(COLOURS), ctx.supplies(PATTERNS_SHELF));
    let road: TestRoad = ctx.draw(ctx.supplies(ROAD_SHELF));
    let build: TruckBuild = { ...emptyTruck(), ...state.progress.creations.truck };
    const flip = ctx.actor !== null && sideOf(ctx.actor) === 'left';
    const m = (r: Rect): Rect => (flip ? { ...r, x: 694 - r.x - r.w } : r);
    const show: View = flip ? { ...SHOW, x: 694 - SHOW.x - SHOW.k * 120 } : SHOW;

    const garage = box(root, { x: 145, y: 116, w: 404, h: 230 }, '', garageSvg());
    const truck = el('div', { class: 'shop-truck' });
    truck.style.width = U(120 * BASE);
    truck.style.height = U(100 * BASE);
    const lift = box(root, { x: show.x - 20, y: show.y + show.k * 92 - 2, w: 120 * show.k + 40, h: 40 }, '', liftSvg());
    root.append(truck);
    const draw = (b: TruckBuild = build): void => {
      truck.innerHTML = characterSvg('p2', { build: b, decor: ctx.req.decor });
    };
    draw();
    const place = (v: View): string => `translate(${U(v.x)}, ${U(v.y)}) scale(${(v.k / BASE).toFixed(4)})`;
    let at = show;
    truck.style.transform = place(at);
    const view = async (v: View, duration = 520): Promise<void> => {
      const from = place(at);
      at = v;
      await animate(truck, [{ transform: from }, { transform: place(v) }], { duration }, scope);
    };
    /* The close-up window: the truck moves into it and back out, always in the field's own units. */
    const frame = el('div', { class: 'act-box shop-frame' });
    frame.style.cssText = `left:${U(FRAME.x)};top:${U(FRAME.y)};width:${U(FRAME.w)};height:${U(FRAME.h)};opacity:0`;
    const pane = el('div', { class: 'shop-pane' });
    const inner = el('div', { class: 'act-box' });
    inner.style.cssText = `left:${U(-FRAME.x)};top:${U(-FRAME.y)};width:69.4rem;height:39rem`;
    pane.append(inner);
    frame.append(pane);
    truck.after(frame);
    const framed = async (on: boolean, v: View): Promise<void> => {
      if (!on) {
        await animate(frame, [{ opacity: 1 }, { opacity: 0 }], { duration: 260 }, scope);
        at = v;
        truck.style.transform = place(v);
        frame.before(truck);
        inner.replaceChildren();
        await animate(truck, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 }, scope);
        return;
      }
      await animate(truck, [{ opacity: 1 }, { opacity: 0 }], { duration: 260 }, scope);
      at = v;
      truck.style.transform = place(v);
      truck.style.opacity = '1';
      inner.prepend(truck);
      await animate(frame, [{ opacity: 0, transform: motion.reduced ? 'scale(1)' : 'scale(0.9)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 420 }, scope);
    };
    const on = (p: Point): Point => ({ x: at.x + at.k * p.x, y: at.y + at.k * p.y });

    // This truck is the player's own: the small one in the corner has rolled into the workshop.
    void stepAside(ctx);

    let gift: string | null = null;
    ctx.onHelp((h) => {
      if (!gift) {
        audio.sfx('sparkle', { gain: 0.7 });
        ctx.sparkles(h.to, 6);
        return;
      }
      audio.sfx('pop');
      void h.send(gift, { size: 40 }).then(() => ctx.sparkles(h.to, 3));
    });

    /** Three things to tap as often as one likes; the done button ends it. */
    const options = async <T>(items: ReadonlyArray<{ markup: string; value: T }>, onTapped: (value: T, i: number) => void, ring: boolean, needAll: boolean): Promise<void> => {
      const seen = new Set<number>();
      let lastAt = -Infinity;
      const tiles = items.map((item, i) => {
        const b = tapButton(root, m(SPOTS[i]), 'region', 'shop-tile', item.markup);
        b.dataset.filled = 'false';
        return b;
      });
      const use = (i: number): void => {
        const now = performance.now();
        if (now - lastAt < ms(160)) return;
        lastAt = now;
        seen.add(i);
        tiles[i].dataset.filled = 'true';
        if (ring) tiles.forEach((t, k) => (t.dataset.picked = k === i ? 'true' : 'false'));
        progressed(ctx);
        void press(tiles[i], scope);
        onTapped(items[i].value, i);
      };
      const next = (): { el: HTMLElement; run(): void } | null => {
        const i = tiles.findIndex((_, k) => !seen.has(k));
        return i < 0 || (!needAll && seen.size > 0) ? null : { el: tiles[i], run: () => use(i) };
      };
      const making = openMaking(ctx, { ready: needAll ? () => seen.size >= items.length : undefined, next, maxMs: 30000 });
      tiles.forEach((t, i) =>
        onTap(t, () => {
          use(i);
          making.touch();
        }, making.scope),
      );
      ctx.focus({ x: show.x + 60 * show.k, y: show.y + 50 * show.k });
      await making.finished;
      await Promise.all(tiles.map((t) => animate(t, [{ opacity: 1 }, { opacity: 0 }], { duration: 260 }, scope).then(() => t.remove())));
    };

    const choosePart = (slot: LowSlot | HighSlot): Step => {
      const parts = offerParts(slot, kind, build, rng, cloth);
      return {
        id: `pick-${slot}`,
        caption: 'truck_shop_pick',
        icon: truckPartSvg(slot, parts[0]),
        async run() {
          await view(show);
          void animate(lift, [{ opacity: Number(lift.style.opacity || 1) }, { opacity: 1 }], { duration: 300 }, scope);
          await options<Piece>(
            parts.map((p) => ({ markup: tileArt(slot, p, DYE[bodyColour(kind, build)]), value: p })),
            (p) => {
              // It is on the truck at once: try them all, change your mind.
              audio.sfx('fit');
              build = keepStripeVisible(kind, { ...build, [slot]: p });
              draw();
              const c = CLOSE[slot].at[0];
              ctx.sparkles(on(c), 4);
              if (!motion.reduced) void animate(truck, [{ transform: place(at) }, { transform: place({ ...at, y: at.y - 5 }), offset: 0.45 }, { transform: place(at) }], { duration: 360, easing: EASE }, scope);
            },
            true,
            false,
          );
          // Whatever happened, a part has been chosen by now.
          if (!parts.some((p) => build[slot]?.style === p.style)) {
            build = keepStripeVisible(kind, { ...build, [slot]: parts[0] });
            draw();
          }
        },
      };
    };

    const fasten = (slot: LowSlot | HighSlot): Step => {
      const fixing = FIXING[slot];
      const close = CLOSE[slot];
      return {
        id: `fix-${slot}`,
        caption: { bolt: 'tighten_bolts', screw: 'screw_in', nail: 'hammer_in', rub: 'rub_smooth' }[fixing],
        icon: { bolt: TOOL_PICTURES.spanner, screw: TOOL_PICTURES.driver, nail: TOOL_PICTURES.hammer, rub: TOOL_PICTURES.cloth }[fixing](),
        async run() {
          const mid = { x: close.at.reduce((a, p) => a + p.x, 0) / close.at.length, y: close.at.reduce((a, p) => a + p.y, 0) / close.at.length };
          void animate(lift, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, scope);
          const near: View = { x: close.to.x - close.k * mid.x, y: close.to.y - close.k * mid.y, k: close.k };
          if (close.framed) await framed(true, near);
          else await view(near);
          const spots = close.at.map(on);
          if (close.plate) {
            const w = spots[1].x - spots[0].x + 62;
            const foot = box(inner, { x: spots[0].x - 31, y: spots[0].y - 9, w, h: 26 }, '', footSvg(w));
            audio.sfx('fit');
            await animate(foot, [{ opacity: 0, transform: `translateY(${U(motion.reduced ? 0 : -12)})` }, { opacity: 1, transform: 'translateY(0)' }], { duration: 320 }, scope);
          }
          // Two fixings take half the turns each.
          const turns = close.plate ? Math.ceil(plan.turns / 2) : plan.turns;
          if (fixing === 'rub') {
            // The new stripe has bubbles under it: smooth them out.
            const w = 46 * close.k * 1.5;
            const r: Rect = { x: spots[0].x - w / 2, y: spots[0].y - 42, w, h: 84 };
            const rub = makeRub(ctx, root, { rect: r, tool: 'cloth', look: 'dust', spots: Array.from({ length: 3 }, (_, i) => ({ x: (w * (i + 0.5)) / 3, y: 42, r: 21 })) });
            await workAll(ctx, [rub]);
            await animate(rub.el, [{ opacity: 1 }, { opacity: 0 }], { duration: 200 }, scope);
            rub.el.remove();
          } else {
            gift = fixing === 'bolt' ? TOOL_PICTURES.bolt() : fixing === 'screw' ? TOOL_PICTURES.screw() : nailSvg();
            const things = spots.map((p) =>
              fixing === 'nail'
                ? makeNail(ctx, root, { x: p.x, y: p.y - 86 * 0.28, size: 86, taps: turns, metal: 'gold' })
                : makeFastener(ctx, root, { x: p.x, y: p.y - 88 * 0.16, size: 88, kind: fixing, turns, noHole: slot === 'wheels' }),
            );
            await workAll(ctx, things, things.length > 1 ? { onDone: (t, k) => ctx.count(k, t.el) } : {});
            gift = null;
            await Promise.all(things.map((t) => animate(t.el, [{ opacity: 1 }, { opacity: 0 }], { duration: 260 }, scope).then(() => t.el.remove())));
          }
          if (close.framed) {
            await scope.wait(200);
            await framed(false, show);
          }
          // On for good: saved now, and worn in the corner too.
          ctx.keep({ truck: { [slot]: build[slot], stripe: build.stripe } });
          wear();
        },
      };
    };
    const wear = (): void => {
      if (ctx.actorChar && ctx.actor === 'p2') ctx.actorChar.innerHTML = characterSvg('p2', { build, decor: ctx.req.decor });
    };

    const paints = offerPaints(kind, build, rng, cloth);
    const paint: Step = {
      id: 'paint',
      caption: 'your_way',
      icon: swatchSvg(paints[1]),
      async run() {
        await view(show);
        void animate(lift, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 }, scope);
        const swatches = paints.map((f, i) => ({ el: makeSwatch(root, m(SPOTS[i]), swatchSvg(f)), value: f }));
        const region = (r: Rect, change: (f: Fabric) => Partial<TruckBuild>) => ({
          el: makeRegion(root, m(r)),
          paint(f: Fabric) {
            build = keepStripeVisible(kind, { ...build, ...change(f) });
            draw();
          },
        });
        const making = openMaking(ctx, { ready: () => painter.filled() > 0, next: () => painter.next() });
        const painter = paintRegions(ctx, making.scope, making.touch, {
          swatches,
          regions: [
            region({ x: 242, y: 142, w: 200, h: 100 }, (f) => ({ body: piece('paint', f) })),
            region({ x: 242, y: 260, w: 190, h: 82 }, (f) => ({ wheels: piece(build.wheels?.style ?? 'spokes', f) })),
          ],
        });
        await making.finished;
        for (const e of root.querySelectorAll('.act-swatch, .act-region')) e.remove();
        ctx.keep({ truck: build });
        wear();
      },
    };

    const test: Step = {
      id: 'test',
      caption: 'truck_shop_test',
      icon: truckPartSvg('horn', build.horn ?? piece('trumpet', fabric('gold'))),
      async run() {
        await view(show);
        const horn = (): void => {
          audio.sfx('chime2');
          const c = on({ x: 108, y: 20 });
          (['purple', 'blue'] as const).forEach((colour, i) => {
            const n = sprite(noteSvg(colour), 24, 27, 0.5, 0.5);
            root.append(n);
            const t = (d: number): string => `translate(${U(c.x + i * 24 + (motion.reduced ? 0 : d * 0.4))}, ${U(c.y - i * 10 - (motion.reduced ? 0 : d))})`;
            void animate(n, [{ opacity: 0, transform: t(0) }, { opacity: 1, transform: t(14), offset: 0.3 }, { opacity: 0, transform: t(40) }], { duration: 1000, delay: i * 140 }, scope).then(() => n.remove());
          });
          if (!motion.reduced) void animate(truck, [{ transform: place(at) }, { transform: place({ ...at, y: at.y - 6 }), offset: 0.4 }, { transform: place(at) }], { duration: 420, easing: EASE }, scope);
        };
        let turning = 0;
        const actions = {
          horn,
          lights(): void {
            audio.sfx('pick');
            truck.classList.toggle('is-lit');
          },
          wheels(): void {
            audio.sfx('go');
            turning += 1;
            const mine = turning;
            truck.classList.add('is-rolling');
            scope.after(1500, () => {
              if (mine === turning) truck.classList.remove('is-rolling');
            }, 'anim');
          },
        };
        await options<keyof typeof actions>(
          [
            { markup: truckPartSvg('horn', build.horn ?? piece('trumpet', fabric('gold'))), value: 'horn' },
            { markup: lampSvg(), value: 'lights' },
            { markup: truckPartSvg('wheels', build.wheels ?? piece('spokes', fabric('yellow'))), value: 'wheels' },
          ],
          (what) => actions[what](),
          false,
          true,
        );
        turning += 1;
        truck.classList.remove('is-rolling');

        // Down from the lift and off for a drive, over a little bump.
        const tarmac = box(root, { x: 132, y: 306, w: 430, h: 60 }, '', roadSvg());
        const bump = box(root, { x: 280, y: 280, w: 170, h: 60 }, '', obstacleSvg(road));
        truck.before(tarmac, bump);
        const k = 1.5;
        const y = 330 - k * 92;
        for (const e of [tarmac, bump]) void animate(e, [{ opacity: 0 }, { opacity: 1 }], { duration: 400 }, scope);
        for (const e of [lift, garage]) void animate(e, [{ opacity: 1 }, { opacity: 0 }], { duration: 500 }, scope);
        await view({ x: 140, y, k }, 700);
        truck.classList.add('is-lit', 'is-rolling');
        audio.sfx('go');
        const steps: View[] = [...ROAD_RIDE[road].map((up, i): View => ({ x: 206 + i * 27, y: y - up, k })), { x: 366, y, k }];
        const from = place(at);
        at = steps[steps.length - 1];
        if (road === 'puddle') scope.after(900, () => {
          audio.sfx('splash');
          for (const x of [300, 352, 404]) ctx.sparkles({ x, y: 316 }, 3);
        }, 'anim');
        await animate(truck, motion.reduced ? [{ transform: from }, { transform: place(at) }] : [{ transform: from }, ...steps.map((v) => ({ transform: place(v) }))], { duration: 2400, easing: 'ease-in-out' }, scope);
        truck.classList.remove('is-rolling');
        horn();
        await scope.wait(700);
      },
    };

    const roads = rng.sample(ctx.supplies(ROAD_SHELF), 3);
    const chooseRoad: Step = {
      id: 'road',
      caption: 'act_truck_shop_road',
      icon: roadTile(roads[0]),
      async run() {
        await view(show);
        await options<TestRoad>(roads.map((r) => ({ markup: roadTile(r), value: r })), (r) => {
          audio.sfx('pick');
          road = r;
        }, true, false);
      },
    };
    await project(ctx, [choosePart(plan.low), fasten(plan.low), choosePart(plan.high), fasten(plan.high), paint, ...(ctx.level >= 4 ? [chooseRoad] : []), test], {
      draft: {
        save: () => build,
        load(data) {
          build = safeTruck(data);
          draw();
          return true;
        },
      },
    });
    return { creations: { truck: build } };
  },
};

export default def;

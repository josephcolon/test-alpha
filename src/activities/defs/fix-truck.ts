/**
 * Fix the truck (player two track, learning: shapes). A wooden toy vehicle has
 * come apart; put it together again and take it to a friend:
 *   shapes  the glowing gap asks for a circle, a square, a triangle ...
 *   wheels  they go on, and are counted
 *   nails   the hammer holds it all together
 *   paint   from level 4 on it is painted, any way at all
 *   drive   off it rolls, to somebody who has been waiting for it
 * Which vehicle, its colours and its gaps change every time (planPuzzle).
 */
import { audio } from '../../audio';
import { animate, EASE } from '../../core/anim';
import { fabric, piece } from '../../core/creations';
import { el, U } from '../../core/dom';
import type { DyeColor } from '../../core/types';
import { bounce, popIn } from '../../ui/fx';
import { COLOURS } from '../../core/supplies';
import { stickerSvg } from '../draw';
import { BLOCK_COLORS, blockSvg, friendSvg, toyColors, toySvg, toyWheelSvg } from '../draw-two';
import { sideOf } from '../../state';
import { dyeSvg } from '../../art';
import { fitParts, makeNail, makePart, makeRegion, makeSwatch, paintRegions, workAll } from '../hands';
import { TOOL_PICTURES } from '../hands-art';
import { box, choice, chooseOne, GAP, hopBy, PLAY, row, type ActivityDef } from '../kit';
import { FRIENDS, planPuzzle, TOY, VEHICLE_SHELF, VEHICLES } from '../plan-two';
import { openMaking, project } from '../project';
import { driveStep, gift, glad, glide, makeWorld } from '../two';

const TILE = 84;
const TRAY_Y = 278;
const TOY_AT = { x: PLAY.x + (PLAY.w - TOY.w) / 2, y: 121 };
/** On the ground for the hammering: bigger, so the nails are well apart. */
const BIG = 1.2;
const GROUND_Y = 346;

const def: ActivityDef = {
  id: 'fix-truck',
  track: 'p2',
  kind: 'learning',
  favourite: true,
  hasWrong: true,

  async run(ctx) {
    const { root, scope, rng } = ctx;
    const plan = planPuzzle(ctx.curriculum, ctx.level, rng, ctx.draw(ctx.supplies(VEHICLE_SHELF)));
    const vehicle = VEHICLES[plan.vehicle];
    const own = rng.sample(BLOCK_COLORS, 3);
    let colors = toyColors(own);
    const paints = ctx.making >= 4 ? rng.sample(ctx.supplies(COLOURS).filter((c) => c !== 'white'), 4) : [];
    const missing = new Set(plan.holes);
    const friend = friendSvg(rng.pick(FRIENDS));
    const world = makeWorld(ctx, 900);
    gift(ctx, () => stickerSvg('star'));

    const mover = box(root, { ...TOY_AT, w: TOY.w, h: TOY.h });
    mover.style.transformOrigin = '0 0';
    const cart = el('div', { class: 'two-fill' });
    const body = el('div', { class: 'two-fill' });
    cart.append(body);
    mover.append(cart);
    let wheels = 0;
    let nailed = false;
    const draw = (now: number | null, noWheelHoles: boolean): void => {
      body.innerHTML = toySvg(plan.vehicle, { colors, missing, now, wheels, noWheelHoles, nailed });
    };
    draw(plan.holes[0], true);
    root.dataset.vehicle = plan.vehicle;
    ctx.somethingNew(VEHICLE_SHELF, plan.vehicle, mover);

    await project(ctx, [
      {
        id: 'shapes',
        caption: 'act_fix_truck',
        icon: blockSvg({ shape: 'triangle', w: 60, h: 54 }, 'red'),
        async run() {
          const big = Math.max(...plan.pieces.flatMap((p) => [p.w, p.h]));
          // One scale for all of them: a big square looks bigger than a small one here too.
          const k = Math.min(1, 68 / big);
          const queue = [...plan.pieces];
          const spots = row(PLAY, Math.min(4, queue.length), TILE, GAP, TRAY_Y);
          const lay = (r: (typeof spots)[number]): { piece: (typeof queue)[number]; el: HTMLButtonElement; art: HTMLElement; r: typeof r } | null => {
            const p = queue.shift();
            if (!p) return null;
            const b = choice(root, r, false, 'two-tile rh-tile');
            b.dataset.shape = p.shape;
            const art = el('div', { class: 'two-piece' });
            art.style.cssText = `left:${U((TILE - p.w * k) / 2)};top:${U((TILE - p.h * k) / 2)};width:${U(p.w * k)};height:${U(p.h * k)};`;
            // A piece that belongs nowhere takes the colour of the one it resembles least.
            art.innerHTML = blockSvg(p, colors[(p.block ?? 7) % colors.length]);
            b.append(art);
            void popIn(b, scope, 420);
            return { piece: p, el: b, art, r };
          };
          const tray = spots.map(lay).filter((t) => t !== null);
          await scope.wait(500);
          for (const hole of plan.holes) {
            draw(hole, true);
            const b = vehicle.blocks[hole];
            const fits = (t: (typeof tray)[number]): boolean => t.piece.block === hole;
            for (const t of tray) {
              t.el.classList.remove('is-wrong', 'is-right', 'rh-glow', 'is-hint');
              t.el.removeAttribute('aria-disabled');
              delete t.el.dataset.used;
              delete t.el.dataset.chosen;
              t.el.dataset.correct = String(fits(t));
            }
            await chooseOne(ctx, tray.map((t) => ({ el: t.el, correct: fits(t) })));
            for (const t of tray) t.el.dataset.used = 'true';
            const i = tray.findIndex(fits);
            const t = tray[i];
            const from = ctx.centreOf(t.art);
            t.el.classList.remove('rh-glow', 'is-hint');
            t.el.style.zIndex = '3';
            await hopBy(t.art, TOY_AT.x + b.x - from.x, TOY_AT.y + b.y - from.y, 1 / k, scope, 600);
            audio.sfx('fit');
            missing.delete(hole);
            draw(null, true);
            ctx.sparkles({ x: TOY_AT.x + b.x, y: TOY_AT.y + b.y }, 4);
            t.el.remove();
            const fresh = lay(t.r);
            if (fresh) tray[i] = fresh;
            else tray.splice(i, 1);
            await scope.wait(260);
          }
          for (const t of tray) void animate(t.el, [{ opacity: 1 }, { opacity: 0 }], { duration: 320 }, scope).then(() => t.el.remove());
        },
      },
      {
        id: 'wheels',
        caption: 'fix_truck_wheels',
        icon: toyWheelSvg(colors[5]),
        async run() {
          draw(null, false);
          const markup = toyWheelSvg(colors[5]);
          const parts = row(PLAY, vehicle.wheels.length, TILE, 40, TRAY_Y).map((r, i) => {
            const w = vehicle.wheels[i];
            return makePart(root, { rect: r, to: { x: TOY_AT.x + w.x - w.r, y: TOY_AT.y + TOY.ground - w.r * 2, w: w.r * 2, h: w.r * 2 }, markup, cls: 'act-part--bare' });
          });
          for (const p of parts) void popIn(p.el.firstElementChild as HTMLElement, scope, 420);
          await fitParts(ctx, parts, { onFit: (p, n) => ctx.count(n, p.el) });
          wheels = vehicle.wheels.length;
          draw(null, false);
          for (const p of parts) p.el.remove();
          void bounce(body, scope, 0.4);
        },
      },
      {
        id: 'nails',
        caption: 'hammer_in',
        icon: TOOL_PICTURES.hammer(),
        async run() {
          const x = PLAY.x + (PLAY.w - TOY.w * BIG) / 2;
          const y = GROUND_Y - TOY.ground * BIG;
          await glide(mover, x - TOY_AT.x, y - TOY_AT.y, BIG, 620, scope, EASE);
          const nails = vehicle.nails.map((nx) => makeNail(ctx, root, { x: x + nx * BIG, y: y + (TOY.plankY + 5) * BIG - 25, taps: 3 }));
          await workAll(ctx, nails, { onDone: (item, k) => ctx.count(k, item.el) });
          nailed = true;
          draw(null, false);
          await Promise.all(nails.map((n) => animate(n.el, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, scope)));
          for (const n of nails) n.el.remove();
        },
      },
      ...(paints.length
        ? [
            {
              id: 'paint',
              caption: 'your_way',
              icon: TOOL_PICTURES.brush(),
              async run() {
                // Every tap paints the blocks of one colour, wherever the finger lands on them.
                // Clear of the done button, which sits on the player's own side.
                const x = PLAY.x + (ctx.actor && sideOf(ctx.actor) === 'left' ? 118 : 4);
                await glide(mover, x - TOY_AT.x, GROUND_Y - TOY.ground - TOY_AT.y, 1, 620, scope, EASE);
                const swatches = row(PLAY, 4, 80, 22, 118).map((r, i) => ({ el: makeSwatch(root, r, dyeSvg(paints[i])), value: paints[i] }));
                for (const s of swatches) void popIn(s.el, scope, 420);
                const making = openMaking(ctx, { ready: () => painter.full(), next: () => painter.next() });
                const regions = [0, 1, 2].map((k) => ({
                  el: makeRegion(root, { x: x + 4 + k * 98, y: GROUND_Y - 129, w: 80, h: 131 }),
                  paint(c: DyeColor) {
                    own[k] = c;
                    colors = toyColors(own);
                    draw(null, false);
                    void bounce(body, scope, 0.3);
                  },
                }));
                const painter = paintRegions<DyeColor>(ctx, making.scope, making.touch, { swatches, regions });
                await making.finished;
                for (const r of regions) r.el.remove();
                for (const s of swatches) void animate(s.el, [{ opacity: 1 }, { opacity: 0 }], { duration: 320 }, scope).then(() => s.el.remove());
              },
            },
          ]
        : []),
      {
        id: 'drive',
        caption: 'tap_to_drive',
        icon: friend,
        async run() {
          await Promise.all([world.show(), glide(mover, PLAY.x + 2 - TOY_AT.x, GROUND_Y - TOY.ground - TOY_AT.y, 1, 700, scope, EASE)]);
          const who = world.place({ x: 462, y: 226, w: 88, h: 106 });
          const inner = el('div', { class: 'two-fill' });
          inner.innerHTML = friend;
          who.append(inner);
          await driveStep(ctx, { world, truck: cart, body, tap: { x: PLAY.x, y: 190, w: 304, h: 172 }, stretches: 2, exhaust: { x: PLAY.x + 10, y: 320 } });
          audio.sfx('chime2');
          body.classList.add('is-lit');
          for (const [hx, hy] of [[488, 176], [520, 154]]) void popIn(box(root, { x: hx, y: hy, w: 34, h: 34 }, '', stickerSvg('heart')), scope, 480);
          await Promise.all([glad(inner, scope, 3), bounce(body, scope, 0.6)]);
          await scope.wait(900);
        },
      },
    ]);
    // It goes home with them, and stands in the window.
    return { creations: { home: [{ id: 'toy', by: 'p2', ...piece(plan.vehicle, fabric(own[0], { accent: own[1] }), { kind: 'none', color: own[2] }) }] } };
  },
};

export default def;

/**
 * The snow plough (player two track, learning: shapes, counting, colours and
 * patterns; only in the snowy hills).
 *   blade  which plough has the shape that fits the truck
 *   bolts  bolt it on
 *   road   push the snow off the road; little things come to light beside it
 *   grit   shake grit over the ice
 *   find   something is under one last heap
 *   give   whose is it? The friend has a snow globe for us
 */
import { audio } from '../../audio';
import { animate, EASE, EASE_OUT, motion } from '../../core/anim';
import { piece } from '../../core/creations';
import { el, sprite, U } from '../../core/dom';
import { popIn } from '../../ui/fx';
import {
  bankSvg, BLADES, BRUSHES, brushSvg, couplingSvg, driftArt, driftAt, facing, flakeSvg, GLOBES, globeSvg, grainSvg, GRITS, gritSvg, heapSvg, iceSvg, LOST, lostSvg, mountSvg, onRoad, planPlough, PLOUGH, ploughSvg, roadIcon, roadSvg, shakerSvg, thoughtSvg, waySvg, winterSvg,
} from '../draw-snow-plough';
import { friendSvg } from '../draw-two';
import { makeFastener, smooth, tapButton, workAll, type Handy } from '../hands';
import { TOOL_PICTURES } from '../hands-art';
import { box, choice, chooseOne, hopBy, PLAY, progressed, row, type ActivityDef, type Point } from '../kit';
import { arc, makeSpots, scenery, vanish } from '../machines';
import { blockShapes, FRIENDS } from '../plan-two';
import { project } from '../project';
import { glad, stageTruck, stepAside } from '../two';

const TRUCK = { x: 150, groundY: 264, scale: 1.44 };
/** Where the plough's peg goes: the middle of the plate on the truck's nose. */
const NOSE = { x: 340, y: 216 };
const TILE = 84;
/** The truck on the road, at the top of the hill and lower down. */
const FAR = 0.6;
const NEAR = 0.72;

const def: ActivityDef = {
  id: 'snow-plough',
  track: 'p2',
  kind: 'learning',
  places: ['snow'],
  favourite: true,
  cozy: true,
  hasWrong: true,

  async run(ctx) {
    const { root, scope, rng } = ctx;
    const plan = planPlough(ctx.level, rng, blockShapes(ctx.curriculum), ctx.supplies(BLADES), FRIENDS);
    const lost = ctx.draw(ctx.supplies(LOST));
    const grit = ctx.draw(ctx.supplies(GRITS));
    const brush = ctx.draw(ctx.supplies(BRUSHES));
    const globe = ctx.draw(ctx.supplies(GLOBES));
    const blade = plan.blades[plan.fits];
    const thing = plan.owners[plan.owner].thing;

    scenery(ctx, winterSvg());
    const back = stepAside(ctx);
    const roadLayer = el('div', { class: 'act-box mach-fill' });
    roadLayer.innerHTML = roadSvg();
    roadLayer.style.opacity = '0';
    root.append(roadLayer);
    ctx.onHelp((m) => {
      audio.sfx('pop');
      void m.send(flakeSvg(), { size: 32 }).then(() => ctx.sparkles(m.to, 4));
    });

    const truck = stageTruck(ctx, root, TRUCK);
    const mount = box(root, { x: NOSE.x - 36, y: NOSE.y - 36, w: 72, h: 72 }, '', mountSvg(blade.shape));
    /** The little truck with its plough, for the road; its anchor is under its middle. */
    const small = el('div', { class: 'act-box' });
    small.style.cssText = 'left:0;top:0;transform-origin:0 0;';
    const n = plan.drifts;
    /** Room for what comes to light, between the two rows of the road. */
    const free = [192, 244, 296, 348, 400];
    /** Where drift number i lay: the snow at the roadside, and perhaps something that was under it. */
    const besideRoad = (i: number): { mid: Point; up: number; side: number; bank: HTMLElement; find: { el: HTMLElement; x: number } | null } => {
      const mid = onRoad((driftAt(i, n) + driftAt(i + 1, n)) / 2);
      const up = mid.y < 220 ? -1 : 1;
      const side = mid.x > 486 ? 1 : 0;
      const at = side ? { x: mid.x + 30, y: mid.y } : { x: mid.x, y: up < 0 ? mid.y - 34 : mid.y + 46 };
      const found = plan.finds.find((f) => f.after === i);
      let find: { el: HTMLElement; x: number } | null = null;
      if (found) {
        const x = free.reduce((a, b) => (Math.abs(b - mid.x) < Math.abs(a - mid.x) ? b : a));
        free.splice(free.indexOf(x), 1);
        find = { x, el: box(roadLayer, { x: x - 25, y: 229, w: 50, h: 50 }, '', waySvg(found.kind)) };
      }
      return { mid, up, side, find, bank: box(roadLayer, { x: at.x - 40, y: at.y - 22, w: 80, h: 34 }, '', bankSvg()) };
    };
    const LOST_AT = { x: 347, y: 262 };
    const DOWN = `translateY(${U(54)}) scale(0.72)`;
    const lostThing = (): HTMLElement => {
      const it = box(root, { x: LOST_AT.x - 66, y: LOST_AT.y - 66, w: 132, h: 132 }, '', lostSvg(lost, thing));
      it.dataset.role = 'lost';
      return it;
    };

    await project(ctx, [
      {
        id: 'blade',
        caption: 'act_snow_plough',
        icon: ploughSvg(blade),
        async run() {
          const w = (TILE * PLOUGH.w) / PLOUGH.h;
          const tiles = row(PLAY, plan.blades.length, 92, 26, 272, 92).map((r, i) => {
            const b = choice(root, r, i === plan.fits, 'rh-tile', '');
            const art = box(b, { x: (92 - w) / 2, y: 6, w, h: 80 }, '', ploughSvg(plan.blades[i]));
            void popIn(b, scope, 420);
            ctx.somethingNew(BLADES, plan.blades[i].kind, b);
            return { el: b, correct: i === plan.fits, art };
          });
          await chooseOne(ctx, tiles);
          const t = tiles[plan.fits];
          t.el.classList.remove('rh-glow', 'is-hint', 'is-right');
          t.el.style.cssText += 'background:none;box-shadow:none;z-index:4';
          const from = ctx.centreOf(t.art);
          const to = { x: NOSE.x - PLOUGH.peg.x + PLOUGH.w / 2, y: NOSE.y - PLOUGH.peg.y + PLOUGH.h / 2 };
          await hopBy(t.art, to.x - from.x, to.y - from.y, PLOUGH.h / 80, scope, 620);
          audio.sfx('fit');
          ctx.sparkles(NOSE, 5);
          for (const o of tiles) if (o !== t) void vanish(o.el, scope);
          await scope.wait(420);
          await Promise.all([vanish(t.el, scope, 420), vanish(truck.el, scope, 420), vanish(mount, scope, 420)]);
        },
      },
      {
        id: 'bolts',
        caption: 'act_snow_plough_bolts',
        icon: TOOL_PICTURES.spanner(),
        help: (m) => void m.send(TOOL_PICTURES.bolt()),
        async run() {
          const near = box(root, { x: 152, y: 142, w: 390, h: 210 }, '', couplingSvg(blade));
          await animate(near, [{ opacity: 0, transform: motion.reduced ? 'scale(1)' : 'scale(0.9)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 420, easing: EASE_OUT }, scope);
          const xs = plan.bolts === 3 ? [224, 347, 470] : [252, 442];
          const bolts = xs.map((x) => makeFastener(ctx, root, { x, y: 272, metal: 'gold' }));
          await workAll(ctx, bolts, { onDone: (b, k) => ctx.count(k, b.el) });
          await Promise.all([vanish(near, scope, 420), ...bolts.map((b) => vanish(b.el, scope, 420))]);
        },
      },
      {
        id: 'road',
        caption: 'act_snow_plough_road',
        icon: roadIcon(),
        async run() {
          const drifts = Array.from({ length: n }, (_, i) => {
            const d = driftArt(i, n);
            return { ...d, el: box(roadLayer, d, '', d.markup), gone: false };
          });
          // The far row first, so that the near one lies over it.
          stageTruck(ctx, small, { x: -60, groundY: 0, scale: 1 });
          box(small, { x: 38, y: -61, w: 60, h: 62 }, '', ploughSvg(blade));
          roadLayer.append(small);
          const clear = (i: number): void => {
            const d = drifts[i];
            if (d.gone) return;
            d.gone = true;
            const { up, side, bank, find } = besideRoad(i);
            audio.sfx('snow-plough.push');
            void animate(d.el, [{ transform: 'translate(0, 0)', opacity: 1 }, { transform: `translate(${U(motion.reduced ? 0 : side * 30)}, ${U(motion.reduced ? 0 : up * 30)})`, opacity: 0 }], { duration: 460 }, scope).then(() => d.el.remove());
            if (find) {
              roadLayer.insertBefore(find.el, small);
              void popIn(find.el, scope, 480);
              audio.sfx('pop');
              ctx.sparkles({ x: find.x, y: 250 }, 3);
            }
            roadLayer.insertBefore(bank, small);
            void popIn(bank, scope, 420);
          };
          const drive = smooth(scope, 0, (p) => {
            const part = p / n;
            const at = onRoad(part);
            const k = FAR + ((NEAR - FAR) * (at.y - onRoad(0).y)) / (onRoad(1).y - onRoad(0).y);
            small.style.transform = `translate(${U(at.x)}, ${U(at.y + 20)}) scale(${(facing(part) * k).toFixed(3)}, ${k.toFixed(3)})`;
            for (let i = 0; i < n; i += 1) if (!drifts[i].gone && part > driftAt(i, n) - 0.035 && p > 0) clear(i);
          });
          await animate(roadLayer, [{ opacity: 0 }, { opacity: 1 }], { duration: 480 }, scope);
          const pad = tapButton(root, { x: PLAY.x, y: 134, w: PLAY.w, h: 230 }, 'tool', 'two-pad');
          let count = 0;
          const plough: Handy = {
            el: pad,
            total: n,
            get count() {
              return count;
            },
            step(_at, dragged) {
              if (count >= n) return false;
              count += 1;
              progressed(ctx);
              pad.dataset.count = String(count);
              if (count === n) pad.dataset.done = 'true';
              drive.to(count, dragged ? 260 : 620);
              return true;
            },
            show: (p) => drive.to(p, 260),
            hold() {},
            at: () => {
              const p = onRoad(count / n);
              return { x: p.x, y: p.y };
            },
            stride: 60,
            way: [{ x: 60, y: 0 }, { x: 120, y: 0 }],
          };
          await workAll(ctx, [plough]);
          pad.remove();
          for (let i = 0; i < n; i += 1) clear(i);
          await scope.wait(300);
        },
      },
      {
        id: 'grit',
        caption: 'act_snow_plough_grit',
        icon: shakerSvg(grit),
        async run() {
          // The truck has reached the end of the road.
          if (small.isConnected) await vanish(small, scope);
          const spots = Array.from({ length: plan.icy }, (_, i) => onRoad(0.05 + (0.9 * i) / (plan.icy - 1)));
          const ice = spots.map((p, i) => {
            const d = box(roadLayer, { x: p.x - 38, y: p.y - 23, w: 76, h: 46 }, '', iceSvg());
            void animate(d, [{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: i * 60 }, scope);
            return d;
          });
          const shaker = makeSpots(ctx, root, {
            rect: { x: PLAY.x, y: 146, w: PLAY.w, h: 218 },
            spots,
            rest: { x: 330, y: 250 },
            tool: { markup: shakerSvg(grit), w: 76, h: 76, hold: [0.2, 1] },
            stride: 70,
            way: [{ x: 40, y: 0 }, { x: -20, y: 0 }, { x: 40, y: 0 }],
            onSpot(i) {
              audio.sfx('snow-plough.grit');
              const p = spots[i];
              const g = box(roadLayer, { x: p.x - 38, y: p.y - 23, w: 76, h: 46 }, '', gritSvg(grit));
              void animate(g, [{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: 160 }, scope);
              void animate(ice[i], [{ opacity: 1 }, { opacity: 0 }], { duration: 520, delay: 200 }, scope);
              if (motion.reduced) return;
              for (let k = 0; k < 6; k += 1) {
                const s = sprite(grainSvg(grit, k), 9, 9, 0.5, 0.5);
                root.append(s);
                s.style.opacity = '0';
                const x = p.x + ((k * 23) % 44) - 22;
                void animate(s, [{ transform: `translate(${U(p.x + (x - p.x) * 0.3)}, ${U(p.y - 26)})`, opacity: 1 }, { transform: `translate(${U(x)}, ${U(p.y + ((k * 7) % 14) - 6)})`, opacity: 1 }], { duration: 300, delay: 90 + k * 34, easing: 'ease-in', hold: false }, scope).then(() => s.remove());
              }
            },
          });
          ctx.somethingNew(GRITS, grit, shaker.tool);
          await workAll(ctx, [shaker]);
          shaker.el.remove();
          await Promise.all([vanish(shaker.tool, scope), scope.wait(400)]);
          await vanish(roadLayer, scope, 480);
        },
      },
      {
        id: 'find',
        caption: 'act_snow_plough_find',
        icon: brushSvg(brush),
        async run() {
          const c = LOST_AT;
          const it = lostThing();
          const ring = [[-46, 28], [46, 30], [0, 38], [-34, -14], [36, -16], [0, 6]].slice(0, plan.heaps);
          const spots = ring.map(([x, y]) => ({ x: c.x + x, y: c.y + y }));
          // One soft mound: the upper heaps lie behind the lower ones.
          const heaps = spots.map((p, i) => {
            const k = 1.28;
            const h = box(root, { x: p.x - 48 * k, y: p.y - 38 * k, w: 96 * k, h: 72 * k }, '', heapSvg(i));
            h.style.zIndex = p.y > c.y ? '2' : '1';
            void popIn(h, scope, 420);
            return h;
          });
          it.style.opacity = '0';
          await scope.wait(380);
          it.style.opacity = '1';
          const tool = makeSpots(ctx, root, {
            rect: { x: c.x - 118, y: 150, w: 236, h: 200 },
            spots,
            rest: { x: c.x + 60, y: c.y + 10 },
            tool: { markup: brushSvg(brush), w: 84, h: 84, hold: [0.2, 0.9] },
            stride: 64,
            way: [{ x: 34, y: -8 }, { x: -30, y: 6 }, { x: 34, y: 14 }],
            onSpot(i) {
              audio.sfx('snow-plough.puff');
              const p = spots[i];
              const out = (p.x - c.x) / 46 || (i % 2 ? 0.7 : -0.7);
              void animate(heaps[i], [{ transform: 'translate(0, 0) scale(1)', opacity: 1 }, { transform: motion.reduced ? 'scale(1)' : `translate(${U(out * 60)}, ${U(-6)}) scale(0.7)`, opacity: 0 }], { duration: 480 }, scope).then(() => heaps[i].remove());
              if (motion.reduced) return;
              for (let k = 0; k < 4; k += 1) {
                const f = sprite(flakeSvg(), 14, 14, 0.5, 0.5);
                root.append(f);
                void arc(f, { x: p.x, y: p.y - 10 }, { x: p.x + out * (50 + k * 22), y: p.y + 40 - k * 8 }, { duration: 520 + k * 40, lift: 30 + k * 10, from: 0.7, to: 0.4 }, scope).then(() => f.remove());
              }
            },
          });
          ctx.somethingNew(BRUSHES, brush, tool.tool);
          await workAll(ctx, [tool]);
          tool.el.remove();
          void vanish(tool.tool, scope);
          audio.sfx('sparkle');
          ctx.somethingNew(LOST, lost, it);
          ctx.sparkles({ x: c.x, y: c.y - 50 }, 6);
          // It goes down to the front, for everyone to see.
          await animate(it, [{ transform: 'translateY(0) scale(1)' }, { transform: DOWN }], { duration: 620, easing: EASE }, scope);
        },
      },
      {
        id: 'give',
        caption: 'act_snow_plough_give',
        icon: lostSvg(lost, thing),
        async run() {
          const it = root.querySelector<HTMLElement>('[data-role="lost"]');
          const cards = row(PLAY, plan.owners.length, 112, 24, 122, 152).map((r, i) => {
            const o = plan.owners[i];
            const b = choice(root, r, i === plan.owner, '');
            box(b, { x: 13, y: 0, w: 86, h: 82 }, '', thoughtSvg(lost, o.thing));
            const who = box(b, { x: 22, y: 68, w: 68, h: 82 }, '', friendSvg(o.friend));
            void popIn(b, scope, 420);
            return { el: b, correct: i === plan.owner, who, r };
          });
          await chooseOne(ctx, cards);
          const mine = cards[plan.owner];
          mine.el.classList.remove('rh-glow', 'is-hint', 'is-right');
          const at = { x: mine.r.x + mine.r.w / 2, y: mine.r.y + 130 };
          if (it) {
            it.style.zIndex = '4';
            const [dx, dy] = [at.x - 347, at.y - 262];
            await animate(it, [{ transform: `translateY(${U(54)}) scale(0.72)` }, { transform: `translate(${U(dx * 0.5)}, ${U(dy * 0.5 - 20)}) scale(0.6)`, offset: 0.5 }, { transform: `translate(${U(dx)}, ${U(dy)}) scale(0.36)` }], { duration: 640, easing: EASE }, scope);
          }
          audio.sfx('fit');
          ctx.sparkles(at, 5);
          for (const o of cards) if (o !== mine) void vanish(o.el, scope);
          await glad(mine.who.firstElementChild as HTMLElement, scope, 2);
          // And there is a present.
          const g = sprite(globeSvg(globe, thing.color), 150, 150, 0.5, 0.5);
          root.append(g);
          audio.sfx('snow-plough.globe');
          await arc(g, at, { x: mine.r.x + mine.r.w / 2 > 347 ? 230 : 464, y: 288 }, { duration: 820, lift: 20, from: 0.2, to: 1 }, scope);
          ctx.somethingNew(GLOBES, globe, g);
          ctx.sparkles({ x: mine.r.x + mine.r.w / 2 > 347 ? 230 : 464, y: 230 }, 6);
          await scope.wait(700);
        },
      },
    ], {
      draft: {
        save: () => ({ blade: blade.kind, lost }),
        load(data, done) {
          const d = data as { blade?: unknown; lost?: unknown } | null;
          if (d?.blade !== blade.kind || d.lost !== lost) return false;
          truck.el.remove();
          mount.remove();
          if (done === 3) {
            roadLayer.style.opacity = '1';
            for (let i = 0; i < n; i += 1) besideRoad(i);
          }
          if (done >= 4) roadLayer.remove();
          if (done >= 5) lostThing().style.transform = DOWN;
          return true;
        },
      },
    });
    await back();
    return { creations: { home: [{ id: `globe.${globe}`, by: 'p2', ...piece(globe, { ...thing, pattern: 'plain' }) }] } };
  },
};

export default def;

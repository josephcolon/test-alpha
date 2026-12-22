/**
 * Load the truck (player two track, learning: counting). A delivery:
 *   load    a sign shows how many; crates (or hay, or pumpkins ...) hop from
 *           the dock onto the trailer and are counted
 *   tie     a strap goes over them and two bolts pull it tight
 *   drive   every tap rolls the truck on down the road
 *   unload  a friend is waiting; the load is counted again as it goes over
 * Level 3 shares the load between two friends (see planDelivery).
 */
import { CHAR } from '../../art';
import { audio } from '../../audio';
import { animate, EASE } from '../../core/anim';
import { el, U } from '../../core/dom';
import type { DyeColor } from '../../core/types';
import { bounce, popIn } from '../../ui/fx';
import { countSignSvg, dockSvg, slotSvg, stickerSvg, TRAILER, trailerSvg } from '../draw';
import { cargoSvg, friendSvg, stallBackSvg, stallTableSvg, strapSvg, wishSvg } from '../draw-two';
import { makeFastener, workAll } from '../hands';
import { TOOL_PICTURES } from '../hands-art';
import { box, choice, GAP, hopBy, PLAY, row, tapEach, type ActivityDef } from '../kit';
import { CARGOES, DOCK_MAX, planDelivery } from '../plan-two';
import { project } from '../project';
import { driveStep, gift, glad, Line, makeWorld, sided, stageTruck, stepAside, tapTool, toss } from '../two';

const CRATE = 84;
const GROUND_Y = 362;
const SIGN = { w: 64, h: 95 };
const TRAILER_W = 230;
const TRUCK_SCALE = 0.94;
/** How far the trailer's deck tucks under the truck's tail. */
const HITCH = 10;
const DECK_Y = GROUND_Y - (TRAILER.h - 2) + TRAILER.deckY;
const AWNINGS: readonly DyeColor[] = ['red', 'aqua', 'purple', 'orange'];

const def: ActivityDef = {
  id: 'load-truck',
  track: 'p2',
  kind: 'learning',

  async run(ctx) {
    const { root, scope, rng } = ctx;
    const plan = planDelivery(ctx.curriculum, ctx.level, rng, ctx.draw(CARGOES));
    const { need } = plan;
    const thing = cargoSvg(plan.cargo);
    const world = makeWorld(ctx, 900);
    void stepAside(ctx);
    gift(ctx, () => thing);

    // The rig stands between the corner portraits: sign, trailer, truck.
    const x0 = PLAY.x + 6;
    const sign = box(root, { x: x0, y: GROUND_Y + 2 - SIGN.h, w: SIGN.w, h: SIGN.h }, 'act-sign', countSignSvg(need));
    const rigX = x0 + SIGN.w + 6;
    const rig = box(root, { x: rigX, y: 0, w: TRAILER_W + 110, h: GROUND_Y });
    box(rig, { x: 0, y: GROUND_Y - TRAILER.h + 2, w: TRAILER_W, h: TRAILER.h }, '', trailerSvg(1, TRAILER_W - TRAILER.pad * 2));
    const truck = stageTruck(ctx, rig, { x: TRAILER_W - HITCH, groundY: GROUND_Y, scale: TRUCK_SCALE });
    const gap = 6;
    const slot = Math.min(52, Math.floor((TRAILER_W - 16 - (need - 1) * gap) / need));
    const loadW = need * slot + (need - 1) * gap;
    const slotX = (i: number): number => (TRAILER_W - loadW) / 2 + i * (slot + gap);
    const slots = Array.from({ length: need }, (_, i) => box(rig, { x: slotX(i), y: DECK_Y - slot + 2, w: slot, h: slot }, 'act-slot', slotSvg()));

    // The dock, clear of the step pictures above the player's own corner.
    const area = sided(ctx, { x: 10, y: 0, w: DOCK_MAX * CRATE + (DOCK_MAX - 1) * GAP + 50, h: 0 });
    const spots = row(area, plan.onDock, CRATE, GAP, 126);
    const dockW = plan.onDock * (CRATE + GAP) + 14;
    const dock = box(root, { x: spots[0].x - 16, y: 126 + CRATE - 8, w: dockW, h: 26 }, 'act-dock', dockSvg(dockW));
    const waiting = spots.map((r) => choice(root, r, true, 'two-crate', thing));

    let strap: HTMLElement | null = null;

    /** The friends stand at the end of the road, each at a little stall. */
    let waitingFriends: Array<{ x: number; node: HTMLElement; wish: HTMLElement }> = [];
    const friends = (): void => {
      const colors = rng.shuffle(AWNINGS);
      const xs = plan.drops.length > 1 ? [150, 366] : [246];
      waitingFriends = plan.drops.map((d, i) => {
        const x = xs[i];
        world.place({ x, y: 124, w: 170, h: 140 }, stallBackSvg(colors[i]));
        const node = world.place({ x: x + 45, y: 142, w: 80, h: 96 });
        const inner = el('div', { class: 'two-fill' });
        inner.innerHTML = friendSvg(d.friend);
        node.append(inner);
        world.place({ x, y: 214, w: 170, h: 54 }, stallTableSvg());
        const wish = world.place({ x: x + 116, y: 152, w: 44, h: 43 }, wishSvg(d.count));
        return { x, node: inner, wish };
      });
    };

    await project(ctx, [
      {
        id: 'load',
        caption: 'act_load_truck',
        icon: thing,
        async run() {
          await scope.wait(300);
          await tapEach(ctx, waiting, need, async (crate, n) => {
            const target = slots[n - 1];
            const from = ctx.centreOf(crate);
            const to = ctx.centreOf(target);
            crate.style.zIndex = '2';
            await hopBy(crate.firstElementChild ?? crate, to.x - from.x, to.y - from.y, slot / (CRATE * 0.86), scope, 540);
            audio.sfx('crate');
            target.innerHTML = thing;
            crate.style.opacity = '0';
            ctx.count(n, target);
            await scope.wait(160);
          });
          for (const b of waiting) b.dataset.used = 'true';
          await scope.wait(420);
          for (const node of [dock, sign, ...waiting.filter((b) => b.style.opacity !== '0')]) void animate(node, [{ opacity: 1 }, { opacity: 0 }], { duration: 420 }, scope).then(() => node.remove());
        },
      },
      {
        id: 'tie',
        caption: 'load_truck_tie',
        icon: TOOL_PICTURES.spanner(),
        async run() {
          const w = Math.max(116, loadW + 14);
          const x = (TRAILER_W - w) / 2;
          const h = slot + 12;
          strap = box(rig, { x, y: DECK_Y + 4 - h, w, h }, '', strapSvg(w, h));
          strap.style.transformOrigin = '50% 100%';
          const loose = 1.24;
          strap.style.transform = `scaleY(${loose})`;
          audio.sfx('rustle');
          void animate(strap, [{ opacity: 0 }, { opacity: 1 }], { duration: 420 }, scope);
          const s = strap;
          let turned = 0;
          const bolts = [x + 5, x + w - 5].map((bx) => makeFastener(ctx, root, { x: rigX + bx, y: DECK_Y - 14, size: 84, turns: 3 }));
          await workAll(ctx, bolts, {
            onStep() {
              // Every turn pulls the strap a little closer to the load.
              turned += 1;
              const was = loose - ((turned - 1) / 6) * (loose - 1);
              void animate(s, [{ transform: `scaleY(${was})` }, { transform: `scaleY(${loose - (turned / 6) * (loose - 1)})` }], { duration: 320 }, scope);
            },
          });
          for (const b of bolts) {
            void animate(b.el, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, scope).then(() => b.el.remove());
          }
        },
      },
      {
        id: 'drive',
        caption: 'tap_to_drive',
        icon: '<svg viewBox="0 0 60 60"><path d="M6 24H30V13L55 30L30 47V36H6Z" fill="#52ace6" stroke="#52ace6" stroke-width="5" stroke-linejoin="round"/></svg>',
        async run() {
          await world.show();
          friends();
          const top = truck.rect.y + 8;
          await driveStep(ctx, {
            world,
            truck: rig,
            body: truck.body,
            tap: { x: rigX + TRAILER_W - 40, y: Math.min(top, 270), w: CHAR.w * TRUCK_SCALE + 40, h: 366 - Math.min(top, 270) },
            stretches: 3,
            exhaust: { x: rigX - 4, y: DECK_Y + 6 },
          });
          audio.sfx('chime2');
          for (const f of waitingFriends) void glad(f.node, scope, 1);
          await scope.wait(500);
        },
      },
      {
        id: 'unload',
        caption: plan.drops.length > 1 ? 'load_truck_share' : 'load_truck_unload',
        icon: friendSvg(plan.drops[0].friend),
        async run() {
          if (strap) {
            const s = strap;
            audio.sfx('rustle');
            void animate(s, [{ opacity: 1 }, { opacity: 0 }], { duration: 360 }, scope).then(() => s.remove());
          }
          const line = new Line(scope);
          let taken = 0;
          const pad = tapTool(ctx, root, {
            rect: { x: rigX, y: 276, w: TRAILER_W, h: 90 },
            taps: need,
            cls: 'two-pad',
            aim: () => ctx.centreOf(slots[Math.min(taken, need - 1)]),
            onTap() {
              const i = taken;
              taken += 1;
              // Whose turn it is to be given something, and the how-manieth it is for them.
              let k = i;
              let who = 0;
              while (k >= plan.drops[who].count) k -= plan.drops[who++].count;
              const f = waitingFriends[who];
              line.add(async (quick) => {
                const from = ctx.centreOf(slots[i]);
                slots[i].style.opacity = '0';
                const to = { x: f.x + 85 + (k - (plan.drops[who].count - 1) / 2) * 31, y: 206 };
                audio.sfx('tip', { step: k + 1 });
                await toss(ctx, root, thing, from, to, { size: slot, endSize: 32, duration: 620 * quick, lift: 34 });
                audio.sfx('crate');
                ctx.count(k + 1, slots[i]);
                if (k + 1 === plan.drops[who].count) {
                  void glad(f.node, scope, 2);
                  void bounce(f.wish, scope, 0.5);
                }
                await scope.wait(140 * quick);
              });
            },
          });
          await workAll(ctx, [pad]);
          pad.el.remove();
          await line.done();
          await scope.wait(500);
        },
      },
    ]);

    // Handed over: everybody is glad, hearts float up, and the truck says goodbye.
    ctx.caption('load_truck_thanks');
    audio.sfx('sparkle');
    for (const f of waitingFriends) {
      void glad(f.node, scope, 3);
      const heart = box(root, { x: f.x + 116, y: 128, w: 34, h: 34 }, '', stickerSvg('heart'));
      void popIn(heart, scope, 420);
      void animate(f.wish, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, scope);
    }
    await scope.wait(900);
    audio.sfx('chime2');
    truck.body.classList.add('is-lit');
    await bounce(truck.body, scope, 0.7);
    await scope.wait(900);
    truck.body.classList.remove('is-lit');

    // The empty rig is shown a moment longer before the curtain.
    await animate(rig, [{ transform: 'translateX(0)' }, { transform: `translateX(${U(14)})` }], { duration: 700, easing: EASE }, scope);
  },
};

export default def;

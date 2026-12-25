/**
 * Load the truck (player two track, learning: counting). A delivery:
 *   load    a sign shows how many; crates (or hay, or pumpkins ...) hop from
 *           the dock onto the trailer and are counted
 *   tie     a strap goes over them and two bolts pull it tight
 *   drive   every tap rolls the truck on down the road
 *   unload  a friend is waiting; the load is counted again as it goes over
 * Level 3 shares the load between two friends; from level 4 every friend has
 * asked for something else, and the trailer is stacked two high (planDelivery).
 */
import { CHAR } from '../../art';
import { audio } from '../../audio';
import { animate, EASE } from '../../core/anim';
import { el, U } from '../../core/dom';
import type { DyeColor } from '../../core/types';
import { bounce, popIn } from '../../ui/fx';
import { countSignSvg, dockSvg, slotSvg, stickerSvg, TRAILER, trailerSvg } from '../draw';
import { cargoSvg, coverSvg, friendSvg, stallBackSvg, stallTableSvg, wishSvg } from '../draw-two';
import { makeFastener, workAll } from '../hands';
import { TOOL_PICTURES } from '../hands-art';
import { box, choice, GAP, hopBy, PLAY, row, tapEach, type ActivityDef } from '../kit';
import { CARGO_SHELF, COVER_SHELF, DOCK_MAX, planDelivery } from '../plan-two';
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
    const plan = planDelivery(ctx.curriculum, ctx.level, rng, ctx.draw(ctx.supplies(CARGO_SHELF)), ctx.supplies(CARGO_SHELF));
    const { need } = plan;
    const thing = cargoSvg(plan.cargo);
    const cover = rng.pick(ctx.supplies(COVER_SHELF));
    const coverColor = rng.pick(AWNINGS);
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
    // Up to five side by side; more than that stand two high.
    const rows = need > DOCK_MAX ? 2 : 1;
    const across = Math.ceil(need / rows);
    const slot = Math.min(rows > 1 ? 46 : 52, Math.floor((TRAILER_W - 16 - (across - 1) * gap) / across));
    const loadW = across * slot + (across - 1) * gap;
    const slotAt = (i: number) => {
      const row = Math.floor(i / across);
      const inRow = row ? need - across : across;
      return { x: (TRAILER_W - (inRow * slot + (inRow - 1) * gap)) / 2 + (i % across) * (slot + gap), y: DECK_Y - slot + 2 - row * (slot - 2), w: slot, h: slot };
    };
    const slots = Array.from({ length: need }, (_, i) => box(rig, slotAt(i), 'act-slot', slotSvg()));
    /** What went into each place, and who it is for: number n of friend f. */
    const loaded: string[] = [];

    // The dock, clear of the step pictures above the player's own corner.
    const area = sided(ctx, { x: 10, y: 0, w: DOCK_MAX * CRATE + (DOCK_MAX - 1) * GAP + 50, h: 0 });
    const spots = row(area, plan.onDock, CRATE, GAP, 126);
    const dockW = plan.onDock * (CRATE + GAP) + 14;
    const dock = box(root, { x: spots[0].x - 16, y: 126 + CRATE - 8, w: dockW, h: 26 }, 'act-dock', dockSvg(dockW));
    const lay = (lot: readonly (typeof plan.cargo)[]): HTMLButtonElement[] =>
      lot.map((cargo, i) => {
        const b = choice(root, spots[i], true, 'two-crate', cargoSvg(cargo));
        b.dataset.cargo = cargo;
        return b;
      });
    let waiting = lay(plan.lots[0]);
    waiting.forEach((b, i) => ctx.somethingNew(CARGO_SHELF, plan.lots[0][i], b));

    let strap: HTMLElement | null = null;

    /** The friends stand at the end of the road, each at a little stall. */
    let waitingFriends: Array<{ x: number; k: number; node: HTMLElement; wish: HTMLElement }> = [];
    const friends = (): void => {
      const colors = rng.shuffle(AWNINGS);
      const three = plan.drops.length > 2;
      const k = three ? 0.76 : 1;
      const xs = three ? [143, 282, 421] : plan.drops.length > 1 ? [150, 366] : [246];
      waitingFriends = plan.drops.map((d, i) => {
        const x = xs[i];
        const at = (dx: number, dy: number, w: number, h: number) => ({ x: x + dx * k, y: 264 - (140 - dy) * k, w: w * k, h: h * k });
        world.place(at(0, 0, 170, 140), stallBackSvg(colors[i]));
        const node = world.place(at(45, 18, 80, 96));
        const inner = el('div', { class: 'two-fill' });
        inner.innerHTML = friendSvg(d.friend);
        node.append(inner);
        world.place(at(0, 90, 170, 54), stallTableSvg());
        const wish = world.place(three ? { x: x + 82, y: 146, w: 46, h: 45 } : { x: x + 116, y: 152, w: 44, h: 43 }, wishSvg(d.count, ctx.level >= 4 ? d.cargo : undefined));
        return { x, k, node: inner, wish };
      });
    };

    await project(ctx, [
      {
        id: 'load',
        caption: 'act_load_truck',
        icon: thing,
        async run() {
          await scope.wait(300);
          let before = 0;
          const stow = async (crate: HTMLElement, k: number): Promise<void> => {
            const n = before + k;
            const target = slots[n - 1];
            const from = ctx.centreOf(crate);
            const to = ctx.centreOf(target);
            crate.style.zIndex = '2';
            await hopBy(crate.firstElementChild ?? crate, to.x - from.x, to.y - from.y, slot / (CRATE * 0.86), scope, 540);
            audio.sfx('crate');
            loaded[n - 1] = crate.dataset.cargo ?? plan.cargo;
            target.innerHTML = crate.innerHTML;
            const art = target.firstElementChild as SVGElement | null;
            if (art) art.style.transform = '';
            crate.style.opacity = '0';
            ctx.count(n, target);
            await scope.wait(160);
          };
          for (const [i, lot] of plan.lots.entries()) {
            if (i > 0) {
              // The dock is empty: the rest of the order is put on it.
              await scope.wait(260);
              for (const b of waiting) b.remove();
              waiting = lay(lot);
              for (const b of waiting) void popIn(b.firstElementChild as SVGElement, scope, 420);
              waiting.forEach((b, j) => ctx.somethingNew(CARGO_SHELF, lot[j], b));
            }
            const want = Math.min(waiting.length, need - before);
            await tapEach(ctx, waiting, want, stow);
            before += want;
          }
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
          const h = slot + (rows - 1) * (slot - 2) + 12;
          strap = box(rig, { x, y: DECK_Y + 4 - h, w, h }, '', coverSvg(cover, w, h, coverColor));
          ctx.somethingNew(COVER_SHELF, cover, strap);
          strap.style.transformOrigin = '50% 100%';
          const loose = rows > 1 ? 1.14 : 1.24;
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
        caption: ctx.level >= 4 && plan.drops.length > 1 ? 'act_load_truck_own' : plan.drops.length > 1 ? 'load_truck_share' : 'load_truck_unload',
        icon: friendSvg(plan.drops[0].friend),
        async run() {
          if (strap) {
            const s = strap;
            audio.sfx('rustle');
            void animate(s, [{ opacity: 1 }, { opacity: 0 }], { duration: 360 }, scope).then(() => s.remove());
          }
          const line = new Line(scope);
          let taken = 0;
          // The top row comes off first. Everything goes to the friend who asked for it.
          const order = slots.map((_, i) => i).sort((a, b) => Math.floor(b / across) - Math.floor(a / across) || a - b);
          const given = plan.drops.map(() => 0);
          const next = (i: number): { slot: number; who: number; k: number } => {
            const s = order[i];
            const own = plan.drops.findIndex((d, j) => d.cargo === loaded[s] && given[j] < d.count);
            const who = own >= 0 ? own : plan.drops.findIndex((d, j) => given[j] < d.count);
            const k = given[who];
            given[who] += 1;
            return { slot: s, who, k };
          };
          const pad = tapTool(ctx, root, {
            rect: { x: rigX, y: rows > 1 ? 246 : 276, w: TRAILER_W, h: rows > 1 ? 120 : 90 },
            taps: need,
            cls: 'two-pad',
            aim: () => ctx.centreOf(slots[order[Math.min(taken, need - 1)]]),
            onTap() {
              const { slot: i, who, k } = next(taken);
              taken += 1;
              const f = waitingFriends[who];
              line.add(async (quick) => {
                const from = ctx.centreOf(slots[i]);
                slots[i].style.opacity = '0';
                const pitch = Math.min(31, (150 * f.k) / plan.drops[who].count);
                const to = { x: f.x + 85 * f.k + (k - (plan.drops[who].count - 1) / 2) * pitch, y: 264 - 58 * f.k };
                audio.sfx('tip', { step: k + 1 });
                await toss(ctx, root, cargoSvg(plan.drops[who].cargo), from, to, { size: slot, endSize: Math.min(32, pitch + 4), duration: 620 * quick, lift: 34 });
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
      const heart = box(root, { x: f.x + 116 * f.k, y: 128, w: 34, h: 34 }, '', stickerSvg('heart'));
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

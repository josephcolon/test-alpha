/**
 * Dump it (player two track, delight: nothing to get right). Make a hill:
 *   dig    the digger scoops dirt into the truck, scoop by scoop
 *   drive  off to an empty place
 *   tip    every tap tips the bed a little further and the dirt tumbles out
 *   shape  the spade pats the heap into a hill (another kind every time)
 *   grow   from level 4 on: seeds, and water from the can, till it blooms
 *   top    pick what stands on it
 * Then a friend comes to see. The hill stays beside the road on the board
 * (the director decides where: see placeDecor in src/game/star.ts).
 */
import { audio } from '../../audio';
import { animate, EASE, EASE_OUT, motion } from '../../core/anim';
import { fabric, piece } from '../../core/creations';
import { el, sprite, U } from '../../core/dom';
import { bounce, popIn, popOut } from '../../ui/fx';
import { canSvg, clearingSvg, DIGGER, DIGGER_ARM, diggerArmSvg, diggerSvg, dirtPileSvg, dropSvg, friendSvg, HILL_PLACES, hillSvg, inEarth, spadeSvg, topperSvg, tuftSvg } from '../draw-two';
import { DUMP_HINGE, DUMP_REAR, dirtClumpSvg, dumpLip, dumpOutcome, HILL_GROWTH, LOAD_LEFT, TIPS } from '../draw-jojo-b';
import { fitParts, makePart, workAll } from '../hands';
import { box, PLAY, type ActivityDef, type Point } from '../kit';
import { BLOOM_DYES, EARTH_DYE, EARTH_SHELF, FRIENDS, HILL_SHELF, planToppers, scoopsFor, TOPPER_PLACES, TOPPER_SHELF, type Topper } from '../plan-two';
import { project } from '../project';
import { driveStep, gift, glad, glide, Line, makeWorld, sided, sideSign, stageTruck, stepAside, tapTool, toss } from '../two';

const SCALE = 2.1;
const GROUND_Y = 352;
/** The truck beside the digger. */
const SMALL = 1.4 / SCALE;
const DIG_X = 140;
/** The heap where it falls, and the hill it becomes. */
const HEAP = { x: 142, w: 176, h: 114 };
const HILL = { x: 136, w: 226, h: 147 };
const TOP = 66;
const PATS = 4;

const def: ActivityDef = {
  id: 'dump-it',
  track: 'p2',
  kind: 'delight',

  async run(ctx) {
    const { root, scope, rng } = ctx;
    const form = ctx.draw(ctx.supplies(HILL_SHELF));
    const toppers = planToppers(rng, ctx.supplies(TOPPER_SHELF));
    const earth = rng.pick(ctx.supplies(EARTH_SHELF));
    const bloom = rng.pick(BLOOM_DYES);
    const growing = ctx.level >= 4;
    const second = ctx.level >= 5 ? friendSvg(rng.pick(FRIENDS)) : null;
    /** Soil, sand, snow ...: every drawing with earth in it goes through here. */
    const made = (markup: string): string => inEarth(markup, earth);
    const friend = friendSvg(rng.pick(FRIENDS));
    const scoops = scoopsFor(ctx.level);
    const world = makeWorld(ctx, 900);
    const back = stepAside(ctx);
    gift(ctx, () => made(dirtClumpSvg(1)));

    /* ---------- The truck: big for the tipping, smaller beside the digger ---------- */
    const x = PLAY.x + PLAY.w - 120 * SCALE - 4;
    const truck = stageTruck(ctx, root, { x, groundY: GROUND_Y, scale: SCALE, dump: true });
    const { body } = truck;
    truck.el.style.transformOrigin = '50% 92%';
    truck.el.style.transform = `translate(${U(384 + 84 - (x + 126))}, 0) scale(${SMALL})`;
    const bed = body.querySelector<SVGGElement>('.rh-bed');
    const load = body.querySelector<SVGGElement>('.rh-load');
    if (load) load.innerHTML = made(load.innerHTML);
    if (bed) {
      bed.style.transformBox = 'view-box';
      bed.style.transformOrigin = `${DUMP_HINGE.x}px ${DUMP_HINGE.y}px`;
    }
    const loadAt = (px: number, py: number): void => {
      if (!load) return;
      load.style.transformBox = 'view-box';
      load.style.transformOrigin = `${px}px ${py}px`;
    };
    // The bed fills from its floor up.
    loadAt(32, 46);
    if (load) load.style.transform = 'scale(0)';

    const pile = box(root, { x: 268, y: GROUND_Y - 82, w: 118, h: 86 }, '', made(dirtPileSvg()));
    ctx.somethingNew(EARTH_SHELF, earth, pile);
    pile.style.transformOrigin = '50% 95%';
    const digger = box(root, { x: DIG_X, y: GROUND_Y - 106, w: DIGGER.w, h: DIGGER.h }, '', diggerSvg());
    const pin = { x: DIG_X + DIGGER.pin.x, y: GROUND_Y - 106 + DIGGER.pin.y };
    const arm = box(root, { x: pin.x - DIGGER_ARM.pin.x, y: pin.y - DIGGER_ARM.pin.y, w: DIGGER_ARM.w, h: DIGGER_ARM.h }, 'two-arm', made(diggerArmSvg()));
    const REST = -24;
    const DOWN = 4;
    const HIGH = -34;
    arm.style.transform = `rotate(${REST}deg)`;
    const swing = (to: number, ms: number): Promise<void> => {
      const from = Number(arm.dataset.at ?? REST);
      arm.dataset.at = String(to);
      return animate(arm, [{ transform: `rotate(${from}deg)` }, { transform: `rotate(${to}deg)` }], { duration: motion.reduced ? 160 : ms, easing: EASE }, scope);
    };

    /** What stands on the hill, in the order of its places (yard.ts draws it the same way). */
    const onTop: Topper[] = [];
    let heap: HTMLElement | null = null;
    let hill: HTMLElement | null = null;
    const tufts: HTMLElement[] = [];

    await project(ctx, [
      {
        id: 'dig',
        caption: 'dump_it_dig',
        icon: made(dirtPileSvg()),
        async run() {
          const line = new Line(scope);
          const pad = tapTool(ctx, root, {
            rect: { x: DIG_X, y: 214, w: 250, h: 150 },
            taps: scoops,
            cls: 'two-pad',
            aim: () => ({ x: 326, y: 300 }),
            onTap(n) {
              line.add(async (q) => {
                await swing(DOWN, 320 * q);
                audio.sfx('sand');
                arm.classList.add('is-full');
                void animate(pile, [{ transform: `scale(${1 - ((n - 1) / scoops) * 0.62})` }, { transform: `scale(${1 - (n / scoops) * 0.62})` }], { duration: 300 }, scope);
                await scope.wait(140 * q);
                await swing(HIGH, 460 * q);
                arm.classList.remove('is-full');
                const a = (HIGH * Math.PI) / 180;
                const mouth = { x: pin.x + 152 * Math.cos(a) + 30, y: pin.y + 152 * Math.sin(a) + 24 };
                const drops = Array.from({ length: motion.reduced ? 1 : 3 }, (_, i) =>
                  scope.wait(i * 60).then(() => toss(ctx, root, made(dirtClumpSvg(i)), mouth, { x: 420 + i * 12, y: 276 }, { size: 26, duration: 380, lift: 6 })).then((c) => c.remove()),
                );
                await Promise.all(drops);
                audio.sfx('flump');
                if (load) void animate(load, [{ transform: `scale(${(n - 1) / scoops})` }, { transform: `scale(${n / scoops})` }], { duration: 320, easing: EASE_OUT }, scope);
                ctx.count(n, body);
              });
            },
          });
          await workAll(ctx, [pad]);
          pad.el.remove();
          await line.done();
          await swing(REST, 420);
          await scope.wait(200);
        },
      },
      {
        id: 'drive',
        caption: 'tap_to_drive',
        icon: '<svg viewBox="0 0 60 60"><path d="M6 24H30V13L55 30L30 47V36H6Z" fill="#52ace6" stroke="#52ace6" stroke-width="5" stroke-linejoin="round"/></svg>',
        async run() {
          for (const node of [pile, digger, arm]) void animate(node, [{ opacity: 1 }, { opacity: 0 }], { duration: 420 }, scope).then(() => node.remove());
          world.place({ x: -210, y: 0, w: 994, h: 400 }, clearingSvg());
          await Promise.all([world.show(), glide(truck.el, 0, 0, 1, 760, scope, EASE)]);
          await driveStep(ctx, { world, truck: truck.el, body, tap: { x: x - 4, y: 190, w: 256, h: 174 }, stretches: 2, exhaust: { x: x + 8, y: 330 } });
        },
      },
      {
        id: 'tip',
        caption: 'act_dump_it',
        icon: made(dirtClumpSvg(0)),
        async run() {
          loadAt(DUMP_REAR.x + 4, DUMP_REAR.y + 4);
          heap = box(root, { x: HEAP.x, y: GROUND_Y + 4 - HEAP.h, w: HEAP.w, h: HEAP.h }, 'two-hill', made(hillSvg('lumpy')));
          heap.style.transformOrigin = '50% 95%';
          heap.style.transform = 'scale(0)';
          // The truck stands in front of the hill's foot.
          root.append(truck.el);
          const h = heap;
          const lip = (deg: number): Point => {
            const p = dumpLip(deg);
            return { x: truck.rect.x + p.x * SCALE, y: truck.rect.y + p.y * SCALE };
          };
          const spill = (deg: number, grown: number): Promise<unknown> => {
            const from = lip(deg);
            return Promise.all(
              Array.from({ length: motion.reduced ? 1 : 3 }, (_, i) => {
                const size = 26 + rng.int(0, 10);
                const c = sprite(made(dirtClumpSvg(rng.int(0, 3))), size, size * 0.84, 0.5, 0.5);
                c.style.opacity = '0';
                root.append(c);
                const to = { x: HEAP.x + HEAP.w * (0.4 + rng.next() * 0.2), y: GROUND_Y - HEAP.h * 0.66 * grown };
                const mid = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - 16 };
                const t = (p: Point, s: number): string => `translate(${U(p.x)}, ${U(p.y)}) scale(${s})`;
                return animate(
                  c,
                  [
                    { transform: t(from, 0.55), opacity: 0 },
                    { transform: t(mid, 1), opacity: 1, offset: 0.4 },
                    { transform: t(to, 0.9), opacity: 1, offset: 0.85 },
                    { transform: t(to, 0.8), opacity: 0 },
                  ],
                  { duration: 700, delay: i * 120, easing: EASE },
                  scope,
                ).then(() => c.remove());
              }),
            );
          };
          let angle = 0;
          const line = new Line(scope);
          const pad = tapTool(ctx, root, {
            rect: { x: PLAY.x, y: 150, w: PLAY.w, h: 214 },
            taps: TIPS.length,
            cls: 'two-pad',
            aim: () => ({ x: truck.rect.x + 36 * SCALE, y: truck.rect.y + 42 * SCALE }),
            onTap(n) {
              line.add(async (q) => {
                const k = n - 1;
                audio.sfx('tip', { step: n });
                if (bed) void animate(bed, [{ transform: `rotate(${angle}deg)` }, { transform: `rotate(${TIPS[k]}deg)` }], { duration: 640 * q, easing: EASE }, scope);
                angle = TIPS[k];
                if (load) {
                  const was = k ? LOAD_LEFT[k - 1] : 1;
                  void animate(load, [{ transform: `scale(${was})`, opacity: 1 }, { transform: `scale(${Math.max(LOAD_LEFT[k], 0.12)})`, opacity: LOAD_LEFT[k] > 0 ? 1 : 0 }], { duration: 760 * q, delay: 200 * q }, scope);
                }
                await scope.wait(280 * q);
                const falling = spill(angle, HILL_GROWTH[k]);
                await scope.wait(420 * q);
                audio.sfx('flump');
                void animate(h, [{ transform: `scale(${k ? HILL_GROWTH[k - 1] : 0})` }, { transform: `scale(${HILL_GROWTH[k]})` }], { duration: 520, easing: EASE_OUT }, scope);
                await falling;
              });
            },
          });
          await workAll(ctx, [pad]);
          pad.el.remove();
          await line.done();
          if (bed) await animate(bed, [{ transform: `rotate(${angle}deg)` }, { transform: 'rotate(0deg)' }], { duration: 800, easing: EASE }, scope);
        },
      },
      {
        id: 'shape',
        caption: 'dump_it_shape',
        icon: spadeSvg(),
        async run() {
          // The truck has done its job and rolls away; the heap has the place to itself.
          body.classList.add('is-rolling');
          audio.sfx('go');
          void animate(truck.el, [{ transform: 'translateX(0)', opacity: 1 }, { transform: `translateX(${U(150)})`, opacity: 0 }], { duration: 900, easing: EASE }, scope).then(() => truck.el.remove());
          const at = sided(ctx, { x: HILL.x, y: GROUND_Y + 6 - HILL.h, w: HILL.w, h: HILL.h });
          const old = heap;
          if (old) {
            const to = at.x + at.w / 2 - (HEAP.x + HEAP.w / 2);
            await glide(old, to, 0, HILL.w / HEAP.w, 620, scope, EASE);
          }
          hill = box(root, at, 'two-hill', made(hillSvg(form)));
          const h = hill;
          h.style.transformOrigin = '50% 95%';
          h.style.opacity = '0';
          const spade = box(root, { x: at.x + at.w / 2 - 28, y: at.y - 46, w: 56, h: 84 }, '', spadeSvg());
          void popIn(spade, scope, 360);
          const spots = [[-66, 26], [60, 22], [0, 0], [0, 4]];
          const pad = tapTool(ctx, root, {
            rect: { x: at.x, y: 176, w: at.w, h: 188 },
            taps: PATS,
            cls: 'two-pad',
            slide: 60,
            onTap(n) {
              const [dx, dy] = spots[(n - 1) % spots.length];
              void glide(spade, dx, dy + 12, 1, 200, scope).then(() => glide(spade, dx, dy - 16, 1, 260, scope));
              scope.after(180, () => {
                audio.sfx('flump', { gain: 0.8 });
                // Each pat it looks a little more like what it is going to be.
                void animate(h, [{ opacity: (n - 1) / PATS }, { opacity: n / PATS }], { duration: 360 }, scope);
                if (old && n === PATS) void animate(old, [{ opacity: 1 }, { opacity: 0 }], { duration: 420, delay: 200 }, scope).then(() => old.remove());
                if (!motion.reduced) for (const m of [h.firstElementChild, old?.firstElementChild]) if (m) void animate(m, [{ transform: 'scale(1, 1)' }, { transform: 'scale(1.04, 0.95)', offset: 0.4 }, { transform: 'scale(1, 1)' }], { duration: 380, easing: EASE, hold: false }, scope);
              }, 'anim');
            },
          });
          await workAll(ctx, [pad]);
          pad.el.remove();
          ctx.sparkles({ x: at.x + at.w / 2, y: at.y + 30 }, 5);
          await popOut(spade, scope);
          spade.remove();
        },
      },
      ...(growing
        ? [
            {
              id: 'grow',
              caption: 'act_dump_it_grow',
              icon: canSvg(),
              async run() {
                const at = sided(ctx, { x: HILL.x, y: GROUND_Y + 6 - HILL.h, w: HILL.w, h: HILL.h });
                const can = box(root, { x: at.x + at.w - 30, y: at.y - 34, w: 90, h: 70 }, '', canSvg());
                can.style.transformOrigin = '70% 60%';
                void popIn(can.firstElementChild as SVGElement, scope, 420);
                const xs = [0.86, 0.62, 0.38, 0.14];
                const pad = tapTool(ctx, root, {
                  rect: { x: at.x, y: 176, w: at.w, h: 188 },
                  taps: xs.length,
                  cls: 'two-pad',
                  slide: 60,
                  aim: () => ({ x: at.x + at.w / 2, y: at.y + at.h - 30 }),
                  onTap(n) {
                    const x = at.x + at.w * xs[n - 1];
                    audio.sfx('splash', { gain: 0.5 });
                    void glide(can, x + 26 - (at.x + at.w - 30), 26, 1, 380, scope, EASE);
                    for (let i = 0; i < (motion.reduced ? 1 : 3); i += 1) {
                      const d = sprite(dropSvg(), 11, 14, 0.5, 0.5);
                      d.style.opacity = '0';
                      root.append(d);
                      const t = (y: number): string => `translate(${U(x + 20 - i * 9)}, ${U(y)})`;
                      void animate(d, [{ transform: t(at.y + 40), opacity: 0 }, { transform: t(at.y + 60), opacity: 1, offset: 0.3 }, { transform: t(at.y + at.h - 26), opacity: 0 }], { duration: 640, delay: 240 + i * 110, easing: EASE }, scope).then(() => d.remove());
                    }
                    scope.after(620, () => {
                      const tuft = box(root, { x: x - 21, y: at.y + at.h - 44 - (n % 2) * 5, w: 42, h: 42 }, '', tuftSvg(bloom));
                      tufts.push(tuft);
                      tuft.style.transformOrigin = '50% 95%';
                      audio.sfx('pop', { step: n });
                      void animate(tuft, motion.reduced ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: 'scale(0.1)' }, { transform: 'scale(1.1)', offset: 0.7 }, { transform: 'scale(1)' }], { duration: 560, easing: EASE_OUT }, scope);
                    }, 'anim');
                  },
                });
                await workAll(ctx, [pad]);
                pad.el.remove();
                await scope.wait(1200);
                await popOut(can, scope);
                can.remove();
              },
            },
          ]
        : []),
      {
        id: 'top',
        caption: 'dump_it_top',
        icon: topperSvg(toppers[0]),
        async run() {
          const at = sided(ctx, { x: HILL.x, y: GROUND_Y + 6 - HILL.h, w: HILL.w, h: HILL.h });
          const k = HILL.w / 200;
          // The first goes on the very top, the next ones beside it.
          const order = [1, 0, 2].slice(0, TOPPER_PLACES);
          let used = 0;
          const nextPlace = () => {
            const [px, py] = HILL_PLACES[form][order[Math.min(used, order.length - 1)]];
            used += 1;
            return { x: at.x + px * k - TOP / 2, y: at.y + py * k + 4 - (TOP * 56) / 60, w: TOP, h: TOP };
          };
          const parts = toppers.map((t, i) => {
            const r = sided(ctx, { x: 380 + (i % 2) * 104, y: 134 + Math.floor(i / 2) * 104, w: 84, h: 84 });
            return makePart(root, { rect: r, to: nextPlace, markup: topperSvg(t) });
          });
          for (const p of parts) void popIn(p.el.firstElementChild as HTMLElement, scope, 420);
          await fitParts(ctx, parts, {
            need: TOPPER_PLACES,
            // The hill is full: the one left over is not on offer any more.
            onFit: (p, n) => {
              ctx.somethingNew(TOPPER_SHELF, toppers[parts.indexOf(p)], p.el);
              onTop.push(toppers[parts.indexOf(p)]);
              n === TOPPER_PLACES && parts.forEach((p) => p.el.dataset.done !== 'true' && (p.el.dataset.used = 'true'));
            },
          });
          for (const p of parts) {
            if (p.el.dataset.done === 'true') p.el.classList.add('is-turning');
            else void animate(p.el, [{ opacity: 1 }, { opacity: 0 }], { duration: 320 }, scope).then(() => p.el.remove());
          }
        },
      },
    ]);

    // Somebody comes to look, and is delighted.
    const side = sideSign(ctx);
    const seat = sided(ctx, { x: 404, y: GROUND_Y - 116, w: 100, h: 120 });
    const who = box(root, seat);
    const inner = el('div', { class: 'two-fill' });
    inner.innerHTML = friend;
    who.append(inner);
    audio.sfx('pop');
    await animate(who, motion.reduced ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: `translateX(${U(90 * side)})` }, { opacity: 1, transform: 'translateX(0)' }], { duration: 620, easing: EASE_OUT }, scope);
    audio.sfx('sparkle');
    ctx.sparkles({ x: seat.x + 50, y: seat.y }, 6);
    const shown = hill as HTMLElement | null;
    if (second) {
      // And another, from round the other side of the first.
      const at2 = sided(ctx, { x: 490, y: GROUND_Y - 102, w: 76, h: 91 });
      const two = box(root, at2, '', second);
      void animate(two, [{ opacity: 0 }, { opacity: 1 }], { duration: 500 }, scope).then(() => glad(two, scope, 2));
    }
    await Promise.all([...tufts.map((t) => bounce(t, scope, 0.6)), glad(inner, scope, 3), shown?.firstElementChild ? bounce(shown.firstElementChild, scope, 0.3) : null]);
    await back();
    await scope.wait(500);
    return { ...dumpOutcome(), creations: { home: [{ id: 'hill', by: 'p2', ...piece(form, fabric(EARTH_DYE[earth]), growing ? { kind: 'ribbon', color: bloom } : undefined) }, ...onTop.slice(0, TOPPER_PLACES).map((t, i) => ({ id: `hill.${i + 1}`, by: 'p2' as const, ...piece(t, fabric('green')) }))] } };
  },
};

export default def;

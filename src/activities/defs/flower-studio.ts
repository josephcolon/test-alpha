/**
 * Flower studio (player one track, delight, on the farm).
 *   plant    seeds from a packet into every pot
 *   water    each drink makes a plant grow: a sprout, a bud, a flower; then
 *            one after the other is picked and counted
 *   arrange  first the shape (bouquet, basket, ring ...), then every flower
 *            exactly where she likes it
 *   buds     (from level 4) a little rain opens the buds in between
 *   wrap     paper and ribbon
 *   give     to the teammate, a storybook friend or an animal
 * The bunch is kept and stands on the lawn at home.
 */
import { baseGown, clothSampleSvg, friendSvg } from '../../art';
import { audio } from '../../audio';
import { animate, EASE, EASE_OUT, motion } from '../../core/anim';
import { fabric, piece, safeFabric } from '../../core/creations';
import { el, U } from '../../core/dom';
import { COLOURS, PATTERNS_SHELF, TEXTURES_SHELF } from '../../core/supplies';
import type { Fabric } from '../../core/types';
import { sideOf } from '../../state';
import { characterSvg } from '../../ui/character';
import { popIn } from '../../ui/fx';
import {
  backLayer, budSpots, budSvg, sprayerSvg, BLOOM_GAP, BLOOM_LEAST, bloomArea, bloomsLayer, bloomSvg, bunchPieces, bunchSvg, canSvg, dropsSvg, FILLERS, FLOWERS, formCardSvg, FORMS, frontLayer, gardenSvg, GROWN, layerSvg,
  niceSpots, pickedTray, plainBunch, planReceivers, plantSvg, potSvg, POTS, RECEIVERS, roomFor, safeGarden, seedPackets, seedSvg, spoolSvg, stemsLayer, trugSvg, wrapParts, type Bloom, type BunchLook, type FormId, type Receiver,
} from '../draw-flower-studio';
import { critterSvg, type CritterId } from '../draw-room-maker';
import { makeRegion, makeSwatch, tapButton, workAll, type Handy } from '../hands';
import { box, PLAY, progressed, row, type ActivityDef, type ActivityOutcome } from '../kit';
import { chooseCard, fadeOut, fillAll, hop, makeSweep, openRoom, paintTable, picAt, picture, placeTable, STEPS } from '../makeover';
import { boltsFor, clothBolts } from '../makeover-plan';
import { project, type Step } from '../project';
import { handOver, mx } from '../studio';

const PEOPLE = ['royal', 'garden', 'moon', 'sea'] as const;
/** The storybook friends come in their favourite colours. */
const DRESS = { royal: ['purple', 'gold'], garden: ['aqua', 'yellow'], moon: ['blue', 'pink'], sea: ['orange', 'yellow'] } as const;
function friendIn(id: (typeof PEOPLE)[number]): string {
  const cut = baseGown(id);
  const [main, second] = DRESS[id];
  const cloth = fabric(main, { accent: second, pattern: 'dots' });
  return friendSvg(id, { bodice: piece(cut, fabric(main)), sleeves: piece(cut, fabric(second)), skirt: piece(cut, cloth), head: { kind: 'none', color: second } });
}
const receiverSvg = (r: Receiver): string => (r === 'truck' ? characterSvg('p2') : (PEOPLE as readonly string[]).includes(r) ? friendIn(r as (typeof PEOPLE)[number]) : critterSvg(r as CritterId));
/** Pots stand with their rim here (units of the field); a plant's box is 100 x 200. */
const POT_Y = 112;

const def: ActivityDef = {
  id: 'flower-studio',
  track: 'p1',
  kind: 'delight',
  places: ['farm'],
  favourite: true,

  async run(ctx): Promise<ActivityOutcome> {
    const { root, scope, rng, level } = ctx;
    openRoom(ctx, gardenSvg(sideOf('p1') === 'right'));
    const packets = seedPackets(rng, ctx.draw(ctx.supplies(FLOWERS)), ctx.supplies(FLOWERS), ctx.supplies(COLOURS));
    const inReach = ctx.supplies(FORMS);
    const first = ctx.draw(inReach);
    const newest = inReach[inReach.length - 1];
    const forms: FormId[] = rng.shuffle([...new Set([first, newest, ...rng.shuffle(inReach)])].slice(0, 3));
    const papers = clothBolts(rng, { colours: ctx.supplies(COLOURS), patterns: ctx.supplies(PATTERNS_SHELF), textures: ctx.supplies(TEXTURES_SHELF) }, boltsFor(level));
    const receivers = planReceivers(rng, ctx.draw(ctx.supplies(RECEIVERS)), ctx.supplies(RECEIVERS));
    const fillers = ctx.supplies(FILLERS);
    const count = POTS[level];

    const grown: Bloom[] = [];
    let look: BunchLook = plainBunch(forms[0]);
    let to: Receiver = receivers[0];

    /* The pots stand on the bench until everything is picked. */
    const spots = row(PLAY, count, 88, count > 3 ? 18 : 40, POT_Y, 200);
    let pots: Array<{ el: HTMLElement; plant: HTMLElement }> = [];
    const setPots = (stage: number): void => {
      pots = spots.map((r, i) => {
        const pot = box(root, { x: r.x + r.w / 2 - 50, y: r.y, w: 100, h: 200 }, 'mk-pot', potSvg(i));
        const plant = el('div', { class: 'mk-layer mk-plant' });
        if (grown[i]) plant.innerHTML = plantSvg(grown[i], stage);
        pot.append(plant);
        return { el: pot, plant };
      });
    };
    const grow = (i: number, stage: number): void => {
      pots[i].plant.innerHTML = plantSvg(grown[i], stage);
      // It stretches up out of the pot.
      if (!motion.reduced) void animate(pots[i].plant, [{ transform: 'scale(0.8, 0.62)' }, { transform: 'scale(0.98, 1.05)', offset: 0.7 }, { transform: 'scale(1, 1)' }], { duration: 560, easing: EASE_OUT }, scope);
    };

    let bunch: ReturnType<typeof picture<'back' | 'stems' | 'blooms' | 'front'>> | null = null;
    const draw = (): void => {
      bunch?.set('back', layerSvg(backLayer(look)));
      bunch?.set('stems', layerSvg(stemsLayer(look)));
      bunch?.set('blooms', layerSvg(bloomsLayer(look)));
      bunch?.set('front', layerSvg(frontLayer(look)));
    };
    const openBunch = (): void => {
      bunch = picture(ctx, picAt(ctx), ['back', 'stems', 'blooms', 'front'], 'mk-bunch');
      draw();
    };

    const waterable = (i: number, can: HTMLElement): Handy => {
      const r = spots[i];
      const button = tapButton(root, { x: r.x, y: 150, w: 88, h: 154 }, 'tool', 'mk-part');
      const total = count > 3 ? 2 : 3;
      let done = 0;
      const hold = (x: number, y: number): string => `translate(${U(x)}, ${U(y)})`;
      const over = { x: r.x + 34, y: POT_Y + 14 };
      return {
        el: button,
        total,
        get count() {
          return done;
        },
        step(_, dragged) {
          if (done >= total) return false;
          done += 1;
          button.dataset.count = String(done);
          progressed(ctx);
          audio.sfx('flower-studio.water', { step: done + i });
          const from = can.style.transform || hold(over.x, over.y);
          can.style.transform = hold(over.x, over.y);
          if (!dragged && !motion.reduced && from !== can.style.transform) void animate(can, [{ transform: from }, { transform: hold(over.x, over.y) }], { duration: 240 }, scope);
          const pour = can.querySelector<HTMLElement>('.mk-pour');
          if (pour) void animate(pour, [{ opacity: 0, transform: 'translateY(0)' }, { opacity: 1, transform: `translateY(${U(6)})`, offset: 0.3 }, { opacity: 0, transform: `translateY(${U(26)})` }], { duration: 560 }, scope);
          const tip = can.querySelector<HTMLElement>('.mk-can');
          if (tip && !motion.reduced) void animate(tip, [{ transform: 'rotate(0deg)' }, { transform: 'rotate(-22deg)', offset: 0.35 }, { transform: 'rotate(0deg)' }], { duration: 580 }, scope);
          grow(i, done + GROWN - total);
          if (done === total) {
            button.dataset.done = 'true';
            const c = ctx.centreOf(button);
            ctx.sparkles({ x: c.x, y: c.y - 40 }, 4);
          }
          return true;
        },
        hold(on) {
          button.classList.toggle('is-held', on);
        },
        drag(p) {
          can.style.transform = hold(p.x - 12, p.y - 56);
        },
      };
    };

    const steps: Step[] = [
      {
        id: 'plant',
        caption: 'act_flower_studio_plant',
        icon: seedSvg(packets[0]),
        help: handOver(ctx, packets.map(seedSvg)),
        async run() {
          setPots(0);
          pots.forEach((p, i) => void popIn(p.el, scope, 360 + i * 40));
          const swatches = row(PLAY, packets.length, 80, 20, 118, 80).map((r, i) => {
            const b = makeSwatch(root, r, seedSvg(packets[i]), 'mk-swatch');
            ctx.somethingNew(FLOWERS, packets[i].what as (typeof FLOWERS.items)[number]['id'], b);
            return { el: b, value: packets[i] };
          });
          const regions = spots.map((r, i) => {
            const b = makeRegion(root, { x: r.x, y: 220, w: 88, h: 94 }, 'mk-part');
            return {
              el: b,
              paint(v: Bloom) {
                grown[i] = v;
                pots[i].plant.innerHTML = plantSvg(v, 0);
                if (!motion.reduced) void animate(pots[i].plant, [{ transform: `translateY(${U(-26)})` }, { transform: 'none' }], { duration: 380, easing: EASE }, scope);
              },
            };
          });
          await fillAll(ctx, { swatches, regions, sound: 'seat' });
          for (const r of regions) r.el.remove();
          await fadeOut(ctx, swatches.map((s) => s.el));
        },
      },
      {
        id: 'water',
        caption: 'act_flower_studio_water',
        icon: canSvg(),
        async run() {
          const can = el('div', { class: 'mk-tool' });
          can.style.width = U(80);
          can.style.height = U(62);
          can.style.zIndex = '4';
          const body = el('div', { class: 'mk-can' });
          body.innerHTML = canSvg();
          const pour = el('div', { class: 'mk-pour' });
          pour.style.cssText = `position:absolute;left:${U(-8)};top:${U(22)};width:${U(34)};height:${U(51)};opacity:0`;
          pour.innerHTML = dropsSvg();
          can.append(pour, body);
          can.style.transform = `translate(${U(spots[0].x + 34)}, ${U(POT_Y + 14)})`;
          const plants = spots.map((_, i) => waterable(i, can));
          root.append(can);
          void popIn(body, scope);
          await workAll(ctx, plants);
          for (const p of plants) p.el.remove();
          await fadeOut(ctx, [can]);
          // In full flower: into the basket with them.
          ctx.caption('act_flower_studio_pick');
          const trugAt = mx(ctx, { x: 26, y: 140, w: 84, h: 84 });
          const trug = box(root, trugAt, 'mk-trug', trugSvg());
          void popIn(trug, scope);
          let picked = 0;
          const blooms = spots.map((r, i): Handy => {
            const button = tapButton(root, { x: r.x, y: 118, w: 88, h: 110 }, 'tool', 'mk-part');
            let done = 0;
            return {
              el: button,
              total: 1,
              get count() {
                return done;
              },
              step() {
                if (done) return false;
                done = 1;
                picked += 1;
                button.dataset.done = 'true';
                progressed(ctx);
                audio.sfx('flower-studio.pick', { step: picked });
                ctx.count(picked, button);
                pots[i].plant.innerHTML = plantSvg(grown[i], 1);
                const from = { x: r.x + r.w / 2 - 38, y: POT_Y + 10 };
                const flower = box(root, { ...from, w: 76, h: 76 }, 'mk-picked', bloomSvg(grown[i]));
                const dx = trugAt.x + 14 + ((picked - 1) % 3) * 14 - from.x;
                const dy = trugAt.y - 14 + (picked % 2) * 8 - from.y;
                void animate(flower, motion.reduced ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: 'translate(0, 0) scale(1)' }, { transform: `translate(${U(dx * 0.4)}, ${U(-26)}) scale(1.05)`, offset: 0.4 }, { transform: `translate(${U(dx)}, ${U(dy)}) scale(0.5)` }], { duration: 640 }, scope).then(() => {
                  flower.remove();
                  const lies = el('div', { class: 'mk-spot' });
                  lies.style.cssText = `left:${U(6 + ((picked - 1) % 4) * 16)};top:${U(8)};width:${U(38)};height:${U(38)};z-index:-1`;
                  lies.innerHTML = bloomSvg(grown[i]);
                  trug.append(lies);
                });
                return true;
              },
              hold() {},
            };
          });
          await workAll(ctx, blooms);
          for (const b of blooms) b.el.remove();
          await scope.wait(500);
          await fadeOut(ctx, [trug, ...pots.map((p) => p.el)]);
        },
      },
      {
        id: 'arrange',
        caption: 'act_flower_studio_form',
        icon: bloomSvg(packets[0]),
        help: handOver(ctx, packets.map(bloomSvg)),
        async run() {
          const tray = pickedTray(grown, fillers);
          const i = await chooseCard(ctx, forms.map((f) => formCardSvg(f, tray)), 140, (cards) => cards.forEach((c, k) => void ctx.somethingNew(FORMS, forms[k], c)));
          look = plainBunch(forms[i]);
          openBunch();
          if (bunch) void popIn(bunch.el, scope);
          ctx.caption('act_flower_studio_arrange');
          await placeTable<Bloom>(ctx, {
            items: tray,
            art: bloomSvg,
            shown: (b, on) => void (fillers.includes(b.what as (typeof fillers)[number]) && ctx.somethingNew(FILLERS, b.what as (typeof fillers)[number], on)),
            area: bloomArea(look.form),
            gap: BLOOM_GAP,
            least: BLOOM_LEAST[level],
            // From the fourth level some places stay free for the buds.
            most: roomFor(look.form) - (level >= 4 ? 2 : 0),
            nice: niceSpots(look.form),
            things: look.blooms,
            draw,
          });
        },
      },
      ...(level >= 4
        ? [{
            id: 'buds',
            caption: 'act_flower_studio_buds',
            icon: sprayerSvg(),
            help: handOver(ctx, [dropsSvg(), dropsSvg(), dropsSvg()]),
            async run() {
              const kinds = pickedTray(grown, fillers);
              const buds = budSpots(look).map((at, i) => ({ at, what: kinds[(i * 3 + 1) % kinds.length] }));
              const pic = picAt(ctx);
              const spray = makeSweep(ctx, root, {
                rect: { x: pic.x + 4, y: pic.y, w: 227, h: 250 },
                way: 'go',
                sound: 'flower-studio.water',
                tool: sprayerSvg(),
                spots: buds.map((b) => ({ x: b.at[0] - 4, y: b.at[1], r: 22, markup: budSvg(b.what) })),
                // A little rain, and the bud is a flower.
                leave(node, i) {
                  look.blooms.push({ what: buds[i].what, at: buds[i].at });
                  node.style.opacity = '0';
                  draw();
                  ctx.sparkles({ x: pic.x + buds[i].at[0], y: pic.y + buds[i].at[1] }, 5);
                  if (bunch && !motion.reduced) void animate(bunch.layer.blooms, [{ transform: 'scale(1)' }, { transform: 'scale(1.03)', offset: 0.4 }, { transform: 'scale(1)' }], { duration: 420, easing: EASE_OUT }, scope);
                },
              });
              await workAll(ctx, [spray]);
              spray.el.remove();
              await scope.wait(400);
            },
          } satisfies Step]
        : []),
      {
        id: 'wrap',
        caption: 'act_flower_studio_wrap',
        icon: spoolSvg(fabric('purple')),
        help: handOver(ctx, papers.slice(0, 4).map(clothSampleSvg)),
        run() {
          const at = wrapParts(look.form);
          return paintTable<Fabric>(ctx, {
            items: papers,
            art: clothSampleSvg,
            shown: (f, on) => void (ctx.somethingNew(PATTERNS_SHELF, f.pattern, on) || ctx.somethingNew(TEXTURES_SHELF, f.texture, on) || ctx.somethingNew(COLOURS, f.color, on)),
            sound: 'rustle',
            parts: (['wrap', 'ribbon'] as const).map((id) => ({
              id,
              at: at[id],
              apply(f: Fabric) {
                look[id] = f;
                draw();
              },
            })),
          });
        },
      },
      {
        id: 'give',
        caption: 'act_flower_studio_give',
        icon: receiverSvg(receivers[0]),
        async run() {
          if (bunch) await animate(bunch.el, [{ opacity: 1 }, { opacity: 0 }], { duration: 260 }, scope);
          const i = await chooseCard(ctx, receivers.map(receiverSvg), 160, (cards) => cards.forEach((c, k) => void ctx.somethingNew(RECEIVERS, receivers[k], c)));
          to = receivers[i];
        },
      },
    ];

    await project(ctx, steps, {
      strip: mx(ctx, STEPS),
      draft: {
        save: () => ({ grown, look }),
        load(data, done) {
          const was = safeGarden(data, safeFabric);
          if (!was || (done < 2 && was.grown.length !== count)) return false;
          grown.push(...was.grown);
          look = was.look;
          if (done < 2) setPots(0);
          if (done >= 3) openBunch();
          return true;
        },
      },
    });

    const creations = { home: bunchPieces(look) };
    ctx.keep(creations);
    /* The surprise: a friend, and flowers that come sailing over. */
    ctx.caption('act_flower_studio_thanks');
    void fadeOut(ctx, [root.querySelector<HTMLElement>('.act-steps')]);
    (bunch as ReturnType<typeof picture> | null)?.el.remove();
    const person = (PEOPLE as readonly string[]).includes(to);
    const size = to === 'truck' ? { x: 392, y: 178, w: 170, h: 170 } : person ? { x: 386, y: 112, w: 192, h: 252 } : { x: 396, y: 132, w: 160, h: 226 };
    const friend = box(root, mx(ctx, size), 'mk-friend', receiverSvg(to));
    const gift = box(root, mx(ctx, { x: 172, y: 122, w: 216, h: 225 }), 'mk-bunch', bunchSvg(look));
    await Promise.all([popIn(friend, scope, 420), popIn(gift, scope, 420)]);
    await scope.wait(500);
    const over = (sideOf('p1') === 'right' ? -1 : 1) * 40;
    await animate(gift, motion.reduced ? [{ opacity: 1 }, { opacity: 1 }] : [{ transform: 'translate(0, 0)' }, { transform: `translate(${U(over * 0.6)}, ${U(-14)})`, offset: 0.5 }, { transform: `translate(${U(over)}, 0)` }], { duration: 600 }, scope);
    audio.sfx('sparkle');
    ctx.sparkles(ctx.centreOf(friend), 8);
    await hop(ctx, friend, 2, 14);
    await scope.wait(1100);
    return { creations };
  },
};

export default def;

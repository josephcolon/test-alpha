/**
 * Hair salon (player one track, delight, in the city).
 *   who     the unicorn or a guest sits down in the chair
 *   care    wash, brush or pick out leaves (from level 3 two of them)
 *   style   choose a hairstyle, then make it, bit by bit, on both sides
 *   colour  bottles of colour, streaks and sparkle
 *   cheeks  face paint on both cheeks (from level 4)
 *   clips   clips and flowers, exactly where she likes them
 * Then a spin in the chair and a photograph, which stands on the lawn at
 * home. When it was the unicorn, it wears the new mane on the road.
 */
import { flipAbout } from '../../art/toy';
import { audio } from '../../audio';
import { animate, EASE, EASE_OUT, motion } from '../../core/anim';
import { fabric, safeFabric } from '../../core/creations';
import { U } from '../../core/dom';
import { COLOURS, PATTERNS_SHELF } from '../../core/supplies';
import type { ManeColor } from '../../core/types';
import { sideOf, state } from '../../state';
import { characterSvg } from '../../ui/character';
import { popIn } from '../../ui/fx';
import {
  backLayer, bodyLayer, CARE_ICON, cheeksLayer, paintPotSvg, planPaints, CARES, CLIENTS, clipArea, clipSvg, CLIPS, clipsLayer, clipTray, CLIP_GAP, CLIP_LEAST, CLIP_MOST, CLIP_NICE, dab, dyeOfMane, foamSvg, frameSvg, HAIR_SPOTS, hairPieces, hairShelf,
  headSvg, itemSvg, layerSvg, leafSvg, lockSvg, maneOf, plainHair, planCare, planClients, planStyles, potionSvg, safeHair, salonSvg, SPOTS_AT, STEPS_PER_SIDE, STYLES, styleIcon, tangleSvg, TOOLS, topLayer,
  type CareId, type Clip, type HairItem, type HairLook, type StyleId,
} from '../draw-hair-salon';
import { tapButton, workAll, type Handy } from '../hands';
import { box, progressed, type ActivityDef, type ActivityOutcome } from '../kit';
import { chooseCard, fadeOut, hop, makeSweep, openRoom, paintTable, PIC, picAt, picture, placeTable, slideBy, STEPS } from '../makeover';
import { project, type Step } from '../project';
import { handOver, holdMirror, mx, twirl } from '../studio';

type Layer = 'back' | 'body' | 'cheeks' | 'left' | 'right' | 'top' | 'clips';
const CARE_CAPTION = { wash: 'act_hair_salon_wash', brush: 'act_hair_salon_brush', leaves: 'act_hair_salon_leaves' } as const;

const def: ActivityDef = {
  id: 'hair-salon',
  track: 'p1',
  kind: 'delight',
  places: ['city'],
  favourite: true,

  async run(ctx): Promise<ActivityOutcome> {
    const { root, scope, rng, level } = ctx;
    openRoom(ctx, salonSvg(sideOf('p1') === 'right'));
    const mane = ctx.req.decor.unicorn.mane ?? state.progress.creations.wardrobe.decor.mane;
    const guests = planClients(rng, ctx.draw(ctx.supplies(CLIENTS)), ctx.supplies(CLIENTS));
    const cares = planCare(rng, ctx.draw(CARES), level);
    const styles = planStyles(rng, ctx.draw(ctx.supplies(STYLES)), ctx.supplies(STYLES));
    const colours = ctx.supplies(COLOURS);
    const potions = hairShelf(rng, { colours, patterns: ctx.supplies(PATTERNS_SHELF) }, level);
    const tray = clipTray(rng, ctx.supplies(CLIPS), colours);
    const start = (i: number): HairLook => (guests[i] === 'unicorn' ? plainHair('unicorn', dyeOfMane(mane)) : plainHair(guests[i]));

    let hair = start(0);
    /** Face paint, cheek by cheek, until both have one. */
    const painted: [Clip | null, Clip | null] = [null, null];
    const paints = planPaints(rng.fork('paints'), colours);
    /** How far each side is done: 0 loose .. 3. */
    const sides = { left: 0, right: 0 };
    let happy = false;
    const pic = picAt(ctx);
    const figure = picture<Layer>(ctx, pic, ['back', 'body', 'cheeks', 'left', 'right', 'top', 'clips'], 'mk-guest');
    const draw = (...layers: Layer[]): void => {
      for (const l of layers.length ? layers : (['back', 'body', 'cheeks', 'left', 'right', 'top', 'clips'] as const)) {
        const lock = l === 'left' || l === 'right' ? lockSvg(hair.style, hair[l], sides[l]) : '';
        figure.set(l, layerSvg(l === 'back' ? backLayer(hair.who, hair.top) : l === 'body' ? bodyLayer(hair.who, happy) : l === 'cheeks' ? cheeksLayer(hair.cheeks ?? painted) : l === 'top' ? topLayer(hair.who, hair.top) : l === 'clips' ? clipsLayer(hair.clips) : l === 'left' ? lock : flipAbout(120, lock)));
      }
    };
    const smile = (on: boolean): void => {
      happy = on;
      draw('body');
    };

    /** Foam on, foam off; or knots out; or leaves out. */
    const care = async (what: CareId): Promise<void> => {
      ctx.caption(CARE_CAPTION[what]);
      const rect = { x: pic.x + 4, y: pic.y + 10, w: 227, h: 200 };
      const at = HAIR_SPOTS.slice(0, SPOTS_AT[level]).map((p) => ({ x: p.x - 4, y: p.y - 10 }));
      if (what === 'brush') {
        const sweep = makeSweep(ctx, root, { rect, way: 'go', sound: 'brush', tool: TOOLS.brush(), spots: at.map((p, i) => ({ ...p, r: 23, markup: tangleSvg(hair.top.color, i) })) });
        await workAll(ctx, [sweep]);
        sweep.el.remove();
      } else if (what === 'leaves') {
        const sweep = makeSweep(ctx, root, {
          rect, way: 'go', sound: 'rustle', tool: TOOLS.mitt(), size: 64,
          spots: at.map((p, i) => ({ ...p, r: 19, markup: leafSvg(i) })),
          // Out it comes, and it sails down to the floor.
          leave(node, i) {
            const dx = i % 2 ? 34 : -34;
            void animate(node, motion.reduced ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: 'translate(0, 0) rotate(0deg)', opacity: 1 }, { transform: `translate(${U(dx)}, ${U(-20)}) rotate(40deg)`, opacity: 1, offset: 0.3 }, { transform: `translate(${U(dx * 0.4)}, ${U(120)}) rotate(-60deg)`, opacity: 0 }], { duration: 1100, easing: EASE }, scope);
          },
        });
        await workAll(ctx, [sweep]);
        sweep.el.remove();
      } else {
        const soap = makeSweep(ctx, root, { rect, way: 'come', sound: 'hair-salon.foam', tool: TOOLS.soap(), spots: at.map((p, i) => ({ ...p, r: 33, markup: foamSvg(i) })) });
        await workAll(ctx, [soap]);
        ctx.caption('act_hair_salon_rinse');
        const shower = makeSweep(ctx, root, { rect, way: 'go', sound: 'hair-salon.rinse', tool: TOOLS.shower(), size: 92, spots: at.map((p, i) => ({ ...p, r: 33, markup: foamSvg(i) })) });
        soap.el.remove();
        await workAll(ctx, [shower]);
        shower.el.remove();
      }
      smile(true);
      await hop(ctx, figure.el, 1, 8);
      smile(false);
    };

    /** Braid (or curl, or gather) one side: every tap one bit more. */
    const doSide = (side: 'left' | 'right'): Handy => {
      const x = side === 'left' ? 4 : 143;
      const button = tapButton(root, { x: pic.x + x, y: pic.y + 60, w: 88, h: 156 }, 'tool', 'mk-part mk-sweep');
      const comb = box(button, { x: 14, y: 40, w: 56, h: 56 }, 'act-toolhold', TOOLS.comb());
      return {
        el: button,
        total: STEPS_PER_SIDE,
        get count() {
          return sides[side];
        },
        step() {
          if (sides[side] >= STEPS_PER_SIDE) return false;
          sides[side] += 1;
          const n = sides[side];
          button.dataset.count = String(n);
          progressed(ctx);
          audio.sfx('hair-salon.braid', { step: n + (side === 'right' ? 3 : 0) });
          draw(side);
          if (!motion.reduced) {
            void animate(figure.layer[side], [{ transform: 'translateY(-1.6%)' }, { transform: 'none' }], { duration: 360, easing: EASE_OUT }, scope);
            void animate(comb, [{ transform: 'translateY(0)' }, { transform: `translateY(${U(46)})`, offset: 0.6 }, { transform: 'translateY(0)' }], { duration: 420 }, scope);
          }
          if (n === STEPS_PER_SIDE) {
            button.dataset.done = 'true';
            const c = ctx.centreOf(button);
            ctx.sparkles({ x: c.x, y: c.y + 20 }, 5);
            scope.after(360, () => button.classList.remove('is-held'), 'anim');
          }
          return true;
        },
        hold: (on) => void button.classList.toggle('is-held', on),
        way: [{ x: 0, y: -30 }, { x: 0, y: 34 }, { x: 0, y: -20 }, { x: 0, y: 40 }],
      };
    };

    const steps: Step[] = [
      {
        id: 'who',
        caption: 'act_hair_salon_who',
        icon: headSvg(start(0), 0),
        async run() {
          const i = await chooseCard(ctx, guests.map((_, k) => headSvg(start(k), 0)), 160, (cards) => cards.forEach((c, k) => void ctx.somethingNew(CLIENTS, guests[k], c)));
          hair = start(i);
          draw();
          await popIn(figure.el, scope);
        },
      },
      {
        id: 'care',
        caption: CARE_CAPTION[cares[0]],
        icon: CARE_ICON[cares[0]](),
        help: handOver(ctx, [foamSvg(0), foamSvg(1), foamSvg(2)]),
        async run() {
          for (const c of cares) await care(c);
        },
      },
      {
        id: 'style',
        caption: 'act_hair_salon_style',
        icon: styleIcon(),
        async run() {
          const pick = (s: StyleId): string => headSvg({ ...hair, style: s });
          await animate(figure.el, [{ opacity: 1 }, { opacity: 0 }], { duration: 260 }, scope);
          const i = await chooseCard(ctx, styles.map(pick), 160, (cards) => cards.forEach((c, k) => void ctx.somethingNew(STYLES, styles[k], c)));
          hair.style = styles[i];
          await animate(figure.el, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 }, scope);
          ctx.caption('act_hair_salon_do');
          const both = [doSide('left'), doSide('right')];
          await workAll(ctx, both);
          for (const b of both) b.el.remove();
        },
      },
      {
        id: 'colour',
        caption: 'act_hair_salon_colour',
        icon: potionSvg(fabric('purple')),
        help: handOver(ctx, (['pink', 'aqua', 'yellow', 'purple'] as const).map((c) => potionSvg(fabric(c)))),
        run() {
          const part = (id: 'top' | 'left' | 'right', at: { x: number; y: number; w: number; h: number }) => ({
            id,
            at,
            apply(item: HairItem) {
              hair[id] = dab(hair[id], item);
              draw(...(id === 'top' ? (['back', 'top'] as const) : [id]));
            },
          });
          return paintTable<HairItem>(ctx, {
            items: potions,
            art: (i) => itemSvg(i, hair.top.color),
            shown: (i, on) => void (i.kind === 'dye' ? ctx.somethingNew(COLOURS, i.color, on) : i.kind === 'pattern' && ctx.somethingNew(PATTERNS_SHELF, i.pattern, on)),
            parts: [part('top', { x: 72, y: 4, w: 96, h: 82 }), part('left', { x: 4, y: 104, w: 84, h: 124 }), part('right', { x: 147, y: 104, w: 84, h: 124 })],
          });
        },
      },
      ...(level >= 4
        ? [{
            id: 'cheeks',
            caption: 'act_hair_salon_cheeks',
            icon: paintPotSvg(paints[0]),
            help: handOver(ctx, paints.slice(0, 4).map(paintPotSvg)),
            run: () =>
              paintTable<Clip>(ctx, {
                items: paints,
                art: paintPotSvg,
                parts: ([0, 1] as const).map((i) => ({
                  id: `cheek-${i + 1}`,
                  at: { x: i ? 129 : 27, y: 66, w: 84, h: 92 },
                  apply(c: Clip) {
                    painted[i] = c;
                    if (painted[0] && painted[1]) hair.cheeks = [painted[0], painted[1]];
                    draw('cheeks');
                  },
                })),
              }),
          } satisfies Step]
        : []),
      {
        id: 'clips',
        caption: 'act_hair_salon_clips',
        icon: clipSvg({ what: 'bow', color: 'pink' }),
        help: holdMirror(ctx),
        run: () =>
          placeTable(ctx, {
            items: tray,
            art: clipSvg,
            shown: (c, on) => void ctx.somethingNew(CLIPS, c.what, on),
            area: clipArea(hair.style),
            gap: CLIP_GAP,
            least: CLIP_LEAST[level],
            most: CLIP_MOST,
            nice: CLIP_NICE,
            things: hair.clips,
            draw: () => draw('clips'),
          }),
      },
    ];

    await project(ctx, steps, {
      strip: mx(ctx, STEPS),
      draft: {
        save: () => ({ ...hair, clips: [] }),
        load(data, done) {
          const was = safeHair(data, safeFabric);
          if (!was || !guests.includes(was.who)) return false;
          hair = was;
          if (done >= 3) sides.left = sides.right = STEPS_PER_SIDE;
          draw();
          return true;
        },
      },
    });

    const creations = { home: hairPieces(hair) };
    ctx.keep(creations);
    /* The show: to the middle, once round in the chair, and a photograph. */
    ctx.caption('act_hair_salon_show');
    const strip = root.querySelector<HTMLElement>('.act-steps');
    if (strip) void fadeOut(ctx, [strip]);
    const dx = 347 - (pic.x + PIC.w / 2);
    const holder = box(root, pic, 'mk-guest');
    holder.append(figure.el);
    figure.el.style.left = '0';
    figure.el.style.top = '0';
    await slideBy(ctx, holder, dx);
    await twirl(ctx, figure.el);
    smile(true);
    // Pigtails stand out to the sides: they get a wider picture.
    const wide = hair.style === 'pigtail' ? 332 : 268;
    const frame = box(holder, { x: 120 - wide / 2, y: -4, w: wide, h: 258 }, 'mk-frame', frameSvg(wide));
    audio.sfx('hair-salon.photo');
    await animate(frame, [{ opacity: 0, transform: motion.reduced ? 'scale(1)' : 'scale(1.12)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 520, easing: EASE_OUT }, scope);
    ctx.sparkles({ x: 347, y: 220 }, 8);
    if (hair.who === 'unicorn') {
      // The small unicorn in the corner has the same new mane.
      const decor = { ...ctx.req.decor.unicorn, mane: maneOf(hair) as ManeColor };
      if (ctx.actorChar) ctx.actorChar.innerHTML = characterSvg('p1', { decor: { ...ctx.req.decor, unicorn: decor } });
      await scope.wait(1500);
      return { creations, decor: { unicorn: decor } };
    }
    await scope.wait(1500);
    return { creations };
  },
};

export default def;

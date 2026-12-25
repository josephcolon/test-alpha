/**
 * The beach workshop (player one track, delight, seaside only): jewels from
 * wire and what the sea brings in, for the unicorn or an animal of the bay.
 *   shape    heart, star, shell ... the shape of the charm
 *   bend     the pliers take shiny wire round the pegs; another metal, any time
 *   stone    a treasure for the middle of it (later visits)
 *   string   shells, pearls and glass slide down the string, in any order
 *   crown    three more for a little crown (later visits)
 *   wear     put them on
 * Then they are shown off. The unicorn wears hers on the road; an animal stands
 * on the lawn with them. No pattern is asked for: hers is the pattern.
 */
import { CHAR } from '../../art';
import { audio } from '../../audio';
import { animate, EASE, motion } from '../../core/anim';
import { el, U } from '../../core/dom';
import type { DyeColor, Outfit } from '../../core/types';
import { state } from '../../state';
import { characterSvg } from '../../ui/character';
import { popIn } from '../../ui/fx';
import type { Rect } from '../../world/layout';
import type { CharmShape } from '../../art/treasures';
import { CREW, NECKLACE_BOX, TIARA_BOX, tiaraSvg } from '../draw-crew';
import {
  BEADS, boardSvg, charmLine, charmSvg, JEWEL_PICTURES, jewelPiece, jewelStyle, METALS, offer, ORDER, pliersSvg, readJewels, reelSvg, REST, SHAPES, stringLine, stringSvg, TREASURES, treasureSvg,
  unicornJewels, WEARERS, wireSvg, WIRE_BITS, WORK, workshopSvg, wornAlone, wornBy, type Jewels,
} from '../draw-jewel-maker';
import { fitParts, makePart, workAll } from '../hands';
import { box, type ActivityDef, type ActivityOutcome } from '../kit';
import { project, type Step } from '../project';
import { FIGURE, handOver, holdMirror, mx, parade, showRug, twirl } from '../studio';
import { appear, cards, carryTo, CELLS, clear, fillFrom, hop, makeAlong, makeSpools, openRoom } from '../wear-kit';

/** The tray the jewels are made on. */
const TRAY: Rect = { x: 136, y: 122, w: 236, h: 242 };
const CROWN_AT = [{ x: 30, y: 15.6, r: 8.4 }, { x: 13.6, y: 26.4, r: 6 }, { x: 46.4, y: 26.4, r: 6 }] as const;

const def: ActivityDef = {
  id: 'jewel-maker',
  track: 'p1',
  kind: 'delight',
  places: ['seaside'],
  favourite: true,

  async run(ctx): Promise<ActivityOutcome> {
    const { root, scope, rng } = ctx;
    openRoom(ctx, workshopSvg());
    const work = WORK[ctx.level];
    const kept = state.progress.creations.wardrobe;

    const who = ctx.draw(ctx.supplies(WEARERS));
    const shapesIn = ctx.supplies(SHAPES);
    const shapes = offer(shapesIn, work.shapes, rng.shuffle(shapesIn));
    const metalsIn = ctx.supplies(METALS);
    const metals = offer(metalsIn, work.metals, rng.shuffle(metalsIn));
    const treasuresIn = ctx.supplies(TREASURES);
    const dishes = offer(treasuresIn, work.dishes, rng.shuffle(treasuresIn));
    const stones = rng.sample(treasuresIn, 5);
    ctx.onHelp(handOver(ctx, rng.shuffle(treasuresIn).map(treasureSvg)));

    let shape: CharmShape = shapes[0];
    let metal: DyeColor = metals[0];
    let stone: DyeColor | null = null;
    /** By place on the string, from left to right. */
    const beads: Array<DyeColor | null> = Array.from({ length: BEADS }, () => null);
    let crown: DyeColor[] = [];
    const jewels = (): Jewels => ({ shape, metal, stone, beads: beads.map((b) => b ?? 'white'), crown });

    const tray = mx(ctx, TRAY);
    const mid = { x: tray.x + tray.w / 2, y: tray.y + tray.h / 2 - 3 };
    const big: Rect = { x: mid.x - 104, y: mid.y - 104, w: 208, h: 208 };
    /** Where the charm hangs on the string (its box is 26 units for a radius of 10). */
    const hung: Rect = { x: mid.x - 52, y: tray.y + 117, w: 104, h: 104 };
    let board: HTMLElement | null = null;
    let charmBox: HTMLElement | null = null;
    const layBoard = (): void => {
      if (board) return;
      board = box(root, tray, '', boardSvg());
      void animate(board, [{ opacity: 0 }, { opacity: 1 }], { duration: 360 }, scope);
    };
    const showCharm = (): HTMLElement => {
      if (!charmBox) {
        charmBox = box(root, big, 'jewel-charm');
        charmBox.append(el('div', { class: 'wear-fill' }));
      }
      (charmBox.firstElementChild as HTMLElement).innerHTML = charmSvg(shape, metal, stone);
      return charmBox;
    };

    const steps: Step[] = [
      {
        id: 'shape',
        caption: 'act_jewel_maker_shape',
        icon: JEWEL_PICTURES.shape(),
        async run() {
          const chosen = cards(ctx, shapes.map((s) => charmSvg(s, metals[0], null)), { settleMs: 900 });
          shapes.forEach((s, i) => ctx.somethingNew(SHAPES, s, root.querySelectorAll('.wear-card')[i]));
          shape = shapes[await chosen];
        },
      },
      {
        id: 'bend',
        caption: 'act_jewel_maker_bend',
        icon: JEWEL_PICTURES.bend(),
        async run() {
          layBoard();
          const line = charmLine(shape, mid, 80);
          const wire = box(root, tray);
          let done = 0;
          let bits: Element[] = [];
          const draw = (): void => {
            wire.innerHTML = wireSvg(line, tray, metal, work.bends);
            bits = [...wire.querySelectorAll('.jewel-bit')];
            bits.slice(0, done).forEach((b) => b.setAttribute('opacity', '1'));
          };
          const own = scope.child();
          const spools = makeSpools(ctx, own, metals.map((c, i) => ({ rect: mx(ctx, { x: 400, y: i ? 238 : 140, w: 80, h: 80 }), value: c, svg: reelSvg(c) })), (c) => {
            metal = c;
            draw();
          });
          metals.forEach((c, i) => ctx.somethingNew(METALS, c, spools.nodes[i]));
          void appear(ctx, wire, 0);
          const pliers = makeAlong(ctx, root, {
            rect: tray,
            line,
            steps: work.bends,
            tool: { svg: pliersSvg(), w: 88, h: 88, ax: 0.25, ay: 0.9 },
            sound: 'jewel-maker.bend',
            draw(p) {
              const n = Math.min(WIRE_BITS, Math.floor((p / work.bends) * WIRE_BITS + 0.02));
              for (; done < n; done += 1) bits[done]?.setAttribute('opacity', '1');
            },
            beat(node) {
              void animate(node, [{ transform: 'rotate(0deg)' }, { transform: 'rotate(-16deg)', offset: 0.45 }, { transform: 'rotate(0deg)' }], { duration: 340, easing: EASE }, scope);
            },
          });
          await workAll(ctx, [pliers]);
          own.dispose();
          spools.remove();
          pliers.el.remove();
          // Off the pegs it comes, and it is a charm.
          const c = showCharm();
          audio.sfx('sparkle');
          void animate(c, [{ opacity: 0 }, { opacity: 1 }], { duration: 260 }, scope);
          await clear(ctx, wire);
          await hop(ctx, c.firstElementChild as Element, 10);
        },
      },
      ...(work.stone
        ? [
            {
              id: 'stone',
              caption: 'act_jewel_maker_stone',
              icon: JEWEL_PICTURES.stone(),
              async run() {
                layBoard();
                showCharm();
                await cards(ctx, stones.map(treasureSvg), {
                  rects: stones.map((_, i) => mx(ctx, CELLS[i])),
                  cls: 'wear-dish',
                  settleMs: 1200,
                  onPick(i) {
                    stone = stones[i];
                    const c = showCharm();
                    audio.sfx('jewel-maker.bead', { step: i + 1 });
                    const gem = c.querySelector('svg');
                    if (gem && !motion.reduced) void animate(gem, [{ transform: 'scale(1)' }, { transform: 'scale(1.06)', offset: 0.4 }, { transform: 'scale(1)' }], { duration: 360, easing: EASE }, scope);
                  },
                });
              },
            } satisfies Step,
          ]
        : []),
      {
        id: 'string',
        caption: 'act_jewel_maker_string',
        icon: JEWEL_PICTURES.string(),
        async run() {
          layBoard();
          const c = showCharm();
          const thread = box(root, tray, '', stringSvg(metal));
          root.insertBefore(thread, c);
          const line = stringLine(mid.x, tray.y);
          void appear(ctx, thread, 0);
          await carryTo(ctx, c, big, hung);
          const size = 42;
          const strung: HTMLElement[] = [];
          const filling = fillFrom<DyeColor>(ctx, {
            need: BEADS,
            settle: 1000,
            dishes: dishes.map((d, i) => ({ rect: mx(ctx, CELLS[i]), value: d, svg: treasureSvg(d) })),
            use(color, n) {
              const at = ORDER[n - 1];
              beads[at] = color;
              const end = line.at(REST[at]);
              const from = at < BEADS / 2 ? 0 : 1;
              const b = box(root, { x: end.x - size / 2, y: end.y - size / 2, w: size, h: size }, 'wear-flying', treasureSvg(color));
              strung.push(b);
              audio.sfx('jewel-maker.bead', { step: n });
              // It is threaded at the top and runs down to the others.
              const path = [0, 0.25, 0.5, 0.75, 1].map((k) => {
                const p = line.at(from + (REST[at] - from) * k);
                return { transform: `translate(${U(p.x - end.x)}, ${U(p.y - end.y)})`, opacity: k ? 1 : 0.4 };
              });
              void animate(b, motion.reduced ? [{ opacity: 0 }, { opacity: 1 }] : path, { duration: 560, easing: EASE }, scope);
            },
          });
          dishes.forEach((d, i) => ctx.somethingNew(TREASURES, d, root.querySelectorAll('.wear-dish')[i]));
          await filling;
          ctx.sparkles({ x: mid.x, y: tray.y + 110 }, 6);
          await scope.wait(500);
          charmBox = null;
          await clear(ctx, thread, c, ...strung);
        },
      },
      ...(work.crown
        ? [
            {
              id: 'crown',
              caption: 'act_jewel_maker_tiara',
              icon: tiaraSvg('gold', ['pink', 'aqua', 'aqua']),
              async run() {
                layBoard();
                crown = [];
                const w = 200;
                const k = w / TIARA_BOX.w;
                const place: Rect = { x: mid.x - w / 2, y: mid.y - (TIARA_BOX.h * k) / 2, w, h: TIARA_BOX.h * k };
                const node = box(root, place, '', tiaraSvg(metal, [null, null, null]));
                void appear(ctx, node, 0);
                const set: HTMLElement[] = [];
                await fillFrom<DyeColor>(ctx, {
                  need: 3,
                  settle: 1000,
                  dishes: dishes.map((d, i) => ({ rect: mx(ctx, CELLS[i]), value: d, svg: treasureSvg(d) })),
                  use(color, n) {
                    crown.push(color);
                    const c = CROWN_AT[n - 1];
                    const s = (c.r * k * 20) / 15.5 * 2;
                    const b = box(root, { x: place.x + c.x * k - s / 2, y: place.y + c.y * k - s / 2, w: s, h: s }, 'wear-flying', treasureSvg(color));
                    set.push(b);
                    audio.sfx('jewel-maker.bead', { step: n + 2 });
                    void animate(b, motion.reduced ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: `translateY(${U(-46)}) scale(1.1)`, opacity: 0.3 }, { transform: 'translateY(0) scale(1)', opacity: 1 }], { duration: 420, easing: EASE }, scope);
                  },
                });
                await clear(ctx, node, ...set);
              },
            } satisfies Step,
          ]
        : []),
      {
        id: 'wear',
        caption: 'act_jewel_maker_wear',
        icon: JEWEL_PICTURES.wear(),
        help: holdMirror(ctx),
        async run() {
          if (board) {
            void clear(ctx, board);
            board = null;
          }
          const on = { neck: false, hat: false };
          const f = mx(ctx, FIGURE);
          const isUnicorn = who === 'unicorn';
          const stand: Rect = isUnicorn ? { x: f.x - 8, y: 150, w: 246, h: (CHAR.h * 246) / CHAR.w } : { x: f.x + f.w / 2 - (250 * CREW.w) / CREW.h / 2, y: 116, w: (250 * CREW.w) / CREW.h, h: 250 };
          figure = box(root, stand, 'studio-figure');
          const body = el('div', { class: 'studio-body' });
          figure.append(body);
          const dress = (): void => {
            const j = jewels();
            if (isUnicorn) {
              const set = unicornJewels(j);
              const outfit: Partial<Outfit> = { ...kept.outfit, neck: on.neck ? set.neck : null, hat: on.hat ? set.hat ?? null : crown.length ? null : kept.outfit.hat };
              body.innerHTML = characterSvg('p1', { decor: ctx.req.decor, outfit });
            } else body.innerHTML = wornBy(who, on.neck || on.hat ? { ...j, beads: on.neck ? j.beads : [], crown: on.hat ? j.crown : [], shape: j.shape } : null, on.neck);
          };
          dress();
          await popIn(body, scope, 60);
          /** Where things sit on the wearer, from the drawings' own units. */
          const at = (b: { x: number; y: number; w: number; h: number }): Rect =>
            isUnicorn ? { x: stand.x + (b.x * stand.w) / CHAR.w, y: stand.y + (b.y * stand.h) / CHAR.h, w: (b.w * stand.w) / CHAR.w, h: (b.h * stand.h) / CHAR.h } : { x: stand.x + (b.x * stand.w) / CREW.w, y: stand.y + ((b.y - CREW.top) * stand.h) / CREW.h, w: (b.w * stand.w) / CREW.w, h: (b.h * stand.h) / CREW.h };
          const parts = [
            { el: 'neck' as const, w: 124, h: (124 * NECKLACE_BOX.h) / NECKLACE_BOX.w, svg: wornAlone(jewels()), to: at(isUnicorn ? { x: 57, y: 47, w: 38, h: 31 } : NECKLACE_BOX) },
            ...(crown.length ? [{ el: 'hat' as const, w: 120, h: 80, svg: tiaraSvg(metal, crown), to: at(isUnicorn ? { x: 76, y: 1, w: 24, h: 16 } : TIARA_BOX) }] : []),
          ];
          const made = parts.map((p, i) => makePart(root, { rect: mx(ctx, { x: 410, y: i ? 256 : 128, w: p.w, h: p.h }), to: p.to, markup: p.svg, cls: 'act-part--bare' }));
          for (const m of made) void popIn(m.el.firstElementChild as Element, scope, 120);
          await fitParts(ctx, made, {
            onFit(p) {
              on[parts[made.indexOf(p)].el] = true;
              p.el.style.opacity = '0';
              dress();
              audio.sfx('sparkle', { gain: 0.7 });
            },
          });
          for (const m of made) m.el.remove();
        },
      },
    ];
    let figure: HTMLElement | null = null;

    await project(ctx, steps, {
      draft: {
        save: () => ({ style: jewelStyle('seal', jewels()), metal, stone }),
        load(data) {
          const d = data as { style?: unknown; metal?: DyeColor; stone?: DyeColor | null } | null;
          if (!d || typeof d.style !== 'string' || !d.metal) return false;
          const read = readJewels({ style: d.style, fabric: { color: d.metal, accent: d.stone ?? d.metal, pattern: 'plain', texture: 'cotton' } });
          if (!read) return false;
          ({ shape, metal, stone } = read.jewels);
          read.jewels.beads.forEach((b, i) => (beads[i] = b));
          crown = [...read.jewels.crown];
          return true;
        },
      },
    });

    ctx.caption('act_jewel_maker_show');
    const stand = figure as HTMLElement | null;
    if (who === 'unicorn') {
      const set = unicornJewels(jewels());
      const creations = { outfit: { neck: set.neck, ...(set.hat ? { hat: set.hat } : {}) }, saveLook: true };
      ctx.keep(creations);
      void clear(ctx, stand);
      await parade(ctx, { ...kept.outfit, ...creations.outfit } as Outfit);
      return { creations };
    }
    const creations = { home: [jewelPiece(who, jewels())] };
    ctx.keep(creations);
    if (stand) {
      root.insertBefore(showRug(ctx), stand);
      const f = mx(ctx, FIGURE);
      await carryTo(ctx, stand, { x: f.x, y: 0, w: f.w, h: 1 }, { x: 347 - f.w / 2, y: 0, w: f.w, h: 1 });
      await twirl(ctx, stand.firstElementChild as HTMLElement);
      ctx.sparkles({ x: 347, y: 230 }, 8);
      audio.sfx('sparkle');
    }
    await scope.wait(900);
    return { creations };
  },
};

export default def;

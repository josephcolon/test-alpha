/**
 * Find your name (player two track, learning: the printed name). A new name
 * plate for the truck:
 *   find    two or three vehicles come by; one plate says the player's name
 *   build   the name is put together, letter by letter
 *   bolt    a bolt at each end holds the plate on the big truck
 *   paint   the bumper gets a colour, which the truck keeps from then on
 *   frame   from level 4 on: a frame of the player's own for the plate
 * Then the lamps come on and the name is read along, letter by letter.
 *
 * Names of any length work: letters come in trays of four (planLetters). The
 * plate is upper case, as a real one is. Other words: planPlates.
 */
import { audio } from '../../audio';
import { animate, EASE } from '../../core/anim';
import { DYE, dyeDeep, dyeLight, dyeSvg } from '../../art';
import { DYES, fabric, piece } from '../../core/creations';
import { el } from '../../core/dom';
import type { DyeColor, TruckKind } from '../../core/types';
import { nameOf, rides, state } from '../../state';
import { bounce, popIn } from '../../ui/fx';
import { PLATE_BODIES, PLATE_CAR, plateCarSvg, plateFontSize, plateNameFor, planPlates } from '../draw-jojo-a';
import { bigPlateSvg, FRAME_SHELF, letterTileSvg, plateFrameSvg, PLATE, plateLetterSize, plateSlot, truckFrontSvg } from '../draw-two';
import { fitParts, makeFastener, makePart, makeRegion, makeSwatch, paintRegions, workAll } from '../hands';
import { TOOL_PICTURES } from '../hands-art';
import { box, choice, chooseOne, GAP, PLAY, row, type ActivityCtx, type ActivityDef, type Point } from '../kit';
import { planLetters } from '../plan-two';
import { openMaking, project } from '../project';
import { pickOneOf } from '../together-parts';
import { gift, glide, sided, toss } from '../two';

/** Vehicle width in units; the row of three fills the space between the corner portraits. */
const CAR_W = 124;
/** The wheels' line: the vehicle's box (shadow included) then ends 24 units above the bottom edge. */
const GROUND_Y = 359;
const TILE = 84;
const FRONT = { w: 380, h: 236 };
/** The truck's front while its bumper is painted: smaller, so the colours and the tick have room. */
const SMALL = 0.74;
const RIDE_DYE: Record<TruckKind, DyeColor> = { dump: 'yellow', fire: 'red', tow: 'aqua' };

const def: ActivityDef = {
  id: 'find-name',
  track: 'p2',
  kind: 'learning',
  hasWrong: true,

  async run(ctx) {
    const { root, scope, rng } = ctx;
    const plate = plateNameFor(ctx.curriculum, state.patch.playerTwoName, nameOf('p2'));
    const round = planPlates(ctx.curriculum, ctx.level, rng, plate);
    const name = round.name;
    const letters = [...name];
    const build = state.progress.creations.truck;
    // The caption says the name only when the plate spells it, so the child is never asked to find a name that is not there.
    const findLine = plate === nameOf('p2').trim().toUpperCase() ? 'act_find_name' : 'act_find_name_plain';

    /* ---------- The plate, and later the truck it goes on ---------- */
    const plateAt = { x: PLAY.x + (PLAY.w - PLATE.w) / 2, y: 140 };
    const frontAt = { x: PLAY.x + (PLAY.w - FRONT.w) / 2, y: 122 };
    const filled = new Set<number>();
    const rig = box(root, { x: frontAt.x, y: frontAt.y, w: FRONT.w, h: FRONT.h });
    rig.style.transformOrigin = '0 0';
    const face = el('div', { class: 'two-fill' });
    face.style.opacity = '0';
    rig.append(face);
    // On the bumper, in the truck's own box.
    const onBumper = { x: plateAt.x - frontAt.x, y: ctx.making >= 4 ? 147 : 139 };
    const holder = box(rig, { ...onBumper, w: PLATE.w, h: PLATE.h });
    holder.style.opacity = '0';
    const up = plateAt.y - (frontAt.y + onBumper.y);
    let frame = '';
    const drawPlate = (o: { now?: number | null; lit?: number; gold?: boolean } = {}): void => {
      holder.innerHTML = bigPlateSvg(name, { filled, ghosts: ctx.level < 3, ...o }) + (frame ? `<div class="two-frame">${frame}</div>` : '');
    };
    const bodyDye = build.body?.fabric.color ?? RIDE_DYE[rides().p2];
    const paintBody = { main: DYE[bodyDye], light: dyeLight(bodyDye), deep: dyeDeep(bodyDye) };
    let bumper = build.bumper?.fabric ?? fabric('silver');
    const drawFront = (): void => {
      face.innerHTML = truckFrontSvg(paintBody, bumper);
    };
    drawFront();
    gift(ctx, () => letterTileSvg(rng.pick(letters), rng.int(0, 3)));

    await project(ctx, [
      {
        id: 'find',
        caption: findLine,
        icon: letterTileSvg(letters[0], 0),
        async run() {
          const n = round.plates.length;
          const carH = (CAR_W * PLATE_CAR.h) / PLATE_CAR.w;
          const top = GROUND_Y - (carH * PLATE_CAR.ground) / PLATE_CAR.h;
          const gap = n === 2 ? 72 : (PLAY.w - n * CAR_W) / (n - 1);
          // One letter size for every plate, so a longer word looks longer.
          const size = plateFontSize(round.plates);
          const bodies = rng.shuffle(PLATE_BODIES);
          const kinds = rng.shuffle([0, 1, rng.int(0, 1)] as Array<0 | 1>);
          const choices = row(PLAY, n, CAR_W, gap, top, carH).map((r, i) => {
            const word = round.plates[i];
            const correct = word === name;
            const b = choice(root, r, correct, 'act-plate-car', plateCarSvg(word, bodies[i % bodies.length], kinds[i] ?? 0, size));
            b.dataset.word = word;
            b.style.setProperty('--r', '2.2rem');
            return { el: b, correct };
          });
          // The helping hand points at a vehicle's windscreen, never over its plate.
          const cars = new Set<Element>(choices.map((c) => c.el));
          const aimAt = (t: Element): Point => {
            const c = ctx.centreOf(t);
            return cars.has(t) ? { x: c.x, y: c.y - carH * 0.5 } : c;
          };
          const helped: ActivityCtx = { ...ctx, centreOf: aimAt, demoTap: (t, opts) => ctx.demoAt({ x: aimAt(t).x + 12, y: aimAt(t).y + 26 }, opts) };
          await scope.wait(400);
          await chooseOne(helped, choices);
          const right = choices.find((c) => c.correct) ?? choices[0];
          right.el.classList.add('is-lit');
          audio.sfx('chime2');
          const lit = right.el.querySelector('.jja-plate-lit');
          if (lit) await animate(lit, [{ opacity: 0 }, { opacity: 1 }], { duration: 450 }, scope);
          await scope.wait(700);
          await Promise.all(choices.map((c) => animate(c.el, [{ opacity: c.el.classList.contains('is-wrong') ? 0.36 : 1 }, { opacity: 0 }], { duration: 420 }, scope)));
          for (const c of choices) c.el.remove();
        },
      },
      {
        id: 'build',
        caption: 'find_name_build',
        icon: letterTileSvg(letters[letters.length - 1], 1),
        async run() {
          drawPlate();
          holder.style.transform = `translateY(${up / 10}rem)`;
          void animate(holder, [{ opacity: 0 }, { opacity: 1 }], { duration: 420 }, scope);
          const size = Math.min(60, plateLetterSize(letters.length) * 1.3);
          const middle = (i: number): Point => ({ x: plateAt.x + plateSlot(i, letters.length).x, y: plateAt.y + PLATE.h / 2 });
          for (const tray of planLetters(name, ctx.level, rng)) {
            const spots = row(PLAY, tray.tiles.length, TILE, GAP, 266);
            if (ctx.level === 1) {
              // Every letter knows its place; any order will do.
              const free = [...tray.slots];
              const slotOf = tray.tiles.map((ch) => free.splice(free.findIndex((s) => letters[s] === ch), 1)[0]);
              const parts = tray.tiles.map((ch, i) => {
                const c = middle(slotOf[i]);
                return makePart(root, { rect: spots[i], to: { x: c.x - size / 2, y: c.y - size / 2, w: size, h: size }, markup: letterTileSvg(ch, i), cls: 'act-part--bare' });
              });
              for (const p of parts) void popIn(p.el.firstElementChild as HTMLElement, scope, 420);
              await fitParts(ctx, parts, {
                onFit(part) {
                  const i = slotOf[parts.indexOf(part)];
                  filled.add(i);
                  drawPlate();
                  void animate(part.el, [{ opacity: 1 }, { opacity: 0 }], { duration: 260 }, scope).then(() => part.el.remove());
                },
              });
              continue;
            }
            const tiles = tray.tiles.map((ch, i) => ({ ch, tint: i, el: choice(root, spots[i], false, 'two-tile', letterTileSvg(ch, i)) }));
            for (const t of tiles) void popIn(t.el, scope, 420);
            for (const slot of tray.slots) {
              drawPlate({ now: slot });
              for (const t of tiles) {
                t.el.classList.remove('is-wrong', 'is-right', 'rh-glow', 'is-hint');
                t.el.removeAttribute('aria-disabled');
                delete t.el.dataset.chosen;
                delete t.el.dataset.used;
                t.el.dataset.correct = String(t.ch === letters[slot]);
              }
              await chooseOne(ctx, tiles.map((t) => ({ el: t.el, correct: t.ch === letters[slot] })));
              const t = tiles.find((x) => x.ch === letters[slot]) ?? tiles[0];
              for (const x of tiles) x.el.dataset.used = 'true';
              const flying = await toss(ctx, root, letterTileSvg(t.ch, t.tint), ctx.centreOf(t.el), middle(slot), { size: 78, endSize: size, duration: 520, lift: 14 });
              audio.sfx('fit');
              filled.add(slot);
              drawPlate();
              void animate(flying, [{ opacity: 1 }, { opacity: 0 }], { duration: 260 }, scope).then(() => flying.remove());
              t.el.classList.remove('is-right', 'rh-glow');
              await scope.wait(160);
            }
            await Promise.all(tiles.map((t) => animate(t.el, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, scope)));
            for (const t of tiles) t.el.remove();
          }
          await scope.wait(300);
        },
      },
      ...(ctx.making >= 4
        ? [
            {
              id: 'frame',
              caption: 'act_find_name_frame',
              icon: plateFrameSvg('stars'),
              async run() {
                const three = rng.sample(ctx.supplies(FRAME_SHELF), 3);
                const spots = row(PLAY, 3, 118, 24, 262, 84);
                const to = { x: plateAt.x - 13, y: plateAt.y - 13, w: PLATE.w + 26, h: PLATE.h + 31 };
                const got = await pickOneOf(ctx, three.map((f, i) => ({ rect: spots[i], markup: plateFrameSvg(f), to })));
                frame = plateFrameSvg(three[got.index]);
                drawPlate();
                ctx.somethingNew(FRAME_SHELF, three[got.index], holder);
                void bounce(holder.firstElementChild as SVGElement, scope, 0.3);
                await scope.wait(500);
              },
            },
          ]
        : []),
      {
        id: 'bolt',
        caption: 'tighten_bolts',
        icon: TOOL_PICTURES.spanner(),
        async run() {
          // The big truck rolls up behind the plate, and the plate goes down onto its bumper.
          await animate(face, [{ opacity: 0 }, { opacity: 1 }], { duration: 520 }, scope);
          audio.sfx('flump');
          await glide(holder, 0, 0, 1, 560, scope, EASE);
          const y = frontAt.y + onBumper.y + PLATE.h / 2 - 14;
          const bolts = [plateAt.x - 6, plateAt.x + PLATE.w + 6].map((x) => makeFastener(ctx, root, { x, y, size: 88, turns: 3, metal: 'gold' }));
          await workAll(ctx, bolts, { onDone: (b, k) => ctx.count(k, b.el) });
          // From now on they belong to the truck and move with it.
          for (const b of bolts) {
            const r = b.el.getBoundingClientRect();
            const o = rig.getBoundingClientRect();
            const u = o.width / FRONT.w || 1;
            b.el.style.left = `${(r.left - o.left) / u / 10}rem`;
            b.el.style.top = `${(r.top - o.top) / u / 10}rem`;
            b.el.dataset.used = 'true';
            b.el.style.pointerEvents = 'none';
            rig.append(b.el);
          }
        },
      },
      {
        id: 'paint',
        caption: 'your_way',
        icon: TOOL_PICTURES.brush(),
        async run() {
          const w = FRONT.w * SMALL;
          const at = sided(ctx, { x: 146, y: 0, w, h: 0 });
          const topY = GROUND_Y - 231 * SMALL;
          await glide(rig, at.x - frontAt.x, topY - frontAt.y, SMALL, 620, scope, EASE);
          const picks = rng.shuffle(DYES.filter((c) => c !== bumper.color && c !== bodyDye)).slice(0, 4);
          const swatches = row(sided(ctx, { x: 140, y: 0, w: 414, h: 0 }), picks.length, 80, 22, 118).map((r, i) => ({ el: makeSwatch(root, r, dyeSvg(picks[i])), value: picks[i] }));
          for (const s of swatches) void popIn(s.el, scope, 420);
          const region = makeRegion(root, { x: at.x, y: topY + 124 * SMALL, w, h: 84 });
          const making = openMaking(ctx, { ready: () => painter.full(), next: () => painter.next() });
          const painter = paintRegions<DyeColor>(ctx, making.scope, making.touch, {
            swatches,
            regions: [
              {
                el: region,
                paint(c) {
                  bumper = fabric(c);
                  drawFront();
                  void bounce(face, scope, 0.25);
                },
              },
            ],
          });
          await making.finished;
          region.remove();
          for (const s of swatches) void animate(s.el, [{ opacity: 1 }, { opacity: 0 }], { duration: 320 }, scope).then(() => s.el.remove());
          await glide(rig, 0, 0, 1, 620, scope, EASE);
        },
      },
    ]);

    // Lamps on, and the name is read along: one letter after another turns player two's blue.
    ctx.caption('find_name_done');
    rig.classList.add('is-lit');
    audio.sfx('chime2');
    const pace = Math.min(340, 2000 / letters.length);
    for (let i = 1; i <= letters.length; i += 1) {
      drawPlate({ lit: i, gold: true });
      audio.sfx('count', { step: i });
      await scope.wait(pace);
    }
    ctx.sparkles({ x: plateAt.x + PLATE.w / 2, y: frontAt.y + 150 }, 6);
    await scope.wait(300);
    await bounce(face, scope, 0.4);
    await scope.wait(800);
    // The truck wears its new bumper from now on.
    return { creations: { truck: { bumper: piece(build.bumper?.style ?? 'bar', bumper) } } };
  },
};

export default def;

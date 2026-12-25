/**
 * The railway (player two track, learning: order, patterns, colours,
 * counting; at the farm and in the city).
 *   lay     three pieces of track, any piece in any place: hills, a dip, a tunnel
 *   pins    hammer a pin where the pieces meet
 *   wagons  couple the wagons as in the picture; later the last one is open
 *           and the pattern tells which it is
 *   load    something in every wagon (from the second level)
 *   go      the train rides over what was built, and comes round again
 * The line and its train stand on the lawn afterwards.
 */
import { audio } from '../../audio';
import { animate, EASE, EASE_OUT, motion } from '../../core/anim';
import { fabric, piece } from '../../core/creations';
import { el, sprite, U } from '../../core/dom';
import { popIn } from '../../ui/fx';
import {
  CAR, CARGO, cargoSvg, ENGINES, engineSvg, flagIcon, gapSvg, jointX, makeWay, orderSvg, PIECE_LINE, pieceFrontSvg, PIECES, pieceSvg, pieceTileSvg, planRail, puffSvg, railCountrySvg, railStyle, restAt, sameWagon, sideTrackSvg, stationSvg, TRACK, wagonSvg, WAGONS, wayLength,
  type CargoId, type PieceId,
} from '../draw-track-builder';
import { onTap } from '../../core/input';
import { stage } from '../../core/stage';
import { fitParts, makeNail, makePart, tapButton, workAll } from '../hands';
import { TOOL_PICTURES } from '../hands-art';
import { box, choice, chooseOne, hopBy, PLAY, progressed, row, type ActivityDef } from '../kit';
import { scenery, vanish } from '../machines';
import { project, type Step } from '../project';
import { easeInOut } from '../reach';
import { Line, sided, stepAside, tapTool } from '../two';

/** At the station the train stands large on a straight track. */
const BIG = 0.8;
const YARD = { y: 262, right: 552 } as const;
const slotX = (i: number): number => YARD.right - (i + 1) * CAR.w * BIG;
/** On the line it is small, but then the line itself comes nearer. */
const SMALL = 0.46;
const NEAR = { scale: 1.42, x: 347, y: 268 } as const;

const def: ActivityDef = {
  id: 'track-builder',
  track: 'p2',
  kind: 'learning',
  places: ['farm', 'city'],
  favourite: true,
  cozy: true,
  hasWrong: true,

  async run(ctx) {
    const { root, scope, rng } = ctx;
    const pieces = ctx.supplies(PIECES);
    const plan = planRail(ctx.level, rng, pieces, ctx.supplies(WAGONS), ctx.supplies(CARGO), ctx.draw(pieces));
    const engine = ctx.draw(ctx.supplies(ENGINES));
    const laid: PieceId[] = [];
    const loads: CargoId[] = [];

    /* ---------- The line, and the station over it ---------- */
    scenery(ctx, railCountrySvg());
    void stepAside(ctx);
    const field = el('div', { class: 'act-box mach-fill' });
    root.append(field);
    const end = jointX(TRACK.count);
    for (const x of [TRACK.x - 460, end]) box(field, { x, y: TRACK.y - 6, w: 460, h: 40 }, '', sideTrackSvg());
    const slot = (i: number): { x: number; y: number; w: number; h: number } => ({ x: jointX(i), y: TRACK.y - PIECE_LINE, w: TRACK.w, h: TRACK.w });
    const gaps = Array.from({ length: TRACK.count }, (_, i) => box(field, slot(i), '', gapSvg()));
    const behind = el('div', { class: 'act-box mach-fill' });
    const riders = el('div', { class: 'act-box mach-fill' });
    const before = el('div', { class: 'act-box mach-fill' });
    field.append(behind, riders, before);
    const station = el('div', { class: 'act-box mach-scene' });
    station.innerHTML = stationSvg();
    station.style.opacity = '0';
    const yard = el('div', { class: 'act-box mach-fill' });
    yard.style.opacity = '0';
    root.append(station, yard);
    ctx.onHelp((m) => {
      audio.sfx('pop');
      void m.send(cargoSvg('flowers'), { size: 44 }).then(() => ctx.sparkles(m.to, 4));
    });

    const placePiece = (id: PieceId): void => {
      const at = laid.length;
      laid.push(id);
      box(behind, slot(at), '', pieceSvg(id));
      if (pieceFrontSvg(id)) box(before, slot(at), '', pieceFrontSvg(id));
      gaps[at].remove();
    };
    const car = (i: number, markup: string): HTMLElement => box(yard, { x: slotX(i), y: YARD.y - CAR.rail * BIG, w: CAR.w * BIG, h: CAR.h * BIG }, 'track-car', markup);
    /** The station's own track, with the engine waiting; wagon i goes behind it. */
    const layYard = (): HTMLElement => {
      for (const x of [-114, 346]) box(yard, { x, y: YARD.y - 6, w: 460, h: 40 }, '', sideTrackSvg()).dataset.role = 'yard';
      return car(0, engineSvg(engine, plan.engine));
    };
    const couple = (i: number, load?: CargoId): void => {
      car(i + 1, wagonSvg(plan.train[i], load)).dataset.wagon = String(i);
    };

    const steps: Step[] = [
      {
        id: 'lay',
        caption: 'act_track_builder',
        icon: pieceSvg('hill'),
        async run() {
          const parts = row(PLAY, plan.tray.length, 84, 18, 282).map((r, i) => {
            const p = makePart(root, { rect: r, to: () => slot(Math.min(TRACK.count - 1, laid.length)), markup: pieceTileSvg(plan.tray[i]) });
            void popIn(p.el.firstElementChild as HTMLElement, scope, 420);
            ctx.somethingNew(PIECES, plan.tray[i], p.el);
            return p;
          });
          await fitParts(ctx, parts, {
            need: TRACK.count,
            onFit(p, n) {
              const id = plan.tray[parts.indexOf(p)];
              placePiece(id);
              p.el.style.opacity = '0';
              if (n === TRACK.count) for (const o of parts) if (o.el.dataset.done !== 'true') void vanish(o.el, scope);
            },
          });
          for (const p of parts) if (p.el.dataset.done === 'true') p.el.remove();
        },
      },
      {
        id: 'pins',
        caption: 'act_track_builder_pins',
        icon: TOOL_PICTURES.hammer(),
        help: (m) => void m.send(TOOL_PICTURES.hammer()),
        async run() {
          const size = 84;
          const at = plan.pins === 2 ? [1, 2] : [0, 1, 2];
          const pins = at.map((i) => {
            // The outer one keeps clear of the portraits, whichever side they are on.
            const r = i === 0 ? sided(ctx, { x: jointX(0) - size / 2, y: 0, w: size, h: size }) : { x: jointX(i) - size / 2 };
            const nail = makeNail(ctx, root, { x: r.x + size / 2, y: TRACK.y - size * 0.28 - 0.6, size, metal: 'gold' });
            void popIn(nail.el.firstElementChild as HTMLElement, scope, 420);
            return nail;
          });
          await workAll(ctx, pins, { onDone: (p, k) => ctx.count(k, p.el) });
          await scope.wait(300);
          for (const p of pins) void vanish(p.el, scope);
        },
      },
      {
        id: 'wagons',
        caption: 'act_track_builder_wagons',
        icon: wagonSvg(plan.train[0]),
        help: (m) => void m.send(wagonSvg(plan.train[0], undefined, true)),
        async run() {
          const loco = layYard();
          ctx.somethingNew(ENGINES, engine, loco);
          const w = 16 + 58 * (plan.train.length + 1);
          const order = box(yard, { x: PLAY.x + PLAY.w / 2 - w / 2, y: 134, w, h: 56 }, '', orderSvg(engine, plan.engine, plan.train, plan.open));
          await Promise.all([animate(station, [{ opacity: 0 }, { opacity: 1 }], { duration: 480 }, scope), animate(yard, [{ opacity: 0 }, { opacity: 1 }], { duration: 480 }, scope)]);
          audio.sfx('track-builder.toot');
          for (const [i, right] of plan.train.entries()) {
            const tiles = row(PLAY, plan.choices[i].length, 88, 18, 278).map((r, k) => {
              const wagon = plan.choices[i][k];
              const ok = sameWagon(wagon, right);
              const b = choice(root, r, ok, 'rh-tile', '');
              const art = box(b, { x: 8, y: 16, w: 72, h: 60.5 }, '', wagonSvg(wagon, undefined, true));
              void popIn(b, scope, 360);
              return { el: b, correct: ok, art, r };
            });
            await chooseOne(ctx, tiles);
            const t = tiles.find((x) => x.correct) ?? tiles[0];
            t.el.classList.remove('rh-glow', 'is-hint', 'is-right');
            t.el.style.cssText += 'background:none;box-shadow:none;z-index:4';
            const from = ctx.centreOf(t.art);
            const to = { x: slotX(i + 1) + (CAR.w * BIG) / 2, y: YARD.y - CAR.rail * BIG + (CAR.h * BIG) / 2 };
            for (const o of tiles) if (o !== t) void vanish(o.el, scope, 240);
            await hopBy(t.art, to.x - from.x, to.y - from.y, (CAR.w * BIG) / 72, scope, 480);
            couple(i);
            t.el.remove();
            audio.sfx('track-builder.couple');
            // The bump runs through the whole train.
            if (!motion.reduced) for (const c of yard.querySelectorAll<HTMLElement>('.track-car')) void animate(c, [{ transform: 'translateX(0)' }, { transform: `translateX(${U(5)})` }, { transform: 'translateX(0)' }], { duration: 320, easing: EASE }, scope);
            ctx.sparkles({ x: slotX(i), y: YARD.y - 24 }, 4);
            await scope.wait(280);
          }
          await vanish(order, scope);
        },
      },
      ...(plan.cargo.length
        ? [{
            id: 'load',
            caption: 'act_track_builder_load',
            icon: cargoSvg(plan.cargo[0]),
            help: (m) => void m.send(cargoSvg(plan.cargo[0]), { size: 44 }),
            async run() {
              const goal = (): { x: number; y: number; w: number; h: number } => {
                const i = Math.min(plan.train.length - 1, loads.length);
                return { x: slotX(i + 1) + 10 * BIG, y: YARD.y - CAR.rail * BIG - (plan.train[i].kind === 'flat' ? -6 : 10) * BIG, w: 80 * BIG, h: 80 * BIG };
              };
              const parts = row(PLAY, plan.cargo.length, 84, 18, 282).map((r, i) => {
                const p = makePart(root, { rect: r, to: goal, markup: cargoSvg(plan.cargo[i]) });
                void popIn(p.el.firstElementChild as HTMLElement, scope, 420);
                ctx.somethingNew(CARGO, plan.cargo[i], p.el);
                return p;
              });
              await fitParts(ctx, parts, {
                onFit(p) {
                  const id = plan.cargo[parts.indexOf(p)];
                  const wagon = yard.querySelector<HTMLElement>(`[data-wagon="${loads.length}"]`);
                  if (wagon) wagon.innerHTML = wagonSvg(plan.train[loads.length], id);
                  loads.push(id);
                  p.el.style.opacity = '0';
                },
              });
              for (const p of parts) p.el.remove();
            },
          } satisfies Step]
        : []),
      {
        id: 'go',
        caption: 'act_track_builder_go',
        icon: flagIcon(),
        async run() {
          // Out of the station, and there is the line again.
          audio.sfx('track-builder.toot');
          await scope.wait(260);
          await animate(yard, [{ transform: 'translateX(0)', opacity: 1 }, { transform: `translateX(${U(motion.reduced ? 0 : 150)})`, opacity: 0 }], { duration: 620, easing: EASE }, scope);
          const gone = vanish(station, scope, 420).then(() => yard.remove());

          // The whole line comes nearer and lower, so that the ride fills the stage.
          field.style.transformOrigin = `${U(jointX(0) + (TRACK.w * TRACK.count) / 2)} ${U(TRACK.y)}`;
          const near = `translate(${U(NEAR.x - jointX(0) - (TRACK.w * TRACK.count) / 2)}, ${U(NEAR.y - TRACK.y)}) scale(${NEAR.scale})`;
          const steps_ = root.querySelector<HTMLElement>('.act-steps');
          if (steps_) void animate(steps_, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 }, scope);

          const way = makeWay(laid);
          const step = CAR.w * SMALL - 1;
          const long = step * (plan.train.length + 1);
          const cars = [engineSvg(engine, plan.engine), ...plan.train.map((w, i) => wagonSvg(w, loads[i]))].map((m) => {
            const s = sprite(m, CAR.w * SMALL, CAR.h * SMALL, 0.5, CAR.rail / CAR.h);
            riders.append(s);
            return s;
          });
          const pose = (i: number, head: number): string => {
            const p = way(head - (i + 0.5) * step);
            return `translate(${U(p.x)}, ${U(p.y)}) rotate(${p.tilt.toFixed(1)}deg)`;
          };
          // The engine is in sight before the first tap.
          let head: number = TRACK.x + 74;
          cars.forEach((c, i) => (c.style.transform = pose(i, head)));
          await Promise.all([
            gone,
            animate(field, [{ transform: 'translate(0, 0) scale(1)' }, { transform: near }], { duration: motion.reduced ? 160 : 600, easing: EASE }, scope),
            animate(riders, [{ opacity: 0 }, { opacity: 1 }], { duration: 360 }, scope),
          ]);
          const over = wayLength(laid);
          const rest = restAt(laid, long, plan.train.length + 1);
          /** One tap each: up to the middle, away over the end, round behind the hills and home. */
          const toPuff = (p: { x: number; y: number }, up = 40): void => {
            const s = sprite(puffSvg(), 22, 22, 0.5, 0.5);
            field.append(s);
            void animate(s, [{ transform: `translate(${U(p.x)}, ${U(p.y - up)}) scale(0.4)`, opacity: 0.9 }, { transform: `translate(${U(p.x - 16)}, ${U(p.y - up - 32)}) scale(1.3)`, opacity: 0 }], { duration: 900, easing: EASE_OUT }, scope).then(() => s.remove());
          };
          const stages: ReadonlyArray<readonly [number, number, number]> = [[head, TRACK.x + over * 0.5, 1700], [TRACK.x + over * 0.5, TRACK.x + over + 40, 1700], [TRACK.x + over + 40, 700 + long + 60, 1700], [-60, rest, 2500]];
          const line = new Line(scope);
          const pad = tapTool(ctx, root, {
            rect: { x: PLAY.x, y: 124, w: PLAY.w, h: 240 },
            taps: stages.length,
            slide: 110,
            aim: () => ({ x: Math.min(520, Math.max(170, 347 + (way(head).x - 30 - 347) * NEAR.scale)), y: NEAR.y - 28 }),
            onTap(n) {
              const [from, to, time] = stages[n - 1];
              line.add(async (q) => {
                audio.sfx(n % 2 ? 'track-builder.toot' : 'track-builder.wheels');
                const count = motion.reduced ? 1 : 30;
                const heads = Array.from({ length: count + 1 }, (_, i) => from + (to - from) * easeInOut(i / count));
                const jobs: Array<Promise<unknown>> = cars.map((c, i) => animate(c, heads.map((h) => ({ transform: pose(i, h) })), { duration: motion.reduced ? 200 : time * (0.6 + 0.4 * q), easing: 'linear' }, scope));
                if (!motion.reduced && engine === 'puffer') {
                  for (let k = 1; k <= 4; k += 1) {
                    jobs.push(scope.wait(k * time * 0.17 * q).then(() => {
                      const p = way(from + (to - from) * easeInOut(Math.min(1, k * 0.2)) - 12);
                      if (p.x < -60 || p.x > 760) return;
                      toPuff(p);
                    }));
                  }
                }
                await Promise.all(jobs);
                head = to;
              });
            },
          });
          await workAll(ctx, [pad]);
          pad.el.remove();
          // While it comes round again and home, every tap blows the whistle. Nothing waits for it.
          const horn = tapButton(root, { x: PLAY.x, y: 124, w: PLAY.w, h: 240 }, 'tool', 'two-tool');
          horn.dataset.done = 'true';
          let quiet = false;
          onTap(horn, () => {
            if (quiet) return;
            quiet = true;
            scope.after(420, () => (quiet = false), 'anim');
            audio.sfx('track-builder.toot');
            const engineBox = cars[0].getBoundingClientRect();
            const at = stage.toField(engineBox.left + engineBox.width / 2, engineBox.top);
            const x = 347 + (at.x - NEAR.x) / NEAR.scale;
            if (at.x > 0 && at.x < 694) toPuff({ x, y: TRACK.y + (at.y - NEAR.y) / NEAR.scale }, 0);
          }, scope);
          await line.done();
          horn.remove();
          audio.sfx('sparkle');
          ctx.sparkles({ x: 347, y: 170 }, 6);
          progressed(ctx);
          await scope.wait(800);
        },
      },
    ];
    await project(ctx, steps, {
      draft: {
        save: () => ({ laid, loads }),
        load(data, done) {
          const d = data as { laid?: unknown; loads?: unknown } | null;
          const way = Array.isArray(d?.laid) ? (d.laid as unknown[]).filter((p): p is PieceId => plan.tray.includes(p as PieceId)) : [];
          const goods = Array.isArray(d?.loads) ? (d.loads as unknown[]).filter((c): c is CargoId => plan.cargo.includes(c as CargoId)) : [];
          const past = new Set(steps.slice(0, done).map((s) => s.id));
          if (way.length !== TRACK.count || (past.has('load') && goods.length !== plan.train.length)) return false;
          way.forEach(placePiece);
          if (past.has('load')) loads.push(...goods);
          if (past.has('wagons')) {
            layYard();
            plan.train.forEach((_, i) => couple(i, loads[i]));
            station.style.opacity = yard.style.opacity = '1';
          }
          return true;
        },
      },
    });
    return { creations: { home: [{ id: `rail.${engine}`, by: 'p2', ...piece(railStyle(engine, laid, plan.train.length), fabric(plan.engine, { accent: plan.train[0].color }), { kind: 'none', color: plan.train[1].color }) }] } };
  },
};

export default def;

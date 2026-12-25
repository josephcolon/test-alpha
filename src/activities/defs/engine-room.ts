/**
 * The engine room, in the city (player two track, a delight): a sleepy tram.
 * Wheels with teeth that wake each other up, pipes to turn until they join,
 * round handles that bring a needle home, levers that light lamps; then the
 * driver's handle, and the tram rolls out through the city. Planned and drawn
 * in draw-engine-room.ts.
 */
import { audio } from '../../audio';
import { animate, EASE, EASE_OUT, motion } from '../../core/anim';
import { fabric } from '../../core/creations';
import { U } from '../../core/dom';
import type { HomePiece } from '../../core/types';
import type { Rect } from '../../world/layout';
import { adopt, art, figure, helping, lookOn, makeCard, makeWork, ownerLeft, pic, puff, setStage, WAY_DOWN, windowIn } from '../big-fix';
import {
  aheadSvg, CARD, CITY, citySvg, depotSvg, flowLine, gearBoard, gearSvg, goBoard, gripSvg, joint, knobSvg, lampSvg, leverBoard, MODULES, moduleIcon, needleSvg, pipeBoard, pipeRect, pipeSvg, planEngine, plateSvg, slotSvg, spread, TRAY_Y, valveBoard, valveSvg, VEHICLE, VEHICLES, vehicleSvg, WINDOW, type Module,
} from '../draw-engine-room';
import { fitParts, makePart, workAll } from '../hands';
import type { ActivityDef } from '../kit';
import { project, type Step } from '../project';

const GROUND = 343;
const K = 1.28;
/** Milliseconds for one tooth to go by. */
const TOOTH_MS = 300;

const def: ActivityDef = {
  id: 'engine-room',
  track: 'p2',
  kind: 'delight',
  places: ['city'],
  favourite: true,

  async run(ctx) {
    const { root, scope } = ctx;
    const reach = ctx.supplies(MODULES);
    const lead = ctx.draw(reach);
    const vehicle = ctx.draw(ctx.supplies(VEHICLES));
    const plan = planEngine(ctx.level, ctx.rng, lead, reach);
    root.dataset.job = `${vehicle}.${plan.modules.join('+')}`;

    setStage(ctx, depotSvg());
    const stage = pic(root, { x: 0, y: 0, w: 694, h: 390 }, '');
    const at: Rect = { x: 347 - (VEHICLE.w * K) / 2, y: GROUND - VEHICLE.ground * K, w: VEHICLE.w * K, h: VEHICLE.h * K };
    const tram = figure(ctx, stage, at, vehicleSvg(vehicle, plan.colour), { x: motion.reduced ? 0 : -600 });
    ctx.caption('act_engine_room');
    tram.node.classList.add('is-rolling');
    audio.sfx('roll', { gain: 0.5 });
    await tram.to({ x: 0 }, 1500, EASE_OUT);
    tram.node.classList.remove('is-rolling');
    tram.node.classList.add('is-asleep');
    ctx.somethingNew(VEHICLES, vehicle, tram.node);
    await scope.wait(800);

    const card = makeCard(ctx, CARD, { x: 330, y: 280 });
    /** What a board is made of; the next one slides in as it slides out. */
    let board: HTMLElement | null = null;
    const nextBoard = async (markup: string): Promise<HTMLElement> => {
      const old = board;
      const b = pic(card.el, { x: 0, y: 0, w: CARD.w, h: CARD.h }, markup);
      board = b;
      if (!old) return b;
      const far = U(motion.reduced ? 0 : CARD.w);
      await Promise.all([
        animate(old, [{ transform: 'translateX(0)', opacity: 1 }, { transform: `translateX(-${far})`, opacity: motion.reduced ? 0 : 1 }], { duration: 480, easing: EASE }, scope).then(() => old.remove()),
        animate(b, [{ transform: `translateX(${far})`, opacity: motion.reduced ? 0 : 1 }, { transform: 'translateX(0)', opacity: 1 }], { duration: 480, easing: EASE }, scope),
      ]);
      return b;
    };
    /** A picture on the board, in root units. */
    const on = (b: HTMLElement, r: Rect, markup: string, cls = ''): HTMLElement => pic(b, { ...r, x: r.x - CARD.x, y: r.y - CARD.y }, markup, cls);

    const boards: Record<Module, string> = { gears: gearBoard(plan), pipes: pipeBoard(plan), valves: valveBoard(plan), levers: leverBoard(plan) };
    await nextBoard(boards[plan.modules[0]]);
    const first = board as unknown as HTMLElement;
    /** Things that belong to a board from the start: the ends of the row of gears, the needles, the lamps. */
    interface Set {
      gears: HTMLElement[];
      needles: HTMLElement[];
      lamps: HTMLElement[];
    }
    const furnish = (m: Module, b: HTMLElement): Set => {
      const set: Set = { gears: [], needles: [], lamps: [] };
      if (m === 'gears') {
        for (const i of [0, plan.gears.length - 1]) set.gears[i] = gear(b, i);
        turn(set.gears, 0);
      }
      if (m === 'valves') {
        set.needles = plan.valves.map((_, i) => on(b, { x: spread(plan.valves.length, i) - 36, y: 143, w: 72, h: 72 }, needleSvg()));
        for (const n of set.needles) n.style.transform = 'rotate(-112deg)';
      }
      if (m === 'levers') set.lamps = plan.levers.map((c, i) => on(b, { x: spread(plan.levers.length, i, 118) - 28, y: 137, w: 56, h: 56 }, lampSvg(c, false)));
      return set;
    };
    const gear = (b: HTMLElement, i: number): HTMLElement => {
      const g = plan.gears[i];
      return on(b, { x: g.x - 54, y: g.y - 54, w: 108, h: 108 }, gearSvg(g.teeth, g.colour, g.turn));
    };
    /** Set a gear turning in step with the motor's, so that the teeth mesh. */
    const turn = (gears: readonly HTMLElement[], i: number): void => {
      const e = gears[i];
      const motor = gears[0]?.firstElementChild?.getAnimations?.()[0];
      e.style.setProperty('--t', `${plan.gears[i].teeth * TOOTH_MS}ms`);
      e.style.setProperty('--at', `${-Math.round(Number(motor?.currentTime ?? 0))}ms`);
      e.classList.add('bf-turn');
      if (i % 2) e.classList.add('bf-turn--back');
    };
    const firstSet = furnish(plan.modules[0], first);
    void card.grow(true);
    audio.sfx('door', { gain: 0.6 });
    await scope.wait(480);
    const view = lookOn(ctx, vehicleSvg(vehicle, plan.colour, [], false, '198 34 96 96'));
    const help = helping(ctx, moduleIcon(plan.modules[0], plan), () => (view.node.isConnected ? view.node : tram.inner));

    const jobs: Record<Module, (b: HTMLElement, set: Set) => Promise<void>> = {
      async gears(b, set) {
        const loose = plan.gearTray.map((i) => i + 1);
        const n = loose.length;
        const parts = loose.map((i, k) => {
          const g = plan.gears[i];
          return makePart(root, { rect: { x: spread(n, k, 118) - 42, y: TRAY_Y, w: 84, h: 84 }, to: { x: g.x - 54, y: g.y - 54, w: 108, h: 108 }, markup: gearSvg(g.teeth, g.colour) });
        });
        let live = 0;
        const wake = (): void => {
          while (set.gears[live + 1]) {
            live += 1;
            turn(set.gears, live);
          }
        };
        await fitParts(ctx, parts, {
          onFit(p, k) {
            const i = loose[parts.indexOf(p)];
            set.gears[i] = gear(b, i);
            p.el.style.opacity = '0';
            audio.sfx('ratchet', { step: k });
            // The last one waits until everything before it goes round.
            if (set.gears.filter(Boolean).length < plan.gears.length) {
              while (set.gears[live + 1] && live + 1 < plan.gears.length - 1) turn(set.gears, (live += 1));
            } else wake();
          },
        });
        for (const p of parts) p.el.remove();
        audio.sfx('engine-room.wake', { gain: 0.7 });
        const end = plan.gears[plan.gears.length - 1];
        ctx.sparkles({ x: end.x, y: end.y }, 6);
        await scope.wait(1400);
      },
      async pipes(b) {
        const { cols, tiles } = plan.pipes;
        const done = tiles.map(() => false);
        let reached = -1;
        const line = (i: number): void => {
          const { a, b: z } = joint(plan.pipes, i);
          const f = on(b, CARD, flowLine(a, z));
          void animate(f, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 }, scope);
        };
        line(-1);
        const run = (): void => {
          while (reached + 1 < tiles.length && done[reached + 1]) {
            reached += 1;
            const node = works[reached].el;
            const t = tiles[reached];
            const water = art(node, { x: 0, y: 0, w: 84, h: 84 }, pipeSvg(t.kind, true));
            water.style.transform = `rotate(${t.right * 90}deg)`;
            void animate(water, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 }, scope);
            audio.sfx('engine-room.flow', { step: reached });
            line(reached);
          }
        };
        const works = tiles.map((t, i) =>
          makeWork(ctx, {
            rect: pipeRect(cols, t.col, t.row),
            total: t.needs,
            stride: 40,
            build(node) {
              art(node, { x: 0, y: 0, w: 84, h: 84 }, plateSvg());
              const pipe = art(node, { x: 0, y: 0, w: 84, h: 84 }, pipeSvg(t.kind));
              return (p) => {
                pipe.style.transform = `rotate(${((t.right - t.needs + p) * 90).toFixed(1)}deg)`;
              };
            },
            sound: (n) => audio.sfx('ratchet', { step: n + i }),
            onDone(node) {
              (node.firstElementChild as HTMLElement).innerHTML = plateSvg(true);
              done[i] = true;
              run();
            },
          }),
        );
        await workAll(ctx, works);
        await scope.wait(900);
        adopt(works.map((w) => w.el), b, CARD);
      },
      async valves(b, set) {
        const n = plan.valves.length;
        const works = plan.valves.map((c, i) =>
          makeWork(ctx, {
            rect: { x: spread(n, i) - 42, y: 276, w: 84, h: 84 },
            total: n > 3 ? 2 : 3,
            stride: 46,
            way: [{ x: 26, y: -14 }, { x: 22, y: 20 }, { x: -12, y: 26 }],
            build(node) {
              const wheel = art(node, { x: -2, y: -2, w: 88, h: 88 }, valveSvg(c));
              return (p) => {
                const f = p / (n > 3 ? 2 : 3);
                wheel.style.transform = `rotate(${(f * (n > 3 ? 180 : 270)).toFixed(1)}deg)`;
                set.needles[i].style.transform = `rotate(${(-112 + 172 * f).toFixed(1)}deg)`;
              };
            },
            sound: (k) => audio.sfx('ratchet', { step: k + 1 }),
            onDone() {
              const x = spread(n, i);
              ctx.sparkles({ x, y: 176 }, 4);
              puff(ctx, root, { x: x + 20, y: 142 }, 30);
            },
          }),
        );
        await workAll(ctx, works, { onDone: (w, k) => ctx.count(k, w.el) });
        await scope.wait(600);
        adopt(works.map((w) => w.el), b, CARD);
      },
      async levers(b, set) {
        const n = plan.levers.length;
        const works = plan.levers.map((c, i) =>
          makeWork(ctx, {
            rect: { x: spread(n, i, 118) - 42, y: 212, w: 84, h: 136 },
            total: 2,
            stride: 36,
            way: WAY_DOWN,
            build(node) {
              const knob = art(node, { x: 2, y: 6, w: 80, h: 52 }, knobSvg(c));
              return (p) => {
                knob.style.transform = `translateY(${U(36 * p)})`;
              };
            },
            sound: (k) => audio.sfx('engine-room.lever', { step: k + i }),
            onDone() {
              set.lamps[i].innerHTML = lampSvg(c, true);
              ctx.sparkles({ x: spread(n, i, 118), y: 165 }, 4);
            },
          }),
        );
        await workAll(ctx, works, { onDone: (w, k) => ctx.count(k, w.el) });
        await scope.wait(600);
        adopt(works.map((w) => w.el), b, CARD);
      },
    };

    const steps: Step[] = plan.modules.map((m, k) => ({
      id: m,
      caption: `act_engine_room_${m}`,
      icon: moduleIcon(m, plan),
      async run() {
        let b = first;
        let set = firstSet;
        if (k > 0) {
          const coming = nextBoard(boards[m]);
          b = board as unknown as HTMLElement;
          set = furnish(m, b);
          await coming;
        }
        help.gift(moduleIcon(m, plan));
        ctx.somethingNew(MODULES, m, view.node);
        await jobs[m](b, set);
        if (k === 0) view.wake();
      },
    }));
    steps.push({
      id: 'go',
      caption: 'act_engine_room_go',
      icon: gripSvg(plan.colour),
      async run() {
        const coming = nextBoard(goBoard(plan));
        const b = board as unknown as HTMLElement;
        const glass = windowIn(b, { ...WINDOW, x: WINDOW.x - CARD.x, y: WINDOW.y - CARD.y }, 18);
        const ahead = art(glass, { x: 0, y: 0, w: WINDOW.w, h: WINDOW.h }, aheadSvg());
        ahead.style.transformOrigin = '50% 59%';
        on(b, { x: 217, y: 292, w: 260, h: 60 }, slotSvg());
        await coming;
        const w = makeWork(ctx, {
          rect: { x: 205, y: 274, w: 284, h: 92 },
          total: 3,
          stride: 46,
          way: [{ x: -86, y: 0 }, { x: -30, y: 0 }, { x: 30, y: 0 }],
          at: (c) => ({ x: 250 + c * 65, y: 318 }),
          build(node) {
            const grip = art(node, { x: 4, y: 6, w: 84, h: 84 }, gripSvg(plan.colour));
            return (p) => {
              grip.style.transform = `translateX(${U((p / 3) * 192)})`;
              if (!motion.reduced) ahead.style.transform = `scale(${(1 + 0.22 * p).toFixed(3)})`;
            };
          },
          sound: (n) => audio.sfx('engine-room.lever', { step: n }),
        });
        await workAll(ctx, [w]);
        audio.sfx('engine-room.wake');
        view.wake(true);
        adopt([w.el], b, CARD);
        await scope.wait(500);
      },
    });

    const saved: HomePiece = { id: 'engine-room.tram', style: vehicle, fabric: fabric(plan.colour), trim: { kind: 'none', color: plan.colour }, by: 'p2' };
    await project(ctx, steps, {
      draft: {
        save: () => ({ job: root.dataset.job }),
        load(data) {
          if ((data as { job?: unknown } | null)?.job !== root.dataset.job) return false;
          // The board of the next job comes into the empty card.
          board?.remove();
          board = null;
          view.wake();
          return true;
        },
      },
    });
    ctx.keep({ home: [saved] });

    /* Everybody gets in, and the city goes by. */
    ctx.caption('all_fixed');
    view.away();
    const strip = root.querySelector<HTMLElement>('.act-steps');
    if (strip) void animate(strip, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 }, scope);
    tram.node.classList.remove('is-asleep');
    tram.node.classList.add('is-glad');
    await card.grow(false);
    card.el.remove();
    help.sing({ x: 347, y: 150 });
    for (let i = 1; i <= plan.riders.length; i += 1) {
      const svg = tram.inner.firstElementChild;
      if (svg) svg.outerHTML = vehicleSvg(vehicle, plan.colour, plan.riders.slice(0, i), true).replace('<svg', '<svg style="display:block;width:100%;height:100%;overflow:visible"');
      audio.sfx('step', { step: 2 + i });
      void tram.hop(0.3);
      await scope.wait(330);
    }
    audio.sfx('engine-room.ding');
    await scope.wait(500);

    const back = root.parentElement?.querySelector<HTMLElement>('.act-backdrop');
    const city = pic(root, { x: -76, y: 0, w: CITY.w, h: CITY.h }, citySvg());
    root.prepend(city);
    const end = U(-(CITY.w - 846));
    if (motion.reduced) {
      await animate(city, [{ opacity: 0 }, { opacity: 1 }], { duration: 600 }, scope);
    } else {
      tram.node.classList.add('is-rolling');
      tram.inner.classList.add('bf-hum');
      ctx.actorChar?.classList.add('is-rolling');
      audio.sfx('go');
      const flip = ownerLeft(ctx) ? ' scaleX(-1)' : '';
      const ride = { duration: 5200, easing: 'cubic-bezier(0.45, 0, 0.45, 1)' };
      if (back) void animate(back, [{ transform: `translateX(0)${flip}` }, { transform: `translateX(${U(-CITY.w)})${flip}` }], ride, scope);
      await animate(city, [{ transform: `translateX(${U(846)})` }, { transform: `translateX(${end})` }], ride, scope);
      ctx.actorChar?.classList.remove('is-rolling');
      tram.node.classList.remove('is-rolling');
      tram.inner.classList.remove('bf-hum');
    }
    audio.sfx('engine-room.ding', { gain: 0.8 });
    await tram.hop(0.6);
    return { creations: { home: [saved] } };
  },
};

export default def;

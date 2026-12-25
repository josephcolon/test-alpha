/**
 * The fix-it shop: screws and engines (player two track, delight).
 * Somebody rolls in with trouble under a lid. Five jobs: gears that must turn
 * together, an engine that misses its parts, a dim headlight, a bent
 * bumper, and from level 3 loose wires. From level 4 a repair ends with
 * polish, a sticker or stripes. Planned in fix-it-plan.ts.
 */
import { audio } from '../../audio';
import { animate, motion } from '../../core/anim';
import { U } from '../../core/dom';
import { state } from '../../state';
import { at, svg } from '../../art/toy';
import type { DyeColor } from '../../core/types';
import type { Rect } from '../../world/layout';
import {
  BUMPER,
  BUMPER_HOLES,
  bulbGhost,
  bulbTile,
  bubbleSvg,
  bumperBar,
  bumperFront,
  dentSvg,
  DENTS,
  emblems,
  ENGINE_AT,
  engineBlock,
  enginePart,
  enginePartGhost,
  enginePartTile,
  GEAR_AT,
  gearGhost,
  gearSprite,
  gearTile,
  insideSvg,
  LAMP,
  LAMP_HOLES,
  lampOn,
  plugSvg,
  socketAt,
  socketSvg,
  wireSvg,
  lampBack,
  lampGlow,
  lensSvg,
  LID,
  LID_HOLES,
  lidSvg,
} from '../draw-fix-it';
import { finishSteps, lookClosely, makeDent, openShop, toolStep, trayFor, type Shop, type Trouble } from '../fix-it';
import { GEAR_R, GEAR_TEETH, LID_SCREWS, BULB_SHELF, PANEL_SHELF, planWires, planBulb, planEngine, planGears, planReward, TURNS, VISITOR_SHELF, VISITORS, visitorKey, type PanelJob, type Reward } from '../fix-it-plan';
import { TOOL_PICTURES } from '../hands-art';
import { fitParts, makeFastener, makePart, makePump, makeRub, workAll, type Handy } from '../hands';
import type { ActivityCtx, ActivityDef, Point } from '../kit';
import { project, type Step } from '../project';

const SIZE = 80;
const sq = (p: Point, half: number): Rect => ({ x: p.x - half, y: p.y - half, w: half * 2, h: half * 2 });
const counting = (ctx: ActivityCtx) => ({ onDone: (b: Handy, k: number): void => ctx.count(k, b.el) });
type Count = 2 | 3 | 4;

/** Screws (or bolts) over a list of holes given round a point. */
function fasteners(ctx: ActivityCtx, holes: ReadonlyArray<readonly [number, number]>, o: Point, kind: 'screw' | 'bolt', dir: 'in' | 'out'): Handy[] {
  return holes.map(([x, y]) => makeFastener(ctx, ctx.root, { x: o.x + x, y: o.y + y - SIZE * 0.16, size: SIZE, kind, dir, turns: TURNS[ctx.level], metal: kind === 'screw' ? 'gold' : 'silver' }));
}

/** A lid held by screws: a step that opens it and a step that closes it. */
function lidSteps(ctx: ActivityCtx, shop: Shop, emblem: string): { open: Step; close: Step; lid: HTMLElement } {
  const n = LID_SCREWS[ctx.level] as Count;
  const lid = shop.layer(LID, lidSvg(shop.tone, n, emblem));
  lid.style.transformOrigin = '50% 0';
  const O = { x: 0, y: 0 };
  const up = motion.reduced ? 'scaleY(1)' : 'scaleY(0.04)';
  const swing = async (open: boolean): Promise<void> => {
    const shut = { transform: 'scaleY(1)', opacity: 1 };
    const wide = { transform: up, opacity: 0 };
    const near = { transform: motion.reduced ? 'scaleY(1)' : 'scaleY(0.2)', opacity: 1, offset: open ? 0.8 : 0.2 };
    audio.sfx('door', { gain: 0.7 });
    await animate(lid, open ? [shut, near, wide] : [wide, near, shut], { duration: 560 }, ctx.scope);
  };
  return {
    lid,
    open: {
      id: 'unscrew',
      caption: 'unscrew',
      icon: TOOL_PICTURES.driver(),
      async run() {
        shop.gift(TOOL_PICTURES.driver());
        const all = fasteners(ctx, LID_HOLES[n], O, 'screw', 'out');
        await workAll(ctx, all, counting(ctx));
        for (const b of all) b.el.remove();
        lid.style.zIndex = '4';
        await swing(true);
      },
    },
    close: {
      id: 'screw-in',
      caption: 'screw_in',
      icon: TOOL_PICTURES.screw(),
      async run() {
        await swing(false);
        shop.gift(TOOL_PICTURES.screw());
        const all = fasteners(ctx, LID_HOLES[n], O, 'screw', 'in');
        await workAll(ctx, all, counting(ctx));
        shop.adopt(all.map((b) => b.el));
        for (const b of all) b.el.style.zIndex = '5';
      },
    },
  };
}

/* ---------- Gears ---------- */

function gears(ctx: ActivityCtx, shop: Shop): Step[] {
  const plan = planGears(ctx.level, ctx.rng);
  shop.draw('plain', insideSvg(shop.tone));
  const ghosts = plan.places.map((k) => {
    const p = GEAR_AT[k as keyof typeof GEAR_AT];
    const r = GEAR_R[k] + 8;
    // Beginners also see the colour of the gear that belongs there.
    return { k, p, el: shop.layer(sq(p, r), svg(`${-r} ${-r} ${2 * r} ${2 * r}`, gearGhost(k, ctx.level === 1)), 'fix-ghost') };
  });
  const { open, close, lid } = lidSteps(ctx, shop, emblems.gears);
  lid.style.zIndex = '4';
  const turning: HTMLElement[] = [];
  return [
    toolStep(ctx, shop, 'driver', ctx.level),
    open,
    {
      id: 'gears',
      caption: 'fixit_gears',
      icon: gearTile('middle'),
      async run() {
        const all = trayFor(plan.tray.length);
        let left = plan.tray.map((k, i) => ({ k, tile: all[i] }));
        for (const [i, g] of ghosts.entries()) {
          g.el.classList.add('is-now');
          shop.gift(bubbleSvg());
          const half = GEAR_R[g.k] + 7;
          await shop.pick({
            options: left.map((x) => ({ key: x.k, correct: x.k === g.k })),
            tiles: left.map((x) => x.tile),
            art: gearTile,
            to: sq(g.p, half),
            placed: gearSprite,
            more: i < ghosts.length - 1,
          });
          left = left.filter((x) => x.k !== g.k);
          g.el.remove();
          const seated = shop.layer(sq(g.p, half), gearSprite(g.k));
          seated.style.setProperty('--t', `${GEAR_TEETH[g.k] * 0.26}s`);
          if (i === 1) seated.classList.add('fix-turn--back');
          turning.push(seated);
        }
        // Now they all turn together.
        audio.sfx('roll', { gain: 0.6 });
        for (const t of turning) t.classList.add('fix-turn');
        ctx.sparkles({ x: 250, y: 240 }, 8);
        await ctx.scope.wait(1700);
      },
    },
    close,
  ];
}

/* ---------- The engine ---------- */

function engine(ctx: ActivityCtx, shop: Shop): Step[] {
  const plan = planEngine(ctx.level, ctx.rng);
  shop.draw('plain', insideSvg(shop.tone));
  const block = shop.layer({ x: 150, y: 132, w: 200, h: 224 }, svg('150 132 200 224', engineBlock()));
  const box = '-46 -42 92 84';
  const at2 = (p: Point): Rect => ({ x: p.x - 46, y: p.y - 42, w: 92, h: 84 });
  const inBlock = (r: Rect): Partial<CSSStyleDeclaration> => ({ left: U(r.x - 150), top: U(r.y - 132) });
  const ghosts = plan.places.map((k, i) => {
    const r = at2(ENGINE_AT[i]);
    const e = shop.layer(r, svg(box, enginePartGhost(k, ctx.level === 1)), 'fix-ghost');
    Object.assign(e.style, inBlock(r));
    block.append(e);
    return { k, r, el: e };
  });
  const { open, close, lid } = lidSteps(ctx, shop, emblems.engine);
  lid.style.zIndex = '4';
  let fan: HTMLElement | null = null;
  return [
    open,
    {
      id: 'parts',
      caption: 'fixit_part',
      icon: enginePartTile('battery'),
      async run() {
        const all = trayFor(plan.tray.length);
        let left = plan.tray.map((k, i) => ({ k, tile: all[i] }));
        for (const [i, g] of ghosts.entries()) {
          g.el.classList.add('is-now');
          shop.gift(bubbleSvg());
          await shop.pick({
            options: left.map((x) => ({ key: x.k, correct: x.k === g.k })),
            tiles: left.map((x) => x.tile),
            art: enginePartTile,
            to: g.r,
            placed: (k) => svg(box, enginePart(k)),
            more: i < ghosts.length - 1,
          });
          left = left.filter((x) => x.k !== g.k);
          g.el.remove();
          const seated = shop.layer(g.r, svg(box, enginePart(g.k)));
          Object.assign(seated.style, inBlock(g.r));
          block.append(seated);
          if (g.k === 'fan') fan = seated;
        }
      },
    },
    {
      id: 'oil',
      caption: 'fixit_oil',
      icon: TOOL_PICTURES.pump(),
      async run() {
        shop.gift(bubbleSvg());
        // A glass that fills with every push: full means ready.
        const glass = shop.layer({ x: 366, y: 160, w: 44, h: 160 }, svg('0 0 44 160', `<rect x="2" y="0" width="40" height="160" rx="18" fill="#fffaf0"/><rect x="8" y="7" width="28" height="146" rx="13" fill="#e4dff1"/>`));
        const oil = shop.layer({ x: 374, y: 169, w: 28, h: 142 }, svg('0 0 28 142', '<rect width="28" height="142" rx="13" fill="#f7c04a"/><rect x="5" y="8" width="5" height="126" rx="2.5" fill="#fff0b0"/>'));
        oil.style.transformOrigin = '50% 100%';
        oil.style.transform = 'scaleY(0.12)';
        let was = 0.12;
        const pump = makePump(ctx, ctx.root, {
          rect: { x: 432, y: 178, w: 96, h: 128 },
          pushes: 4,
          onAir(f) {
            void animate(oil, [{ transform: `scaleY(${was})` }, { transform: `scaleY(${f})` }], { duration: 320 }, ctx.scope);
            was = f;
          },
        });
        await workAll(ctx, [pump]);
        // It hums.
        audio.sfx('go', { gain: 0.6 });
        block.classList.add('fix-hum');
        if (fan) {
          fan.style.setProperty('--t', '1.6s');
          fan.classList.add('fix-turn');
        }
        ctx.sparkles({ x: 250, y: 240 }, 8);
        await ctx.scope.wait(1500);
        pump.el.remove();
        glass.remove();
        oil.remove();
      },
    },
    close,
  ];
}

/* ---------- The headlight ---------- */

function light(ctx: ActivityCtx, shop: Shop): Step[] {
  const n = LID_SCREWS[ctx.level] as Count;
  const { bulb, options } = planBulb(ctx.level, ctx.rng, ctx.supplies(BULB_SHELF));
  const O: Point = { x: LAMP.x, y: LAMP.y };
  shop.draw('plain', at(LAMP.x, LAMP.y, lampBack(n)));
  const ghost = shop.layer(sq(O, 44), svg('-44 -44 88 88', bulbGhost(bulb)), 'fix-ghost');
  const old = shop.layer(sq(O, 44), bulbTile(bulb, false));
  const lens = shop.layer(sq(O, LAMP.r + 6), lensSvg(n, true));
  const lift = motion.reduced ? 'translateY(0)' : `translateY(${U(-60)}) scale(1.06)`;
  return [
    {
      id: 'unscrew',
      caption: 'unscrew',
      icon: TOOL_PICTURES.driver(),
      async run() {
        shop.gift(TOOL_PICTURES.driver());
        const all = fasteners(ctx, LAMP_HOLES[n], O, 'screw', 'out');
        await workAll(ctx, all, counting(ctx));
        for (const b of all) b.el.remove();
        audio.sfx('rustle');
        await animate(lens, [{ transform: 'translateY(0)', opacity: 1 }, { transform: lift, opacity: 0 }], { duration: 520 }, ctx.scope);
      },
    },
    {
      id: 'old-bulb',
      caption: 'fixit_old_bulb',
      icon: bulbTile(bulb, false),
      async run() {
        old.remove();
        const part = makePart(ctx.root, { rect: sq(O, 44), to: { x: 160, y: 284, w: 66, h: 66 }, markup: bulbTile(bulb, false), cls: 'act-part--bare fix-old' });
        await fitParts(ctx, [part], { onFit: () => void animate(part.el, [{ opacity: 1 }, { opacity: 0 }], { duration: 420 }, ctx.scope) });
        part.el.remove();
      },
    },
    {
      id: 'bulb',
      caption: 'fixit_bulb',
      icon: bulbTile(bulb),
      async run() {
        shop.gift(bubbleSvg());
        await shop.aside(true);
        ghost.classList.add('is-now');
        await shop.pick({ options, art: (b) => bulbTile(b), to: sq(shop.asidePoint(O), 44 * 0.8) });
        ghost.remove();
        const glow = shop.layer(sq(O, 100), lampGlow(bulb));
        shop.layer(sq(O, 44), bulbTile(bulb));
        audio.sfx('glow');
        void animate(glow, [{ opacity: 0 }, { opacity: 1 }], { duration: 600 }, ctx.scope);
        await ctx.scope.wait(500);
        await shop.aside(false);
      },
    },
    {
      id: 'wipe',
      caption: 'fixit_wipe',
      icon: TOOL_PICTURES.cloth(),
      async run() {
        shop.gift(TOOL_PICTURES.cloth());
        lens.innerHTML = lensSvg(n, false);
        lens.style.zIndex = '4';
        audio.sfx('fit');
        await animate(lens, [{ transform: lift, opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], { duration: 480 }, ctx.scope);
        const r = 78;
        const rub = makeRub(ctx, ctx.root, { rect: sq(O, r), look: 'dust', tool: 'cloth', spots: [{ x: r - 28, y: r - 18, r: 32 }, { x: r + 30, y: r + 4, r: 30 }, { x: r - 6, y: r + 34, r: 28 }] });
        await workAll(ctx, [rub]);
        rub.el.remove();
      },
    },
    {
      id: 'screw-in',
      caption: 'screw_in',
      icon: TOOL_PICTURES.screw(),
      async run() {
        shop.gift(TOOL_PICTURES.screw());
        const all = fasteners(ctx, LAMP_HOLES[n], O, 'screw', 'in');
        await workAll(ctx, all, counting(ctx));
        shop.adopt(all.map((b) => b.el));
        for (const b of all) b.el.style.zIndex = '5';
      },
    },
  ];
}

/* ---------- The bumper ---------- */

function bumper(ctx: ActivityCtx, shop: Shop, reward: Reward | null): Step[] {
  const n = ctx.level === 1 ? 2 : 3;
  const mine = shop.visitor === 'truck' ? (reward?.slot === 'bumper' ? reward.piece : state.progress.creations.truck.bumper) : null;
  const color = mine?.fabric.color ?? ctx.rng.pick<DyeColor>(['silver', 'aqua', 'yellow', 'pink']);
  const O = { x: 0, y: 0 };
  shop.draw('plain', bumperFront(shop.tone));
  const bar = shop.layer(BUMPER, bumperBar(color, n));
  const dents = DENTS.map(([x, y]) => {
    const d = shop.layer({ x: x - 42, y: y - 30, w: 84, h: 63 }, dentSvg());
    bar.append(d);
    d.style.left = U(x - 42 - BUMPER.x);
    d.style.top = U(y - 30 - BUMPER.y);
    return d;
  });
  const hang = motion.reduced ? 'rotate(0deg)' : 'rotate(-4deg)';
  bar.style.transform = hang;
  const holes = BUMPER_HOLES[n];
  return [
    toolStep(ctx, shop, 'spanner', ctx.level),
    {
      id: 'bolts-off',
      caption: 'fixit_bolts_off',
      icon: TOOL_PICTURES.spanner(),
      async run() {
        shop.gift(TOOL_PICTURES.spanner());
        await animate(bar, [{ transform: hang }, { transform: 'rotate(0deg)' }], { duration: 300 }, ctx.scope);
        const all = fasteners(ctx, holes, O, 'bolt', 'out');
        await workAll(ctx, all, counting(ctx));
        for (const b of all) b.el.remove();
      },
    },
    {
      id: 'dents',
      caption: 'fixit_dents',
      icon: TOOL_PICTURES.hammer(),
      async run() {
        shop.gift(TOOL_PICTURES.hammer());
        for (const d of dents) d.remove();
        const all = DENTS.map(([x, y]) => makeDent(ctx, ctx.root, { x, y, art: dentSvg() }));
        await workAll(ctx, all, counting(ctx));
        for (const d of all) d.el.remove();
      },
    },
    {
      id: 'polish',
      caption: 'fixit_wipe',
      icon: TOOL_PICTURES.cloth(),
      async run() {
        shop.gift(TOOL_PICTURES.cloth());
        const rub = makeRub(ctx, ctx.root, { rect: BUMPER, look: 'dust', tool: 'cloth', spots: [{ x: 74, y: 50, r: 32 }, { x: 183, y: 54, r: 34 }, { x: 292, y: 50, r: 32 }] });
        await workAll(ctx, [rub]);
        rub.el.remove();
      },
    },
    {
      id: 'bolts-on',
      caption: 'tighten_bolts',
      icon: TOOL_PICTURES.bolt(),
      async run() {
        shop.gift(TOOL_PICTURES.bolt());
        const all = fasteners(ctx, holes, O, 'bolt', 'in');
        await workAll(ctx, all, counting(ctx));
        shop.adopt(all.map((b) => b.el));
      },
    },
  ];
}

/* ---------- Loose wires ---------- */

function wires(ctx: ActivityCtx, shop: Shop): Step[] {
  const plan = planWires(ctx.level, ctx.rng);
  const n = plan.places.length;
  shop.draw('plain', insideSvg(shop.tone));
  plan.places.forEach((c, i) => {
    const p = socketAt(i, n);
    shop.layer({ x: p.x - 76, y: p.y - 23, w: 100, h: 46 }, socketSvg(c));
  });
  const { open, close, lid } = lidSteps(ctx, shop, emblems.engine);
  lid.style.zIndex = '4';
  const lamps: HTMLElement[] = [];
  return [
    toolStep(ctx, shop, 'driver', ctx.level),
    open,
    {
      id: 'wires',
      caption: 'act_fix_it_panel_wires',
      icon: plugSvg(plan.places[0]),
      async run() {
        shop.gift(bubbleSvg());
        const tiles = trayFor(n);
        const parts = plan.tray.map((c, i) => {
          const p = socketAt(plan.places.indexOf(c), n);
          return makePart(ctx.root, { rect: tiles[i], to: { x: p.x - 8, y: p.y - 24, w: 50, h: 50 }, markup: plugSvg(c) });
        });
        await fitParts(ctx, parts, {
          onFit(p) {
            const c = plan.tray[parts.indexOf(p)];
            const i = plan.places.indexOf(c);
            p.el.style.opacity = '0';
            shop.layer(LID, wireSvg(i, n, c)).style.zIndex = '3';
            // Its lamp comes on: this one is right.
            const q = socketAt(i, n);
            const lit = shop.layer({ x: q.x - 81, y: q.y - 23, w: 46, h: 46 }, lampOn(c));
            lamps.push(lit);
            audio.sfx('glow', { gain: 0.6 });
            void animate(lit, [{ opacity: 0 }, { opacity: 1 }], { duration: 420 }, ctx.scope);
          },
        });
        for (const p of parts) p.el.remove();
      },
    },
    {
      id: 'dial',
      caption: 'act_fix_it_panel_dial',
      icon: TOOL_PICTURES.bolt(),
      async run() {
        const dial = makeFastener(ctx, ctx.root, { x: 446, y: 222, size: 110, kind: 'bolt', metal: 'red', turns: 3, noHole: true });
        await workAll(ctx, [dial]);
        audio.sfx('go', { gain: 0.6 });
        for (let round = 0; round < 2; round += 1) {
          for (const l of lamps) {
            void animate(l, [{ transform: 'scale(1)' }, { transform: motion.reduced ? 'scale(1)' : 'scale(1.35)', offset: 0.5 }, { transform: 'scale(1)' }], { duration: 420 }, ctx.scope);
            await ctx.scope.wait(150);
          }
        }
        ctx.sparkles({ x: 220, y: 240 }, 8);
        await ctx.scope.wait(400);
        shop.adopt([dial.el]);
        dial.el.style.zIndex = '2';
      },
    },
    close,
  ];
}

const STEPS: Record<PanelJob, (ctx: ActivityCtx, shop: Shop, reward: Reward | null) => Step[]> = { gears, engine, light, bumper, wires };
const TROUBLE: Record<PanelJob, Trouble> = { gears: 'panel', engine: 'panel', light: 'lamp', bumper: 'bumper', wires: 'panel' };

const def: ActivityDef = {
  id: 'fix-it-panel',
  track: 'p2',
  kind: 'delight',
  favourite: true,
  hasWrong: true,
  async run(ctx) {
    const job = ctx.draw(ctx.supplies(PANEL_SHELF));
    const near = VISITORS[job].filter((v) => ctx.supplies(VISITOR_SHELF).includes(v));
    const key = ctx.draw(near.map(visitorKey));
    const visitor = near.find((v) => visitorKey(v) === key) ?? near[0];
    const reward = visitor === 'truck' ? planReward(job, state.progress.creations.truck, ctx.rng.fork('reward')) : null;
    ctx.root.dataset.job = `${job}.${visitor}`;
    const shop = await openShop(ctx, visitor, TROUBLE[job]);
    const steps = STEPS[job](ctx, shop, reward);
    await lookClosely(shop);
    ctx.somethingNew(VISITOR_SHELF, visitor, ctx.root);
    await project(ctx, [...steps, ...finishSteps(ctx, shop, { sticker: 'act_fix_it_panel_sticker', before: steps.length })]);
    return shop.finish({ test: job === 'light' ? 'light' : job === 'bumper' ? 'drive' : 'work', reward });
  },
};

export default def;

/**
 * The tractor shop, on the farm (player two track, a delight): a tired tractor
 * rolls into the barn. Lift the lid, pull out what is worn, put in the new
 * parts, pour or wipe or bolt, and pull the starter until it runs. Then it
 * takes a cart full of whatever is chosen. Planned in draw-tractor-shop.ts.
 */
import { audio } from '../../audio';
import { animate, EASE, EASE_OUT, motion } from '../../core/anim';
import { fabric } from '../../core/creations';
import { U } from '../../core/dom';
import type { HomePiece } from '../../core/types';
import type { Rect } from '../../world/layout';
import { adopt, art, fadeIn, fadeOut, figure, helping, lookOn, makeCard, makePull, makeWork, pic, puff, puffing, setStage, WAY_DOWN, WAY_UP, windowIn } from '../big-fix';
import { dropSvg } from '../draw-big-fix';
import {
  barnSvg, barSvg, binSvg, canSvg, CARD, CARES, CART, cartSvg, cordSvg, engineSvg, fanBladesSvg, FLUID, glowSvg, handleSvg, lidSvg, LOADS, loadSvg, partSvg, PARTS, pilotSvg, planTractor, pulleySvg, SHELF_Y, slotRect, slotX, starterBoxSvg, starterSvg, tankSvg, TRACTOR, TRACTOR_COLOURS, tractorSvg, trayRect, zapSvg, type Care, type Load,
} from '../draw-tractor-shop';
import { fitParts, makeFastener, makePart, makeRub, workAll } from '../hands';
import { TOOL_PICTURES } from '../hands-art';
import { choice, pickAny, PLAY, row, type ActivityDef } from '../kit';
import { project, type Step } from '../project';

const GROUND = 336;

const def: ActivityDef = {
  id: 'tractor-shop',
  track: 'p2',
  kind: 'delight',
  places: ['farm'],
  favourite: true,

  async run(ctx) {
    const { root, scope } = ctx;
    const parts = ctx.supplies(PARTS);
    const cares = ctx.supplies(CARES);
    const lead = ctx.draw(parts);
    const care = ctx.draw(cares);
    const colour = ctx.rng.pick(TRACTOR_COLOURS);
    const plan = planTractor(ctx.level, ctx.rng, lead, care, { parts, cares, loads: ctx.supplies(LOADS) });
    const count = plan.slots.length;
    root.dataset.job = `${lead}.${plan.cares.join('+')}`;

    setStage(ctx, barnSvg());
    const stage = pic(root, { x: 0, y: 0, w: 694, h: 390 }, '');

    /* It rolls in, coughs and nods off. */
    const K = 1.28;
    const at: Rect = { x: 347 - (TRACTOR.w * K) / 2, y: GROUND - TRACTOR.ground * K, w: TRACTOR.w * K, h: TRACTOR.h * K };
    const tractor = figure(ctx, stage, at, tractorSvg(colour, plan.driver), { x: motion.reduced ? 0 : -580 });
    ctx.caption('act_tractor_shop');
    tractor.node.classList.add('is-rolling');
    audio.sfx('roll', { gain: 0.6 });
    await tractor.to({ x: 0 }, 1400, EASE_OUT);
    tractor.node.classList.remove('is-rolling');
    tractor.node.classList.add('is-asleep');
    const pipe = { x: at.x + 173 * K, y: at.y + 18 * K };
    puff(ctx, stage, pipe, 40, '#e9e3ee');
    audio.sfx('tractor-shop.putt', { step: 1 });
    void tractor.hop(0.4);
    await scope.wait(800);

    /* Under the bonnet. */
    const card = makeCard(ctx, CARD, { x: at.x + 150 * K, y: at.y + 90 * K });
    pic(card.el, { x: 0, y: 0, w: CARD.w, h: CARD.h }, engineSvg(plan.slots, colour));
    /** A picture over a place in the engine, in the card's own units. */
    const over = (i: number, r: Rect, markup: string, cls = '') => {
      const s = slotRect(count, i);
      return pic(card.el, { x: s.x - CARD.x + r.x, y: s.y - CARD.y + r.y, w: r.w, h: r.h }, markup, cls);
    };
    const pulleys = plan.slots.map((p, i) => (p === 'belt' ? [over(i, { x: 20, y: -1, w: 44, h: 44 }, pulleySvg(13)), over(i, { x: 20, y: 39, w: 44, h: 44 }, pulleySvg(16))] : []));
    const whole: Rect = { x: 0, y: 0, w: 84, h: 84 };
    const old = plan.slots.map((p, i) => over(i, whole, partSvg(p, plan.colours[i], true)));
    const grime = plan.slots.map((_, i) => ({ x: slotX(count, i) - CARD.x, y: 72 + (i % 2 ? 6 : -5), r: 37 }));
    const lid = pic(card.el, { x: 0, y: 0, w: CARD.w, h: SHELF_Y - CARD.y }, lidSvg(colour));
    lid.style.transformOrigin = '50% 0';
    // The box for old parts stands ready on the bench.
    const bin = pic(card.el, { x: 149, y: 154, w: 120, h: 84 }, binSvg());
    void card.grow(true);
    audio.sfx('door', { gain: 0.6 });
    await scope.wait(480);
    const view = lookOn(ctx, tractorSvg(colour, plan.driver, '146 48 86 86'));
    const help = helping(ctx, TOOL_PICTURES.spanner(), () => (view.node.isConnected ? view.node : tractor.inner));

    const steps: Step[] = [];
    const fitted: HTMLElement[] = [];

    steps.push({
      id: 'open',
      caption: 'act_tractor_shop_open',
      icon: handleSvg(),
      async run() {
        const w = makeWork(ctx, {
          rect: { x: 247, y: 176, w: 200, h: 100 },
          total: 3,
          stride: 30,
          way: WAY_UP,
          build(node) {
            const h = art(node, { x: 40, y: 46, w: 120, h: 34 }, handleSvg());
            return (p) => {
              const f = p / 3;
              lid.style.transform = `scaleY(${(1 - 0.9 * f).toFixed(3)})`;
              h.style.transform = `translateY(${U(-86 * f)})`;
              h.style.opacity = String(1 - Math.max(0, f - 0.7) * 3.3);
            };
          },
          sound: (n) => audio.sfx('ratchet', { step: 2 + n }),
        });
        await workAll(ctx, [w]);
        w.el.remove();
        audio.sfx('door', { gain: 0.5 });
        puff(ctx, root, { x: 300, y: 170 }, 44, '#e9e3ee');
        puff(ctx, root, { x: 400, y: 176 }, 36, '#e9e3ee');
        plan.slots.forEach((p, i) => ctx.somethingNew(PARTS, p, old[i]));
        await scope.wait(300);
      },
    });

    const careStep: Record<Care, Step> = {
      wipe: {
        id: 'wipe',
        caption: 'fixit_wipe',
        icon: TOOL_PICTURES.cloth(),
        async run() {
          help.gift(TOOL_PICTURES.cloth());
          const rub = makeRub(ctx, root, { rect: { x: CARD.x + 6, y: 146, w: CARD.w - 12, h: 104 }, look: 'mud', tool: 'cloth', passes: 1, spots: grime.map((g) => ({ x: g.x - 6, y: g.y + CARD.y - 146, r: g.r })) });
          await workAll(ctx, [rub]);
          rub.el.remove();
        },
      },
      bolts: {
        id: 'bolts',
        caption: 'tighten_bolts',
        icon: TOOL_PICTURES.bolt(),
        async run() {
          help.gift(TOOL_PICTURES.bolt());
          const bar = pic(card.el, BAR, barSvg(count));
          audio.sfx('fit');
          await animate(bar, [{ transform: `translateY(${U(motion.reduced ? 0 : 60)})`, opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], { duration: 420 }, scope);
          const all = plan.slots.map((_, i) => boltAt(i));
          await workAll(ctx, all, { onDone: (b, k) => ctx.count(k, b.el) });
          const held = hold(bar, all.map((b) => b.el));
          await animate(held, [{ transform: 'translateY(0) scale(1)' }, { transform: HELD }], { duration: 360 }, scope);
        },
      },
      oil: pourStep('oil'),
      water: pourStep('water'),
    };
    function pourStep(kind: 'oil' | 'water'): Step {
      return {
        id: kind,
        caption: kind === 'oil' ? 'act_tractor_shop_oil' : 'act_tractor_shop_water',
        icon: canSvg(kind),
        async run() {
          help.gift(dropSvg(FLUID[kind].main));
          const f = FLUID[kind];
          const scene = pic(root, { x: 0, y: 0, w: 694, h: 390 }, '');
          const T: Rect = { x: 168, y: SHELF_Y + 8, w: 200, h: 92 };
          const glass = windowIn(scene, { x: T.x + 8, y: T.y + 26, w: T.w - 16, h: T.h - 34 }, 14);
          glass.style.background = '#8d86ae';
          const fluid = art(glass, { x: 0, y: 0, w: T.w - 16, h: 70 }, `<svg viewBox="0 0 184 70" preserveAspectRatio="none"><path d="M0 6Q23 0 46 6T92 6T138 6T184 6V70H0Z" fill="${f.main}"/><path d="M0 6Q23 0 46 6T92 6T138 6T184 6V12Q161 6 138 12T92 12T46 12T0 12Z" fill="${f.light}"/></svg>`);
          pic(scene, T, tankSvg());
          void fadeIn(ctx, scene);
          const w = makeWork(ctx, {
            rect: { x: 384, y: 264, w: 150, h: 100 },
            total: 4,
            stride: 44,
            build(node) {
              // The stream falls from the spout into the funnel.
              const stream = art(node, { x: -52, y: 18, w: 14, h: 40 }, `<svg viewBox="0 0 14 40"><rect x="3" width="8" height="40" rx="4" fill="${f.main}"/><rect x="4.4" width="2.6" height="36" rx="1.3" fill="${f.light}"/></svg>`);
              const can = art(node, { x: 4, y: 0, w: 146, h: 96 }, canSvg(kind));
              can.style.transformOrigin = '64% 60%';
              return (p) => {
                fluid.style.transform = `translateY(${U(54 * (1 - p / 4) + 1)})`;
                const tilt = p <= 0 || p >= 4 ? 0 : Math.min(1, p * 2.5, (4 - p) * 4);
                can.style.transform = `translate(${U(-34 * tilt)}, ${U(-4 * tilt)}) rotate(${(-17 * tilt).toFixed(1)}deg)`;
                stream.style.opacity = tilt > 0.8 ? '1' : '0';
              };
            },
            sound: (n) => audio.sfx('tractor-shop.pour', { step: n }),
          });
          await workAll(ctx, [w]);
          ctx.sparkles({ x: T.x + T.w / 2, y: T.y + 50 }, 4);
          await Promise.all([fadeOut(ctx, scene), fadeOut(ctx, w.el)]);
        },
      };
    }

    if (plan.cares.includes('wipe')) {
      steps.push({ ...careStep.wipe });
    }
    steps.push(
      {
        id: 'pull',
        caption: 'act_tractor_shop_pull',
        icon: partSvg(plan.slots[0], plan.colours[0], true),
        async run() {
          old.forEach((o) => o.remove());
          const all = plan.slots.map((p, i) => makePull(ctx, { rect: slotRect(count, i), markup: partSvg(p, plan.colours[i], true), bin: { x: 347, y: 292 } }));
          await workAll(ctx, all);
          await scope.wait(240);
          await fadeOut(ctx, bin);
        },
      },
      {
        id: 'fit',
        caption: 'act_tractor_shop_fit',
        icon: partSvg(plan.slots[0], plan.colours[0]),
        async run() {
          view.wake();
          const all = plan.tray.map((i, k) => makePart(root, { rect: trayRect(count, k), to: slotRect(count, i), markup: partSvg(plan.slots[i], plan.colours[i]) }));
          help.gift(TOOL_PICTURES.spanner());
          await fitParts(ctx, all, {
            onFit(p, n) {
              audio.sfx('seat', { gain: 0.6 });
              ctx.count(n, p.el);
            },
          });
          seat();
          for (const p of all) p.el.remove();
        },
      },
      ...plan.cares.filter((c) => c !== 'wipe').map((c) => careStep[c]),
    );
    // The dirt is there from the start when there is some to wipe.
    let dirt: HTMLElement | null = null;
    if (plan.cares.includes('wipe')) {
      dirt = makeDirt();
      const wipe = steps.find((s) => s.id === 'wipe');
      if (wipe) {
        const run = wipe.run;
        wipe.run = (c) => {
          const done = run(c);
          dirt?.remove();
          return done;
        };
      }
    }
    function makeDirt(): HTMLElement {
      // The same spots the cloth will find, under the lid until it opens.
      const probe = makeRub(ctx, card.el, { rect: { x: 6, y: 146 - CARD.y, w: CARD.w - 12, h: 104 }, look: 'mud', tool: 'cloth', passes: 1, spots: grime.map((g) => ({ x: g.x - 6, y: g.y + CARD.y - 146, r: g.r })) }).el;
      const still = pic(card.el, { x: 6, y: 146 - CARD.y, w: CARD.w - 12, h: 104 }, '');
      for (const spot of [...probe.children]) if (!spot.classList.contains('act-toolhold')) still.append(spot);
      probe.remove();
      card.el.insertBefore(still, lid);
      return still;
    }

    /** The new parts belong to the engine from now on. */
    function seat(): void {
      plan.slots.forEach((p, i) => {
        const e = over(i, whole, partSvg(p, plan.colours[i]));
        card.el.insertBefore(e, lid);
        fitted[i] = e;
      });
    }
    const BAR: Rect = { x: 0, y: SHELF_Y - CARD.y - 6, w: CARD.w, h: 60 };
    const boltAt = (i: number, done = false) => makeFastener(ctx, root, { x: slotX(count, i), y: SHELF_Y + 8, size: 82, kind: 'bolt', turns: count > 3 ? 2 : 3, done });
    /** The bar with its bolts becomes part of the engine; it lies under the parts, out of the way of what comes next. */
    const HELD = `translateY(${U(-34)}) scale(1, 0.52)`;
    function hold(bar: HTMLElement, bolts: readonly HTMLElement[]): HTMLElement {
      const held = pic(card.el, { x: 0, y: 0, w: CARD.w, h: CARD.h }, '');
      held.append(bar);
      adopt(bolts, held, CARD);
      held.style.transformOrigin = `50% ${U(SHELF_Y - CARD.y + 20)}`;
      card.el.insertBefore(held, lid);
      return held;
    }

    /** One part comes alive. */
    const alive = (i: number): void => {
      const e = fitted[i];
      if (!e || e.dataset.alive) return;
      e.dataset.alive = 'true';
      const s = slotRect(count, i);
      const c = { x: s.x + 42, y: s.y + 42 };
      ctx.sparkles(c, 4);
      const layer = (r: Rect, markup: string, cls = ''): HTMLElement => {
        const d = over(i, r, markup, cls);
        card.el.insertBefore(d, lid);
        return d;
      };
      const kind = plan.slots[i];
      if (kind === 'belt') {
        for (const [k, p] of pulleys[i].entries()) {
          p.classList.add('bf-turn');
          p.style.setProperty('--t', k ? '1.9s' : '1.5s');
        }
      } else if (kind === 'fan') {
        const f = layer(whole, fanBladesSvg(plan.colours[i]), 'bf-turn');
        f.style.setProperty('--t', '1.4s');
      } else if (kind === 'plug' || kind === 'battery') {
        const g = layer(whole, glowSvg());
        card.el.insertBefore(g, e);
        void fadeIn(ctx, g, 600);
        if (kind === 'plug') void fadeIn(ctx, layer({ x: 50, y: 46, w: 34, h: 34 }, zapSvg()), 500);
      }
      if (kind !== 'fan') e.classList.add('bf-hum');
    };

    steps.push({
      id: 'start',
      caption: 'act_tractor_shop_start',
      icon: starterSvg(),
      async run() {
        const scene = pic(root, { x: 0, y: 0, w: 694, h: 390 }, '');
        const [x, y] = [347, SHELF_Y + 2];
        const lamps = [0, 1, 2].map((i) => pic(scene, { x: 186 + i * 34, y: 300, w: 28, h: 28 }, pilotSvg(false)));
        // The cord runs up behind the box; only what is below it shows.
        const well = windowIn(scene, { x: x - 6, y: y + 22, w: 12, h: 110 }, 0);
        const cord = art(well, { x: 0, y: -100, w: 12, h: 120 }, cordSvg());
        void fadeIn(ctx, scene);
        help.gift(zapSvg());
        const pulled = { v: 0 };
        const w = makeWork(ctx, {
          rect: { x: x - 55, y: y + 6, w: 110, h: 92 },
          total: 3,
          stride: 40,
          way: WAY_DOWN,
          build(node) {
            const h = art(node, { x: 0, y: -16, w: 110, h: 92 }, starterSvg());
            return (p) => {
              // Out it comes with every pull, and back it goes.
              const f = p % 1 === 0 ? 0 : Math.sin((p % 1) * Math.PI);
              pulled.v = f;
              const d = `translateY(${U(motion.reduced ? 0 : 24 * f)})`;
              h.style.transform = d;
              cord.style.transform = d;
            };
          },
          sound: (n) => audio.sfx('tractor-shop.putt', { step: n }),
          onStep(n) {
            lamps[n - 1].innerHTML = pilotSvg(true);
            scope.after(200, () => {
              puff(ctx, root, { x: 500, y: 130 }, 30 + n * 6);
              alive(n - 1);
              if (n === 3) for (let i = 0; i < count; i += 1) alive(i);
              if (!motion.reduced) void animate(card.el, [{ transform: 'translateY(0)' }, { transform: `translateY(${U(-1.6 * n)})`, offset: 0.3 }, { transform: `translateY(${U(n)})`, offset: 0.65 }, { transform: 'translateY(0)' }], { duration: 420, easing: EASE }, scope);
            }, 'anim');
          },
        });
        pic(scene, { x: x - 80, y: y - 4, w: 160, h: 40 }, starterBoxSvg());
        w.el.style.zIndex = '2';
        await workAll(ctx, [w]);
        audio.sfx('tractor-shop.runs');
        view.wake(true);
        if (!motion.reduced) void view.node.classList.add('bf-hum');
        // A moment to watch it all turn.
        await scope.wait(1500);
        void fadeOut(ctx, scene);
        void fadeOut(ctx, w.el);
      },
    });

    await project(ctx, steps, {
      draft: {
        save: () => ({ job: root.dataset.job }),
        load(data, done) {
          if ((data as { job?: unknown } | null)?.job !== root.dataset.job) return false;
          const past = new Set(steps.slice(0, done).map((s) => s.id));
          if (past.has('open')) lid.style.transform = 'scaleY(0.1)';
          if (past.has('wipe')) dirt?.remove();
          if (past.has('pull')) {
            for (const o of old) o.remove();
            bin.remove();
          }
          if (past.has('fit')) {
            view.wake();
            seat();
          }
          if (past.has('bolts')) hold(pic(card.el, BAR, barSvg(count)), plan.slots.map((_, i) => boltAt(i, true).el)).style.transform = HELD;
          return true;
        },
      },
    });

    /* The lid comes down, and off it goes with a cart. */
    ctx.caption('act_tractor_shop_load');
    view.away();
    const strip = root.querySelector<HTMLElement>('.act-steps');
    if (strip) void animate(strip, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 }, scope);
    void animate(lid, [{ transform: 'scaleY(0.1)' }, { transform: 'scaleY(1)' }], { duration: 360 }, scope);
    await scope.wait(280);
    tractor.node.classList.remove('is-asleep');
    tractor.node.classList.add('is-glad');
    await card.grow(false);
    card.el.remove();
    const smoke = puffing(tractor.inner, { x: 173 * K, y: 14 * K }, 30);
    help.sing({ x: 347, y: 150 });
    // It moves back a little, so there is room for the cart and the tiles.
    const k2 = 0.72;
    await tractor.to({ k: k2, x: 92, y: 262 - GROUND }, 560);
    const CW = 1.14;
    const cartAt: Rect = { x: 150, y: 262 - CART.ground * CW, w: CART.w * CW, h: CART.h * CW };
    const cart = figure(ctx, stage, cartAt, cartSvg(colour, null), { x: motion.reduced ? 0 : -420 });
    cart.node.classList.add('is-rolling');
    audio.sfx('roll', { gain: 0.5 });
    await cart.to({ x: 0 }, 900, EASE_OUT);
    cart.node.classList.remove('is-rolling');
    audio.sfx('hook');
    const tiles = row(PLAY, 3, 88, 24, 276).map((r, i) => choice(root, r, true, 'rh-tile bf-tile', `<div class="bf-art">${loadSvg(plan.loads[i])}</div>`));
    plan.loads.forEach((l, i) => ctx.somethingNew(LOADS, l, tiles[i]));
    let load: Load = plan.loads[0];
    const i = await pickAny(ctx, tiles, {
      settleMs: 1500,
      maxMs: 9000,
      onPick(n) {
        load = plan.loads[n];
        cart.inner.innerHTML = cartSvg(colour, load);
        audio.sfx('flump');
        void cart.hop(0.6);
      },
    });
    load = plan.loads[i] ?? load;
    const saved: HomePiece = { id: 'tractor-shop.tractor', style: load, fabric: fabric(colour), trim: { kind: 'none', color: colour }, by: 'p2' };
    ctx.keep({ home: [saved] });
    for (const t of tiles) void fadeOut(ctx, t);
    ctx.caption('all_fixed');
    await Promise.all([tractor.to({ y: 0, k: 0.86, x: 100 }, 600), cart.to({ y: GROUND - 262 - 6, k: 1.12, x: -22 }, 600)]);
    audio.sfx('chime2');
    await tractor.hop(1);
    audio.sfx('go');
    for (const f of [tractor, cart]) f.node.classList.add('is-rolling');
    // It rolls to the middle and stops there with its load, for the praise.
    await Promise.all([tractor.to({ x: 196 }, 1500, EASE), cart.to({ x: 74 }, 1500, EASE)]);
    for (const f of [tractor, cart]) f.node.classList.remove('is-rolling');
    smoke.remove();
    await tractor.hop(1);
    return { creations: { home: [saved] } };
  },
};

export default def;

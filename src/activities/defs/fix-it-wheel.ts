/**
 * The fix-it shop: wheels (player two track, learning: counting, shapes, tools).
 * Somebody rolls in with wheel trouble. Six jobs: change a wheel, mend a flat
 * tyre, tighten a wobbly wheel, a new bar for the train engine's wheels, and
 * new spokes for the teammate's cart, and from level 3 the digger's track.
 * From level 4 a repair ends with polish, a sticker or stripes. Planned in fix-it-plan.ts.
 */
import { audio } from '../../audio';
import { animate, motion } from '../../core/anim';
import { U } from '../../core/dom';
import { state } from '../../state';
import { DYE, dyeDeep } from '../../art';
import type { DyeColor } from '../../core/types';
import {
  axlePlate,
  bigWheel,
  bubbleSvg,
  engineWheel,
  FLOWERS,
  flowerMarkup,
  flowerSvg,
  HOLES,
  hubcapSvg,
  leakSvg,
  LINK_AT,
  linkSvg,
  patchSvg,
  ROD,
  rodMarkup,
  rodTile,
  shapePiece,
  spokeGap,
  spokeSvg,
  TRACK,
  trackSvg,
  WHEEL,
  wheelTile,
  woodHub,
  woodRim,
  type BigWheel,
} from '../draw-fix-it';
import { at, stroke, svg } from '../../art/toy';
import { finishSteps, lookClosely, makeDent, openShop, toolStep, trayFor, type Shop } from '../fix-it';
import { planPatch, planReward, planRod, planWheel, readWheel, SPOKE_COLORS, TURNS, VISITOR_SHELF, VISITORS, visitorKey, WHEEL_SHELF, type Reward, type RodKey, type Shape, type WheelJob } from '../fix-it-plan';
import { TOOL_PICTURES } from '../hands-art';
import { fitParts, makeFastener, makeNail, makePart, makePump, makeRub, workAll, type Handy } from '../hands';
import { choice, pickAny, progressed, type ActivityCtx, type ActivityDef, type Point } from '../kit';
import { project, type Step } from '../project';
import type { Rect } from '../../world/layout';

const BOX: Rect = { x: WHEEL.x - 114, y: WHEEL.y - 114, w: 228, h: 228 };
const SIZE = 80;
const sq = (p: Point, half: number): Rect => ({ x: p.x - half, y: p.y - half, w: half * 2, h: half * 2 });

/** Bolts over the wheel's holes. */
function bolts(ctx: ActivityCtx, holes: 2 | 3 | 4, dir: 'in' | 'out', turns: number): Handy[] {
  return HOLES[holes].map(([x, y]) => makeFastener(ctx, ctx.root, { x: WHEEL.x + x, y: WHEEL.y + y - SIZE * 0.16, size: SIZE, kind: 'bolt', dir, turns, noHole: true }));
}
const counting = (ctx: ActivityCtx) => ({ onDone: (b: Handy, k: number): void => ctx.count(k, b.el) });

/* ---------- Change a wheel ---------- */

function change(ctx: ActivityCtx, shop: Shop, reward: Reward | null): Step[] {
  const plan = planWheel(ctx.curriculum.playerTwo.shapes, ctx.level, ctx.rng);
  // On the player's own truck the new wheel is the one it will keep (or the ones it already wears).
  const mine = shop.visitor === 'truck' ? (reward?.slot === 'wheels' ? reward.piece : state.progress.creations.truck.wheels)?.fabric.color : undefined;
  const colors: DyeColor[] = ctx.rng.shuffle<DyeColor>(['yellow', 'red', 'aqua', 'green', 'orange', 'pink']).filter((c) => c !== mine);
  // The rims are only for show: the middle (and later the bolt holes) says which one fits.
  const answer = `${plan.shape}-${plan.holes}` as const;
  const look = (key: (typeof plan.options)[number]['key'], old = false): BigWheel => {
    const w = readWheel(key);
    const c = (key === answer ? mine : undefined) ?? colors[old ? 0 : plan.options.findIndex((o) => o.key === key)] ?? 'yellow';
    return { rim: DYE[c], rimDeep: dyeDeep(c), shape: w.shape, holes: w.holes, lugs: shop.visitor === 'digger', old };
  };
  const turns = TURNS[ctx.level];
  shop.draw('arch', at(WHEEL.x, WHEEL.y, axlePlate(plan.shape, plan.holes, '#ffd65e')));
  let wheel = shop.layer(BOX, svg('-114 -114 228 228', bigWheel(look(answer, true), '#ffd65e')), 'fix-loose');
  return [
    toolStep(ctx, shop, 'spanner', ctx.level),
    {
      id: 'bolts-off',
      caption: 'fixit_bolts_off',
      icon: TOOL_PICTURES.spanner(),
      async run() {
        wheel.classList.remove('fix-loose');
        shop.gift(TOOL_PICTURES.spanner());
        const all = bolts(ctx, plan.holes, 'out', turns);
        await workAll(ctx, all, counting(ctx));
        for (const b of all) b.el.remove();
      },
    },
    {
      id: 'roll-off',
      caption: 'fixit_roll_off',
      icon: wheelTile(look(answer, true)),
      async run() {
        wheel.remove();
        const part = makePart(ctx.root, { rect: BOX, to: { x: 152, y: 262, w: 88, h: 88 }, markup: wheelTile(look(answer, true)), cls: 'act-part--bare fix-rolls' });
        ctx.scope.after(1, () => audio.sfx('rustle', { gain: 0.5 }), 'anim');
        await fitParts(ctx, [part], { onFit: () => void animate(part.el, [{ opacity: 1 }, { opacity: 0 }], { duration: 420 }, ctx.scope) });
        part.el.remove();
      },
    },
    {
      id: 'new-wheel',
      caption: 'fixit_which_wheel',
      icon: wheelTile(look(answer)),
      async run() {
        await shop.aside(true);
        await shop.pick({
          options: plan.options,
          art: (k) => wheelTile(look(k)),
          to: sq(shop.asidePoint(WHEEL), 114 * 0.8),
        });
        wheel = shop.layer(BOX, svg('-114 -114 228 228', bigWheel(look(answer), '#ffd65e')));
        await ctx.scope.wait(120);
        await shop.aside(false);
      },
    },
    {
      id: 'bolts-on',
      caption: 'tighten_bolts',
      icon: TOOL_PICTURES.bolt(),
      async run() {
        shop.gift(TOOL_PICTURES.bolt());
        const all = bolts(ctx, plan.holes, 'in', turns);
        await workAll(ctx, all, counting(ctx));
        shop.adopt(all.map((b) => b.el));
        // It spins freely again.
        if (!motion.reduced) {
          for (const b of all) void animate(b.el, [{ opacity: 1 }, { opacity: 0 }], { duration: 260 }, ctx.scope);
          const spin = svg('-114 -114 228 228', bigWheel(look(answer), '#ffd65e') + HOLES[plan.holes].map(([x, y]) => at(x, y, `<svg x="-25" y="-25" width="50" height="50" viewBox="0 0 66 66">${TOOL_PICTURES.bolt().replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`)).join(''));
          wheel.innerHTML = spin;
          audio.sfx('roll', { gain: 0.6 });
          await animate(wheel, [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: 1200 }, ctx.scope);
        }
      },
    },
  ];
}

/* ---------- A flat tyre ---------- */

function flat(ctx: ActivityCtx, shop: Shop): Step[] {
  const plan = planPatch(ctx.curriculum.playerTwo.shapes, ctx.level, ctx.rng);
  const patchColors = ctx.rng.shuffle<DyeColor>(['yellow', 'red', 'aqua', 'green', 'pink']);
  const colorOf = (s: Shape): DyeColor => patchColors[plan.options.findIndex((o) => o.key === s)] ?? 'yellow';
  const rim = ctx.rng.pick<DyeColor>(['yellow', 'orange', 'aqua']);
  const look: BigWheel = { rim: DYE[rim], rimDeep: dyeDeep(rim), shape: 'circle', holes: 3, lugs: shop.visitor === 'tractor', fat: true };
  // Flat: squashed onto the floor. Everything on it is squashed the same way.
  const LOW = { x: 1.05, y: 0.84 };
  const squash = (f: number): string => `scale(${LOW.x + (1 - LOW.x) * f}, ${LOW.y + (1 - LOW.y) * f})`;
  const low = (p: Point): Point => ({ x: WHEEL.x + (p.x - WHEEL.x) * LOW.x, y: BOX.y + BOX.h - (BOX.y + BOX.h - p.y) * LOW.y });
  const turn = ctx.rng.pick([-46, -128, 0]);
  const hole: Point = { x: 82 * Math.cos((turn * Math.PI) / 180), y: 82 * Math.sin((turn * Math.PI) / 180) };
  const holeAt = low({ x: WHEEL.x + hole.x, y: WHEEL.y + hole.y });
  shop.draw('arch', '');
  const wheel = shop.layer(BOX, svg('-114 -114 228 228', bigWheel(look)));
  wheel.style.transformOrigin = '50% 100%';
  wheel.style.transform = squash(0);
  const bubbles = shop.layer(sq(holeAt, 10), '');
  const spots = [turn, turn + 118, turn + 242].map((a) => low({ x: WHEEL.x + 82 * Math.cos((a * Math.PI) / 180), y: WHEEL.y + 82 * Math.sin((a * Math.PI) / 180) }));
  const order = ctx.rng.shuffle(spots.slice(1));
  return [
    {
      id: 'wipe',
      caption: 'fixit_find_hole',
      icon: TOOL_PICTURES.cloth(),
      async run() {
        shop.gift(TOOL_PICTURES.cloth());
        // The hole is under the last spot the helping hand would reach.
        const rub = makeRub(ctx, ctx.root, { rect: BOX, look: 'mud', tool: 'cloth', spots: [...order, spots[0]].map((p) => ({ x: p.x - BOX.x, y: p.y - BOX.y, r: 37 })) });
        // The hole shows only once the mud is over it.
        wheel.innerHTML = svg('-114 -114 228 228', bigWheel(look) + leakSvg(plan.shape, hole.x, hole.y));
        await workAll(ctx, [rub]);
        rub.el.remove();
        audio.sfx('bubble');
        bubbles.innerHTML = [0, 1, 2].map((i) => `<div class="fix-bubble" style="animation-delay:${-i * 500}ms;--dx:${(i - 1) * 1.1}rem;width:1.8rem;height:1.8rem">${bubbleSvg()}</div>`).join('');
      },
    },
    {
      id: 'patch',
      caption: 'fixit_patch',
      icon: patchSvg(plan.shape, colorOf(plan.shape)),
      async run() {
        await shop.aside(true);
        await shop.pick({
          options: plan.options,
          art: (s) => patchSvg(s, colorOf(s)),
          to: sq(shop.asidePoint(holeAt), 32 * 0.8),
        });
        bubbles.remove();
        wheel.innerHTML = svg('-114 -114 228 228', bigWheel(look) + at(hole.x, hole.y, `<svg x="-32" y="-32" width="64" height="64" viewBox="0 0 80 80">${patchSvg(plan.shape, colorOf(plan.shape)).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`));
        await shop.aside(false);
      },
    },
    {
      id: 'pump',
      caption: 'pump_up',
      icon: TOOL_PICTURES.pump(),
      async run() {
        shop.gift(bubbleSvg());
        const hose = shop.layer({ x: 340, y: 300, w: 170, h: 60 }, svg('340 300 170 60', stroke('M500 340Q470 366 420 352T347 316', '#7e789f', 8) + stroke('M500 338Q470 364 420 350T347 314', '#a9a3d2', 5)));
        let at0 = 0;
        const pump = makePump(ctx, ctx.root, {
          rect: { x: 460, y: 232, w: 90, h: 120 },
          pushes: 4,
          onAir(f) {
            void animate(wheel, [{ transform: squash(at0) }, { transform: squash(f) }], { duration: 320 }, ctx.scope);
            at0 = f;
          },
        });
        await workAll(ctx, [pump]);
        void animate(hose, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, ctx.scope);
        await animate(pump.el, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, ctx.scope);
        pump.el.remove();
      },
    },
    {
      id: 'cap',
      caption: 'fixit_cap',
      icon: TOOL_PICTURES.bolt(),
      async run() {
        const cap = makeFastener(ctx, ctx.root, { x: WHEEL.x, y: WHEEL.y - 13, size: 88, kind: 'bolt', metal: 'red', turns: 3, noHole: true });
        await workAll(ctx, [cap]);
        shop.adopt([cap.el]);
      },
    },
  ];
}

/* ---------- A wobbly wheel ---------- */

function wobbly(ctx: ActivityCtx, shop: Shop): Step[] {
  const holes = ctx.level === 1 ? 3 : 4;
  const c = ctx.rng.pick<DyeColor>(['orange', 'aqua', 'red', 'green']);
  const look: BigWheel = { rim: DYE[c], rimDeep: dyeDeep(c), shape: 'circle', holes, lugs: shop.visitor !== 'truck' };
  shop.draw('arch', at(WHEEL.x, WHEEL.y, axlePlate('circle', holes, '#d4cfe5')));
  const wheel = shop.layer(BOX, svg('-114 -114 228 228', bigWheel(look, '#d4cfe5')), 'fix-loose');
  return [
    {
      id: 'wash',
      caption: 'fixit_wipe',
      icon: TOOL_PICTURES.brush(),
      async run() {
        shop.gift(TOOL_PICTURES.cloth());
        const spots = ctx.rng.sample([[60, 70], [168, 74], [114, 116], [66, 168], [170, 164]] as const, 3).map(([x, y]) => ({ x, y, r: 36 }));
        const rub = makeRub(ctx, ctx.root, { rect: BOX, look: 'mud', tool: 'brush', spots });
        await workAll(ctx, [rub]);
        rub.el.remove();
      },
    },
    toolStep(ctx, shop, 'spanner', ctx.level),
    {
      id: 'tighten',
      caption: 'tighten_bolts',
      icon: TOOL_PICTURES.spanner(),
      async run() {
        shop.gift(TOOL_PICTURES.bolt());
        const all = bolts(ctx, holes, 'in', TURNS[ctx.level]);
        wheel.classList.remove('fix-loose');
        await workAll(ctx, all, counting(ctx));
        shop.adopt(all.map((b) => b.el));
      },
    },
    {
      id: 'hubcap',
      caption: 'fixit_hubcap',
      icon: hubcapSvg(),
      async run() {
        const place = sq(WHEEL, 35);
        const cap = makePart(ctx.root, { rect: { x: 460, y: 262, w: 88, h: 88 }, to: place, markup: hubcapSvg() });
        await fitParts(ctx, [cap]);
        cap.el.remove();
        const lid = shop.layer(place, hubcapSvg());
        const size = (n: number): string => (motion.reduced ? 'scale(1)' : `scale(${1.3 - 0.1 * n})`);
        lid.style.transform = size(0);
        const tap = makeDent(ctx, ctx.root, {
          x: WHEEL.x,
          y: WHEEL.y,
          art: '',
          onTap: (n) => void animate(lid, [{ transform: size(n - 1) }, { transform: size(n) }], { duration: 240 }, ctx.scope),
        });
        await workAll(ctx, [tap]);
      },
    },
  ];
}

/* ---------- The train engine's bar ---------- */

function rods(ctx: ActivityCtx, shop: Shop): Step[] {
  const plan = planRod(ctx.curriculum.playerTwo.shapes, ctx.level, ctx.rng);
  const colors = ctx.rng.shuffle<DyeColor>(['yellow', 'aqua', 'green', 'pink']);
  const read = (k: RodKey): [Shape, Shape] => k.split('-') as [Shape, Shape];
  const colorOf = (k: RodKey): DyeColor => colors[plan.options.findIndex((o) => o.key === k)] ?? 'yellow';
  const answer: RodKey = `${plan.ends[0]}-${plan.ends[1]}`;
  const L = ROD.left;
  const len = ROD.right.x - L.x;
  const mid: Point = { x: (L.x + ROD.right.x) / 2, y: L.y - ROD.crank };
  shop.draw('chassis', '');
  const wheels = [ROD.left, ROD.right].map((p) => shop.layer(sq(p, 62), engineWheel(shop.tone)));
  const rodBox: Rect = { x: mid.x - len / 2 - 34, y: mid.y - 34, w: len + 68, h: 68 };
  const posts = shop.layer(rodBox, svg(`${-len / 2 - 34} -34 ${len + 68} 68`, shapePiece(plan.ends[0], -len / 2, 0, 12, '#fffaf0', '#8d83ad') + shapePiece(plan.ends[1], len / 2, 0, 12, '#fffaf0', '#8d83ad')));
  const draw = (k: RodKey, c: DyeColor): string => svg(`${-len / 2 - 34} -34 ${len + 68} 68`, rodMarkup(...read(k), c, len, '#fffaf0'));
  const rod = shop.layer(rodBox, draw(answer, 'silver'));
  rod.style.transform = 'rotate(3deg)';
  const pins = (dir: 'in' | 'out'): Handy[] => [-len / 2, len / 2].map((dx) => makeFastener(ctx, ctx.root, { x: mid.x + dx, y: mid.y - 13, size: 82, dir, turns: 3, noHole: true }));
  let kept: HTMLElement[] = [];
  return [
    {
      id: 'bolts-off',
      caption: 'fixit_bolts_off',
      icon: TOOL_PICTURES.spanner(),
      async run() {
        shop.gift(TOOL_PICTURES.spanner());
        const all = pins('out');
        await workAll(ctx, all, counting(ctx));
        for (const b of all) b.el.remove();
        audio.sfx('rustle');
        await animate(rod, [{ transform: 'rotate(3deg)', opacity: 1 }, { transform: motion.reduced ? 'rotate(3deg)' : `translateY(${U(60)}) rotate(9deg)`, opacity: 0 }], { duration: 480 }, ctx.scope);
      },
    },
    {
      id: 'rod',
      caption: 'fixit_rod',
      icon: rodTile(...read(answer), colorOf(answer)),
      async run() {
        const n = plan.options.length;
        const w = 122;
        const tiles = plan.options.map((_, i) => ({ x: 347 - (n * w + (n - 1) * 20) / 2 + i * (w + 20), y: 278, w, h: 82 }));
        await shop.pick({ options: plan.options, tiles, art: (k) => rodTile(...read(k), colorOf(k)), to: rodBox, placed: (k) => draw(k, colorOf(k)) });
        posts.remove();
        rod.innerHTML = draw(answer, colorOf(answer));
        rod.style.transform = 'none';
        rod.style.opacity = '1';
      },
    },
    {
      id: 'bolts-on',
      caption: 'tighten_bolts',
      icon: TOOL_PICTURES.bolt(),
      async run() {
        shop.gift(TOOL_PICTURES.bolt());
        const all = pins('in');
        await workAll(ctx, all, counting(ctx));
        kept = all.map((b) => b.el);
        // From now on the bolts travel with the bar.
        for (const e of kept) {
          e.style.left = U(parseFloat(e.style.left) * 10 - rodBox.x);
          e.style.top = U(parseFloat(e.style.top) * 10 - rodBox.y);
          rod.append(e);
        }
      },
    },
    {
      id: 'oil',
      caption: 'fixit_oil',
      icon: TOOL_PICTURES.pump(),
      async run() {
        shop.gift(bubbleSvg());
        const c = ROD.crank;
        let pushes = 0;
        // Every push of oil turns the wheels a little further, and the bar goes round with them.
        const turnTo = (from: number, to: number, duration: number): Promise<void> => {
          if (motion.reduced) return ctx.scope.wait(200);
          const steps = Math.max(4, Math.round(Math.abs(to - from) / 15));
          const frames = Array.from({ length: steps + 1 }, (_, i) => ((from + ((to - from) * i) / steps) * Math.PI) / 180);
          for (const w of wheels) void animate(w, [{ transform: `rotate(${from}deg)` }, { transform: `rotate(${to}deg)` }], { duration, easing: 'linear' }, ctx.scope);
          return animate(rod, frames.map((a) => ({ transform: `translate(${U(c * Math.sin(a))}, ${U(c - c * Math.cos(a))})` })), { duration, easing: 'linear' }, ctx.scope);
        };
        const pump = makePump(ctx, ctx.root, {
          rect: { x: 302, y: 240, w: 90, h: 116 },
          pushes: 4,
          onAir() {
            pushes += 1;
            void turnTo((pushes - 1) * 90, pushes * 90, 420);
          },
        });
        await workAll(ctx, [pump]);
        audio.sfx('roll', { gain: 0.6 });
        await turnTo(0, 720, 2000);
      },
    },
  ];
}

/* ---------- The teammate's cart ---------- */

function spokes(ctx: ActivityCtx, shop: Shop): Step[] {
  const n = ctx.level === 1 ? 3 : 4;
  // Pointing every way but straight down, where the hammer has no room.
  const angles = n === 3 ? [-90, 150, 30] : [-135, -45, 135, 45];
  const colors = ctx.rng.shuffle(SPOKE_COLORS).slice(0, n);
  const R = 54;
  const midOf = (a: number): Point => ({ x: WHEEL.x + R * Math.cos((a * Math.PI) / 180), y: WHEEL.y + R * Math.sin((a * Math.PI) / 180) });
  const done = new Set<number>();
  shop.draw('wood', '');
  const wheel = shop.layer(BOX, '');
  let flower: DyeColor | null = null;
  const draw = (): void => {
    const one = (i: number): string => (done.has(i) ? at(R * Math.cos((angles[i] * Math.PI) / 180), R * Math.sin((angles[i] * Math.PI) / 180), `<svg x="-44" y="-44" width="88" height="88" viewBox="-44 -44 88 88">${spokeSvg(colors[i], angles[i]).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`) : spokeGap(angles[i]));
    wheel.innerHTML = svg('-114 -114 228 228', woodRim() + angles.map((_, i) => one(i)).join('') + woodHub() + (flower ? flowerMarkup(flower) : ''));
  };
  draw();
  return [
    {
      id: 'sand',
      caption: 'rub_smooth',
      icon: TOOL_PICTURES.sander(),
      async run() {
        shop.gift(TOOL_PICTURES.sander());
        const spots = ctx.rng.shuffle([-150, -40, 95]).map((a) => ({ x: 114 + 90 * Math.cos((a * Math.PI) / 180), y: 114 + 86 * Math.sin((a * Math.PI) / 180), r: 26 }));
        const rub = makeRub(ctx, ctx.root, { rect: BOX, spots });
        await workAll(ctx, [rub]);
        rub.el.remove();
      },
    },
    {
      id: 'spokes',
      caption: 'fit_parts',
      icon: spokeSvg(colors[0], -45),
      async run() {
        await shop.aside(true);
        const tiles = trayFor(n);
        const order = ctx.rng.shuffle(angles.map((_, i) => i));
        const parts = order.map((i, k) => ({ i, part: makePart(ctx.root, { rect: tiles[k], to: sq(shop.asidePoint(midOf(angles[i])), 44 * 0.8), markup: spokeSvg(colors[i], angles[i]) }) }));
        await fitParts(ctx, parts.map((p) => p.part), {
          onFit(p, k) {
            const mine = parts.find((q) => q.part === p);
            if (mine) done.add(mine.i);
            draw();
            p.el.style.opacity = '0';
            ctx.count(k, p.el);
          },
        });
        for (const p of parts) p.part.el.remove();
        await shop.aside(false);
      },
    },
    {
      id: 'pegs',
      caption: 'hammer_in',
      icon: TOOL_PICTURES.hammer(),
      async run() {
        shop.gift(TOOL_PICTURES.hammer());
        const places: Point[] = [{ x: WHEEL.x - 91, y: WHEEL.y - 11 }, { x: WHEEL.x + 91, y: WHEEL.y - 11 }, { x: WHEEL.x, y: WHEEL.y + 92 }];
        const nails = places.map((p) => makeNail(ctx, ctx.root, { x: p.x, y: p.y - 80 * 0.28, size: 80, taps: 3, metal: 'gold' }));
        await workAll(ctx, nails, counting(ctx));
        shop.adopt(nails.map((x) => x.el));
      },
    },
    {
      id: 'flower',
      caption: 'fixit_flower',
      icon: flowerSvg('pink'),
      async run() {
        await shop.aside(true);
        const options = trayFor(3).map((r, i) => choice(ctx.root, r, true, 'rh-tile fix-tile', `<div class="fix-tile-art">${flowerSvg(FLOWERS[i])}</div>`));
        const i = await pickAny(ctx, options, {
          settleMs: 1300,
          maxMs: 9000,
          onPick(k) {
            flower = FLOWERS[k];
            draw();
            progressed(ctx);
            audio.sfx('fit');
            ctx.sparkles(shop.asidePoint(WHEEL), 5);
          },
        });
        const c = FLOWERS[i] ?? 'pink';
        flower = c;
        draw();
        shop.flower(c);
        for (const o of options) void animate(o, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, ctx.scope).then(() => o.remove());
        await shop.aside(false);
      },
    },
  ];
}

/* ---------- The digger's track ---------- */

function track(ctx: ActivityCtx, shop: Shop): Step[] {
  const T: Rect = { x: TRACK.x - 200, y: TRACK.y - 90, w: 400, h: 180 };
  shop.draw('plain', '<rect x="140" y="208" width="414" height="170" fill="#a89fca"/><rect x="140" y="332" width="414" height="40" fill="#d8d2e8"/><rect x="140" y="208" width="414" height="9" fill="#8d83ad"/>');
  const loop = shop.layer(T, '');
  const open = new Set<number>(LINK_AT);
  const draw = (): void => {
    loop.innerHTML = svg('-200 -90 400 180', trackSvg(shop.tone, [...open]));
  };
  draw();
  const place = (dx: number): Point => ({ x: TRACK.x + dx, y: TRACK.y - TRACK.r });
  return [
    {
      id: 'wash',
      caption: 'fixit_wipe',
      icon: TOOL_PICTURES.brush(),
      async run() {
        shop.gift(TOOL_PICTURES.cloth());
        const spots = ctx.rng.sample([[70, 92], [140, 118], [206, 86], [262, 124], [330, 92]] as const, 3).map(([x, y]) => ({ x, y, r: 34 }));
        const rub = makeRub(ctx, ctx.root, { rect: T, look: 'mud', tool: 'brush', spots });
        await workAll(ctx, [rub]);
        rub.el.remove();
      },
    },
    {
      id: 'links',
      caption: 'act_fix_it_wheel_links',
      icon: linkSvg(),
      async run() {
        shop.gift(TOOL_PICTURES.bolt());
        const tiles = [212, 347, 482].map((x): Rect => ({ x: x - 48, y: 124, w: 96, h: 80 }));
        // The loop makes room above itself while the links lie ready.
        const low = motion.reduced ? 'translateY(0)' : `translateY(${U(26)})`;
        await animate(loop, [{ transform: 'translateY(0)' }, { transform: low }], { duration: 360 }, ctx.scope);
        const drop = motion.reduced ? 0 : 26;
        const order = ctx.rng.shuffle([0, 1, 2]);
        const parts = tiles.map((r, i) => makePart(ctx.root, { rect: r, to: { x: place(LINK_AT[order[i]]).x - 40, y: place(0).y - 20 + drop, w: 80, h: 40 }, markup: linkSvg(), cls: 'act-part--bare' }));
        await fitParts(ctx, parts, {
          onFit(p, k) {
            open.delete(LINK_AT[order[parts.indexOf(p)]]);
            draw();
            p.el.style.opacity = '0';
            ctx.count(k, p.el);
          },
        });
        for (const p of parts) p.el.remove();
        await animate(loop, [{ transform: low }, { transform: 'translateY(0)' }], { duration: 360 }, ctx.scope);
      },
    },
    {
      id: 'pins',
      caption: 'hammer_in',
      icon: TOOL_PICTURES.hammer(),
      async run() {
        shop.gift(TOOL_PICTURES.hammer());
        const nails = LINK_AT.map((dx) => makeNail(ctx, ctx.root, { x: place(dx).x, y: place(dx).y - 80 * 0.28, size: 80, taps: 3, metal: 'gold' }));
        await workAll(ctx, nails, counting(ctx));
        shop.adopt(nails.map((x) => x.el));
      },
    },
    {
      id: 'tighten',
      caption: 'tighten_bolts',
      icon: TOOL_PICTURES.spanner(),
      async run() {
        shop.gift(TOOL_PICTURES.spanner());
        const all = [-TRACK.half, TRACK.half].map((dx) => makeFastener(ctx, ctx.root, { x: TRACK.x + dx, y: TRACK.y - 13, size: 84, kind: 'bolt', turns: TURNS[ctx.level], noHole: true }));
        await workAll(ctx, all, counting(ctx));
        shop.adopt(all.map((b) => b.el));
      },
    },
  ];
}

const STEPS: Record<WheelJob, (ctx: ActivityCtx, shop: Shop, reward: Reward | null) => Step[]> = { change, flat, wobbly, rods, spokes, track };

const def: ActivityDef = {
  id: 'fix-it-wheel',
  track: 'p2',
  kind: 'learning',
  favourite: true,
  cozy: true,
  async run(ctx) {
    const job = ctx.draw(ctx.supplies(WHEEL_SHELF));
    const near = VISITORS[job].filter((v) => ctx.supplies(VISITOR_SHELF).includes(v));
    const key = ctx.draw(near.map(visitorKey));
    const visitor = near.find((v) => visitorKey(v) === key) ?? near[0];
    const reward = visitor === 'truck' ? planReward(job, state.progress.creations.truck, ctx.rng.fork('reward')) : null;
    ctx.root.dataset.job = `${job}.${visitor}`;
    const shop = await openShop(ctx, visitor, 'wheel', job === 'flat', job === 'track');
    const steps = STEPS[job](ctx, shop, reward);
    await lookClosely(shop);
    ctx.somethingNew(VISITOR_SHELF, visitor, ctx.root);
    await project(ctx, [...steps, ...finishSteps(ctx, shop, { sticker: 'act_fix_it_wheel_sticker', before: steps.length })]);
    return shop.finish({ test: 'drive', reward });
  },
};

export default def;

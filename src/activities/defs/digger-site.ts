/**
 * The building site (player two track, delight: nothing to get right).
 *   choose  which of two or three things to build (another set every time)
 *   dig     the digger empties the hole, lump by lump, wherever it is touched;
 *           something may lie in the ground
 *   fill    buckets of gravel, sand and glass go in, in layers of one's own
 *   roll    the roller presses the lumps flat, back and forth
 *   build   the parts go up
 *   try     a friend slides, swings, crosses, climbs
 * What is built stands on the lawn afterwards.
 */
import { audio } from '../../audio';
import { animate, EASE, EASE_OUT, motion } from '../../core/anim';
import { fabric, piece } from '../../core/creations';
import { el, sprite, U } from '../../core/dom';
import { popIn } from '../../ui/fx';
import {
  armBarSvg, BUILD, BUILD_DEFS, buildCardSvg, buildIcon, BUILDS, buildStyle, baseSvg, bucketSvg, bumpSvg, clodSvg, colourSets, FILLS, findSvg, FINDS, ghostSvg, grainSvg, holeWallSvg, inOrder, jetSvg, layerSvg, padSvg, partLayerSvg, partsOf, partSquare, partSvg, PIT, planIcon, planSite, playIcon, ROLLER, rollerSvg, scoopSvg, siteDiggerSvg, siteSvg,
  type BuildId, type FillId,
} from '../draw-digger-site';
import { dirtPileSvg, friendSvg } from '../draw-two';
import { fitParts, makePart, workAll } from '../hands';
import { box, PLAY, progressed, row, type ActivityDef, type Point } from '../kit';
import { arc, chooseCard, makeSpots, ride, scenery, vanish } from '../machines';
import { FRIENDS } from '../plan-two';
import { project } from '../project';
import { easeInOut, reach } from '../reach';
import { glad, Line, sided, stageTruck, stepAside, tapTool } from '../two';

const GROUND = PIT.y;
const DIGGER_AT = { x: 138, y: GROUND - 105 };
const PIN: Point = { x: DIGGER_AT.x + 92, y: DIGGER_AT.y + 48 };
/** How high the elbow stands over the line from the pin to the bucket. */
const LIFT = 50;
const REST: Point = { x: 318, y: 200 };
const TRUCK = { x: 462, scale: 0.92 };
const PAD = { x: 250, w: 244 };
const AT = { x: PIT.x + PIT.w / 2 - BUILD.w / 2, y: GROUND - BUILD.ground };

const def: ActivityDef = {
  id: 'digger-site',
  track: 'p2',
  kind: 'delight',
  favourite: true,

  async run(ctx) {
    const { root, scope, rng } = ctx;
    /* ---------- What this visit is made of ---------- */
    const known = ctx.supplies(BUILDS);
    const first = ctx.draw(known);
    const others = rng.shuffle(known.filter((b) => b !== first));
    const offers = rng.shuffle([first, ...others.slice(0, ctx.level >= 3 ? 2 : 1)]);
    const sets = colourSets(rng, offers.length);
    const finds = ctx.supplies(FINDS);
    const plan = planSite(ctx.level, rng, ctx.supplies(FILLS), ctx.draw(finds), finds);
    const friend = friendSvg(rng.pick(FRIENDS));

    scenery(ctx, siteSvg());
    void stepAside(ctx);
    let chosen: BuildId = offers[0];
    let colours = sets[0];
    let surface: FillId = plan.fills[0];
    ctx.onHelp((m) => {
      audio.sfx('pop');
      void m.send(grainSvg(surface, m.n), { size: 34 }).then(() => ctx.sparkles(m.to, 3));
    });

    /* ---------- The hole, back to front: its wall, the layers, the soil ---------- */
    const hole = box(root, { x: PIT.x, y: PIT.y, w: PIT.w, h: plan.depth + 8 }, '', holeWallSvg(plan.depth));
    const clip = box(root, { x: PIT.x, y: PIT.y - 6, w: PIT.w, h: plan.depth + 8 }, 'mach-clip');
    const lumps = plan.clods.map((c, i) => box(root, { x: c.x - 0.5, y: c.y, w: c.w + 1.5, h: c.h + 2 }, '', clodSvg(c, i)));
    hole.style.opacity = '0';
    for (const l of lumps) l.style.opacity = '0';

    /* ---------- The digger ---------- */
    const machine = el('div', { class: 'act-box' });
    root.append(machine);
    const barA = el('div', { class: 'mach-bar' });
    const barB = el('div', { class: 'mach-bar' });
    const scoop = el('div', { class: 'mach-bar' });
    const put = (node: HTMLElement, x: number, y: number, w: number, h: number, markup: string): void => {
      const d = box(node, { x, y, w, h }, '');
      d.innerHTML = markup;
    };
    put(barA, -12, -12, 124, 24, armBarSvg(plan.machine, false));
    put(barB, -12, -12, 124, 24, armBarSvg(plan.machine, true));
    put(scoop, -34, -10, 68, 58, scoopSvg(0));
    machine.append(barB, scoop);
    box(machine, { ...DIGGER_AT, w: 130, h: 110 }, '', siteDiggerSvg(plan.machine));
    machine.append(barA);
    const soil = scoop.querySelector<SVGGElement>('.mach-soil');
    let hand = { ...REST, tilt: 0 };
    const poseOf = (p: Point): { a: string; b: string; s: string } => {
      const r = reach(PIN, p, LIFT);
      return {
        a: `translate(${U(PIN.x)}, ${U(PIN.y)}) rotate(${r.first.toFixed(2)}deg) scaleX(${(r.bar / 100).toFixed(4)})`,
        b: `translate(${U(r.elbow.x)}, ${U(r.elbow.y)}) rotate(${r.second.toFixed(2)}deg) scaleX(${(r.bar / 100).toFixed(4)})`,
        s: `translate(${U(p.x)}, ${U(p.y)})`,
      };
    };
    /** The bucket goes to a point, over the ground in between when it has to. */
    const swing = (to: Point & { tilt: number }, duration: number, over = 0): Promise<unknown> => {
      const from = hand;
      hand = { ...to };
      const steps = motion.reduced ? 1 : 10;
      const frames = Array.from({ length: steps + 1 }, (_, i) => {
        const t = easeInOut(i / steps);
        const p = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t - over * 4 * t * (1 - t) };
        return { ...poseOf(p), tilt: from.tilt + (to.tilt - from.tilt) * t };
      });
      const o = { duration: motion.reduced ? 160 : duration, easing: 'linear' };
      return Promise.all([
        animate(barA, frames.map((f) => ({ transform: f.a })), o, scope),
        animate(barB, frames.map((f) => ({ transform: f.b })), o, scope),
        animate(scoop, frames.map((f) => ({ transform: `${f.s} rotate(${f.tilt.toFixed(1)}deg)` })), o, scope),
      ]);
    };
    const rest = poseOf(REST);
    barA.style.transform = rest.a;
    barB.style.transform = rest.b;
    scoop.style.transform = rest.s;

    const truck = stageTruck(ctx, root, { x: TRUCK.x, groundY: GROUND, scale: TRUCK.scale, dump: true });
    const load = truck.body.querySelector<SVGGElement>('.rh-load');
    if (load) {
      load.style.transformBox = 'view-box';
      load.style.transformOrigin = '36px 46px';
      load.style.transform = 'scale(0)';
    }
    machine.style.opacity = '0';
    truck.el.style.opacity = '0';

    /* ---------- What is built ---------- */
    const stand = box(root, { ...AT, w: BUILD.w, h: BUILD.h });
    const layerOf = new Map<string, HTMLElement>();
    let pad: HTMLElement | null = null;
    let parts: string[] = [];
    /** What went into the hole, in order. */
    const poured: FillId[] = [];
    const each = plan.depth / plan.loads;

    const settle = (i: number): void => {
      chosen = offers[i];
      colours = sets[i];
      parts = partsOf(chosen, plan.parts);
      root.dataset.build = chosen;
    };
    /** Load number n (1, 2, 3 ...) lies in the hole. */
    const addLayer = (f: FillId, n: number): HTMLElement => {
      const top = PIT.y + plan.depth - each * n;
      const layer = box(clip, { x: 0, y: top - (PIT.y - 6), w: PIT.w, h: each + 14 }, 'mach-ground', layerSvg(f, each + 14, n));
      // Earlier layers lie in front, so each new one comes up from behind them.
      clip.prepend(layer);
      return layer;
    };
    const addPad = (): HTMLElement => {
      const p = box(root, { x: PAD.x, y: GROUND - 7, w: PAD.w, h: 16 }, '', padSvg(surface, PAD.w));
      root.insertBefore(p, stand);
      pad = p;
      return p;
    };
    const addGround = (): HTMLElement => box(stand, { x: 0, y: 0, w: BUILD.w, h: BUILD.h }, '', baseSvg(chosen, colours));
    const addParts = (shown: boolean): void => {
      for (const id of inOrder(chosen, parts)) {
        const d = box(stand, { x: 0, y: 0, w: BUILD.w, h: BUILD.h }, '', partLayerSvg(chosen, id, colours));
        d.style.opacity = shown ? '1' : '0';
        layerOf.set(id, d);
      }
    };
    /** What lay in the ground is kept at the side. */
    const keepAt = (k: number): { x: number; y: number; w: number; h: number } => sided(ctx, { x: 24 + k * 48, y: 202, w: 46, h: 46 });

    await project(ctx, [
      {
        id: 'choose',
        caption: 'act_digger_site',
        icon: planIcon(),
        async run() {
          const wide = offers.length > 2 ? 126 : 158;
          const h = Math.round(wide * 0.87);
          const waiting = chooseCard(ctx, offers.map((b, i) => buildCardSvg(b, partsOf(b, plan.parts).length, sets[i])), { w: wide, h, y: 132 });
          const cards = [...root.querySelectorAll('.mach-card')];
          offers.forEach((b, i) => ctx.somethingNew(BUILDS, b, cards[i]));
          const i = await waiting;
          settle(i);
        },
      },
      {
        id: 'dig',
        caption: 'act_digger_site_dig',
        icon: dirtPileSvg(),
        async run() {
          audio.sfx('go');
          truck.body.classList.add('is-rolling');
          await Promise.all([
            animate(machine, [{ transform: `translateX(${U(motion.reduced ? 0 : -60)})`, opacity: 0 }, { transform: 'translateX(0)', opacity: 1 }], { duration: 560, easing: EASE_OUT }, scope),
            animate(truck.el, [{ transform: `translateX(${U(motion.reduced ? 0 : 60)})`, opacity: 0 }, { transform: 'translateX(0)', opacity: 1 }], { duration: 560, easing: EASE_OUT }, scope),
          ]);
          truck.body.classList.remove('is-rolling');
          // Where to dig: the ground there loosens into lumps.
          await Promise.all(lumps.map((l) => animate(l, [{ opacity: 0 }, { opacity: 1 }], { duration: 320 }, scope)));
          hole.style.opacity = '1';
          const line = new Line(scope);
          const left = new Set(plan.clods.map((_, i) => i));
          let kept = 0;
          const bed = { x: TRUCK.x + 36 * TRUCK.scale, y: GROUND - 64 * TRUCK.scale };
          const tool = tapTool(ctx, root, {
            rect: { x: PIT.x - 10, y: 168, w: PIT.w + 20, h: 196 },
            taps: plan.clods.length,
            slide: 90,
            aim: () => {
              const c = plan.clods[[...left][0] ?? 0];
              return { x: c.x + c.w / 2, y: c.y + c.h / 2 };
            },
            onTap(n, at) {
              // The soil on top first; of those in reach, the one that was touched.
              const row = Math.min(...[...left].map((i) => plan.clods[i].row));
              const i = [...left].filter((k) => plan.clods[k].row === row).reduce((a, b) => (Math.abs(plan.clods[b].x + plan.clods[b].w / 2 - at.x) < Math.abs(plan.clods[a].x + plan.clods[a].w / 2 - at.x) ? b : a));
              left.delete(i);
              const c = plan.clods[i];
              const mid = { x: c.x + c.w / 2, y: c.y };
              line.add(async (q) => {
                await swing({ x: mid.x + 10, y: mid.y - 14, tilt: 24 }, 300 * q);
                audio.sfx('digger-site.dig');
                await swing({ x: mid.x - 4, y: mid.y + 12, tilt: -16 }, 220 * q);
                if (soil) soil.style.opacity = '1';
                void vanish(lumps[i], scope, 200);
                const treasure = plan.hidden.find((t) => t.clod === i);
                if (treasure) {
                  const it = sprite(findSvg(treasure.find), 46, 46, 0.5, 0.5);
                  root.append(it);
                  const place = keepAt(kept);
                  kept += 1;
                  audio.sfx('sparkle');
                  ctx.somethingNew(FINDS, treasure.find, it);
                  void arc(it, { x: mid.x, y: mid.y + 20 }, { x: place.x + 23, y: place.y + 23 }, { duration: 900, lift: 70, from: 0.6, to: 1 }, scope).then(() => ctx.sparkles({ x: place.x + 23, y: place.y + 10 }, 4));
                }
                await swing({ x: bed.x, y: bed.y - 26, tilt: -10 }, 420 * q, 26);
                void swing({ x: bed.x, y: bed.y - 26, tilt: 58 }, 220 * q);
                await scope.wait(150 * q);
                if (soil) soil.style.opacity = '0';
                audio.sfx('flump', { gain: 0.8 });
                if (load) void animate(load, [{ transform: `scale(${(n - 1) / plan.clods.length})` }, { transform: `scale(${n / plan.clods.length})` }], { duration: 300, easing: EASE_OUT }, scope);
                ctx.count(n, truck.body);
                await scope.wait(120 * q);
              });
            },
          });
          await workAll(ctx, [tool]);
          tool.el.remove();
          await line.done();
          void swing({ ...REST, tilt: 0 }, 420);
          await scope.wait(260);
          // Both have done their job and roll away.
          audio.sfx('go');
          truck.body.classList.add('is-rolling');
          const off = motion.reduced ? 0 : 1;
          await Promise.all([
            animate(truck.el, [{ transform: 'translateX(0)', opacity: 1 }, { transform: `translateX(${U(130 * off)})`, opacity: 0 }], { duration: 760, easing: EASE }, scope),
            animate(machine, [{ transform: 'translateX(0)', opacity: 1 }, { transform: `translateX(${U(-120 * off)})`, opacity: 0 }], { duration: 760, easing: EASE }, scope),
          ]);
          truck.el.remove();
          machine.remove();
        },
      },
      {
        id: 'fill',
        caption: 'act_digger_site_fill',
        icon: bucketSvg(plan.fills[0]),
        async run() {
          const line = new Line(scope);
          const places = [[PLAY.x + 6, 132], [PLAY.x + PLAY.w - 88, 132], [PLAY.x + 6, 244], [PLAY.x + PLAY.w - 88, 244]];
          const buckets = plan.fills.map((f, i) => {
            const p = makePart(root, { rect: { x: places[i][0], y: places[i][1], w: 88, h: 88 }, to: { x: PIT.x + PIT.w / 2 - 34, y: 146, w: 68, h: 68 }, markup: bucketSvg(f, colours.a) });
            void popIn(p.el.firstElementChild as HTMLElement, scope, 420);
            ctx.somethingNew(FILLS, f, p.el);
            return p;
          });
          await fitParts(ctx, buckets, {
            need: plan.loads,
            onFit(p, n) {
              const f = plan.fills[buckets.indexOf(p)];
              surface = f;
              poured.push(f);
              if (n === plan.loads) for (const b of buckets) if (b.el.dataset.done !== 'true') b.el.dataset.used = 'true';
              p.el.style.opacity = '0';
              line.add(async (q) => {
                const b = box(root, { x: PIT.x + PIT.w / 2 - 34, y: 146, w: 68, h: 68 }, '', bucketSvg(f, colours.a));
                const top = PIT.y + plan.depth - each * n;
                const layer = addLayer(f, n);
                layer.style.transform = 'scaleY(0)';
                await animate(b, [{ transform: 'rotate(0deg)' }, { transform: `rotate(${motion.reduced ? 0 : 112}deg)` }], { duration: 420 * q }, scope);
                audio.sfx('digger-site.pour');
                for (let i = 0; i < (motion.reduced ? 2 : 9); i += 1) {
                  const g = sprite(grainSvg(f, i), 18, 18, 0.5, 0.5);
                  root.append(g);
                  g.style.opacity = '0';
                  const x = PIT.x + PIT.w / 2 + 24 + ((i * 17) % 22) - 8;
                  void animate(g, [{ transform: `translate(${U(x - 8)}, ${U(188)})`, opacity: 1 }, { transform: `translate(${U(x + ((i * 29) % 60) - 40)}, ${U(top + 8)})`, opacity: 1 }], { duration: 460, delay: i * 60 * q, easing: 'ease-in', hold: false }, scope).then(() => g.remove());
                }
                await animate(layer, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 760 * q, easing: EASE_OUT }, scope);
                void vanish(b, scope, 260);
              });
            },
          });
          await line.done();
          for (const b of buckets) {
            if (b.el.dataset.done === 'true') b.el.remove();
            else void vanish(b.el, scope);
          }
        },
      },
      {
        id: 'roll',
        caption: 'act_digger_site_roll',
        icon: rollerSvg(plan.machine),
        async run() {
          addPad().style.opacity = '0';
          const n = plan.bumps;
          const spots = Array.from({ length: n }, (_, i) => ({ x: PAD.x + (PAD.w * (i + 0.5)) / n, y: GROUND + 2 }));
          const bumps = spots.map((s, i) => {
            const w = PAD.w / n + 16;
            const h = 26 + ((i * 7) % 3) * 4;
            const b = box(root, { x: s.x - w / 2, y: GROUND + 6 - h, w, h }, 'mach-ground', bumpSvg(surface));
            void animate(b, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 360, delay: i * 50, easing: EASE_OUT }, scope);
            return b;
          });
          let turned = 0;
          const roller = makeSpots(ctx, root, {
            rect: { x: PAD.x - 40, y: 150, w: PAD.w + 80, h: 128 },
            spots,
            steady: true,
            rest: { x: PAD.x - 30, y: GROUND + 2 },
            tool: { markup: rollerSvg(plan.machine), w: ROLLER.w, h: ROLLER.h, hold: [ROLLER.foot.x / ROLLER.w, ROLLER.foot.y / ROLLER.h] },
            stride: 58,
            way: [{ x: -50, y: 0 }, { x: 50, y: 0 }, { x: -50, y: 0 }],
            onSpot(i, k) {
              audio.sfx('digger-site.roll');
              const drum = roller.tool.querySelector<SVGGElement>('.mach-drum');
              if (drum && !motion.reduced) {
                drum.style.transformBox = 'fill-box';
                drum.style.transformOrigin = '50% 50%';
                void animate(drum, [{ transform: `rotate(${turned}deg)` }, { transform: `rotate(${turned + 150}deg)` }], { duration: 420 }, scope);
                turned += 150;
              }
              void animate(bumps[i], [{ transform: 'scaleY(1)', opacity: 1 }, { transform: 'scaleY(0.12)', opacity: 1, offset: 0.8 }, { transform: 'scaleY(0.12)', opacity: 0 }], { duration: 460, delay: 120 }, scope);
              if (pad) void animate(pad, [{ opacity: (k - 1) / n }, { opacity: k / n }], { duration: 420, delay: 120 }, scope);
              if (k === n) ctx.sparkles({ x: PAD.x + PAD.w / 2, y: GROUND - 6 }, 5);
            },
          });
          // On the ground whatever the finger does.
          const drag = roller.drag;
          roller.drag = (p) => drag?.({ x: p.x, y: GROUND + 2 });
          await workAll(ctx, [roller]);
          roller.el.remove();
          await animate(roller.tool, [{ opacity: 1 }, { opacity: 0 }], { duration: 360 }, scope);
          roller.tool.remove();
          for (const b of bumps) b.remove();
        },
      },
      {
        id: 'build',
        caption: 'act_digger_site_build',
        icon: buildIcon(),
        async run() {
          const ghost = box(stand, { x: 0, y: 0, w: BUILD.w, h: BUILD.h }, '', ghostSvg(chosen, parts, colours));
          void animate(ghost, [{ opacity: 0 }, { opacity: 1 }], { duration: 420 }, scope);
          void animate(addGround(), [{ opacity: 0 }, { opacity: 1 }], { duration: 420 }, scope);
          addParts(false);
          const lay = async (ids: readonly string[]): Promise<void> => {
            const tray = row(PLAY, ids.length, 84, 18, 282).map((r, i) => {
              const q = partSquare(chosen, ids[i]);
              const p = makePart(root, { rect: r, to: { x: AT.x + q.x, y: AT.y + q.y, w: q.w, h: q.h }, markup: partSvg(chosen, ids[i], colours) });
              void popIn(p.el.firstElementChild as HTMLElement, scope, 420);
              return p;
            });
            await fitParts(ctx, tray, {
              onFit(p) {
                const d = layerOf.get(ids[tray.indexOf(p)]);
                if (d) d.style.opacity = '1';
                p.el.style.opacity = '0';
              },
            });
            for (const p of tray) p.el.remove();
          };
          const mixed = rng.shuffle(parts);
          await lay(mixed.slice(0, 4));
          if (mixed.length > 4) await lay(mixed.slice(4));
          await vanish(ghost, scope, 240);
        },
      },
      {
        id: 'try',
        caption: 'act_digger_site_try',
        icon: playIcon(),
        async run() {
          const stages = BUILD_DEFS[chosen].stages;
          // A friend walks in the build's own box; on the swing that box sways with the seat.
          const yard = box(root, { ...AT, w: BUILD.w, h: BUILD.h });
          const who = sprite(`<div class="mach-fill">${friend}</div>`, 50, 60, 0.5, 0.98);
          yard.append(who);
          let feet: Point = stages[0].walk?.[0] ?? { x: -32, y: BUILD.ground };
          who.style.transform = `translate(${U(feet.x)}, ${U(feet.y)})`;
          void animate(who.firstElementChild as HTMLElement, [{ opacity: 0 }, { opacity: 1 }], { duration: 420 }, scope);
          const seat = layerOf.get('seat');
          for (const d of [yard, seat]) if (d) d.style.transformOrigin = `${(115 / BUILD.w) * 100}% ${(24 / BUILD.h) * 100}%`;
          const line = new Line(scope);
          let jets = 0;
          const tool = tapTool(ctx, root, {
            rect: { x: PLAY.x, y: 120, w: PLAY.w, h: 244 },
            taps: stages.length,
            aim: () => ({ x: Math.min(520, Math.max(160, AT.x + feet.x)), y: AT.y + feet.y - 20 }),
            onTap(n) {
              const stage = stages[n - 1];
              line.add(async () => {
                if (stage.behind) root.insertBefore(yard, stand);
                else root.append(yard);
                const jobs: Array<Promise<unknown>> = [];
                if (stage.walk) {
                  audio.sfx('step', { step: n });
                  feet = stage.walk[stage.walk.length - 1];
                  jobs.push(ride(who, stage.walk, 1250, scope));
                }
                if (stage.moves === 'water') {
                  const w = box(stand, { x: 0, y: 0, w: BUILD.w, h: BUILD.h }, 'mach-ground', jetSvg(jets));
                  jets += 1;
                  audio.sfx('splash');
                  jobs.push(animate(w, [{ transform: motion.reduced ? 'scaleY(1)' : 'scaleY(0.7)', opacity: 0 }, { transform: 'scaleY(1)', opacity: 0.95 }], { duration: 720, easing: EASE_OUT }, scope));
                  if (!stage.walk) jobs.push(glad(who.firstElementChild as HTMLElement, scope, 2));
                }
                if (stage.moves === 'seat') {
                  audio.sfx('digger-site.swing');
                  const far = motion.reduced ? 4 : 17;
                  const frames = [0, far, 0, -far, 0].map((a) => ({ transform: `rotate(${a}deg)` }));
                  for (const d of [yard, seat]) if (d) jobs.push(animate(d, frames, { duration: 1500, easing: EASE }, scope));
                }
                await Promise.all(jobs);
              });
            },
          });
          await workAll(ctx, [tool]);
          tool.el.remove();
          await line.done();
          audio.sfx('sparkle');
          ctx.sparkles({ x: AT.x + BUILD.w / 2, y: AT.y + 20 }, 6);
          progressed(ctx);
          await glad(who.firstElementChild as HTMLElement, scope, 2);
          await scope.wait(500);
        },
      },
    ], {
      draft: {
        save: () => ({ chosen, poured }),
        load(data, done) {
          const d = data as { chosen?: unknown; poured?: unknown } | null;
          const i = offers.findIndex((b) => b === d?.chosen);
          if (i < 0) return false;
          const fills = done >= 3 && Array.isArray(d?.poured) ? plan.fills.filter((f) => (d.poured as unknown[]).includes(f)) : [];
          const order = done >= 3 ? (Array.isArray(d?.poured) ? (d.poured as FillId[]) : []) : [];
          if (done >= 3 && (order.length !== plan.loads || !order.every((f) => fills.includes(f)))) return false;
          settle(i);
          if (done < 2) return true;
          for (const l of lumps) l.remove();
          truck.el.remove();
          machine.remove();
          hole.style.opacity = '1';
          plan.hidden.forEach((t, k) => box(root, keepAt(k), '', findSvg(t.find)));
          order.forEach((f, n) => {
            addLayer(f, n + 1);
            poured.push(f);
            surface = f;
          });
          if (done >= 4) addPad();
          if (done >= 5) {
            addGround();
            addParts(true);
          }
          return true;
        },
      },
    });
    const strip = root.querySelector<HTMLElement>('.act-steps');
    if (strip) void animate(strip, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 }, scope);
    // The truck comes back to look, along the grass and not in the earth.
    const home = stageTruck(ctx, root, { x: 556, groundY: GROUND, scale: TRUCK.scale });
    home.el.classList.add('is-rolling');
    audio.sfx('roll', { gain: 0.5 });
    await animate(home.el, motion.reduced ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: `translateX(${U(300)})` }, { transform: 'translateX(0)' }], { duration: motion.reduced ? 300 : 900, easing: EASE_OUT }, scope);
    home.el.classList.remove('is-rolling');
    return { creations: { home: [{ id: `site.${chosen}`, by: 'p2', ...piece(buildStyle(chosen, parts.length), fabric(colours.a, { accent: colours.b }), { kind: 'none', color: colours.c }) }] } };
  },
};

export default def;

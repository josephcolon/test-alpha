/**
 * The boat yard, at the seaside (player two track, a delight): pull off worn
 * planks (somebody looks out), fit and hammer new ones, fill a seam or scrub
 * or bolt on a propeller, paint the hull, put the top on, and push the boat
 * into the water. The crew hops in and away it sails. Planned and drawn in
 * draw-boat-yard.ts.
 */
import { audio } from '../../audio';
import { swatchSvg } from '../../art';
import { animate, EASE, EASE_OUT, motion } from '../../core/anim';
import { safeFabric } from '../../core/creations';
import { el, U } from '../../core/dom';
import { COLOURS, PATTERNS_SHELF } from '../../core/supplies';
import type { Fabric, HomePiece } from '../../core/types';
import type { Rect } from '../../world/layout';
import { adopt, art, fadeIn, fadeOut, figure, helping, makePull, makeWork, ownerLeft, pic, setStage, windowIn } from '../big-fix';
import { riderHead, riderSvg } from '../draw-big-fix';
import {
  behindMarkup, blobSvg, blocksSvg, BOATS, boatSvg, CREW_X, EXTRAS, hullMarkup, KEEL_Y, nailPicture, PLANK_Y, planBoat, plankRect, plankSvg, plankTray, plankX, PROP, propellerSvg, SEAM_Y, TOPS, tubeSvg, waterSvg, wholeBoat, yardSvg, type Extra,
} from '../draw-boat-yard';
import { fitParts, makeFastener, makeNail, makePart, makeRegion, makeRub, makeSwatch, paintRegions, workAll } from '../hands';
import { TOOL_PICTURES } from '../hands-art';
import { PLAY, row, stepAside, type ActivityDef, type Point } from '../kit';
import { openMaking, project, type Step } from '../project';

const ALL: Rect = { x: 0, y: 0, w: 694, h: 390 };

const def: ActivityDef = {
  id: 'boat-yard',
  track: 'p2',
  kind: 'delight',
  places: ['seaside'],
  favourite: true,

  async run(ctx) {
    const { root, scope } = ctx;
    const boat = ctx.draw(ctx.supplies(BOATS));
    const extra = ctx.draw(ctx.supplies(EXTRAS));
    const patterns = ctx.supplies(PATTERNS_SHELF);
    const plan = planBoat(ctx.level, ctx.rng, boat, extra, { colours: ctx.supplies(COLOURS), patterns });
    const count = plan.planks.length;
    root.dataset.job = `${boat}.${plan.extra ?? 'plain'}`;

    setStage(ctx, yardSvg());
    const waterBack = pic(root, { x: -76, y: 236, w: 846, h: 210 }, waterSvg(false), 'boat-water');
    waterBack.style.opacity = '0';
    const blocks = pic(root, ALL, blocksSvg());

    /* The boat: one layer that carries everything on it. */
    const ship = figure(ctx, root, ALL, '', { x: motion.reduced ? 0 : -600 }, `50% ${U(KEEL_Y)}`);
    let view = { x: 0, y: 0, k: 1 };
    const go = (v: typeof view, duration = 560): Promise<void> => {
      view = v;
      return ship.to(v, duration);
    };
    /** Where a point of the boat is on the stage now. */
    const there = (p: Point): Point => ({ x: 347 + view.x + (p.x - 347) * view.k, y: KEEL_Y + view.y + (p.y - KEEL_Y) * view.k });
    const layer = (): HTMLElement => {
      const d = el('div', { class: 'bf-layer' });
      ship.inner.append(d);
      return d;
    };
    const behind = layer();
    const deck = layer();
    const crewLayer = layer();
    const cabin = layer();
    const hull = pic(layer(), ALL, '');
    const front = layer();
    const mast = pic(behind, ALL, boatSvg(behindMarkup(boat)));
    mast.style.opacity = '0';

    const look: { upper: Fabric | null; lower: Fabric | null; closed: boolean[]; open: boolean } = { upper: null, lower: null, closed: plan.planks.map(() => false), open: plan.extra === 'fill' };
    const draw = (): void => {
      hull.innerHTML = boatSvg(hullMarkup({ ...look, shapes: plan.planks }));
    };
    draw();
    const old = plan.planks.map((s, i) => pic(front, plankRect(count, i), plankSvg(s, true)));

    /* The mud is on the boat when it arrives: the same spots the brush will find. */
    const MUD: Rect = { x: 150, y: 158, w: 392, h: 104 };
    const spots = ctx.rng.shuffle([70, 160, 250, 330]).map((x, i) => ({ x, y: i % 2 ? 40 : 66, r: 34 }));
    const scrubbing = (parent: HTMLElement) => makeRub(ctx, parent, { rect: MUD, look: 'mud', tool: 'brush', passes: 1, spots });
    let mud: HTMLElement | null = null;
    if (plan.extra === 'scrub') {
      const probe = scrubbing(front).el;
      mud = pic(front, MUD, '');
      for (const spot of [...probe.children]) if (!spot.classList.contains('act-toolhold')) mud.append(spot);
      probe.remove();
    }

    ctx.caption('act_boat_yard');
    audio.sfx('roll', { gain: 0.5 });
    await ship.to({ x: 0 }, 1300, EASE_OUT);
    audio.sfx('crate', { gain: 0.6 });
    await scope.wait(700);
    const help = helping(ctx, TOOL_PICTURES.hammer(), () => ship.inner);

    /* Somebody was asleep in the boat, and looks out of a gap. */
    const peek = (i: number): void => {
      const r = plankRect(count, i);
      const w = windowIn(front, { x: r.x + 9, y: PLANK_Y - 18, w: 62, h: 36 }, 15);
      const who = art(w, { x: 9, y: plan.crew[0] === 'duck' ? -5 : 1, w: 44, h: 44 }, riderHead(plan.crew[0]));
      audio.sfx('pop');
      const [down, up] = [`translateY(${U(38)})`, 'translateY(0)'];
      void animate(who, motion.reduced ? [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }] : [{ transform: down }, { transform: up, offset: 0.2 }, { transform: up, offset: 0.8 }, { transform: down }], { duration: 2200 }, scope).then(() => w.remove());
    };

    const nailAt = (i: number, done = false) => makeNail(ctx, root, { x: plankX(count, i), y: PLANK_Y - 80 * 0.28, size: 80, taps: count > 3 ? 2 : 3, metal: 'gold', done });
    /** The bead of filler along the seam. */
    const BEAD = { x0: 176, x1: 524, n: 22 };
    const bead = (node: HTMLElement, left: number, top: number): HTMLElement[] =>
      Array.from({ length: BEAD.n }, (_, i) => art(node, { x: BEAD.x0 - left + (i * (BEAD.x1 - BEAD.x0)) / (BEAD.n - 1) - 13, y: SEAM_Y - 8 - top, w: 26, h: 16 }, blobSvg(i)));
    const PROP_AT: Rect = { x: PROP.x - 42, y: PROP.y - 42, w: 84, h: 84 };
    const propBolt = (done = false) => makeFastener(ctx, root, { x: PROP.x, y: PROP.y - 13, size: 82, metal: 'red', turns: 3, noHole: true, done });

    const steps: Step[] = [
      {
        id: 'pull',
        caption: 'act_boat_yard_pull',
        icon: plankSvg(plan.planks[0], true),
        async run() {
          old.forEach((o) => o.remove());
          const all = plan.planks.map((s, i) => makePull(ctx, { rect: plankRect(count, i), markup: plankSvg(s, true), bin: { x: plankX(count, i) + 20, y: 340 }, lean: i % 2 ? -10 : 10, onOut: () => (i === plan.peek ? scope.after(260, () => peek(i), 'anim') : undefined) }));
          await workAll(ctx, all, { onStep: (_, n) => audio.sfx('boat-yard.creak', { step: n }) });
          await scope.wait(1100);
        },
      },
      {
        id: 'planks',
        caption: 'act_boat_yard_planks',
        icon: plankSvg(plan.planks[0]),
        async run() {
          const parts = plan.tray.map((i, k) => makePart(root, { rect: plankTray(count, k), to: plankRect(count, i), markup: plankSvg(plan.planks[i]) }));
          await fitParts(ctx, parts, {
            onFit(p) {
              const k = parts.indexOf(p);
              look.closed[plan.tray[k]] = true;
              draw();
              p.el.style.opacity = '0';
              audio.sfx('crate', { gain: 0.5 });
            },
          });
          for (const p of parts) p.el.remove();
          ctx.caption('hammer_in');
          help.gift(nailPicture());
          const nails = plan.planks.map((_, i) => nailAt(i));
          await workAll(ctx, nails, { onDone: (item, k) => ctx.count(k, item.el) });
          adopt(nails.map((x) => x.el), front, ALL);
        },
      },
    ];

    const extras: Record<Extra, Step> = {
      fill: {
        id: 'fill',
        caption: 'act_boat_yard_fill',
        icon: tubeSvg(),
        async run() {
          help.gift(tubeSvg());
          const { x0, x1, n: blobs } = BEAD;
          const total = 6;
          const xAt = (p: number): number => x0 + ((x1 - x0) * p) / total;
          const w = makeWork(ctx, {
            rect: { x: 150, y: SEAM_Y - 46, w: 398, h: 92 },
            total,
            stride: 52,
            tail: 1,
            way: [{ x: 26, y: 0 }, { x: 58, y: 3 }, { x: 90, y: -2 }],
            at: (c) => ({ x: xAt(Math.min(total - 0.5, c + 0.4)), y: SEAM_Y + 4 }),
            build(node) {
              const row_ = bead(node, 150, SEAM_Y - 46);
              const tube = art(node, { x: -20, y: -40, w: 90, h: 90 }, tubeSvg());
              return (p) => {
                row_.forEach((b, i) => (b.style.opacity = String(Math.max(0, Math.min(1, (p / total) * blobs - i)))));
                tube.style.transform = `translateX(${U(xAt(p) - 150)})`;
              };
            },
            sound: (n) => audio.sfx('boat-yard.squeeze', { step: n }),
            onDone(node) {
              const tube = node.lastElementChild as HTMLElement;
              void animate(tube, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, scope);
            },
          });
          await workAll(ctx, [w]);
          ctx.sparkles({ x: 350, y: SEAM_Y }, 6);
          look.open = false;
          draw();
          adopt([w.el], front, ALL);
        },
      },
      scrub: {
        id: 'scrub',
        caption: 'act_boat_yard_scrub',
        icon: TOOL_PICTURES.brush(),
        async run() {
          help.gift(TOOL_PICTURES.brush());
          const rub = scrubbing(root);
          mud?.remove();
          await workAll(ctx, [rub]);
          rub.el.remove();
        },
      },
      propeller: {
        id: 'propeller',
        caption: 'act_boat_yard_propeller',
        icon: propellerSvg('gold'),
        async run() {
          help.gift(TOOL_PICTURES.bolt());
          const to = PROP_AT;
          const part = makePart(root, { rect: { x: 305, y: 280, w: 84, h: 84 }, to, markup: propellerSvg('gold') });
          await fitParts(ctx, [part]);
          part.el.remove();
          const prop = pic(front, to, propellerSvg('gold'), 'boat-prop');
          ctx.caption('tighten_bolts');
          const bolt = propBolt();
          await workAll(ctx, [bolt]);
          adopt([bolt.el], front, ALL);
          audio.sfx('roll', { gain: 0.5 });
          if (!motion.reduced) await animate(prop, [{ transform: 'rotate(0deg)' }, { transform: 'rotate(480deg)' }], { duration: 1000 }, scope);
        },
      },
    };
    if (plan.extra) steps.push(extras[plan.extra]);
    // Scrubbing comes first: nobody hammers into mud.
    if (plan.extra === 'scrub') steps.unshift(steps.pop() as Step);

    const saved = (): HomePiece => {
      const a = look.upper ?? plan.paints[0];
      return { id: 'boat-yard.boat', style: boat, fabric: a, trim: { kind: 'none', color: (look.lower ?? a).color }, by: 'p2' };
    };

    // Up on the beach for painting, then a little smaller, for the parts that go on top.
    const PAINT_K = 0.66;
    const forPaint = () => ({ k: PAINT_K, x: ownerLeft(ctx) ? -20 : 20, y: 217 - (KEEL_Y - (KEEL_Y - SEAM_Y) * PAINT_K) });
    const FOR_TOP = { k: 0.6, x: 0, y: -2 };
    const topAt = (i: number, a: Fabric, b: Fabric): void => {
      const t = TOPS[boat][i];
      pic(t.front ? front : i === 0 ? cabin : deck, t.r, t.svg(a, b));
    };

    steps.push(
      {
        id: 'paint',
        caption: 'your_way',
        icon: swatchSvg(plan.paints[0]),
        async run() {
          const flip = ownerLeft(ctx);
          const m = (r: Rect): Rect => (flip ? { ...r, x: 694 - r.x - r.w } : r);
          void fadeOut(ctx, blocks);
          await go(forPaint());
          const spots: Rect[] = [{ x: 140, y: 240, w: 84, h: 84 }, { x: 140, y: 134, w: 84, h: 84 }, { x: 24, y: 134, w: 84, h: 84 }];
          const swatches = plan.paints.map((f, i) => ({ el: makeSwatch(root, m(spots[i]), swatchSvg(f)), value: f }));
          plan.paints.forEach((f, i) => {
            if (!ctx.somethingNew(PATTERNS_SHELF, f.pattern, swatches[i].el)) ctx.somethingNew(COLOURS, f.color, swatches[i].el);
          });
          help.gift(TOOL_PICTURES.brush());
          const region = (key: 'upper' | 'lower', r: Rect) => ({
            el: makeRegion(root, m(r)),
            paint(f: Fabric) {
              look[key] = f;
              draw();
            },
          });
          const making = openMaking(ctx, { ready: () => painter.full(), next: () => painter.next() });
          const painter = paintRegions(ctx, making.scope, making.touch, {
            swatches,
            regions: [region('upper', { x: 242, y: 128, w: 252, h: 80 }), region('lower', { x: 242, y: 226, w: 190, h: 80 })],
          });
          await making.finished;
          for (const e of root.querySelectorAll('.act-swatch, .act-region')) e.remove();
          look.upper ??= plan.paints[0];
          look.lower ??= look.upper;
          draw();
          ctx.keep({ home: [saved()] });
        },
      },
      {
        id: 'top',
        caption: 'act_boat_yard_top',
        icon: TOPS[boat][0].svg(plan.paints[0], plan.paints[1]),
        async run() {
          await go(FOR_TOP);
          void animate(mast, [{ opacity: 0 }, { opacity: 1 }], { duration: 400 }, scope);
          const a = look.upper ?? plan.paints[0];
          const b = look.lower ?? a;
          const tops = plan.tops.map((i) => TOPS[boat][i]);
          const spots = row(PLAY, tops.length, 88, 24, 278, 84);
          help.gift(TOOL_PICTURES.spanner());
          const parts = tops.map((t, i) => {
            const c = there({ x: t.r.x + t.r.w / 2, y: t.r.y + t.r.h / 2 });
            // The tile's picture keeps its shape: it is as big as fits, and grows to its real size on the way.
            const side = Math.max(t.r.w, t.r.h) * view.k;
            return makePart(root, { rect: spots[i], to: { x: c.x - side / 2, y: c.y - side / 2, w: side, h: side }, markup: t.svg(a, b), cls: 'boat-top' });
          });
          await fitParts(ctx, parts, {
            onFit(p, n) {
              const t = tops[parts.indexOf(p)];
              p.el.style.opacity = '0';
              topAt(plan.tops[parts.indexOf(p)], a, b);
              audio.sfx('seat', { gain: 0.7 });
              ctx.sparkles(there({ x: t.r.x + t.r.w / 2, y: t.r.y + t.r.h / 2 }), 4);
              if (n === parts.length) void ship.hop(0.5);
            },
          });
          for (const p of parts) p.el.remove();
        },
      },
      {
        id: 'launch',
        caption: 'act_boat_yard_launch',
        icon: `<svg viewBox="110 -70 480 400">${wholeBoat(boat, plan.paints[0], plan.paints[1])}</svg>`,
        async run() {
          const water = pic(root, { x: -76, y: 236, w: 846, h: 210 }, waterSvg(true), 'boat-water');
          waterBack.style.opacity = '1';
          const rise = (f: number): void => {
            for (const w of [water, waterBack]) w.style.transform = `translateY(${U(160 * (1 - f))})`;
          };
          rise(0);
          comeBack = stepAside(ctx);
          const start = { ...view };
          const w = makeWork(ctx, {
            rect: { x: 224, y: 150, w: 246, h: 136 },
            total: 3,
            stride: 50,
            way: [{ x: 20, y: 0 }, { x: 44, y: 2 }, { x: 66, y: 4 }],
            build: () => (p) => {
              const f = p / 3;
              rise(f);
              const x = start.x + 26 * f;
              const y = start.y + 6 * f;
              ship.node.style.transform = `translate(${U(x)}, ${U(y)}) rotate(${(motion.reduced ? 0 : 5 * Math.sin(f * Math.PI)).toFixed(2)}deg) scale(${start.k})`;
            },
            sound: (n) => audio.sfx(n === 3 ? 'splash' : 'boat-yard.slip', { step: n }),
          });
          await workAll(ctx, [w]);
          w.el.remove();
          view = { ...start, x: start.x + 26, y: start.y + 6 };
          await ship.to(view, 1);
          const prop = root.querySelector('.boat-prop');
          if (prop) prop.classList.add('bf-turn');
          for (const [x, y] of [[236, 262], [470, 258]]) ctx.sparkles({ x, y }, 5);
          ship.inner.classList.add('bf-bob');

          /* All aboard. */
          for (const [i, who] of plan.crew.entries()) {
            const x = CREW_X[boat][i];
            const kid = pic(crewLayer, { x: x - 42, y: 66, w: 84, h: 112 }, riderSvg(who));
            audio.sfx('step', { step: 2 + i });
            await animate(kid, motion.reduced ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: `translateY(${U(110)})`, opacity: 0 }, { transform: `translateY(${U(-26)})`, opacity: 1, offset: 0.6 }, { transform: 'translateY(0)', opacity: 1 }], { duration: 460 }, scope);
          }
          await scope.wait(300);
        },
      },
    );

    let comeBack: () => Promise<void> = () => Promise.resolve();
    await project(ctx, steps, {
      draft: {
        save: () => ({ job: root.dataset.job, upper: look.upper, lower: look.lower }),
        load(data, done) {
          const d = data as { job?: unknown; upper?: unknown; lower?: unknown } | null;
          if (d?.job !== root.dataset.job) return false;
          const past = new Set(steps.slice(0, done).map((s) => s.id));
          const [upper, lower] = [safeFabric(d?.upper), safeFabric(d?.lower)];
          if (past.has('paint') && (!upper || !lower)) return false;
          if (past.has('scrub')) mud?.remove();
          if (past.has('pull')) for (const o of old) o.remove();
          if (past.has('planks')) {
            look.closed = look.closed.map(() => true);
            adopt(plan.planks.map((_, i) => nailAt(i, true).el), front, ALL);
          }
          if (past.has('fill')) {
            look.open = false;
            bead(front, 0, 0);
          }
          if (past.has('propeller')) {
            pic(front, PROP_AT, propellerSvg('gold'), 'boat-prop');
            adopt([propBolt(true).el], front, ALL);
          }
          if (past.has('paint')) {
            look.upper = upper;
            look.lower = lower;
            blocks.remove();
            void go(past.has('top') ? FOR_TOP : forPaint(), 1);
          }
          if (past.has('top')) {
            mast.style.opacity = '1';
            for (const i of plan.tops) topAt(i, upper as Fabric, lower as Fabric);
          }
          draw();
          return true;
        },
      },
    });
    const strip = root.querySelector<HTMLElement>('.act-steps');
    if (strip) void fadeOut(ctx, strip);

    /* A small horn, and out to sea. */
    ctx.caption('all_fixed');
    help.sing({ x: 380, y: 140 });
    audio.sfx('boat-yard.horn');
    ship.inner.classList.remove('bf-bob');
    await ship.hop(0.6);
    ship.inner.classList.add('bf-bob');
    await scope.wait(500);
    audio.sfx('splash', { gain: 0.5 });
    await ship.to({ ...view, x: 640 }, 2700, EASE);
    // The tide goes out again, and the mender waves from the beach.
    for (const w of root.querySelectorAll<HTMLElement>('.boat-water')) void animate(w, [{ transform: 'translateY(0)' }, { transform: `translateY(${U(160)})` }], { duration: 600 }, scope);
    void comeBack();
    // Far out on the sea it is still there.
    ship.node.style.opacity = '0';
    await ship.to({ k: 0.22, x: -190, y: -88 }, 1);
    void fadeIn(ctx, ship.node, 500).then(() => (ship.node.style.opacity = '1'));
    void ship.to({ x: 40 }, 5200, 'linear');
    await scope.wait(900);
    return { creations: { home: [saved()] } };
  },
};

export default def;

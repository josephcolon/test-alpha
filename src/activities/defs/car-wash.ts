/**
 * Car wash (player two track, delight). The whole wash, start to finish:
 *   hose    a jet of water takes the first dirt off
 *   soap    foam in any colours, wherever the player likes
 *   scrub   the brush rubs the spots away (taps, or rubbing with a finger)
 *   rinse   the foam slides off
 *   dry     with a cloth, or the big fan; the truck comes out shiny
 *   wheels  from level 4 on they are polished too, one after the other
 * What the truck drove through, what the foam is like and how it is dried change.
 */
import { audio } from '../../audio';
import { animate, EASE, EASE_OUT, motion } from '../../core/anim';
import { sprite, U } from '../../core/dom';
import type { DyeColor } from '../../core/types';
import { characterSvg } from '../../ui/character';
import { bounce, popIn, popOut } from '../../ui/fx';
import { bubbleSvg, MUD_SPOTS } from '../draw';
import { breezeSvg, bubbleDyeSvg, dropSvg, drySunSvg, fanSvg, foamSvg, hoseSvg, jetSvg, splatSvg } from '../draw-two';
import { makeRegion, makeRub, makeSwatch, paintRegions, workAll } from '../hands';
import { rubberSvg } from '../hands-art';
import { box, row, type ActivityDef, type Point } from '../kit';
import { DIRT_SHELF, DRY_SHELF, FOAM_SHELF, type Foam } from '../plan-two';
import { openMaking, project } from '../project';
import { gift, sided, sideSign, stageTruck, stepAside, tapTool } from '../two';

const SCALE = 2.05;
const GROUND_Y = 356;
/** Spots the hose takes; the brush gets the others. */
const HOSED = [3, 5];
const SOAPS: readonly DyeColor[] = ['pink', 'aqua', 'yellow', 'purple', 'green', 'blue', 'orange', 'white'];

const def: ActivityDef = {
  id: 'car-wash',
  track: 'p2',
  kind: 'delight',

  async run(ctx) {
    const { root, scope, rng } = ctx;
    const dirt = ctx.draw(ctx.supplies(DIRT_SHELF));
    const dryWith = rng.pick(ctx.supplies(DRY_SHELF));
    // Every colour of soap foams in its own way.
    const foams = rng.shuffle(ctx.supplies(FOAM_SHELF));
    const foamOf = new Map<DyeColor, Foam>();
    void stepAside(ctx);
    const side = sideSign(ctx);
    gift(ctx, () => bubbleSvg());

    // The truck stands on the far side from the player's corner; hose, tick and fan have the near side.
    const w = 120 * SCALE;
    const left = sided(ctx, { x: 152, y: 0, w, h: 0 }).x;
    const truck = stageTruck(ctx, root, { x: left, groundY: GROUND_Y, scale: SCALE, shiny: false });
    const { rect: at, body } = truck;
    const middle = { x: at.x + w / 2, y: at.y + 120 };
    const place = (m: { x: number; y: number }): Point => ({ x: at.x + m.x * SCALE, y: at.y + m.y * SCALE });
    const splats = MUD_SPOTS.map((m, i) => {
      const r = m.r * SCALE;
      return box(truck.el, { x: m.x * SCALE - r, y: m.y * SCALE - r, w: r * 2, h: r * 2 }, '', splatSvg(dirt, i));
    });

    const bubbles = (pt: Point, n: number): void => {
      audio.sfx('bubble', { step: n, pan: (pt.x - 347) / 347 });
      for (let i = 0; i < (motion.reduced ? 1 : 3); i += 1) {
        const size = 14 + rng.int(0, 14);
        const b = sprite(bubbleSvg(), size, size, 0.5, 0.5);
        root.append(b);
        const sx = pt.x + rng.int(-24, 24);
        const rise = 34 + rng.int(0, 30);
        const t = (yy: number, s: number): string => `translate(${U(sx)}, ${U(yy)}) scale(${s})`;
        void animate(b, [{ transform: t(pt.y, 0.4), opacity: 0 }, { transform: t(pt.y - rise * 0.3, 1), opacity: 0.95, offset: 0.3 }, { transform: t(pt.y - rise, 1.1), opacity: 0 }], { duration: 900 + rng.int(0, 300), delay: i * 60, easing: EASE_OUT }, scope).then(() => b.remove());
      }
    };

    /* ---------- Water ---------- */
    let wet: HTMLElement[] = [];
    const hoseRect = sided(ctx, { x: 446, y: 246, w: 108, h: 90 });
    /** Each tap sends one soft jet over the truck; `onSpray` is told when it lands. */
    const hoseStep = async (taps: number, onSpray: (n: number) => void): Promise<void> => {
      const flip = box(root, hoseRect);
      const hose = box(flip, { x: 0, y: 0, w: 108, h: 90 }, '', hoseSvg());
      const jetBox = box(root, sided(ctx, { x: 262, y: 226, w: 190, h: 83 }));
      const jet = box(jetBox, { x: 0, y: 0, w: 190, h: 83 }, '', jetSvg());
      jet.style.opacity = '0';
      if (side < 0) for (const f of [flip, jetBox]) f.style.transform = 'scaleX(-1)';
      jet.style.transformOrigin = '100% 40%';
      void popIn(hose, scope, 420);
      const pad = tapTool(ctx, root, {
        rect: sided(ctx, { x: 146, y: 180, w: 408, h: 184 }),
        taps,
        cls: 'two-pad',
        aim: () => ({ x: hoseRect.x + 54, y: hoseRect.y + 40 }),
        onTap(n) {
          audio.sfx('splash');
          const tilt = [4, -14, -4][(n - 1) % 3];
          void animate(jet, motion.reduced ? [{ opacity: 0 }, { opacity: 0.9, offset: 0.3 }, { opacity: 0 }] : [{ opacity: 0, transform: `rotate(${tilt}deg) scaleX(0.2)` }, { opacity: 0.95, transform: `rotate(${tilt}deg) scaleX(1)`, offset: 0.3 }, { opacity: 0.95, transform: `rotate(${-tilt}deg) scaleX(1)`, offset: 0.75 }, { opacity: 0, transform: `rotate(${-tilt}deg) scaleX(1)` }], { duration: 900, easing: EASE }, scope);
          if (!motion.reduced) void animate(hose, [{ transform: 'rotate(0deg)' }, { transform: `rotate(${tilt}deg)`, offset: 0.3 }, { transform: 'rotate(0deg)' }], { duration: 900, easing: EASE, hold: false }, scope);
          scope.after(260, () => onSpray(n), 'anim');
        },
      });
      await workAll(ctx, [pad]);
      pad.el.remove();
      await popOut(hose, scope);
      flip.remove();
      jetBox.remove();
    };

    const foam: Array<HTMLElement | null> = [];

    await project(ctx, [
      {
        id: 'hose',
        caption: 'act_car_wash',
        icon: hoseSvg(),
        async run() {
          await scope.wait(300);
          await hoseStep(3, (n) => {
            const gone = HOSED[n - 1];
            // Two spots go, the others get a little smaller.
            splats.forEach((s, i) => {
              if (i === gone) void animate(s, [{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: `translateY(${U(16)})` }], { duration: 520 }, scope);
            });
            bubbles({ x: middle.x + 50 - n * 26, y: middle.y }, n);
          });
        },
      },
      {
        id: 'soap',
        caption: 'car_wash_soap',
        icon: bubbleDyeSvg('pink'),
        async run() {
          const soaps = rng.shuffle(SOAPS).slice(0, 4);
          soaps.forEach((c, i) => foamOf.set(c, foams[i % foams.length]));
          const swatches = row(sided(ctx, { x: 140, y: 0, w: 414, h: 0 }), 4, 80, 22, 118).map((r, i) => ({ el: makeSwatch(root, r, bubbleDyeSvg(soaps[i])), value: soaps[i] }));
          for (const s of swatches) void popIn(s.el, scope, 420);
          const spots = [{ x: 24, y: 52 }, { x: 62, y: 46 }, { x: 100, y: 60 }].map(place);
          const xs = [-98, 0, 98];
          const making = openMaking(ctx, { ready: () => painter.full(), next: () => painter.next() });
          const painter = paintRegions<DyeColor>(ctx, making.scope, making.touch, {
            swatches,
            sound: 'bubble',
            regions: xs.map((dx, i) => ({
              el: makeRegion(root, { x: middle.x + dx - 40, y: 222, w: 80, h: 136 }),
              paint(c) {
                foam[i]?.remove();
                const size = i === 1 ? 104 : 92;
                const heap = box(root, { x: spots[i].x - size / 2, y: spots[i].y - size * 0.42, w: size, h: size * 0.78 }, '', foamSvg(c, i, foamOf.get(c)));
                ctx.somethingNew(FOAM_SHELF, foamOf.get(c) ?? 'plain', heap);
                heap.style.pointerEvents = 'none';
                foam[i] = heap;
                void popIn(heap.firstElementChild as SVGElement, scope, 420);
                bubbles(spots[i], i + 2);
              },
            })),
          });
          await making.finished;
          for (const b of root.querySelectorAll<HTMLElement>('.act-region')) b.remove();
          for (const s of swatches) void animate(s.el, [{ opacity: 1 }, { opacity: 0 }], { duration: 320 }, scope).then(() => s.el.remove());
        },
      },
      {
        id: 'scrub',
        caption: 'car_wash_scrub',
        icon: rubberSvg('brush'),
        async run() {
          const left_ = MUD_SPOTS.map((m, i) => ({ m, i })).filter(({ i }) => !HOSED.includes(i));
          const area = { x: at.x + 4, y: at.y + 40, w: w - 8, h: 150 };
          const rub = makeRub(ctx, root, { rect: area, spots: left_.map(({ m }) => ({ x: m.x * SCALE - 4, y: m.y * SCALE - 40, r: m.r * SCALE })), passes: ctx.level > 1 ? 2 : 1, tool: 'brush' });
          // The spots on the truck are the ones being rubbed: the tool's own drawings wear their look.
          left_.forEach(({ i }, k) => {
            const layer = rub.el.children[k];
            if (layer) layer.innerHTML = splatSvg(dirt, i);
            splats[i].remove();
          });
          // Foam shrinks to soft edges, so what is under it can be seen.
          for (const f of foam) if (f) void animate(f, [{ opacity: 1 }, { opacity: 0.55 }], { duration: 420 }, scope);
          root.append(rub.el);
          await workAll(ctx, [rub], { onStep: (_, n) => bubbles(rub.at?.() ?? middle, n) });
          rub.el.remove();
          for (const f of foam) if (f) void animate(f, [{ opacity: 0.55 }, { opacity: 1 }], { duration: 320 }, scope);
        },
      },
      {
        id: 'rinse',
        caption: 'car_wash_rinse',
        icon: dropSvg(),
        async run() {
          const order = side > 0 ? [2, 1, 0] : [0, 1, 2];
          await hoseStep(3, (n) => {
            const f = foam[order[n - 1]];
            if (f) void animate(f, motion.reduced ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, transform: 'translateY(0) scale(1)' }, { opacity: 0, transform: `translateY(${U(54)}) scale(0.8)` }], { duration: 760, easing: EASE }, scope).then(() => f.remove());
            const d = place({ x: [96, 62, 24][n - 1], y: [52, 36, 48][n - 1] });
            for (const dx of [-16, 14]) {
              const drop = box(root, { x: d.x + dx - 9, y: d.y + (dx > 0 ? 16 : 0), w: 18, h: 24 }, '', dropSvg());
              wet.push(drop);
              void popIn(drop, scope, 360);
            }
          });
        },
      },
      {
        id: 'dry',
        caption: 'car_wash_dry',
        icon: dryWith === 'fan' ? fanSvg() : dryWith === 'sun' ? drySunSvg() : rubberSvg('cloth'),
        async run() {
          const shine = (): void => {
            body.innerHTML = characterSvg('p2', { decor: { ...ctx.req.decor, truckShiny: true } });
          };
          if (dryWith !== 'cloth') {
            const sunny = dryWith === 'sun';
            const fanBox = box(root, sided(ctx, sunny ? { x: 440, y: 150, w: 118, h: 118 } : { x: 442, y: 216, w: 118, h: 140 }));
            if (side < 0 && !sunny) fanBox.style.transform = 'scaleX(-1)';
            const fan = sunny ? box(fanBox, { x: 0, y: 0, w: 118, h: 118 }, 'two-sun', drySunSvg()) : box(fanBox, { x: 0, y: 0, w: 118, h: 140 }, 'two-fan', fanSvg());
            ctx.somethingNew(DRY_SHELF, dryWith, fan);
            void popIn(fan, scope, 420);
            const taps = 3;
            const pad = tapTool(ctx, root, {
              rect: sided(ctx, sunny ? { x: 436, y: 146, w: 126, h: 126 } : { x: 442, y: 214, w: 118, h: 150 }),
              taps,
              onTap(n) {
                audio.sfx(sunny ? 'glow' : 'go', { gain: 0.7 });
                fan.classList.add('is-turning');
                if (sunny) void bounce(fan, scope, 0.6);
                const from = sided(ctx, { x: 430, y: 0, w: 0, h: 0 }).x;
                for (let i = 0; i < (sunny ? 0 : motion.reduced ? 1 : 3); i += 1) {
                  const b = sprite(breezeSvg(), 90, 40, 0.5, 0.5);
                  root.append(b);
                  const y = 220 + i * 40;
                  const t = (k: number): string => `translate(${U(from - side * 200 * k)}, ${U(y)}) scaleX(${side})`;
                  void animate(b, [{ transform: t(0), opacity: 0 }, { transform: t(0.4), opacity: 0.95, offset: 0.4 }, { transform: t(1), opacity: 0 }], { duration: 900, delay: i * 120, easing: EASE_OUT }, scope).then(() => b.remove());
                }
                for (const d of wet.slice((n - 1) * 2, n * 2)) void animate(d, [{ transform: 'translateX(0)', opacity: 1 }, { transform: `translateX(${U(-26 * side)})`, opacity: 0 }], { duration: 620, delay: 260 }, scope).then(() => d.remove());
              },
            });
            await workAll(ctx, [pad]);
            pad.el.remove();
            fan.classList.remove('is-turning');
            shine();
            await popOut(fan, scope);
          } else {
            const area = { x: at.x + 4, y: at.y + 40, w: w - 8, h: 150 };
            // One rub for every pair of drops.
            const spots = [96, 62, 24].map((x, i) => ({ x: x * SCALE, y: [58, 42, 54][i] * SCALE - 40, r: 26 }));
            const rub = makeRub(ctx, root, { rect: area, spots, passes: 2, tool: 'cloth' });
            spots.forEach((_, k) => {
              const layer = rub.el.children[k];
              if (layer) layer.innerHTML = `<svg viewBox="0 0 60 60"><g transform="translate(2 6)">${dropSvg().replace('<svg', '<svg width="22" height="28"')}</g><g transform="translate(34 22)">${dropSvg().replace('<svg', '<svg width="22" height="28"')}</g></svg>`;
            });
            for (const d of wet) d.remove();
            await workAll(ctx, [rub]);
            shine();
            rub.el.remove();
          }
          wet = [];
        },
      },
      ...(ctx.level >= 4
        ? [
            {
              id: 'wheels',
              caption: 'act_car_wash_wheels',
              icon: rubberSvg('cloth'),
              async run() {
                // Two wheels, and at the top level the lamp as well: rubbed till they gleam.
                const spots = [{ x: 31, y: 79 }, { x: 91, y: 79 }, ...(ctx.level >= 5 ? [{ x: 112, y: 53 }] : [])].map((p) => ({ x: p.x * SCALE - 4, y: p.y * SCALE - 60, r: 25 }));
                const rub = makeRub(ctx, root, { rect: { x: at.x + 4, y: at.y + 60, w: w + 14, h: 138 }, spots, passes: 2, look: 'dust', tool: 'cloth' });
                await workAll(ctx, [rub], { onStep: (_, n) => n % 2 === 0 && audio.sfx('sparkle', { gain: 0.6 }) });
                rub.el.remove();
                body.classList.add('is-rolling');
                await scope.wait(700);
                body.classList.remove('is-rolling');
              },
            },
          ]
        : []),
    ]);

    // Clean, dry and shiny: it shows itself off.
    audio.sfx('sparkle');
    for (const [px, py] of [[30, 30], [92, 26], [64, 60]]) ctx.sparkles(place({ x: px, y: py }), 4);
    body.classList.add('is-lit');
    await bounce(body, scope, 0.8);
    audio.sfx('chime2');
    await scope.wait(700);
    body.classList.remove('is-lit');
    return { decor: { truckShiny: true } };
  },
};

export default def;

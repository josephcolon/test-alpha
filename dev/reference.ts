/**
 * The reference project (development only, not in the pools): mend the little
 * wagon. It uses every hands-on mechanic once, as short as it can be, and is
 * the example to copy from. Open /road-home/dev/activity.html?id=reference
 */
import { circle, path, rect, svg } from '../src/art/toy';
import { DYE, dyeDeep, dyeSvg, fabricPaint } from '../src/art';
import { audio } from '../src/audio';
import { fabric } from '../src/core/creations';
import type { DyeColor, Fabric } from '../src/core/types';
import { animate, motion } from '../src/core/anim';
import { U } from '../src/core/dom';
import { box, type ActivityDef } from '../src/activities/kit';
import { fitParts, makeFastener, makeNail, makePart, makePump, makeRegion, makeRub, makeSwatch, paintRegions, workAll } from '../src/activities/hands';
import { TOOL_PICTURES } from '../src/activities/hands-art';
import { openMaking, project, type Step } from '../src/activities/project';

const BODY = { x: 247, y: 186, w: 200, h: 92 };
const wheelSvg = (c: DyeColor): string =>
  svg('0 0 60 60', circle(30, 30, 29, '#635c80') + circle(30, 30, 19, dyeDeep(c)) + circle(30, 29, 18, DYE[c]) + [0, 72, 144, 216, 288].map((a) => rect(28, 14, 4, 12, 2, '#fffaf2', { transform: `rotate(${a} 30 29)` })).join(''));

export const reference: ActivityDef = {
  id: 'reference',
  track: 'p2',
  kind: 'delight',
  async run(ctx) {
    const { rng, scope } = ctx;
    const extra = ctx.draw(['hammer', 'pump']);
    const paints = rng.shuffle<DyeColor>(['red', 'yellow', 'green', 'blue', 'purple', 'orange']).slice(0, 3);
    const parts: { left: Fabric; right: Fabric } = { left: fabric('brown'), right: fabric('brown') };

    // The wagon: one group that can roll at the end. Buttons go on the root, above it.
    const wagon = box(ctx.root, { x: 0, y: 0, w: 694, h: 390 });
    const body = box(wagon, BODY);
    const drawBody = (): void => {
      const half = (f: Fabric, d: string): string => {
        const { defs, layers } = fabricPaint(f, { scale: 1.4 });
        return defs + layers.map((fill) => path(d, fill)).join('');
      };
      body.innerHTML = svg('0 0 200 92', rect(0, 5, 200, 87, 18, '#a87f5f') + half(parts.left, 'M18 0H100V86H18Q0 86 0 68V18Q0 0 18 0Z') + half(parts.right, 'M100 0H182Q200 0 200 18V68Q200 86 182 86H100Z') + rect(10, 8, 180, 6, 3, '#ffffff', { opacity: 0.3 }));
    };
    drawBody();
    const plank = box(wagon, { x: 262, y: 206, w: 170, h: 52 }, '', svg('0 0 170 52', rect(0, 4, 170, 48, 14, '#8c86a8') + rect(0, 0, 170, 48, 14, '#b7b0d0')));
    const places = [{ x: 256, y: 252, w: 72, h: 72 }, { x: 366, y: 252, w: 72, h: 72 }];

    // The waiting player hands over a bolt.
    ctx.onHelp((m) => {
      audio.sfx('pop');
      void m.send(TOOL_PICTURES.bolt(), { size: 40 }).then(() => ctx.sparkles(m.to, 3));
    });

    const steps: Step[] = [
      {
        id: 'unscrew',
        caption: 'unscrew',
        icon: TOOL_PICTURES.driver(),
        async run() {
          const screws = [293, 401].map((x) => makeFastener(ctx, ctx.root, { x, y: 219, size: 84, kind: 'screw', dir: 'out', turns: 3 }));
          await workAll(ctx, screws);
          for (const s of screws) s.el.remove();
          audio.sfx('rustle');
          await animate(plank, [{ transform: 'translateY(0)', opacity: 1 }, { transform: `translateY(${U(-24)})`, opacity: 0 }], { duration: 480 }, scope);
        },
      },
      {
        id: 'rub',
        caption: 'rub_smooth',
        icon: TOOL_PICTURES.sander(),
        async run() {
          const rub = makeRub(ctx, ctx.root, { rect: BODY, spots: [{ x: 38, y: 44, r: 28 }, { x: 100, y: 48, r: 30 }, { x: 162, y: 42, r: 28 }] });
          await workAll(ctx, [rub]);
          rub.el.remove();
        },
      },
      {
        id: 'fit',
        caption: 'fit_parts',
        icon: wheelSvg('yellow'),
        async run() {
          await fitParts(ctx, [
            makePart(ctx.root, { rect: { x: 142, y: 276, w: 84, h: 84 }, to: places[0], markup: wheelSvg('yellow') }),
            makePart(ctx.root, { rect: { x: 468, y: 276, w: 84, h: 84 }, to: places[1], markup: wheelSvg('yellow') }),
          ]);
          // Fitted, they belong to the wagon.
          for (const el of ctx.root.querySelectorAll('.act-part')) el.remove();
          for (const p of places) box(wagon, p, 'dev-wheel', wheelSvg('yellow'));
        },
      },
      {
        id: 'bolts',
        caption: 'tighten_bolts',
        icon: TOOL_PICTURES.spanner(),
        async run() {
          const bolts = places.map((p) => makeFastener(ctx, ctx.root, { x: p.x + 36, y: p.y + 23, size: 84, turns: 4, noHole: true }));
          // Learning inside the job: the bolts are counted as they go home.
          await workAll(ctx, bolts, { onDone: (b, k) => ctx.count(k, b.el) });
          bolts.forEach((b) => wagon.append(b.el));
        },
      },
      extra === 'hammer'
        ? {
            id: 'hammer',
            caption: 'hammer_in',
            icon: TOOL_PICTURES.hammer(),
            async run() {
              const nails = [293, 401].map((x) => makeNail(ctx, ctx.root, { x, y: 208, size: 82, taps: 3, metal: 'gold' }));
              await workAll(ctx, nails);
              nails.forEach((n) => wagon.append(n.el));
            },
          }
        : {
            id: 'pump',
            caption: 'pump_up',
            icon: TOOL_PICTURES.pump(),
            async run() {
              const wheels = [...wagon.querySelectorAll<HTMLElement>('.dev-wheel')];
              const pump = makePump(ctx, ctx.root, { rect: { x: 142, y: 206, w: 90, h: 120 }, onAir: (f) => wheels.forEach((w) => void animate(w, [{ transform: `scale(${0.98 + 0.12 * f})` }, { transform: `scale(${1 + 0.1 * f})` }], { duration: 300 }, scope)) });
              await workAll(ctx, [pump]);
              await animate(pump.el, [{ opacity: 1 }, { opacity: 0 }], { duration: 320 }, scope);
              pump.el.remove();
            },
          },
      {
        id: 'paint',
        caption: 'your_way',
        icon: dyeSvg(paints[0]),
        async run() {
          const at = [{ x: 134, y: 124 }, { x: 134, y: 224 }, { x: 470, y: 124 }];
          const swatches = paints.map((c, i) => ({ el: makeSwatch(ctx.root, { ...at[i], w: 82, h: 82 }, dyeSvg(c)), value: c }));
          const region = (key: 'left' | 'right', x: number) => ({
            el: makeRegion(ctx.root, { x, y: BODY.y, w: 88, h: 82 }),
            paint(c: DyeColor) {
              parts[key] = fabric(c, { pattern: key === 'left' ? 'dots' : 'stripes' });
              drawBody();
            },
          });
          const making = openMaking(ctx, { ready: () => painter.full(), next: () => painter.next() });
          const painter = paintRegions(ctx, making.scope, making.touch, { swatches, regions: [region('left', 236), region('right', 342)] });
          await making.finished;
          for (const el of ctx.root.querySelectorAll('.act-swatch, .act-region')) el.remove();
        },
      },
    ];
    await project(ctx, steps);

    // It comes to life and gets used.
    ctx.caption('all_fixed');
    audio.sfx('go');
    const x = (d: number): string => (motion.reduced ? 'translateX(0)' : `translateX(${U(d)})`);
    await animate(wagon, [{ transform: x(0) }, { transform: x(-46), offset: 0.35 }, { transform: x(46), offset: 0.75 }, { transform: x(0) }], { duration: 2200 }, scope);
    return { creations: { home: [{ id: 'reference.wagon', style: 'wagon', by: 'p2', fabric: parts.left, trim: { kind: 'none', color: 'white' } }] } };
  },
};

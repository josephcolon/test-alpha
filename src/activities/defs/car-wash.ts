/**
 * Car wash (player two track, delight).
 * The truck is muddy. Every tap makes bubbles and scrubs the nearest mud
 * patch away; then a soft rinse sweeps across and the truck shines.
 */
import { CHAR } from '../../art';
import { audio } from '../../audio';
import { animate, EASE, EASE_OUT, motion } from '../../core/anim';
import { el, sprite, U } from '../../core/dom';
import { characterSvg } from '../../ui/character';
import { bounce } from '../../ui/fx';
import { ARCH, bubbleSvg, MUD_SPOTS, mudSvg, rinseSvg, washArchSvg } from '../draw';
import { box, choice, freePlay, PLAY, type ActivityDef, type Point } from '../kit';

const SCALE = 2.25;
const GROUND_Y = 358;

const def: ActivityDef = {
  id: 'car-wash',
  track: 'p2',
  kind: 'delight',

  async run(ctx) {
    const { root, scope, rng } = ctx;
    ctx.caption('act_car_wash');

    const w = CHAR.w * SCALE;
    const h = CHAR.h * SCALE;
    const x = PLAY.x + (PLAY.w - w) / 2;
    const y = GROUND_Y - CHAR.groundY * SCALE;

    // The arch stands around the truck.
    box(root, { x: PLAY.x + (PLAY.w - ARCH.w) / 2, y: GROUND_Y + 6 - ARCH.h, w: ARCH.w, h: ARCH.h }, 'act-arch', washArchSvg());

    const truck = box(root, { x, y, w, h }, 'act-wash-truck');
    const body = el('div', { class: 'act-wash-body' });
    body.style.cssText = 'position:absolute;inset:0;';
    body.innerHTML = characterSvg('p2', { decor: { ...ctx.req.decor, truckShiny: false } });
    truck.append(body);
    const mud = MUD_SPOTS.map((m, i) => {
      const d = el('div', { class: 'act-mud' });
      const size = m.r * 2 * SCALE;
      d.style.cssText = `left:${U(m.x * SCALE - size / 2)};top:${U(m.y * SCALE - size / 2)};width:${U(size)};height:${U(size)};`;
      d.innerHTML = mudSvg(i);
      truck.append(d);
      return { node: d, x: x + m.x * SCALE, y: y + m.y * SCALE, clean: false };
    });

    // One big pad over the whole wash: anywhere on it works.
    const pad = choice(root, { x: PLAY.x - 6, y: PLAY.y + 2, w: PLAY.w + 12, h: PLAY.h - 2 }, true, 'act-wash-pad');
    const bubbleLayer = box(root, { x: 0, y: 0, w: 694, h: 390 }, 'act-bubbles');

    const bubbles = (pt: Point, n: number): void => {
      audio.sfx('bubble', { step: n, pan: (pt.x - 347) / 347 });
      const count = motion.reduced ? 2 : 5;
      for (let i = 0; i < count; i += 1) {
        const size = 14 + rng.int(0, 16);
        const b = sprite(bubbleSvg(), size, size, 0.5, 0.5);
        b.classList.add('act-bubble');
        bubbleLayer.append(b);
        const sx = pt.x + rng.int(-22, 22);
        const sy = pt.y + rng.int(-16, 16);
        const rise = 28 + rng.int(0, 30);
        const t = (yy: number, s: number): string => `translate(${U(sx)}, ${U(yy)}) scale(${s})`;
        void animate(
          b,
          [
            { transform: t(sy, 0.4), opacity: 0 },
            { transform: t(sy - rise * 0.3, 1), opacity: 0.95, offset: 0.3 },
            { transform: t(sy - rise, 1.1), opacity: 0 },
          ],
          { duration: 900 + rng.int(0, 400), delay: i * 50, easing: EASE_OUT },
          scope,
        ).then(() => b.remove());
      }
    };

    const scrub = (pt: Point): void => {
      let best: (typeof mud)[number] | null = null;
      let bestD = Infinity;
      for (const m of mud) {
        if (m.clean) continue;
        const d = Math.hypot(m.x - pt.x, m.y - pt.y);
        if (d < bestD) {
          bestD = d;
          best = m;
        }
      }
      if (best) {
        best.clean = true;
        best.node.classList.add('is-clean');
      }
    };

    await scope.wait(400);
    await freePlay(ctx, pad, {
      taps: mud.length,
      slide: true,
      onTap(pt, n) {
        bubbles(pt, n);
        scrub(pt);
      },
      autoPoint: () => {
        const next = mud.find((m) => !m.clean);
        return next ? { x: next.x, y: next.y } : { x: x + w / 2, y: y + h / 2 };
      },
    });
    pad.dataset.used = 'true';
    await scope.wait(600);

    // The rinse: a soft curtain of water sweeps across, and the truck comes out shiny.
    audio.sfx('splash');
    const rinse = sprite(rinseSvg(), 90, 220, 0.5, 1);
    bubbleLayer.append(rinse);
    const rx = (xx: number): string => `translate(${U(xx)}, ${U(GROUND_Y)})`;
    const sweep = animate(
      rinse,
      [
        { transform: rx(x - 10), opacity: 0 },
        { transform: rx(x + 30), opacity: 0.9, offset: 0.15 },
        { transform: rx(x + w - 30), opacity: 0.9, offset: 0.85 },
        { transform: rx(x + w + 10), opacity: 0 },
      ],
      { duration: 1500, easing: EASE },
      scope,
    );
    await scope.wait(750);
    body.innerHTML = characterSvg('p2', { decor: { ...ctx.req.decor, truckShiny: true } });
    await sweep;
    rinse.remove();
    audio.sfx('sparkle');
    ctx.sparkles({ x: x + w * 0.3, y: y + h * 0.35 }, 4);
    ctx.sparkles({ x: x + w * 0.75, y: y + h * 0.3 }, 4);
    await bounce(body, scope, 0.8);
    await scope.wait(300);
    return { decor: { truckShiny: true } };
  },
};

export default def;

/**
 * Dump it (player two track, delight: nothing to get right).
 * The dump truck carries a heap of dirt. Every tap tips the bed a little
 * further; clumps tumble out of the back and pile up into a little hill.
 * After the last tip a small flag pops up on top, the bed comes down and the
 * truck gives a soft toot. The hill and its flag stay beside the road
 * (the director decides where: see placeDecor in src/game/star.ts).
 */
import { CHAR, truckSvg } from '../../art';
import { audio } from '../../audio';
import { animate, EASE, EASE_OUT, motion } from '../../core/anim';
import { el, sprite, U } from '../../core/dom';
import { rides } from '../../state';
import { characterSvg } from '../../ui/character';
import { bounce, popIn } from '../../ui/fx';
import {
  DUMP_FLAG_BASE,
  DUMP_HINGE,
  DUMP_REAR,
  dirtClumpSvg,
  dumpFlagSvg,
  dumpHillSvg,
  dumpLip,
  dumpOutcome,
  HILL_GROWTH,
  LOAD_LEFT,
  TIPS,
} from '../draw-jojo-b';
import { box, choice, freePlay, PLAY, type ActivityDef, type Point } from '../kit';


const SCALE = 2.1;
const GROUND_Y = 352;
const HILL_SCALE = 2.5;

const def: ActivityDef = {
  id: 'dump-it',
  track: 'p2',
  kind: 'delight',

  async run(ctx) {
    const { root, scope, rng } = ctx;
    ctx.caption('act_dump_it');

    // The player's own dump truck when that is their ride; otherwise a dump truck for the job.
    const own = rides().p2 === 'dump';
    const art = own
      ? characterSvg('p2', { decor: ctx.req.decor, load: 'dirt' })
      : truckSvg('dump', { load: 'dirt', shiny: ctx.req.decor.truckShiny });

    const w = CHAR.w * SCALE;
    const h = CHAR.h * SCALE;
    const x = PLAY.x + PLAY.w - w - 4;
    const y = GROUND_Y - CHAR.groundY * SCALE;
    const hinge: Point = { x: x + DUMP_HINGE.x * SCALE, y: y + DUMP_HINGE.y * SCALE };

    // The hill grows on the ground behind the truck; it starts as nothing.
    const hillW = 60 * HILL_SCALE;
    const hillH = 48 * HILL_SCALE;
    const hillX = Math.max(PLAY.x + 2, hinge.x - hillW - 28);
    const hillBox = box(root, { x: hillX, y: GROUND_Y + 4 - hillH, w: hillW, h: hillH }, 'act-dump-hill', dumpHillSvg());
    const hill = hillBox.firstElementChild as SVGElement;
    hill.style.transformOrigin = '50% 94%';
    hill.style.transform = 'scale(0)';
    const flagBox = box(root, { x: hillX, y: GROUND_Y + 4 - hillH, w: hillW, h: hillH }, 'act-dump-flag', dumpFlagSvg());
    const flag = flagBox.firstElementChild as SVGElement;
    flag.style.transformOrigin = `${DUMP_FLAG_BASE.x * 100}% ${DUMP_FLAG_BASE.y * 100}%`;
    flag.style.opacity = '0';

    const truck = box(root, { x, y, w, h }, 'act-dump-truck');
    const body = el('div');
    body.style.cssText = 'position:absolute;inset:0;';
    body.innerHTML = art;
    truck.append(body);
    const bed = body.querySelector<SVGGElement>('.rh-bed');
    const load = body.querySelector<SVGGElement>('.rh-load');
    // Pivot about the hinge in the drawing's own units, so it does not depend on the bed's box.
    if (bed) {
      bed.style.transformBox = 'view-box';
      bed.style.transformOrigin = `${DUMP_HINGE.x}px ${DUMP_HINGE.y}px`;
    }
    if (load) {
      load.style.transformBox = 'view-box';
      load.style.transformOrigin = `${DUMP_REAR.x + 4}px ${DUMP_REAR.y + 4}px`;
    }

    // When the big truck is the player's own ride it *is* them: the small one in their corner
    // steps aside meanwhile (its spot stays), so there are never two of the same truck side by side.
    const corner = own ? (ctx.actorChar?.closest<HTMLElement>('.act-portrait') ?? ctx.actorChar) : null;
    if (corner) void animate(corner, [{ opacity: 1 }, { opacity: 0 }], { duration: 400, easing: EASE }, scope);

    // One big pad over the whole scene: any tap tips the bed.
    const pad = choice(root, { x: PLAY.x - 6, y: PLAY.y + 2, w: PLAY.w + 12, h: PLAY.h - 2 }, true, 'act-dump-pad');
    pad.style.borderRadius = U(30);
    const fx = box(root, { x: 0, y: 0, w: 694, h: 390 }, 'act-dump-fx');

    let angle = 0;
    let tipped = 0;
    let chain: Promise<void> = Promise.resolve();

    /** Where the open back of the bed is at a given tip angle. */
    const lip = (deg: number): Point => {
      const p = dumpLip(deg);
      return { x: x + p.x * SCALE, y: y + p.y * SCALE };
    };

    /** A few clumps tumble from the back of the bed onto the hill. */
    const spill = (deg: number, grown: number): Promise<void> => {
      const from = lip(deg);
      const count = motion.reduced ? 1 : 3;
      const top = GROUND_Y - hillH * 0.62 * grown;
      const falls: Promise<void>[] = [];
      for (let i = 0; i < count; i += 1) {
        const size = 26 + rng.int(0, 10);
        const c = sprite(dirtClumpSvg(rng.int(0, 3)), size, size * 0.84, 0.5, 0.5);
        c.style.opacity = '0';
        fx.append(c);
        const to = { x: hillX + hillW * (0.42 + rng.next() * 0.2), y: top + rng.int(0, 10) };
        const mid = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - 16 };
        const lerp = (a: Point, b: Point, k: number): Point => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
        const t = (p: Point, s: number): string => `translate(${U(p.x)}, ${U(p.y)}) scale(${s})`;
        falls.push(
          animate(
            c,
            [
              // Out over the back of the bed: small and quickly solid, so it never reads as a ghost.
              { transform: t(from, 0.55), opacity: 0 },
              { transform: t(lerp(from, mid, 0.25), 0.8), opacity: 1, offset: 0.1 },
              { transform: t(mid, 1), opacity: 1, offset: 0.4 },
              { transform: t(to, 0.9), opacity: 1, offset: 0.85 },
              { transform: t(to, 0.8), opacity: 0 },
            ],
            { duration: 760, delay: i * 140, easing: EASE },
            scope,
          ).then(() => c.remove()),
        );
      }
      return Promise.all(falls).then(() => undefined);
    };

    /** One tap's worth: tip further, spill, grow the hill. */
    const tip = async (n: number): Promise<void> => {
      const k = Math.min(n, TIPS.length) - 1;
      const to = TIPS[k];
      audio.sfx('tip', { step: n });
      const turning = bed
        ? animate(bed, [{ transform: `rotate(${angle}deg)` }, { transform: `rotate(${to}deg)` }], { duration: 760, easing: EASE }, scope)
        : scope.wait(760);
      angle = to;
      if (load) {
        const was = k === 0 ? 1 : LOAD_LEFT[k - 1];
        const now = LOAD_LEFT[k];
        void animate(
          load,
          [
            { transform: `scale(${was})`, opacity: 1 },
            { transform: `scale(${Math.max(now, 0.12)})`, opacity: now > 0 ? 1 : 0 },
          ],
          { duration: 900, delay: 260 },
          scope,
        );
      }
      await scope.wait(320);
      const falling = spill(to, HILL_GROWTH[k]);
      await scope.wait(480);
      audio.sfx('flump');
      void animate(
        hill,
        [{ transform: `scale(${k === 0 ? 0 : HILL_GROWTH[k - 1]})` }, { transform: `scale(${HILL_GROWTH[k]})` }],
        { duration: 600, easing: EASE_OUT },
        scope,
      );
      await Promise.all([turning, falling]);
      tipped = n;
    };

    await scope.wait(500);
    await freePlay(ctx, pad, {
      taps: TIPS.length,
      onTap(_pt, n) {
        chain = chain.then(() => (scope.alive ? tip(n) : undefined));
      },
      // The hand taps the bed itself, so the picture says where the action is.
      autoPoint: () => ({ x: x + 36 * SCALE, y: y + 40 * SCALE }),
    });
    pad.dataset.used = 'true';
    await chain;
    if (!scope.alive || tipped < TIPS.length) return dumpOutcome();

    // The empty bed comes down, a flag pops up on the new hill, and the truck toots softly.
    await scope.wait(200);
    if (bed) await animate(bed, [{ transform: `rotate(${angle}deg)` }, { transform: 'rotate(0deg)' }], { duration: 1000, easing: EASE }, scope);
    audio.sfx('pop');
    flag.style.opacity = '1';
    await popIn(flag, scope, 520);
    audio.sfx('sparkle');
    ctx.sparkles({ x: hillX + hillW * DUMP_FLAG_BASE.x, y: GROUND_Y + 4 - hillH + hillH * 0.12 }, 5);
    await scope.wait(450);
    audio.sfx('chime2');
    body.classList.add('is-lit');
    await bounce(body, scope, 0.6);
    await scope.wait(500);
    body.classList.remove('is-lit');
    // Back in the corner for the celebration's hop.
    if (corner) await animate(corner, [{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: EASE }, scope);
    await scope.wait(200);
    return dumpOutcome();
  },
};

export default def;

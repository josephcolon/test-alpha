/**
 * Fix the truck (player two track, learning: shapes).
 * A box truck in the player's ride colours has one empty place, a wheel or a
 * window, shown as a dashed outline. Pick the piece that fits among two
 * (level 1) or three (levels 2-3); level 3 may offer the same shape in the
 * wrong size. The piece hops into place, the truck smiles and toots.
 */
import { audio } from '../../audio';
import { animate, EASE, motion } from '../../core/anim';
import { el, U } from '../../core/dom';
import { rides } from '../../state';
import { bounce } from '../../ui/fx';
import { FIX_TRUCK, fixHub, fixPieceSvg, fixTruckSvg, planFix, shapeExtent, SIZE_FACTOR } from '../draw-jojo-b';
import { box, choice, chooseOne, hopBy, PLAY, row, type ActivityDef } from '../kit';

/* ---------- Layout (design units) ---------- */

/** Truck viewBox units to design units. */
const K = 1.28;
const TILE = 92;
const TILE_GAP = 34;
/** How far the mended truck rolls on (the layout leaves this much room on its right). */
const ROLL = 20;

const def: ActivityDef = {
  id: 'fix-truck',
  track: 'p2',
  kind: 'learning',

  async run(ctx) {
    const { root, scope, rng } = ctx;
    const round = planFix(ctx.curriculum, ctx.level, rng);
    const kind = rides().p2;
    ctx.caption('act_fix_truck');

    // The truck stands in the upper part of the play area, the pieces wait on tiles below it.
    const tileY = PLAY.y + PLAY.h - TILE;
    const tw = FIX_TRUCK.w * K;
    const th = FIX_TRUCK.h * K;
    const tx = PLAY.x + (PLAY.w - tw) / 2;
    const ty = PLAY.y + 2;
    const truck = box(root, { x: tx, y: ty, w: tw, h: th }, 'act-fix-truck');
    const draw = (opts: { fixed: boolean; grin?: boolean }): void => {
      truck.innerHTML = fixTruckSvg(kind, {
        missing: opts.fixed ? null : round.spot,
        windowShape: round.windowShape,
        grin: opts.grin,
      });
    };
    draw({ fixed: false });
    truck.dataset.spot = round.spot;
    truck.dataset.shape = round.shape;

    // Where the empty place is, and how big, in design units.
    const place =
      round.spot === 'wheel'
        ? { x: tx + FIX_TRUCK.wheels[0].x * K, y: ty + FIX_TRUCK.wheels[0].y * K, s: FIX_TRUCK.wheelS * K }
        : { x: tx + FIX_TRUCK.window.x * K, y: ty + FIX_TRUCK.window.y * K, s: FIX_TRUCK.window.s * K };

    const pieces: HTMLElement[] = [];
    const choices = row(PLAY, round.choices.length, TILE, TILE_GAP, tileY).map((r, i) => {
      const c = round.choices[i];
      const b = choice(root, r, c.correct, 'act-fix-tile rh-tile');
      b.dataset.shape = c.shape;
      b.dataset.size = c.size;
      const s = place.s * SIZE_FACTOR[c.size];
      const ext = shapeExtent(c.shape, s);
      const piece = el('div', { class: 'act-fix-piece' });
      piece.style.cssText = `position:absolute;left:${U((TILE - ext.w) / 2)};top:${U((TILE - ext.h) / 2)};width:${U(ext.w)};height:${U(ext.h)};pointer-events:none;`;
      piece.innerHTML = fixPieceSvg(round.spot, c.shape, s, fixHub(kind));
      b.append(piece);
      pieces.push(piece);
      return { el: b, correct: c.correct };
    });

    await scope.wait(500);
    await chooseOne(ctx, choices);

    // The piece hops from its tile into the empty place and the truck is whole again.
    const index = choices.findIndex((c) => c.correct);
    const piece = pieces[index];
    const tile = choices[index].el;
    choices.forEach((c, i) => {
      if (i !== index) void animate(c.el, [{ opacity: c.el.classList.contains('is-wrong') ? 0.36 : 1 }, { opacity: 0 }], { duration: 400 }, scope);
    });
    const from = ctx.centreOf(piece);
    tile.classList.remove('rh-glow', 'is-hint');
    piece.style.zIndex = '2';
    tile.style.zIndex = '2';
    await hopBy(piece, place.x - from.x, place.y - from.y, 1, scope, 640);
    audio.sfx('crate');
    draw({ fixed: true });
    piece.style.opacity = '0';
    void animate(tile, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 }, scope);
    ctx.sparkles({ x: place.x, y: place.y - 6 }, 5);
    // The new piece settles in: the truck gives one soft little squash about its wheels.
    if (!motion.reduced) {
      truck.style.transformOrigin = `50% ${(FIX_TRUCK.groundY / FIX_TRUCK.h) * 100}%`;
      await animate(
        truck,
        [
          { transform: 'scale(1, 1)' },
          { transform: 'scale(1.025, 0.97)', offset: 0.45 },
          { transform: 'scale(1, 1)' },
        ],
        { duration: 520, easing: EASE },
        scope,
      );
    }
    await scope.wait(380);

    // A big smile and a soft toot with the lamps.
    draw({ fixed: true, grin: true });
    audio.sfx('chime2');
    truck.classList.add('is-lit');
    await bounce(truck, scope, 0.8);
    truck.classList.remove('is-lit');
    await scope.wait(600);
    // Whole again: it rolls on a little, wheels turning, and toots once more.
    truck.classList.add('is-rolling');
    await animate(truck, [{ transform: 'translateX(0)' }, { transform: `translateX(${U(ROLL)})` }], { duration: 1500, easing: EASE }, scope);
    truck.classList.remove('is-rolling');
    truck.classList.add('is-lit');
    audio.sfx('chime2');
    await scope.wait(600);
    truck.classList.remove('is-lit');
    await scope.wait(200);
  },
};

export default def;

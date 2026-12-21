/**
 * Load the truck (player two track, learning: counting).
 * A sign shows a numeral with that many dots; the trailer has that many
 * outlined places. Tap crates on the dock: each hops into the next place and
 * is counted on screen and aloud. Crates tapped quickly one after another
 * queue up and load in turn. Extra crates stay behind.
 */
import { CHAR } from '../../art';
import { audio } from '../../audio';
import { animate, EASE } from '../../core/anim';
import { el, U } from '../../core/dom';
import { characterSvg } from '../../ui/character';
import { countSignSvg, crateSvg, dockSvg, slotSvg, TRAILER, trailerSlotX, trailerSvg, trailerWidth } from '../draw';
import { box, choice, GAP, hopBy, PLAY, row, tapEach, WIDE, type ActivityDef } from '../kit';

const CRATE = 84;
const CRATE_ART = 0.78;
const TRUCK_W = 112;
const SIGN = { w: 70, h: 104 };
const GROUND_Y = 362;
const MAX_CRATES = 6;
/** How far the trailer's deck tucks under the truck's tail. */
const HITCH = 10;
/** How far the loaded truck rolls forward. The layout keeps this much road free ahead of it. */
const ROLL = 22;

const def: ActivityDef = {
  id: 'load-truck',
  track: 'p2',
  kind: 'learning',

  async run(ctx) {
    const { root, scope, rng } = ctx;
    const max = Math.max(1, Math.min(5, ctx.curriculum.playerTwo.countMax));
    const [lo, hi] = ctx.level === 1 ? [1, 3] : ctx.level === 2 ? [2, 4] : [3, 5];
    const need = Math.min(max, rng.int(Math.min(lo, max), Math.min(hi, max)));
    const crates = Math.min(MAX_CRATES, need + rng.int(0, 2));

    ctx.caption('act_load_truck');

    // The dock and its crates, across the wide band.
    const spots = row(WIDE, crates, CRATE, GAP, WIDE.y + 6);
    const dockX = spots[0].x - 16;
    const dockW = spots[crates - 1].x + CRATE + 16 - dockX;
    box(root, { x: dockX, y: WIDE.y + 6 + CRATE - 10, w: dockW, h: 26 }, 'act-dock', dockSvg(dockW));
    const buttons = spots.map((r) => choice(root, r, true, 'act-crate', crateSvg()));

    // The rig: sign, trailer, truck, standing between the corner portraits.
    const room = PLAY.w - ROLL - SIGN.w - 10 - TRUCK_W + HITCH;
    const slot = Math.min(52, Math.floor((room - TRAILER.pad * 2 - (need - 1) * TRAILER.gap) / need));
    const tw = trailerWidth(need, slot);
    const total = SIGN.w + 10 + tw + TRUCK_W - HITCH;
    const x0 = PLAY.x + (PLAY.w - ROLL - total) / 2;
    box(root, { x: x0, y: GROUND_Y + 2 - SIGN.h, w: SIGN.w, h: SIGN.h }, 'act-sign', countSignSvg(need));

    const truckH = (TRUCK_W * CHAR.h) / CHAR.w;
    const rigX = x0 + SIGN.w + 10;
    const rigTop = GROUND_Y - (truckH * CHAR.groundY) / CHAR.h;
    const rig = box(root, { x: rigX, y: rigTop, w: tw + TRUCK_W - HITCH, h: truckH }, 'act-rig');
    const trailerTop = GROUND_Y - rigTop - (TRAILER.h - 2);
    const trailer = el('div', { class: 'act-box' });
    trailer.style.cssText = `left:0;top:${U(trailerTop)};width:${U(tw)};height:${U(TRAILER.h)};`;
    trailer.innerHTML = trailerSvg(need, slot);
    const truck = el('div', { class: 'act-box act-rig-truck' });
    truck.style.cssText = `left:${U(tw - HITCH)};top:0;width:${U(TRUCK_W)};height:${U(truckH)};`;
    truck.innerHTML = characterSvg('p2', { decor: ctx.req.decor });
    rig.append(trailer, truck);
    const slotEls = Array.from({ length: need }, (_, i) => {
      const s = el('div', { class: 'act-box act-slot' });
      s.style.cssText = `left:${U(trailerSlotX(i, slot))};top:${U(trailerTop + TRAILER.deckY - slot)};width:${U(slot)};height:${U(slot)};`;
      s.innerHTML = slotSvg();
      rig.append(s);
      return s;
    });

    await scope.wait(500);

    await tapEach(ctx, buttons, need, async (crate, n) => {
      const target = slotEls[n - 1];
      const from = ctx.centreOf(crate);
      const to = ctx.centreOf(target);
      await hopBy(crate.firstElementChild ?? crate, to.x - from.x, to.y - from.y, slot / (CRATE * CRATE_ART), scope, 560);
      audio.sfx('crate');
      target.innerHTML = crateSvg();
      target.classList.add('is-full');
      crate.style.opacity = '0';
      ctx.count(n, target);
      // A short beat only: crates tapped ahead are already waiting their turn.
      await scope.wait(180);
    });

    // Full: the spare crates settle back, the truck chimes and rolls a little.
    for (const b of buttons) {
      if (b.dataset.used !== 'true') {
        b.classList.add('is-spare');
        b.dataset.used = 'true';
      }
    }
    await scope.wait(500);
    audio.sfx('chime2');
    truck.classList.add('is-lit', 'is-rolling');
    await animate(rig, [{ transform: 'translateX(0)' }, { transform: `translateX(${U(ROLL)})` }], { duration: 1100, easing: EASE }, scope);
    truck.classList.remove('is-lit', 'is-rolling');
    await scope.wait(200);
  },
};

export default def;

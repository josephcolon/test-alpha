/**
 * Color garage (player two track, learning: colours).
 * A little car of one colour drives up. Each garage door has its colour on
 * the panel and on a round swatch above it. Tap the door that matches the
 * car: it rolls up, the car drives in, and the door comes down behind it.
 *
 * Level 1: two very different colours. Level 2: three doors. Level 3: three
 * doors in neighbouring colours (see planGarage in ../draw-jojo-a.ts).
 */
import { CHAR } from '../../art';
import { audio } from '../../audio';
import { animate, EASE, EASE_OUT, motion } from '../../core/anim';
import { el, U } from '../../core/dom';
import {
  doorPanelSvg,
  doorPlaqueSvg,
  GARAGE,
  garageCarSvg,
  garageInsideSvg,
  garagePaint,
  garageWallSvg,
  planGarage,
} from '../draw-jojo-a';
import { box, choice, chooseOne, PLAY, type ActivityDef } from '../kit';

/** The doors' bottom edge: the garage floor, level with the tops of the corner portraits. */
const FLOOR_Y = 254;
/** Where the car waits, on the drive below the doors. */
const GROUND_Y = 362;
const CAR_W = 140;
/** How far the car drives in from. */
const ARRIVE = 130;

const def: ActivityDef = {
  id: 'color-garage',
  track: 'p2',
  kind: 'learning',

  async run(ctx) {
    const { root, scope, rng } = ctx;
    const round = planGarage(ctx.curriculum, ctx.level, rng);
    ctx.caption('act_color_garage');

    const n = round.doors.length;
    const { doorW, doorH, margin, roofH, openX, openY, openW, openH } = GARAGE;
    const gap = n === 2 ? 64 : 26;
    const rowW = n * doorW + (n - 1) * gap;
    const wallW = rowW + margin * 2;
    const wallH = doorH + roofH + 6;
    const cx = PLAY.x + PLAY.w / 2;
    const wallX = cx - wallW / 2;
    const doorTop = FLOOR_Y - doorH;
    const doorXs = Array.from({ length: n }, (_, i) => wallX + margin + i * (doorW + gap));

    // Layers, back to front: wall, open insides, the car, the doors.
    box(
      root,
      { x: wallX, y: FLOOR_Y - wallH, w: wallW, h: wallH },
      'act-garage',
      garageWallSvg(wallW, wallH, doorXs.map((x) => x - wallX)),
    );
    const insides = doorXs.map((x) => {
      const d = box(root, { x: x + openX, y: doorTop + openY, w: openW, h: openH }, 'act-garage-inside', garageInsideSvg());
      d.style.opacity = '0';
      return d;
    });

    const carH = (CAR_W * CHAR.h) / CHAR.w;
    const carX = cx - CAR_W / 2;
    const carY = GROUND_Y - (carH * CHAR.groundY) / CHAR.h;
    const car = box(root, { x: carX, y: carY, w: CAR_W, h: carH }, 'act-garage-car', garageCarSvg(garagePaint(round.target)));
    car.dataset.color = round.target;
    // Scale about the wheels, so the car stays on the ground as it shrinks into the garage.
    car.style.transformOrigin = `50% ${(CHAR.groundY / CHAR.h) * 100}%`;

    const choices = round.doors.map((k, i) => {
      const b = choice(root, { x: doorXs[i], y: doorTop, w: doorW, h: doorH }, k === round.target, 'act-garage-door');
      b.dataset.color = k;
      b.style.setProperty('--r', U(16));
      const plaque = el('div', { class: 'act-box' });
      plaque.style.cssText = `left:0;top:0;width:${U(doorW)};height:${U(GARAGE.plaqueH)};`;
      plaque.innerHTML = doorPlaqueSvg(garagePaint(k));
      const panel = el('div', { class: 'act-box act-garage-panel' });
      panel.style.cssText = `left:${U(openX)};top:${U(openY)};width:${U(openW)};height:${U(openH)};transform-origin:50% 0;`;
      panel.innerHTML = doorPanelSvg(garagePaint(k));
      b.append(plaque, panel);
      return { el: b, correct: k === round.target, panel, inside: insides[i] };
    });

    // The car drives up and stops in the middle of the drive.
    car.classList.add('is-rolling');
    if (motion.reduced) await animate(car, [{ opacity: 0 }, { opacity: 1 }], { duration: 500 }, scope);
    else
      await animate(
        car,
        [
          { transform: `translateX(${U(-ARRIVE)})`, opacity: 0 },
          { transform: `translateX(${U(-ARRIVE * 0.6)})`, opacity: 1, offset: 0.3 },
          { transform: 'translateX(0)', opacity: 1 },
        ],
        { duration: 1200, easing: EASE_OUT },
        scope,
      );
    car.classList.remove('is-rolling');
    await scope.wait(250);

    await chooseOne(ctx, choices);

    // The door rolls up, the car drives in, the door comes down.
    const right = choices.find((c) => c.correct) ?? choices[0];
    audio.sfx('door');
    void animate(right.inside, [{ opacity: 0 }, { opacity: 1 }], { duration: 250 }, scope);
    await animate(right.panel, [{ transform: 'scaleY(1)' }, { transform: 'scaleY(0.1)' }], { duration: 650, easing: EASE }, scope);

    const from = { x: carX + CAR_W / 2, y: GROUND_Y };
    const door = ctx.centreOf(right.el);
    const to = { x: door.x, y: doorTop + openY + openH - 4 };
    const scale = (openW - 14) / CAR_W;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    // The car faces right; for a door on the left it turns round first, so it always drives in forwards.
    const turn = dx < -20;
    const fx = turn ? -1 : 1;
    const mid = 1 - (1 - scale) * 0.15;
    car.classList.add('is-rolling');
    if (motion.reduced) {
      car.style.transform = `translate(${U(dx)}, ${U(dy)}) scale(${fx * scale}, ${scale})`;
      await animate(car, [{ opacity: 0 }, { opacity: 1 }], { duration: 500 }, scope);
    } else {
      await animate(
        car,
        [
          { transform: 'translate(0, 0) scale(1, 1)' },
          ...(turn ? [{ transform: 'translate(0, 0) scale(-1, 1)', offset: 0.2 }] : []),
          { transform: `translate(${U(dx)}, ${U(dy * 0.1)}) scale(${fx * mid}, ${mid})`, offset: Math.abs(dx) > 20 ? (turn ? 0.55 : 0.42) : 0.1 },
          { transform: `translate(${U(dx)}, ${U(dy)}) scale(${fx * scale}, ${scale})` },
        ],
        { duration: turn ? 1900 : 1500, easing: EASE },
        scope,
      );
    }
    car.classList.remove('is-rolling');
    audio.sfx('door');
    await animate(right.panel, [{ transform: 'scaleY(0.1)' }, { transform: 'scaleY(1)' }], { duration: 800, easing: EASE }, scope);
    car.style.opacity = '0';
    // The little windows in the door light up: the car is home.
    const lit = right.panel.querySelector('.jja-door-lit');
    if (lit) void animate(lit, [{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: EASE }, scope);
    ctx.sparkles({ x: door.x, y: doorTop + 14 }, 5);
    await scope.wait(1100);
  },
};

export default def;

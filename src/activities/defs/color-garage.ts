/**
 * Color garage (player two track, learning: colours and mixing).
 *   car ...  little cars come home one after another, each to the door of its
 *            own colour (two cars at level 1, three above it)
 *   mix      the last car has no colour yet: any two pots make a new one
 *   paint    every tap brushes it on; the empty door takes the same colour
 *   deco     from level 4 on, something pretty for its doors, once or twice
 * Then all the doors roll up once more, and everyone is home.
 *
 * Which colours stand side by side is planGarage's call (../draw-jojo-a.ts).
 */
import { CHAR, DYE, mixDyes } from '../../art';
import { audio } from '../../audio';
import { animate, EASE, EASE_OUT, motion } from '../../core/anim';
import { el, U } from '../../core/dom';
import type { DyeColor } from '../../core/types';
import { popIn } from '../../ui/fx';
import { doorPanelSvg, doorPlaqueSvg, GARAGE, garageCarSvg, garageInsideSvg, garagePaint, garageWallSvg, planGarage } from '../draw-jojo-a';
import { carDecoSvg, dripSvg, garageBigCarSvg, paintBrushSvg, potSvg, swirlSvg, tubPaintSvg, tubSvg } from '../draw-two';
import { workAll } from '../hands';
import { box, choice, chooseOne, GAP, PLAY, tapEach, type ActivityDef } from '../kit';
import { CAR_SHELF, DECO_SHELF, decoRounds, planArrivals, POTS, SOFT_POTS, type CarDeco, type CarKind } from '../plan-two';
import { project, type Step } from '../project';
import { pickOneOf } from '../together-parts';
import { gift, glide, sided, tapTool, toss } from '../two';

/** The doors' bottom edge: the garage floor, clear of the corner portraits. */
const FLOOR_Y = 250;
/** Where a car waits, on the drive below the doors. */
const GROUND_Y = 360;
const CAR_W = 132;
/** How far a car drives in from. */
const ARRIVE = 130;
/** A door and a car that have no colour yet. */
const BARE = '#e9e4f0';

const carSvg = (kind: CarKind, colour: string): string => (kind === 'car' ? garageCarSvg(colour) : garageBigCarSvg(kind, colour));

const def: ActivityDef = {
  id: 'color-garage',
  track: 'p2',
  kind: 'learning',
  hasWrong: true,

  async run(ctx) {
    const { root, scope, rng } = ctx;
    const round = planGarage(ctx.curriculum, ctx.level, rng);
    const kinds = ctx.supplies(CAR_SHELF);
    const arrivals = planArrivals(round.doors, rng, kinds);
    const lastKind = rng.pick(kinds.filter((k) => k !== arrivals[arrivals.length - 1].kind));
    const potSet = ctx.level >= 3 && rng.chance(0.5) ? SOFT_POTS : POTS;
    const decos = decoRounds(ctx.making);
    const decoPairs: Array<[CarDeco, CarDeco]> = [];
    if (decos > 0) {
      const all = rng.shuffle(ctx.supplies(DECO_SHELF));
      for (let i = 0; i < decos; i += 1) decoPairs.push([all[i * 2], all[i * 2 + 1]]);
    }
    gift(ctx, () => paintBrushSvg('#b99aee'));

    /* ---------- The garage: one door for each car, and one still without a colour ---------- */
    const count = round.doors.length + 1;
    const bare = rng.int(0, count - 1);
    const { doorW, doorH, margin, roofH, openX, openY, openW, openH } = GARAGE;
    const gap = count === 3 ? 26 : GAP;
    const wallW = count * doorW + (count - 1) * gap + margin * 2;
    const wallH = doorH + roofH + 6;
    const wall = sided(ctx, { x: count === 3 ? 140 : 14, y: FLOOR_Y - wallH, w: wallW, h: wallH });
    const doorTop = FLOOR_Y - doorH;
    const doorXs = Array.from({ length: count }, (_, i) => wall.x + margin + i * (doorW + gap));
    box(root, wall, 'act-garage', garageWallSvg(wallW, wallH, doorXs.map((x) => x - wall.x)));

    for (const x of doorXs) box(root, { x: x + openX, y: doorTop + openY, w: openW, h: openH }, 'act-garage-inside', garageInsideSvg());
    // The cars live between the open insides and the doors.
    const street = box(root, { x: 0, y: 0, w: 694, h: 390 });

    const fillDoor = (b: HTMLElement, colour: string): HTMLElement => {
      b.replaceChildren();
      const plaque = el('div', { class: 'act-box' });
      plaque.style.cssText = `left:0;top:0;width:${U(doorW)};height:${U(GARAGE.plaqueH)};`;
      plaque.innerHTML = doorPlaqueSvg(colour);
      const panel = el('div', { class: 'act-box act-garage-panel' });
      panel.style.cssText = `left:${U(openX)};top:${U(openY)};width:${U(openW)};height:${U(openH)};transform-origin:50% 0;`;
      panel.innerHTML = doorPanelSvg(colour);
      b.append(plaque, panel);
      return panel;
    };
    const colours = [...round.doors];
    const doors = doorXs.map((x, i) => {
      const at = { x, y: doorTop, w: doorW, h: doorH };
      if (i === bare) {
        const node = box(root, at);
        return { el: node, color: null, panel: fillDoor(node, BARE) };
      }
      const color = colours.shift() ?? round.target;
      const node = choice(root, at, false, 'act-garage-door');
      node.dataset.color = color;
      node.dataset.used = 'true';
      node.style.setProperty('--r', U(16));
      return { el: node, color, panel: fillDoor(node, garagePaint(color)) };
    });
    const choices = doors.filter((d) => d.color !== null);

    /* ---------- Cars ---------- */
    const carH = (CAR_W * CHAR.h) / CHAR.w;
    const cx = PLAY.x + PLAY.w / 2;
    const carY = GROUND_Y - (carH * CHAR.groundY) / CHAR.h;

    const arrive = async (markup: string): Promise<HTMLElement> => {
      const car = box(street, { x: cx - CAR_W / 2, y: carY, w: CAR_W, h: carH }, 'act-garage-car', markup);
      // Scale about the wheels, so the car stays on the ground as it shrinks into the garage.
      car.style.transformOrigin = `50% ${(CHAR.groundY / CHAR.h) * 100}%`;
      car.classList.add('is-rolling');
      if (motion.reduced) await animate(car, [{ opacity: 0 }, { opacity: 1 }], { duration: 500 }, scope);
      else
        await animate(
          car,
          [{ transform: `translateX(${U(-ARRIVE)})`, opacity: 0 }, { transform: `translateX(${U(-ARRIVE * 0.6)})`, opacity: 1, offset: 0.3 }, { transform: 'translateX(0)', opacity: 1 }],
          { duration: 1000, easing: EASE_OUT },
          scope,
        );
      car.classList.remove('is-rolling');
      return car;
    };

    /** Up goes door i, in drives the car, and the door comes down behind it. */
    const park = async (car: HTMLElement, i: number, lit: boolean): Promise<void> => {
      const { panel } = doors[i];
      audio.sfx('door');
      await animate(panel, [{ transform: 'scaleY(1)' }, { transform: 'scaleY(0.1)' }], { duration: 520, easing: EASE }, scope);
      const dx = doorXs[i] + doorW / 2 - cx;
      const dy = doorTop + openY + openH - 4 - GROUND_Y;
      const scale = (openW - 12) / CAR_W;
      // Cars face right: for a door on the left it turns round first, so it always drives in forwards.
      const turn = dx < -20;
      const f = turn ? -1 : 1;
      const mid = 1 - (1 - scale) * 0.15;
      car.classList.add('is-rolling');
      if (motion.reduced) {
        car.style.transform = `translate(${U(dx)}, ${U(dy)}) scale(${f * scale}, ${scale})`;
        await animate(car, [{ opacity: 0 }, { opacity: 1 }], { duration: 400 }, scope);
      } else
        await animate(
          car,
          [
            { transform: 'translate(0, 0) scale(1, 1)' },
            ...(turn ? [{ transform: 'translate(0, 0) scale(-1, 1)', offset: 0.2 }] : []),
            { transform: `translate(${U(dx)}, ${U(dy * 0.1)}) scale(${f * mid}, ${mid})`, offset: Math.abs(dx) > 20 ? (turn ? 0.55 : 0.42) : 0.1 },
            { transform: `translate(${U(dx)}, ${U(dy)}) scale(${f * scale}, ${scale})` },
          ],
          { duration: turn ? 1600 : 1300, easing: EASE },
          scope,
        );
      car.classList.remove('is-rolling');
      audio.sfx('door');
      await animate(panel, [{ transform: 'scaleY(0.1)' }, { transform: 'scaleY(1)' }], { duration: 560, easing: EASE }, scope);
      // The little windows in the door light up: this one is home.
      const glow = lit ? panel.querySelector('.jja-door-lit') : null;
      if (glow) void animate(glow, [{ opacity: 0 }, { opacity: 1 }], { duration: 500 }, scope);
      ctx.sparkles({ x: doorXs[i] + doorW / 2, y: doorTop + 14 }, 4);
      await scope.wait(260);
    };

    const homeSteps: Step[] = arrivals.map(({ color, kind }, k) => ({
      id: `car-${k + 1}`,
      caption: 'act_color_garage',
      icon: carSvg(kind, garagePaint(color)),
      async run() {
        // Every door may be asked again: the one that wobbled last time is as good as new.
        for (const d of choices) {
          d.el.classList.remove('is-wrong', 'is-right', 'rh-glow', 'is-hint');
          d.el.removeAttribute('aria-disabled');
          delete d.el.dataset.chosen;
          delete d.el.dataset.used;
          d.el.dataset.correct = String(d.color === color);
        }
        const car = await arrive(carSvg(kind, garagePaint(color)));
        ctx.somethingNew(CAR_SHELF, kind, car);
        ctx.focus(car);
        await chooseOne(ctx, choices.map((d) => ({ el: d.el as HTMLButtonElement, correct: d.color === color })));
        for (const d of choices) d.el.dataset.used = 'true';
        await park(car, doors.findIndex((d) => d.color === color), true);
        for (const d of choices) d.el.classList.remove('is-right', 'rh-glow', 'is-hint');
      },
    }));

    /* ---------- The last car: a colour nobody had yet ---------- */
    let mixed: DyeColor = 'green';
    let lastCar: HTMLElement | null = null;
    let finish: (() => Promise<void>) | null = null;
    const tubAt = { x: 432, y: 276, w: 122, h: 86 };

    await project(ctx, [
      ...homeSteps,
      {
        id: 'mix',
        caption: 'color_garage_mix',
        icon: potSvg('yellow'),
        async run() {
          const pots = rng.shuffle(potSet);
          const tubRect = sided(ctx, tubAt);
          const tub = box(root, tubRect, '', tubSvg());
          const paint = box(tub, { x: 11, y: 11, w: 100, h: 28 });
          const buttons = pots.map((c, i) => {
            const b = choice(root, sided(ctx, { x: 140 + i * 98, y: 278, w: 80, h: 84 }), true, '', potSvg(c));
            b.dataset.color = c;
            return b;
          });
          for (const n of [tub, ...buttons]) void popIn(n, scope, 420);
          await scope.wait(420);
          let first: DyeColor | null = null;
          await tapEach(ctx, buttons, 2, async (b, n) => {
            const c = b.dataset.color as DyeColor;
            const a = ctx.centreOf(b);
            const into = { x: tubRect.x + 61, y: tubRect.y + 24 };
            audio.sfx('paint', { step: n * 2 });
            const drop = await toss(ctx, root, dripSvg(DYE[c]), { x: a.x, y: a.y - 26 }, into, { size: 34, duration: 620, lift: 46 });
            drop.remove();
            audio.sfx('bubble', { step: n });
            if (first === null) {
              first = c;
              paint.innerHTML = tubPaintSvg(c);
              await animate(paint, [{ opacity: 0, transform: 'scale(0.4)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 420, easing: EASE_OUT }, scope);
              return;
            }
            // Round and round, and there is a new colour.
            mixed = mixDyes(first, c);
            const swirl = box(tub, { x: 11, y: 11, w: 100, h: 28 }, '', swirlSvg(c));
            await animate(swirl, motion.reduced ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'scaleX(0.7)' }, { opacity: 1, transform: 'scaleX(-1)', offset: 0.5 }, { opacity: 1, transform: 'scaleX(1)' }], { duration: 1100 }, scope);
            const made = box(tub, { x: 11, y: 11, w: 100, h: 28 }, '', tubPaintSvg(mixed));
            audio.sfx('sparkle');
            await animate(made, [{ opacity: 0 }, { opacity: 1 }], { duration: 600 }, scope);
            ctx.sparkles(into, 6);
          });
          await scope.wait(620);
          for (const b of buttons) {
            b.dataset.used = 'true';
            void animate(b, [{ opacity: 1 }, { opacity: 0 }], { duration: 320 }, scope).then(() => b.remove());
          }
          tub.dataset.tub = 'true';
        },
      },
      {
        id: 'paint',
        caption: 'color_garage_paint',
        icon: paintBrushSvg('#f79ac0'),
        async run() {
          const colour = DYE[mixed];
          const car = await arrive(carSvg(lastKind, BARE));
          const coat = el('div', { class: 'two-fill' });
          coat.innerHTML = carSvg(lastKind, colour);
          coat.style.opacity = '0';
          car.append(coat);
          const brush = box(root, { x: cx - 30, y: carY - 34, w: 60, h: 60 }, '', paintBrushSvg(colour));
          const strokes = [[-44, 48], [40, 34], [-14, 26], [30, 60]];
          const taps = strokes.length;
          const pad = tapTool(ctx, root, {
            rect: { x: cx - 78, y: carY - 4, w: 156, h: 366 - carY + 4 },
            taps,
            slide: 46,
            onTap(n) {
              const [x, y] = strokes[n - 1];
              audio.sfx('brush', { step: n });
              void glide(brush, x + 14, y, 1, 260, scope).then(() => glide(brush, x - 12, y + 8, 1, 200, scope));
              void animate(coat, [{ opacity: (n - 1) / taps }, { opacity: n / taps }], { duration: 420 }, scope);
            },
          });
          await workAll(ctx, [pad]);
          pad.el.remove();
          audio.sfx('sparkle');
          ctx.sparkles({ x: cx, y: carY + 40 }, 6);
          const ready = car;
          const clearTub = (): void => {
            for (const t of root.querySelectorAll('[data-tub]')) void animate(t, [{ opacity: 1 }, { opacity: 0 }], { duration: 320 }, scope).then(() => t.remove());
          };
          // The door that had no colour takes the same one, and the car goes in.
          const home = async (): Promise<void> => {
          brush.style.opacity = '1';
          const at = { x: doorXs[bare] + doorW / 2 - cx, y: doorTop + 40 - carY };
          await glide(brush, at.x - 24, at.y, 1, 520, scope);
          audio.sfx('brush', { step: 5 });
          const fresh = box(root, { x: doorXs[bare], y: doorTop, w: doorW, h: doorH });
          const panel = fillDoor(fresh, colour);
          void glide(brush, at.x + 24, at.y + 30, 1, 420, scope);
          await animate(fresh, [{ opacity: 0 }, { opacity: 1 }], { duration: 480 }, scope);
          doors[bare].el.remove();
          doors[bare].panel = panel;
          void animate(brush, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, scope).then(() => brush.remove());
          clearTub();
          await park(ready, bare, true);
          };
          if (!decos) return home();
          void animate(brush, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, scope);
          clearTub();
          lastCar = car;
          finish = home;
        },
      },
      ...(decos
        ? [
            {
              id: 'deco',
              caption: 'act_color_garage_deco',
              icon: carDecoSvg(decoPairs[0][0]).replace('<svg', '<svg style="background:#b99aee;border-radius:30%"'),
              async run() {
                const car = lastCar;
                if (!car) return;
                // One on each side of the car: whichever is taken goes on its door.
                const spots = decos === 1 ? [{ x: 40, y: 56, s: 24 }] : [{ x: 28, y: 57, s: 21 }, { x: 60, y: 57, s: 21 }];
                const k = CAR_W / CHAR.w;
                for (const [i, pair] of decoPairs.entries()) {
                  const s = spots[i];
                  const to = { x: cx - CAR_W / 2 + (s.x - s.s / 2) * k, y: carY + (s.y - s.s / 2) * k, w: s.s * k, h: s.s * k };
                  const got = await pickOneOf(ctx, pair.map((d, j) => ({ rect: { x: j ? 440 : 170, y: 276, w: 84, h: 84 }, markup: `<div class="two-deco" style="background:${DYE[mixed]}">${carDecoSvg(d)}</div>`, to })));
                  const on = box(car, { x: to.x - (cx - CAR_W / 2), y: to.y - carY, w: to.w, h: to.h }, '', carDecoSvg(pair[got.index]));
                  void popIn(on.firstElementChild as SVGElement, scope, 360);
                  ctx.sparkles({ x: to.x + to.w / 2, y: to.y }, 4);
                }
                await scope.wait(500);
                await finish?.();
              },
            },
          ]
        : []),
    ]);

    // Good night, little cars: every door goes up again and the lamps come on.
    ctx.caption('color_garage_home');
    audio.sfx('door');
    const cars = [...street.querySelectorAll<HTMLElement>('.act-garage-car')];
    await Promise.all(doors.map((d) => animate(d.panel, [{ transform: 'scaleY(1)' }, { transform: 'scaleY(0.1)' }], { duration: 700, easing: EASE }, scope)));
    audio.sfx('chime2');
    for (const c of cars) c.classList.add('is-lit');
    // The doors stay up, so the praise is said over the cars and not over shut doors.
    await scope.wait(900);
  },
};

export default def;

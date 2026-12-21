/**
 * Find your name (player two track, learning: recognising the printed name).
 * Two or three friendly vehicles face the player, each with a big licence
 * plate. Tap the one whose plate says the player's name (from the curriculum,
 * upper case as on a real plate): its lamps and plate light up and it gives
 * a soft beep.
 *
 * Level 1: two plates, the other word clearly different in shape. Levels 2
 * and 3: three plates, the others closer (see planPlates in ../draw-jojo-a.ts).
 */
import { audio } from '../../audio';
import { palette } from '../../art';
import { animate } from '../../core/anim';
import type { Scope } from '../../core/time';
import { nameOf, state } from '../../state';
import { bounce } from '../../ui/fx';
import { PLATE_BODIES, PLATE_CAR, plateCarSvg, plateFontSize, plateNameFor, planPlates } from '../draw-jojo-a';
import { choice, chooseOne, PLAY, row, type ActivityCtx, type ActivityDef, type Point } from '../kit';

/** Vehicle width in units; the row of three fills the space between the corner portraits. */
const CAR_W = 124;
/** The wheels' line: the vehicle's box (shadow included) then ends 24 units above the bottom edge. */
const GROUND_Y = 359;

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Lay a blue copy over each letter of the plate and fade them in from left to right. */
async function readAlong(car: Element, scope: Scope): Promise<void> {
  const text = car.querySelector<SVGTextElement>('.jja-plate-text');
  const word = text?.textContent ?? '';
  if (!text || !word || typeof text.getStartPositionOfChar !== 'function') return;
  const y = text.getAttribute('y') ?? '0';
  const letters: SVGTextElement[] = [];
  for (let i = 0; i < word.length; i += 1) {
    if (!word[i].trim()) continue;
    let x = 0;
    try {
      x = text.getStartPositionOfChar(i).x;
    } catch {
      return;
    }
    const t = document.createElementNS(SVG_NS, 'text');
    for (const a of ['font-size', 'font-weight']) t.setAttribute(a, text.getAttribute(a) ?? '');
    t.setAttribute('x', String(x));
    t.setAttribute('y', y);
    t.setAttribute('fill', palette.p2Deep);
    t.setAttribute('opacity', '0');
    t.textContent = word[i];
    text.after(t);
    letters.push(t);
  }
  const step = Math.min(320, 1600 / Math.max(1, letters.length));
  for (const t of letters) {
    void animate(t, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 }, scope);
    await scope.wait(step);
  }
  await scope.wait(250);
}

const def: ActivityDef = {
  id: 'find-name',
  track: 'p2',
  kind: 'learning',

  async run(ctx) {
    const { root, scope, rng } = ctx;
    const plate = plateNameFor(ctx.curriculum, state.patch.playerTwoName, nameOf('p2'));
    const round = planPlates(ctx.curriculum, ctx.level, rng, plate);
    // The caption says the name only when the plate spells it, so the child is never asked to find a name that is not there.
    ctx.caption(plate === nameOf('p2').trim().toUpperCase() ? 'act_find_name' : 'act_find_name_plain');

    const n = round.plates.length;
    const carH = (CAR_W * PLATE_CAR.h) / PLATE_CAR.w;
    const top = GROUND_Y - (carH * PLATE_CAR.ground) / PLATE_CAR.h;
    const gap = n === 2 ? 72 : (PLAY.w - n * CAR_W) / (n - 1);
    // One letter size for every plate, so a longer word looks longer.
    const size = plateFontSize(round.plates);
    const bodies = rng.shuffle(PLATE_BODIES);
    const kinds = rng.shuffle([0, 1, rng.int(0, 1)] as Array<0 | 1>);

    const choices = row(PLAY, n, CAR_W, gap, top, carH).map((r, i) => {
      const word = round.plates[i];
      const correct = word === round.name;
      const b = choice(root, r, correct, 'act-plate-car', plateCarSvg(word, bodies[i % bodies.length], kinds[i] ?? 0, size));
      b.dataset.word = word;
      b.style.setProperty('--r', '2.2rem');
      return { el: b, correct };
    });

    // The helping hand points at a vehicle's windscreen, never over its plate.
    const cars = new Set<Element>(choices.map((c) => c.el));
    const aimAt = (t: Element): Point => {
      const c = ctx.centreOf(t);
      return cars.has(t) ? { x: c.x, y: c.y - carH * 0.5 } : c;
    };
    const helped: ActivityCtx = {
      ...ctx,
      centreOf: aimAt,
      demoTap: (t, opts) => ctx.demoAt({ x: aimAt(t).x + 12, y: aimAt(t).y + 26 }, opts),
    };

    await scope.wait(400);
    await chooseOne(helped, choices);

    // The right one lights its lamps and its plate, and beeps softly.
    const right = choices.find((c) => c.correct) ?? choices[0];
    const art = right.el.firstElementChild;
    right.el.classList.add('is-lit');
    audio.sfx('chime2');
    const lit = right.el.querySelector('.jja-plate-lit');
    if (lit) await animate(lit, [{ opacity: 0 }, { opacity: 1 }], { duration: 450 }, scope);
    // The name is read along: one letter at a time turns player two's blue.
    await readAlong(right.el, scope);
    // A short rest on the lit name before the little bounce.
    await scope.wait(600);
    if (art) await bounce(art, scope, 0.6);
    await scope.wait(900);
  },
};

export default def;

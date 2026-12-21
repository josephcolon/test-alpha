/**
 * Paint the rainbow (player one track, delight; nothing is wrong).
 * A pale rainbow stands in two clouds. Tapping a stripe paints it: first in
 * its own rainbow colour, then each further tap moves it on to the next soft
 * colour, so one tap per stripe always makes a rainbow and more taps make it
 * her own. When every stripe is painted it settles; after about 15 s the
 * unpainted ones fill themselves; if nobody taps, the hand shows how and the
 * rainbow finishes itself. The painted rainbow becomes the bridge ahead on
 * the board (`decor.rainbow`, placed by the director as `rainbowAt`).
 */
import { audio } from '../../audio';
import { animate, EASE, motion } from '../../core/anim';
import { ms } from '../../core/time';
import { bounce } from '../../ui/fx';
import { FIELD } from '../../world/layout';
import {
  archBox,
  finalColours,
  nextColour,
  paintTarget,
  rainbowCloudsSvg,
  RAINBOW_ARCH,
  rainbowOutlineSvg,
  rainbowStripeSvg,
  stripePoint,
  STRIPES,
} from '../draw-lina-b';
import { box, choice, PLAY, type ActivityDef, type Point } from '../kit';

const ARCH = RAINBOW_ARCH;
/** With nothing touched, the hand paints the first stripe this soon, so the rainbow shows how (as freePlay does). */
const INTRO = 1600;
/** Idle before the hand paints a stripe; then the gap between the game's own strokes. */
const IDLE_FIRST = 6000;
const IDLE_NEXT = 1400;
/** After this many strokes by the game in a row (the opening one included), the rest fill themselves. */
const GAME_STROKES = 2;
/** Once every stripe is painted, the scene settles this long after the last tap. */
const SETTLE = 2400;
/** The longest the painting stays open after the first tap. */
const CAP = 15000;

const def: ActivityDef = {
  id: 'rainbow',
  track: 'p1',
  kind: 'delight',

  async run(ctx) {
    const { root, scope } = ctx;
    ctx.caption('act_rainbow');

    const b = archBox(ARCH);
    const holder = box(root, b, 'act-rainbow');
    const stripeLayer = box(holder, { x: 0, y: 0, w: b.w, h: b.h }, 'act-rainbow-stripes', rainbowOutlineSvg(ARCH));
    box(holder, { x: 0, y: 0, w: b.w, h: b.h }, 'act-rainbow-clouds', rainbowCloudsSvg(ARCH));

    // One big pad over the whole rainbow: anywhere on it paints the stripe nearest the finger.
    const pad = choice(root, { x: PLAY.x, y: PLAY.y + 2, w: PLAY.w, h: PLAY.h - 2 }, true, 'act-rainbow-pad');
    pad.style.borderRadius = '3rem';

    const painted: Array<string | null> = Array.from({ length: STRIPES }, () => null);
    const layers: Array<HTMLElement | null> = Array.from({ length: STRIPES }, () => null);
    let done = false;
    let strokes = 0;
    let gameInARow = 0;
    let childTaps = 0;
    let lastAt = -Infinity;
    let capArmed = false;
    let cancelIdle: () => void = () => {};
    let cancelSettle: () => void = () => {};
    let resolveDone: () => void = () => {};
    const finished = new Promise<void>((r) => {
      resolveDone = r;
    });

    const unpainted = (): number[] => painted.flatMap((c, i) => (c === null ? [i] : []));
    const syncData = (): void => {
      holder.dataset.painted = String(STRIPES - unpainted().length);
      holder.dataset.colours = painted.map((c) => c ?? '').join(',');
    };
    syncData();

    /** Paint stripe i with its next colour: the new coat fades in over the old one. */
    const stroke = (i: number, at?: Point): void => {
      const colour = nextColour(i, painted[i]);
      painted[i] = colour;
      strokes += 1;
      syncData();
      const coat = box(stripeLayer, { x: 0, y: 0, w: b.w, h: b.h }, 'act-rainbow-stripe', rainbowStripeSvg(ARCH, i, colour));
      coat.dataset.stripe = String(i);
      const old = layers[i];
      layers[i] = coat;
      void animate(coat, [{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: EASE }, scope).then(() => old?.remove());
      const p = at ?? stripePoint(ARCH, i, 90);
      audio.sfx('paint', { step: Math.min(7, i + 1), pan: (p.x - FIELD.w / 2) / (FIELD.w / 2) });
      ctx.sparkles(stripePoint(ARCH, i, angleOf(p)), 3);
    };

    const angleOf = (p: Point): number => {
      const deg = (Math.atan2(ARCH.cy - p.y, p.x - ARCH.cx) * 180) / Math.PI;
      return Math.min(170, Math.max(10, deg));
    };

    const finish = (): void => {
      if (done) return;
      done = true;
      cancelIdle();
      cancelSettle();
      resolveDone();
    };

    /** Unpainted stripes fill themselves, one after another, then the painting ends. */
    const fillRest = async (): Promise<void> => {
      if (done) return;
      done = true;
      cancelIdle();
      cancelSettle();
      for (const i of unpainted()) {
        stroke(i);
        await scope.wait(260);
      }
      await scope.wait(500);
      resolveDone();
    };

    const afterStroke = (byGame: boolean): void => {
      if (done) return;
      cancelIdle();
      cancelSettle();
      if (unpainted().length === 0) {
        cancelSettle = scope.after(byGame ? 1200 : SETTLE, finish);
        return;
      }
      if (byGame && gameInARow >= GAME_STROKES) {
        void fillRest();
        return;
      }
      // After the opening "this is how" stroke the child gets the full wait; after that the game keeps a gentle pace.
      cancelIdle = scope.after(byGame && gameInARow > 1 ? IDLE_NEXT : IDLE_FIRST, gameStroke);
    };

    /** Nobody has tapped for a while: the hand paints the next stripe. */
    function gameStroke(): void {
      if (done) return;
      const first = unpainted()[0];
      if (first === undefined) return;
      const deg = 90 + (strokes % 2 === 0 ? -28 : 28);
      const tapsBefore = childTaps;
      void ctx.demoAt(stripePoint(ARCH, first, deg)).then(() => {
        // She started painting while the hand was on its way: the hand leaves the painting to her.
        if (done || childTaps !== tapsBefore || painted[first] !== null) return;
        gameInARow += 1;
        stroke(first, stripePoint(ARCH, first, deg));
        afterStroke(true);
      });
    }

    const toPoint = (ev: PointerEvent): Point | null => {
      if (!ev.clientX && !ev.clientY) return null;
      const o = root.getBoundingClientRect();
      const u = o.width / FIELD.w || 1;
      return { x: (ev.clientX - o.left) / u, y: (ev.clientY - o.top) / u };
    };

    scope.listen(pad, 'pointerdown', (ev: PointerEvent) => {
      if (ev.pointerType === 'mouse' && ev.button !== 0) return;
      ev.preventDefault();
      // Ten fingers landing together count as one stroke.
      if (done || performance.now() - lastAt < ms(140)) return;
      lastAt = performance.now();
      const pt = toPoint(ev);
      const i = pt ? paintTarget(ARCH, pt.x, pt.y, painted) : (unpainted()[0] ?? 0);
      gameInARow = 0;
      childTaps += 1;
      if (!capArmed) {
        capArmed = true;
        scope.after(CAP, () => void fillRest());
      }
      stroke(i, pt ?? undefined);
      afterStroke(false);
    });

    await scope.wait(400);
    if (strokes === 0) cancelIdle = scope.after(INTRO, gameStroke);
    await finished;
    if (!scope.alive) return;
    pad.dataset.used = 'true';

    // The finished rainbow glows a moment: sparkles along the arch and one soft lift.
    audio.sfx('sparkle');
    for (const deg of [30, 90, 150]) ctx.sparkles(stripePoint(ARCH, 1, deg), 4);
    if (!motion.reduced) await bounce(holder, scope, 0.6);
    await scope.wait(500);
    return { decor: { rainbow: finalColours(painted) } };
  },
};

export default def;

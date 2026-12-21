/**
 * Crown pattern (player one track, learning: repeating patterns).
 * A crown with a row of gem sockets shows a repeating pattern; one socket (or
 * at level 3 the last two, or one in the middle) is empty. Tap the gem that
 * belongs there and it flies into its socket. Gems differ by shape as well as
 * colour, so the pattern reads without colour too. The round is planned in
 * `draw-lina-b.ts` (pure, unit tested).
 */
import { audio } from '../../audio';
import { animate, EASE, EASE_OUT, motion } from '../../core/anim';
import { U } from '../../core/dom';
import { press } from '../../ui/fx';
import { CROWN, emptySocketSvg, patternCrownSvg, patternGemSvg, planPattern, socketX, type GemKind } from '../draw-lina-b';
import { box, choice, chooseOne, PLAY, row, type ActivityCtx, type ActivityDef } from '../kit';

const CROWN_Y = 125;
const GEM = 50;
const CHOICE = 96;
const CHOICE_GAP = 44;
/** How much of a choice tile the gem drawing fills (matches `.act-option > svg`). */
const CHOICE_ART = 0.62;

const def: ActivityDef = {
  id: 'crown-pattern',
  track: 'p1',
  kind: 'learning',

  async run(ctx) {
    const { root, scope, rng } = ctx;
    const round = planPattern(ctx.level, ctx.curriculum.playerOne.math.patterns, rng);
    ctx.caption('act_pattern');

    const crownX = PLAY.x + PLAY.w / 2 - CROWN.w / 2;
    const crown = box(root, { x: crownX, y: CROWN_Y, w: CROWN.w, h: CROWN.h }, 'act-crown', patternCrownSvg());
    crown.dataset.pattern = round.type;
    const socketCentre = (i: number): { x: number; y: number } => ({ x: crownX + socketX(i), y: CROWN_Y + CROWN.socketY });
    const socketRect = (i: number, size: number) => {
      const c = socketCentre(i);
      return { x: c.x - size / 2, y: c.y - size / 2, w: size, h: size };
    };

    const placed: HTMLElement[] = [];
    const marks = new Map<number, HTMLElement>();
    round.sequence.forEach((kind, i) => {
      if (round.blanks.includes(i)) {
        marks.set(i, box(root, socketRect(i, 54), 'act-socket-empty', emptySocketSvg()));
        return;
      }
      const g = box(root, socketRect(i, GEM), 'act-socket-gem', patternGemSvg(kind));
      g.dataset.gem = kind;
      placed[i] = g;
    });

    const tiles = row(PLAY, round.choices.length, CHOICE, CHOICE_GAP, PLAY.y + PLAY.h - CHOICE).map((r, i) => {
      const kind = round.choices[i];
      // Right from the start the tiles say which one fills the first gap (a tap during the entrance already counts).
      const b = choice(root, r, kind === round.sequence[round.blanks[0]], 'act-option rh-tile act-pattern-choice', patternGemSvg(kind));
      b.dataset.gem = kind;
      return { el: b, kind };
    });

    /** The chosen gem flies from its tile into the socket and settles. */
    const fly = async (from: HTMLElement, kind: GemKind, socket: number): Promise<void> => {
      const g = box(root, socketRect(socket, GEM), 'act-socket-gem', patternGemSvg(kind));
      g.dataset.gem = kind;
      placed[socket] = g;
      const a = ctx.centreOf(from);
      const b = socketCentre(socket);
      const start = (CHOICE * CHOICE_ART) / GEM;
      audio.sfx('pop');
      if (motion.reduced) {
        await animate(g, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 }, scope);
      } else {
        const lift = 40;
        await animate(
          g,
          [
            { transform: `translate(${U(a.x - b.x)}, ${U(a.y - b.y)}) scale(${start})` },
            { transform: `translate(${U((a.x - b.x) / 2)}, ${U((a.y - b.y) / 2 - lift)}) scale(${(start + 1) / 2})`, offset: 0.5 },
            { transform: 'translate(0, 0) scale(1)' },
          ],
          { duration: 560, easing: EASE },
          scope,
        );
      }
      const mark = marks.get(socket);
      if (mark) void animate(mark, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, scope).then(() => mark.remove());
      ctx.sparkles(b, 4);
    };

    // Whether the game had to show the last gap ("Let's do it together"): chooseOne captions 'together' exactly then.
    let together = false;
    const watched: ActivityCtx = {
      ...ctx,
      caption: (id, opts) => {
        if (id === 'together') together = true;
        ctx.caption(id, opts);
      },
    };

    /** The demonstration carries on into the next gap: the hand taps its gem, as one task done together. */
    const showNext = async (el: HTMLButtonElement): Promise<void> => {
      let taken = false;
      const take = (): void => {
        if (taken || !scope.alive) return;
        taken = true;
        audio.sfx('right');
        el.classList.add('rh-glow', 'is-right');
        el.dataset.chosen = 'true';
      };
      await ctx.demoTap(el, { onPress: take });
      take();
      if (!scope.alive) return;
      await press(el, scope);
      await scope.wait(360);
    };

    const flights: Array<Promise<void>> = [];
    await scope.wait(400);
    for (const socket of round.blanks) {
      const want = round.sequence[socket];
      // The socket being filled now is the clear one; a later one waits fainter.
      for (const [i, m] of marks) m.style.opacity = i === socket ? '1' : '0.4';
      // Fresh choices for every empty socket: nothing faded, nothing glowing.
      for (const t of tiles) {
        t.el.classList.remove('is-wrong', 'is-right', 'rh-glow', 'is-hint');
        t.el.removeAttribute('aria-disabled');
        delete t.el.dataset.chosen;
        t.el.dataset.correct = t.kind === want ? 'true' : 'false';
      }
      const picked = tiles.find((t) => t.kind === want);
      if (together && picked) {
        // The child was just shown the gap before: finishing the crown together keeps the scene short and the caption true.
        await showNext(picked.el);
      } else {
        ctx.caption('act_pattern');
        await chooseOne(
          watched,
          tiles.map((t) => ({ el: t.el, correct: t.kind === want })),
        );
      }
      // Once the game is showing, the hand moves on to the next gap while this gem is still flying.
      const flight = picked ? fly(picked.el, want, socket) : Promise.resolve();
      flights.push(flight);
      if (!together) await flight;
      if (!scope.alive) return;
      await scope.wait(together ? 120 : 250);
    }
    await Promise.all(flights);
    if (!scope.alive) return;
    for (const t of tiles) t.el.dataset.used = 'true';

    // The finished crown reads its pattern once: each gem lifts in turn, left to right.
    for (let i = 0; i < placed.length; i += 1) {
      const g = placed[i];
      if (!g) continue;
      audio.sfx('step', { step: Math.min(5, i + 1) });
      if (!motion.reduced) {
        void animate(
          g,
          [{ transform: 'translateY(0) scale(1)' }, { transform: `translateY(${U(-8)}) scale(1.12)`, offset: 0.45 }, { transform: 'translateY(0) scale(1)' }],
          { duration: 420, easing: EASE_OUT, hold: false },
          scope,
        );
      }
      await scope.wait(170);
    }
    await scope.wait(700);
  },
};

export default def;

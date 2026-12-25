/**
 * Crown pattern (player one track, learning: repeating patterns).
 * Two crowns wait for their last gems: tap the gem that belongs in the gap.
 * Then a crown of her own: she sets three gems, and they repeat by themselves
 * all the way round, so the pattern is hers and she sees it grow. She picks
 * the crown's colour with the unicorn trying it on, and it is worn from then
 * on. Gems differ by shape as well as colour. The rounds are planned in
 * `plan-one.ts` and `draw-lina-b.ts` (pure, unit tested). Grown up, there are more
 * gems in the box, crowns of finer stuff, and something for the neck to match.
 */
import { audio } from '../../audio';
import { garmentSvg } from '../../art/wear';
import { animate, EASE_OUT, motion } from '../../core/anim';
import { fabric, piece } from '../../core/creations';
import { U } from '../../core/dom';
import { COLOURS, PATTERNS_SHELF, TEXTURES_SHELF } from '../../core/supplies';
import type { DyeColor, Outfit, Piece } from '../../core/types';
import { sideOf } from '../../state';
import { popIn, press } from '../../ui/fx';
import { CROWN, emptySocketSvg, GEM_KINDS, patternCrownSvg, patternGemSvg, socketX, type GemKind, type PatternRound } from '../draw-lina-b';
import { ownCrownSvg } from '../draw-one';
import { makeRegion, makeSwatch, paintRegions } from '../hands';
import { box, choice, PLAY, progressed, row, stepAside, type ActivityCtx, type ActivityDef } from '../kit';
import { flyIn, makeAsk, pickOne, prance, sheet, unicorn, wearInCorner } from '../one';
import { tryOn } from '../one-more';
import { GEM_DYE, GEM_SHELF, planCrownStop, planOwnGems, repeatUnit } from '../plan-one';
import { openMaking, project } from '../project';

const CROWN_Y = 125;
const GEM = 50;
const CHOICE = 96;
const CHOICE_GAP = 44;
/** How much of a choice tile the gem drawing fills (matches `.act-option > svg`). */
const CHOICE_ART = 0.62;
/** Her own crown: three big places to fill, then three small ones that follow by themselves. */
const OWN = { w: 484, h: 130, y: 118, big: 88, pitch: 106, small: 40, smallPitch: 46 } as const;
const ownX = (i: number): number => (i < 3 ? 22 + OWN.big / 2 + i * OWN.pitch : 22 + 3 * OWN.pitch + OWN.small / 2 + (i - 3) * OWN.smallPitch);

const def: ActivityDef = {
  id: 'crown-pattern',
  track: 'p1',
  kind: 'learning',
  favourite: 'near',
  cozy: true,
  hasWrong: true,

  async run(ctx) {
    const { scope, rng } = ctx;
    const rounds = planCrownStop(ctx.level, ctx.curriculum.playerOne.math.patterns, rng, ctx.supplies(GEM_SHELF));
    const more = ctx.making >= 4;
    const offered = planOwnGems(rng, ctx.supplies(GEM_SHELF), more ? 4 : 3);
    let neck: Piece | null = null;
    const ask = makeAsk(ctx);
    let unit: GemKind[] = [offered[0], offered[1], offered[0]];
    let crown: Piece = piece('crown', fabric('gold'));

    // The waiting player sends a gem's glint to the crown.
    ctx.onHelp((m) => {
      audio.sfx('chime2', { gain: 0.6 });
      void m.send(patternGemSvg(GEM_KINDS[m.n % GEM_KINDS.length]), { size: 30, to: { x: 200 + ((m.n * 97) % 300), y: 136 } });
    });

    /** One crown whose last gems are missing. */
    const finishCrown = async (round: PatternRound): Promise<void> => {
      const s = sheet(ctx);
      const crownX = PLAY.x + PLAY.w / 2 - CROWN.w / 2;
      const holder = box(s.el, { x: crownX, y: CROWN_Y, w: CROWN.w, h: CROWN.h }, 'act-crown', patternCrownSvg());
      holder.dataset.pattern = round.type;
      const centre = (i: number): { x: number; y: number } => ({ x: crownX + socketX(i), y: CROWN_Y + CROWN.socketY });
      const rectOf = (i: number, size: number) => ({ x: centre(i).x - size / 2, y: centre(i).y - size / 2, w: size, h: size });
      const placed: HTMLElement[] = [];
      const marks = new Map<number, HTMLElement>();
      round.sequence.forEach((kind, i) => {
        if (round.blanks.includes(i)) marks.set(i, box(s.el, rectOf(i, 54), 'act-socket-empty', emptySocketSvg()));
        else placed[i] = box(s.el, rectOf(i, GEM), 'act-socket-gem', patternGemSvg(kind));
      });
      const tiles = row(PLAY, round.choices.length, CHOICE, CHOICE_GAP, PLAY.y + PLAY.h - CHOICE).map((r, i) => {
        const kind = round.choices[i];
        // Right from the start the tiles say which one fills the first gap (a tap during the entrance already counts).
        const b = choice(s.el, r, kind === round.sequence[round.blanks[0]], 'act-option rh-tile act-pattern-choice', patternGemSvg(kind));
        b.dataset.gem = kind;
        return { el: b, kind };
      });
      ctx.focus(holder);
      await scope.wait(300);

      const flights: Array<Promise<void>> = [];
      let together = false;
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
        if (!picked) continue;
        if (together) await showNext(ctx, picked.el);
        else together = await ask(tiles.map((t) => ({ el: t.el, correct: t.kind === want })));
        const g = box(s.el, rectOf(socket, GEM), 'act-socket-gem', patternGemSvg(want));
        placed[socket] = g;
        audio.sfx('pop');
        const mark = marks.get(socket);
        marks.delete(socket);
        const flight = flyIn(ctx, g, ctx.centreOf(picked.el), (CHOICE * CHOICE_ART) / GEM).then(() => {
          if (mark) void animate(mark, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, scope).then(() => mark.remove());
          ctx.sparkles(centre(socket), 4);
        });
        flights.push(flight);
        if (!together) await flight;
        await scope.wait(together ? 120 : 200);
      }
      await Promise.all(flights);
      for (const t of tiles) t.el.dataset.used = 'true';

      // The finished crown reads its pattern once: each gem lifts in turn, left to right.
      for (let i = 0; i < placed.length; i += 1) {
        lift(ctx, placed[i], i);
        await scope.wait(170);
      }
      await scope.wait(420);
      await s.leave();
    };

    await project(ctx, [
      ...rounds.map((round, i) => ({ id: `finish-${i + 1}`, caption: 'act_pattern', icon: patternGemSvg(round.unit[0]), run: () => finishCrown(round) })),
      {
        id: 'own',
        caption: 'crown_pattern_own',
        icon: patternGemSvg(offered[0]),
        async run() {
          const s = sheet(ctx);
          const left = !ctx.actor || sideOf(ctx.actor) === 'left';
          // It keeps clear of the strip of steps, on whichever side that is.
          const x0 = left ? 132 : 78;
          box(s.el, { x: x0, y: OWN.y, w: OWN.w, h: OWN.h }, 'one-own', ownCrownSvg(Array.from({ length: 6 }, (_, i) => ({ x: ownX(i), r: i < 3 ? 36 : 19 }))));
          const cy = OWN.y + 82;
          const echoes = [3, 4, 5].map((i) => box(s.el, { x: x0 + ownX(i) - 18, y: cy - 18, w: 36, h: 36 }));
          const chosen: Array<GemKind | null> = [null, null, null];
          const regions = [0, 1, 2].map((i) => {
            const b = makeRegion(s.el, { x: x0 + ownX(i) - OWN.big / 2, y: cy - OWN.big / 2, w: OWN.big, h: OWN.big }, 'one-own-place');
            return {
              el: b,
              paint(kind: GemKind) {
                chosen[i] = kind;
                b.innerHTML = patternGemSvg(kind);
                const art = b.firstElementChild as HTMLElement;
                art.style.cssText += 'position:absolute;inset:14%;width:72%;height:72%;pointer-events:none;';
                void popIn(art, scope, 300);
                // The same gem follows at once further round the crown: that is the pattern.
                echoes[i].innerHTML = patternGemSvg(kind);
                void popIn(echoes[i], scope, 420);
              },
            };
          });
          const pitch = more ? 98 : 104;
          const x1 = more ? (left ? 142 : 160) : left ? 262 : 140;
          const swatches = offered.map((kind, i) => ({ el: makeSwatch(s.el, { x: x1 + i * pitch, y: 280, w: more ? 80 : 84, h: more ? 80 : 84 }, patternGemSvg(kind)), value: kind }));
          swatches.forEach((w) => ctx.somethingNew(GEM_SHELF, w.value, w.el));
          // Four gems take the whole row, so the done button comes at the side.
          const strip = more ? ctx.root.querySelector('.act-steps') : null;
          if (strip) void animate(strip, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, scope);
          const making = openMaking(ctx, { ready: () => painter.full(), next: () => painter.next(), ...(more ? { doneAt: { x: left ? 66 : 628, y: 196 } } : {}) });
          /** Until she takes a gem herself, the next one comes into her hand by itself: a pattern, not six the same. */
          let own = false;
          const painter = paintRegions<GemKind>(ctx, making.scope, making.touch, {
            swatches, regions, start: 0, sound: 'fit',
            onPaint: (_, kind) => {
              if (!own) painter.pick((offered.indexOf(kind) + 1) % offered.length);
            },
          });
          for (const w of swatches) making.scope.listen(w.el, 'pointerdown', () => (own = true));
          await making.finished;
          if (strip) void animate(strip, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 }, scope);
          unit = chosen.map((c, i) => c ?? offered[i % 2]);
          // Read it once together, all the way round.
          const all = [...regions.map((r) => r.el.firstElementChild), ...echoes];
          for (let i = 0; i < all.length; i += 1) {
            lift(ctx, all[i], i);
            await scope.wait(170);
          }
          await scope.wait(300);
          await s.leave();
        },
      },
      {
        id: 'color',
        caption: 'sound_gems_pick',
        icon: garmentSvg('hat', crown),
        async run() {
          const s = sheet(ctx);
          const gems = repeatUnit(unit).map((g) => GEM_DYE[g]);
          const colours = ['gold' as DyeColor, ...rng.sample<DyeColor>(['silver', 'pink', 'aqua', 'purple', 'red', ...(more ? (['blue', 'green', 'orange'] as const) : [])], 2)];
          const patterns = rng.sample(ctx.supplies(PATTERNS_SHELF).filter((p) => p !== 'plain'), 3);
          const textures = rng.sample(ctx.supplies(TEXTURES_SHELF).filter((t) => t !== 'cotton'), 3);
          const options = colours.map((c, i): Piece => ({ ...piece('crown', fabric(c, { texture: more ? textures[i] : 'satin', pattern: more && i > 0 ? patterns[i] : 'plain', accent: c === gems[0] || (more && i > 0) ? 'white' : gems[0] })), gems }));
          crown = options[0];
          // She tries it on herself: the small one in the corner has gone on stage.
          void stepAside(ctx);
          const model = unicorn(ctx, s.el, 347, 262, 176, { hat: crown });
          await pickOne(ctx, s.el, row(PLAY, 3, 90, 48, PLAY.y + PLAY.h - 90), options.map((o) => garmentSvg('hat', o)), (i) => {
            crown = options[i];
            model.wear({ hat: crown });
            ctx.sparkles({ x: 400, y: 150 }, 4);
          });
          for (const b of s.el.querySelectorAll('button')) void animate(b, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, scope);
          ctx.caption('sound_gems_wear');
          wearInCorner(ctx, { hat: crown });
          await prance(ctx, model);
          if (more) await s.leave();
        },
      },
      ...(more
        ? [{
            id: 'match',
            caption: 'act_sound_gems_match',
            icon: garmentSvg('neck', piece('scarf', fabric('purple'))),
            async run() {
              const from = rng.sample([...new Set([crown.fabric.color, ...unit.map((g) => GEM_DYE[g]), ...ctx.supplies(COLOURS)])].filter((c) => c !== 'white').slice(0, 4), 3);
              const styles = rng.sample(['scarf', 'bow', 'shells', 'necklace'], 3);
              const patterns = rng.sample(ctx.supplies(PATTERNS_SHELF), 3);
              neck = await tryOn(ctx, 'neck', styles.map((style, i) => piece(style, fabric(from[i], { pattern: patterns[i], accent: 'white' }))), { hat: crown }, undefined, true);
            },
          }]
        : []),
    ]);
    const outfit: Partial<Outfit> = neck ? { hat: crown, neck } : { hat: crown };
    return { creations: { outfit } };
  },
};

/** A gem lifts for a moment: the crown is being read, left to right. */
function lift(ctx: ActivityCtx, node: Element | null | undefined, i: number): void {
  if (!node) return;
  audio.sfx('step', { step: Math.min(5, i + 1) });
  if (motion.reduced) return;
  void animate(
    node,
    [{ transform: 'translateY(0) scale(1)' }, { transform: `translateY(${U(-8)}) scale(1.12)`, offset: 0.45 }, { transform: 'translateY(0) scale(1)' }],
    { duration: 420, easing: EASE_OUT, hold: false },
    ctx.scope,
  );
}

/** The demonstration carries on into the next gap: the hand taps its gem, as one task done together. */
async function showNext(ctx: ActivityCtx, el: HTMLButtonElement): Promise<void> {
  let taken = false;
  const take = (): void => {
    if (taken || !ctx.scope.alive) return;
    taken = true;
    audio.sfx('right');
    el.classList.add('rh-glow', 'is-right');
    el.dataset.chosen = 'true';
  };
  await ctx.demoTap(el, { onPress: take });
  take();
  progressed(ctx);
  await press(el, ctx.scope);
  await ctx.scope.wait(360);
}

export default def;

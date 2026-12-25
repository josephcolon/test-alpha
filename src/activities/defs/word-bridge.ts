/**
 * Word bridge (player one track, learning: sight words and CVC words).
 * A wide stream cuts the path. First she picks where to go; then the bridge is
 * built, one of two ways (drawn by the seed):
 *
 *   bridge   three planks, each with a whole word: the cloud shows the word
 *            (or a picture), and the matching plank goes in.
 *   build    the planks are letters: the cloud shows a picture, its word is
 *            laid letter by letter, and the thing itself comes over the bridge.
 *
 * Every plank gets a paint of hers, and at the end she hangs something pretty
 * over the bridge. Then everybody crosses to the place she picked, where a
 * friend waits. Grown up, there is water below to fill with ducks and lilies
 * first. The bridge is kept: it stands over the pond on the board.
 *
 * Sight words from level 2: the cloud shows the word for a moment and then
 * rests it (a small star in its place), after the opening sweep of the hand.
 * The first help is the word coming back.
 */
import { CHAR, swatchSvg } from '../../art';
import { audio } from '../../audio';
import { animate, EASE, motion } from '../../core/anim';
import { fabric, piece } from '../../core/creations';
import { el, U } from '../../core/dom';
import { onTap } from '../../core/input';
import { COLOURS, PATTERNS_SHELF, shelf } from '../../core/supplies';
import type { DyeColor, Fabric, HomePiece } from '../../core/types';
import { TOP_SHELF, bridgeTopIcon, bridgeTopSvg, type BridgeTop } from '../draw-bridge';
import { characterSvg } from '../../ui/character';
import { sideOf } from '../../state';
import { bounce, popIn } from '../../ui/fx';
import { BRIDGE, plankSvg, restingStarSvg, type WordRound } from '../draw-lina-a';
import { cloudCardSvg, FRIENDS, friendSvg, GAP3, glyphSvg, laidPlankSvg, letterPlankSvg, PLACE_SHELF, placeSvg, slotPlankSvg, slotX, streamSceneSvg } from '../draw-one';
import { waterSvg, type WaterThing } from '../draw-one-more';
import { box, choice, PLAY, progressed, row, stepAside, type ActivityCtx, type ActivityDef, type ActivityOutcome } from '../kit';
import { flyIn, makeAsk, pickOne, pictureBox, sheet, type Sheet } from '../one';
import { bridgeJobs, planBridgeStop, planBuildStop, type BuildRound } from '../plan-one';
import { strew } from '../one-more';
import { project, type Step } from '../project';

const PLANK = { w: 120, h: 82, y: 282 };
const LETTER = { w: 84, h: 82, gap: 24 };
const CLOUD = { x: 247, y: 112, w: 200, h: 88 };
const LAID = { w: 80, h: 44, y: BRIDGE.pathY - 5 };
/** The word rests after the kit's opening sweep (2 s idle, then about 3.2 s) and a calm beat. */
const INTRO_IDLE = 2000;
const SWEEP_MS = 3540;
const HIDDEN_IDLE = 10000;
const GLOW_AFTER_REVEAL = 1800;
const UNI_W = 78;
const UNI_X = 146;
const GROUND = BRIDGE.pathY + BRIDGE.pathH - 12;
const PASSENGER = 50;
/** Plank paints: everything on the shelf but wood itself. */
const BRIGHT: readonly DyeColor[] = ['red', 'orange', 'yellow', 'green', 'aqua', 'blue', 'purple', 'pink'];
const WATER_SHELF = shelf<WaterThing>('water', [{ id: 'lily' }, { id: 'duck' }, { id: 'boat' }, { id: 'fish', level: 5, trips: 7 }, { id: 'swan', level: 5, trips: 9 }]);

const def: ActivityDef = {
  id: 'word-bridge',
  track: 'p1',
  kind: 'learning',
  hasWrong: true,
  playable: (c) => bridgeJobs(c).length > 0,

  async run(ctx): Promise<ActivityOutcome | void> {
    const { root, scope, rng } = ctx;
    const jobs = bridgeJobs(ctx.curriculum);
    if (jobs.length === 0) return;
    const job = ctx.draw(jobs);
    const ask = makeAsk(ctx);
    const places = rng.sample(ctx.supplies(PLACE_SHELF), 3);
    const friend = rng.pick(FRIENDS);
    const left = !ctx.actor || sideOf(ctx.actor) === 'left';

    box(root, { x: 0, y: 0, w: 694, h: 390 }, 'one-stream', streamSceneSvg());
    const slots = [0, 1, 2].map((i) => box(root, { x: slotX(i), y: LAID.y, w: LAID.w, h: LAID.h }, 'one-slot', slotPlankSvg()));
    const laid: HTMLElement[] = [];
    const words: string[] = [];
    /** The three planks' paints, as they are kept. */
    const paints: Fabric[] = [];
    let top: BridgeTop = 'flags';
    const place = box(root, { x: 560, y: GROUND - 116, w: 124, h: 124 }, 'one-place-goal');
    const host = box(root, { x: 528, y: GROUND - 58, w: 52, h: 62 }, 'one-host', friendSvg(friend, 'purple'));
    host.style.opacity = '0';
    const uniH = (UNI_W * CHAR.h) / CHAR.w;
    const uni = box(root, { x: UNI_X, y: GROUND - (uniH * CHAR.groundY) / CHAR.h, w: UNI_W, h: uniH }, 'one-uni', characterSvg('p1', { decor: ctx.req.decor }));
    const crossing: HTMLElement[] = [uni];

    // The unicorn on the path is hers: the one in the corner is on its way too.
    void stepAside(ctx);

    // The waiting player lends the work a little star.
    ctx.onHelp((m) => {
      audio.sfx('chime2', { gain: 0.6 });
      void m.send(restingStarSvg(), { size: 30, to: { x: GAP3.x + ((m.n * 71) % GAP3.w), y: BRIDGE.pathY + 46 } });
    });

    /** A plank flies from its button into the bridge. */
    const lay = async (button: HTMLElement, i: number, text: string): Promise<void> => {
      const p = box(root, { x: slotX(i), y: LAID.y, w: LAID.w, h: LAID.h }, 'one-laid', laidPlankSvg(text));
      words[i] = text;
      root.insertBefore(p, uni);
      laid[i] = p;
      const from = ctx.centreOf(button);
      button.classList.remove('rh-glow', 'is-right', 'is-hint');
      button.dataset.used = 'true';
      button.style.opacity = '0';
      await flyIn(ctx, p, from, 1.2, 520, 30);
      slots[i].style.opacity = '0';
      audio.sfx('crate');
      ctx.sparkles({ x: slotX(i) + 40, y: LAID.y + 16 }, 3);
    };

    /** Three paints beside each other; a tap and the plank wears it. She may try them all. */
    const paintPlank = async (i: number): Promise<void> => {
      const s = sheet(ctx);
      ctx.caption('word_bridge_paint');
      ctx.focus({ x: slotX(i) + 40, y: LAID.y + 16 });
      const colours = rng.sample<DyeColor>([...new Set([...BRIGHT, ...ctx.supplies(COLOURS).filter((c) => c === 'gold' || c === 'silver')])].filter((c) => !paints.some((p) => p.color === c)), 3);
      const offer = colours.map((c, k) => fabric(c, k === 0 ? {} : { pattern: rng.pick(ctx.supplies(PATTERNS_SHELF).filter((p) => p !== 'plain')), accent: c === 'yellow' ? 'pink' : 'white' }));
      const wear = (f: Fabric): void => {
        paints[i] = f;
        laid[i].innerHTML = laidPlankSvg(words[i], f);
      };
      const k = await pickOne(ctx, s.el, row(PLAY, 3, 92, 40, 274), offer.map((f) => swatchSvg(f)), (n) => {
        wear(offer[n]);
        audio.sfx('brush', { step: n + 1 });
        ctx.sparkles({ x: slotX(i) + 40, y: LAID.y + 16 }, 3);
        void bounce(laid[i], scope, 0.4);
      }, 900);
      wear(offer[k]);
      await s.leave(240);
    };

    const steps: Step[] = [
      {
        id: 'place',
        caption: 'sound_gems_pick',
        icon: placeSvg(places[0]),
        async run() {
          const s = sheet(ctx);
          await pickOne(ctx, s.el, row(PLAY, 3, 104, 42, 262), places.map(placeSvg), (i) => {
            place.innerHTML = placeSvg(places[i]);
            void popIn(place, scope);
            ctx.sparkles({ x: 622, y: 170 }, 4);
          });
          void popIn(host, scope);
          await s.leave();
        },
      },
    ];

    if (job === 'bridge') {
      planBridgeStop(ctx.curriculum, ctx.level, rng.fork('words')).forEach((round, i, all) => {
        steps.push({
          id: `plank-${i + 1}`,
          caption: round.mode === 'cvc' ? 'act_word_picture' : 'act_word_match',
          icon: laidPlankSvg(''),
          async run() {
            const s = sheet(ctx);
            const chosen = await askWord(ctx, s, round, ask);
            if (chosen) await lay(chosen, i, round.word);
            // A short list of words still makes a whole bridge: plain planks fill it.
            if (i === all.length - 1) for (let k = i + 1; k < 3; k += 1) await lay(host, k, '');
            await scope.wait(200);
            await s.leave();
            await paintPlank(i);
            if (i === all.length - 1) for (let k = i + 1; k < 3; k += 1) laid[k].innerHTML = laidPlankSvg('', (paints[k] = paints[k - 1]));
          },
        });
      });
    } else {
      planBuildStop(ctx.curriculum, ctx.level, rng.fork('build')).forEach((round, i, all) => {
        steps.push({
          id: `word-${i + 1}`,
          caption: 'word_bridge_build',
          icon: glyphSvg(String.fromCharCode(97 + i)),
          run: () => buildWord(round, i, i === all.length - 1),
        });
      });
      steps.push({
        id: 'paint',
        caption: 'word_bridge_paint',
        icon: laidPlankSvg('', fabric('pink', { pattern: 'dots' })),
        async run() {
          for (let i = 0; i < 3; i += 1) await paintPlank(i);
        },
      });
    }
    steps.push({
      id: 'top',
      caption: 'word_bridge_top',
      icon: bridgeTopIcon('flags'),
      async run() {
        const s = sheet(ctx);
        const over = box(root, { x: GAP3.x - 12, y: LAID.y - 58, w: GAP3.w + 24, h: 66 }, 'one-over');
        root.insertBefore(over, uni);
        const tops = rng.sample(ctx.supplies(TOP_SHELF), 3);
        const i = await pickOne(ctx, s.el, row(PLAY, 3, 104, 42, 262), tops.map(bridgeTopIcon), (k) => {
          over.innerHTML = bridgeTopSvg(tops[k]);
          void popIn(over, scope);
          ctx.sparkles({ x: 347, y: LAID.y - 30 }, 5);
        }, 1200);
        top = tops[i];
        over.innerHTML = bridgeTopSvg(top);
        ctx.keep({ home: made() });
        await s.leave();
      },
    });
    if (ctx.making >= 4) {
      steps.push({
        id: 'water',
        caption: 'act_word_bridge_water',
        icon: waterSvg('duck'),
        async run() {
          const kinds = rng.sample(ctx.supplies(WATER_SHELF), 3);
          const layer = box(root, { x: 0, y: 0, w: 694, h: 390 }, 'one-strewn');
          root.insertBefore(layer, uni);
          await strew(ctx, layer, {
            // Clear of the done button, which comes on her own side.
            rect: { x: left ? 264 : 226, y: BRIDGE.pathY - 20, w: 204, h: 80 },
            area: [[GAP3.x + 14, 252], [GAP3.x + GAP3.w - 14, 252], [GAP3.x + GAP3.w - 18, 262], [GAP3.x + 18, 262]],
            things: kinds.map(waterSvg),
            size: 38,
            least: 3,
            most: 6,
            onReady: (tiles) => tiles.forEach((t, i) => ctx.somethingNew(WATER_SHELF, kinds[i], t)),
          });
        },
      });
    }
    const made = (): HomePiece[] => [
      ...[0, 1, 2].map((i): HomePiece => ({ id: `bridge.${i + 1}`, by: 'p1', ...piece('plank', paints[i] ?? fabric('pink')) })),
      { id: 'bridge.top', by: 'p1', ...piece(top, fabric('gold')) },
    ];

    /** The picture's word goes in letter by letter; then the picture comes over it. */
    async function buildWord(round: BuildRound, n: number, last: boolean): Promise<void> {
      const s = sheet(ctx);
      box(s.el, CLOUD, '', cloudCardSvg());
      pictureBox(s.el, { ...CLOUD, h: CLOUD.h - 12 }, round.picture, 58);
      slots.forEach((slot, i) => {
        slot.innerHTML = slotPlankSvg(round.ghosts[i] ? round.word[i] : '');
        slot.style.opacity = '1';
      });
      const tiles = row(PLAY, round.tiles.length, LETTER.w, LETTER.gap, PLANK.y, LETTER.h).map((r, i) => {
        const b = choice(s.el, r, round.tiles[i] === round.word[0], 'one-letter', letterPlankSvg(round.tiles[i]));
        b.dataset.letter = round.tiles[i];
        return { el: b, letter: round.tiles[i] };
      });
      await scope.wait(300);
      for (let i = 0; i < round.word.length; i += 1) {
        const want = round.word[i];
        const open = tiles.filter((t) => t.el.dataset.used !== 'true');
        slots.forEach((slot, k) => {
          if (k >= i) slot.style.opacity = k === i ? '1' : '0.5';
        });
        for (const t of open) {
          t.el.classList.remove('is-wrong', 'is-hint', 'rh-glow', 'is-right');
          t.el.removeAttribute('aria-disabled');
          t.el.dataset.correct = t.letter === want ? 'true' : 'false';
        }
        ctx.focus({ x: slotX(i) + 40, y: LAID.y + 16 });
        if (i > 0) ctx.caption('word_bridge_build', { say: false });
        const shown = open.find((t) => t.letter === want);
        if (ask.away() && shown) {
          // Nobody is there: the hand goes on through the word. A touch gives the next letter back to her.
          ctx.markAssisted();
          await ctx.demoTap(shown.el);
          shown.el.dataset.chosen = 'true';
          audio.sfx('right');
          progressed(ctx);
        } else await ask(open.map((t) => ({ el: t.el, correct: t.letter === want })));
        const right = open.find((t) => t.el.dataset.chosen === 'true') ?? open.find((t) => t.letter === want);
        if (right) await lay(right.el, i, want);
      }
      // The word is whole: it is read once, then what it says comes over it.
      for (const p of laid) {
        audio.sfx('step', { step: laid.indexOf(p) + 1 });
        void bounce(p, scope, 0.5);
        await scope.wait(200);
      }
      const x1 = [84, 34, 200][n] ?? 34;
      const y1 = n === 2 ? GROUND - PASSENGER - 34 : GROUND - PASSENGER;
      const guest = pictureBox(root, { x: x1, y: y1, w: PASSENGER, h: PASSENGER }, round.picture, 44, 'one-guest');
      const from = 500 - x1;
      await s.leave(260);
      audio.sfx('sparkle');
      const frames: Keyframe[] = motion.reduced
        ? [{ opacity: 0 }, { opacity: 1 }]
        : Array.from({ length: 13 }, (_, k) => ({ transform: `translate(${U(from * (1 - k / 12))}, ${U((k % 2 ? -14 : 0) + (GROUND - PASSENGER - y1) * (1 - k / 12) - (k < 11 && k > 0 ? 6 : 0))})` }));
      await animate(guest, frames, { duration: 1700, easing: 'linear' }, scope);
      ctx.sparkles({ x: x1 + 25, y: y1 + 20 }, 4);
      progressed(ctx);
      crossing.push(guest);
      if (last) return;
      // The planks float off, ready for the next word.
      await Promise.all(laid.splice(0).map((p, i) => animate(p, [{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: `translateY(${U(motion.reduced ? 0 : 20)})` }], { duration: 360, delay: i * 60 }, scope).then(() => p.remove())));
    }

    await project(ctx, steps, { strip: { x: 6, y: 116, w: 210, h: 40 } });

    // Everybody goes over together.
    const strip = root.querySelector('.act-steps');
    if (strip) void animate(strip, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, scope);
    ctx.caption('off_we_go');
    audio.sfx('go');
    await Promise.all(crossing.map((node, i) => cross(ctx, node, i)));
    audio.sfx('sparkle');
    ctx.sparkles({ x: 560, y: GROUND - 40 }, 6);
    for (const node of [host, ...crossing]) void bounceInPlace(ctx, node);
    await scope.wait(900);
    return { creations: { home: made() } };
  },
};

/** Trot over the bridge: the unicorn in front, the others behind it. */
async function cross(ctx: ActivityCtx, node: HTMLElement, i: number): Promise<void> {
  const x = parseFloat(node.style.left) * 10;
  const to = (i === 0 ? 448 : 400 - (i - 1) * 52) - x;
  // A guest that waited a little higher comes down to the path.
  const drop = i === 0 ? 0 : GROUND - PASSENGER - parseFloat(node.style.top) * 10;
  const w = i === 0 ? UNI_W : PASSENGER;
  const frames: Keyframe[] = Array.from({ length: 17 }, (_, k) => {
    const dx = (to * k) / 16;
    const mid = x + w / 2 + dx;
    const on = Math.min(1, Math.max(0, (GAP3.w / 2 + 20 - Math.abs(mid - (GAP3.x + GAP3.w / 2))) / 30));
    return { transform: `translate(${U(dx)}, ${U((drop * k) / 16 - 8 * on - (!motion.reduced && k % 2 ? 6 : 0))})` };
  });
  await animate(node, frames, { duration: 2300, delay: i * 160, easing: 'linear' }, ctx.scope);
}

/** A small hop that keeps where the element has walked to. */
function bounceInPlace(ctx: ActivityCtx, node: HTMLElement): Promise<void> {
  const inner = node.firstElementChild;
  return inner ? bounce(inner, ctx.scope, 1) : Promise.resolve();
}

/** One whole-word question: the cloud, the planks, and (from level 2) the word that rests. Resolves with the right plank. */
async function askWord(ctx: ActivityCtx, s: Sheet, round: WordRound, ask: ReturnType<typeof makeAsk>): Promise<HTMLElement | null> {
  const { scope } = ctx;
  box(s.el, CLOUD, '', cloudCardSvg());
  const face = box(s.el, CLOUD, 'one-face');
  face.dataset.word = round.word;
  let wordEl: HTMLElement | null = null;
  if (round.mode === 'sight') {
    wordEl = el('span', { class: 'one-cloudword' }, [round.word]);
    wordEl.style.fontSize = U(round.word.length > 4 ? 42 : 50);
    face.append(wordEl);
  } else pictureBox(face, { x: 0, y: 0, w: CLOUD.w, h: CLOUD.h - 12 }, round.picture, 58);
  const n = round.words.length;
  const choices = row(PLAY, n, PLANK.w, n === 2 ? 64 : 27, PLANK.y, PLANK.h).map((r, i) => {
    const word = round.words[i];
    const b = choice(s.el, r, word === round.word, 'lina-plank', plankSvg(word));
    b.style.setProperty('--r', U(20));
    b.dataset.word = word;
    return { el: b, correct: word === round.word };
  });
  ctx.focus(face);
  await scope.wait(300);

  let help: ActivityCtx = ctx;
  let answered = false;
  const hides = round.mode === 'sight' && round.hide && wordEl !== null;
  if (hides && wordEl) {
    const word = wordEl;
    const star = box(face, { x: CLOUD.w / 2 - 18, y: 20, w: 36, h: 36 }, '', restingStarSvg());
    star.style.opacity = '0';
    let hidden = false;
    let shown = false;
    let cancelRest: () => void = () => {};
    /** Bring the word back; true when it was hidden (the round is then assisted). */
    const reveal = (): boolean => {
      if (shown) return false;
      shown = true;
      cancelRest();
      if (!hidden) return false;
      ctx.markAssisted();
      audio.sfx('sparkle');
      void animate(star, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, scope);
      void animate(word, [{ opacity: 0, transform: 'scale(0.8)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 480, easing: EASE }, scope);
      ctx.sparkles(ctx.centreOf(face), 4);
      return true;
    };
    cancelRest = scope.after(INTRO_IDLE, () => {
      if (shown || answered) return;
      cancelRest = scope.after(SWEEP_MS, () => {
        if (shown || answered) return;
        hidden = true;
        void animate(word, [{ opacity: 1 }, { opacity: 0 }], { duration: 520, easing: EASE }, scope);
        void animate(star, [{ opacity: 0 }, { opacity: 1 }], { duration: 520, delay: 260, easing: EASE }, scope);
      }, 'anim');
    });
    for (const c of choices) if (!c.correct) onTap(c.el, () => { if (hidden) reveal(); }, scope);
    help = {
      ...ctx,
      hintAt(target) {
        if (!reveal()) {
          ctx.hintAt(target);
          return;
        }
        scope.after(GLOW_AFTER_REVEAL, () => {
          if (target.dataset.chosen !== 'true') ctx.hintAt(target);
        }, 'anim');
      },
      demoTap(target, opts) {
        reveal();
        return ctx.demoTap(target, opts);
      },
    };
  }
  await ask(choices, { help, ...(hides ? { idleMs: HIDDEN_IDLE } : {}) });
  answered = true;
  return choices.find((c) => c.correct)?.el ?? null;
}

export default def;

/**
 * Word bridge (player one track, learning: sight words and CVC words).
 * A little stream cuts the path to the castle. A banner over the gap shows a
 * word (sight words) or a picture (CVC words); tap the plank with the same
 * word and it becomes the bridge, then the unicorn trots across.
 *
 * Sight words: at level 1 the word stays on the banner; from level 2 the
 * banner shows it for a moment and then rests it (a small star in its place).
 * It rests only once the kit's opening "this is how" sweep over the planks
 * has gone, so the hand never pulls the eye away while the word is there to
 * be read. The first help is the word coming back (after a miss or a quiet
 * moment); the usual glow and demonstration follow if they are still needed.
 *
 * Once the plank is in, the banner is taken down so the bridge and the
 * unicorn's walk across it are in plain view.
 */
import { CHAR, pictureSvg } from '../../art';
import { audio } from '../../audio';
import { animate, EASE, motion } from '../../core/anim';
import { el, U } from '../../core/dom';
import { onTap } from '../../core/input';
import { makeRng } from '../../core/rng';
import { characterSvg } from '../../ui/character';
import {
  BANNER,
  BRIDGE,
  bannerSvg,
  bridgePlankSvg,
  bridgeSceneSvg,
  plankSvg,
  planWordRound,
  restingStarSvg,
} from '../draw-lina-a';
import { FIELD } from '../../world/layout';
import { box, choice, chooseOne, hopBy, PLAY, row, type ActivityCtx, type ActivityDef } from '../kit';

const PLANK = { w: 120, h: 82 };
const PLANK_Y = 282;
/**
 * When the banner's word rests at level 2 and up: after the kit's opening
 * sweep (it starts 2 s idle after the planks go live, and its hand glides
 * over three planks and leaves in about 3.2 s), plus a calm beat.
 */
const INTRO_IDLE = 2000;
const SWEEP_MS = 3240 + 300;
/**
 * Hidden-word rounds wait a little longer for the first help (the word
 * rests at about 6 s, so this leaves about 4 s of thinking without it).
 * That help is the word coming back; the answer glows only a moment later.
 */
const HIDDEN_IDLE = 10000;
const GLOW_AFTER_REVEAL = 1800;
const UNI_W = 78;
/** How far the unicorn steps up to walk on the bridge plank's top (units). */
const BRIDGE_STEP = 22;

const def: ActivityDef = {
  id: 'word-bridge',
  track: 'p1',
  kind: 'learning',
  playable: (c) => planWordRound(c, 1, makeRng(1)) !== null,

  async run(ctx) {
    const { root, scope, rng } = ctx;
    // A small week may not fill three planks: the round steps down a level rather than stand empty.
    let round = null;
    for (let lv = ctx.level; lv >= 1 && !round; lv -= 1) round = planWordRound(ctx.curriculum, lv, rng);
    ctx.caption(round?.mode === 'cvc' ? 'act_word_picture' : 'act_word_match');
    if (!round) return;

    // The path, the stream and the castle.
    box(root, { x: 0, y: 0, w: FIELD.w, h: 390 }, 'lina-bridge-scene', bridgeSceneSvg());
    const gapCx = BRIDGE.gapX + BRIDGE.gapW / 2;
    const ground = BRIDGE.pathY + BRIDGE.pathH - 12;

    // The banner over the gap, and what it shows.
    const bannerTop = BRIDGE.pathY + 14 - BANNER.h;
    const banner = box(root, { x: gapCx - BANNER.w / 2, y: bannerTop, w: BANNER.w, h: BANNER.h }, 'lina-banner', bannerSvg());
    const cloth = {
      x: gapCx - BANNER.w / 2 + BANNER.cloth.x,
      y: bannerTop + BANNER.cloth.y,
      w: BANNER.cloth.w,
      h: BANNER.cloth.h,
    };
    const face = box(root, cloth, 'lina-banner-face');
    face.style.cssText += ';display:grid;place-items:center;';
    banner.dataset.word = round.word;
    let wordEl: HTMLElement | null = null;
    if (round.mode === 'sight') {
      wordEl = el('span', { class: 'lina-banner-word' }, [round.word]);
      wordEl.style.cssText = `font-size:${U(round.word.length > 4 ? 44 : 54)};font-weight:700;line-height:1;color:var(--ink);padding-bottom:${U(6)};`;
      face.append(wordEl);
    } else {
      const pic = round.picture;
      const art = pic.art ? pictureSvg(pic.art) : null;
      if (pic.emoji) {
        const e = el('span', { class: 'act-picture-emoji' }, [pic.emoji]);
        e.style.fontSize = U(64);
        face.append(e);
      } else if (art) {
        const holder = el('div');
        holder.style.cssText = `width:${U(76)};height:${U(76)};`;
        holder.innerHTML = art;
        const s = holder.firstElementChild as SVGElement | null;
        if (s) s.style.cssText = 'display:block;width:100%;height:100%;';
        face.append(holder);
      }
    }

    // The unicorn waits at the gap.
    const uniH = (UNI_W * CHAR.h) / CHAR.w;
    const uniX = BRIDGE.gapX - 36 - UNI_W;
    const uni = box(root, { x: uniX, y: ground - (uniH * CHAR.groundY) / CHAR.h, w: UNI_W, h: uniH }, 'lina-walker');
    uni.innerHTML = characterSvg('p1', { decor: ctx.req.decor });

    // The planks.
    const n = round.words.length;
    const gap = n === 2 ? 64 : (PLAY.w - n * PLANK.w) / (n - 1);
    const choices = row(PLAY, n, PLANK.w, Math.min(64, gap), PLANK_Y, PLANK.h).map((r, i) => {
      const word = round.words[i];
      const b = choice(root, r, word === round.word, 'lina-plank', plankSvg(word));
      b.style.setProperty('--r', U(20));
      b.dataset.word = word;
      return { el: b, correct: word === round.word };
    });

    await scope.wait(400);

    // A hidden word, and the help that brings it back.
    let help: ActivityCtx = ctx;
    let idleMs: number | undefined;
    if (round.mode === 'sight' && round.hide && wordEl) {
      const word = wordEl;
      const star = el('div', { class: 'lina-banner-star' });
      star.style.cssText = `position:absolute;left:50%;top:50%;width:${U(36)};height:${U(36)};margin:${U(-20)} 0 0 ${U(-18)};opacity:0;`;
      star.innerHTML = restingStarSvg();
      face.style.position = 'absolute';
      face.append(star);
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
      const rest = (): void => {
        if (shown || !scope.alive) return;
        hidden = true;
        void animate(word, [{ opacity: 1 }, { opacity: 0 }], { duration: 520, easing: EASE }, scope);
        void animate(star, [{ opacity: 0 }, { opacity: 1 }], { duration: 520, delay: 260, easing: EASE }, scope);
      };
      cancelRest = scope.after(INTRO_IDLE, () => {
        if (!shown) cancelRest = scope.after(SWEEP_MS, rest, 'anim');
      });
      // A miss brings the word back.
      for (const c of choices) {
        if (!c.correct) onTap(c.el, () => { if (hidden) reveal(); }, scope);
      }
      help = {
        ...ctx,
        hintAt(target) {
          // The first help is the word itself; the answer glows a moment later if still needed.
          if (!reveal()) {
            ctx.hintAt(target);
            return;
          }
          scope.after(
            GLOW_AFTER_REVEAL,
            () => {
              if (scope.alive && target.dataset.chosen !== 'true') ctx.hintAt(target);
            },
            'anim',
          );
        },
        demoTap(target, opts) {
          reveal();
          return ctx.demoTap(target, opts);
        },
      };
      idleMs = HIDDEN_IDLE;
    }

    await chooseOne(help, choices, idleMs ? { idleMs } : {});
    const chosen = choices.find((c) => c.correct)?.el;
    if (!chosen) return;

    // The banner is taken down, and the plank floats into the gap and becomes the bridge.
    const bridgeRect = { x: gapCx - 60, y: BRIDGE.pathY - 8, w: 120, h: 44 };
    const from = ctx.centreOf(chosen);
    const art = chosen.firstElementChild ?? chosen;
    chosen.classList.remove('rh-glow', 'is-right');
    const lift = motion.reduced ? 0 : -18;
    for (const part of [banner, face]) {
      void animate(part, [{ opacity: 1, transform: 'translate(0, 0)' }, { opacity: 0, transform: `translate(0, ${U(lift)})` }], { duration: 500, easing: EASE }, scope);
    }
    const to = { x: bridgeRect.x + bridgeRect.w / 2, y: bridgeRect.y + bridgeRect.h / 2 };
    await hopBy(art, to.x - from.x, to.y - from.y, 0.9, scope, 600);
    // The flying plank goes first, then the bridge settles in: the word is never shown twice.
    await animate(chosen, [{ opacity: 1 }, { opacity: 0 }], { duration: 200 }, scope);
    const bridge = box(root, bridgeRect, 'lina-bridge', bridgePlankSvg(round.word));
    root.insertBefore(bridge, uni);
    audio.sfx('crate');
    const settle = motion.reduced ? 0 : -6;
    await animate(bridge, [{ opacity: 0, transform: `translate(0, ${U(settle)})` }, { opacity: 1, transform: 'translate(0, 0)' }], { duration: 320, easing: EASE }, scope);
    ctx.sparkles(to, 5);
    await scope.wait(400);

    // The unicorn trots over the bridge; its nose reaches the castle gate.
    const dx = BRIDGE.castleX + BRIDGE.castleW / 2 - (uniX + UNI_W) - 4;
    // Over the gap it steps up onto the plank's top, so its hooves never cover the word.
    const hop = motion.reduced ? 0 : 6;
    const onBridge = (x: number): number => {
      const off = Math.abs(uniX + UNI_W / 2 + x - gapCx);
      const t = Math.min(1, Math.max(0, (96 - off) / 40));
      return -BRIDGE_STEP * (t * t * (3 - 2 * t));
    };
    const frames: Keyframe[] = [];
    const steps = 16;
    for (let i = 0; i <= steps; i += 1) {
      const x = (dx * i) / steps;
      const up = (i % 4 === 2 ? -hop : 0) + onBridge(x);
      frames.push({ transform: `translate(${U(x)}, ${U(up)})`, offset: i / steps });
    }
    audio.sfx('step', { step: 3 });
    await animate(uni, frames, { duration: 2000, easing: 'linear' }, scope);

    // A small welcome at the gate: a happy hop and a few sparkles.
    audio.sfx('sparkle');
    ctx.sparkles({ x: BRIDGE.castleX + BRIDGE.castleW / 2, y: ground - 24 }, 4);
    if (!motion.reduced) {
      const at = `translate(${U(dx)}, 0)`;
      await animate(uni, [{ transform: at }, { transform: `translate(${U(dx)}, ${U(-12)})`, offset: 0.45 }, { transform: at }], { duration: 560, easing: EASE }, scope);
    }
    await scope.wait(500);
  },
};

export default def;

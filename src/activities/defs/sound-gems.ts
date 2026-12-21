/**
 * Sound gems (player one track, learning: first sounds).
 * A picture and three gems, each with one lowercase letter. Tap the gem with
 * the picture's first letter; then the word appears with that letter coloured.
 */
import { pictureSvg } from '../../art';
import { knownLetters, soundTargets } from '../../content/curriculum';
import { el, esc, U } from '../../core/dom';
import { makeRng, type Rng } from '../../core/rng';
import type { Curriculum, PictureRef } from '../../core/types';
import { popIn } from '../../ui/fx';
import { gemSvg } from '../draw';
import { box, choice, chooseOne, PLAY, row, type ActivityDef } from '../kit';

/** Letters that are easy to mix up by shape. */
const LOOK_ALIKE: Record<string, string> = {
  b: 'dpqh',
  d: 'bpqa',
  p: 'bdq',
  q: 'pbd',
  m: 'nw',
  n: 'muh',
  u: 'nv',
  a: 'ode',
  o: 'ace',
  c: 'oe',
  e: 'co',
  i: 'lj',
  l: 'it',
  t: 'fl',
  f: 't',
  h: 'nb',
  v: 'uw',
  w: 'vm',
};
/** Letters that can stand for the same first sound: never offered as a wrong choice for each other. */
const SAME_SOUND: Record<string, string> = { c: 'ks', k: 'cq', q: 'k', s: 'c', j: 'g', g: 'j' };

const alike = (a: string, b: string): boolean => (LOOK_ALIKE[a] ?? '').includes(b) || (LOOK_ALIKE[b] ?? '').includes(a);

export interface GemRound {
  letter: string;
  picture: PictureRef;
  /** The three letters in display order. */
  letters: string[];
}

const drawable = (p: PictureRef): boolean => Boolean(p.emoji) || (p.art ? pictureSvg(p.art) !== null : false);

/** Letters of this week that may be a wrong gem for `letter`. */
const wrongFor = (c: Curriculum, letter: string): string[] =>
  knownLetters(c).filter((l) => l !== letter && !(SAME_SOUND[letter] ?? '').includes(l) && l.length === 1);

/**
 * Choose the target letter, its picture and two wrong letters. Pure apart from
 * the rng. Every gem is a letter of this week: a letter the grown-up removed
 * is never shown, not even as a wrong choice (decision 53), so a target needs
 * two other letters to stand beside it. Null when no letter has them.
 */
export function planRound(c: Curriculum, level: number, rng: Rng): GemRound | null {
  const usable = (l: string): PictureRef[] => (c.bank.firstSounds[l] ?? []).filter(drawable);
  const targets = soundTargets(c).filter((l) => usable(l).length > 0 && wrongFor(c, l).length >= 2);
  if (targets.length === 0) return null;
  const newest = c.playerOne.newestLetter;
  const letter = targets.includes(newest) && rng.chance(0.4) ? newest : rng.pick(targets);
  const picture = rng.pick(usable(letter));

  const pool = rng.shuffle(wrongFor(c, letter));
  const wrong: string[] = [];
  const take = (ok: (l: string) => boolean): void => {
    for (const l of pool) {
      if (wrong.length >= 2) return;
      if (!wrong.includes(l) && ok(l)) wrong.push(l);
    }
  };
  if (level <= 1) {
    // Shapes that look clearly different from the answer and from each other.
    take((l) => !alike(l, letter) && wrong.every((w) => !alike(w, l)));
  } else if (level >= 3) {
    // Look-alikes first.
    take((l) => alike(l, letter));
  }
  take(() => true);
  return { letter, picture, letters: rng.shuffle([letter, ...wrong.slice(0, 2)]) };
}

/*
 * Three rows between the caption and the bottom clearance, none touching:
 * the picture card, the word (its own row, shown after the answer), the gems
 * with room above them for the gold ring.
 */
const CARD = { w: 138, h: 94 };
const WORD_GAP = 5;
const GEM = 88;
const GEM_GAP = 52;

const def: ActivityDef = {
  id: 'sound-gems',
  track: 'p1',
  kind: 'learning',
  playable: (c) => planRound(c, 1, makeRng(1)) !== null,

  async run(ctx) {
    const { root, scope, rng } = ctx;
    const round = planRound(ctx.curriculum, ctx.level, rng);
    ctx.caption('act_sound_gems');
    if (!round) return;

    const cx = PLAY.x + PLAY.w / 2;
    const card = box(root, { x: cx - CARD.w / 2, y: PLAY.y + 2, w: CARD.w, h: CARD.h }, 'act-picture rh-card');
    const art = round.picture.art ? pictureSvg(round.picture.art) : null;
    if (round.picture.emoji) card.append(el('span', { class: 'act-picture-emoji' }, [round.picture.emoji]));
    else if (art) card.innerHTML = art;
    card.dataset.word = round.picture.word;

    const gemY = PLAY.y + PLAY.h - GEM;
    const tints = rng.shuffle([0, 1, 2]);
    const choices = row(PLAY, 3, GEM, GEM_GAP, gemY).map((r, i) => {
      const letter = round.letters[i];
      const b = choice(root, r, letter === round.letter, 'act-gem', gemSvg(tints[i]));
      b.dataset.letter = letter;
      b.append(el('span', { class: 'act-gem-letter' }, [letter]));
      return { el: b, correct: letter === round.letter };
    });

    await scope.wait(400);
    await chooseOne(ctx, choices);

    // Now the word may be read: its first letter in player one's colour.
    const word = round.picture.word;
    const pill = el('div', { class: 'act-word' });
    pill.innerHTML = `<b>${esc(word.slice(0, 1))}</b>${esc(word.slice(1))}`;
    const holder = box(root, { x: cx, y: PLAY.y + 2 + CARD.h + WORD_GAP, w: 0, h: 0 }, 'act-word-holder');
    holder.style.width = U(0);
    holder.append(pill);
    await popIn(holder, scope, 360);
    await scope.wait(1300);
  },
};

export default def;

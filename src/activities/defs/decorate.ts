/**
 * Decorate (player one track, delight).
 * Three choices of one kind (mane colour, crown or sticker). Each tap dresses
 * the unicorn at once; the last pick stays on for the rest of the trip.
 */
import { CHAR, crownSvg } from '../../art';
import { audio } from '../../audio';
import { el } from '../../core/dom';
import type { CrownKind, ManeColor, StickerKind, UnicornDecor } from '../../core/types';
import { characterSvg } from '../../ui/character';
import { popIn } from '../../ui/fx';
import { CROWN_KINDS, MANE_COLORS, maneSwatchSvg, rugSvg, STICKER_KINDS, stickerSvg } from '../draw';
import { box, choice, pickAny, PLAY, row, type ActivityDef } from '../kit';

type Category = keyof UnicornDecor;
const ORDER: readonly Category[] = ['mane', 'crown', 'sticker'];
const OPTION = 100;

const def: ActivityDef = {
  id: 'decorate',
  track: 'p1',
  kind: 'delight',

  async run(ctx) {
    const { root, scope, rng } = ctx;
    const current: UnicornDecor = { ...ctx.req.decor.unicorn };
    const category: Category = ORDER.find((c) => current[c] === null || current[c] === undefined) ?? rng.pick(ORDER);
    const values: string[] =
      category === 'mane'
        ? rng.sample(MANE_COLORS.filter((m) => m !== current.mane), 3)
        : category === 'crown'
          ? rng.shuffle(CROWN_KINDS)
          : rng.sample(STICKER_KINDS.filter((s) => s !== current.sticker), 3);
    const icon = (v: string): string =>
      category === 'mane'
        ? maneSwatchSvg(v as ManeColor)
        : category === 'crown'
          ? crownSvg(v as CrownKind)
          : stickerSvg(v as StickerKind);

    ctx.caption('act_decorate');

    // The unicorn stands large in the middle, on a soft rug.
    const optionY = PLAY.y + PLAY.h - OPTION;
    const h = optionY - 10 - (PLAY.y - 2);
    const w = (h * CHAR.w) / CHAR.h;
    const cx = PLAY.x + PLAY.w / 2;
    const top = PLAY.y - 2;
    box(root, { x: cx - 105, y: top + (h * CHAR.groundY) / CHAR.h - 20, w: 210, h: 38 }, 'act-rug', rugSvg());
    const stand = box(root, { x: cx - w / 2, y: top, w, h }, 'act-unicorn');
    const inner = el('div');
    stand.append(inner);
    const wear = (decor: UnicornDecor): void => {
      inner.innerHTML = characterSvg('p1', { decor: { ...ctx.req.decor, unicorn: decor } });
    };
    wear(current);
    stand.dataset.category = category;

    const options = row(PLAY, values.length, OPTION, 30, optionY).map((r, i) => {
      const b = choice(root, r, true, 'act-option rh-tile', icon(values[i]));
      b.dataset.value = values[i];
      return b;
    });

    let chosen: UnicornDecor = current;
    await scope.wait(400);
    const index = await pickAny(ctx, options, {
      onPick(i) {
        chosen = { ...current, [category]: values[i] } as UnicornDecor;
        wear(chosen);
        audio.sfx('sparkle');
        void popIn(inner, scope, 320);
        const c = ctx.centreOf(stand);
        ctx.sparkles({ x: c.x + 20, y: c.y - 30 }, 5);
      },
    });
    if (index >= 0 && chosen === current) chosen = { ...current, [category]: values[index] } as UnicornDecor;
    await scope.wait(300);
    return { decor: { unicorn: chosen } };
  },
};

export default def;

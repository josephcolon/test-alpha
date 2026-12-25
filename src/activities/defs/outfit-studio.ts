/**
 * Outfit studio (player one track, delight): a dressmaker's little atelier.
 *   who     the unicorn, or one of two storybook friends (in what she made for them last time)
 *   shape   three shapes of clothes, cut out of plain cloth (or the unicorn's last look again)
 *   paint   every part gets a colour
 *   cloth   patterns, velvet and satin and wool, and the prints she made herself
 *   trim    ribbons, lace, stars, gems, crowns and bows
 *   stage   from level 4: where the show will be
 * Then a twirl, or a walk down the rug. Nothing is ever judged. The unicorn
 * wears its outfit on the road; a friend keeps hers for the next visit.
 */
import { CHAR, dyeSvg, friendSvg, plainLook, swatchSvg, trimAlong } from '../../art';
import { FRIEND } from '../../art/friends';
import { circle, svg } from '../../art/toy';
import { audio } from '../../audio';
import { animate, EASE, motion } from '../../core/anim';
import { FRIENDS, GOWNS, safeDecor, safeFriendLook, safeOutfit, type Gown } from '../../core/creations';
import { el, U } from '../../core/dom';
import type { DyeColor, FriendId, FriendLook, ManeColor, Outfit, Piece, Trim, UnicornDecor } from '../../core/types';
import { state } from '../../state';
import { characterSvg } from '../../ui/character';
import { popIn } from '../../ui/fx';
import type { Rect } from '../../world/layout';
import { stickerSvg } from '../draw';
import { STEP_PICTURES } from '../draw-studio';
import { starPicSvg } from '../draw-one';
import { sceneCardSvg, sceneSvg, type SceneKind } from '../draw-one-more';
import { shelf } from '../../core/supplies';
import { box, choice, pickAny, PLAY, row, type ActivityCtx, type ActivityDef, type ActivityOutcome, type Point } from '../kit';
import { project, type Step } from '../project';
import { dressTable, FIGURE, handOver, holdMirror, mx, openStudio, parade, showRug, STRIP, twirl, type TablePart } from '../studio';
import {
  clothPiece, clothShelf, paintPiece, paintShelf, plainOutfit, slotOf, trimOf, SET_SHELF, trimShelf, UNICORN_PARTS, wearable,
  type ClothItem, type TrimItem, type UnicornPart,
} from '../studio-plan';

/* ---------- Where the parts are (figure on the table, player on the left) ---------- */

const FK = FIGURE.h / FRIEND.h;
const FX = 262;
/** Friend drawing -> table. */
const fp = (x: number, y: number): Point => ({ x: FX + (x - 100) * FK, y: FIGURE.y + (y - FRIEND.top) * FK });
const fr = (x0: number, y0: number, x1: number, y1: number): Rect => ({ x: fp(x0, 0).x, y: fp(0, y0).y, w: (x1 - x0) * FK, h: (y1 - y0) * FK });
const FRIEND_BOX: Rect = fr(0, FRIEND.top, 200, FRIEND.top + FRIEND.h);

const UK = 252 / CHAR.w;
const UNICORN_BOX: Rect = { x: 122, y: 146, w: 252, h: CHAR.h * UK };
const up = (x: number, y: number): Point => ({ x: UNICORN_BOX.x + x * UK, y: UNICORN_BOX.y + y * UK });
const ur = (x0: number, y0: number, x1: number, y1: number): Rect => ({ ...up(x0, y0), w: (x1 - x0) * UK, h: (y1 - y0) * UK });

type Place = { region: Rect; spot: Point; hits: Rect[] };
type FriendPart = 'bodice' | 'sleeves' | 'skirt';
const FRIEND_PLACES: Record<FriendPart, Place> = {
  sleeves: { region: { x: 136, y: 158, w: 80, h: 80 }, spot: fp(56, 96), hits: [fr(14, 74, 72, 142), fr(128, 74, 186, 142)] },
  bodice: { region: { x: 234, y: 166, w: 80, h: 80 }, spot: fp(100, 106), hits: [fr(74, 74, 126, 130)] },
  skirt: { region: { x: 188, y: 264, w: 148, h: 100 }, spot: fp(100, 186), hits: [fr(14, 130, 186, 238)] },
};
const HEAD: Place = { region: { x: 234, y: 118, w: 80, h: 80 }, spot: fp(100, 12), hits: [fr(56, -14, 144, 70)] };
const UNICORN_PLACES: Record<UnicornPart, Place> = {
  hat: { region: { x: 270, y: 118, w: 90, h: 80 }, spot: up(83, 9), hits: [ur(66, -14, 112, 18)] },
  neck: { region: { x: 270, y: 216, w: 90, h: 80 }, spot: up(72, 61), hits: [ur(58, 48, 92, 78)] },
  back: { region: { x: 140, y: 186, w: 112, h: 80 }, spot: up(38, 58), hits: [ur(4, 40, 58, 74)] },
  boots: { region: { x: 140, y: 284, w: 112, h: 80 }, spot: up(37, 85), hits: [ur(26, 76, 92, 96)] },
};
const MANE_HIT = ur(44, 14, 62, 56);

/** An edge of trimming on a round paper, for its swatch. */
const trimSwatch = (t: Trim): string => svg('0 0 60 60', circle(30, 32, 26, '#a795d2') + circle(30, 30, 26, '#c4b4e8') + trimAlong([[9, 27], [20, 33.6], [30, 35.6], [40, 33.6], [51, 27]], t, 2.7));
const trimArt = (i: TrimItem): string => (i.kind === 'trim' ? trimSwatch(i.trim) : stickerSvg(i.sticker));

/** Three (or fewer) big picture cards; any of them is right. */
async function choose(ctx: ActivityCtx, pictures: readonly string[], h: number): Promise<number> {
  const cards = row(PLAY, pictures.length, 126, 18, PLAY.y + 4 + (184 - h) / 2, h).map((r, i) => {
    const b = choice(ctx.root, r, true, 'rh-tile studio-card', pictures[i]);
    void popIn(b.querySelector('svg') as Element, ctx.scope, 360 + i * 60);
    return b;
  });
  const i = await pickAny(ctx, cards, { settleMs: 1100, maxPicks: 8, onPick: () => audio.sfx('pick') });
  for (const c of cards) c.dataset.used = 'true';
  await animate(cards[i] ?? cards[0], [{ opacity: 1 }, { opacity: 1 }], { duration: 120 }, ctx.scope);
  await Promise.all(cards.map((c) => animate(c, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, ctx.scope)));
  for (const c of cards) c.remove();
  return Math.max(0, i);
}

const SCENES = shelf<SceneKind>('scene', [{ id: 'garden' }, { id: 'theatre' }, { id: 'seaside' }, { id: 'moonlight', level: 5, trips: 7 }, { id: 'castle', level: 5, trips: 9 }]);

const def: ActivityDef = {
  id: 'outfit-studio',
  track: 'p1',
  kind: 'delight',
  favourite: true,

  async run(ctx): Promise<ActivityOutcome> {
    const { root, scope, rng } = ctx;
    openStudio(ctx);
    const kept = state.progress.creations.wardrobe;
    const friends = [ctx.draw(FRIENDS), ctx.draw(FRIENDS)] as FriendId[];
    const guests = rng.shuffle<'unicorn' | FriendId>(['unicorn', ...friends]);

    let who: 'unicorn' | FriendId = 'unicorn';
    let outfit: Outfit = plainOutfit('parade');
    let look: FriendLook = plainLook('ball');
    const decor: UnicornDecor = { ...ctx.req.decor.unicorn };
    const tripDecor = () => ({ ...ctx.req.decor, unicorn: decor });

    let figure: HTMLElement | null = null;
    const draw = (): void => {
      if (!figure) return;
      (figure.firstElementChild as HTMLElement).innerHTML = who === 'unicorn' ? characterSvg('p1', { decor: tripDecor(), outfit }) : friendSvg(who, look);
    };
    const stand = (): void => {
      const r = who === 'unicorn' ? UNICORN_BOX : FRIEND_BOX;
      const shift = mx(ctx, FIGURE).x - FIGURE.x;
      figure = box(root, { ...r, x: r.x + shift }, 'studio-figure');
      figure.append(el('div', { class: 'studio-body' }));
      draw();
      void popIn(figure, scope);
    };

    /** The four or three parts of whoever is being dressed, each with a way to change its piece. */
    const parts = <V>(change: (p: Piece, v: V) => Piece): Array<TablePart<V>> =>
      who === 'unicorn'
        ? UNICORN_PARTS.map((id) => ({
            id,
            ...UNICORN_PLACES[id],
            apply(v: V) {
              const slot = slotOf(id, outfit);
              const p = outfit[slot];
              if (p) outfit = { ...outfit, [slot]: change(p, v) };
              draw();
            },
          }))
        : (['sleeves', 'bodice', 'skirt'] as const).map((id) => ({
            id,
            ...FRIEND_PLACES[id],
            apply(v: V) {
              look = { ...look, [id]: change(look[id], v) };
              draw();
            },
          }));
    const mainPiece = (): Piece => (who === 'unicorn' ? (outfit[slotOf('back', outfit)] ?? look.skirt) : look.skirt);

    const steps: Step[] = [
      {
        id: 'who',
        caption: 'outfit_who',
        icon: STEP_PICTURES.who(),
        async run() {
          const i = await choose(ctx, guests.map((g) => (g === 'unicorn' ? characterSvg('p1', { decor: ctx.req.decor }) : friendSvg(g, kept.friends[g] ?? null))), 184);
          who = guests[i];
        },
      },
      {
        id: 'shape',
        caption: 'outfit_shape',
        icon: STEP_PICTURES.shape(),
        async run() {
          if (who === 'unicorn') {
            const last = kept.looks[kept.looks.length - 1];
            const sets = rng.sample(ctx.supplies(SET_SHELF), 3).map(plainOutfit);
            // Something she made before can be worn, and changed, again.
            if (wearable(last)) sets[rng.int(0, 2)] = last;
            outfit = sets[await choose(ctx, sets.map((o) => characterSvg('p1', { decor: tripDecor(), outfit: o })), 150)];
          } else {
            const guest = who;
            const gowns = rng.sample<Gown>(GOWNS, 3).map(plainLook);
            look = gowns[await choose(ctx, gowns.map((l) => friendSvg(guest, l)), 184)];
          }
          stand();
        },
      },
      {
        id: 'paint',
        caption: 'outfit_paint',
        icon: STEP_PICTURES.paint(),
        help: handOver(ctx, (['pink', 'aqua', 'yellow', 'purple'] as const).map(dyeSvg)),
        run: () =>
          dressTable<DyeColor>(ctx, {
            shelf: paintShelf(rng),
            art: dyeSvg,
            parts: parts<DyeColor>(paintPiece),
            extras:
              who === 'unicorn'
                ? [{ hits: [MANE_HIT], apply(c) { decor.mane = c as ManeColor; draw(); } }]
                : [{ hits: HEAD.hits, apply(c) { look = { ...look, head: { kind: 'ribbon', color: c } }; draw(); } }],
            all: true,
            drops: true,
          }),
      },
      {
        id: 'cloth',
        caption: 'outfit_cloth',
        icon: STEP_PICTURES.cloth(),
        help: holdMirror(ctx),
        run: () =>
          dressTable<ClothItem>(ctx, {
            shelf: clothShelf(rng, kept.prints),
            // A swatch shows what it will look like in the colour of the biggest piece.
            art: (item) => swatchSvg(clothPiece({ ...mainPiece(), fabric: { ...mainPiece().fabric, pattern: 'plain', texture: 'cotton' } }, item).fabric),
            parts: parts<ClothItem>(clothPiece),
            extras: who === 'unicorn' ? [{ hits: [MANE_HIT], apply() { decor.mane = 'rainbow'; draw(); } }] : [],
            sound: 'rustle',
          }),
      },
      {
        id: 'trim',
        caption: 'outfit_trim',
        icon: STEP_PICTURES.trim(),
        help: handOver(ctx, (['ribbon', 'lace', 'stars'] as const).map((kind, i) => trimSwatch({ kind, color: (['pink', 'white', 'gold'] as const)[i] }))),
        run() {
          const edge = (p: Piece, item: TrimItem): Piece => {
            if (item.kind === 'trim') return { ...p, trim: trimOf(p.trim, item.trim) };
            decor.sticker = item.sticker;
            return p;
          };
          const own = parts<TrimItem>(edge);
          const head: TablePart<TrimItem> = {
            id: 'head',
            ...HEAD,
            apply(item) {
              if (item.kind === 'trim') look = { ...look, head: trimOf(look.head, item.trim) };
              draw();
            },
          };
          const bodice = own.find((p) => p.id === 'bodice');
          return dressTable<TrimItem>(ctx, {
            shelf: trimShelf(rng, who === 'unicorn'),
            art: trimArt,
            // The head has a button of its own here; the bodice still takes a trim where it is touched.
            parts: who === 'unicorn' ? own : [head, ...own.filter((p) => p !== bodice)],
            extras: bodice ? [bodice] : [],
            sound: 'pop',
          });
        },
      },
    ];
    if (ctx.level >= 4) {
      // Where shall the show be? The room itself turns into it.
      const scenes = rng.sample(ctx.supplies(SCENES), 3);
      steps.push({
        id: 'stage',
        caption: 'act_outfit_studio_stage',
        icon: starPicSvg('yellow'),
        async run() {
          if (figure) void animate(figure, [{ opacity: 1 }, { opacity: 0 }], { duration: 320 }, scope);
          const scene = scenes[await choose(ctx, scenes.map(sceneCardSvg), 120)];
          const room = root.parentElement?.querySelector('.studio-room');
          if (room) {
            const place = el('div', { class: 'stage-fill act-backdrop studio-room one-scene' });
            place.innerHTML = sceneSvg(scene);
            root.before(place);
            void animate(place, [{ opacity: 0 }, { opacity: 1 }], { duration: 600 }, scope);
          }
          if (figure && who !== 'unicorn') await animate(figure, [{ opacity: 0 }, { opacity: 1 }], { duration: 400 }, scope);
        },
      });
    }
    await project(ctx, steps, {
      strip: mx(ctx, STRIP),
      draft: {
        save: () => ({ who, outfit, look, decor }),
        load(data, done) {
          const d = (data ?? {}) as { who?: unknown; outfit?: unknown; look?: unknown; decor?: unknown };
          const guest = guests.find((g) => g === d.who);
          if (!guest) return false;
          who = guest;
          if (done < 2) return true;
          const worn = safeOutfit(d.outfit);
          const gown = safeFriendLook(d.look);
          if (guest === 'unicorn' ? !wearable(worn) : !gown) return false;
          outfit = guest === 'unicorn' ? worn : outfit;
          look = gown ?? look;
          Object.assign(decor, safeDecor(d.decor));
          stand();
          return true;
        },
      },
    });

    if (who === 'unicorn') {
      const patch: ActivityOutcome = { creations: { outfit, saveLook: true }, decor: { unicorn: decor } };
      ctx.keep(patch.creations ?? {});
      const old = figure as HTMLElement | null;
      if (old) void animate(old, [{ opacity: 1 }, { opacity: 0 }], { duration: 320 }, scope).then(() => old.remove());
      ctx.caption('outfit_show_unicorn');
      await parade(ctx, outfit, tripDecor());
      return patch;
    }

    const creations = { friends: { [who]: look } };
    ctx.keep(creations);
    ctx.caption('outfit_show_friend');
    const doll = figure as HTMLElement | null;
    if (doll) {
      const rug = showRug(ctx);
      root.insertBefore(rug, doll);
      const dx = 347 - ctx.centreOf(doll).x;
      await animate(doll, [{ transform: 'translateX(0)' }, { transform: `translateX(${U(dx)})` }], { duration: motion.reduced ? 160 : 600, easing: EASE }, scope);
      await twirl(ctx, doll.firstElementChild as HTMLElement);
      audio.sfx('sparkle');
      ctx.sparkles({ x: 347, y: 220 }, 8);
      await scope.wait(900);
    }
    return { creations };
  },
};

export default def;

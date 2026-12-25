/**
 * Paint the rainbow (player one track, delight; nothing is wrong).
 * First she mixes two of its colours: two paints go into the bowl, three
 * stirs, and a new colour appears. The two mixed colours are already on the
 * rainbow when it comes, and she paints the rest: a tap paints a stripe in its
 * own colour, each further tap moves it on to the next one. The big button
 * ends the painting whenever she likes; what is still pale fills itself.
 * Once the game has grown there is a sky to fill as well, and at last all three
 * colours to mix. Then something to wear lies at the rainbow's end, in her own colours. The
 * rainbow is the bridge ahead on the board (`decor.rainbow`).
 */
import { DYE } from '../../art';
import { garmentSvg } from '../../art/wear';
import { audio } from '../../audio';
import { animate, EASE, motion } from '../../core/anim';
import { fabric, piece } from '../../core/creations';
import { PATTERNS_SHELF, shelf, TEXTURES_SHELF } from '../../core/supplies';
import { U } from '../../core/dom';
import { onFingers, onKey } from '../../core/input';
import { ms } from '../../core/time';
import type { DyeColor, OutfitSlot, Piece } from '../../core/types';
import { sideOf } from '../../state';
import { bounce } from '../../ui/fx';
import { FIELD } from '../../world/layout';
import { archBox, finalColours, nextColour, paintTarget, rainbowCloudsSvg, RAINBOW_ARCH, RAINBOW_CLASSIC, rainbowOutlineSvg, rainbowStripeSvg, stripePoint, STRIPES } from '../draw-lina-b';
import { BOWL, bowlMixedSvg, bowlPaintSvg, bowlSvg, giftSvg, potSvg, spoonSvg } from '../draw-one';
import { fitParts, makePart, tapButton, WAY_ROUND, workAll } from '../hands';
import { box, PLAY, progressed, row, stepAside, type ActivityDef, type Point } from '../kit';
import { pickOne, prance, sheet, unicorn, wearInCorner } from '../one';
import { skySvg, type SkyThing } from '../draw-one-more';
import { strew } from '../one-more';
import { dyeOf, MIXES, type Mix } from '../plan-one';
import { openMaking, project } from '../project';

const ARCH = RAINBOW_ARCH;
/** After this many strokes the button comes even when a stripe is still pale. */
const ENOUGH = 10;
const STIRS = 3;
const BOWL_AT = { x: 347 - BOWL.w / 2, y: 158, w: BOWL.w, h: BOWL.h };
/** The two colours each mix paints on the rainbow before it comes. */
const STRIPE_OF: Partial<Record<DyeColor, number>> = { orange: 1, green: 3, purple: 5 };

/** What may float in the sky. */
export const SKY_SHELF = shelf<SkyThing>('sky', [
  { id: 'star' }, { id: 'cloud' }, { id: 'heart' }, { id: 'balloon', level: 4 }, { id: 'kite', level: 4 }, { id: 'bird', level: 5, trips: 8 }, { id: 'airship', level: 5, trips: 10 },
]);
const FINDS = shelf<string>('find', [
  { id: 'neck.scarf' }, { id: 'neck.bow' }, { id: 'cape.blanket' }, { id: 'cape.skirt' }, { id: 'boots.boots' }, { id: 'hat.sunhat' },
  { id: 'hat.beret', level: 2 }, { id: 'boots.slippers', level: 3 }, { id: 'hat.tiara', level: 4 }, { id: 'neck.shells', level: 4 }, { id: 'cape.cape', level: 5 }, { id: 'hat.bow', level: 5 },
]);

const def: ActivityDef = {
  id: 'rainbow',
  track: 'p1',
  kind: 'delight',

  async run(ctx) {
    const { root, scope, rng } = ctx;
    const mixes = rng.sample(MIXES, ctx.level >= 5 ? 3 : 2);
    const left = !ctx.actor || sideOf(ctx.actor) === 'left';
    const painted: Array<string | null> = Array.from({ length: STRIPES }, () => null);
    let holder: HTMLElement | null = null;
    let found: { slot: OutfitSlot; piece: Piece } | null = null;

    // The waiting player sends a small splash of colour.
    ctx.onHelp((m) => {
      const c = (['pink', 'aqua', 'yellow', 'purple'] as const)[m.n % 4];
      audio.sfx('bubble', { gain: 0.6 });
      void m.send(`<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 4Q34 20 32 28Q29 37 20 37Q11 37 8 28Q6 20 20 4Z" fill="${DYE[c]}"/><ellipse cx="15" cy="26" rx="3" ry="5" fill="#ffffff" opacity="0.6"/></svg>`, { size: 32, to: { x: 210 + ((m.n * 89) % 270), y: 150 } });
    });

    const mix = async ({ from, to }: Mix): Promise<void> => {
      const s = sheet(ctx);
      const bowl = box(s.el, BOWL_AT, '', bowlSvg());
      const paint = box(bowl, { x: 0, y: 0, w: BOWL.w, h: BOWL.h });
      const inBowl: [DyeColor | null, DyeColor | null] = [null, null];
      const pots = rng.shuffle([...from]);
      const parts = row(PLAY, 2, 92, 90, PLAY.y + PLAY.h - 92).map((r, i) => makePart(s.el, { rect: r, to: { x: 347 + (i ? 14 : -74), y: 142, w: 60, h: 60 }, markup: potSvg(pots[i]) }));
      await scope.wait(300);
      await fitParts(ctx, parts, {
        onFit(p) {
          const i = parts.indexOf(p);
          inBowl[i] = pots[i];
          paint.innerHTML = bowlPaintSvg(inBowl[0], inBowl[1]);
          audio.sfx('splash', { gain: 0.6 });
          ctx.sparkles({ x: 347 + (i ? 44 : -44), y: 194 }, 3);
          void animate(p.el, [{ opacity: 1 }, { opacity: 0 }], { duration: 420 }, scope);
        },
      });

      // Stir: every tap takes the spoon round and the new colour comes through.
      const mixed = box(bowl, { x: 0, y: 0, w: BOWL.w, h: BOWL.h }, '', bowlMixedSvg(to));
      mixed.style.opacity = '0';
      const tool = tapButton(s.el, { ...BOWL_AT, y: BOWL_AT.y - 8, h: BOWL_AT.h + 8 }, 'tool', 'one-stir');
      const spoon = box(tool, { x: 98, y: -18, w: 34, h: 92 }, '', spoonSvg());
      void animate(spoon, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 }, scope);
      let turns = 0;
      await workAll(ctx, [
        {
          el: tool,
          total: STIRS,
          get count() {
            return turns;
          },
          step() {
            if (turns >= STIRS) return false;
            turns += 1;
            audio.sfx('bubble', { step: turns });
            if (!motion.reduced) {
              const round = [[0, 0], [30, 5], [4, 13], [-42, 7], [-30, -3], [0, 0]].map(([x, y]) => ({ transform: `translate(${U(x)}, ${U(y)}) rotate(${x / 5}deg)` }));
              void animate(spoon, round, { duration: 640, easing: EASE }, scope);
            }
            void animate(mixed, [{ opacity: (turns - 1) / STIRS }, { opacity: turns / STIRS }], { duration: 560 }, scope);
            if (turns >= STIRS) tool.dataset.done = 'true';
            return true;
          },
          hold() {},
          stride: 90,
          way: WAY_ROUND,
        },
      ]);
      audio.sfx('sparkle');
      ctx.sparkles({ x: 347, y: 198 }, 6);
      void bounce(bowl, scope, 0.8);
      const stripe = STRIPE_OF[to];
      if (stripe !== undefined) painted[stripe] = RAINBOW_CLASSIC[stripe];
      await scope.wait(900);
      await s.leave();
    };

    const paintIt = async (): Promise<void> => {
      const b = archBox(ARCH);
      const arch = box(root, b, 'act-rainbow');
      holder = arch;
      void animate(arch, [{ opacity: 0 }, { opacity: 1 }], { duration: 420 }, scope);
      const stripeLayer = box(arch, { x: 0, y: 0, w: b.w, h: b.h }, 'act-rainbow-stripes', rainbowOutlineSvg(ARCH));
      box(arch, { x: 0, y: 0, w: b.w, h: b.h }, 'act-rainbow-clouds', rainbowCloudsSvg(ARCH));
      const layers: Array<HTMLElement | null> = Array.from({ length: STRIPES }, () => null);
      // One big pad over the whole rainbow: anywhere on it paints the stripe nearest the finger.
      const pad = tapButton(root, { x: PLAY.x, y: PLAY.y + 2, w: PLAY.w, h: PLAY.h - 2 }, 'region', 'act-rainbow-pad');
      pad.dataset.filled = 'false';

      const pale = (): number[] => painted.flatMap((c, i) => (c === null ? [i] : []));
      const coat = (i: number, colour: string): void => {
        const next = box(stripeLayer, { x: 0, y: 0, w: b.w, h: b.h }, 'act-rainbow-stripe', rainbowStripeSvg(ARCH, i, colour));
        next.dataset.stripe = String(i);
        const old = layers[i];
        layers[i] = next;
        void animate(next, [{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: EASE }, scope).then(() => old?.remove());
      };
      painted.forEach((c, i) => {
        if (c) coat(i, c);
      });
      let strokes = 0;
      const stroke = (i: number, at?: Point): void => {
        const colour = nextColour(i, painted[i]);
        painted[i] = colour;
        strokes += 1;
        if (pale().length === 0 || strokes >= ENOUGH) pad.dataset.filled = 'true';
        arch.dataset.painted = String(STRIPES - pale().length);
        coat(i, colour);
        const p = at ?? stripePoint(ARCH, i, 90);
        const deg = Math.min(170, Math.max(10, (Math.atan2(ARCH.cy - p.y, p.x - ARCH.cx) * 180) / Math.PI));
        audio.sfx('paint', { step: Math.min(7, i + 1), pan: (p.x - FIELD.w / 2) / (FIELD.w / 2) });
        ctx.sparkles(stripePoint(ARCH, i, deg), 3);
        progressed(ctx);
      };

      const making = openMaking(ctx, {
        ready: () => pale().length === 0 || strokes >= ENOUGH,
        maxMs: 40000,
        doneAt: { x: left ? 628 : 66, y: 186 },
        next() {
          const i = pale()[0];
          if (i === undefined) return null;
          const at = stripePoint(ARCH, i, strokes % 2 ? 118 : 62);
          return { el: pad, at, run: () => stroke(i, at) };
        },
      });
      let lastAt = -Infinity;
      const pointOf = (x: number, y: number): Point => {
        const o = root.getBoundingClientRect();
        const u = o.width / FIELD.w || 1;
        return { x: (x - o.left) / u, y: (y - o.top) / u };
      };
      /** How far each finger has slid since its last stroke. */
      const sliding = new Map<number, { at: Point; gone: number }>();
      onFingers(pad, {
        down(ev) {
          ev.preventDefault();
          const pt = pointOf(ev.clientX, ev.clientY);
          sliding.set(ev.pointerId, { at: pt, gone: 0 });
          // Ten fingers landing together count as one stroke.
          if (performance.now() - lastAt >= ms(140)) {
            lastAt = performance.now();
            making.touch();
            stroke(paintTarget(ARCH, pt.x, pt.y, painted), pt);
          }
          return true;
        },
        // A brush that keeps sliding goes on to the stripes that are still pale; it never changes a painted one.
        move(ev) {
          const f = sliding.get(ev.pointerId);
          if (!f) return;
          const pt = pointOf(ev.clientX, ev.clientY);
          f.gone += Math.hypot(pt.x - f.at.x, pt.y - f.at.y);
          f.at = pt;
          if (f.gone < 60 || performance.now() - lastAt < ms(200)) return;
          const i = pale().length ? paintTarget(ARCH, pt.x, pt.y, painted) : -1;
          if (i < 0 || painted[i] !== null) return;
          f.gone = 0;
          lastAt = performance.now();
          making.touch();
          stroke(i, pt);
        },
        up: (id) => void sliding.delete(id),
      }, making.scope);
      onKey(pad, () => {
        making.touch();
        stroke(pale()[0] ?? 0);
      }, making.scope);
      await making.finished;
      pad.dataset.filled = 'true';
      for (const i of pale()) {
        stroke(i);
        await scope.wait(240);
      }
      pad.remove();
      audio.sfx('sparkle');
      for (const deg of [30, 90, 150]) ctx.sparkles(stripePoint(ARCH, 1, deg), 4);
      if (!motion.reduced) await bounce(arch, scope, 0.6);
      await scope.wait(200);
    };

    let back = false;
    /** The rainbow steps back a little, to make room. */
    const stepBack = async (): Promise<void> => {
      if (holder && !back) {
        back = true;
        const b = archBox(ARCH);
        holder.style.transformOrigin = `${U(ARCH.cx - b.x)} ${U(ARCH.cy - b.y)}`;
        await animate(holder, [{ transform: 'translateY(0) scale(1)' }, { transform: `translateY(${U(-80)}) scale(0.68)` }], { duration: 600, easing: EASE }, scope);
      }
    };

    // Stars, balloons and kites, wherever she wants them.
    const sky = async (): Promise<void> => {
      await stepBack();
      const reach = ctx.supplies(SKY_SHELF);
      const kinds = rng.sample(reach, 3);
      await strew(ctx, box(root, { x: 0, y: 0, w: 694, h: 390 }, 'one-strewn'), {
        rect: { x: PLAY.x, y: 118, w: PLAY.w, h: 124 },
        area: [[166, 144], [528, 144], [528, 230], [166, 230]],
        things: kinds.map(skySvg),
        size: 48,
        least: 4,
        most: 9,
        onReady: (tiles) => tiles.forEach((t, i) => ctx.somethingNew(SKY_SHELF, kinds[i], t)),
      });
    };

    const find = async (): Promise<void> => {
      // The unicorn walks under it.
      await stepBack();
      const s = sheet(ctx);
      const dyes = [...new Set(finalColours(painted).map(dyeOf))];
      const pool: DyeColor[] = dyes.length > 1 ? dyes : [...dyes, 'white'];
      const cloth = (i: number, pattern: Parameters<typeof fabric>[1]): ReturnType<typeof fabric> => fabric(pool[i % pool.length], { accent: pool[(i + 2) % pool.length] === pool[i % pool.length] ? 'white' : pool[(i + 2) % pool.length], ...pattern });
      const start = rng.int(0, pool.length - 1);
      const kinds = ctx.supplies(FINDS).map((k) => k.split('.') as [OutfitSlot, string]);
      const patterns = rng.sample(ctx.supplies(PATTERNS_SHELF).filter((p) => p !== 'plain'), 3);
      const textures = ctx.supplies(TEXTURES_SHELF).filter((t) => t !== 'cotton');
      const finds = rng.sample(kinds, 3).map(([slot, style], i) => ({ slot, piece: piece(style, cloth(start + i, { pattern: patterns[i], texture: ctx.level >= 4 ? rng.pick(textures) : 'satin' })) }));
      const wear = (f: (typeof finds)[number]) => ({ [f.slot]: f.piece });
      // She tries it on herself: the small one in the corner has gone on stage.
      void stepAside(ctx);
      const model = unicorn(ctx, s.el, 347, 266, 142);
      const i = await pickOne(ctx, s.el, row(PLAY, 3, 90, 48, PLAY.y + PLAY.h - 90), finds.map((f) => garmentSvg(f.slot, f.piece)), (k) => {
        model.wear(wear(finds[k]));
        ctx.sparkles({ x: 347, y: 200 }, 4);
      });
      found = finds[i];
      model.wear(wear(found));
      for (const t of s.el.querySelectorAll('button')) void animate(t, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, scope);
      ctx.caption('sound_gems_wear');
      wearInCorner(ctx, wear(found));
      await prance(ctx, model);
    };

    await project(ctx, [
      ...mixes.map((m, i) => ({ id: `mix-${i + 1}`, caption: 'rainbow_mix', icon: potSvg(m.to), run: () => mix(m) })),
      { id: 'paint', caption: 'act_rainbow', icon: rainbowIcon(), run: paintIt },
      ...(ctx.level >= 4 ? [{ id: 'sky', caption: 'act_rainbow_sky', icon: skySvg('kite'), run: sky }] : []),
      { id: 'find', caption: 'sound_gems_pick', icon: giftSvg('purple'), run: find },
    ]);
    const kept = found as { slot: OutfitSlot; piece: Piece } | null;
    return { decor: { rainbow: finalColours(painted) }, ...(kept ? { creations: { outfit: { [kept.slot]: kept.piece } } } : {}) };
  },
};

/** The rainbow, small, for the strip of steps. */
const rainbowIcon = (): string =>
  `<svg viewBox="0 0 60 60" aria-hidden="true">${(['red', 'yellow', 'green', 'blue'] as const).map((c, i) => `<path d="M${8 + i * 6} 44A${22 - i * 6} ${22 - i * 6} 0 0 1 ${52 - i * 6} 44" fill="none" stroke="${DYE[c]}" stroke-width="6"/>`).join('')}</svg>`;

export default def;

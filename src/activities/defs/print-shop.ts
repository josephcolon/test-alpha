/**
 * Print shop (player one track, delight with a pattern inside): she makes her own cloth.
 *   stamps  pick two of four stamps
 *   ink     colour both stamps and the cloth
 *   rule    which order shall they repeat in: AB, AAB or ABB
 *   next    the row begins; she stamps what comes next (no fail, help as everywhere)
 *   roll    the roller prints the whole cloth
 *   make    a cape, a scarf or a hat is cut from it, and the unicorn wears it
 * The cloth is kept: it lies on top of the swatches in the outfit studio.
 */
import { dyeSvg, fabricPaint, garmentSvg } from '../../art';
import { rect, svg } from '../../art/toy';
import { audio } from '../../audio';
import { animate, EASE, EASE_OUT, motion } from '../../core/anim';
import { fabric, NO_TRIM, OUTFIT_SLOTS, piece, safeFabric, safeOutfit } from '../../core/creations';
import { sprite, U } from '../../core/dom';
import { onTap } from '../../core/input';
import type { DyeColor, Fabric, Outfit, OutfitSlot, Stamp, StampShape } from '../../core/types';
import { state } from '../../state';
import { popIn, wobble } from '../../ui/fx';
import type { Rect } from '../../world/layout';
import { clothSvg, markSvg, rollerSvg, ruleCardSvg, spotSvg, stampSvg, STEP_PICTURES } from '../draw-studio';
import { FINGER_SETTLE, helpLadder, smooth, tapButton, workAll, type Handy } from '../hands';
import { box, choice, goLive, pickAny, PLAY, progressed, row, tapEach, type ActivityCtx, type ActivityDef, type ActivityOutcome } from '../kit';
import { project, type Step } from '../project';
import { edges } from '../one-more';
import { dressTable, openStudio, parade, mx } from '../studio';
import { blanksFor, firstInks, MAKE_SHELF, makePrint, makings, paintShelf, rowFor, RULES, rulesFor, showsOn, SPOTS, stampTray, type Rule } from '../studio-plan';

/** The printing table: a long strip of cloth across the top. */
const TABLE: Rect = { x: 137, y: 124, w: 420, h: 84 };
const PITCH = 49;
const spotAt = (i: number): { x: number; y: number } => ({ x: TABLE.x + TABLE.w / 2 + (i - (SPOTS - 1) / 2) * PITCH, y: TABLE.y + 39 });

/** The whole cloth, printed (or plain, before the roller comes). */
const CLOTH: Rect = { x: 162, y: 130, w: 370, h: 196 };
const printedSvg = (f: Fabric): string => {
  const { defs, layers } = fabricPaint(f, { scale: 3.4 });
  return svg(`0 0 ${CLOTH.w} ${CLOTH.h}`, defs + layers.map((fill) => rect(0, 0, CLOTH.w, CLOTH.h - 5, 14, fill)).join(''));
};

const fadeOut = async (ctx: ActivityCtx, nodes: HTMLElement[]): Promise<void> => {
  await Promise.all(nodes.map((n) => animate(n, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, ctx.scope)));
  for (const n of nodes) n.remove();
};

/** Stamp the row, one place after another. The wrong stamp tilts and rests until the place is filled. */
function stampRow(ctx: ActivityCtx, order: readonly number[], from: number, stamps: readonly [Stamp, Stamp], cloth: DyeColor): Promise<HTMLElement[]> {
  return new Promise((resolve) => {
    const { root } = ctx;
    const s = ctx.scope.child();
    const marks: HTMLElement[] = [];
    const seen = stamps.map((x): Stamp => ({ ...x, color: showsOn(x.color, cloth) }));
    const put = (i: number, quick: boolean): void => {
      const c = spotAt(i);
      const m = box(root, { x: c.x - 21, y: c.y - 21, w: 42, h: 42 }, 'studio-mark', markSvg(seen[order[i]]));
      marks.push(m);
      if (!quick) void popIn(m, ctx.scope, 320);
    };
    for (let i = 0; i < from; i += 1) put(i, true);
    const ring = box(root, { x: 0, y: 0, w: 48, h: 48 }, 'studio-next', spotSvg());
    // At the gentlest level a pale print shows what comes next.
    const ghost = box(root, { x: 0, y: 0, w: 42, h: 42 }, 'studio-ghost');
    const buttons = row(PLAY, 2, 104, 44, 252).map((r, k) => {
      const b = choice(root, r, false, 'rh-tile studio-pot', stampSvg(seen[k], cloth));
      b.dataset.stamp = String(k);
      return b;
    });
    let at = from;
    let misses = 0;
    let busy = -Infinity;
    const aimNext = (): void => {
      const c = spotAt(at);
      ring.style.left = U(c.x - 24);
      ring.style.top = U(c.y - 24);
      ghost.style.left = U(c.x - 21);
      ghost.style.top = U(c.y - 21);
      ghost.innerHTML = ctx.level === 1 ? markSvg(seen[order[at]]) : '';
      buttons.forEach((b, k) => {
        b.dataset.correct = k === order[at] ? 'true' : 'false';
        b.classList.remove('is-wrong', 'is-hint');
        b.removeAttribute('aria-disabled');
      });
      ctx.focus({ x: c.x, y: c.y });
    };
    const stamp = (): void => {
      if (at >= SPOTS || !s.alive) return;
      const k = order[at];
      const b = buttons[k];
      const c = spotAt(at);
      const home = ctx.centreOf(b);
      busy = performance.now();
      audio.sfx('seat');
      // A copy of the stamp goes up to the cloth and leaves its mark.
      const tool = sprite(stampSvg(seen[k], cloth), 66, 66, 0.5, 0.6);
      tool.classList.add('studio-carry');
      root.append(tool);
      const t = (x: number, y: number, z: number): string => `translate(${U(x)}, ${U(y)}) scale(${z})`;
      const i = at;
      void animate(tool, motion.reduced ? [{ transform: t(c.x, c.y - 14, 1), opacity: 0 }, { transform: t(c.x, c.y - 14, 1), opacity: 1 }] : [{ transform: t(home.x, home.y, 1.2), opacity: 1 }, { transform: t(c.x, c.y - 14, 0.9), opacity: 1 }], { duration: 340, easing: EASE_OUT }, ctx.scope).then(() => {
        put(i, false);
        ctx.sparkles(c, 2);
        void animate(tool, [{ opacity: 1 }, { opacity: 0 }], { duration: 220 }, ctx.scope).then(() => tool.remove());
      });
      at += 1;
      misses = 0;
      progressed(ctx);
      if (at < SPOTS) {
        aimNext();
        return;
      }
      s.dispose();
      for (const x of [ring, ghost]) x.remove();
      for (const x of buttons) x.dataset.used = 'true';
      void ctx.scope.wait(900).then(async () => {
        await fadeOut(ctx, buttons);
        resolve(marks);
      });
    };
    aimNext();
    const ladder = helpLadder(ctx, s, { next: () => (at < SPOTS ? { el: buttons[order[at]], run: stamp } : null) });
    const tapped = (k: number, early: boolean): void => {
      if (at >= SPOTS || buttons[k].classList.contains('is-wrong')) return;
      ladder.touch();
      if (performance.now() - busy < 150) return;
      if (k === order[at]) {
        stamp();
        return;
      }
      if (early) return;
      misses += 1;
      audio.sfx('wobble');
      const mark = at;
      void wobble(buttons[k], s).then(() => {
        if (at === mark) buttons[k].classList.add('is-wrong');
      });
      if (misses >= 2 || ctx.level === 1) {
        if (misses >= 2) ctx.markAssisted();
        ctx.hintAt(buttons[order[at]]);
      }
    };
    buttons.forEach((b, k) => onTap(b, () => tapped(k, false), s));
    for (const e of goLive(ctx, s, buttons)) tapped(buttons.indexOf(e.el as HTMLButtonElement), true);
  });
}

const def: ActivityDef = {
  id: 'print-shop',
  track: 'p1',
  kind: 'delight',
  favourite: true,

  async run(ctx): Promise<ActivityOutcome> {
    const { root, scope, rng } = ctx;
    openStudio(ctx);
    const tray = stampTray(rng);
    const inks = firstInks(rng);
    let shapes: [StampShape, StampShape] = [tray[0], tray[1]];
    let colors: [DyeColor, DyeColor] = [inks.a, inks.b];
    let cloth: DyeColor = inks.cloth;
    let rule: Rule = 'AB';
    const stamps = (): [Stamp, Stamp] => [{ shape: shapes[0], color: colors[0] }, { shape: shapes[1], color: colors[1] }];
    /** The stamps as they show on this cloth. */
    const seen = (): [Stamp, Stamp] => stamps().map((x) => ({ ...x, color: showsOn(x.color, cloth) })) as [Stamp, Stamp];
    let made: Fabric = fabric(cloth);
    let outfit: Outfit = state.progress.creations.wardrobe.outfit;
    /** What the cloth became. */
    let sewn: OutfitSlot = 'cape';

    const steps: Step[] = [
      {
        id: 'stamps',
        caption: 'print_shop_stamps',
        icon: STEP_PICTURES.stamps(),
        async run() {
          const places = row(PLAY, 2, 96, 40, 128);
          const empty = places.map((r) => box(root, r, 'studio-place', svg('0 0 96 96', rect(4, 4, 88, 88, 26, '#ffffff', { opacity: 0.6 }))));
          const cards = row(PLAY, 4, 88, 20, 254).map((r, i) => choice(root, r, true, 'rh-tile studio-pot studio-taken', stampSvg({ shape: tray[i], color: 'purple' })));
          const picked: StampShape[] = [];
          await tapEach(ctx, cards, 2, async (b, n) => {
            picked.push(tray[cards.indexOf(b)]);
            const a = ctx.centreOf(b);
            const to = places[n - 1];
            audio.sfx('pick');
            progressed(ctx);
            await animate(b, [{ transform: 'translate(0, 0)' }, { transform: `translate(${U(to.x + 48 - a.x)}, ${U(to.y + 48 - a.y)})` }], { duration: motion.reduced ? 160 : 420, easing: EASE }, scope);
          });
          shapes = [picked[0] ?? tray[0], picked[1] ?? tray[1]];
          await scope.wait(250);
          await fadeOut(ctx, [...cards, ...empty]);
        },
      },
      {
        id: 'ink',
        caption: 'print_shop_ink',
        icon: STEP_PICTURES.paint(),
        async run() {
          // The done button comes where the strip of steps is, so the strip steps aside.
          const strip = root.querySelector('.act-steps');
          const fade = (from: number, to: number): void => {
            if (strip) void animate(strip, [{ opacity: from }, { opacity: to }], { duration: 320 }, scope);
          };
          fade(1, 0);
          const shift = mx(ctx, { x: 134, y: 0, w: 229, h: 0 }).x - 134;
          const at = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });
          const moved = (r: Rect): Rect => ({ ...r, x: r.x + shift });
          const cr = at(142, 122, 216, 112);
          const ar = at(142, 260, 98, 104);
          const br = at(258, 260, 98, 104);
          const sheet = box(root, moved(cr));
          const one = box(root, moved(ar));
          const two = box(root, moved(br));
          const draw = (): void => {
            const [a, b] = seen();
            const line = Array.from({ length: 4 }, (_, i) => markSvg([a, b][i % 2]));
            sheet.innerHTML = clothSvg(cr.w, cr.h, cloth) + line.map((m, i) => `<div class="studio-try" style="left:${U(14 + i * 48)};top:${U(32)}">${m}</div>`).join('');
            one.innerHTML = stampSvg(a, cloth);
            two.innerHTML = stampSvg(b, cloth);
          };
          draw();
          for (const n of [sheet, one, two]) void popIn(n, scope);
          const part = (id: string, r: Rect, apply: (c: DyeColor) => void) => ({
            id,
            region: r,
            spot: { x: r.x + r.w / 2, y: r.y + r.h / 2 },
            hits: [r],
            apply(c: DyeColor) {
              apply(c);
              draw();
            },
          });
          await dressTable<DyeColor>(ctx, {
            shelf: paintShelf(rng),
            art: dyeSvg,
            parts: [
              part('first', ar, (c) => (colors = [c, colors[1]])),
              part('second', br, (c) => (colors = [colors[0], c])),
              part('cloth', cr, (c) => (cloth = c)),
            ],
          });
          await fadeOut(ctx, [sheet, one, two]);
          fade(0, 1);
        },
      },
      {
        id: 'rule',
        caption: 'print_shop_rule',
        icon: STEP_PICTURES.row(),
        async run() {
          const rules = rulesFor(ctx.level, rng);
          const cards = row(PLAY, rules.length, 126, 18, 150, 118).map((r, i) => {
            const b = choice(root, r, true, 'rh-tile studio-card', ruleCardSvg(RULES[rules[i]], seen(), cloth));
            b.dataset.value = rules[i];
            return b;
          });
          const i = await pickAny(ctx, cards, { settleMs: 1100, onPick: () => audio.sfx('pick') });
          rule = rules[Math.max(0, i)];
          for (const c of cards) c.dataset.used = 'true';
          await fadeOut(ctx, cards);
        },
      },
      {
        id: 'next',
        caption: 'print_shop_next',
        icon: STEP_PICTURES.stamps(),
        async run() {
          const strip = box(root, TABLE, '', clothSvg(TABLE.w, TABLE.h, cloth));
          void popIn(strip, scope);
          const marks = await stampRow(ctx, rowFor(rule), SPOTS - blanksFor(ctx.level, rule), stamps(), cloth);
          await fadeOut(ctx, [strip, ...marks]);
        },
      },
      {
        id: 'roll',
        caption: 'print_shop_roll',
        icon: STEP_PICTURES.roll(),
        async run() {
          made = { ...fabric(cloth), print: makePrint(seen(), rule, rng) };
          const under = box(root, CLOTH, '', clothSvg(CLOTH.w, CLOTH.h, cloth));
          // The print lies ready in four lengths; each push of the roller brings the next one out.
          const N = 4;
          const w = CLOTH.w / N;
          const lengths = Array.from({ length: N }, (_, i) => {
            const d = box(root, { x: CLOTH.x + i * w, y: CLOTH.y, w: w + 0.5, h: CLOTH.h }, 'studio-length', `<div style="left:${U(-i * w)};width:${U(CLOTH.w)};height:${U(CLOTH.h)}">${printedSvg(made)}</div>`);
            d.style.opacity = '0';
            return d;
          });
          const roller = sprite(rollerSvg(colors[0]), 96, 160, 0.5, 0.72);
          const spot = (i: number): string => `translate(${U(CLOTH.x + i * w)}, ${U(CLOTH.y + 88)})`;
          const rolled = smooth(scope, 0.15, (p) => (roller.style.transform = spot(p)));
          root.append(roller);
          const button = tapButton(root, { x: CLOTH.x, y: CLOTH.y, w: CLOTH.w, h: CLOTH.h }, 'tool', 'studio-tool');
          let count = 0;
          const handy: Handy = {
            el: button,
            total: N,
            get count() {
              return count;
            },
            step(_at, dragged) {
              if (count >= N) return false;
              const i = count;
              count += 1;
              progressed(ctx);
              button.dataset.count = String(count);
              if (count >= N) button.dataset.done = 'true';
              audio.sfx('sand');
              rolled.to(count, dragged ? FINGER_SETTLE : 480);
              void animate(lengths[i], [{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: 80 }, scope);
              return true;
            },
            hold() {},
            at: () => ({ x: CLOTH.x + (count + 0.5) * w, y: CLOTH.y + 110 }),
            show: (p) => rolled.to(Math.max(0.15, p), FINGER_SETTLE),
            stride: w * 0.7,
            way: [{ x: 60, y: 0 }, { x: 0, y: 0 }, { x: 60, y: 0 }],
          };
          await workAll(ctx, [handy]);
          ctx.keep({ prints: [made] });
          button.remove();
          void animate(roller, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, scope).then(() => roller.remove());
          ctx.sparkles({ x: 347, y: 220 }, 8);
          audio.sfx('sparkle');
          await scope.wait(1100);
          await fadeOut(ctx, [under, ...lengths]);
        },
      },
      {
        id: 'make',
        caption: 'print_shop_make',
        icon: STEP_PICTURES.shape(),
        async run() {
          const things = makings(rng, ctx.supplies(MAKE_SHELF));
          const cards = row(PLAY, things.length, 126, 18, 144, 130).map((r, i) => choice(root, r, true, 'rh-tile studio-card', garmentSvg(things[i][0], piece(things[i][1], made))));
          const i = Math.max(0, await pickAny(ctx, cards, { settleMs: 1100, onPick: () => audio.sfx('pick') }));
          for (const c of cards) c.dataset.used = 'true';
          await fadeOut(ctx, cards);
          const [slot, style] = things[i];
          sewn = slot;
          outfit = { ...outfit, ...(slot === 'cape' ? { saddle: null } : slot === 'saddle' ? { cape: null } : {}), [slot]: piece(style, made, outfit[slot]?.trim ?? NO_TRIM) };
        },
      },
    ];
    if (ctx.level >= 4) {
      steps.push({
        id: 'edge',
        caption: 'outfit_trim',
        icon: STEP_PICTURES.trim(),
        async run() {
          const p = outfit[sewn];
          if (p) outfit = { ...outfit, [sewn]: await edges(ctx, sewn, p, outfit) };
        },
      });
    }
    await project(ctx, steps, {
      draft: {
        save: () => ({ stamps: stamps(), cloth, rule, made, outfit, sewn }),
        load(data, done) {
          const d = (data ?? {}) as { stamps?: unknown; cloth?: unknown; rule?: unknown; made?: unknown; outfit?: unknown; sewn?: unknown };
          const f = safeFabric({ color: d.cloth, print: { unit: d.stamps } });
          if (f?.print?.unit.length !== 2 || !Object.hasOwn(RULES, String(d.rule))) return false;
          const [a, b] = f.print.unit;
          shapes = [a.shape, b.shape];
          colors = [a.color, b.color];
          cloth = f.color;
          rule = d.rule as Rule;
          made = safeFabric(d.made) ?? made;
          if (done > 5) {
            outfit = safeOutfit(d.outfit);
            sewn = OUTFIT_SLOTS.find((x) => x === d.sewn) ?? sewn;
          }
          return true;
        },
      },
    });

    const creations = { outfit, saveLook: true, prints: [made] };
    ctx.keep(creations);
    ctx.caption('outfit_show_unicorn');
    await parade(ctx, outfit);
    return { creations };
  },
};

export default def;

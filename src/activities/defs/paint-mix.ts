/**
 * Paint mixing (player one track, learning): two paints make a new one.
 *   guess   red and yellow stand side by side: what will they make? Any guess is fine
 *   mix     pour both pots, stir, and see
 *   find    now a colour is wanted and one paint is given: which other one makes it?
 *           (a wrong pot shows what it would make instead; help as everywhere)
 *   dip     dip a cape or a scarf in the new colours
 *   edge    from level 4: a pretty edge for it
 * Then the unicorn wears it. The rounds are planned in studio-plan.ts (unit tested):
 * the paint just seen is always one of the choices, so what she saw helps.
 */
import { dyeSvg, garmentSvg, mixDyes } from '../../art';
import { audio } from '../../audio';
import { animate, EASE, EASE_OUT, motion } from '../../core/anim';
import { fabric, NO_TRIM, piece } from '../../core/creations';
import { el, sprite, U } from '../../core/dom';
import { onDrag, onTap } from '../../core/input';
import { nearestBox } from '../gesture';
import type { DyeColor, OutfitSlot, Piece } from '../../core/types';
import { ms } from '../../core/time';
import { state } from '../../state';
import { bounce, popIn } from '../../ui/fx';
import type { Rect } from '../../world/layout';
import { arrowSvg, bowlBackSvg, bowlFrontSvg, dropSvg, lineSvg, missingSvg, mixedDiscSvg, paintDiscSvg, plusSvg, potSvg, spoonSvg, STEP_PICTURES, thoughtSvg } from '../draw-studio';
import { makeRegion, tapButton, WAY_ROUND, workAll, type Handy } from '../hands';
import { box, choice, chooseOne, pickAny, PLAY, progressed, row, tapEach, type ActivityCtx, type ActivityDef, type ActivityOutcome, type Point } from '../kit';
import { openMaking, project, type Step } from '../project';
import { mx, openStudio, parade } from '../studio';
import { edges } from '../one-more';
import { dip, DIP_SHELF, DIPS, MIX_SHELF, planMix, type Mix, type MixId } from '../studio-plan';

const cap = (kind: 'is' | 'make', c: DyeColor): string => (c === 'aqua' ? `act_paint_mix_${kind}_aqua` : `paint_mix_${kind}_${c}`);

/* ---------- The sum of two paints: A + B -> C, above the bowl ---------- */

const POT = 86;
const TOP = 122;
const AT = { a: { x: 150, y: TOP, w: POT, h: POT }, b: { x: 272, y: TOP, w: POT, h: POT }, cloud: { x: 420, y: TOP - 4, w: 118, h: 94 } } as const;
/** The bowl, in the lower middle, where the choices were. */
const BOWL_AT: Rect = { x: 247, y: 236, w: 200, h: 118 };

interface Sum {
  put(where: 'a' | 'b', c: DyeColor | null): HTMLElement;
  cloud(c: DyeColor | null, sure: boolean): HTMLElement | null;
  clear(): void;
}
function layOut(ctx: ActivityCtx): Sum {
  const all: HTMLElement[] = [];
  const keep = <T extends HTMLElement>(n: T): T => {
    all.push(n);
    return n;
  };
  keep(box(ctx.root, { x: 241, y: TOP + 32, w: 26, h: 26 }, '', plusSvg()));
  keep(box(ctx.root, { x: 370, y: TOP + 32, w: 40, h: 27 }, '', arrowSvg()));
  keep(box(ctx.root, AT.cloud, '', thoughtSvg()));
  const pots: Partial<Record<'a' | 'b', HTMLElement>> = {};
  let blob: HTMLElement | null = null;
  return {
    put(where, c) {
      pots[where]?.remove();
      const p = keep(box(ctx.root, AT[where], 'studio-pot-stand', c ? potSvg(c) : missingSvg()));
      pots[where] = p;
      return p;
    },
    cloud(c, sure) {
      blob?.remove();
      blob = null;
      if (!c) return null;
      const s = sure ? 60 : 44;
      blob = keep(box(ctx.root, { x: AT.cloud.x + 61 - s / 2, y: AT.cloud.y + 48 - s / 2, w: s, h: s }, 'studio-blob', dyeSvg(c)));
      blob.dataset.color = c;
      void popIn(blob, ctx.scope);
      return blob;
    },
    clear() {
      for (const n of all) n.remove();
    },
  };
}

/* ---------- The bowl ---------- */

interface Bowl {
  el: HTMLElement;
  /** What lies in the bowl: one paint, or two side by side. */
  hold(a: DyeColor, b: DyeColor | null): void;
  /** Stir until it is one colour. */
  stir(makes: DyeColor, turns: number): Promise<void>;
  remove(): Promise<void>;
}
function makeBowl(ctx: ActivityCtx): Bowl {
  const { root, scope } = ctx;
  const k = BOWL_AT.w / 220;
  const bowl = el('div', { class: 'studio-bowl' });
  bowl.style.left = U(BOWL_AT.x);
  bowl.style.top = U(BOWL_AT.y);
  bowl.style.width = U(BOWL_AT.w);
  bowl.style.height = U(BOWL_AT.h);
  const layer = (r: Rect, cls: string, markup = ''): HTMLElement => {
    const d = el('div', { class: cls });
    d.style.left = U(r.x * k);
    d.style.top = U(r.y * k);
    d.style.width = U(r.w * k);
    d.style.height = U(r.h * k);
    d.innerHTML = markup;
    bowl.append(d);
    return d;
  };
  layer({ x: 0, y: 0, w: 220, h: 130 }, '', bowlBackSvg());
  // A round disc of paint, squashed flat: turning it inside looks like stirring.
  const flat = layer({ x: 18, y: 10, w: 184, h: 184 }, 'studio-flat');
  flat.style.transformOrigin = '50% 0';
  flat.style.transform = 'scaleY(0.27)';
  const two = el('div', { class: 'studio-disc' });
  const one = el('div', { class: 'studio-disc' });
  one.style.opacity = '0';
  flat.append(two, one);
  const spoonHold = layer({ x: 0, y: 0, w: 220, h: 130 }, 'studio-spoon');
  const spoon = sprite(spoonSvg(), 40 * k, 120 * k, 0.5, 0.92);
  spoonHold.append(spoon);
  spoonHold.style.opacity = '0';
  layer({ x: 0, y: 0, w: 220, h: 130 }, '', bowlFrontSvg());
  root.append(bowl);
  void popIn(bowl, scope);

  const spoonAt = (deg: number): string => {
    const a = (deg * Math.PI) / 180;
    return `translate(${U((110 + 56 * Math.cos(a)) * k)}, ${U((44 + 13 * Math.sin(a)) * k)}) rotate(${(12 * Math.cos(a)).toFixed(1)}deg)`;
  };

  return {
    el: bowl,
    hold(a, b) {
      two.innerHTML = paintDiscSvg(a, b);
      two.style.opacity = '1';
      void animate(two, [{ opacity: 0.3 }, { opacity: 1 }], { duration: 360 }, scope);
    },
    async stir(makes, turns) {
      one.innerHTML = mixedDiscSvg(makes);
      spoon.style.transform = spoonAt(200);
      void animate(spoonHold, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 }, scope);
      const button = tapButton(root, { x: BOWL_AT.x, y: BOWL_AT.y, w: BOWL_AT.w, h: BOWL_AT.h }, 'tool', 'studio-tool');
      let count = 0;
      let angle = 200;
      const handy: Handy = {
        el: button,
        total: turns,
        get count() {
          return count;
        },
        step() {
          if (count >= turns) return false;
          count += 1;
          progressed(ctx);
          button.dataset.count = String(count);
          audio.sfx('splash', { gain: 0.55 });
          const from = angle;
          angle += 200;
          const frames = [0, 0.25, 0.5, 0.75, 1].map((t) => ({ transform: spoonAt(from + (angle - from) * t) }));
          const turn = [0, 0.5, 1].map((t) => ({ transform: `rotate(${(from + (angle - from) * t).toFixed(0)}deg)` }));
          if (motion.reduced) spoon.style.transform = spoonAt(angle);
          else {
            void animate(spoon, frames, { duration: 520, easing: EASE }, scope);
            void animate(two, turn, { duration: 520, easing: EASE }, scope);
            void animate(one, turn, { duration: 520, easing: EASE }, scope);
          }
          // The two paints are still two at first; the new colour comes with the last turns.
          const was = Number(one.dataset.shown ?? 0);
          const now = (count / turns) ** 1.6;
          one.dataset.shown = String(now);
          void animate(one.firstElementChild as Element, [{ opacity: was }, { opacity: now }], { duration: 480 }, scope);
          one.style.opacity = '1';
          if (count >= turns) button.dataset.done = 'true';
          return true;
        },
        hold() {},
        at: () => ({ x: BOWL_AT.x + BOWL_AT.w / 2 + 30, y: BOWL_AT.y + 40 }),
        // Any way round, or to and fro: about half a round is a turn of the spoon.
        stride: 90,
        way: WAY_ROUND,
      };
      (one.firstElementChild as HTMLElement).style.opacity = '0';
      await workAll(ctx, [handy]);
      button.remove();
      void animate(spoonHold, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, scope);
    },
    async remove() {
      await animate(bowl, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, scope);
      bowl.remove();
    },
  };
}

/** A pot tips over the bowl and a drop of its paint falls in. The pot goes back to its place. */
async function pour(ctx: ActivityCtx, pot: HTMLElement, c: DyeColor, side: -1 | 1): Promise<void> {
  const { scope, root } = ctx;
  const at = ctx.centreOf(pot);
  const to = { x: BOWL_AT.x + BOWL_AT.w / 2 + side * 62, y: BOWL_AT.y - 34 };
  const drop = sprite(dropSvg(c), 34, 34, 0.5, 0.5);
  drop.style.opacity = '0';
  const go = `translate(${U(to.x - at.x)}, ${U(to.y - at.y)}) rotate(${side * -50}deg) scale(0.8)`;
  pot.style.zIndex = '4';
  if (motion.reduced) await scope.wait(200);
  else await animate(pot, [{ transform: 'translate(0, 0) rotate(0deg) scale(1)' }, { transform: go }], { duration: 460, easing: EASE }, scope);
  root.append(drop);
  audio.sfx('bubble');
  const x = BOWL_AT.x + BOWL_AT.w / 2 + side * 34;
  await animate(drop, [{ transform: `translate(${U(x)}, ${U(to.y + 18)}) scale(0.7)`, opacity: 1 }, { transform: `translate(${U(x)}, ${U(BOWL_AT.y + 32)}) scale(1)`, opacity: 1 }], { duration: 320, easing: 'ease-in' }, scope);
  drop.remove();
  if (!motion.reduced) void animate(pot, [{ transform: go }, { transform: 'translate(0, 0) rotate(0deg) scale(1)' }], { duration: 420, easing: EASE }, scope);
}

const def: ActivityDef = {
  id: 'paint-mix',
  track: 'p1',
  kind: 'learning',
  favourite: true,
  cozy: true,
  hasWrong: true,

  async run(ctx): Promise<ActivityOutcome> {
    const { root, scope, rng } = ctx;
    openStudio(ctx);
    const mixes = ctx.supplies(MIX_SHELF);
    const plan = planMix(ctx.draw<MixId>(mixes), ctx.level, rng, mixes);
    const dipJob = ctx.draw(ctx.supplies(DIP_SHELF));
    const [slot, style] = DIPS[dipJob] as readonly [OutfitSlot, string];
    const made: DyeColor[] = [];
    const spots = (n: number, size: number): Rect[] => row(PLAY, n, size, 30, 264);
    let sum = layOut(ctx);
    let bowl: Bowl | null = null;

    /** The new colour shows itself: in the cloud, in the words, with a moment to look. */
    const reveal = async (m: Mix): Promise<void> => {
      audio.sfx('right');
      const blob = sum.cloud(m.makes, true);
      if (blob) ctx.sparkles(ctx.centreOf(blob), 6);
      ctx.caption(cap('is', m.makes));
      made.push(m.makes);
      await scope.wait(1900);
      await bowl?.remove();
      bowl = null;
      sum.clear();
    };

    const steps: Step[] = [
      {
        id: 'guess',
        caption: 'paint_mix_guess',
        icon: thoughtSvg(),
        async run() {
          const { mix, options } = plan.guess;
          sum.put('a', mix.a);
          sum.put('b', mix.b);
          const cards = spots(options.length, 92).map((r, i) => {
            const b = choice(root, r, true, 'act-option rh-tile', dyeSvg(options[i]));
            b.dataset.value = options[i];
            return b;
          });
          await pickAny(ctx, cards, {
            settleMs: 1000,
            onPick(i) {
              audio.sfx('pop');
              sum.cloud(options[i], false);
            },
          });
          for (const c of cards) c.dataset.used = 'true';
          await Promise.all(cards.map((c) => animate(c, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, scope)));
          for (const c of cards) c.remove();
        },
      },
      {
        id: 'mix',
        caption: 'paint_mix_pour',
        icon: STEP_PICTURES.mix(),
        async run() {
          const { mix } = plan.guess;
          const b = (bowl = makeBowl(ctx));
          // The two pots become the things to tap.
          sum.put('a', null).remove();
          sum.put('b', null).remove();
          const pots = ([['a', mix.a, -1], ['b', mix.b, 1]] as const).map(([w, c, side]) => ({ el: choice(root, AT[w], true, 'studio-pot studio-taken', potSvg(c)), c, side }));
          const poured: DyeColor[] = [];
          await tapEach(ctx, pots.map((p) => p.el), 2, async (t) => {
            const p = pots.find((x) => x.el === t);
            if (!p) return;
            await pour(ctx, p.el, p.c, p.side);
            poured.push(p.c);
            b.hold(poured[0], poured[1] ?? null);
            progressed(ctx);
          });
          await scope.wait(300);
          ctx.caption('paint_mix_stir');
          await b.stir(mix.makes, 5);
          await reveal(mix);
          for (const p of pots) p.el.remove();
        },
      },
      ...plan.makes.map((round, k): Step => ({
        id: `find-${k + 1}`,
        caption: cap('make', round.mix.makes),
        icon: dyeSvg(round.mix.makes),
        async run() {
          sum = layOut(ctx);
          sum.put('a', round.given);
          const missing = sum.put('b', null);
          sum.cloud(round.mix.makes, true);
          const pots = spots(round.options.length, 96).map((r, i) => {
            const c = round.options[i];
            const b = choice(root, r, c === round.answer, 'studio-pot rh-tile', potSvg(c));
            b.dataset.value = c;
            return { el: b, c };
          });
          // A pot that does not make it shows what it does make: something to learn from, not a mistake.
          for (const p of pots) {
            if (p.c === round.answer) continue;
            onTap(p.el, () => {
              if (p.el.dataset.shown === 'true' || p.el.classList.contains('is-wrong')) return;
              p.el.dataset.shown = 'true';
              const c = ctx.centreOf(p.el);
              const puff = sprite(dyeSvg(mixDyes(round.given, p.c)), 54, 54, 0.5, 0.5);
              puff.classList.add('studio-carry');
              root.append(puff);
              const t = (y: number, s: number): string => `translate(${U(c.x)}, ${U(y)}) scale(${motion.reduced ? 1 : s})`;
              void animate(puff, [{ transform: t(c.y - 20, 0.4), opacity: 0 }, { transform: t(c.y - 62, 1), opacity: 1, offset: 0.25 }, { transform: t(c.y - 62, 1), opacity: 1, offset: 0.8 }, { transform: t(c.y - 72, 0.9), opacity: 0 }], { duration: 1900, easing: EASE_OUT }, scope).then(() => puff.remove());
            }, scope);
          }
          await scope.wait(200);
          await chooseOne(ctx, pots.map((p) => ({ el: p.el, correct: p.c === round.answer })));
          for (const p of pots) p.el.dataset.used = 'true';
          await Promise.all(pots.map((p) => animate(p.el, [{ opacity: 1 }, { opacity: 0 }], { duration: 280 }, scope)));
          for (const p of pots) p.el.remove();
          missing.remove();
          const a = sum.put('a', round.given);
          const b = sum.put('b', round.answer);
          void popIn(b, scope);
          const bw = (bowl = makeBowl(ctx));
          await scope.wait(300);
          void pour(ctx, a, round.given, -1).then(() => bw.hold(round.given, null));
          await scope.wait(260);
          await pour(ctx, b, round.answer, 1);
          bw.hold(round.given, round.answer);
          ctx.caption('paint_mix_stir');
          await bw.stir(round.mix.makes, 3);
          await reveal(round.mix);
        },
      })),
      {
        id: 'dip',
        caption: 'paint_mix_dip',
        icon: STEP_PICTURES.dip(),
        async run() {
          const own = state.progress.creations.wardrobe.outfit[slot];
          cloth = piece(style, fabric('white', { accent: 'silver', texture: own?.fabric.texture }), own?.trim ?? NO_TRIM);
          // The done button comes on her own side, so the line and the pots keep to the other.
          const cx = mx(ctx, { x: 412, y: 0, w: 0, h: 0 }).x;
          const line = box(root, { x: cx - 145, y: 118, w: 290, h: 39 }, '', lineSvg());
          const hang: Rect = { x: cx - 70, y: 138, w: 140, h: 108 };
          const holder = box(root, hang, 'studio-wet');
          const inner = el('div', { class: 'studio-body' });
          holder.append(inner);
          const show = (): void => {
            inner.innerHTML = garmentSvg(slot, cloth);
          };
          show();
          void popIn(holder, scope);
          // The new paints, each in a pot of its own.
          const w = made.length > 2 ? 84 : 112;
          const gap = made.length > 2 ? 18 : 34;
          const vats = made.map((c, i): { el: HTMLButtonElement; c: DyeColor } => {
            const r = mx(ctx, { x: 554 - (made.length - i) * w - (made.length - 1 - i) * gap, y: 268, w, h: 96 });
            const b = makeRegion(root, r, 'studio-vat', potSvg(c));
            b.dataset.color = c;
            void popIn(b.firstElementChild as Element, scope);
            return { el: b, c };
          });
          let dips = 0;
          let moves = 0;
          const plunge = (v: { el: HTMLButtonElement; c: DyeColor }): void => {
            cloth = dip(cloth, v.c, dips);
            dips += 1;
            v.el.dataset.filled = 'true';
            progressed(ctx);
            audio.sfx('splash');
            const mine = (moves += 1);
            const to = ctx.centreOf(v.el);
            const down = `translate(${U(to.x - cx)}, ${U(62)}) scale(0.72)`;
            const up = 'translate(0, 0) scale(1)';
            if (motion.reduced) {
              show();
              return;
            }
            void animate(holder, [{ transform: up }, { transform: down }], { duration: 380, easing: EASE }, scope).then(() => {
              show();
              if (moves !== mine) return;
              ctx.sparkles({ x: to.x, y: to.y - 30 }, 4);
              void animate(holder, [{ transform: down }, { transform: up }], { duration: 460, easing: EASE_OUT }, scope).then(() => bounce(inner, scope, 0.4));
            });
          };
          const making = openMaking(ctx, {
            ready: () => dips > 0,
            next: () => (vats[0] ? { el: vats[0].el, run: () => plunge(vats[0]) } : null),
          });
          let lastAt = -Infinity;
          for (const v of vats)
            onTap(v.el, () => {
              making.touch();
              if (performance.now() - lastAt < ms(200)) return;
              lastAt = performance.now();
              plunge(v);
            }, making.scope);
          // The thing on the line may be pulled down into a pot as well.
          let began = false;
          onDrag(root, {
            onDown(ev) {
              began = !(ev.target instanceof Element && ev.target.closest('[data-tap]'));
            },
            onMove() {},
            onUp(ev) {
              if (!began || !ev) return;
              const boxes = vats.map((v) => v.el.getBoundingClientRect()).map((r) => ({ x: r.x, y: r.y, w: r.width, h: r.height }));
              const v = vats[nearestBox({ x: ev.clientX, y: ev.clientY }, boxes)];
              if (!v || performance.now() - lastAt < ms(200)) return;
              lastAt = performance.now();
              making.touch();
              plunge(v);
            },
          }, making.scope);
          await making.finished;
          moves += 1;
          for (const n of [line, holder, ...vats.map((v) => v.el)]) void animate(n, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, scope).then(() => n.remove());
        },
      },
    ];
    let cloth: Piece = piece(style, fabric(plan.guess.mix.makes));
    if (ctx.making >= 4) {
      steps.push({
        id: 'edge',
        caption: 'outfit_trim',
        icon: garmentSvg(slot, piece(style, fabric(plan.guess.mix.makes), { kind: 'lace', color: 'white' })),
        async run() {
          cloth = await edges(ctx, slot, cloth, slot === 'cape' ? { saddle: null } : {});
        },
      });
    }
    await project(ctx, steps);

    const outfit = { ...state.progress.creations.wardrobe.outfit, ...(slot === 'cape' ? { saddle: null } : {}), [slot]: cloth };
    const creations = { outfit, saveLook: true };
    ctx.keep(creations);
    ctx.caption('outfit_show_unicorn');
    await parade(ctx, outfit);
    return { creations };
  },
};

export default def;

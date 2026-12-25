/**
 * Royal add-up (player one track, learning: adding small numbers).
 * Two guests are coming to a party, each with an order: "2 + 1". The first
 * group is there already; tapping the basket adds the rest, one at a time.
 * Then the question, "How many in all?", with everything in view to count;
 * it is counted once together and carried to the guest. Then the party cake:
 * she puts treats on it, wherever she likes. She picks party shoes, and
 * everybody sits down to the cake she made.
 *
 * The hint: the teammate's sparkles land on the "?", then the things light up
 * one by one, each showing its count, and the right numeral glows.
 */
import { palette } from '../../art';
import { garmentSvg } from '../../art/wear';
import { audio } from '../../audio';
import { NUMBER_LINE_IDS } from '../../content/lines';
import { animate, EASE, motion } from '../../core/anim';
import { piece, randomFabric } from '../../core/creations';
import { el, U } from '../../core/dom';
import { onTap } from '../../core/input';
import { ms } from '../../core/time';
import { shelf } from '../../core/supplies';
import type { DyeColor, Piece, StickerKind } from '../../core/types';
import { sideOf, state } from '../../state';
import { bounce, popIn, press } from '../../ui/fx';
import { stickerSvg } from '../draw';
import { cushionSvg, JEWEL_TINTS, jewelSize, jewelSpots, jewelSvg, numeralTileSvg, type AddRound } from '../draw-lina-a';
import { basketSvg, CAKE, CAKE_SHELF, cakeArea, cakeSvg, FRIENDS, friendSvg, ICING_SHELF, partyTableSvg, standSvg, TEA_SHELF, treatSvg, type CakeShape, type TeaTheme } from '../draw-one';
import { carrySwatch, makeRegion, makeSwatch, tapButton, workAll } from '../hands';
import { box, choice, PLAY, progressed, row, stepAside, type ActivityCtx, type ActivityDef, type Point } from '../kit';
import { flyIn, makeAsk, pickOne, prance, sheet, unicorn, wearInCorner } from '../one';
import { planTeaStop } from '../plan-one';
import { freeSpot, type Pt } from '../place-free';
import { openMaking, project, type Step } from '../project';

const EQ = { y: 122, h: 48 };
const STAND = { w: 160, h: 100, y: 176, gap: 44 };
const TILE = { w: 96, h: 80, gap: 40, y: 286 };
const BASKET = { w: 124, h: 84, y: 281 };
/** Treats on the cake: how many before the done button comes, how many fit, and how big one is (cake units). */
const CAKE_LEAST = 4;
const CAKE_MOST = 16;
const CAKE_BIT = 32;
/** One thing counted every so often (design ms): the hint, and the count together after the answer. */
const COUNT_STEP = 460;
const TOPPINGS = shelf<StickerKind>('topping', [{ id: 'heart' }, { id: 'star' }, { id: 'flower', level: 2, trips: 2 }, { id: 'moon', level: 4, trips: 4 }]);
const payoffStep = (total: number): number => (total <= 4 ? 420 : total <= 7 ? 330 : 270);

const def: ActivityDef = {
  id: 'royal-add-up',
  track: 'p1',
  kind: 'learning',
  hasWrong: true,

  async run(ctx) {
    const { scope, rng } = ctx;
    const theme = ctx.draw<TeaTheme>(ctx.supplies(TEA_SHELF));
    const rounds = planTeaStop(ctx.curriculum, ctx.level, rng.fork('sums'));
    const friends = rng.sample(FRIENDS, 2);
    const scarves = rng.sample(['aqua', 'yellow', 'purple', 'red', 'blue'] as const, 2);
    const left = !ctx.actor || sideOf(ctx.actor) === 'left';
    const ask = makeAsk(ctx);
    const cx = PLAY.x + PLAY.w / 2;
    const thing = (g: 0 | 1): string => (theme === 'jewels' ? jewelSvg(g) : treatSvg(theme, g));
    const stand = (g: 0 | 1): string => (theme === 'jewels' ? cushionSvg(g) : standSvg(theme, g));
    const guestRect = { x: left ? 578 : 26, y: 132, w: 90, h: 108 };

    // The waiting player tosses in a petal of the same party: only a sparkle for the guest.
    ctx.onHelp((m) => {
      audio.sfx('chime2', { gain: 0.6 });
      void m.send(thing(m.n % 2 ? 1 : 0), { size: 32, to: { x: guestRect.x + 45, y: guestRect.y + 24 } });
    });

    const order = async (round: AddRound, i: number): Promise<void> => {
      const s = sheet(ctx);
      const guest = box(s.el, guestRect, 'one-guest', friendSvg(friends[i], scarves[i]));
      void bounce(guest, scope, 0.7);

      // The order in large type, each number in its group's colour. "= ?" comes with the question.
      const eq = box(s.el, { x: PLAY.x, y: EQ.y, w: PLAY.w, h: EQ.h }, 'lina-sum');
      eq.style.cssText += `;display:flex;align-items:center;justify-content:center;gap:${U(14)};font-weight:700;font-size:${U(46)};line-height:1;color:var(--ink);`;
      eq.dataset.sum = `${round.a}+${round.b}`;
      const part = (text: string, colour?: string): HTMLElement => {
        const t = el('span', {}, [text]);
        if (colour) t.style.color = colour;
        t.style.paddingBottom = U(6);
        return t;
      };
      const slot = el('span', { class: 'lina-sum-slot' });
      slot.style.cssText = `position:relative;display:grid;place-items:center;width:${U(60)};height:${U(48)};border-radius:${U(17)};background:${palette.goldSoft};box-shadow:0 ${U(4)} 0 #f1dca0;--r:${U(17)};`;
      const slotText = el('span', {}, ['?']);
      slotText.style.cssText = `padding-bottom:${U(6)};color:${palette.inkSoft};`;
      slot.append(slotText);
      const equals = part('=');
      equals.style.opacity = '0';
      slot.style.opacity = '0';
      eq.append(part(String(round.a), JEWEL_TINTS[0].ink), part('+'), part(String(round.b), JEWEL_TINTS[1].ink), equals, slot);

      // Two stands: the first is filled, the second shows where the rest will go.
      const things: HTMLElement[] = [];
      const standX = (g: number): number => (g === 0 ? cx - STAND.gap / 2 - STAND.w : cx + STAND.gap / 2);
      const standEls = ([0, 1] as const).map((g) => box(s.el, { x: standX(g), y: STAND.y, w: STAND.w, h: STAND.h }, 'lina-cushion', stand(g)));
      const put = (g: 0 | 1, count: number, k: number): HTMLElement => {
        const size = theme === 'jewels' ? jewelSize(count) : jewelSize(count) + 5;
        const p = jewelSpots(count)[k];
        const j = box(s.el, { x: standX(g) + p.x - size / 2, y: STAND.y + p.y - size / 2, w: size, h: size }, 'lina-jewel', thing(g));
        j.dataset.group = String(g);
        j.dataset.size = String(size);
        things.push(j);
        return j;
      };
      for (let k = 0; k < round.a; k += 1) put(0, round.a, k);
      const ghosts = jewelSpots(round.b).map((p) => {
        const size = jewelSize(round.b);
        return box(s.el, { x: standX(1) + p.x - size / 2, y: STAND.y + p.y - size / 2, w: size, h: size }, 'one-ghost', '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="15" fill="#ffffff" opacity="0.55"/><circle cx="20" cy="20" r="14.5" fill="none" stroke="#8d7fc0" stroke-width="2.6" stroke-dasharray="5 5" stroke-linecap="round" opacity="0.7"/></svg>');
      });

      // Tap the basket: one more lands on the second stand.
      const basket = tapButton(s.el, { x: cx - BASKET.w / 2, y: BASKET.y, w: BASKET.w, h: BASKET.h }, 'tool', 'one-basket', basketSvg(thing(1)));
      void popIn(basket, scope);
      await scope.wait(300);
      let added = 0;
      await workAll(ctx, [
        {
          el: basket,
          total: round.b,
          get count() {
            return added;
          },
          step() {
            if (added >= round.b) return false;
            const j = put(1, round.b, added);
            ghosts[added].style.opacity = '0';
            added += 1;
            const n = added;
            audio.sfx('pick', { step: n });
            void flyIn(ctx, j, { x: cx, y: BASKET.y + 24 }, 1, 420, 34).then(() => audio.sfx('count', { step: Math.min(5, n) }));
            if (ctx.level < 3) void countLabel(j, n);
            void bounce(basket.firstElementChild as Element, scope, 0.4);
            if (added >= round.b) basket.dataset.done = 'true';
            return true;
          },
          hold() {},
        },
      ]);
      void animate(basket, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, scope).then(() => basket.remove());
      for (const l of labels.splice(0)) void animate(l, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, scope).then(() => l.remove());

      // Now the question.
      ctx.caption('act_add_up');
      equals.style.opacity = '1';
      slot.style.opacity = '1';
      void popIn(slot, scope);
      const choices = row(PLAY, 3, TILE.w, TILE.gap, TILE.y, TILE.h).map((r, k) => {
        const n = round.choices[k];
        const b = choice(s.el, r, n === round.total, 'lina-numeral', numeralTileSvg(n));
        b.style.setProperty('--r', U(28));
        b.dataset.value = String(n);
        void popIn(b, scope);
        return { el: b, correct: n === round.total };
      });

      let done = false;
      let counted = 0;
      const countAlong = async (step: number, stop: () => boolean): Promise<void> => {
        // Carries on from where an earlier count stopped (a tap can end the hint's count midway).
        for (let k = counted; k < things.length && !stop() && scope.alive; k += 1) {
          const j = things[k];
          const ring = j.querySelector('.lina-jewel-ring');
          if (ring) void animate(ring, [{ opacity: 0 }, { opacity: 0.75 }], { duration: 300 }, scope);
          if (!motion.reduced) void animate(j, [{ transform: 'scale(1)' }, { transform: 'scale(1.18)', offset: 0.45 }, { transform: 'scale(1)' }], { duration: 420, easing: EASE, hold: false }, scope);
          void countLabel(j, k + 1);
          audio.sfx('count', { step: Math.min(k + 1, 5) });
          const id = NUMBER_LINE_IDS[k];
          if (id) void audio.say(id);
          counted = k + 1;
          await scope.wait(step);
        }
      };
      const help: ActivityCtx = {
        ...ctx,
        hintAt(target) {
          // The teammate's sparkles fly to the question, the things are counted, then the answer glows.
          ctx.hintAt(slot);
          void (async () => {
            await scope.wait(800);
            await countAlong(COUNT_STEP, () => done);
            slot.classList.remove('is-hint');
            if (done || !scope.alive) return;
            audio.sfx('glow');
            target.classList.add('is-hint');
          })();
        },
      };
      await ask(choices, { help });
      done = true;
      slot.classList.remove('is-hint');
      if (counted < things.length) await countAlong(payoffStep(things.length), () => false);
      slotText.textContent = String(round.total);
      slotText.style.color = 'var(--ink)';
      void popIn(slotText, scope, 360);
      await scope.wait(620);

      // Served: it all goes over to the guest, who hops for it.
      const to = { x: guestRect.x + 45, y: guestRect.y + 74 };
      audio.sfx('flump');
      const all = [...standEls, ...things];
      await Promise.all(
        all.map((node) => {
          const c = ctx.centreOf(node);
          return animate(node, [{ transform: 'translate(0, 0) scale(1)', opacity: 1 }, { opacity: 1, offset: 0.7 }, { transform: motion.reduced ? 'none' : `translate(${U(to.x - c.x)}, ${U(to.y - c.y)}) scale(0.35)`, opacity: 0 }], { duration: 560, easing: EASE }, scope);
        }),
      );
      audio.sfx('sparkle');
      ctx.sparkles({ x: to.x, y: to.y - 40 }, 5);
      await bounce(guest, scope, 1.3);
      await scope.wait(200);
      await s.leave();
    };

    /** The number a thing got when it was counted, drawn on it. */
    const labels: HTMLElement[] = [];
    const countLabel = (j: HTMLElement, n: number): Promise<void> => {
      const size = parseFloat(j.dataset.size ?? '30');
      const label = el('span', { class: 'lina-jewel-count' }, [String(n)]);
      label.style.cssText = `position:absolute;inset:0;display:grid;place-items:center;padding-bottom:${U(size * 0.12)};font-weight:700;font-size:${U(Math.round(size * 0.56))};line-height:1;color:var(--ink);pointer-events:none;`;
      j.append(label);
      labels.push(label);
      return popIn(label, scope, 300);
    };

    let shoes: Piece = piece('boots', randomFabric(rng));
    const steps: Step[] = rounds.map((round, i) => ({
      id: `order-${i + 1}`,
      caption: 'royal_add_more',
      icon: friendSvg(friends[i], scarves[i]),
      run: () => order(round, i),
    }));
    /* The cake: what the guests counted, and two more things to put on it, anywhere. */
    let icing: DyeColor = rng.pick(ctx.supplies(ICING_SHELF));
    let cakeShape: CakeShape = ctx.making < 4 ? rng.pick(ctx.supplies(CAKE_SHELF)) : 'two';
    const toppings = [thing(0), thing(1), ...rng.sample(ctx.supplies(TOPPINGS), 2).map(stickerSvg)];
    /** What is on it, in the cake's own units. */
    const onCake: Array<{ at: Pt; what: number }> = [];
    const cakeWithTreats = (): string => {
      const S = CAKE_BIT;
      const bits = onCake.map(({ at: [x, y], what }) => toppings[what].replace('<svg', `<svg x="${(x - S / 2).toFixed(1)}" y="${(y - S / 2).toFixed(1)}" width="${S}" height="${S}" overflow="visible"`)).join('');
      return cakeSvg(icing, cakeShape).replace(/<\/svg>$/, `${bits}</svg>`);
    };
    if (ctx.making >= 4) {
      // Which cake shall it be? Three, each another shape and another colour.
      const shapes = rng.sample(ctx.supplies(CAKE_SHELF), 3);
      const icings = rng.sample(ctx.supplies(ICING_SHELF), 3);
      steps.push({
        id: 'which',
        caption: 'act_royal_add_up_cake',
        icon: cakeSvg(icings[1], shapes[1]),
        async run() {
          const s = sheet(ctx);
          const show = box(s.el, { x: 347 - 100, y: 118, w: 200, h: 128 }, '', cakeSvg(icings[0], shapes[0]));
          const pick = (i: number): void => {
            [icing, cakeShape] = [icings[i], shapes[i]];
            show.innerHTML = cakeSvg(icing, cakeShape);
          };
          const picked = pickOne(ctx, s.el, row(PLAY, 3, 112, 34, 258, 100), shapes.map((shape, i) => cakeSvg(icings[i], shape)), (i) => {
            pick(i);
            void popIn(show, scope);
            ctx.sparkles({ x: 347, y: 170 }, 5);
          });
          s.el.querySelectorAll('button').forEach((b, i) => ctx.somethingNew(CAKE_SHELF, shapes[i], b));
          pick(await picked);
          await s.leave();
        },
      });
    }
    steps.push({
      id: 'cake',
      caption: 'royal_add_cake',
      icon: cakeSvg(icing),
      async run() {
        const s = sheet(ctx);
        const r = { x: 347 - 117, y: 116, w: 234, h: 149.8 };
        const cake = box(s.el, r, 'one-cake', cakeSvg(icing, cakeShape));
        void popIn(cake, scope);
        const x0 = left ? 142 : 160;
        const swatches = toppings.map((t, i) => makeSwatch(s.el, { x: x0 + i * 98, y: 284, w: 80, h: 80 }, t));
        let hand = 0;
        /** Until she picks one herself, the next treat comes by itself: a cake with a bit of everything. */
        let chosen = false;
        const pick = (i: number): void => {
          hand = i;
          swatches.forEach((b, k) => (b.dataset.picked = String(k === i)));
        };
        pick(0);
        const region = makeRegion(s.el, r, 'one-cake-top');
        const k = CAKE.w / r.w;
        const put = (at: Point): void => {
          const spot = freeSpot([(at.x - r.x) * k, (at.y - r.y) * k], onCake.map((o) => o.at), cakeArea(cakeShape), CAKE_BIT * 0.8);
          if (onCake.length >= CAKE_MOST) onCake.shift();
          onCake.push({ at: spot, what: hand });
          cake.innerHTML = cakeWithTreats();
          const n = onCake.length;
          if (n >= CAKE_LEAST) region.dataset.filled = 'true';
          audio.sfx('fit', { step: (n % 5) + 1 });
          progressed(ctx);
          ctx.sparkles({ x: r.x + spot[0] / k, y: r.y + spot[1] / k }, 3);
          if (!chosen) pick((hand + 1) % toppings.length);
        };
        /** Somewhere nice for the hand to put one. */
        const somewhere = (): Point => ({ x: r.x + r.w * [0.5, 0.32, 0.68, 0.42, 0.6][onCake.length % 5], y: r.y + r.h * [0.3, 0.42, 0.42, 0.7, 0.7][onCake.length % 5] });
        const making = openMaking(ctx, {
          ready: () => onCake.length >= CAKE_LEAST,
          next: () => (onCake.length >= CAKE_LEAST ? null : { el: region, at: somewhere(), run: () => put(somewhere()), rest: CAKE_LEAST - onCake.length }),
          maxMs: 45000,
          doneAt: { x: left ? 66 : 628, y: 184 },
        });
        const stepStrip = ctx.root.querySelector('.act-steps');
        if (stepStrip) void animate(stepStrip, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, scope);
        let last = -Infinity;
        onTap(region, (ev) => {
          const now = performance.now();
          if (now - last < ms(140)) return;
          last = now;
          const o = ctx.root.getBoundingClientRect();
          const u = o.width / 694 || 1;
          put(ev.clientX || ev.clientY ? { x: (ev.clientX - o.left) / u, y: (ev.clientY - o.top) / u } : somewhere());
          making.touch();
        }, making.scope);
        swatches.forEach((b, i) =>
          carrySwatch(ctx, making.scope, b, {
            art: () => b.firstElementChild?.innerHTML ?? '',
            take() {
              chosen = true;
              pick(i);
              audio.sfx('tap');
              void press(b, making.scope);
              making.touch();
            },
            target: () => r,
            drop(at) {
              put(at);
              making.touch();
            },
          }),
        );
        ctx.focus(cake);
        await making.finished;
        await s.leave();
        if (stepStrip) void animate(stepStrip, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 }, scope);
      },
    });

    const options: Piece[] = [];
    for (let n = 0; n < 40 && options.length < 3; n += 1) {
      const f = randomFabric(rng);
      const now = state.progress.creations.wardrobe.outfit.boots?.fabric;
      if (now && now.color === f.color && now.pattern === f.pattern) continue;
      if (options.some((o) => o.fabric.color === f.color || (n < 30 && o.fabric.pattern === f.pattern))) continue;
      options.push(piece(options.length === 1 ? 'slippers' : 'boots', f));
    }
    steps.push({
      id: 'shoes',
      caption: 'sound_gems_pick',
      icon: garmentSvg('boots', options[0] ?? shoes),
      async run() {
        const s = sheet(ctx);
        shoes = options[0] ?? shoes;
        // She tries them on herself: the small one in the corner steps aside meanwhile.
        void stepAside(ctx);
        const model = unicorn(ctx, s.el, 347, 264, 176, { boots: shoes });
        await pickOne(ctx, s.el, row(PLAY, options.length, 90, 48, PLAY.y + PLAY.h - 90), options.map((o) => garmentSvg('boots', o)), (i) => {
          shoes = options[i];
          model.wear({ boots: shoes });
          ctx.sparkles({ x: 347, y: 250 }, 4);
        });
        await s.leave();
      },
    });

    await project(ctx, steps);

    // The party: everybody at the table with what she put together.
    ctx.caption('sound_gems_wear');
    const party = sheet(ctx);
    rounds.forEach((_, i) => {
      const f = box(party.el, { x: i ? 478 : 288, y: 176, w: 76, h: 91 }, 'one-guest', friendSvg(friends[i], scarves[i]));
      scope.after(500 + i * 260, () => void bounce(f, scope, 0.9), 'anim');
    });
    box(party.el, { x: 288, y: 244, w: 264, h: 97 }, '', partyTableSvg());
    box(party.el, { x: 420 - 66, y: 263 - 84, w: 132, h: 84.5 }, '', cakeWithTreats());
    const model = unicorn(ctx, party.el, 212, 344, 156, { boots: shoes });
    wearInCorner(ctx, { boots: shoes });
    await scope.wait(500);
    await prance(ctx, model);
    return { creations: { outfit: { boots: shoes } } };
  },
};

export default def;

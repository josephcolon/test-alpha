/**
 * Royal add-up (player one track, learning: adding small numbers).
 * Two cushions hold two groups of jewels, and the sum stands above them in
 * large type ("2 + 1 = ?"), each number in its group's colour. Tap the total
 * among three numerals. The jewels stay in view so they can be counted.
 *
 * The hint: the teammate's sparkles land on the "?", then the jewels light up
 * one by one, each showing its count, and the right numeral glows. After the
 * answer the jewels are counted once together (unless the hint just did),
 * and only then does the "?" become the total.
 */
import { palette } from '../../art';
import { audio } from '../../audio';
import { NUMBER_LINE_IDS } from '../../content/lines';
import { animate, EASE, motion } from '../../core/anim';
import { el, U } from '../../core/dom';
import { bounce, popIn } from '../../ui/fx';
import { cushionSvg, JEWEL_TINTS, jewelSize, jewelSpots, jewelSvg, numeralTileSvg, planAddRound } from '../draw-lina-a';
import { box, choice, chooseOne, PLAY, row, type ActivityCtx, type ActivityDef } from '../kit';

const EQ = { y: 126, h: 52 };
const CUSHION = { w: 160, h: 100, y: 182, gap: 44 };
const TILE = { w: 96, h: 80, gap: 40, y: 286 };
/** One jewel counted every so often (design ms): the hint, and the count together after the answer. */
const COUNT_STEP = 460;
const PAYOFF_STEP = { small: 560, big: 420 };

const def: ActivityDef = {
  id: 'royal-add-up',
  track: 'p1',
  kind: 'learning',

  async run(ctx) {
    const { root, scope, rng } = ctx;
    const round = planAddRound(ctx.curriculum, ctx.level, rng);
    ctx.caption('act_add_up');
    const cx = PLAY.x + PLAY.w / 2;

    // The sum, in large type: each number in its jewels' colour, then a "?" slot.
    const eq = box(root, { x: PLAY.x, y: EQ.y, w: PLAY.w, h: EQ.h }, 'lina-sum');
    eq.style.cssText += `;display:flex;align-items:center;justify-content:center;gap:${U(14)};font-weight:700;font-size:${U(48)};line-height:1;color:var(--ink);`;
    eq.dataset.sum = `${round.a}+${round.b}`;
    const part = (text: string, colour?: string): HTMLElement => {
      const s = el('span', {}, [text]);
      if (colour) s.style.color = colour;
      s.style.paddingBottom = U(6);
      return s;
    };
    const slot = el('span', { class: 'lina-sum-slot' });
    slot.style.cssText = `position:relative;display:grid;place-items:center;width:${U(62)};height:${U(52)};border-radius:${U(18)};background:${palette.goldSoft};box-shadow:0 ${U(4)} 0 #f1dca0;--r:${U(18)};`;
    const slotText = el('span', {}, ['?']);
    slotText.style.cssText = `padding-bottom:${U(6)};color:${palette.inkSoft};`;
    slot.append(slotText);
    eq.append(part(String(round.a), JEWEL_TINTS[0].ink), part('+'), part(String(round.b), JEWEL_TINTS[1].ink), part('='), slot);

    // Two cushions of jewels.
    const jewels: HTMLElement[] = [];
    const k = CUSHION.w / 160;
    [round.a, round.b].forEach((count, g) => {
      const x = g === 0 ? cx - CUSHION.gap / 2 - CUSHION.w : cx + CUSHION.gap / 2;
      box(root, { x, y: CUSHION.y, w: CUSHION.w, h: CUSHION.h }, 'lina-cushion', cushionSvg(g as 0 | 1));
      const size = jewelSize(count);
      for (const p of jewelSpots(count)) {
        const j = box(
          root,
          { x: x + p.x * k - size / 2, y: CUSHION.y + p.y * k - size / 2, w: size, h: size },
          'lina-jewel',
          jewelSvg(g as 0 | 1),
        );
        j.dataset.group = String(g);
        j.dataset.size = String(size);
        jewels.push(j);
      }
    });
    const plus = box(root, { x: cx - 16, y: CUSHION.y + 30, w: 32, h: 32 }, 'lina-plus');
    plus.style.cssText += `;display:grid;place-items:center;font-weight:700;font-size:${U(34)};line-height:1;color:${palette.inkSoft};`;
    plus.textContent = '+';

    // Three numerals, smallest first.
    const choices = row(PLAY, 3, TILE.w, TILE.gap, TILE.y, TILE.h).map((r, i) => {
      const n = round.choices[i];
      const b = choice(root, r, n === round.total, 'lina-numeral', numeralTileSvg(n));
      b.style.setProperty('--r', U(28));
      b.dataset.value = String(n);
      return { el: b, correct: n === round.total };
    });

    // Counting: each jewel lights with a soft gold ring and shows its number.
    // The "?" stays a question until the answer is in.
    let done = false;
    let counted = 0;
    const labels: HTMLElement[] = [];
    const countAlong = async (step: number, stop: () => boolean): Promise<void> => {
      // Carries on from where an earlier count stopped (a tap can end the hint's count midway).
      for (let i = counted; i < jewels.length && !stop() && scope.alive; i += 1) {
        const j = jewels[i];
        const ring = j.querySelector('.lina-jewel-ring');
        if (ring) void animate(ring, [{ opacity: 0 }, { opacity: 0.75 }], { duration: 300 }, scope);
        if (!motion.reduced) {
          void animate(j, [{ transform: 'scale(1)' }, { transform: 'scale(1.18)', offset: 0.45 }, { transform: 'scale(1)' }], { duration: 420, easing: EASE, hold: false }, scope);
        }
        const size = parseFloat(j.dataset.size ?? '30');
        const label = el('span', { class: 'lina-jewel-count' }, [String(i + 1)]);
        label.style.cssText = `position:absolute;inset:0;display:grid;place-items:center;padding-bottom:${U(size * 0.12)};font-weight:700;font-size:${U(Math.round(size * 0.56))};line-height:1;color:var(--ink);pointer-events:none;`;
        j.append(label);
        labels.push(label);
        void popIn(label, scope, 300);
        audio.sfx('count', { step: Math.min(i + 1, 5) });
        const id = NUMBER_LINE_IDS[i];
        if (id) void audio.say(id);
        counted = i + 1;
        await scope.wait(step);
      }
    };
    const unlight = (): void => {
      for (const l of labels.splice(0)) void animate(l, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 }, scope).then(() => l.remove());
      for (const j of jewels.slice(0, counted)) {
        const ring = j.querySelector('.lina-jewel-ring');
        if (ring) void animate(ring, [{ opacity: 0.75 }, { opacity: 0 }], { duration: 400 }, scope);
      }
    };
    const help: ActivityCtx = {
      ...ctx,
      hintAt(target) {
        // The teammate's sparkles fly to the question, the jewels are counted, then the answer glows.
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

    await scope.wait(400);
    await chooseOne(help, choices);
    done = true;
    slot.classList.remove('is-hint');

    // Counted once together (or the rest of them, if the hint's count was cut short), then the "?" becomes the answer.
    if (counted < jewels.length) {
      await scope.wait(200);
      await countAlong(jewels.length <= 5 ? PAYOFF_STEP.small : PAYOFF_STEP.big, () => false);
      await scope.wait(200);
    }
    slotText.textContent = String(round.total);
    slotText.style.color = 'var(--ink)';
    void popIn(slotText, scope, 360);
    void bounce(eq, scope, 0.6);
    await scope.wait(900);
    unlight();
    await scope.wait(500);
  },
};

export default def;

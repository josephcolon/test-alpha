/**
 * Sound gems (player one track, learning: first sounds).
 * Something to wear is waiting for its three gems: a necklace, a cape or a
 * saddle. A picture and three gems with letters; the gem with the picture's
 * first letter is hers: she puts it exactly where she likes, and the word
 * appears with that letter coloured. After three gems she picks the finishing touch, and the unicorn wears it
 * from then on. A cape or saddle she already has gets gems added to it: it
 * stays her own. Once the game has grown there is one thing more: velvet or
 * wool for the cloth, or a hat to match the necklace.
 */
import { clothSampleSvg, DYE } from '../../art';
import { cutGem, GEM_AREA, garmentBox, garmentSvg, gemBead } from '../../art/wear';
import { audio } from '../../audio';
import { circle, stroke, svg } from '../../art/toy';
import { animate } from '../../core/anim';
import { fabric, piece, randomFabric } from '../../core/creations';
import { el, esc, U } from '../../core/dom';
import { makeRng } from '../../core/rng';
import { COLOURS, PATTERNS_SHELF, TEXTURES_SHELF, TRIMS_SHELF } from '../../core/supplies';
import type { DyeColor, Outfit, OutfitSlot, Piece } from '../../core/types';
import { state } from '../../state';
import { popIn } from '../../ui/fx';
import { gemSvg } from '../draw';
import { workAll } from '../hands';
import { box, choice, innerOf, PLAY, row, type ActivityDef, type Point } from '../kit';
import { flyIn, makeAsk, pickOne, pictureBox, sheet, showOff } from '../one';
import { tryOn } from '../one-more';
import { freeSpot, type Pt } from '../place-free';
import { starPicSvg } from '../draw-one';
import { planGemStop } from '../plan-one';
import { project, type Step } from '../project';
import { tapTool } from '../two';

/** The colour each gem tint (draw.ts) is kept as. */
const TINT_DYE: readonly DyeColor[] = ['pink', 'aqua', 'yellow'];
const CARD = { x: 146, y: 124, w: 150, h: 98 };
const WORD_Y = CARD.y + CARD.h + 5;
const GEM = 88;
const GEM_GAP = 52;
const GEM_Y = PLAY.y + PLAY.h - GEM;
/** Where the thing being made stands. */
const MADE = { x: 322, y: 120, w: 232, h: 146 };

/** Quiet cloths, so the gems and their letters stand out. */
const CLOTHS = { colors: ['purple', 'blue', 'green', 'red', 'orange', 'pink'], patterns: ['plain', 'dots', 'waves', 'checks', 'stripes', 'hearts'] } satisfies Parameters<typeof randomFabric>[1];

type Job = 'necklace' | 'cape' | 'saddle';
const SLOT: Record<Job, OutfitSlot> = { necklace: 'neck', cape: 'cape', saddle: 'saddle' };

/** The necklace on its velvet stand, big enough for lettered gems. viewBox 0 0 232 146. */
const NECK_SPOTS: Point[] = [{ x: 45, y: 54 }, { x: 91, y: 78 }, { x: 141, y: 78 }, { x: 187, y: 54 }];
function necklaceStand(p: Piece): string {
  const charm = p.fabric.color;
  const pendant = p.fabric.pattern === 'hearts' ? gemBead('pink', 116, 122, 17) : p.fabric.pattern === 'stars' ? gemBead('yellow', 116, 122, 17) : p.fabric.pattern === 'flowers' ? [0, 72, 144, 216, 288].map((a) => circle(116 + 10 * Math.sin((a * Math.PI) / 180), 122 - 10 * Math.cos((a * Math.PI) / 180), 8.4, DYE[charm])).join('') + circle(116, 122, 7, DYE.gold) : '';
  return svg(
    '0 0 232 146',
    `<ellipse cx="116" cy="142" rx="84" ry="5" fill="#4a4466" opacity="0.12"/><rect x="10" y="10" width="212" height="132" rx="40" fill="#c7b0ec"/><rect x="10" y="4" width="212" height="132" rx="40" fill="#dccaf4"/><rect x="24" y="14" width="184" height="112" rx="32" fill="#efe3fb"/>` +
      stroke('M30 20Q40 78 116 84Q192 78 202 20', '#dd9a2c', 6) + stroke('M30 18Q40 76 116 82Q192 76 202 18', DYE.gold, 4) + (pendant ? stroke('M116 86V108', DYE.gold, 4) : '') + pendant,
  );
}

const def: ActivityDef = {
  id: 'sound-gems',
  track: 'p1',
  kind: 'learning',
  favourite: 'near',
  hasWrong: true,
  playable: (c) => planGemStop(c, 1, makeRng(1)).length > 0,

  async run(ctx) {
    const { root, scope, rng } = ctx;
    const job = ctx.draw<Job>(['necklace', 'cape', 'saddle']);
    const rounds = planGemStop(ctx.curriculum, ctx.level, rng.fork('rounds'), job === 'necklace' ? 4 : 3);
    if (rounds.length === 0) return;
    const slot = SLOT[job];
    /** The quiet cloths, and from level 4 everything on the shelf. */
    const cloths = ctx.making < 4 ? CLOTHS : { colors: [...CLOTHS.colors, 'aqua', 'yellow'] as DyeColor[], patterns: [...new Set([...CLOTHS.patterns, ...ctx.supplies(PATTERNS_SHELF)])] };
    /** The hat that goes with a necklace. */
    let hat: Piece | null = null;
    const saved = state.progress.creations.wardrobe.outfit[slot];
    // Her own cape or saddle, if she has one; a necklace is always strung anew.
    const own = job !== 'necklace' && saved ? saved : null;
    let made: Piece = own
      ? { ...own, gems: undefined, gemAt: undefined }
      : job === 'necklace'
        ? piece('necklace', fabric('gold'))
        : piece(job === 'cape' ? rng.pick(['cape', 'blanket', 'skirt']) : ctx.making >= 3 ? rng.pick(['cushion', 'saddle']) : 'cushion', randomFabric(rng, cloths));

    // The thing being made, always in sight.
    const holder = box(root, MADE, 'one-made');
    const [bx, by, bw, bh] = garmentBox(made.style);
    const k = Math.min(MADE.w / bw, MADE.h / bh);
    const art = job === 'necklace' ? box(holder, { x: 0, y: 0, w: MADE.w, h: MADE.h }) : box(holder, { x: (MADE.w - bw * k) / 2, y: (MADE.h - bh * k) / 2, w: bw * k, h: bh * k });
    const draw = (): void => {
      art.innerHTML = job === 'necklace' ? necklaceStand(made) : garmentSvg(slot, { ...made, gems: undefined });
    };
    draw();
    /** A garment's own units -> the holder's. */
    const offX = (MADE.w - bw * k) / 2 - bx * k;
    const offY = (MADE.h - bh * k) / 2 - by * k;
    const zone = GEM_AREA[made.style] ?? GEM_AREA.cape;
    /** A lettered gem, as big here as it will be when it is worn. */
    const SET = job === 'necklace' ? 44 : Math.min(50, zone.r * 2 * k);
    /** The places taken so far (the garment's units, or the stand's for a necklace). */
    const taken: Pt[] = [];
    const holderOf = ([x, y]: Pt): Point => (job === 'necklace' ? { x, y } : { x: offX + x * k, y: offY + y * k });
    /** Where a gem goes for a touch at `p` (root units): right there, or the nearest free place. On the string, the nearest gap. */
    const placeFor = (p: Point): Pt => {
      const h = { x: p.x - MADE.x, y: p.y - MADE.y };
      if (job !== 'necklace') return freeSpot([(h.x - offX) / k, (h.y - offY) / k], taken, zone.area, zone.r * 2.06);
      const free = NECK_SPOTS.map((q): Pt => [q.x, q.y]).filter(([x, y]) => !taken.some(([tx, ty]) => tx === x && ty === y));
      return free.reduce((best, q) => (Math.hypot(q[0] - h.x, q[1] - h.y) < Math.hypot(best[0] - h.x, best[1] - h.y) ? q : best), free[0] ?? [116, 84]);
    };

    // The waiting player hands over a sparkle for the string.
    ctx.onHelp((m) => {
      audio.sfx('chime2', { gain: 0.6 });
      void m.send(starPicSvg('yellow'), { size: 34, to: { x: MADE.x + 40 + ((m.n * 53) % 150), y: MADE.y + 24 } });
    });

    const gems: DyeColor[] = [];
    const letters: string[] = [];
    const places = (): Array<[number, number]> => taken.map(([x, y]) => [x, y]);
    const ask = makeAsk(ctx);
    const steps: Step[] = [];
    if (job !== 'necklace') {
      steps.push({
        id: 'cloth',
        caption: 'sound_gems_pick',
        icon: clothSampleSvg(made.fabric),
        async run() {
          const s = sheet(ctx);
          // What she already wears comes first; two new cloths beside it, each another colour.
          const offer = [made.fabric];
          for (let n = 0; n < 40 && offer.length < 3; n += 1) {
            const f = randomFabric(rng, cloths);
            if (!offer.some((c) => c.color === f.color || c.pattern === f.pattern)) offer.push(f);
          }
          await pickOne(ctx, s.el, row(PLAY, offer.length, 96, 44, PLAY.y + PLAY.h - 96), offer.map(clothSampleSvg), (i) => {
            made = { ...made, fabric: offer[i] };
            draw();
            audio.sfx('rustle');
          });
          await s.leave();
        },
      });
    }
    steps.push(...rounds.map((round, i): Step => ({
      id: `gem-${i + 1}`,
      caption: 'act_sound_gems',
      icon: gemSvg(i),
      async run() {
        const s = sheet(ctx);
        const card = box(s.el, CARD, 'act-picture rh-card');
        pictureBox(card, { x: 0, y: 0, w: CARD.w, h: CARD.h }, round.picture, 74);
        card.dataset.word = round.picture.word;
        const tints = rng.shuffle([0, 1, 2]);
        const choices = row(PLAY, 3, GEM, GEM_GAP, GEM_Y).map((r, n) => {
          const letter = round.letters[n];
          const b = choice(s.el, r, letter === round.letter, 'act-gem', gemSvg(tints[n]));
          b.dataset.letter = letter;
          b.append(el('span', { class: 'act-gem-letter' }, [letter]));
          return { el: b, correct: letter === round.letter, tint: tints[n] };
        });
        ctx.focus(card);
        await scope.wait(300);
        await ask(choices);
        const right = choices.find((c) => c.correct);
        if (!right) return;

        // The word may be read now, and the gem is hers: it waits, big, to be put where she likes.
        gems.push(TINT_DYE[right.tint]);
        letters.push(round.letter);
        const word = round.picture.word;
        const pill = el('div', { class: 'act-word' });
        pill.innerHTML = `<b>${esc(word.slice(0, 1))}</b>${esc(word.slice(1))}`;
        const at = box(s.el, { x: CARD.x + CARD.w / 2, y: WORD_Y, w: 0, h: 0 }, 'act-word-holder');
        at.append(pill);
        void popIn(at, scope, 360);
        for (const c of choices) {
          c.el.dataset.used = 'true';
          if (c !== right) void animate(c.el, [{ opacity: c.el.classList.contains('is-wrong') ? 0.36 : 1 }, { opacity: 0 }], { duration: 300 }, scope);
        }
        ctx.caption('sound_gems_place');
        const from = ctx.centreOf(right.el);
        const inner = innerOf(ctx);
        if (inner) inner.introDone = false;
        let landed: Promise<void> = Promise.resolve();
        const pad = tapTool(ctx, root, {
          rect: MADE,
          taps: 1,
          cls: 'one-place-pad',
          aim: () => {
            const p = holderOf(placeFor({ x: MADE.x + MADE.w * [0.3, 0.7, 0.5, 0.9][i % 4], y: MADE.y + MADE.h * 0.5 }));
            return { x: MADE.x + p.x, y: MADE.y + p.y };
          },
          onTap(_, touch) {
            const spot = placeFor(touch);
            taken.push(spot);
            const p = holderOf(spot);
            const gem = box(root, { x: MADE.x + p.x - SET / 2, y: MADE.y + p.y - SET / 2, w: SET, h: SET }, 'one-set', svg('-12 -12 24 24', cutGem(TINT_DYE[right.tint], 0, 0, 11.4, round.letter)));
            right.el.style.opacity = '0';
            landed = flyIn(ctx, gem, from, GEM / SET).then(() => {
              audio.sfx('fit');
              ctx.sparkles({ x: MADE.x + p.x, y: MADE.y + p.y }, 4);
            });
          },
        });
        pad.el.classList.add('rh-glow');
        await workAll(ctx, [pad]);
        pad.el.remove();
        await landed;
        await scope.wait(420);
        await s.leave();
      },
    })));

    if (ctx.making >= 4 && job !== 'necklace') {
      // The same cloth, to the touch: smooth, woolly or sparkling.
      steps.push({
        id: 'weave',
        caption: 'act_sound_gems_weave',
        icon: clothSampleSvg({ ...made.fabric, texture: 'fluffy' }),
        async run() {
          const s = sheet(ctx);
          const kinds = rng.sample(ctx.supplies(TEXTURES_SHELF).filter((t) => t !== 'cotton'), 3);
          const offer = kinds.map((texture) => ({ ...made.fabric, texture }));
          const picked = pickOne(ctx, s.el, row(PLAY, 3, 96, 44, PLAY.y + PLAY.h - 96), offer.map(clothSampleSvg), (i) => {
            made = { ...made, fabric: offer[i] };
            draw();
            audio.sfx('rustle');
          });
          s.el.querySelectorAll('button').forEach((b, i) => ctx.somethingNew(TEXTURES_SHELF, kinds[i], b));
          await picked;
          await s.leave();
        },
      });
    }
    steps.push({
      id: 'finish',
      caption: 'sound_gems_pick',
      icon: starPicSvg('purple'),
      async run() {
        const s = sheet(ctx);
        const charmColours: DyeColor[] = ctx.making < 4 ? ['pink', 'yellow', 'aqua'] : rng.sample(ctx.supplies(COLOURS).filter((c) => c !== 'white' && c !== 'brown'), 3);
        const charms: Piece[] = (['hearts', 'stars', 'flowers'] as const).map((pattern, i) => piece('necklace', fabric(charmColours[i], { pattern })));
        const colours = rng.sample<DyeColor>((['white', 'pink', 'gold', 'aqua', 'yellow', 'purple'] as const).filter((c) => c !== made.fabric.color), 3);
        // On the first day only two trimmings are out: the third tile is one of them again, in another colour.
        const kinds = rng.shuffle(ctx.supplies(TRIMS_SHELF).filter((t) => t !== 'none' && t !== 'gems'));
        const trims = colours.map((color, i) => [kinds[i % kinds.length], color] as const);
        const options: Piece[] = job === 'necklace' ? charms : trims.map(([kind, color]) => ({ ...made, trim: { kind, color } }));
        const pictures = options.map((o) => (job === 'necklace' ? garmentSvg('neck', { ...o, gems }) : garmentSvg(slot, { ...o, gems, gemAt: places() })));
        await pickOne(ctx, s.el, row(PLAY, 3, 96, 44, PLAY.y + PLAY.h - 96), pictures, (i) => {
          made = options[i];
          draw();
          ctx.sparkles({ x: MADE.x + MADE.w / 2, y: MADE.y + MADE.h - 26 }, 4);
        });
        await s.leave();
      },
    });

    /** Strung from left to right, however they were put on. */
    const strung = (): Piece => {
      const order = taken.map((_, i) => i).sort((p, q) => taken[p][0] - taken[q][0]);
      return { ...made, gems: Array.from({ length: 6 }, (_, i) => gems[order[i % order.length]]) };
    };
    const worn = (): Partial<Outfit> => ({ [slot]: job === 'necklace' ? strung() : { ...made, gems, gemAt: places() } });
    if (ctx.making >= 4 && job === 'necklace') {
      steps.push({
        id: 'match',
        caption: 'act_sound_gems_match',
        icon: garmentSvg('hat', piece('bow', fabric('pink'))),
        async run() {
          for (const n of root.querySelectorAll('.one-made, .one-set')) void animate(n, [{ opacity: 1 }, { opacity: 0 }], { duration: 320 }, scope).then(() => n.remove());
          const color = made.fabric.color;
          const patterns = rng.sample(ctx.supplies(PATTERNS_SHELF), 3);
          const styles = rng.sample(['bow', 'beret', 'tiara', 'sunhat', 'party'], 3);
          hat = await tryOn(ctx, 'hat', styles.map((style, i) => piece(style, fabric(color, { pattern: patterns[i], accent: color === 'white' ? 'pink' : 'white' }))), worn());
        },
      });
    }

    await project(ctx, steps);
    const done: Piece = job === 'necklace' ? strung() : { ...made, gems, gemAt: places() };
    const also: Partial<Outfit> = hat ? { hat } : {};
    for (const n of root.querySelectorAll('.one-made, .one-set')) void animate(n, [{ opacity: 1 }, { opacity: 0 }], { duration: 320 }, scope).then(() => n.remove());
    await scope.wait(240);
    // On the stage the gems still carry their letters; what is kept has none.
    await showOff(ctx, { ...also, [slot]: { ...done, gemText: letters } });
    return { creations: { outfit: { ...also, [slot]: done } } };
  },
};

export default def;

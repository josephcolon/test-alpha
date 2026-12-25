/**
 * The knitting cabin (player one track, delight, snow only): warm clothes for
 * a small animal family.
 *   knit      every tap on a ball of yarn knits one row; the sweater grows down
 *             from the needles, in stripes and, later, little pictures
 *   pompom    yarn round and round, a snip, and it springs open
 *   sew       buttons and patches, exactly where one likes
 *   sweaters, hats, more   dressing each of them
 * Then out they go into the quiet snow. They stand on the lawn from then on.
 */
import { audio } from '../../audio';
import { animate, EASE, motion } from '../../core/anim';
import { el, U } from '../../core/dom';
import { onFingers, onKey, onTap } from '../../core/input';
import { ms } from '../../core/time';
import type { DyeColor } from '../../core/types';
import { popIn, press } from '../../ui/fx';
import { FIELD, type Rect } from '../../world/layout';
import { CREW, crewSvg, FRONT, bootsSvg, hatSvg, mittensSvg, scarfSvg, sweaterSvg, type Deco, type KnitRow, type Motif, type Sewn } from '../draw-crew';
import { offer } from '../draw-jewel-maker';
import {
  cabinSvg, EXTRAS, FAMILIES, familyPieces, familyStyle, flakeSvg, hatOf, KNIT, KNITS, lookOf, MAX_SEWN, motifSvg, needleBarSvg, needleWorkSvg, pompomSvg, readFamily, rowSvg, SEWN, sewnSvg, SIZES, snowYardSvg,
  windSvg, WINTER_PICTURES, WORK, YARNS, yarnSvg, type Extra, type Family, type On,
} from '../draw-winter-wardrobe';
import { carrySwatch, fitParts, makePart, makeRegion, makeSwatch, meant } from '../hands';
import { box, progressed, type ActivityDef, type ActivityOutcome, type Point } from '../kit';
import { freeSpot, within } from '../place-free';
import { openMaking, project, type Step } from '../project';
import { handOver, mx } from '../studio';
import { appear, CELLS, clear, fillFrom, fly, hop, openRoom } from '../wear-kit';

/** The work lies here; what goes on it lies beside it. */
const WORK_AT: Rect = { x: 136, y: 122, w: 236, h: 242 };
/** The sweater on the table: its own box is 100 x 64 from (10, 74). */
const SWEATER: Rect = { x: 136, y: 152, w: 236, h: 151 };
const SK = SWEATER.w / 100;
/** Room for one thing to put on. */
const SLOT = { w: 94, h: 100 } as const;
/** Clear of the buttons and patches above it and of the other player's corner. */
const DONE_AT = { x: 498, y: 296 } as const;

const def: ActivityDef = {
  id: 'winter-wardrobe',
  track: 'p1',
  kind: 'delight',
  places: ['snow'],
  favourite: true,

  async run(ctx): Promise<ActivityOutcome> {
    const { root, scope, rng } = ctx;
    const room = openRoom(ctx, cabinSvg());
    const work = WORK[ctx.level];

    const yarnsIn = ctx.supplies(YARNS);
    const yarns = offer(yarnsIn, 3, rng.shuffle(yarnsIn));
    const winding = offer(yarnsIn, 4, rng.shuffle(yarnsIn));
    const motifsIn = ctx.supplies(KNITS).filter((m) => m !== 'plain');
    const motifs = motifsIn.length > 1 ? offer(motifsIn, 2, rng.shuffle(motifsIn)) : motifsIn;
    const decosIn = ctx.supplies(SEWN);
    const kinds = offer(decosIn, 3, rng.shuffle(decosIn));
    const decoColors = rng.shuffle<DyeColor>(['yellow', 'pink', 'white', 'aqua', 'red', 'purple']);
    const decos = Array.from({ length: 3 }, (_, i): { kind: Deco; color: DyeColor } => ({ kind: kinds[i % kinds.length], color: decoColors[i] }));
    const spots = rng.shuffle([[50, 112], [70, 112], [60, 104], [48, 102], [72, 102]] as Array<[number, number]>);
    const extrasIn = ctx.supplies(EXTRAS).filter((e): e is Extra => e !== 'none');
    const extras = extrasIn.length ? rng.sample(extrasIn, Math.max(1, work.extras)) : [];
    const hats = rng.sample<DyeColor>(['red', 'blue', 'yellow', 'pink', 'green', 'purple', 'aqua'], 3);

    let family: Family = { who: ctx.draw(ctx.supplies(FAMILIES)), members: work.members, rows: [], sewn: [], hat: hats[0], band: hats[1], pompom: [], warm: hats[2], extras };
    ctx.onHelp(handOver(ctx, yarns.map(yarnSvg)));

    /* The family looks on, one after the other, once it is time to dress. */
    const size = work.members === 3 ? 178 : 208;
    const w = (size * CREW.w) / CREW.h;
    const step = work.members === 3 ? 96 : 122;
    const figures: Array<{ node: HTMLElement; body: HTMLElement; rect: Rect; on: Set<On> }> = [];
    const drawMember = (i: number): void => {
      figures[i].body.innerHTML = crewSvg(family.who, lookOf(family, i, figures[i].on));
    };
    const showFamily = (): void => {
      if (figures.length) return;
      const across = step * (family.members - 1) + w;
      const left = mx(ctx, { x: 138, y: 0, w: across, h: 0 }).x;
      SIZES[family.members].forEach((k, i) => {
        const [mw, mh] = [w * k, size * k];
        const rect = { x: left + i * step + (w - mw) / 2, y: 352 - mh, w: mw, h: mh };
        const node = box(root, rect, 'winter-member');
        const body = el('div', { class: 'wear-fill' });
        node.append(body);
        figures.push({ node, body, rect, on: new Set() });
        drawMember(i);
        void popIn(body, scope, i * 120);
      });
    };
    /** Everyone gets one of these: a round of parts, one for each. */
    const dressRound = async (what: On, picture: (i: number) => string, b: { x: number; y: number; w: number; h: number }): Promise<void> => {
      showFamily();
      const places = [{ x: 448, y: 118 }, { x: 562, y: 118 }, { x: 448, y: 240 }];
      const parts = figures.map((f, i) => {
        const pw = Math.min(SLOT.w, (SLOT.h * b.w) / b.h);
        const ph = (pw * b.h) / b.w;
        const k = f.rect.w / CREW.w;
        const at = mx(ctx, { ...places[i], ...SLOT });
        const rect = { x: at.x + (SLOT.w - Math.max(84, pw)) / 2, y: at.y + (SLOT.h - Math.max(84, ph)) / 2, w: Math.max(84, pw), h: Math.max(84, ph) };
        // The button may be larger than its picture, so it lands by its middle at the picture's scale.
        const scale = Math.min(rect.w / b.w, rect.h / b.h);
        const [tw, th] = [(rect.w / scale) * k, (rect.h / scale) * k];
        const c = { x: f.rect.x + (b.x + b.w / 2) * k, y: f.rect.y + (b.y - CREW.top + b.h / 2) * k };
        return makePart(root, { rect, to: { x: c.x - tw / 2, y: c.y - th / 2, w: tw, h: th }, markup: picture(i), cls: 'act-part--bare' });
      });
      parts.forEach((p, i) => void popIn(p.el.firstElementChild as Element, scope, 80 + i * 70));
      await fitParts(ctx, parts, {
        onFit(p, n) {
          const i = parts.indexOf(p);
          figures[i].on.add(what);
          p.el.style.opacity = '0';
          drawMember(i);
          audio.sfx('rustle', { gain: 0.7 });
          void hop(ctx, figures[i].node, 8);
          if (what === 'sweater') ctx.count(n, figures[i].node);
        },
      });
      for (const p of parts) p.el.remove();
    };

    const steps: Step[] = [
      {
        id: 'knit',
        caption: 'act_winter_wardrobe_knit',
        icon: WINTER_PICTURES.knit(),
        async run() {
          const area = mx(ctx, WORK_AT);
          const h = KNIT.h / work.rows;
          const clip = box(root, { x: area.x + (area.w - KNIT.w) / 2, y: area.y + 26, w: KNIT.w, h: KNIT.h + 6 }, 'wear-clip');
          const stack = el('div', {});
          clip.append(stack);
          const lift = (n: number): string => `translateY(${U(-(work.rows - n) * h)})`;
          stack.style.transform = lift(0);
          const bar = box(root, { x: area.x, y: area.y + 12, w: 236, h: 30 }, 'winter-needle', needleBarSvg());
          const worker = box(root, { x: area.x + 4, y: area.y - 2, w: 150, h: 60 }, 'winter-needle', needleWorkSvg());
          void appear(ctx, bar, 0);
          void appear(ctx, worker, 0);
          const rows: KnitRow[] = [];
          let motif: Motif = 'plain';

          // What is worked into the next rows: a tap on the picture puts it in, another takes it out.
          const own = scope.child();
          const pictures = motifs.map((m, i) => {
            const b = makeSwatch(root, mx(ctx, CELLS[3 + i]), motifSvg(m, 'purple'), 'winter-motif');
            b.dataset.picked = 'false';
            void popIn(b.firstElementChild as Element, scope, 160 + i * 50);
            ctx.somethingNew(KNITS, m, b);
            onTap(b, () => {
              motif = motif === m ? 'plain' : m;
              audio.sfx('tap');
              void press(b, own);
              pictures.forEach((x, k) => (x.dataset.picked = String(motifs[k] === motif)));
            }, own);
            return b;
          });

          const filling = fillFrom<DyeColor>(ctx, {
            need: work.rows,
            settle: 900,
            dishes: yarns.map((c, i) => ({ rect: mx(ctx, CELLS[i]), value: c, svg: yarnSvg(c) })),
            use(color, n) {
              const r = { color, motif };
              rows.push(r);
              audio.sfx('winter-wardrobe.knit', { step: ((n - 1) % 7) + 1 });
              const node = box(stack, { x: 0, y: (work.rows - n) * h, w: KNIT.w, h: h + 0.4 }, '', rowSvg(r, KNIT.w, h));
              node.style.zIndex = String(n);
              void animate(stack, [{ transform: lift(n - 1) }, { transform: lift(n) }], { duration: 420, easing: EASE }, scope);
              if (!motion.reduced) void animate(worker, [{ transform: 'translateX(0)' }, { transform: `translateX(${U(74)}) rotate(7deg)`, offset: 0.5 }, { transform: 'translateX(0)' }], { duration: 440, easing: EASE }, scope);
            },
          });
          yarns.forEach((c, i) => ctx.somethingNew(YARNS, c, root.querySelectorAll('.wear-dish')[i]));
          await filling;
          own.dispose();
          family = { ...family, rows };
          await clear(ctx, bar, worker, ...pictures);
          // Off the needles it is a sweater.
          const at = mx(ctx, SWEATER);
          const done = box(root, at, '', sweaterSvg(family.rows));
          audio.sfx('sparkle', { gain: 0.7 });
          void animate(clip, [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: motion.reduced ? 'scale(1)' : 'scale(0.86)' }], { duration: 420 }, scope).then(() => clip.remove());
          await animate(done, [{ opacity: 0, transform: motion.reduced ? 'scale(1)' : 'scale(0.86)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 480, easing: EASE }, scope);
          await scope.wait(500);
          await clear(ctx, done);
        },
      },
      {
        id: 'pompom',
        caption: 'act_winter_wardrobe_pompom',
        icon: WINTER_PICTURES.pompom(),
        async run() {
          const a = mx(ctx, WORK_AT);
          const mid = { x: a.x + a.w / 2, y: a.y + a.h / 2 };
          const ring = box(root, { x: mid.x - 104, y: mid.y - 104, w: 208, h: 208 });
          const inner = el('div', { class: 'wear-fill' });
          ring.append(inner);
          const wound: DyeColor[] = [];
          const draw = (): void => {
            inner.innerHTML = windSvg(wound, work.winds);
          };
          draw();
          void appear(ctx, ring, 0);
          await fillFrom<DyeColor>(ctx, {
            need: work.winds,
            settle: 800,
            dishes: winding.map((c, i) => ({ rect: mx(ctx, CELLS[i]), value: c, svg: yarnSvg(c) })),
            use(color, n, from) {
              audio.sfx('winter-wardrobe.wind', { step: n });
              const f = from.getBoundingClientRect();
              const r = root.getBoundingClientRect();
              const u = r.width / FIELD.w || 1;
              wound.push(color);
              const now = [...wound];
              void fly(ctx, yarnSvg(color), 56, { x: (f.left + f.width / 2 - r.left) / u, y: (f.top + f.height / 2 - r.top) / u }, mid, 0.5, 340).then(() => {
                inner.innerHTML = windSvg(now.length >= wound.length ? wound : now, work.winds);
              });
              if (!motion.reduced) void animate(ring, [{ transform: 'rotate(0deg)' }, { transform: 'rotate(-14deg)', offset: 0.5 }, { transform: 'rotate(0deg)' }], { duration: 520, delay: 200, easing: EASE }, scope);
            },
          });
          family = { ...family, pompom: wound };
          audio.sfx('snip');
          await scope.wait(260);
          audio.sfx('winter-wardrobe.poof');
          const puff = box(root, { x: mid.x - 78, y: mid.y - 78, w: 156, h: 156 }, '', pompomSvg(wound));
          void animate(ring, [{ opacity: 1 }, { opacity: 0 }], { duration: 240 }, scope).then(() => ring.remove());
          await animate(puff, motion.reduced ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: 'scale(0.4)', opacity: 0.4 }, { transform: 'scale(1.08)', opacity: 1, offset: 0.6 }, { transform: 'scale(1)' }], { duration: 560, easing: EASE }, scope);
          ctx.sparkles(mid, 6);
          await scope.wait(620);
          await clear(ctx, puff);
        },
      },
      {
        id: 'sew',
        caption: 'act_winter_wardrobe_sew',
        icon: WINTER_PICTURES.sew(),
        help: handOver(ctx, decos.map((d) => sewnSvg(d.kind, d.color))),
        async run() {
          const at = mx(ctx, SWEATER);
          const sheet = box(root, at, 'winter-sweater');
          const sewn: Sewn[] = [];
          const draw = (): void => {
            sheet.innerHTML = sweaterSvg(family.rows, sewn);
          };
          draw();
          void appear(ctx, sheet, 0);
          const toCrew = (p: Point): [number, number] => [10 + (p.x - at.x) / SK, 74 + (p.y - at.y) / SK];
          const toRoot = (x: number, y: number): Point => ({ x: at.x + (x - 10) * SK, y: at.y + (y - 74) * SK });
          const region = makeRegion(root, { ...at, x: at.x + 14, w: at.w - 28 }, 'winter-front');
          let hand = 0;
          let last = -Infinity;
          const put = (p: Point): void => {
            const now = performance.now();
            if (now - last < ms(200)) return;
            last = now;
            const want = toCrew(p);
            // The sweater is full: the nearest one makes room, so nothing is ever refused.
            if (sewn.length >= MAX_SEWN) {
              const near = sewn.reduce((a, b, i) => (Math.hypot(b.x - want[0], b.y - want[1]) < Math.hypot(sewn[a].x - want[0], sewn[a].y - want[1]) ? i : a), 0);
              sewn.splice(near, 1);
            }
            const inside = within(FRONT, want) ? want : freeSpot(want, [], FRONT, 13);
            const [x, y] = freeSpot(inside, sewn.map((s) => [s.x, s.y] as const), FRONT, 13.4);
            sewn.push({ ...decos[hand], x: Math.round(x), y: Math.round(y) });
            region.dataset.filled = 'true';
            region.dataset.count = String(sewn.length);
            audio.sfx('pop', { step: sewn.length });
            draw();
            const q = toRoot(x, y);
            ctx.sparkles(q, 3);
            const pop = box(root, { x: q.x - 22, y: q.y - 22, w: 44, h: 44 }, 'wear-flying', sewnSvg(decos[hand].kind, decos[hand].color));
            void animate(pop, motion.reduced ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: `translateY(${U(-16)}) scale(1.35)`, opacity: 1 }, { transform: 'translateY(0) scale(1)', opacity: 1 }], { duration: 300, easing: EASE }, scope).then(() => pop.remove());
            progressed(ctx);
          };
          const spot = (): Point => {
            const [x, y] = spots[sewn.length % spots.length];
            return toRoot(x, y);
          };
          const making = openMaking(ctx, {
            ready: () => sewn.length > 0,
            next: () => (sewn.length ? null : { el: region, at: spot(), run: () => put(spot()) }),
            doneAt: mx(ctx, { x: DONE_AT.x, y: DONE_AT.y, w: 0, h: 0 }),
          });
          const s = making.scope;
          const swatches = decos.map((d, i) => makeSwatch(root, mx(ctx, CELLS[i]), sewnSvg(d.kind, d.color), 'studio-swatch'));
          const pick = (i: number): void => {
            hand = i;
            swatches.forEach((b, k) => (b.dataset.picked = String(k === i)));
          };
          pick(0);
          swatches.forEach((b, i) => {
            ctx.somethingNew(SEWN, decos[i].kind, b);
            carrySwatch(ctx, s, b, {
              art: () => sewnSvg(decos[i].kind, decos[i].color),
              take() {
                making.touch();
                if (hand !== i) audio.sfx('tap');
                void press(b, s);
                pick(i);
              },
              target: () => at,
              drop(p) {
                making.touch();
                put(p);
              },
            });
          });
          onKey(region, () => {
            making.touch();
            put(spot());
          }, s);
          onFingers(root, {
            down(ev) {
              const control = ev.target instanceof Element ? ev.target.closest('[data-tap]') : null;
              if (control ? control !== region : meant(ctx, ev, [region], 26) < 0) return false;
              ev.preventDefault();
              making.touch();
              const r = root.getBoundingClientRect();
              const u = r.width / FIELD.w || 1;
              put(ev.clientX || ev.clientY ? { x: (ev.clientX - r.left) / u, y: (ev.clientY - r.top) / u } : spot());
              return true;
            },
            move() {},
          }, s);
          await making.finished;
          family = { ...family, sewn };
          region.remove();
          await clear(ctx, sheet, ...swatches);
        },
      },
      {
        id: 'sweaters',
        caption: 'act_winter_wardrobe_sweaters',
        icon: sweaterSvg(Array.from({ length: 4 }, () => ({ color: 'pink' as const, motif: 'plain' as const }))),
        run: () => dressRound('sweater', () => sweaterSvg(family.rows, family.sewn), { x: 10, y: 74, w: 100, h: 64 }),
      },
      {
        id: 'hats',
        caption: 'act_winter_wardrobe_hats',
        icon: hatSvg({ color: 'blue', band: 'white', pompom: ['white'] }),
        run: () => dressRound('hat', (i) => hatSvg(hatOf(family, i % 2 === 1)), { x: 24, y: -13, w: 72, h: 78 }),
      },
      ...(extras.length
        ? [
            {
              id: 'more',
              caption: 'act_winter_wardrobe_more',
              icon: scarfSvg('red'),
              async run() {
                for (const e of extras) {
                  await dressRound(e, () => ({ scarf: scarfSvg, mittens: mittensSvg, boots: bootsSvg })[e](family.warm), { scarf: { x: 28, y: 74, w: 64, h: 50 }, mittens: { x: 12, y: 92, w: 96, h: 57 }, boots: { x: 28, y: 124, w: 64, h: 30 } }[e]);
                }
              },
            } satisfies Step,
          ]
        : []),
    ];

    await project(ctx, steps, {
      draft: {
        save: () => ({ style: familyStyle(family), hat: family.hat, band: family.band, warm: family.warm, sewn: family.sewn }),
        load(data, done) {
          const d = data as { style?: unknown; hat?: DyeColor; band?: DyeColor; warm?: DyeColor; sewn?: Sewn[] } | null;
          if (!d || typeof d.style !== 'string' || !d.hat || !d.band || !d.warm || !Array.isArray(d.sewn)) return false;
          const read = readFamily({ style: d.style, fabric: { color: d.hat, accent: d.band, pattern: 'plain', texture: 'cotton' }, trim: { kind: 'none', color: d.warm } }, familyPieces({ ...family, sewn: d.sewn }));
          if (!read || read.members !== family.members) return false;
          family = { ...read, extras };
          if (done > 3) {
            showFamily();
            figures.forEach((f, i) => {
              f.on.add('sweater');
              if (done > 4) f.on.add('hat');
              drawMember(i);
            });
          }
          return true;
        },
      },
    });

    /* Out they go: the cabin gives way to the snow. */
    const creations = { home: familyPieces(family) };
    ctx.keep(creations);
    ctx.caption('act_winter_wardrobe_show');
    const yard = el('div', { class: 'stage-fill act-backdrop studio-room' });
    yard.innerHTML = snowYardSvg();
    room.after(yard);
    audio.sfx('go');
    void animate(yard, [{ opacity: 0 }, { opacity: 1 }], { duration: 600 }, scope);
    const strip = root.querySelector('.act-steps');
    if (strip) void animate(strip, [{ opacity: 1 }, { opacity: 0 }], { duration: 320 }, scope);
    if (figures.length) {
      const across = step * (figures.length - 1) + w;
      const shift = FIELD.w / 2 - (figures[0].rect.x + figures[0].rect.w / 2 - w / 2 + across / 2);
      await Promise.all(figures.map((f) => animate(f.node, [{ transform: 'translateX(0)' }, { transform: `translateX(${U(shift)})` }], { duration: 760, easing: EASE }, scope)));
      if (!motion.reduced) {
        const flakes = Array.from({ length: 9 }, (_, i) => box(root, { x: 60 + i * 72, y: 116, w: 11, h: 11 }, 'winter-flake', flakeSvg()));
        flakes.forEach((f, i) => void animate(f, [{ transform: 'translate(0, 0)', opacity: 0 }, { opacity: 0.95, offset: 0.15 }, { opacity: 0.95, offset: 0.8 }, { transform: `translate(${U(i % 2 ? 16 : -16)}, ${U(222)})`, opacity: 0 }], { duration: 3300, delay: (i * 7) % 5 * 160, easing: 'linear' }, scope).then(() => f.remove()));
      }
      for (let i = 0; i < figures.length; i += 1) {
        audio.sfx('step', { step: i + 1 });
        void hop(ctx, figures[i].body, 16, i * 60);
        await scope.wait(330);
      }
      ctx.sparkles({ x: 347, y: 250 }, 8);
      audio.sfx('sparkle');
    }
    await scope.wait(1300);
    return { creations };
  },
};

export default def;

/**
 * The tailor's shop (player one track, delight): a real garment from start to
 * finish, for a storybook friend or the unicorn.
 *   measure   the tape runs up beside them, mark by mark
 *   cloth     rolls of cloth, tried on at once
 *   cut       scissors along the chalk line; the shape comes out of the sheet
 *   sew       big stitches with a needle, or the little machine; thread in two colours
 *   press     the iron takes the creases out
 *   trim      it is on, and gets its edge
 * Then a twirl on the rug, or a walk down it. Nothing is judged. The clothes
 * are kept: the unicorn wears hers on the road, a friend hers from now on.
 *
 * It grows by more garments (at last two pieces sewn together), more cloth and
 * trims, new stitches and the machine.
 */
import { CHAR, friendSvg, plainLook, trimAlong } from '../../art';
import { FRIEND } from '../../art/friends';
import { circle, svg } from '../../art/toy';
import { audio } from '../../audio';
import { animate, EASE, motion } from '../../core/anim';
import { fabric, FRIENDS, piece, safeFabric } from '../../core/creations';
import { el, U } from '../../core/dom';
import { COLOURS, PATTERNS_SHELF, TEXTURES_SHELF, TRIMS_SHELF } from '../../core/supplies';
import type { DyeColor, Fabric, FriendId, FriendLook, Outfit, Trim } from '../../core/types';
import { state } from '../../state';
import { characterSvg } from '../../ui/character';
import { popIn } from '../../ui/fx';
import type { Rect } from '../../world/layout';
import {
  boltSvg, clothScale, creaseSvg, CUT_BITS, cutLineSvg, garment, garmentFlatSvg, ironSvg, JOBS, lay, machineSvg, matSvg, needleSvg, onSheet, planBolts, planCreases,
  planThreads, scissorsSvg, seamLine, SEW_TOOLS, share, sheetFor, sheetSvg, steamSvg, STITCHES, stitchSvg, TAILOR_PICTURES, TAPE, tapeCaseSvg, tapeSvg, tapeTabSvg, together, WORK,
  type PieceLook,
} from '../draw-tailor';
import { spoolSvg, STEP_PICTURES } from '../draw-studio';
import { moveTo, tapButton, workAll, type Handy } from '../hands';
import { box, progressed, type ActivityDef, type ActivityOutcome, type Point } from '../kit';
import { project, type Step } from '../project';
import { FIGURE, handOver, holdMirror, mx, openStudio, parade, showRug, twirl } from '../studio';
import { cards, CELLS, clear, makeAlong, makeSpools } from '../wear-kit';
import { flatten, lineOf } from '../wear-path';

const FK = FIGURE.h / FRIEND.h;
const FRIEND_BOX: Rect = { x: 262 - 100 * FK, y: FIGURE.y, w: FRIEND.w * FK, h: FIGURE.h };
const UNICORN_BOX: Rect = { x: 122, y: 146, w: 252, h: (CHAR.h * 252) / CHAR.w };
/** The one who is waiting for the clothes looks on from here while they are made. */
const WATCH = { x: 577, y: 122, w: 100, h: 126 } as const;
/** The table for cutting (the whole width) and for sewing (room for two spools beside it). */
const WIDE_TABLE: Rect = { x: 136, y: 122, w: 422, h: 242 };
const TABLE: Rect = { x: 136, y: 122, w: 310, h: 242 };
/** How wide a crease is drawn. */
const CREASE = 62;
const inset = (r: Rect, d: number): Rect => ({ x: r.x + d, y: r.y + d, w: r.w - 2 * d, h: r.h - 2 * d - 6 });

const trimSwatch = (t: Trim): string => svg('0 0 60 60', circle(30, 32, 26, '#a795d2') + circle(30, 30, 26, '#c4b4e8') + trimAlong([[9, 27], [20, 33.6], [30, 35.6], [40, 33.6], [51, 27]], t, 2.7));

const def: ActivityDef = {
  id: 'tailor',
  track: 'p1',
  kind: 'delight',
  favourite: true,

  async run(ctx): Promise<ActivityOutcome> {
    const { root, scope, rng } = ctx;
    openStudio(ctx);
    const kept = state.progress.creations.wardrobe;
    const work = WORK[ctx.level];

    /* What is made today, for whom, and out of what: all fixed at the start. */
    const g = garment(ctx.draw(ctx.supplies(JOBS)));
    const friend: FriendId = ctx.draw(FRIENDS);
    const tool = ctx.draw(ctx.supplies(SEW_TOOLS));
    const stitch = ctx.draw(ctx.supplies(STITCHES));
    const colours = ctx.supplies(COLOURS);
    const bolts = planBolts(work.bolts, { colours, patterns: ctx.supplies(PATTERNS_SHELF), textures: ctx.supplies(TEXTURES_SHELF) }, kept.prints, rng.fork('bolts'));
    const more = planBolts(work.bolts, { colours, patterns: ctx.supplies(PATTERNS_SHELF), textures: ctx.supplies(TEXTURES_SHELF) }, [], rng.fork('more'));
    const pressed = sheetFor(together(g.cuts), inset(TABLE, 10), 0.04);
    const unit = onSheet(pressed, { x: 1, y: 0 }).x - onSheet(pressed, { x: 0, y: 0 }).x;
    const creases = planCreases(g.cuts, work.creases, rng.fork('creases'), (CREASE * 0.4) / unit);
    const threadRng = rng.fork('threads');
    const trimKinds = rng.sample(ctx.supplies(TRIMS_SHELF).filter((t) => t !== 'none'), work.trims);
    const trimColours = rng.shuffle<DyeColor>(['gold', 'white', 'pink', 'aqua', 'yellow', 'red']);
    const trims: Trim[] = Array.from({ length: work.trims }, (_, i) => ({ kind: trimKinds[i % trimKinds.length], color: trimColours[i] }));
    // What else the friend has on while only one piece is new: soft and plain, so the new one shines.
    const quiet = rng.pick<DyeColor>(['white', 'pink', 'aqua', 'yellow']);

    /** The new pieces so far. Before the cloth is chosen they are plain. */
    let looks: PieceLook[] = g.cuts.map(() => ({ fabric: fabric('white', { accent: 'silver' }), trim: null }));

    const outfit = (): Partial<Outfit> => ({ ...kept.outfit, cape: piece(g.style, looks[0].fabric, looks[0].trim ?? undefined) });
    const friendLook = (): FriendLook => {
      const old = kept.friends[friend] ?? null;
      const base: FriendLook = old ?? plainLook(g.style as 'ball');
      const soft = (p: FriendLook['skirt']): FriendLook['skirt'] => (old ? p : { ...p, fabric: fabric(quiet) });
      const out: FriendLook = { ...base, bodice: soft(base.bodice), sleeves: soft(base.sleeves), skirt: soft(base.skirt) };
      g.cuts.forEach((c, i) => {
        if (c.slot === 'cape') return;
        out[c.slot] = piece(g.style, looks[i].fabric, looks[i].trim ?? undefined);
        // The sleeves go with a new bodice.
        if (c.slot === 'bodice') out.sleeves = piece(g.style, looks[i].fabric, looks[i].trim ?? undefined);
      });
      return out;
    };

    /* The one it is for: big while measuring and dressing, small and watching in between. */
    const shift = mx(ctx, FIGURE).x - FIGURE.x;
    const base = g.who === 'unicorn' ? UNICORN_BOX : FRIEND_BOX;
    const stand: Rect = { ...base, x: base.x + shift };
    const figure = box(root, stand, 'studio-figure');
    const body = el('div', { class: 'studio-body' });
    figure.append(body);
    const dress = (): void => {
      body.innerHTML = g.who === 'unicorn' ? characterSvg('p1', { decor: ctx.req.decor, outfit: outfit() }) : friendSvg(friend, friendLook());
    };
    dress();
    void popIn(body, scope, 120);
    let away = false;
    const stepBack = async (on: boolean, duration = 560): Promise<void> => {
      if (away === on) return;
      away = on;
      const w = mx(ctx, WATCH);
      const k = Math.min(w.w / stand.w, w.h / stand.h);
      // The figure turns about a point low down (studio.css), so its feet decide where it stands.
      const dx = w.x + w.w / 2 - (stand.x + stand.w / 2);
      const dy = w.y + w.h - stand.h * 0.1 * k - (stand.y + stand.h * 0.9);
      await moveTo(figure, on ? `translate(${U(dx)}, ${U(dy)}) scale(${k.toFixed(4)})` : 'translate(0, 0) scale(1)', duration, scope, EASE);
    };

    const table = (r: Rect): HTMLElement => {
      const mat = box(root, r, 'wear-table', matSvg(r.w, r.h));
      root.insertBefore(mat, figure);
      void animate(mat, [{ opacity: 0 }, { opacity: 1 }], { duration: 360 }, scope);
      return mat;
    };

    const steps: Step[] = [
      {
        id: 'measure',
        caption: 'act_tailor_measure',
        icon: TAILOR_PICTURES.measure(),
        async run() {
          const h = 208;
          const x = mx(ctx, { x: 392, y: 0, w: TAPE.w, h: 0 }).x;
          const top = 344 - h;
          const window_ = box(root, { x, y: top, w: TAPE.w, h }, 'wear-clip');
          const strip = el('div', {});
          strip.innerHTML = `<div class="act-box" style="inset:0">${tapeSvg(work.marks, h)}</div>`;
          // The window goes down while what is in it stays put: more and more of the tape is out.
          const outer = el('div', { class: 'wear-clip' });
          outer.append(strip);
          window_.append(outer);
          const case_ = box(root, { x: x + TAPE.w / 2 - 34, y: 326, w: 68, h: 40 }, '', tapeCaseSvg());
          const line = lineOf([{ x: x + TAPE.w / 2, y: 344 }, { x: x + TAPE.w / 2, y: top }]);
          const tape = makeAlong(ctx, root, {
            rect: { x: x + TAPE.w / 2 - 52, y: top - 14, w: 104, h: h + 36 },
            line,
            steps: work.marks,
            tool: { svg: tapeTabSvg(), w: 60, h: 44, ax: 0.5, ay: 0.9 },
            sound: 'tailor.tape',
            draw(p) {
              const hidden = h * (1 - p / work.marks);
              // A number still in the case is not there at all.
              for (const t of strip.querySelectorAll<SVGTextElement>('[data-mark]')) t.style.visibility = Number(t.dataset.mark) <= p + 0.7 ? '' : 'hidden';
              outer.style.transform = `translateY(${U(hidden)})`;
              strip.style.transform = `translateY(${U(-hidden)})`;
            },
          });
          const beside = box(root, mx(ctx, { x: 470, y: 190, w: 80, h: 80 }));
          await workAll(ctx, [tape], { onStep: (_, n) => ctx.count(n, beside) });
          tape.el.remove();
          beside.remove();
          await clear(ctx, window_, case_);
        },
      },
      {
        id: 'cloth',
        caption: 'act_tailor_cloth',
        icon: boltSvg(fabric('aqua', { pattern: 'dots' })),
        help: handOver(ctx, bolts.map(boltSvg)),
        async run() {
          for (let i = 0; i < g.cuts.length; i += 1) {
            const offer = i ? more.filter((f) => f.color !== looks[0].fabric.color) : bolts;
            const rects = offer.slice(0, 5).map((_, k) => mx(ctx, CELLS[k]));
            const chosen = cards(ctx, offer.slice(0, 5).map(boltSvg), {
              rects,
              cls: 'wear-bare tailor-bolt',
              settleMs: 1300,
              onPick(k) {
                looks = looks.map((l, n) => (n === i || (i === 0 && n > 0) ? { ...l, fabric: offer[k] } : l));
                audio.sfx('rustle');
                dress();
              },
            });
            offer.slice(0, 5).forEach((f, k) => {
              const at = root.querySelectorAll('.tailor-bolt')[k];
              if (at) void (ctx.somethingNew(PATTERNS_SHELF, f.pattern, at) || ctx.somethingNew(TEXTURES_SHELF, f.texture, at));
            });
            await chosen;
          }
        },
      },
      {
        id: 'cut',
        caption: 'act_tailor_cut',
        icon: TAILOR_PICTURES.cut(),
        async run() {
          const mat = table(mx(ctx, WIDE_TABLE));
          await stepBack(true);
          const sheets = lay(g.cuts, inset(mx(ctx, WIDE_TABLE), 12));
          const scale = clothScale(g.who);
          const lines = g.cuts.map((c, i) => lineOf(flatten(c.d).map((p) => onSheet(sheets[i], p))));
          const snips = share(work.snips, lines.map((l) => l.length));
          const parts = g.cuts.map((c, i) => {
            const s = sheets[i];
            const f = looks[i].fabric;
            const sheet = box(root, s.rect, '', sheetSvg(s, c, f, scale));
            const flat = box(root, s.rect, '', garmentFlatSvg(s, [c], [{ fabric: f, trim: null }], g.who));
            flat.style.opacity = '0';
            const cut = box(root, s.rect, '', cutLineSvg(s, c, f));
            const bits = [...cut.querySelectorAll('.tailor-bit')];
            let shown = 0;
            const scissors = makeAlong(ctx, root, {
              rect: s.rect,
              line: lines[i],
              steps: snips[i],
              tool: { svg: scissorsSvg(), w: 92, h: 67, ax: 0.9, ay: 0.5, turn: true },
              sound: 'snip',
              flat: true,
              draw(p) {
                const n = Math.min(CUT_BITS, Math.floor((p / snips[i]) * CUT_BITS + 0.02));
                for (; shown < n; shown += 1) bits[shown].setAttribute('opacity', '1');
              },
              beat(node) {
                const [low, up] = [node.querySelector('.tailor-lower'), node.querySelector('.tailor-upper')];
                for (const [half, a] of [[low, -13], [up, 13]] as const) {
                  if (half) void animate(half, [{ transform: 'rotate(0deg)' }, { transform: `rotate(${a}deg)`, offset: 0.45 }, { transform: 'rotate(0deg)' }], { duration: 300, easing: EASE }, scope);
                }
              },
            });
            return { sheet, flat, cut, scissors };
          });
          /** Out it comes: the shape lifts, what is left of the sheet slides off. */
          const lift = (i: number): void => {
            const p = parts[i];
            scope.after(380, () => {
              audio.sfx('rustle');
              p.flat.style.opacity = '1';
              void animate(p.sheet, [{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: motion.reduced ? 'translateY(0)' : `translateY(${U(26)})` }], { duration: 520 }, scope).then(() => p.sheet.remove());
              void animate(p.cut, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, scope).then(() => p.cut.remove());
              if (!motion.reduced) void animate(p.flat, [{ transform: 'scale(1)' }, { transform: 'scale(1.05)', offset: 0.5 }, { transform: 'scale(1)' }], { duration: 620, easing: EASE }, scope);
            }, 'anim');
          };
          await workAll(ctx, parts.map((p) => p.scissors), { onDone: (item) => lift(parts.findIndex((p) => p.scissors === item)) });
          await scope.wait(260);
          for (const p of parts) p.scissors.el.remove();
          await clear(ctx, mat, ...parts.map((p) => p.flat));
        },
      },
      {
        id: 'sew',
        caption: tool === 'machine' ? 'act_tailor_machine' : 'act_tailor_sew',
        icon: tool === 'machine' ? machineSvg('yellow') : TAILOR_PICTURES.sew(),
        async run() {
          const mat = table(mx(ctx, TABLE));
          await stepBack(true);
          const sheet = sheetFor(together(g.cuts), inset(mx(ctx, TABLE), 10), 0.04);
          const flat = box(root, sheet.rect, '', garmentFlatSvg(sheet, g.cuts, looks, g.who));
          void animate(flat, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 }, scope);
          const threads = planThreads(looks.map((l) => l.fabric), threadRng);
          let thread = threads[0];
          let held: HTMLElement | null = null;
          const own = scope.child();
          const spools = makeSpools(ctx, own, threads.map((c, i) => ({ rect: mx(ctx, { x: 468, y: i ? 246 : 148, w: 80, h: 80 }), value: c, svg: spoolSvg(c) })), (c) => {
            thread = c;
            if (held) held.innerHTML = tool === 'machine' ? machineSvg(c) : needleSvg(c);
          });
          const lines = g.seams.map((d) => seamLine(sheet, d));
          const counts = share(work.stitches, lines.map((l) => l.length));
          const sewn: HTMLElement[] = [];
          for (let i = 0; i < lines.length; i += 1) {
            const line = lines[i];
            const size = Math.min(38, (line.length / counts[i]) * 0.94);
            const needle = makeAlong(ctx, root, {
              rect: mx(ctx, TABLE),
              line,
              steps: counts[i],
              tool: tool === 'machine' ? { svg: machineSvg(thread), w: 124, h: 105, ax: 28 / 130, ay: 0.95 } : { svg: needleSvg(thread), w: 82, h: 82, ax: 0.14, ay: 0.98 },
              sound: tool === 'machine' ? 'tailor.machine' : 'tailor.stitch',
              onStep(n) {
                const q = line.at((n - 0.5) / counts[i]);
                const st = box(root, { x: q.x - size / 2, y: q.y - size / 2, w: size, h: size }, 'wear-stitch', stitchSvg(stitch, thread, size));
                (st.firstElementChild as SVGElement).style.transform = `rotate(${q.angle.toFixed(1)}deg)`;
                sewn.push(st);
                void animate(st, [{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 160 }, scope);
              },
              beat(node) {
                const bob = tool === 'machine' ? node.querySelector('.tailor-bob') : node;
                const deep = tool === 'machine' ? 'translateY(-9px)' : `translate(${U(7)}, ${U(-13)}) rotate(9deg)`;
                if (bob) void animate(bob, tool === 'machine' ? [0, 1, 0, 1, 0].map((k) => ({ transform: k ? deep : 'translateY(0)' })) : [{ transform: 'translate(0, 0) rotate(0deg)' }, { transform: deep, offset: 0.4 }, { transform: 'translate(0, 0) rotate(0deg)' }], { duration: 340, easing: EASE }, scope);
              },
            });
            held = needle.el.querySelector<HTMLElement>('.wear-fill');
            if (i === 0 && held) ctx.somethingNew(SEW_TOOLS, tool, held);
            await workAll(ctx, [needle], { onDone: () => void ctx.somethingNew(STITCHES, stitch, needle.el) });
            needle.el.remove();
          }
          own.dispose();
          spools.remove();
          await clear(ctx, mat, flat, ...sewn);
        },
      },
      {
        id: 'press',
        caption: 'act_tailor_press',
        icon: TAILOR_PICTURES.press(),
        async run() {
          const area = mx(ctx, TABLE);
          const mat = table(area);
          await stepBack(true);
          const sheet = sheetFor(together(g.cuts), inset(area, 10), 0.04);
          const flat = box(root, sheet.rect, '', garmentFlatSvg(sheet, g.cuts, looks, g.who));
          void animate(flat, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 }, scope);
          const S = CREASE;
          const folds = creases.map((c, i) => {
            const at = onSheet(sheet, c);
            const f = looks[Math.min(looks.length - 1, i % g.cuts.length)].fabric;
            return { at, left: true, node: box(root, { x: at.x - S / 2, y: at.y - S * 0.375, w: S, h: S * 0.75 }, '', creaseSvg(f.color, (i * 47) % 50 - 25)) };
          });

          const node = tapButton(root, area, 'tool', 'wear-along');
          const iron = el('div', { class: 'wear-tool' });
          const [w, h] = [96, 70];
          iron.style.width = U(w);
          iron.style.height = U(h);
          iron.style.marginLeft = U(-w * 0.45);
          iron.style.marginTop = U(-h * 0.62);
          iron.innerHTML = `<div class="wear-ring" style="left:45%;top:62%"></div><div class="wear-fill">${ironSvg()}</div>`;
          node.append(iron);
          const put = (p: Point): string => `translate(${U(p.x - area.x)}, ${U(p.y - area.y)})`;
          const inside = (p: Point): Point => ({ x: Math.min(area.x + area.w - 30, Math.max(area.x + 30, p.x)), y: Math.min(area.y + area.h - 20, Math.max(area.y + 20, p.y)) });
          iron.style.transform = put({ x: area.x + area.w * 0.86, y: area.y + area.h * 0.9 });
          let count = 0;
          let dragged = false;
          const todo = () => folds.filter((f) => f.left);
          const press: Handy = {
            el: node,
            total: folds.length,
            get count() {
              return count;
            },
            step(at, slid = false) {
              const open = todo();
              if (!open.length) return false;
              const p = at ?? open[0].at;
              const fold = open.reduce((a, b) => (Math.hypot(b.at.x - p.x, b.at.y - p.y) < Math.hypot(a.at.x - p.x, a.at.y - p.y) ? b : a));
              fold.left = false;
              count += 1;
              progressed(ctx);
              node.dataset.count = String(count);
              audio.sfx('tailor.steam');
              if (!slid || !dragged) void moveTo(iron, put(fold.at), 420, scope, EASE);
              void animate(fold.node, [{ opacity: 1 }, { opacity: 0 }], { duration: 520, delay: 180 }, scope).then(() => fold.node.remove());
              const puff = box(root, { x: fold.at.x - 34, y: fold.at.y - 54, w: 68, h: 50 }, 'wear-steam', steamSvg());
              void animate(puff, [{ opacity: 0, transform: 'translateY(0) scale(0.7)' }, { opacity: 0.95, offset: 0.35 }, { opacity: 0, transform: `translateY(${U(motion.reduced ? 0 : -34)}) scale(1.2)` }], { duration: 1100, delay: 200 }, scope).then(() => puff.remove());
              if (count === folds.length) {
                node.dataset.done = 'true';
                scope.after(520, () => {
                  audio.sfx('seat');
                  ctx.sparkles({ x: area.x + area.w / 2, y: area.y + area.h / 2 }, 5);
                }, 'anim');
              }
              return true;
            },
            hold() {},
            drag(p) {
              dragged = true;
              // It follows with the weight of an iron, a little behind the finger.
              void moveTo(iron, put(inside(p)), 140, scope);
            },
            at: () => inside(todo()[0]?.at ?? { x: area.x + area.w / 2, y: area.y + area.h / 2 }),
            stride: 58,
            tail: folds.length > 3 ? 1 : 0,
            way: [{ x: -34, y: -4 }, { x: 28, y: 6 }, { x: -24, y: 12 }],
          };
          await workAll(ctx, [press]);
          await animate(iron, [{ opacity: 1 }, { opacity: 0 }], { duration: 240 }, scope);
          node.remove();
          await clear(ctx, mat, flat, ...folds.map((f) => f.node));
        },
      },
      {
        id: 'trim',
        caption: 'act_tailor_trim',
        icon: STEP_PICTURES.trim(),
        help: holdMirror(ctx),
        async run() {
          dress();
          await stepBack(false);
          audio.sfx('sparkle', { gain: 0.6 });
          const picked = cards(ctx, trims.map(trimSwatch), {
            rects: trims.map((_, k) => mx(ctx, CELLS[k])),
            cls: 'wear-dish tailor-trim',
            settleMs: 1500,
            onPick(k) {
              looks = looks.map((l) => ({ ...l, trim: trims[k] }));
              dress();
            },
          });
          trims.forEach((t, k) => {
            const at = root.querySelectorAll('.tailor-trim')[k];
            if (at) ctx.somethingNew(TRIMS_SHELF, t.kind, at);
          });
          await picked;
        },
      },
    ];

    await project(ctx, steps, {
      draft: {
        save: () => ({ looks }),
        load(data, done) {
          const list = (data as { looks?: unknown } | null)?.looks;
          if (!Array.isArray(list) || list.length !== g.cuts.length) return false;
          const cloths = list.map((l) => safeFabric((l as { fabric?: unknown } | null)?.fabric));
          if (cloths.some((f) => !f)) return false;
          looks = cloths.map((f) => ({ fabric: f as Fabric, trim: null }));
          dress();
          if (done > 1) void stepBack(true, 1);
          return true;
        },
      },
    });

    ctx.caption('act_tailor_show');
    if (g.who === 'unicorn') {
      const worn = outfit() as Outfit;
      const patch: ActivityOutcome = { creations: { outfit: { cape: worn.cape, ...(worn.cape && worn.saddle ? { saddle: null } : {}) }, saveLook: true } };
      ctx.keep(patch.creations ?? {});
      void clear(ctx, figure);
      await parade(ctx, { ...worn, saddle: null });
      return patch;
    }
    const creations = { friends: { [friend]: friendLook() } };
    ctx.keep(creations);
    const rug = showRug(ctx);
    root.insertBefore(rug, figure);
    await moveTo(figure, `translate(${U(347 - (stand.x + stand.w / 2))}, 0) scale(1)`, 600, scope, EASE);
    await twirl(ctx, body);
    audio.sfx('sparkle');
    ctx.sparkles({ x: 347, y: 220 }, 8);
    await scope.wait(900);
    return { creations };
  },
};

export default def;

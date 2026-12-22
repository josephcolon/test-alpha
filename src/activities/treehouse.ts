/**
 * Building the treehouse together: the last thing on every trip, at home.
 *
 *   pick    player two chooses one of two pieces; it goes to its place
 *   fix     player two fixes it on with a hammer, a spanner or a screwdriver
 *   paint   player one chooses its colour and cloth
 *   light   each has their own button, and each lights their own half
 *
 * Each player has a job of their own, so there is nothing to argue over: the
 * one at work is the big character, the other one waits as the helper. On a
 * solo ride the rider does it all. It is short, and the piece is saved the
 * moment it is painted.
 *
 * It is not in `defs/`: no star opens it and the trip planner never sees it.
 * Each part is played on its own ctx (one worker each) on the same root.
 */
import './treehouse.css';
import { audio } from '../audio';
import { TREE, TREE_SPOTS, dyeSvg, swatchSvg, treehouseLightsSvg, treehouseSvg, treePartSvg, type TreeSpot } from '../art';
import { animate, EASE, motion } from '../core/anim';
import { fabric, piece } from '../core/creations';
import { el, U } from '../core/dom';
import { onTap } from '../core/input';
import { ms, type Scope } from '../core/time';
import { isComplete, treeFabric, treehouseOf, treeId, treeOffer, treePaints, TREEHOUSE_ID, type Treehouse, type TreeOption, type TreePlace } from '../core/treehouse';
import { PLAYERS, type HomePiece, type PlayerId, type Who } from '../core/types';
import { sideOf, state } from '../state';
import { popIn, press } from '../ui/fx';
import { createDemoHand } from '../ui/hand';
import type { Rect } from '../world/layout';
import { fitParts, makeFastener, makeNail, makePart, makeRegion, makeSwatch, workAll, type Handy } from './hands';
import { TOOL_PICTURES } from './hands-art';
import { cornerRect, createCtx, innerOf, portrait, progressed, type ActivityCtx, type ActivityDef } from './kit';
import { openMaking } from './project';

export interface TreehouseHooks {
  /** Whose job it is now (the banner follows). */
  onWorker?(who: Who): void;
}

/** What each piece is fixed on with. */
const TOOL: Record<TreePlace, 'nail' | 'bolt' | 'screw'> = {
  platform: 'nail', ladder: 'bolt', walls: 'nail', roof: 'nail', door: 'screw', window: 'screw',
  slide: 'bolt', swing: 'bolt', flowers: 'screw', lanterns: 'nail', flag: 'bolt', bell: 'bolt',
};
const TOOL_CAPTION = { nail: 'hammer_in', bolt: 'tighten_bolts', screw: 'screw_in' } as const;

/** The middle of the stage between the two corners. */
const MID = 347;
/** The whole tree: where its box stands at full view. */
const WHOLE = { k: 1, x: MID - TREE.x, y: 362 - TREE.groundY } as const;
interface View {
  k: number;
  x: number;
  y: number;
}
/** While it is fixed: close up, with the place for the nails at this height (tools reach up to the caption, not into it). */
const FIX_Y = 250;
const closeUp = (s: TreeSpot): number => Math.min(236 / s.w, 164 / s.h, 2.6);
const fixView = (s: TreeSpot): View => {
  const k = closeUp(s);
  const fx = s.fix.reduce((a, [x]) => a + x, 0) / s.fix.length;
  return { k, x: MID - k * fx, y: FIX_Y - k * s.fix[0][1] };
};
/** While it is painted: the piece in the space between the paints. */
const PAINT_AREA: Rect = { x: 222, y: 124, w: 250, h: 144 };
const paintView = (s: TreeSpot): View => {
  const k = Math.min((PAINT_AREA.w - 14) / s.w, (PAINT_AREA.h - 6) / s.h, 3);
  return { k, x: PAINT_AREA.x + PAINT_AREA.w / 2 - k * s.cx, y: PAINT_AREA.y + PAINT_AREA.h / 2 - k * s.cy };
};

const pose = (v: View): string => `translate(${U(v.x)}, ${U(v.y)}) scale(${v.k.toFixed(4)})`;

export function treehouseDef(hooks: TreehouseHooks = {}): ActivityDef {
  return {
    id: TREEHOUSE_ID,
    track: 'both',
    kind: 'both',

    async run(ctx) {
      const { root, scope, rng } = ctx;
      const solo = ctx.req.solo;
      const builder: PlayerId = solo ?? 'p2';
      const painter: PlayerId = solo ?? 'p1';
      const tree: Treehouse = treehouseOf(state.progress.creations.home.pieces);
      const wasComplete = isComplete(tree);
      root.dataset.steps = '4';

      /* ---------- The picture ---------- */
      const picture = el('div', { class: 'act-tree' });
      picture.style.width = U(TREE.w);
      picture.style.height = U(TREE.h);
      const drawing = el('div', { class: 'act-tree-layer' });
      const lamps = el('div', { class: 'act-tree-layer', 'data-light': 'lamps' });
      const leaves = el('div', { class: 'act-tree-layer', 'data-light': 'leaves' });
      lamps.style.opacity = '0';
      leaves.style.opacity = '0';
      picture.append(drawing, lamps, leaves);
      root.append(picture);
      const draw = (loose?: TreePlace): void => {
        drawing.innerHTML = treehouseSvg(tree, { loose });
      };
      draw();
      let view: View = WHOLE;
      picture.style.transform = pose(view);
      const look = async (next: View, duration = 600): Promise<void> => {
        const from = pose(view);
        view = next;
        if (motion.reduced) {
          await animate(picture, [{ opacity: 1 }, { opacity: 0 }], { duration: 200 }, scope);
          picture.style.transform = pose(next);
          await animate(picture, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 }, scope);
        } else await animate(picture, [{ transform: from }, { transform: pose(next) }], { duration, easing: EASE }, scope);
      };
      const onScreen = (x: number, y: number): { x: number; y: number } => ({ x: view.x + view.k * x, y: view.y + view.k * y });

      /* ---------- One part of the job, for one worker ---------- */
      const fx = el('div', { class: 'act-fx' });
      root.append(fx);
      const hostInner = innerOf(ctx);
      let away = false;
      let step = 0;
      /** Things from the last part leave softly. */
      const leave = (nodes: Iterable<Element>): void => {
        for (const node of nodes) {
          (node as HTMLElement).style.pointerEvents = 'none';
          void animate(node, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, scope).then(() => node.remove());
        }
      };
      const part = async (id: string, worker: Who, captionId: string, play: (c: ActivityCtx, s: Scope) => Promise<void>): Promise<void> => {
        const s = scope.child();
        step += 1;
        root.dataset.step = String(step);
        root.dataset.stepId = id;
        const { ctx: c } = createCtx({
          req: { ...ctx.req, owner: worker },
          def: { id: TREEHOUSE_ID, track: worker, kind: 'both', run: () => Promise.resolve() },
          scope: s,
          root,
          fx,
          captionEl: el('div'),
          rng,
          curriculum: ctx.curriculum,
          hand: createDemoHand(fx, s),
        });
        const inner = innerOf(c);
        if (inner) inner.away = away;
        const own = [c.actorChar, c.helperChar].flatMap((n) => n?.closest('.act-portrait') ?? []);
        for (const node of own) void popIn(node, s, 420);
        // The one whose job it is stands in a warm pool of light, so it is plain without a word.
        c.actorChar?.closest('.act-portrait')?.classList.add('act-tree-now');
        ctx.caption(captionId);
        hooks.onWorker?.(worker);
        await play({ ...c, caption: ctx.caption }, s);
        away = inner?.away ?? false;
        progressed(ctx);
        leave(own);
        s.dispose();
      };
      /** Tell the frame that a helper is looking after this one, so it does not press it as well. */
      const mine = <T extends HTMLElement>(node: T): T => {
        hostInner?.live.add(node);
        return node;
      };

      /* ---------- Pick ---------- */
      const offer = treeOffer(tree, rng, ctx.req.recentJobs);
      let chosen: TreeOption = offer[0];
      const wood = fabric('brown');
      const place = (): TreePlace => chosen.place;

      await part('pick', builder, `treehouse_pick_${builder}`, async (c) => {
        const rects: Rect[] = [{ x: 140, y: 150, w: 104, h: 104 }, { x: 450, y: 150, w: 104, h: 104 }];
        const parts = offer.map((o, i) => {
          const at = TREE_SPOTS[o.place];
          return makePart(root, { rect: rects[i], to: { x: view.x + at.x, y: view.y + at.y, w: at.side, h: at.side }, markup: treePartSvg(o.place, piece(o.style, wood)), cls: 'act-tree-part' });
        });
        parts.forEach((p, i) => {
          mine(p.el).dataset.place = `${offer[i].place}.${offer[i].style}`;
          void popIn(p.el.firstElementChild as Element, scope, 420);
        });
        await fitParts(c, parts, {
          need: 1,
          onFit(p) {
            chosen = offer[parts.indexOf(p)];
            tree[place()] = { id: treeId(place()), by: 'both', ...piece(chosen.style, wood) };
            draw(place());
            leave(parts.filter((o) => o !== p).map((o) => o.el));
            p.el.remove();
          },
        });
      });

      const spot = TREE_SPOTS[place()];

      /* ---------- Fix ---------- */
      const tool = TOOL[place()];
      const fixing = look(fixView(spot));
      await part('fix', builder, TOOL_CAPTION[tool], async (c, s) => {
        await fixing;
        if (tool !== 'nail') c.onHelp((m) => void m.send(tool === 'bolt' ? TOOL_PICTURES.bolt() : TOOL_PICTURES.screw()));
        const turns = spot.fix.length > 1 ? 3 : 5;
        const things: Handy[] = spot.fix.map(([x, y]) => {
          const p = onScreen(x, y);
          return tool === 'nail' ? makeNail(c, root, { x: p.x, y: p.y - 24, taps: turns }) : makeFastener(c, root, { x: p.x, y: p.y - 14, kind: tool, turns });
        });
        for (const t of things) {
          mine(t.el);
          void animate(t.el, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 }, s);
        }
        await workAll(c, things);
        // From here on they belong to the picture.
        draw();
        leave(things.map((t) => t.el));
      });

      /* ---------- Paint ---------- */
      const framing = look(paintView(spot));
      await part('paint', painter, `treehouse_paint_${painter}`, async (c, s) => {
        await framing;
        const paints = treePaints(rng);
        let color = rng.int(0, paints.colors.length - 1);
        let cloth: number | null = null;
        let made = false;
        const left = sideOf(painter) === 'left';

        const colours = paints.colors.map((dye, i) => makeSwatch(root, { x: [20, 118, 496, 594][i], y: 132, w: 80, h: 80 }, dyeSvg(dye)));
        const clothX = left ? 262 : 156;
        const cloths = paints.cloths.map((_, i) => makeSwatch(root, { x: clothX + i * 98, y: 286, w: 80, h: 80 }, ''));
        const w = Math.max(84, view.k * spot.w);
        const h = Math.max(84, view.k * spot.h);
        const region = makeRegion(root, { x: PAINT_AREA.x + (PAINT_AREA.w - w) / 2, y: PAINT_AREA.y + (PAINT_AREA.h - h) / 2, w, h });

        /** The cloths are shown in the colour that is in the hand, so what you see is what you get. */
        const showHand = (): void => {
          colours.forEach((b, i) => (b.dataset.picked = String(i === color)));
          cloths.forEach((b, i) => {
            b.dataset.picked = String(i === cloth);
            const art = b.querySelector('.act-swatch-art');
            if (art) art.innerHTML = swatchSvg(treeFabric(paints.colors[color], paints.cloths[i]));
          });
        };
        showHand();
        const apply = (): void => {
          const now = tree[place()] as HomePiece;
          tree[place()] = { ...now, fabric: treeFabric(paints.colors[color], cloth === null ? null : paints.cloths[cloth]) };
          draw();
          showHand();
          made = true;
          region.dataset.filled = 'true';
          progressed(ctx);
          c.focus(region);
          const at = onScreen(spot.cx, spot.cy);
          c.sparkles(at, 4);
        };
        const making = openMaking(c, {
          ready: () => made,
          next: () => (made ? null : { el: region, at: c.centreOf(region), run: apply }),
          doneAt: { x: left ? 192 : 502, y: 314 },
          maxMs: 45000,
        });
        // Ten fingers landing together are one choice.
        let last = -Infinity;
        const act = (node: HTMLElement, change: () => void, sound: 'brush' | 'rustle'): void => {
          mine(node);
          onTap(node, () => {
            const now = performance.now();
            if (now - last < ms(110)) return;
            last = now;
            change();
            audio.sfx(sound, { step: color + 1 });
            if (node !== region) void press(node, making.scope);
            apply();
            making.touch();
          }, making.scope);
        };
        colours.forEach((b, i) => act(b, () => (color = i), 'brush'));
        cloths.forEach((b, i) => act(b, () => (cloth = i), 'rustle'));
        // Tapping the piece itself puts on the next cloth.
        act(region, () => (cloth = cloth === null ? 0 : (cloth + 1) % paints.cloths.length), 'rustle');
        const all = [...colours, ...cloths];
        // The tree can be right behind them, so every paint sits on its own piece of paper.
        for (const b of all) b.classList.add('act-tree-swatch');
        all.forEach((b) => void popIn(b, s, 380));
        await making.finished;
        ctx.keep({ home: [tree[place()] as HomePiece] });
        region.remove();
        leave(all);
        leave(root.querySelectorAll('[data-tap="done"]'));
      });

      /* ---------- Light ---------- */
      lamps.innerHTML = treehouseLightsSvg(tree, 'lamps');
      leaves.innerHTML = treehouseLightsSvg(tree, 'leaves');
      const steppingBack = look(WHOLE, 600);
      await part('light', 'both', 'treehouse_light', async (c, s) => {
        const shine = (node: HTMLElement): void => void animate(node, [{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: EASE }, scope);
        const lights: Handy[] = [];
        const nodes = PLAYERS.map((player) => {
          const live = solo === null || solo === player;
          const { node } = portrait(player, 112, ctx.req.decor, live ? 'button' : 'div');
          const r = cornerRect(sideOf(player), 112);
          node.style.left = U(r.x);
          node.style.top = U(r.y);
          root.append(node);
          void popIn(node, s, 420);
          if (!live) return node;
          node.dataset.tap = 'tool';
          node.classList.add('rh-glow', 'act-tree-light');
          let count = 0;
          lights.push({
            el: mine(node) as HTMLButtonElement,
            total: 1,
            get count() {
              return count;
            },
            step() {
              if (count) return false;
              count = 1;
              node.dataset.done = 'true';
              node.classList.remove('rh-glow');
              void press(node, scope);
              progressed(ctx);
              audio.sfx('starLand', { step: player === 'p1' ? 3 : 1 });
              // Player one lights the leaves, player two the lamps; a lone rider lights them all.
              if (solo || player === 'p1') shine(leaves);
              if (solo || player === 'p2') shine(lamps);
              return true;
            },
            hold() {},
            at: () => ({ x: r.x + r.w / 2 + (r.x < MID ? 34 : -34), y: r.y + 84 }),
          });
          return node;
        });
        await steppingBack;
        await workAll(c, lights);
        if (!wasComplete && isComplete(tree)) {
          ctx.caption('treehouse_done');
          audio.sfx('home');
          await scope.wait(1500);
        }
        await scope.wait(700);
        for (const node of nodes) node.classList.remove('is-hint');
      });
    },
  };
}

/** @internal For the tests: how close the camera comes, and where it puts the fixing points. */
export const treeViews = { fixView, paintView, PAINT_AREA };

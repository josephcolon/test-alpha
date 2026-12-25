/**
 * The flag line (done together, and the example for together.ts). Player one
 * track chooses flags and they go up on the line; player two track hammers
 * the pegs in that will hold it. Then the whole line rises between its poles.
 *
 * It grows by more flags, more taps to a peg, and new cloth on the shelf.
 */
import { audio } from '../../audio';
import { animate, EASE, motion } from '../../core/anim';
import { fabric } from '../../core/creations';
import { sprite, U } from '../../core/dom';
import { COLOURS, PATTERNS_SHELF, TEXTURES_SHELF } from '../../core/supplies';
import type { DyeColor, Fabric, HomePiece, Level } from '../../core/types';
import { basketSvg, beamSvg, FLAG, FLAG_SHELF, flagSvg, type FlagShape, lineSvg, poleSvg, sag } from '../draw-garland';
import { fitParts, makeNail, makePart, workAll } from '../hands';
import { box, type ActivityDef } from '../kit';
import { sideBySide } from '../together';

const FLAGS: Record<Level, number> = { 1: 3, 2: 3, 3: 4, 4: 4, 5: 5 };
const TAPS: Record<Level, number> = { 1: 3, 2: 4, 3: 4, 4: 5, 5: 5 };
interface Flag {
  shape: FlagShape;
  fabric: Fabric;
}

const def: ActivityDef = {
  id: 'garland',
  track: 'both',
  kind: 'delight',

  async run(ctx) {
    const { root, scope, rng } = ctx;
    ctx.caption('act_garland');
    const count = FLAGS[ctx.level];
    const shape = ctx.draw(ctx.supplies(FLAG_SHELF));
    /** Grown up: the two flags on offer differ in shape and in stuff as well. */
    const more = ctx.level >= 4;
    const shapes = rng.shuffle(ctx.supplies(FLAG_SHELF));
    const textures = rng.shuffle(ctx.supplies(TEXTURES_SHELF));
    const chosen: Flag[] = [];

    const colours = rng.shuffle(ctx.supplies(COLOURS).filter((c) => c !== 'white'));
    const patterns = rng.shuffle(ctx.supplies(PATTERNS_SHELF));
    /** Two flags to choose between, never the same colour. */
    const offers: Array<[Flag, Flag]> = Array.from({ length: count }, (_, i) => {
      const flag = (k: number): Flag => {
        const color: DyeColor = colours[(i * 2 + k) % colours.length];
        return { shape: more ? shapes[(i * 2 + k) % shapes.length] : shape, fabric: fabric(color, { pattern: patterns[(i * 2 + k) % patterns.length], ...(more ? { texture: textures[(i * 2 + k) % textures.length] } : {}) }) };
      };
      return [flag(0), flag(1)];
    });

    const halves = await sideBySide(ctx, {
      p1: {
        lineId: 'act_garland_flags',
        set(side, area) {
          const line = { x: area.all.x + 8, y: 126, w: area.all.w - 16, depth: 14 };
          const pitch = line.w / count;
          const size = Math.min(76, pitch - 4);
          box(side.root, { x: line.x, y: line.y, w: line.w, h: line.depth + 12 }, '', lineSvg(line.w, line.depth));
          const room = area.beside;
          const w = 96;
          const tray = { x: room.x + (room.w - 2 * w - 18) / 2, y: room.y + room.h - 116 };
          box(side.root, { x: room.x, y: room.y + room.h - 56, w: room.w, h: 56 }, '', basketSvg());
          return async () => {
            for (let i = 0; i < count; i += 1) {
              const k = (i + 0.5) / count;
              const h = (size * FLAG.h) / FLAG.w;
              const to = { x: line.x + line.w * k - size / 2, y: line.y + sag(k, line.depth) - 1, w: size, h };
              const parts = offers[i].map((f, j) =>
                makePart(side.root, { rect: { x: tray.x + j * (w + 18), y: tray.y, w, h: (w * FLAG.h) / FLAG.w }, to, markup: flagSvg(f.shape, f.fabric), cls: 'act-part--bare' }),
              );
              parts.forEach((p, j) => side.somethingNew(FLAG_SHELF, offers[i][j].shape, p.el) || side.somethingNew(PATTERNS_SHELF, offers[i][j].fabric.pattern, p.el));
              await fitParts(side, parts, {
                need: 1,
                onFit(part) {
                  const n = parts.indexOf(part);
                  chosen.push(offers[i][n]);
                  audio.sfx('rustle');
                  const rest = parts[1 - n].el;
                  void animate(rest, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, scope).then(() => rest.remove());
                },
              });
            }
          };
        },
      },
      p2: {
        lineId: 'act_garland_pegs',
        set(side, area) {
          const a = area.above;
          box(side.root, { x: a.x + 6, y: 222, w: a.w - 12, h: 40 }, '', beamSvg(a.w - 12));
          const pegs = [0, 1, 2].map((i) => makeNail(side, side.root, { x: a.x + a.w / 2 + (i - 1) * 106, y: 200, taps: TAPS[ctx.level], metal: 'gold' }));
          return () => workAll(side, pegs);
        },
      },
    });

    // Saved the moment both are done; the first flag last, because it stands for the line on the lawn.
    const home = chosen.map((f, i): HomePiece => ({ id: `garland.${i + 1}`, style: f.shape, fabric: f.fabric, trim: { kind: 'none', color: 'white' }, by: 'both' })).reverse();
    ctx.keep({ home });

    // The whole line, up between its poles.
    await halves.clear();
    ctx.caption('act_garland_up');
    const wide = { x: 60, w: 574, depth: 44 };
    const size = Math.min(104, wide.w / count - 14);
    const rope = sprite('', wide.w, 200, 0, 0);
    rope.style.transform = `translate(${U(wide.x)}, ${U(170)})`;
    const holder = rope.firstElementChild instanceof HTMLElement ? rope.firstElementChild : rope;
    box(holder, { x: 0, y: 0, w: wide.w, h: wide.depth + 12 }, '', lineSvg(wide.w, wide.depth));
    chosen.forEach((f, i) => {
      const k = (i + 0.5) / chosen.length;
      box(holder, { x: wide.w * k - size / 2, y: sag(k, wide.depth) - 1, w: size, h: (size * FLAG.h) / FLAG.w }, '', flagSvg(f.shape, f.fabric));
    });
    root.append(rope);
    for (const x of [wide.x - 15, wide.x + wide.w - 15]) box(root, { x, y: 150, w: 30, h: 216 }, '', poleSvg(216));
    const put = (y: number): string => `translate(${U(wide.x)}, ${U(y)})`;
    audio.sfx('starStop');
    await animate(rope, motion.reduced ? [{ transform: put(170), opacity: 0 }, { transform: put(170), opacity: 1 }] : [{ transform: put(290), opacity: 0 }, { transform: put(290), opacity: 1, offset: 0.2 }, { transform: put(170), opacity: 1 }], { duration: 1600, easing: EASE }, scope);
    ctx.sparkles({ x: 200, y: 220 }, 5);
    ctx.sparkles({ x: 494, y: 220 }, 5);
    await scope.wait(1500);
    return { creations: { home } };
  },
};

export default def;

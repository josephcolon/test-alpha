/**
 * Room maker (player one track, delight): a room in the tower for a friend.
 *   who     a friend, each with a bed of their own shape
 *   in      the furniture comes out of its boxes
 *   wall    a roll of wallpaper for each side; it unrolls down the wall
 *   cloth   curtains, bed cover, rug and lampshade in chosen cloth
 *   lights  (from level 4) hammer in three hooks and hang a string of lights
 *   extra   little things, exactly where she likes them
 * Then the lamp goes on, the curtains close and the friend goes to bed in it.
 * The room is kept and stands on the lawn at home.
 */
import { clothSampleSvg } from '../../art';
import { chunkyStar, circle, rect, svg } from '../../art/toy';
import { audio } from '../../audio';
import { animate, EASE, EASE_OUT, motion } from '../../core/anim';
import { fabric, safeFabric } from '../../core/creations';
import { el, U } from '../../core/dom';
import { COLOURS, PATTERNS_SHELF, TEXTURES_SHELF } from '../../core/supplies';
import type { Fabric } from '../../core/types';
import { popIn } from '../../ui/fx';
import {
  bedLayer, BEDS, BOXES, CRITTERS, critterSvg, curtainLayer, EXTRA_AREA, EXTRA_GAP, EXTRA_LEAST, EXTRA_MOST, EXTRA_NICE, extrasLayer, EXTRAS, extraSvg, extraTray, guestCardSvg,
  HOOKS, lampLayer, layerSvg, lightsCardSvg, lightsLayer, paperSvg, planLights, PIECE_AT, pieceSvg, plainRoom, planGuests, rollSvg, roomPieces, rugLayer, safeRoom, shellLayer, skirtingLayer, TOWER, towerSvg, windowLayer, type PieceId, type RoomLook,
} from '../draw-room-maker';
import { TOOL_PICTURES } from '../hands-art';
import { fitParts, makeNail, makePart, tapButton, workAll, type Handy } from '../hands';
import { box, progressed, type ActivityDef, type ActivityOutcome } from '../kit';
import { cellsAt, chooseCard, fadeOut, hop, paintTable, PIC, picAt, picture, placeTable, STEPS, type PaintPart } from '../makeover';
import { boltsFor, clothBolts } from '../makeover-plan';
import { project, type Step } from '../project';
import { handOver, mx } from '../studio';

type Layer = 'shell' | 'wall' | 'skirting' | 'window' | 'curtain' | 'lights' | 'lamp' | 'rug' | 'bed' | 'extras' | 'night';

const boxIcon = (): string => svg('0 0 60 60', rect(6, 20, 48, 36, 6, '#d9a877') + rect(6, 18, 48, 34, 6, '#efc697') + rect(25, 18, 10, 34, 0, '#e2b283') + rect(2, 12, 56, 12, 5, '#f7d9b4'));
const cosyIcon = (): string => svg('0 0 60 60', chunkyStar(30, 28, 22, '#ffd166', '#f2b233', '#fff1c9') + circle(50, 50, 6, '#f79ac0') + circle(10, 48, 5, '#7fd8d6'));

const def: ActivityDef = {
  id: 'room-maker',
  track: 'p1',
  kind: 'delight',
  favourite: true,

  async run(ctx): Promise<ActivityOutcome> {
    const { root, scope, rng, level } = ctx;
    const cloths = { colours: ctx.supplies(COLOURS), patterns: ctx.supplies(PATTERNS_SHELF), textures: ctx.supplies(TEXTURES_SHELF) };
    const guests = planGuests(rng, ctx.draw(ctx.supplies(BEDS)), ctx.supplies(CRITTERS), ctx.supplies(BEDS));
    const papers = clothBolts(rng, { ...cloths, textures: ['cotton'] }, boltsFor(level));
    const bolts = clothBolts(rng, cloths, boltsFor(level));
    const tray = extraTray(rng, ctx.supplies(EXTRAS));
    const strings = planLights(rng.fork('lights'), cloths.colours);
    const boxes = BOXES[level];
    let look: RoomLook = plainRoom(guests[0]);
    const inside = new Set<PieceId>();

    const pic = picAt(ctx);
    /* The tower stands there from the start, its room empty. */
    const tower = box(root, { x: pic.x - TOWER.x, y: pic.y - TOWER.y, w: TOWER.w, h: TOWER.h }, 'mk-tower', towerSvg());
    const room = picture<Layer>(ctx, pic, ['shell', 'wall', 'skirting', 'window', 'curtain', 'lights', 'lamp', 'rug', 'bed', 'extras', 'night'], 'mk-tower-room');
    const papersOn = [0, 1].map((i) => {
      const strip = el('div', { class: 'mk-clip' });
      strip.style.cssText = `left:${U(i * 120)};top:0;width:${U(120.4)};height:${U(172)}`;
      room.layer.wall.append(strip);
      return strip;
    });
    const draw = (l: PieceId | 'extras'): void => {
      if (l === 'extras') room.set('extras', layerSvg(extrasLayer(look.extras)));
      else if (!inside.has(l)) room.set(l, '');
      else room.set(l, layerSvg(l === 'bed' ? bedLayer(look.bed, look.cover) : l === 'rug' ? rugLayer(look.rug) : l === 'lamp' ? lampLayer(look.lamp) : curtainLayer(look.curtain)));
    };
    room.set('shell', layerSvg(shellLayer()));
    room.set('skirting', layerSvg(skirtingLayer()));
    room.set('window', layerSvg(windowLayer()));
    /** Paper on one side of the wall: it unrolls from the top. */
    const paper = (i: number, f: Fabric, quick = false): void => {
      look.wall[i] = f;
      const sheet = el('div', { class: 'mk-layer' });
      sheet.innerHTML = paperSvg(f);
      papersOn[i].append(sheet);
      while (papersOn[i].childElementCount > 2) papersOn[i].firstElementChild?.remove();
      if (quick) return;
      void animate(sheet, motion.reduced ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: 'translateY(-100%)' }, { transform: 'translateY(0)' }], { duration: 560, easing: EASE_OUT }, scope);
    };

    let friend: HTMLElement | null = null;
    const moveIn = (quick = false): void => {
      friend = box(root, { x: pic.x + 22, y: pic.y + 118, w: 72, h: 102 }, 'mk-friend', critterSvg(look.who));
      if (!quick) void popIn(friend, scope);
    };
    /** The friend waits outside while the paper goes up and things are placed. */
    const away = (on: boolean): void => {
      if (friend) void animate(friend, [{ opacity: on ? 1 : 0 }, { opacity: on ? 0 : 1 }], { duration: 320 }, scope);
    };
    /** Cloth that has just come into reach gets its sparkle. */
    const news = (f: Fabric, on: HTMLElement): void => {
      if (!ctx.somethingNew(PATTERNS_SHELF, f.pattern, on) && !ctx.somethingNew(TEXTURES_SHELF, f.texture, on)) ctx.somethingNew(COLOURS, f.color, on);
    };

    const steps: Step[] = [
      {
        id: 'who',
        caption: 'act_room_maker_who',
        icon: critterSvg(guests[0].who),
        async run() {
          for (const n of [tower, room.el]) n.style.opacity = '0';
          const i = await chooseCard(ctx, guests.map(guestCardSvg), 176, (cards) =>
            cards.forEach((c, k) => void (ctx.somethingNew(CRITTERS, guests[k].who, c) || ctx.somethingNew(BEDS, guests[k].bed, c))),
          );
          look = plainRoom(guests[i]);
          await Promise.all([tower, room.el].map((n) => animate(n, [{ opacity: 0 }, { opacity: 1 }], { duration: 360 }, scope)));
          moveIn();
        },
      },
      {
        id: 'in',
        caption: 'act_room_maker_in',
        icon: boxIcon(),
        async run() {
          if (!boxes.includes('curtain')) {
            inside.add('curtain');
            draw('curtain');
          }
          const parts = boxes.map((id, i) => {
            const at = PIECE_AT[id];
            const part = makePart(root, { rect: cellsAt(ctx)[i], to: { x: pic.x + at.x, y: pic.y + at.y, w: at.w, h: at.h }, markup: pieceSvg(id, look), cls: 'mk-box' });
            part.el.dataset.piece = id;
            void popIn(part.el, scope, 360);
            return part;
          });
          await fitParts(ctx, parts, {
            onFit(p) {
              const id = p.el.dataset.piece as PieceId;
              inside.add(id);
              draw(id);
              p.el.style.opacity = '0';
              // The friend is pleased with every single thing.
              if (friend) void hop(ctx, friend, 1, 12);
            },
          });
          for (const p of parts) p.el.remove();
        },
      },
      {
        id: 'wall',
        caption: 'act_room_maker_wall',
        icon: rollSvg(papers[0]),
        help: handOver(ctx, papers.slice(0, 4).map(rollSvg)),
        async run() {
          away(true);
          await paintTable<Fabric>(ctx, {
            items: papers,
            art: rollSvg,
            shown: news,
            sound: 'rustle',
            parts: [0, 1].map((i): PaintPart<Fabric> => ({ id: `wall-${i + 1}`, at: { x: 4 + i * 124, y: 0, w: 103, h: 172 }, apply: (f) => paper(i, f) })),
          });
        },
      },
      {
        id: 'cloth',
        caption: 'act_room_maker_cloth',
        icon: clothSampleSvg(fabric('pink', { pattern: 'dots' })),
        help: handOver(ctx, bolts.slice(0, 4).map(clothSampleSvg)),
        run() {
          const swish = (l: PieceId, from: string): void => void (motion.reduced || animate(room.layer[l], [{ transform: from }, { transform: 'none' }], { duration: 420, easing: EASE_OUT }, scope));
          const part = (id: PieceId, at: PaintPart<Fabric>['at'], key: 'curtain' | 'lamp' | 'rug' | 'cover', from: string): PaintPart<Fabric> => ({
            id,
            at,
            apply(f) {
              look[key] = f;
              draw(id);
              swish(id, from);
            },
          });
          return paintTable<Fabric>(ctx, {
            items: bolts,
            art: clothSampleSvg,
            shown: news,
            sound: 'rustle',
            parts: [
              part('curtain', { x: 4, y: 14, w: 114, h: 116 }, 'curtain', 'translateY(-1.4%)'),
              part('lamp', { x: 138, y: 0, w: 92, h: 90 }, 'lamp', 'translateY(-2%)'),
              part('rug', { x: 4, y: 164, w: 84, h: 86 }, 'rug', 'translateX(-2%)'),
              part('bed', { x: 106, y: 148, w: 125, h: 102 }, 'cover', 'translateY(-2.4%)'),
            ],
          });
        },
      },
      ...(level >= 4
        ? [{
            id: 'lights',
            caption: 'act_room_maker_lights',
            icon: lightsCardSvg(strings[0]),
            help: handOver(ctx, [TOOL_PICTURES.hammer()]),
            async run() {
              for (const n of [tower, room.el]) void animate(n, [{ opacity: 1 }, { opacity: 0 }], { duration: 260 }, scope);
              const i = await chooseCard(ctx, strings.map(lightsCardSvg), 110);
              await Promise.all([tower, room.el].map((n) => animate(n, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 }, scope)));
              ctx.caption('hammer_in');
              const nails = HOOKS.map((h) => makeNail(ctx, root, { x: pic.x + h.x, y: pic.y + h.y - 80 * 0.28, size: 80, taps: 3, metal: 'gold' }));
              await workAll(ctx, nails);
              // Up goes the string, and it swings a little.
              look.lights = strings[i];
              room.set('lights', layerSvg(lightsLayer(strings[i], true)));
              for (const n of nails) n.el.remove();
              audio.sfx('room-maker.lamp');
              await animate(room.layer.lights, motion.reduced ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: 'translateY(-14%)', opacity: 0 }, { transform: 'translateY(1.6%)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: 600, easing: EASE_OUT }, scope);
              ctx.sparkles({ x: pic.x + 120, y: pic.y + 50 }, 6);
              await scope.wait(500);
            },
          } satisfies Step]
        : []),
      {
        id: 'extra',
        caption: 'act_room_maker_extra',
        icon: cosyIcon(),
        help: handOver(ctx, tray.slice(0, 4).map(extraSvg)),
        run: () =>
          placeTable(ctx, {
            items: tray,
            art: extraSvg,
            shown: (id, on) => void ctx.somethingNew(EXTRAS, id, on),
            area: EXTRA_AREA,
            gap: EXTRA_GAP,
            least: EXTRA_LEAST[level],
            most: EXTRA_MOST,
            nice: EXTRA_NICE,
            things: look.extras,
            draw: () => draw('extras'),
          }),
      },
    ];

    await project(ctx, steps, {
      strip: mx(ctx, STEPS),
      draft: {
        save: () => look,
        load(data, done) {
          const was = safeRoom(data, safeFabric);
          if (!was || !guests.some((g) => g.who === was.who && g.bed === was.bed)) return false;
          look = was;
          moveIn(true);
          if (done >= 2) for (const id of ['bed', 'rug', 'lamp', 'curtain'] as const) inside.add(id);
          for (const id of inside) draw(id);
          if (done >= 3) {
            look.wall.forEach((f, i) => paper(i, f, true));
            if (friend) friend.style.opacity = '0';
          }
          if (look.lights) room.set('lights', layerSvg(lightsLayer(look.lights, true)));
          draw('extras');
          return true;
        },
      },
    });
    const creations = { home: roomPieces(look) };
    ctx.keep(creations);

    /* Bedtime: the tower comes to the middle, one tap on the lamp, and good night. */
    const strip = root.querySelector<HTMLElement>('.act-steps');
    if (strip) void fadeOut(ctx, [strip]);
    ctx.caption('act_room_maker_night');
    // The whole stage belongs to the room now: to the middle, and larger.
    const K = 1.26;
    const centre = { x: pic.x + PIC.w / 2, y: pic.y + PIC.h / 2 };
    const close = `translate(${U(347 - centre.x)}, ${U(214 - centre.y)}) scale(${K})`;
    const bring = (n: HTMLElement, at: { x: number; y: number }): void => void (n.style.transformOrigin = `${U(centre.x - at.x)} ${U(centre.y - at.y)}`);
    bring(tower, { x: pic.x - TOWER.x, y: pic.y - TOWER.y });
    bring(room.el, pic);
    await Promise.all([tower, room.el].map((n) => animate(n, [{ transform: 'translate(0, 0) scale(1)' }, { transform: close }], { duration: motion.reduced ? 160 : 700, easing: EASE }, scope)));
    const lampAt = { x: 347 + (178 - PIC.w / 2) * K, y: 214 + (54 - PIC.h / 2) * K };
    const button = tapButton(root, { x: lampAt.x - 48, y: lampAt.y - 48, w: 96, h: 96 }, 'tool', 'mk-part');
    let on = 0;
    const lamp: Handy = {
      el: button,
      total: 1,
      get count() {
        return on;
      },
      step() {
        if (on) return false;
        on = 1;
        button.dataset.done = 'true';
        progressed(ctx);
        audio.sfx('room-maker.lamp');
        room.set('night', layerSvg(windowLayer(true) + curtainLayer(look.curtain) + rect(0, 0, 240, 250, 0, '#4c4684', { opacity: 0.3 }) + (look.lights ? lightsLayer(look.lights, true) : '') + lampLayer(look.lamp, true)));
        void animate(room.layer.night, [{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: EASE }, scope);
        return true;
      },
      hold() {},
    };
    await workAll(ctx, [lamp]);
    button.remove();

    ctx.caption('act_room_maker_sleep');
    const f = friend as HTMLElement | null;
    if (f) {
      // Into the room, up, and under the cover, in a box that is as large as the room is now.
      const inRoom = box(root, pic);
      inRoom.style.pointerEvents = 'none';
      bring(inRoom, pic);
      inRoom.style.transform = close;
      inRoom.append(f);
      f.style.left = U(22);
      f.style.top = U(118);
      const t = (x: number, y: number, k: number): string => `translate(${U(x)}, ${U(y)}) scale(${k})`;
      await animate(f, [{ opacity: 0, transform: t(0, 0, 1) }, { opacity: 1, transform: t(0, 0, 1) }], { duration: 360 }, scope);
      audio.sfx('step', { step: 3 });
      await animate(f, motion.reduced ? [{ opacity: 1, transform: t(0, 0, 1) }, { opacity: 0, transform: t(0, 0, 1) }] : [{ opacity: 1, transform: t(0, 0, 1) }, { opacity: 1, transform: t(74, -56, 0.9), offset: 0.6 }, { opacity: 0, transform: t(136, -18, 0.66) }], { duration: 900, easing: EASE }, scope);
      f.remove();
    }
    audio.sfx('flump');
    room.set('night', layerSvg(windowLayer(true) + curtainLayer(look.curtain, true) + rect(0, 0, 240, 250, 0, '#4c4684', { opacity: 0.3 }) + (look.lights ? lightsLayer(look.lights, true) : '') + lampLayer(look.lamp, true) + bedLayer(look.bed, look.cover, look.who)));
    await scope.wait(500);
    audio.sfx('room-maker.night');
    ctx.sparkles({ x: 347 + 90, y: 214 }, 6);
    await scope.wait(1500);
    return { creations };
  },
};

export default def;

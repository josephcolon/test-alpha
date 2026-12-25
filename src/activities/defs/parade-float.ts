/**
 * The parade float (done together). Player one track makes it beautiful: the
 * big figure, flowers for the arch, cloth and paint. Player two track makes it
 * go: wheels and bolts, a horn, balloons to blow up, later lamps and flags.
 * Then it rolls along the road between the two of them, with petals from one
 * end and the horn from the other, and friends wave.
 */
import { swatchSvg } from '../../art';
import { audio } from '../../audio';
import { animate, EASE, motion } from '../../core/anim';
import { fabric, safeFabric } from '../../core/creations';
import { el, U } from '../../core/dom';
import { COLOURS, PATTERNS_SHELF, TEXTURES_SHELF } from '../../core/supplies';
import type { DyeColor, Fabric, HomePiece } from '../../core/types';
import { sideOf } from '../../state';
import { characterSvg } from '../../ui/character';
import { bounce } from '../../ui/fx';
import type { Rect } from '../../world/layout';
import {
  balloonSvg, bloomSvg, BLOOMS, FIGURES, figureOnStepSvg, figureSvg, FLOAT, floatHornSvg, FLOAT_HORNS, FLOAT_SIZES, floatSvg, FLOAT_WHEELS, floatWheelSvg, poleFlagSvg, sidePanelSvg, wagonSvg,
  type Bloom, type Figure, type FloatHorn, type FloatWheel,
} from '../draw-parade-float';
import { offerCloths, stageBeamSvg, stageLampSvg } from '../draw-puppet-show';
import { petalBasketSvg, PETALS } from '../draw-together';
import { friendSvg } from '../draw-two';
import { fitParts, makeFastener, makeNail, makePart, makePump, workAll } from '../hands';
import { box, row, type ActivityDef } from '../kit';
import { FRIENDS } from '../plan-two';
import { bothEnds, drift, paintSide, pickOneOf, setting } from '../together-parts';
import { sideBySide } from '../together';
import { roomSvg } from '../draw-workshop';
import { TOOL_PICTURES } from '../hands-art';
import { scenery as room, vanish } from '../machines';
import { glad, makeWorld } from '../two';

const WAY = 620;

const def: ActivityDef = {
  id: 'parade-float',
  track: 'both',
  kind: 'delight',

  async run(ctx) {
    const { root, scope, rng } = ctx;
    ctx.caption('act_parade_float');
    const size = FLOAT_SIZES[ctx.level];
    const firstFigure = ctx.draw(ctx.supplies(FIGURES));
    const firstBloom = ctx.draw(ctx.supplies(BLOOMS));
    const cloths = offerCloths(ctx.supplies(COLOURS), ctx.supplies(PATTERNS_SHELF), ctx.supplies(TEXTURES_SHELF), 3, rng);
    const friends = rng.sample(FRIENDS, 4);
    const brights = rng.shuffle(['red', 'yellow', 'blue', 'green', 'pink', 'purple', 'orange', 'aqua'] as const) as DyeColor[];
    const pale = fabric('white', { accent: 'silver' });

    let figure: Figure = firstFigure;
    let body: Fabric = pale;
    let skirt: Fabric = pale;
    const blooms: Bloom[] = [];
    let wheel: FloatWheel = 'spokes';
    let horn: FloatHorn = 'trumpet';
    const wheelColor = brights[0];
    const hornColor = brights[1];
    const balloons = Array.from({ length: size.balloons }, (_, i) => brights[(i + 2) % brights.length]);
    const flags = size.poles ? [brights[3], brights[5]] : [];
    const place = room(ctx, roomSvg('garage', sideOf('p1') === 'left'));

    const halves = await sideBySide(ctx, {
      p1: {
        lineId: 'act_parade_float_dress',
        set(side, area) {
          const { above, beside } = area;
          const figures: Figure[] = [firstFigure, side.rng.pick(ctx.supplies(FIGURES).filter((f) => f !== firstFigure))];
          const others = side.rng.shuffle(ctx.supplies(BLOOMS).filter((b) => b !== firstBloom));
          const choices = Array.from({ length: size.blooms }, (_, i) => (i === 0 ? [firstBloom, others[0], others[1]] : [others[(i * 2) % others.length], others[(i * 2 + 1) % others.length], others[(i * 2 - 1) % others.length]]));
          const stepAt: Rect = { x: beside.x, y: 226, w: 97, h: 140 };
          const panelAt: Rect = { x: beside.x + 115, y: 226, w: 97, h: 140 };
          const panel = box(side.root, panelAt, 'tg-puppet', sidePanelSvg(blooms, pale));
          let stand: HTMLElement | null = null;
          const putFigure = (): HTMLElement => (stand = box(side.root, stepAt, 'tg-puppet', figureOnStepSvg(figure, body)));
          const drawPanel = (): void => void (panel.innerHTML = sidePanelSvg(blooms, skirt));
          const chooseFigure = async (): Promise<void> => {
            const two = row(above, 2, 96, 40, 118, 98);
            const pick = await pickOneOf(side, figures.map((f, i) => ({ rect: two[i], markup: figureSvg(f), to: { x: stepAt.x + 4, y: stepAt.y + 20, w: 92, h: 94 } })));
            figure = figures[pick.index];
            const s = putFigure();
            side.somethingNew(FIGURES, figure, s);
            void bounce(s, scope, 0.4);
          };
          const addBlooms = async (): Promise<void> => {
            for (let i = 0; i < size.blooms; i += 1) {
              const three = row(above, 3, 84, 22, 122);
              const b = await pickOneOf(side, choices[i].map((c, k) => ({ rect: three[k], markup: bloomSvg(c), to: { x: panelAt.x + 24, y: panelAt.y - 4, w: 50, h: 50 } })), { onFit: () => audio.sfx('rustle') });
              blooms.push(choices[i][b.index]);
              panel.innerHTML = sidePanelSvg(blooms, pale);
              side.somethingNew(BLOOMS, choices[i][b.index], panel);
              void bounce(panel, scope, 0.4);
            }
          };
          const paintIt = async (): Promise<void> => {
            await paintSide(side, {
              swatches: cloths.map((f) => ({ value: f, markup: swatchSvg(f) })),
              at: row(above, 3, 84, 22, 122),
              regions: [
                {
                  rect: stepAt,
                  paint(f: Fabric) {
                    body = f;
                    if (!stand) return;
                    stand.innerHTML = figureOnStepSvg(figure, f);
                    void bounce(stand, scope, 0.3);
                  },
                },
                {
                  rect: panelAt,
                  paint(f: Fabric) {
                    skirt = f;
                    panel.innerHTML = sidePanelSvg(blooms, f);
                    void bounce(panel, scope, 0.3);
                  },
                },
              ],
            });
          };
          return {
            stages: [
              { icon: figureSvg(firstFigure), run: chooseFigure, restore: () => void putFigure() },
              { icon: bloomSvg(firstBloom), run: addBlooms, restore: drawPanel },
              { icon: swatchSvg(cloths[0]), run: paintIt, restore: drawPanel },
            ],
            draft: {
              save: () => ({ figure, blooms: [...blooms], body, skirt }),
              load(data, done) {
                const d = data as { figure?: unknown; blooms?: unknown; body?: unknown; skirt?: unknown } | null;
                const f = figures.find((k) => k === d?.figure);
                const flowers = (Array.isArray(d?.blooms) ? (d.blooms as unknown[]) : []).flatMap((b) => BLOOMS.items.find((x) => x.id === b)?.id ?? []);
                const [b, s] = [safeFabric(d?.body), safeFabric(d?.skirt)];
                if (!f || !b || !s || flowers.length !== (done >= 2 ? size.blooms : 0)) return false;
                figure = f;
                blooms.push(...flowers);
                // Not painted yet stays the very cloth that means "no colour chosen".
                if (done >= 3) [body, skirt] = [b, s];
                return true;
              },
            },
          };
        },
      },
      p2: {
        lineId: 'act_parade_float_build',
        set(side, area) {
          const { above, beside } = area;
          const mid = above.x + above.w / 2;
          const wheels = side.rng.sample(ctx.supplies(FLOAT_WHEELS), 2);
          const horns = side.rng.sample(ctx.supplies(FLOAT_HORNS), 2);
          const yard = setting(side);
          const wagon: Rect = { x: mid - 150, y: 156, w: 300, h: 90 };
          box(yard.root, wagon, '', wagonSvg());
          const hubs = [wagon.x + 62, wagon.x + 238];
          const R = 80;
          const putWheels = async (): Promise<void> => {
            // Two kinds of wheel lie ready: the first one taken settles which kind it is for both hubs.
            const lying = row(beside, 2, 88, 30, 274);
            const first = await pickOneOf(side, wheels.map((w, i) => ({ rect: lying[i], markup: floatWheelSvg(w, wheelColor), to: { x: hubs[0] - R / 2, y: 218 - R / 2, w: R, h: R } })));
            wheel = wheels[first.index];
            const on = (x: number): HTMLElement => box(yard.root, { x: x - R / 2, y: 218 - R / 2, w: R, h: R }, '', floatWheelSvg(wheel, wheelColor));
            side.somethingNew(FLOAT_WHEELS, wheel, on(hubs[0]));
            const second = makePart(side.root, { rect: lying[first.index], to: { x: hubs[1] - R / 2, y: 218 - R / 2, w: R, h: R }, markup: floatWheelSvg(wheel, wheelColor), cls: 'act-part--bare' });
            await fitParts(side, [second]);
            on(hubs[1]);
            second.el.remove();
            await workAll(side, hubs.map((x) => makeFastener(side, yard.root, { x, y: 206, size: 84, kind: 'bolt', dir: 'in', metal: 'gold' })));
            await yard.leave();
          };
          const beam: Rect = { x: above.x + 6, y: 214, w: above.w - 12, h: 46 };
          const mountHorn = async (): Promise<void> => {
            // A horn, screwed on tight, and tried.
            const bench = setting(side);
            box(bench.root, beam, '', stageBeamSvg(beam.w));
            const h = await pickOneOf(side, row(above, 2, 92, 40, 120).map((r, i) => ({ rect: r, markup: floatHornSvg(horns[i], hornColor), to: { x: mid - 106, y: 144, w: 86, h: 86 } })), { keep: true });
            horn = horns[h.index];
            side.somethingNew(FLOAT_HORNS, horn, h.el);
            await workAll(side, [makeFastener(side, bench.root, { x: mid + 34, y: 214, kind: 'screw', dir: 'in' })]);
            audio.sfx('parade-float.horn');
            void bounce(h.el.firstElementChild as HTMLElement, scope, 0.5);
            await scope.wait(500);
            void animate(h.el, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, scope).then(() => h.el.remove());
            await bench.leave();
          };
          const hangLamps = async (): Promise<void> => {
            const lights = setting(side);
            const pitch = size.lamps === 3 ? 106 : 150;
            const xs = Array.from({ length: size.lamps }, (_, i) => mid + (i - (size.lamps - 1) / 2) * pitch);
            const lamps = xs.map((x) => box(lights.root, { x: x - 40, y: 124, w: 80, h: 74 }, '', stageLampSvg('gold', false)));
            box(lights.root, beam, '', stageBeamSvg(beam.w));
            const screws = xs.map((x) => makeFastener(side, lights.root, { x, y: 218, size: 86, kind: 'screw', dir: 'in' }));
            await workAll(side, screws, {
              onDone(item) {
                lamps[screws.indexOf(item)].innerHTML = stageLampSvg('gold', true);
                audio.sfx('glow', { gain: 0.5 });
              },
            });
            await lights.leave();
          };
          const nailFlags = async (): Promise<void> => {
            const deck = setting(side);
            box(deck.root, { ...beam, y: 230 }, '', stageBeamSvg(beam.w));
            const xs = [mid - 84, mid + 84];
            const poles = xs.map((x, i) => box(deck.root, { x: x - 62, y: 150, w: 44, h: 88 }, '', poleFlagSvg(flags[i])));
            await workAll(side, xs.map((x) => makeNail(side, deck.root, { x, y: 208, metal: 'gold' })), { onDone: (_, k) => void bounce(poles[k - 1], scope, 0.4) });
            await deck.leave();
          };
          const blowBalloons = async (): Promise<void> => {
            // Balloons, blown up all together.
            const air = setting(side);
            const bunch = balloons.map((c, i) => {
              const n = balloons.length;
              const x = mid + (i - (n - 1) / 2) * Math.min(56, 300 / n);
              const b = box(air.root, { x: x - 27, y: 126 + (i % 2) * 22, w: 54, h: 76 }, 'tg-balloon', balloonSvg(c));
              b.style.transform = 'scale(0.36)';
              return b;
            });
            const pump = makePump(side, air.root, {
              rect: { x: beside.x + (beside.w - 96) / 2, y: 252, w: 96, h: 112 },
              pushes: size.pushes,
              onAir(f) {
                bunch.forEach((b, i) => scope.after(i * 40, () => void (b.style.transform = `scale(${0.36 + 0.64 * f})`), 'anim'));
              },
            });
            await workAll(side, [pump]);
            void Promise.all(bunch.map((b) => glad(b.firstElementChild as HTMLElement, scope, 1)));
            await scope.wait(500);
          };
          return {
            stages: [
              { icon: floatWheelSvg(wheels[0], wheelColor), run: putWheels, restore: () => yard.root.remove() },
              { icon: floatHornSvg(horns[0], hornColor), run: mountHorn },
              ...(size.lamps ? [{ icon: stageLampSvg('gold', true), run: hangLamps }] : []),
              ...(size.poles ? [{ icon: poleFlagSvg(flags[0]), run: nailFlags }] : []),
              { icon: balloonSvg(balloons[0]), run: blowBalloons },
            ],
            draft: {
              save: () => ({ wheel, horn }),
              load(data) {
                const d = data as { wheel?: unknown; horn?: unknown } | null;
                const [w, h] = [wheels.find((k) => k === d?.wheel), horns.find((k) => k === d?.horn)];
                if (!w) return false;
                wheel = w;
                if (h) horn = h;
                return true;
              },
            },
          };
        },
      },
    });

    if (!blooms.length) blooms.push(firstBloom);
    if (body === pale) body = cloths[0];
    if (skirt === pale) skirt = cloths[1];
    const none = { kind: 'none', color: 'white' } as const;
    const home: HomePiece[] = [
      { id: 'parade-float.skirt', style: blooms.join('.'), fabric: skirt, trim: none, by: 'p1' },
      { id: 'parade-float.wheels', style: `${wheel}.${horn}.${size.lamps}`, fabric: fabric(wheelColor, { accent: hornColor }), trim: none, by: 'p2' },
      ...balloons.map((c, i): HomePiece => ({ id: `parade-float.b${i + 1}`, style: 'balloon', fabric: fabric(c), trim: none, by: 'p2' })),
      // The figure is saved last: it stands for the whole float.
      { id: 'parade-float.figure', style: `${figure}.${balloons.length}`, fabric: body, trim: none, by: 'both' },
    ];
    ctx.keep({ home });

    // The friends' places are where the parade ends: two over the first in line, two over the last.
    // Out on the road, the float between the two of them.
    const world = makeWorld(ctx, WAY);
    const seats = friends.map((f, i) => world.place({ x: [22, 104, 518, 600][i], y: 192 + (i % 2) * 8, w: 74, h: 89 }, friendSvg(f)));
    await Promise.all([halves.clear(), vanish(place, scope, 500), world.show()]);
    ctx.caption('act_parade_float_go');
    const ends = bothEnds(ctx, { chars: false });
    const lead = sideOf('p1') === 'left' ? 'p2' : 'p1';
    const convoy = el('div', { class: 'act-box is-rolling' });
    Object.assign(convoy.style, { left: '0', top: '0', width: '100%', height: '100%' });
    root.append(convoy);
    const float = box(convoy, { x: 187, y: 364 - FLOAT.ground, w: FLOAT.w, h: FLOAT.h }, '', floatSvg({ figure, body, skirt, blooms, wheel, wheelColor, horn, hornColor, lamps: size.lamps, balloons, flags }));
    for (const p of ['p1', 'p2'] as const) {
      const holder = box(convoy, { x: p === lead ? 508 : 48, y: 248, w: 138, h: 115 }, 'tg-char');
      const inner = el('div', { class: 'tg-char-in' });
      inner.innerHTML = characterSvg(p, { decor: ctx.req.decor });
      holder.append(inner);
      ends.chars[p] = inner;
    }
    const from = motion.reduced ? 0 : -720;
    await animate(convoy, [{ transform: `translateX(${U(from)})`, opacity: motion.reduced ? 0 : 1 }, { transform: 'translateX(0)', opacity: 1 }], { duration: 1500, easing: EASE }, scope);

    ctx.caption('act_parade_float_play');
    const TAPS = 4;
    let done = 0;
    const onward = (): void => {
      done += 1;
      world.to(done / (2 * TAPS), 1300);
    };
    await ends.play({
      p1: {
        markup: petalBasketSvg(),
        taps: TAPS,
        onTap(n) {
          audio.sfx('parade-float.petals', { step: n });
          drift(ctx, PETALS, { x: 190, w: 320, y: 128, fall: 150, count: 7 });
          onward();
        },
      },
      p2: {
        markup: floatHornSvg(horn, hornColor),
        taps: TAPS,
        onTap(n) {
          audio.sfx('parade-float.horn', { step: n });
          void glad(float, scope, 1);
          onward();
        },
      },
    });
    await scope.wait(1100);
    convoy.classList.remove('is-rolling');
    // Friends by the road wave as it goes by.
    ctx.caption('act_parade_float_wave');
    audio.sfx('starStop');
    seats.forEach((s, i) => scope.after(i * 110, () => void glad(s, scope, motion.reduced ? 1 : 2)));
    drift(ctx, PETALS, { x: 120, w: 454, y: 124, fall: 190, count: 12 });
    void bounce(ends.chars.p1, scope, 0.8);
    void bounce(ends.chars.p2, scope, 0.8);
    await scope.wait(1700);
    return { creations: { home } };
  },
};

export default def;

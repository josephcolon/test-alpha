/**
 * The puppet show (done together). Player one track paints it: which scenery,
 * who plays, what they wear. Player two track builds it: bolts, the sign on
 * the roof, lamps, and the crank that opens the curtain. Then the show plays,
 * with music at one end and coloured light at the other.
 *
 * It grows by a second puppet, more hats, bolts, lamps and nails, and by
 * puppets, hats, scenery and signs coming into reach.
 */
import { audio } from '../../audio';
import { animate, EASE, motion } from '../../core/anim';
import { fabric, safeFabric } from '../../core/creations';
import { el, U } from '../../core/dom';
import { COLOURS, PATTERNS_SHELF, TEXTURES_SHELF } from '../../core/supplies';
import type { DyeColor, Fabric, HomePiece } from '../../core/types';
import { bounce } from '../../ui/fx';
import type { Rect } from '../../world/layout';
import { swatchSvg } from '../../art';
import {
  boardSceneSvg, curtainSvg, hatSvg, offerCloths, offerPuppets, PALE, PUPPET_HATS, PUPPET_SIZES, PUPPETS, puppetSvg, SCENERIES, scenerySvg, signSvg, STAGE_SIGNS, stageBeamSvg, stageLampSvg, THEATRE, theatreSvg,
  type PuppetHat, type PuppetKind, type Scenery, type StageSign,
} from '../draw-puppet-show';
import { crankWheelSvg, lampSvg, musicBoxSvg, PETALS } from '../draw-together';
import { makeFastener, makeNail, workAll } from '../hands';
import { box, row, type ActivityDef } from '../kit';
import { arrive, bothEnds, drift, makeCrank, paintSide, pickOneOf, setting, SHOW } from '../together-parts';
import { sideBySide } from '../together';
import { sideOf } from '../../state';
import { roomSvg } from '../draw-workshop';
import { TOOL_PICTURES } from '../hands-art';
import { scenery as room, vanish } from '../machines';
import { glide } from '../two';

interface Player {
  kind: PuppetKind;
  hat: PuppetHat | null;
  gown: Fabric;
}
const LIGHTS: readonly DyeColor[] = ['yellow', 'pink', 'aqua', 'purple'];

const def: ActivityDef = {
  id: 'puppet-show',
  track: 'both',
  kind: 'delight',

  async run(ctx) {
    const { root, scope, rng } = ctx;
    ctx.caption('act_puppet_show');
    const size = PUPPET_SIZES[ctx.level];
    const scene = ctx.draw(ctx.supplies(SCENERIES));
    const lead = ctx.draw(ctx.supplies(PUPPETS));
    const firstHat = ctx.draw(ctx.supplies(PUPPET_HATS));
    const cloths = offerCloths(ctx.supplies(COLOURS), ctx.supplies(PATTERNS_SHELF), ctx.supplies(TEXTURES_SHELF), 4, rng);

    // What the two of them make.
    let scenery: Scenery = scene;
    let sign: StageSign = 'star';
    let curtain: Fabric = size.puppets === 2 ? cloths[3] : fabric('red', { accent: 'yellow', pattern: 'stripes' });
    const players: Player[] = [];
    let drape: () => void = () => {};
    const place = room(ctx, roomSvg('theatre', sideOf('p1') === 'left'));

    const halves = await sideBySide(ctx, {
      p1: {
        lineId: 'act_puppet_show_dress',
        set(side, area) {
          const { above, beside } = area;
          const scenes: [Scenery, Scenery] = [scene, side.rng.pick(ctx.supplies(SCENERIES).filter((s) => s !== scene))];
          const pairs = offerPuppets(ctx.supplies(PUPPETS), lead, size.puppets, side.rng);
          const others = side.rng.shuffle(ctx.supplies(PUPPET_HATS).filter((h) => h !== firstHat));
          const hatOffers = Array.from({ length: size.hats }, (_, i) => (i === 0 ? [firstHat, others[0], others[1]] : [others[2] ?? others[0], others[3] ?? others[1], others[1]]));
          const floor: Rect = { x: beside.x, y: 235, w: 212, h: 131 };
          const spot = (i: number): Rect => ({ x: beside.x + (size.puppets === 2 ? [8, 116][i] : 12), y: 232, w: 88, h: 132 });
          const look = (p: Player): string => puppetSvg(p.kind, p.gown, p.hat);
          // An easel for the scenery, waiting.
          const easel = box(side.root, floor, 'tg-ghost');
          const stood: HTMLElement[] = [];
          const hang = (): void => void (easel.innerHTML = boardSceneSvg(scenery));
          const stand = (p: Player): HTMLElement => {
            const node = box(side.root, spot(stood.length), 'tg-puppet', look(p));
            stood.push(node);
            return node;
          };
          const setScenery = async (): Promise<void> => {
            const boards = row(above, 2, 142, 18, 126, 88);
            const s = await pickOneOf(side, scenes.map((k, i) => ({ rect: boards[i], markup: boardSceneSvg(k), to: floor })), { onFit: () => audio.sfx('rustle') });
            scenery = scenes[s.index];
            hang();
            side.somethingNew(SCENERIES, scenery, easel);
          };
          const choosePuppets = async (): Promise<void> => {
            for (let i = 0; i < size.puppets; i += 1) {
              const [a, b] = row(above, 2, 80, 40, 118, 120);
              const pick = await pickOneOf(side, [a, b].map((r, k) => ({ rect: r, markup: puppetSvg(pairs[i][k], PALE, null), to: spot(i) })));
              const p: Player = { kind: pairs[i][pick.index], hat: null, gown: PALE };
              players.push(p);
              const node = stand(p);
              side.somethingNew(PUPPETS, p.kind, node);
              void bounce(node, scope, 0.6);
            }
          };
          const chooseHats = async (): Promise<void> => {
            for (let i = 0; i < size.hats; i += 1) {
              const at = spot(i);
              const three = row(above, 3, 84, 22, 126);
              const pick = await pickOneOf(side, hatOffers[i].map((h, k) => ({ rect: three[k], markup: hatSvg(h), to: { x: at.x + 14, y: at.y - 27, w: 60, h: 60 } })));
              players[i].hat = hatOffers[i][pick.index];
              stood[i].innerHTML = look(players[i]);
              side.somethingNew(PUPPET_HATS, hatOffers[i][pick.index], stood[i]);
              void bounce(stood[i], scope, 0.6);
            }
          };
          const dress = async (): Promise<void> => {
            const three = row(above, 3, 84, 22, 122);
            const hung = size.puppets === 1 ? box(side.root, { x: beside.x + 122, y: 224, w: 84, h: 140 }, '', curtainSvg(PALE, 84, 136)) : null;
            await paintSide(side, {
              swatches: cloths.slice(0, 3).map((f) => ({ value: f, markup: swatchSvg(f) })),
              at: three,
              sound: 'rustle',
              regions: [0, 1].map((i) => ({
                rect: { x: beside.x + i * 115, y: 226, w: 97, h: 140 },
                paint(f: Fabric) {
                  if (i < players.length) {
                    players[i].gown = f;
                    stood[i].innerHTML = look(players[i]);
                    void bounce(stood[i], scope, 0.5);
                  } else if (hung) {
                    curtain = f;
                    hung.innerHTML = curtainSvg(f, 84, 136);
                    drape();
                  }
                },
              })),
            });
          };
          return {
            stages: [
              { icon: boardSceneSvg(scene), run: setScenery, restore: hang },
              { icon: puppetSvg(lead, PALE, null), run: choosePuppets, restore: () => players.forEach(stand) },
              { icon: hatSvg(firstHat), run: chooseHats, restore: () => players.forEach((p, i) => (stood[i].innerHTML = look(p))) },
              { icon: swatchSvg(cloths[0]), run: dress, restore: () => players.forEach((p, i) => (stood[i].innerHTML = look(p))) },
            ],
            draft: {
              save: () => ({ scenery, curtain, players: players.map((p) => ({ ...p })) }),
              load(data, done) {
                const d = data as { scenery?: unknown; curtain?: unknown; players?: unknown } | null;
                const set = scenes.find((k) => k === d?.scenery);
                const cloth = safeFabric(d?.curtain);
                const cast: Player[] = (Array.isArray(d?.players) ? (d.players as Array<Partial<Player> | null>) : []).flatMap((p) => {
                  const [kind, gown] = [PUPPETS.items.find((k) => k.id === p?.kind)?.id, safeFabric(p?.gown)];
                  return kind && gown ? [{ kind, gown, hat: PUPPET_HATS.items.find((h) => h.id === p?.hat)?.id ?? null }] : [];
                });
                if (!set || !cloth || cast.length !== (done >= 2 ? size.puppets : 0)) return false;
                scenery = set;
                curtain = cloth;
                players.push(...cast);
                return true;
              },
            },
          };
        },
      },
      p2: {
        lineId: 'act_puppet_show_build',
        set(side, area) {
          const { above, beside } = area;
          const mid = above.x + above.w / 2;
          const known = ctx.supplies(STAGE_SIGNS);
          const signs = side.rng.sample(known, 2);
          const glass = side.rng.shuffle(LIGHTS).slice(0, size.lamps);
          const beam: Rect = { x: above.x + 6, y: 206, w: above.w - 12, h: 46 };
          const first = setting(side);
          box(first.root, beam, '', stageBeamSvg(beam.w));
          const spread = size.bolts === 3 ? 106 : 150;
          const bolts = Array.from({ length: size.bolts }, (_, i) => makeFastener(side, first.root, { x: mid + (i - (size.bolts - 1) / 2) * spread, y: 214, kind: 'bolt', dir: 'in' }));
          const boltBeam = async (): Promise<void> => {
            await workAll(side, bolts);
            await first.leave();
          };
          const hangSign = async (): Promise<void> => {
            // A sign for the roof, and nails to hold it on the bigger stages.
            const roof = setting(side);
            box(roof.root, { ...beam, y: 246 }, '', stageBeamSvg(beam.w));
            const two = row(above, 2, 92, 40, 122);
            const s = await pickOneOf(side, two.map((r, i) => ({ rect: r, markup: signSvg(signs[i]), to: { x: mid - 38, y: size.nails ? 214 : 206, w: 76, h: 76 } })), { keep: true });
            sign = signs[s.index];
            side.somethingNew(STAGE_SIGNS, sign, s.el);
            if (size.nails) {
              const xs = size.nails === 2 ? [-104, 104] : [104];
              await workAll(side, xs.map((dx) => makeNail(side, roof.root, { x: mid + dx, y: 222, metal: 'gold' })));
            } else {
              await scope.wait(300);
            }
            void animate(s.el, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, scope).then(() => s.el.remove());
            await roof.leave();
          };
          const hangLamps = async (): Promise<void> => {
            // The lamps shine as soon as they are tight.
            const lights = setting(side);
            const pitch = size.lamps === 3 ? 106 : 150;
            const xs = glass.map((_, i) => mid + (i - (glass.length - 1) / 2) * pitch);
            const lamps = glass.map((c, i) => box(lights.root, { x: xs[i] - 40, y: 124, w: 80, h: 74 }, '', stageLampSvg(c, false)));
            box(lights.root, { ...beam, y: 214 }, '', stageBeamSvg(beam.w));
            const screws = xs.map((x) => makeFastener(side, lights.root, { x, y: 218, size: 86, kind: 'screw', dir: 'in' }));
            await workAll(side, screws, {
              onDone(item) {
                const i = screws.indexOf(item);
                lamps[i].innerHTML = stageLampSvg(glass[i], true);
                audio.sfx('puppet-show.light', { step: i + 1 });
              },
            });
            await lights.leave();
          };
          const openCurtain = async (): Promise<void> => {
            // The curtain, on its crank.
            const rig = setting(side);
            const opening: Rect = { x: above.x + 24, y: 126, w: above.w - 48, h: 104 };
            box(rig.root, { x: opening.x - 10, y: opening.y - 6, w: opening.w + 20, h: opening.h + 14 }, 'tg-frame');
            const inside = box(rig.root, opening, 'tg-clip tg-warm');
            const w = opening.w / 2 + 4;
            const left = box(inside, { x: 0, y: 0, w, h: opening.h }, 'tg-left');
            const right = box(inside, { x: opening.w - w, y: 0, w, h: opening.h }, 'tg-right');
            drape = () => {
              left.innerHTML = curtainSvg(curtain, w, opening.h);
              right.innerHTML = curtainSvg(curtain, w, opening.h);
            };
            drape();
            const crank = makeCrank(side, rig.root, {
              rect: { x: beside.x + (beside.w - 112) / 2, y: 252, w: 112, h: 112 },
              turns: size.turns,
              onTurn(p) {
                left.style.transform = right.style.transform = `scaleX(${(1 - 0.8 * p).toFixed(3)})`;
              },
            });
            await workAll(side, [crank]);
          };
          return {
            stages: [
              { icon: TOOL_PICTURES.bolt(), run: boltBeam, restore: () => first.root.remove() },
              { icon: signSvg(signs[0]), run: hangSign },
              { icon: stageLampSvg(glass[0], true), run: hangLamps },
              { icon: crankWheelSvg(), run: openCurtain },
            ],
            draft: {
              save: () => ({ sign }),
              load(data) {
                const known_ = signs.find((k) => k === (data as { sign?: unknown } | null)?.sign);
                if (known_) sign = known_;
                return true;
              },
            },
          };
        },
      },
    });

    if (players.length === 0) players.push({ kind: lead, hat: firstHat, gown: cloths[0] });
    const home: HomePiece[] = [
      ...players.map((p, i): HomePiece => ({ id: `puppet-show.${i + 1}`, style: `${p.kind}.${p.hat ?? 'none'}`, fabric: p.gown, trim: { kind: 'none', color: 'white' }, by: 'both' })),
      // The theatre itself comes last: it stands for the whole show on the lawn.
      { id: 'puppet-show.stage', style: `${scenery}.${sign}.${players.length}`, fabric: curtain, trim: { kind: 'none', color: 'white' }, by: 'both' },
    ];
    ctx.keep({ home });

    // The two halves together: the theatre, closed, and then the show.
    await Promise.all([halves.clear(), vanish(place, scope, 500)]);
    ctx.caption('act_puppet_show_open');
    const ends = bothEnds(ctx);
    const stage = el('div', { class: 'act-box tg-stage' });
    Object.assign(stage.style, { left: U(SHOW.x - 1), top: U(124), width: U(THEATRE.w), height: U(THEATRE.h) });
    const opening = box(stage, { x: THEATRE.x, y: THEATRE.y, w: 300, h: 150 }, 'tg-clip');
    box(opening, { x: 0, y: 0, w: 300, h: 150 }, '', scenerySvg(scenery));
    const beams = LIGHTS.map((c) => {
      const b = box(opening, { x: 0, y: 0, w: 300, h: 150 }, 'tg-beam', beamSvg(c));
      b.style.opacity = '0';
      return b;
    });
    const gap = 128;
    const folk = players.map((p, i) => {
      const holder = box(opening, { x: 150 - 44 + (i - (players.length - 1) / 2) * gap, y: 24, w: 88, h: 132 }, 'tg-puppet', puppetSvg(p.kind, p.gown, p.hat));
      holder.style.transform = `translateY(${U(130)})`;
      return holder;
    });
    const w = 154;
    const drapes = [box(opening, { x: 0, y: 0, w, h: 152 }, 'tg-left', curtainSvg(curtain, w, 146)), box(opening, { x: 300 - w, y: 0, w, h: 152 }, 'tg-right', curtainSvg(curtain, w, 146))];
    box(stage, { x: 0, y: 0, w: THEATRE.w, h: THEATRE.h }, '', theatreSvg(sign, curtain, size.bolts));
    root.append(stage);
    await arrive(ctx, stage, 50, 700);
    audio.sfx('puppet-show.open');
    for (const d of drapes) void animate(d, [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0.16)' }], { duration: 900, easing: EASE }, scope);
    await scope.wait(500);
    folk.forEach((f, i) => scope.after(i * 200, () => void glide(f, 0, 0, 1, 600, scope)));
    await scope.wait(900);

    /** One little dance, another at every tap. */
    const dance = (n: number): void => {
      folk.forEach((f, i) => {
        if (motion.reduced) return void animate(f, [{ opacity: 0.7 }, { opacity: 1 }], { duration: 300, hold: false }, scope);
        const s = i % 2 ? -1 : 1;
        const t = (x: number, y: number, r: number): string => `translate(${U(x)}, ${U(y)}) rotate(${r}deg)`;
        const moves: Keyframe[][] = [
          [{ transform: t(0, 0, 0) }, { transform: t(-14 * s, -4, -7 * s), offset: 0.3 }, { transform: t(14 * s, -4, 7 * s), offset: 0.7 }, { transform: t(0, 0, 0) }],
          [{ transform: t(0, 0, 0) }, { transform: t(0, -22, 0), offset: 0.3 }, { transform: t(0, 0, 0), offset: 0.6 }, { transform: t(0, -10, 0), offset: 0.8 }, { transform: t(0, 0, 0) }],
          [{ transform: t(0, 0, 0) }, { transform: t(26 * s, 0, 5 * s), offset: 0.5 }, { transform: t(0, 0, 0) }],
          [{ transform: t(0, 0, 0) }, { transform: t(0, 10, 12 * s), offset: 0.5 }, { transform: t(0, 0, 0) }],
        ];
        void animate(f, moves[(n - 1) % moves.length], { duration: 900, delay: i * 90, easing: EASE, hold: false }, scope);
      });
    };
    ctx.caption('act_puppet_show_play');
    let lit = -1;
    await ends.play({
      p1: {
        markup: musicBoxSvg(),
        taps: 4,
        onTap(n) {
          audio.sfx('puppet-show.tune', { step: n });
          dance(n);
        },
      },
      p2: {
        markup: lampSvg('yellow'),
        taps: 4,
        onTap(n) {
          audio.sfx('puppet-show.light', { step: n });
          const next = (n - 1) % beams.length;
          if (lit >= 0) void animate(beams[lit], [{ opacity: 1 }, { opacity: 0 }], { duration: 500 }, scope);
          void animate(beams[next], [{ opacity: 0 }, { opacity: 1 }], { duration: 500 }, scope);
          lit = next;
        },
      },
    });
    await scope.wait(500);
    // Everybody bows, and petals come down.
    ctx.caption('act_puppet_show_bow');
    dance(4);
    drift(ctx, PETALS, { x: 200, w: 294, y: 130, fall: 170, count: 10 });
    audio.sfx('starStop');
    void bounce(ends.chars.p1, scope, 0.8);
    void bounce(ends.chars.p2, scope, 0.8);
    await scope.wait(1700);
    return { creations: { home } };
  },
};

/** Two soft cones of light from above. */
function beamSvg(c: DyeColor): string {
  const fill = { yellow: '#ffe89a', pink: '#f9b3d0', aqua: '#a6ece8', purple: '#cfb6f8' }[c as string] ?? '#ffe89a';
  return `<svg viewBox="0 0 300 150"><path d="M40 -6L-6 150H130Z" fill="${fill}" opacity="0.36"/><path d="M260 -6L306 150H170Z" fill="${fill}" opacity="0.36"/><ellipse cx="150" cy="140" rx="120" ry="20" fill="${fill}" opacity="0.4"/></svg>`;
}

export default def;

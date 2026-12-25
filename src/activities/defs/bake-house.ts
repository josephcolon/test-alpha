/**
 * The bake house (done together). Player one track builds a cake: tier by
 * tier, something pretty on it, icing, and the cloth for the table. Player two
 * track bakes the buns: into the bowl, turn the mixer, count them into the
 * oven, pump the bellows, and (later on) bolt the serving cart together. Then
 * friends sit down, and both serve them.
 *
 * It grows by tiers, toppings, buns, guests and a cart, and by shapes and
 * sweets coming into reach.
 */
import { swatchSvg } from '../../art';
import { audio } from '../../audio';
import { animate, EASE, motion } from '../../core/anim';
import { fabric, safeFabric } from '../../core/creations';
import { el, U } from '../../core/dom';
import { COLOURS, PATTERNS_SHELF } from '../../core/supplies';
import type { Fabric, HomePiece } from '../../core/types';
import { bounce } from '../../ui/fx';
import type { Rect } from '../../world/layout';
import {
  BAKE_SIZES, bowlBackSvg, bowlFrontSvg, bunSvg, BUNS, CAKE, cakeSvg, cartSvg, doughSvg, hungClothSvg, ingredientSvg, INGREDIENTS, OVEN, ovenGlowSvg, ovenSvg, partyTableSvg, plateSvg, serverSvg, sliceSvg, tierSizes, tierSvg, TIERS, tongsSvg, toppingSvg, TOPPINGS, whiskSvg,
  type Cake, type TierStyle, type Topping,
} from '../draw-bake-house';
import { offerCloths } from '../draw-puppet-show';
import { PETALS } from '../draw-together';
import { friendSvg } from '../draw-two';
import { fitParts, makeFastener, makePart, makePump, workAll } from '../hands';
import { box, row, type ActivityDef } from '../kit';
import { FRIENDS } from '../plan-two';
import { arrive, bothEnds, drift, makeCrank, paintSide, pickOneOf, setting, SHOW } from '../together-parts';
import { sideBySide } from '../together';
import { sideOf } from '../../state';
import { roomSvg } from '../draw-workshop';
import { TOOL_PICTURES } from '../hands-art';
import { scenery as room, vanish } from '../machines';
import { glad, toss } from '../two';

const def: ActivityDef = {
  id: 'bake-house',
  track: 'both',
  kind: 'delight',

  async run(ctx) {
    const { root, scope, rng } = ctx;
    ctx.caption('act_bake_house');
    const size = BAKE_SIZES[ctx.level];
    const tierIds = ctx.supplies(TIERS);
    const firstTier = ctx.draw(tierIds);
    const firstTopping = ctx.draw(ctx.supplies(TOPPINGS));
    const bun = ctx.draw(ctx.supplies(BUNS));
    const guests = rng.sample(FRIENDS, size.guests);
    // Icing is smooth: colours and patterns, no wool and no velvet.
    const icings = offerCloths(ctx.supplies(COLOURS), ctx.supplies(PATTERNS_SHELF), ['cotton'], 4, rng);

    const cake: Cake = { tiers: [], toppings: [] };
    let tablecloth: Fabric = icings[3];
    const place_ = room(ctx, roomSvg('kitchen', sideOf('p1') === 'left'));

    const halves = await sideBySide(ctx, {
      p1: {
        lineId: 'act_bake_house_cake',
        set(side, area) {
          const { above, beside } = area;
          // Each tier is a choice of two shapes; each topping one of three.
          const shapes: Array<[TierStyle, TierStyle]> = Array.from({ length: size.tiers }, (_, i) => {
            const a = i === 0 ? firstTier : side.rng.pick(tierIds);
            return [a, side.rng.pick(tierIds.filter((t) => t !== a))];
          });
          const all = side.rng.shuffle(ctx.supplies(TOPPINGS).filter((t) => t !== firstTopping));
          const sweets: Topping[][] = Array.from({ length: size.toppings }, (_, i) => (i === 0 ? [firstTopping, all[0], all[1]] : [all[(i * 2) % all.length], all[(i * 2 + 1) % all.length], all[(i * 2 + 2) % all.length]]));
          const k = 0.86;
          const at: Rect = { x: beside.x + 106 - (CAKE.w * k) / 2, y: 364 - CAKE.h * k, w: CAKE.w * k, h: CAKE.h * k };
          const stand = box(side.root, at, 'tg-puppet', cakeSvg(cake));
          const draw = (): void => {
            stand.innerHTML = cakeSvg(cake);
          };
          const sizes = tierSizes(size.tiers);
          const pale = fabric('white', { accent: 'silver' });
          const stackTiers = async (): Promise<void> => {
            for (let i = 0; i < size.tiers; i += 1) {
              const two = row(above, 2, 116, 26, 120, 84);
              const s = sizes[i];
              const w = (s.w * k * 110) / 94;
              const mid = { x: at.x + at.w / 2, y: at.y + (176 - 24 + s.y - s.h / 2) * k };
              const pick = await pickOneOf(side, shapes[i].map((t, j) => ({ rect: two[j], markup: tierSvg(t, i, pale), to: { x: mid.x - w / 2, y: mid.y - (w * 84) / 116 / 2, w, h: (w * 84) / 116 } })), { onFit: () => audio.sfx('flump', { gain: 0.6 }) });
              cake.tiers.push({ style: shapes[i][pick.index], icing: null });
              draw();
              side.somethingNew(TIERS, shapes[i][pick.index], stand);
              void bounce(stand, scope, 0.3);
            }
          };
          const addToppings = async (): Promise<void> => {
            for (let i = 0; i < size.toppings; i += 1) {
              const three = row(above, 3, 84, 22, 120);
              const pick = await pickOneOf(side, sweets[i].map((t, j) => ({ rect: three[j], markup: toppingSvg(t), to: { x: at.x + at.w / 2 - 30, y: Math.max(at.y - 6, 214), w: 60, h: 60 } })));
              cake.toppings.push(sweets[i][pick.index]);
              draw();
              side.somethingNew(TOPPINGS, sweets[i][pick.index], stand);
              void bounce(stand, scope, 0.3);
            }
          };
          const iceIt = async (): Promise<void> => {
            // Room for the tablecloth beside it: the cake moves over.
            const small = 0.64;
            const shift = beside.x + 57 - (at.x + at.w / 2);
            stand.style.transformOrigin = '50% 98%';
            await animate(stand, [{ transform: 'translateX(0) scale(1)' }, { transform: `translateX(${U(shift)}) scale(${small / k})` }], { duration: 500, easing: EASE }, scope);
            const rail = box(side.root, { x: beside.x + 132, y: 222, w: 80, h: 140 }, '', hungClothSvg(fabric('white', { accent: 'silver' })));
            let taps = 0;
            await paintSide(side, {
              swatches: icings.slice(0, 3).map((f) => ({ value: f, markup: swatchSvg(f) })),
              at: row(above, 3, 84, 22, 120),
              regions: [
                {
                  rect: { x: beside.x, y: 226, w: 114, h: 140 },
                  paint(f: Fabric) {
                    // The first tap ices the whole cake; after that every tap does one tier, so colours can mix.
                    if (taps === 0) for (const t of cake.tiers) t.icing = f;
                    else cake.tiers[(taps - 1) % cake.tiers.length].icing = f;
                    taps += 1;
                    draw();
                  },
                },
                {
                  rect: { x: beside.x + 132, y: 226, w: 80, h: 140 },
                  paint(f: Fabric) {
                    tablecloth = f;
                    rail.innerHTML = hungClothSvg(f);
                  },
                },
              ],
            });
          };
          return {
            stages: [
              { icon: tierSvg(firstTier, 0, pale), run: stackTiers, restore: draw },
              { icon: toppingSvg(firstTopping), run: addToppings, restore: draw },
              { icon: swatchSvg(icings[0]), run: iceIt, restore: draw },
            ],
            draft: {
              save: () => ({ tiers: cake.tiers.map((t) => ({ ...t })), toppings: [...cake.toppings], tablecloth }),
              load(data, done) {
                const d = data as { tiers?: unknown; toppings?: unknown; tablecloth?: unknown } | null;
                const cloth = safeFabric(d?.tablecloth);
                const tiers = (Array.isArray(d?.tiers) ? (d.tiers as Array<{ style?: unknown; icing?: unknown } | null>) : []).flatMap((t) => {
                  const style = TIERS.items.find((s) => s.id === t?.style)?.id;
                  return style ? [{ style, icing: safeFabric(t?.icing) }] : [];
                });
                const sweet = (Array.isArray(d?.toppings) ? (d.toppings as unknown[]) : []).flatMap((t) => TOPPINGS.items.find((s) => s.id === t)?.id ?? []);
                if (!cloth || tiers.length !== size.tiers || sweet.length !== (done >= 2 ? size.toppings : 0)) return false;
                cake.tiers.push(...tiers);
                cake.toppings.push(...sweet);
                tablecloth = cloth;
                return true;
              },
            },
          };
        },
      },
      p2: {
        lineId: 'act_bake_house_buns',
        set(side, area) {
          const { above, beside } = area;
          const mid = above.x + above.w / 2;
          const known = ctx.supplies(INGREDIENTS);
          const wanted = side.rng.sample(known, size.ingredients);
          const bowlAt: Rect = { x: mid - 66, y: 146, w: 132, h: 97 };
          const kitchen = setting(side);
          box(kitchen.root, bowlAt, '', bowlBackSvg());
          const inBowl = box(kitchen.root, { x: mid - 52, y: 163, w: 104, h: 26 });
          const dough = box(inBowl, { x: 0, y: 0, w: 104, h: 26 }, '', doughSvg(false));
          const silky = box(inBowl, { x: 0, y: 0, w: 104, h: 26 }, '', doughSvg(true));
          dough.style.opacity = silky.style.opacity = '0';
          const whisk = box(kitchen.root, { x: mid - 21, y: 104, w: 42, h: 81 }, 'tg-whisk', whiskSvg());
          whisk.style.opacity = '0';
          box(kitchen.root, bowlAt, '', bowlFrontSvg());
          // Round the bowl: left, right, and below it.
          const spots: Rect[] = [
            { x: above.x, y: 150, w: 82, h: 82 },
            { x: above.x + above.w - 82, y: 150, w: 82, h: 82 },
            ...(size.ingredients === 4 ? row(beside, 2, 84, 24, 272) : row(beside, 1, 84, 0, 272)),
          ];
          const things = wanted.map((w, i) => makePart(kitchen.root, { rect: spots[i], to: { x: mid - 22, y: 150, w: 44, h: 44 }, markup: ingredientSvg(w), cls: 'act-part--bare' }));
          const loads: number[] = [];
          for (let left = size.buns; left > 0; left -= 3) loads.push(Math.min(3, left));
          const fillBowl = async (): Promise<void> => {
            wanted.forEach((w, i) => side.somethingNew(INGREDIENTS, w, things[i].el));
            await fitParts(side, things, {
              onFit(part, n) {
                audio.sfx('bake-house.pour', { step: n });
                void animate(part.el, [{ opacity: 1 }, { opacity: 0 }], { duration: 240 }, scope);
                dough.style.opacity = String(n / things.length);
              },
            });
            for (const t of things) t.el.remove();
          };
          const stir = async (): Promise<void> => {
            void animate(whisk, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 }, scope);
            const crank = makeCrank(side, kitchen.root, {
              rect: { x: beside.x + (beside.w - 112) / 2, y: 252, w: 112, h: 112 },
              turns: size.turns,
              onTurn(p) {
                const a = p * Math.PI * 2 * (size.turns / 2);
                whisk.style.transform = `translateX(${U(24 * Math.sin(a))}) rotate(${(7 * Math.sin(a)).toFixed(1)}deg)`;
                silky.style.opacity = p.toFixed(2);
              },
            });
            await workAll(side, [crank]);
            await kitchen.leave();
          };
          // The buns go into the oven, and are counted.
          const oven: Rect = { x: beside.x, y: 226, w: OVEN.w, h: OVEN.h };
          const s = size.buns > 3 ? 42 : 48;
          const pitch = Math.min(s, OVEN.iw / size.buns);
          const place = (n: number): Rect => ({ x: oven.x + OVEN.x + OVEN.iw / 2 + (n - (size.buns - 1) / 2) * pitch - s / 2, y: oven.y + 104 - s * 0.94, w: s, h: s });
          const baked: HTMLElement[] = [];
          let glow: HTMLElement | null = null;
          let bakery: ReturnType<typeof setting> | null = null;
          const openOven = (): ReturnType<typeof setting> => {
            const b = setting(side);
            box(b.root, oven, '', ovenSvg());
            glow = box(b.root, oven, '', ovenGlowSvg());
            glow.style.opacity = '0.25';
            bakery = b;
            return b;
          };
          const fillOven = async (): Promise<void> => {
            const bakery = openOven();
            let inside = 0;
            for (const load of loads) {
              const rects = row(above, load, 86, 24, 124);
              const first = inside;
              let sent = 0;
              const raw = rects.map((r) => makePart(bakery.root, { rect: r, to: () => place(first + sent++), markup: bunSvg(bun, false), cls: 'act-part--bare' }));
              if (first === 0) side.somethingNew(BUNS, bun, raw[0].el);
              await fitParts(side, raw, {
                onFit(part) {
                  const at = place(inside);
                  inside += 1;
                  baked.push(box(bakery.root, at, 'tg-bun', bunSvg(bun, false)));
                  part.el.style.opacity = '0';
                  side.count(inside, part.el);
                },
              });
              for (const p of raw) p.el.remove();
            }
          };
          const bakeThem = async (): Promise<void> => {
            const oven_ = bakery ?? openOven();
            // Warm air from the bellows: the buns rise and turn golden.
            const golden = baked.map((b) => {
              const g = el('div', { class: 'act-box' });
              Object.assign(g.style, { left: '0', top: '0', width: U(s), height: U(s), opacity: '0' });
              g.innerHTML = bunSvg(bun, true);
              b.append(g);
              return g;
            });
            const pump = makePump(side, oven_.root, {
              rect: { x: mid - 48, y: 118, w: 96, h: 104 },
              pushes: 4,
              onAir(f) {
                if (glow) glow.style.opacity = String(0.25 + 0.75 * f);
                baked.forEach((b, i) => {
                  golden[i].style.opacity = String(f);
                  b.style.transform = `scale(${1 + 0.16 * f})`;
                });
              },
            });
            await workAll(side, [pump]);
            audio.sfx('bake-house.ready');
            await scope.wait(500);
          };
          const boltCart = async (): Promise<void> => {
            await bakery?.leave();
            const yard = setting(side);
            box(yard.root, { x: mid - 150, y: 146, w: 300, h: 130 }, '', cartSvg());
            const load = size.buns;
            for (let i = 0; i < load; i += 1) box(yard.root, { x: mid + (i - (load - 1) / 2) * 44 - 21, y: 126, w: 42, h: 42 }, '', bunSvg(bun, true));
            await workAll(side, [-80, 80].map((dx) => makeFastener(side, yard.root, { x: mid + dx, y: 230, kind: 'bolt', dir: 'in', metal: 'gold' })));
          };
          return {
            stages: [
              {
                icon: ingredientSvg(wanted[0]),
                run: fillBowl,
                restore() {
                  for (const t of things) t.el.remove();
                  dough.style.opacity = '1';
                },
              },
              { icon: whiskSvg(), run: stir, restore: () => kitchen.root.remove() },
              {
                icon: bunSvg(bun, false),
                run: fillOven,
                restore() {
                  const b = openOven();
                  for (let i = 0; i < size.buns; i += 1) baked.push(box(b.root, place(i), 'tg-bun', bunSvg(bun, false)));
                },
              },
              { icon: TOOL_PICTURES.pump(), run: bakeThem, restore: () => baked.forEach((b) => (b.innerHTML = bunSvg(bun, true))) },
              ...(size.wheels ? [{ icon: TOOL_PICTURES.bolt(), run: boltCart, restore: () => bakery?.root.remove() }] : []),
            ],
            draft: { save: () => ({ bun }), load: (data) => (data as { bun?: unknown } | null)?.bun === bun },
          };
        },
      },
    });

    if (cake.tiers.length === 0) cake.tiers.push({ style: firstTier, icing: icings[0] });
    for (const t of cake.tiers) t.icing ??= icings[0];
    const plain = { kind: 'none', color: 'white' } as const;
    const home: HomePiece[] = [
      ...cake.tiers.map((t, i): HomePiece => ({ id: `bake-house.${i + 1}`, style: t.style, fabric: t.icing as Fabric, trim: plain, by: 'both' })),
      // The table stands for the whole cake: what is on it, and how high it is.
      { id: 'bake-house.table', style: `${cake.tiers.length}.${cake.toppings.join('.') || 'none'}`, fabric: tablecloth, trim: plain, by: 'both' },
    ];
    ctx.keep({ home });

    // Everybody sits down.
    await Promise.all([halves.clear(), vanish(place_, scope, 500)]);
    ctx.caption('act_bake_house_party');
    const ends = bothEnds(ctx);
    const party = el('div', { class: 'act-box' });
    Object.assign(party.style, { left: '0', top: '0', width: '100%', height: '100%' });
    root.append(party);
    const mid = SHOW.x + SHOW.w / 2;
    // The cake in the middle, friends left and right of it.
    const places = ({ 2: [-126, 126], 3: [-140, 118, 164], 4: [-164, -112, 112, 164] } as Record<number, number[]>)[size.guests];
    const seats = guests.map((g, i) => box(party, { x: mid + places[i] - 33, y: 210 - (i % 2) * 6, w: 66, h: 79 }, '', friendSvg(g)));
    box(party, { x: SHOW.x, y: 276, w: SHOW.w, h: 92 }, '', partyTableSvg(tablecloth));
    const ck = 0.88;
    const cakeNode = box(party, { x: mid - (CAKE.w * ck) / 2, y: 289 - (CAKE.h - 4) * ck, w: CAKE.w * ck, h: CAKE.h * ck }, 'tg-puppet', cakeSvg(cake));
    for (const x of places) box(party, { x: mid + x - 27, y: 294, w: 54, h: 18 }, '', plateSvg());
    await arrive(ctx, party, 30, 600);
    ctx.caption('act_bake_house_serve');

    const cakeAt = { x: mid, y: 230 };
    const slices = cake.tiers.length;
    const eaten = guests.map(() => 0);
    /** It flies to a friend, who is glad, and then it is gone. */
    const serve = (i: number, picture: string, from: { x: number; y: number }, dx: number): void => {
      const to = { x: mid + places[i] + dx, y: 286 };
      void toss(ctx, party, picture, from, to, { size: 38, duration: 620, lift: 40 }).then(async (node) => {
        audio.sfx('bake-house.yum', { step: i + 1 });
        eaten[i] += 1;
        void glad(seats[i], scope, 1);
        await scope.wait(600);
        await animate(node, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 }, scope);
        node.remove();
        ctx.sparkles({ x: to.x, y: 262 }, 3);
      });
    };
    await ends.play({
      p1: {
        markup: serverSvg(cake.tiers[0]),
        taps: size.guests,
        onTap(n) {
          void bounce(cakeNode, scope, 0.2);
          serve((n - 1) % guests.length, sliceSvg(cake.tiers[(n - 1) % slices]), cakeAt, -12);
        },
      },
      p2: {
        markup: tongsSvg(bun),
        taps: size.guests,
        // From the other end, so that everybody has something at once.
        onTap(n) {
          const char = ends.chars.p2;
          serve(guests.length - 1 - ((n - 1) % guests.length), bunSvg(bun, true), ctx.centreOf(char), 14);
        },
      },
    });
    await scope.wait(1300);
    ctx.caption('act_bake_house_yum');
    audio.sfx('starStop');
    seats.forEach((s, i) => scope.after(i * 120, () => void glad(s, scope, motion.reduced ? 1 : 2)));
    drift(ctx, PETALS, { x: 180, w: 334, y: 128, fall: 130, count: 8 });
    await scope.wait(1500);
    return { creations: { home } };
  },
};

export default def;

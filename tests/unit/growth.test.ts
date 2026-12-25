/**
 * How the older games grow: every shelf has enough on it on the first day and
 * more at the top, and what is planned at levels 4 and 5 stays as kind as at
 * level 1 (no bigger counts than ten, one right answer, room for every finger).
 */
import { describe, expect, it } from 'vitest';
import { BENCH_SHELF, planBench } from '../../src/activities/bench-plan';
import { TOP_SHELF, bridgeTopIcon, bridgeTopSvg } from '../../src/activities/draw-bridge';
import { FLAG_SHELF, flagSvg, garlandSvg } from '../../src/activities/draw-garland';
import { GEM_KINDS, patternGemSvg, planPattern } from '../../src/activities/draw-lina-b';
import { CAKE, CAKE_SHELF, cakeArea, cakeSvg, ICING_SHELF, PLACE_SHELF, placeSvg, standSvg, TEA_SHELF, treatSvg } from '../../src/activities/draw-one';
import { sceneCardSvg, sceneSvg, skySvg, waterSvg } from '../../src/activities/draw-one-more';
import { BULB_SHELF, PANEL_SHELF, planBulb, planFinishes, planWires, VISITOR_SHELF, VISITORS, WHEEL_SHELF } from '../../src/activities/fix-it-plan';
import { freeSpot, within, type Pt } from '../../src/activities/place-free';
import { GEM_SHELF, planCrownStop, planOwnGems } from '../../src/activities/plan-one';
import {
  CAR_SHELF, CARGO_SHELF, COVER_SHELF, decoRounds, DECO_SHELF, DIRT_SHELF, DRY_SHELF, EARTH_SHELF, FOAM_SHELF, HILL_SHELF, LOAD_MAX, planDelivery, scoopsFor, TOPPER_SHELF, VEHICLE_SHELF,
} from '../../src/activities/plan-two';
import { blanksFor, DIP_SHELF, DIPS, MAKE_SHELF, makings, MIX_SHELF, planMix, plainOutfit, rowFor, RULES, rulesFor, SET_SHELF, SPOTS, wearable } from '../../src/activities/studio-plan';
import { offerPaints, offerParts, ROAD_RIDE, ROAD_SHELF, truckCloth } from '../../src/activities/truck-shop-plan';
import { mixDyes } from '../../src/art';
import { BASE_CURRICULUM } from '../../src/content/curriculum';
import { emptyTruck, fabric, OUTFIT_STYLES, piece, safeFabric } from '../../src/core/creations';
import { makeRng } from '../../src/core/rng';
import { available, type Shelf } from '../../src/core/supplies';
import type { OutfitSlot } from '../../src/core/types';

const SEEDS = Array.from({ length: 80 }, (_, i) => i * 31 + 1);
const TOP = [4, 5] as const;
const at = <T extends string>(s: Shelf<T>, level: number, trips = 0): T[] => available(s, { level, trips });
const sound = (markup: string): void => {
  expect(markup).toContain('<svg');
  expect(markup).not.toMatch(/NaN|undefined/);
};

describe('the shelves of the older games', () => {
  const shelves: Array<[Shelf, number]> = [
    [BENCH_SHELF, 6], [TOP_SHELF, 3], [FLAG_SHELF, 3], [CAKE_SHELF, 1], [ICING_SHELF, 4], [PLACE_SHELF, 3], [TEA_SHELF, 3], [BULB_SHELF, 3], [PANEL_SHELF, 4], [VISITOR_SHELF, 6], [WHEEL_SHELF, 5], [GEM_SHELF, 5],
    [CAR_SHELF, 3], [CARGO_SHELF, 6], [COVER_SHELF, 1], [DECO_SHELF, 3], [DIRT_SHELF, 3], [DRY_SHELF, 2], [EARTH_SHELF, 2], [FOAM_SHELF, 1], [HILL_SHELF, 4], [TOPPER_SHELF, 4], [VEHICLE_SHELF, 5],
    [DIP_SHELF, 5], [MAKE_SHELF, 3], [MIX_SHELF, 4], [SET_SHELF, 6], [ROAD_SHELF, 3],
  ];
  it('hold enough on the first day, more at level 5, and never lose anything on the way', () => {
    for (const [s, least] of shelves) {
      expect(at(s, 1).length, s.name).toBeGreaterThanOrEqual(least);
      expect(at(s, 5).length, s.name).toBe(s.items.length);
      expect(at(s, 5).length, s.name).toBeGreaterThan(at(s, 1).length);
      for (const l of [2, 3, 4, 5]) for (const id of at(s, l - 1)) expect(at(s, l), s.name).toContain(id);
      // Ten trips bring everything too, whatever the level.
      expect(at(s, 1, 12).length, s.name).toBeGreaterThan(at(s, 1).length);
    }
    expect(new Set(shelves.map(([s]) => s.name)).size).toBe(shelves.length);
  });
  it('from level 4 there are always three cakes to choose from', () => expect(at(CAKE_SHELF, 4).length).toBeGreaterThanOrEqual(3));
});

describe('player two track at levels 4 and 5', () => {
  it('delivers every kind of cargo and never counts past ten', () => {
    for (const level of TOP)
      for (const cargo of at(CARGO_SHELF, level))
        for (const s of SEEDS) {
          const d = planDelivery(BASE_CURRICULUM, level, makeRng(s), cargo, at(CARGO_SHELF, level));
          const counts = JSON.stringify(d).match(/-?\d+/g)?.map(Number) ?? [];
          for (const n of counts) expect(n).toBeLessThanOrEqual(10);
        }
    expect(LOAD_MAX).toBeLessThanOrEqual(10);
    for (const level of TOP) expect(scoopsFor(level)).toBeLessThanOrEqual(5);
    expect([1, 2, 3, 4, 5].map(decoRounds)).toEqual([0, 0, 0, 1, 2]);
  });
  it('wires: every open socket has its own plug, and one of each colour', () => {
    for (const level of [1, 2, 3, 4, 5] as const)
      for (const s of SEEDS) {
        const { places, tray } = planWires(level, makeRng(s));
        expect(new Set(places).size).toBe(places.length);
        expect(new Set(tray).size).toBe(tray.length);
        for (const c of places) expect(tray).toContain(c);
      }
  });
  it('finishes come from level 4 on, each one once', () => {
    for (const s of SEEDS) {
      for (const level of [1, 2, 3] as const) expect(planFinishes(level, makeRng(s))).toEqual([]);
      const five = planFinishes(5, makeRng(s));
      expect(planFinishes(4, makeRng(s))).toHaveLength(1);
      expect(new Set(five).size).toBe(2);
    }
  });
  it('every repair has a visitor on the first day, and the bulb asked for is on offer once', () => {
    for (const job of [...at(WHEEL_SHELF, 5), ...at(PANEL_SHELF, 5)]) expect(VISITORS[job].length, job).toBeGreaterThan(0);
    for (const s of SEEDS) {
      const p = planBulb(5, makeRng(s), at(BULB_SHELF, 5));
      expect(p.options.filter((o) => o.correct && o.key === p.bulb)).toHaveLength(1);
    }
  });
  it('the bench has more to do, and every thing can be made', () => {
    for (const thing of at(BENCH_SHELF, 5))
      for (const s of SEEDS.slice(0, 30)) {
        const [three, four, five] = [3, 4, 5].map((l) => planBench(BASE_CURRICULUM, l, makeRng(s), thing).steps);
        expect(four.length).toBeGreaterThanOrEqual(three.length);
        expect(five.length).toBeGreaterThanOrEqual(four.length);
        expect(five.length).toBeLessThanOrEqual(7);
        expect(new Set(five).size).toBe(five.length);
      }
  });
  it('gold and silver parts come to the truck workshop, and no stripe in the body colour', () => {
    const cloth = truckCloth(['red', 'gold', 'silver', 'white'], ['plain', 'scales']);
    expect(cloth.colours).toContain('gold');
    expect(cloth.colours).not.toContain('white');
    expect(cloth.patterns).not.toContain('plain');
    const seen = new Set<string>();
    const build = { ...emptyTruck(), body: piece('paint', fabric('gold')) };
    for (const s of SEEDS) {
      const parts = offerParts('stripe', 'dump', build, makeRng(s), cloth);
      expect(new Set(parts.map((p) => p.fabric.color)).size).toBe(3);
      expect(parts.some((p) => p.fabric.color === 'gold')).toBe(false);
      for (const f of offerPaints('dump', emptyTruck(), makeRng(s), cloth)) seen.add(f.color);
    }
    expect(seen).toContain('gold');
    for (const r of at(ROAD_SHELF, 5)) expect([ROAD_RIDE[r][0], ROAD_RIDE[r].at(-1)]).toEqual([0, 0]);
  });
});

describe('player one track at levels 4 and 5', () => {
  it('patterns use only the gems in the box, with one right answer in every gap', () => {
    for (const level of TOP)
      for (const s of SEEDS) {
        const box = at(GEM_SHELF, level);
        const rounds = planCrownStop(level, ['AB', 'AAB'], makeRng(s), box);
        for (const r of rounds) {
          for (const g of [...r.sequence, ...r.choices]) expect(box).toContain(g);
          for (const b of r.blanks) expect(r.choices.filter((c) => c === r.sequence[b])).toHaveLength(1);
        }
        expect(new Set(planOwnGems(makeRng(s), box, 4)).size).toBe(4);
        // Without a box the first gems are used, as before.
        expect(planPattern(3, [], makeRng(s)).unit.every((g) => GEM_KINDS.indexOf(g) < 5)).toBe(true);
      }
    for (const g of GEM_KINDS) sound(patternGemSvg(g));
  });
  it('mixes aqua as well, and every round has one right pot', () => {
    const known = at(MIX_SHELF, 5);
    expect(known).toContain('aqua');
    for (const s of SEEDS)
      for (const first of known) {
        const { guess, makes } = planMix(first, 5, makeRng(s), known);
        expect(guess.options).toContain(first);
        expect(makes).toHaveLength(2);
        for (const r of makes) {
          expect(new Set(r.options).size).toBe(3);
          expect(r.options.filter((c) => mixDyes(r.given, c) === r.mix.makes)).toEqual([r.answer]);
          expect([guess.mix.a, guess.mix.b]).toContain(r.given);
        }
      }
  });
  it('the longer print orders show a whole repeat first and can be saved', () => {
    for (const s of SEEDS)
      for (const level of TOP) {
        const rules = rulesFor(level, makeRng(s));
        expect(new Set(rules).size).toBe(3);
        expect(rules.some((r) => r.length === 4)).toBe(true);
        for (const r of rules) {
          const shown = SPOTS - blanksFor(level, r);
          expect(shown).toBeGreaterThanOrEqual(RULES[r].length);
          expect(new Set(rowFor(r).slice(shown)).size).toBe(2);
          const unit = RULES[r].map((k) => ({ shape: k ? 'star' : 'heart', color: 'red' }));
          expect(safeFabric({ color: 'white', print: { unit } })?.print?.unit).toHaveLength(unit.length);
        }
      }
  });
  it('everything to wear is a thing the wardrobe knows', () => {
    const known = (slot: OutfitSlot, style: string): void => void expect(OUTFIT_STYLES[slot] as readonly string[]).toContain(style);
    for (const id of at(DIP_SHELF, 5)) known(...(DIPS[id] as [OutfitSlot, string]));
    for (const id of at(SET_SHELF, 5)) expect(wearable(plainOutfit(id)), id).toBe(true);
    for (const s of SEEDS) for (const [slot, style] of makings(makeRng(s), at(MAKE_SHELF, 5))) known(slot, style);
  });
  it('treats always land on the cake, whatever its shape', () => {
    for (const shape of at(CAKE_SHELF, 5)) {
      const area = cakeArea(shape);
      const taken: Pt[] = [];
      for (let i = 0; i < 12; i += 1) {
        const p = freeSpot([(i * 67) % CAKE.w, (i * 41) % CAKE.h], taken, area, 25);
        expect(within(area, p) || area.some(([x, y]) => Math.hypot(x - p[0], y - p[1]) < 1)).toBe(true);
        taken.push(p);
      }
      sound(cakeSvg('pink', shape));
    }
  });
  it('draws every new thing', () => {
    for (const k of ['star', 'cloud', 'heart', 'balloon', 'kite', 'bird', 'airship'] as const) sound(skySvg(k));
    for (const k of ['lily', 'duck', 'boat', 'fish', 'swan'] as const) sound(waterSvg(k));
    for (const k of ['garden', 'theatre', 'seaside', 'moonlight', 'castle'] as const) for (const m of [sceneSvg(k), sceneCardSvg(k)]) sound(m);
    for (const k of at(PLACE_SHELF, 5)) sound(placeSvg(k));
    for (const k of at(TOP_SHELF, 5)) for (const m of [bridgeTopSvg(k), bridgeTopIcon(k)]) sound(m);
    for (const k of at(TEA_SHELF, 5)) if (k !== 'jewels') for (const g of [0, 1] as const) for (const m of [treatSvg(k, g), standSvg(k, g)]) sound(m);
    const flags = at(FLAG_SHELF, 5).map((shape) => ({ shape, fabric: fabric('pink') }));
    for (const f of flags) sound(flagSvg(f.shape, f.fabric));
    sound(garlandSvg(flags.slice(0, 5)));
  });
});

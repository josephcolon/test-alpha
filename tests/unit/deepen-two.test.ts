/**
 * The planners behind player two's little projects (src/activities/plan-two.ts):
 * what is delivered, which cars come home, how a name is laid out in trays,
 * which gaps the toy vehicle has, and what goes on the hill.
 */
import { describe, expect, it } from 'vitest';
import { HILL_PLACES, PLATE, plateLetterSize, plateSlot } from '../../src/activities/draw-two';
import {
  blockShapes,
  BLOCK_SHAPES,
  CAR_KINDS,
  CARGOES,
  DOCK_MAX,
  HILL_FORMS,
  looksLike,
  planArrivals,
  planDelivery,
  planLetters,
  planPuzzle,
  planToppers,
  scoopsFor,
  TILES_MAX,
  TOPPER_PLACES,
  TOY,
  VEHICLE_IDS,
  VEHICLES,
} from '../../src/activities/plan-two';
import { BASE_CURRICULUM } from '../../src/content/curriculum';
import { makeRng, type Rng } from '../../src/core/rng';

const SEEDS = Array.from({ length: 80 }, (_, i) => i + 1);
const LEVELS = [1, 2, 3];
const each = (fn: (level: number, rng: Rng) => void): void => {
  for (const level of LEVELS) for (const s of SEEDS) fn(level, makeRng(s));
};

describe('a delivery', () => {
  it('asks for a few more at every level, and the dock always has enough', () => {
    const seen: Record<number, Set<number>> = { 1: new Set(), 2: new Set(), 3: new Set() };
    each((level, rng) => {
      const p = planDelivery(BASE_CURRICULUM, level, rng, CARGOES[0]);
      seen[level].add(p.need);
      expect(p.need).toBeGreaterThanOrEqual(1);
      expect(p.onDock).toBeGreaterThanOrEqual(p.need);
      expect(p.onDock).toBeLessThanOrEqual(DOCK_MAX);
    });
    expect(Math.max(...seen[3])).toBeGreaterThan(Math.max(...seen[1]));
  });
  it('hands everything over: the friends together get exactly the load', () => {
    each((level, rng) => {
      const p = planDelivery(BASE_CURRICULUM, level, rng, CARGOES[1]);
      expect(p.drops.reduce((n, d) => n + d.count, 0)).toBe(p.need);
      expect(p.drops.every((d) => d.count > 0)).toBe(true);
      expect(new Set(p.drops.map((d) => d.friend)).size).toBe(p.drops.length);
      if (level < 3) expect(p.drops).toHaveLength(1);
    });
    expect(SEEDS.some((s) => planDelivery(BASE_CURRICULUM, 3, makeRng(s), 'hay').drops.length === 2)).toBe(true);
  });
});

describe('cars coming home', () => {
  it('brings one car for every door, each once', () => {
    for (const s of SEEDS) {
      const doors = ['red', 'blue', 'green'];
      const cars = planArrivals(doors, makeRng(s));
      expect(cars.map((c) => c.color).sort()).toEqual([...doors].sort());
      expect(cars.every((c) => CAR_KINDS.includes(c.kind))).toBe(true);
    }
  });
});

describe('building a name', () => {
  const names = ['AB', 'JOJO', 'ANNA', 'WILLOW', 'ABCDEFGH'];
  it('fills every place once, from left to right, a tray of four at most', () => {
    for (const name of names)
      each((level, rng) => {
        const trays = planLetters(name, level, rng);
        expect(trays.flatMap((t) => t.slots)).toEqual([...name].map((_, i) => i));
        for (const t of trays) {
          expect(t.tiles.length).toBeLessThanOrEqual(TILES_MAX);
          for (const slot of t.slots) expect(t.tiles).toContain(name[slot]);
        }
      });
  });
  it('level 1 has a tile for every place; above it every letter lies there once', () => {
    for (const name of names) for (const s of SEEDS) {
      for (const t of planLetters(name, 1, makeRng(s))) expect([...t.tiles].sort()).toEqual(t.slots.map((i) => name[i]).sort());
      for (const level of [2, 3]) for (const t of planLetters(name, level, makeRng(s))) expect(new Set(t.tiles).size).toBe(t.tiles.length);
    }
  });
  it('offers other letters above level 1 only, and never one that is in the name', () => {
    const extra = (level: number): number => planLetters('JOJO', level, makeRng(4))[0].tiles.filter((t) => !'JOJO'.includes(t)).length;
    expect([extra(1), extra(2), extra(3)]).toEqual([0, 1, 2]);
    for (const s of SEEDS) for (const t of planLetters('WILLOW', 3, makeRng(s))) for (const ch of t.tiles) if (!t.slots.some((i) => 'WILLOW'[i] === ch)) expect('WILLOW').not.toContain(ch);
  });
  it('every name of up to eight letters stands inside its plate', () => {
    for (let n = 2; n <= 8; n += 1) {
      const size = plateLetterSize(n);
      expect(plateSlot(0, n).x - size / 2).toBeGreaterThan(12);
      expect(plateSlot(n - 1, n).x + size / 2).toBeLessThan(PLATE.w - 12);
    }
  });
});

describe('the toy vehicle puzzle', () => {
  it('asks for three gaps at level 1 and four above, each with one piece that fits', () => {
    for (const v of VEHICLE_IDS)
      each((level, rng) => {
        const p = planPuzzle(BASE_CURRICULUM, level, rng, v);
        expect(p.holes.length).toBeGreaterThanOrEqual(3);
        expect(p.holes.length).toBeLessThanOrEqual(level === 1 ? 3 : 4);
        expect(new Set(p.holes).size).toBe(p.holes.length);
        for (const h of p.holes) {
          const fit = p.pieces.filter((x) => x.block === h);
          expect(fit).toHaveLength(1);
          expect(fit[0].shape).toBe(VEHICLES[v].blocks[h].shape);
        }
        if (level === 1) expect(new Set(p.pieces.map((x) => x.shape)).size).toBe(p.pieces.length);
        if (level < 3) expect(p.pieces.every((x) => x.block !== null)).toBe(true);
      });
  });
  it('never lays out two pieces that look alike', () => {
    for (const v of VEHICLE_IDS)
      each((level, rng) => {
        const { pieces } = planPuzzle(BASE_CURRICULUM, level, rng, v);
        pieces.forEach((a, i) => pieces.slice(i + 1).forEach((b) => expect(looksLike(a, b), `${v} ${level}`).toBe(false)));
      });
  });
  it('level 3 can add a piece that belongs nowhere', () => {
    expect(SEEDS.some((s) => planPuzzle(BASE_CURRICULUM, 3, makeRng(s), 'lorry').pieces.some((x) => x.block === null))).toBe(true);
  });
  it('asks only for shapes from the curriculum, and works with very few', () => {
    const only = { ...BASE_CURRICULUM, playerTwo: { ...BASE_CURRICULUM.playerTwo, shapes: ['circle'] } };
    for (const v of VEHICLE_IDS) for (const level of LEVELS) for (const s of SEEDS) {
      const p = planPuzzle(only, level, makeRng(s), v);
      expect(p.holes.length).toBeGreaterThan(0);
      expect(p.pieces.every((x) => x.shape === 'circle')).toBe(true);
      expect(p.pieces.length).toBeGreaterThan(1);
    }
    const none = { ...BASE_CURRICULUM, playerTwo: { ...BASE_CURRICULUM.playerTwo, shapes: ['blob'] } };
    expect(blockShapes(none)).toEqual(['circle', 'square', 'triangle']);
  });
  it('builds every vehicle on its plank, with wheels, a face and nails well apart', () => {
    for (const id of VEHICLE_IDS) {
      const v = VEHICLES[id];
      expect(v.blocks.filter((b) => b.face)).toHaveLength(1);
      for (const b of v.blocks) {
        expect(BLOCK_SHAPES).toContain(b.shape);
        expect(b.x - b.w / 2).toBeGreaterThanOrEqual(0);
        expect(b.x + b.w / 2).toBeLessThanOrEqual(TOY.w);
        expect(b.y + b.h / 2).toBeLessThanOrEqual(TOY.plankY + 1);
      }
      expect(v.wheels.length).toBeGreaterThanOrEqual(2);
      // At 1.2 times the size two 88-unit buttons need 106 units between their middles.
      expect((v.nails[1] - v.nails[0]) * 1.2).toBeGreaterThanOrEqual(106);
    }
  });
});

describe('the hill', () => {
  it('offers one thing more than there are places, all different', () => {
    for (const s of SEEDS) {
      const t = planToppers(makeRng(s));
      expect(t).toHaveLength(TOPPER_PLACES + 1);
      expect(new Set(t).size).toBe(t.length);
    }
  });
  it('has a place for each thing on every kind of hill', () => {
    for (const f of HILL_FORMS) expect(HILL_PLACES[f]).toHaveLength(TOPPER_PLACES);
  });
  it('takes one more scoop at every level', () => {
    expect(LEVELS.map(scoopsFor)).toEqual([3, 4, 5]);
  });
});

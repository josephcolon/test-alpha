import { describe, expect, it } from 'vitest';
import { BLADES, driftArt, driftAt, facing, GLOBES, lawnGlobeSvg, onRoad, planPlough, ROAD_W } from '../../src/activities/draw-snow-plough';
import { FRIENDS, type BlockShape } from '../../src/activities/plan-two';
import { fabric, piece } from '../../src/core/creations';
import { makeRng } from '../../src/core/rng';

const LEVELS = [1, 2, 3, 4, 5];
const SHAPES: BlockShape[] = ['circle', 'square', 'triangle', 'rectangle'];
const blades = BLADES.items.map((b) => b.id);
const plan = (level: number, seed: number) => planPlough(level, makeRng(seed), SHAPES, blades, FRIENDS);

describe('snow-plough: the round', () => {
  it('has one plough that fits and one owner, whatever is drawn', () => {
    for (const level of LEVELS)
      for (let seed = 1; seed <= 80; seed += 1) {
        const p = plan(level, seed);
        expect(new Set(p.blades.map((b) => b.shape)).size).toBe(p.blades.length);
        expect(new Set(p.blades.map((b) => b.color)).size).toBe(p.blades.length);
        expect(p.blades[p.fits]).toBeDefined();
        const own = JSON.stringify(p.owners[p.owner].thing);
        expect(p.owners.filter((o) => JSON.stringify(o.thing) === own)).toHaveLength(1);
        expect(new Set(p.owners.map((o) => o.friend)).size).toBe(p.owners.length);
        expect(new Set(p.finds.map((f) => f.after)).size).toBe(p.finds.length);
        for (const f of p.finds) {
          expect(f.after).toBeGreaterThan(0);
          expect(f.after).toBeLessThan(p.drifts - 1);
        }
      }
  });
  it('tells friends apart by colour first and by pattern later', () => {
    const early = plan(1, 7);
    expect(early.owners).toHaveLength(2);
    expect(new Set(early.owners.map((o) => o.thing.color)).size).toBe(2);
    const late = plan(4, 7);
    const mine = late.owners[late.owner].thing;
    expect(late.owners.some((o, i) => i !== late.owner && o.thing.color === mine.color && o.thing.pattern !== mine.pattern)).toBe(true);
  });
  it('gets richer, never smaller', () => {
    const size = LEVELS.map((l) => plan(l, 3)).map((p) => [p.blades.length, p.bolts, p.drifts, p.finds.length, p.icy, p.heaps, p.owners.length]);
    for (let i = 1; i < size.length; i += 1) size[i].forEach((v, k) => expect(v).toBeGreaterThanOrEqual(size[i - 1][k]));
  });
  it('works when only two shapes are in use', () => {
    expect(planPlough(5, makeRng(2), ['circle', 'square'], ['curve'], FRIENDS).blades).toHaveLength(2);
  });
});

describe('snow-plough: the road', () => {
  it('goes across and comes back, on the screen all the way', () => {
    expect(facing(0.1)).toBeCloseTo(1, 1);
    expect(facing(0.95)).toBeCloseTo(-1, 1);
    for (let t = 0; t <= 1; t += 0.05) {
      const p = onRoad(t);
      expect(p.y - ROAD_W / 2).toBeGreaterThan(120);
      expect(p.y + ROAD_W / 2).toBeLessThan(366);
      expect(Math.abs(facing(t))).toBeGreaterThanOrEqual(0.3);
    }
  });
  it('lies under snow from the truck to the end', () => {
    for (const n of [6, 10]) {
      expect(driftAt(0, n)).toBeGreaterThan(0);
      expect(driftAt(n, n)).toBeCloseTo(1, 6);
      for (let i = 0; i < n; i += 1) expect(driftArt(i, n).w).toBeGreaterThan(ROAD_W);
    }
  });
});

it('snow-plough: the globe can be kept and drawn', () => {
  for (const g of GLOBES.items) expect(lawnGlobeSvg(piece(g.id, fabric('blue')).style, fabric('blue'))).toContain('0 0 340 226');
  expect(lawnGlobeSvg('storm', fabric('blue'))).toBeNull();
});

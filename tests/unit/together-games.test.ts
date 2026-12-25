/**
 * The three games done together besides the flag line: what each visit offers
 * at every level, and that what was made can be drawn again on the lawn.
 */
import { describe, expect, it } from 'vitest';
import { BAKE_SIZES, BUNS, INGREDIENTS, tierSizes, TIERS, TOPPINGS } from '../../src/activities/draw-bake-house';
import { BLOOMS, FIGURES, FLOAT_HORNS, FLOAT_SIZES, FLOAT_WHEELS } from '../../src/activities/draw-parade-float';
import { offerCloths, offerPuppets, PUPPET_HATS, PUPPET_SIZES, PUPPETS, SCENERIES, STAGE_SIGNS } from '../../src/activities/draw-puppet-show';
import { fabric } from '../../src/core/creations';
import { makeRng } from '../../src/core/rng';
import { available, COLOURS, PATTERNS_SHELF, TEXTURES_SHELF, type Shelf } from '../../src/core/supplies';
import type { HomePiece, Level } from '../../src/core/types';
import { made as cake } from '../../src/scenes/made/bake-house';
import { made as float } from '../../src/scenes/made/parade-float';
import { made as stage } from '../../src/scenes/made/puppet-show';

const LEVELS: readonly Level[] = [1, 2, 3, 4, 5];
const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1);
const piece = (id: string, style: string): HomePiece => ({ id, style, fabric: fabric('pink'), trim: { kind: 'none', color: 'white' }, by: 'both' });
const at = <T extends string>(s: Shelf<T>, level: number): T[] => available(s, { level, trips: 0 });

describe('supplies of the games done together', () => {
  const shelves: Array<[Shelf, number]> = [[PUPPETS, 2], [PUPPET_HATS, 2], [SCENERIES, 1], [STAGE_SIGNS, 1], [TIERS, 2], [TOPPINGS, 3], [INGREDIENTS, 2], [BUNS, 1], [FIGURES, 2], [BLOOMS, 3], [FLOAT_WHEELS, 2], [FLOAT_HORNS, 2]];
  it('have enough to choose from on the first day, and more at the top level', () => {
    for (const [s, least] of shelves) {
      expect(at(s, 1).length, s.name).toBeGreaterThanOrEqual(least);
      expect(at(s, 5).length, s.name).toBe(s.items.length);
      expect(at(s, 5).length, s.name).toBeGreaterThan(at(s, 1).length);
    }
  });
});

describe('puppet show', () => {
  it('never offers the same puppet twice, nor two cloths of one colour', () => {
    for (const level of LEVELS) for (const s of SEEDS) {
      const rng = makeRng(s);
      const first = rng.pick(at(PUPPETS, level));
      const pairs = offerPuppets(at(PUPPETS, level), first, PUPPET_SIZES[level].puppets, rng);
      const all = pairs.flat();
      expect(all).toContain(first);
      for (const p of pairs) expect(new Set(p).size).toBe(p.length);
      const cloths = offerCloths(at(COLOURS, level), at(PATTERNS_SHELF, level), at(TEXTURES_SHELF, level), 4, rng);
      expect(new Set(cloths.map((c) => c.color)).size).toBe(4);
    }
  });
});

describe('bake house', () => {
  it('grows step by step and every tier stands on a wider one', () => {
    for (const level of LEVELS) {
      const s = BAKE_SIZES[level];
      if (level > 1) {
        const before = BAKE_SIZES[(level - 1) as Level];
        expect(s.tiers + s.toppings + s.buns + s.guests).toBeGreaterThan(before.tiers + before.toppings + before.buns + before.guests - 1);
      }
      const t = tierSizes(s.tiers);
      for (let i = 1; i < t.length; i += 1) expect(t[i].w).toBeLessThan(t[i - 1].w);
      expect(t[t.length - 1].w).toBeGreaterThan(50);
      // Counted aloud, so well inside one to ten.
      expect(s.buns).toBeLessThanOrEqual(10);
      expect(at(INGREDIENTS, level).length).toBeGreaterThanOrEqual(s.ingredients);
    }
  });
});

describe('parade float', () => {
  it('gets longer, never by more than one new kind of work at a time', () => {
    for (let l = 2; l <= 5; l += 1) {
      const a = FLOAT_SIZES[(l - 1) as Level];
      const b = FLOAT_SIZES[l as Level];
      expect(b.blooms).toBeGreaterThanOrEqual(a.blooms);
      expect(b.balloons).toBeGreaterThanOrEqual(a.balloons);
      expect(Number(b.lamps > 0) - Number(a.lamps > 0) + Number(b.poles > 0) - Number(a.poles > 0)).toBeLessThanOrEqual(1);
    }
  });
});

describe('what they made, on the lawn', () => {
  it('draws the cake in every style, and nothing for a save it does not know', () => {
    for (const t of TIERS.items) for (const top of TOPPINGS.items) {
      const all = [piece('bake-house.1', t.id), piece('bake-house.2', 'round'), piece('bake-house.table', `2.${top.id}`)];
      expect(cake[0].svg(all[2], all)).toMatch(/^<svg/);
    }
    const odd = piece('bake-house.table', 'what');
    expect(cake[0].svg(odd, [odd])).toBeNull();
  });
  it('draws the float with every figure, flower, wheel and horn', () => {
    for (const f of FIGURES.items) for (const w of FLOAT_WHEELS.items) for (const h of FLOAT_HORNS.items) {
      const all = [piece('parade-float.skirt', BLOOMS.items.slice(0, 3).map((b) => b.id).join('.')), piece('parade-float.wheels', `${w.id}.${h.id}.2`), piece('parade-float.b1', 'balloon'), piece('parade-float.figure', `${f.id}.1`)];
      expect(float[0].svg(all[3], all)).toMatch(/^<svg/);
    }
    const alone = piece('parade-float.figure', 'swan.3');
    expect(float[0].svg(alone, [alone])).toBeNull();
  });
  it('copes with a puppet stage it does not know', () => {
    const odd = piece('puppet-show.stage', 'nothing.here');
    const out = stage[0].svg(odd, [odd]);
    expect(out === null || out.startsWith('<svg')).toBe(true);
  });
});

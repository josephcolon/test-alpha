import { describe, expect, it } from 'vitest';
import { ANIMALS, crewSvg, DECOS, FRONT, MOTIFS } from '../../src/activities/draw-crew';
import { EXTRAS, FAMILIES, familyPieces, familyStyle, KNITS, MAX_SEWN, readFamily, SEWN, SIZES, WORK, YARNS, type Family } from '../../src/activities/draw-winter-wardrobe';
import { freeSpot } from '../../src/activities/place-free';
import { applyCreations, emptyCreations } from '../../src/core/creations';
import { makeRng } from '../../src/core/rng';
import { available } from '../../src/core/supplies';
import type { Creations, Level } from '../../src/core/types';
import { made } from '../../src/scenes/made/winter-wardrobe';

const LEVELS: readonly Level[] = [1, 2, 3, 4, 5];
const F: Family = {
  who: 'penguin',
  members: 3,
  rows: Array.from({ length: 10 }, (_, i) => ({ color: (['red', 'silver', 'aqua'] as const)[i % 3], motif: MOTIFS[i % MOTIFS.length] })),
  sewn: Array.from({ length: 5 }, (_, i) => ({ kind: DECOS[i], color: 'yellow' as const, x: 45 + i * 6, y: 104 + i })),
  hat: 'blue',
  band: 'pink',
  pompom: ['white', 'gold', 'red', 'brown', 'purple'],
  warm: 'green',
  extras: ['scarf', 'mittens'],
};
const keep = (f: Family, on: Creations = emptyCreations()): Creations => applyCreations(on, { home: familyPieces(f) });
const read = (c: Creations): Family | null => {
  const p = c.home.pieces.find((q) => q.id === 'winter.family');
  return p ? readFamily(p, c.home.pieces) : null;
};

describe('the knitting cabin', () => {
  it('a family is kept and read back exactly, through the save', () => {
    const c = keep(F);
    expect(read(c)).toEqual(F);
    expect(made[0].svg(c.home.pieces.find((q) => q.id === 'winter.family')!, c.home.pieces)).toContain('<svg');
  });
  it('even the longest one fits in the save', () => {
    for (const who of ANIMALS) expect(familyStyle({ ...F, who }).length).toBeLessThanOrEqual(40);
  });
  it('buttons of an earlier sweater do not come along', () => {
    expect(read(keep({ ...F, sewn: F.sewn.slice(0, 1) }, keep(F)))?.sewn).toHaveLength(1);
  });
  it('does not draw what it cannot read', () => {
    const p = familyPieces(F)[5];
    for (const style of ['nobody-knows', 'bear', 'bear25', 'cat21-a0-a', 'bear99-a0-a', 'bear21-z0-a']) expect(readFamily({ ...p, style }, [])).toBeNull();
  });
  it.each(LEVELS)('level %i: enough to do and never too much', (level) => {
    const w = WORK[level];
    const taps = w.rows + w.winds + 2 + w.members * (2 + w.extras);
    expect(taps).toBeGreaterThanOrEqual(15);
    expect(taps).toBeLessThanOrEqual(32);
    expect(SIZES[w.members]).toHaveLength(w.members);
    expect(available(EXTRAS, { level, trips: 0 }).length - 1).toBeGreaterThanOrEqual(w.extras);
    expect(available(YARNS, { level, trips: 0 }).length).toBeGreaterThanOrEqual(4);
  });
  it('grows', () => {
    for (const s of [FAMILIES, YARNS, KNITS, SEWN, EXTRAS]) expect(available<string>(s, { level: 5, trips: 0 }).length).toBeGreaterThan(available<string>(s, { level: 1, trips: 0 }).length);
  });
  it('everything sewn on stays on the front and apart, wherever it is put', () => {
    const rng = makeRng(4);
    for (let k = 0; k < 40; k += 1) {
      const taken: Array<[number, number]> = [];
      for (let i = 0; i < MAX_SEWN; i += 1) taken.push(freeSpot([38 + 44 * rng.next(), 96 + 30 * rng.next()], taken, FRONT, 13.4));
      for (const [x, y] of taken) {
        expect(x).toBeGreaterThanOrEqual(38);
        expect(x).toBeLessThanOrEqual(82);
        expect(y).toBeGreaterThanOrEqual(97);
        expect(y).toBeLessThanOrEqual(125);
      }
      taken.forEach((p, i) => taken.slice(i + 1).forEach((q) => expect(Math.hypot(p[0] - q[0], p[1] - q[1])).toBeGreaterThan(6)));
    }
  });
  it('every animal can be drawn in everything', () => {
    for (const a of ANIMALS) expect(crewSvg(a, { sweater: { rows: F.rows, sewn: F.sewn }, hat: { color: 'red', band: 'white', pompom: F.pompom, flaps: true }, scarf: 'aqua', mittens: 'red', boots: 'blue' })).not.toMatch(/NaN|undefined/);
  });
});

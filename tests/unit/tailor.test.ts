import { describe, expect, it } from 'vitest';
import { GARMENTS, JOBS, SEW_TOOLS, STITCHES, WORK, garment, garmentFlatSvg, lay, onSheet, planBolts, planCreases, planThreads, seamLine, share, sheetFor, together, type GarmentId } from '../../src/activities/draw-tailor';
import { within } from '../../src/activities/place-free';
import { flatten, lineOf, nearAngle, stretch } from '../../src/activities/wear-path';
import { fabric, GOWNS, OUTFIT_STYLES } from '../../src/core/creations';
import { makeRng } from '../../src/core/rng';
import { available, COLOURS, PATTERNS_SHELF, TEXTURES_SHELF } from '../../src/core/supplies';
import type { Level } from '../../src/core/types';

const LEVELS: readonly Level[] = [1, 2, 3, 4, 5];
const ids = Object.keys(GARMENTS) as GarmentId[];
/** The cutting table and the sewing table, inside their edges. */
const WIDE = { x: 148, y: 134, w: 398, h: 212 };
const TABLE = { x: 146, y: 132, w: 290, h: 216 };

describe('a line to follow', () => {
  it('goes evenly from end to end', () => {
    const line = lineOf(flatten('M0 0H100V50'));
    expect(line.length).toBeCloseTo(150);
    expect(line.at(0)).toMatchObject({ x: 0, y: 0 });
    expect(line.at(1).y).toBeCloseTo(50);
    expect(line.at(1 / 3).x).toBeCloseTo(50);
  });
  it('comes back to where it began when it is closed', () => {
    const line = lineOf(flatten('M10 10H60V40Q30 60 10 40Z'));
    expect(line.at(1).x).toBeCloseTo(10);
    expect(line.at(1).y).toBeCloseTo(10);
    expect(stretch(line, 0.2, 0.4, 5)).toMatch(/^M/);
  });
  it('never spins a tool the long way round', () => {
    expect(nearAngle(170, -170)).toBe(190);
    expect(Math.abs(nearAngle(725, 10) - 725)).toBeLessThanOrEqual(180);
  });
});

describe('the tailor', () => {
  it.each(ids)('%s is a style that can be worn, and lies inside its box', (id) => {
    const g = garment(id);
    const styles: readonly string[] = g.who === 'unicorn' ? OUTFIT_STYLES.cape : GOWNS;
    expect(styles).toContain(g.style);
    for (const c of g.cuts) {
      const [x, y, w, h] = c.box;
      for (const p of flatten(c.d)) {
        expect(p.x).toBeGreaterThanOrEqual(x - 1);
        expect(p.x).toBeLessThanOrEqual(x + w + 1);
        expect(p.y).toBeGreaterThanOrEqual(y - 1);
        expect(p.y).toBeLessThanOrEqual(y + h + 1);
      }
    }
  });
  it.each(ids)('%s: every seam runs over its cloth', (id) => {
    const g = garment(id);
    const polys = g.cuts.map((c) => flatten(c.d).map((p) => [p.x, p.y] as const));
    for (const seam of g.seams) {
      const line = lineOf(flatten(seam));
      const on = Array.from({ length: 21 }, (_, i) => line.at(i / 20)).filter((p) => polys.some((poly) => within(poly, [p.x, p.y])));
      expect(on.length).toBeGreaterThanOrEqual(19);
    }
  });
  it.each(ids)('%s: the pieces lie on the table side by side, big enough to touch', (id) => {
    const sheets = lay(garment(id).cuts, WIDE);
    sheets.forEach((s, i) => {
      expect(Math.min(s.rect.w, s.rect.h)).toBeGreaterThanOrEqual(80);
      expect(s.rect.x).toBeGreaterThanOrEqual(WIDE.x - 0.01);
      expect(s.rect.x + s.rect.w).toBeLessThanOrEqual(WIDE.x + WIDE.w + 0.01);
      expect(s.rect.y + s.rect.h).toBeLessThanOrEqual(WIDE.y + WIDE.h + 0.01);
      if (i) expect(s.rect.x - sheets[i - 1].rect.x - sheets[i - 1].rect.w).toBeGreaterThanOrEqual(18);
    });
  });
  it.each(LEVELS)('level %i: enough work and never too much', (level) => {
    const jobs = available(JOBS, { level, trips: 0 });
    expect(jobs.length).toBeGreaterThanOrEqual(3);
    for (const id of jobs) {
      const g = garment(id);
      const sheets = lay(g.cuts, WIDE);
      const cuts = share(WORK[level].snips, g.cuts.map((c, i) => lineOf(flatten(c.d).map((p) => onSheet(sheets[i], p))).length));
      const whole = sheetFor(together(g.cuts), TABLE, 0.04);
      const seams = share(WORK[level].stitches, g.seams.map((d) => seamLine(whole, d).length));
      const steps = WORK[level].marks + cuts.reduce((a, b) => a + b, 0) + seams.reduce((a, b) => a + b, 0) + WORK[level].creases;
      expect(steps).toBeGreaterThanOrEqual(16);
      expect(steps).toBeLessThanOrEqual(36);
    }
  });
  it('grows: more garments, tools and stitches', () => {
    for (const s of [JOBS, SEW_TOOLS, STITCHES]) expect(available<string>(s, { level: 5, trips: 0 }).length).toBeGreaterThan(available<string>(s, { level: 1, trips: 0 }).length);
  });
  it('bolts are all different, and the newest pattern is always there', () => {
    for (const level of LEVELS)
      for (let seed = 1; seed <= 30; seed += 1) {
        const at = { level, trips: 0 };
        const patterns = available(PATTERNS_SHELF, at);
        const bolts = planBolts(WORK[level].bolts, { colours: available(COLOURS, at), patterns, textures: available(TEXTURES_SHELF, at) }, [], makeRng(seed));
        expect(bolts).toHaveLength(WORK[level].bolts);
        expect(new Set(bolts.map((b) => b.color)).size).toBe(bolts.length);
        expect(bolts.some((b) => b.pattern === patterns[patterns.length - 1])).toBe(true);
        expect(bolts.every((b) => b.accent !== b.color)).toBe(true);
      }
  });
  it('offers two threads that are not the colour of the cloth', () => {
    const used = [fabric('pink', { pattern: 'dots', accent: 'white' }), fabric('blue')];
    for (let seed = 1; seed <= 30; seed += 1) {
      const [a, b] = planThreads(used, makeRng(seed));
      expect(a).not.toBe(b);
      for (const t of [a, b]) expect(['pink', 'white', 'blue']).not.toContain(t);
    }
  });
  it.each(ids)('%s: the creases are on the cloth', (id) => {
    const g = garment(id);
    const polys = g.cuts.map((c) => flatten(c.d).map((p) => [p.x, p.y] as const));
    for (let seed = 1; seed <= 20; seed += 1) {
      const list = planCreases(g.cuts, 5, makeRng(seed));
      expect(list).toHaveLength(5);
      for (const c of list) expect(polys.some((p) => within(p, [c.x, c.y]))).toBe(true);
      // Drawn as wide as in the game, a crease does not hang over the edge, and some always fit.
      const wide = Math.max(...g.cuts.map((c) => c.box[3])) * 0.09;
      const drawn = planCreases(g.cuts, 5, makeRng(seed), wide);
      expect(drawn.length).toBeGreaterThanOrEqual(3);
      for (const c of drawn) for (const dx of [-0.35, 0.35]) expect(polys.some((p) => within(p, [c.x + dx * wide, c.y]))).toBe(true);
    }
  });
  it('draws without gaps', () => {
    for (const id of ids) {
      const g = garment(id);
      const s = sheetFor(together(g.cuts), TABLE);
      expect(garmentFlatSvg(s, g.cuts, g.cuts.map(() => ({ fabric: fabric('blue'), trim: { kind: 'lace', color: 'white' } })), g.who)).not.toMatch(/NaN|undefined/);
    }
  });
});

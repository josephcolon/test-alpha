import { describe, expect, it } from 'vitest';
import { CARGO, ENGINES, jointX, lawnRailSvg, lineHeight, makeWay, PIECES, planRail, railStyle, restAt, sameWagon, TRACK, trackHeight, WAGONS, wayLength, type PieceId } from '../../src/activities/draw-track-builder';
import { fabric, piece } from '../../src/core/creations';
import { makeRng } from '../../src/core/rng';

const LEVELS = [1, 2, 3, 4, 5];
const pieces = PIECES.items.map((p) => p.id);
const kinds = WAGONS.items.map((w) => w.id);
const cargo = CARGO.items.map((c) => c.id);

describe('track-builder: the round', () => {
  it('has four pieces and one right wagon each time', () => {
    for (const level of LEVELS)
      for (let seed = 1; seed <= 80; seed += 1) {
        const p = planRail(level, makeRng(seed), pieces, kinds, cargo, 'bridge');
        expect(p.tray).toHaveLength(4);
        expect(p.tray).toContain('bridge');
        expect(p.choices).toHaveLength(p.train.length);
        p.choices.forEach((c, i) => {
          expect(c.length).toBeGreaterThanOrEqual(2);
          expect(c.filter((w) => sameWagon(w, p.train[i]))).toHaveLength(1);
          c.forEach((a, k) => expect(c.findIndex((b) => sameWagon(a, b))).toBe(k));
        });
        expect(p.train.some((w) => w.color === p.engine)).toBe(false);
        expect(p.cargo).toHaveLength(level === 1 ? 0 : p.train.length);
      }
  });
  it('leaves only the last wagon open, and only when the pattern gives it away', () => {
    for (const level of [4, 5]) {
      const p = planRail(level, makeRng(5), pieces, kinds, cargo);
      expect(p.open).toBe(true);
      expect(sameWagon(p.train[0], p.train[2])).toBe(true);
      expect(sameWagon(p.train[1], p.train[3])).toBe(true);
      expect(sameWagon(p.train[0], p.train[1])).toBe(false);
      // The other half of the pattern is always among the choices.
      expect(p.choices[3].some((w) => sameWagon(w, p.train[2]))).toBe(true);
    }
    expect(planRail(3, makeRng(5), pieces, kinds, cargo).open).toBe(false);
  });
  it('works with the smallest shelves', () => {
    const p = planRail(1, makeRng(1), ['flat', 'hill', 'dip'], ['tub', 'round'], ['apples', 'hay', 'logs', 'flowers']);
    expect(p.tray).toHaveLength(4);
    expect(p.train).toHaveLength(2);
  });
});

describe('track-builder: the line', () => {
  it('joins without a step, and is never too steep', () => {
    for (const id of pieces) {
      expect(trackHeight(id, 0)).toBeCloseTo(0, 6);
      expect(trackHeight(id, 1)).toBeCloseTo(0, 6);
      for (let t = 0; t < 1; t += 0.01) expect(Math.abs(trackHeight(id, t + 0.01) - trackHeight(id, t)) / (0.01 * TRACK.w)).toBeLessThan(0.85);
    }
  });
  it('is one way from the left to the right', () => {
    const line: PieceId[] = ['big', 'dip', 'wave'];
    const way = makeWay(line);
    expect(way(TRACK.x).x).toBeCloseTo(TRACK.x, 0);
    let last = -1000;
    for (let s = -300; s < 1000; s += 10) {
      const p = way(s);
      expect(p.x).toBeGreaterThan(last);
      expect(p.y).toBeCloseTo(TRACK.y - lineHeight(line, p.x), 0);
      last = p.x;
    }
    expect(way(TRACK.x + wayLength(line)).x).toBeCloseTo(jointX(3), -1);
  });
  it('never leaves the engine out of sight in a tunnel', () => {
    for (const a of pieces)
      for (const b of pieces)
        for (const c of pieces)
          for (const cars of [3, 4, 5]) {
            const long = cars * 45;
            const x = makeWay([a, b, c])(restAt([a, b, c], long, cars) - 22.5).x;
            const i = Math.min(2, Math.floor((x - TRACK.x) / TRACK.w));
            const t = (x - TRACK.x) / TRACK.w - i;
            expect([a, b, c][i] !== 'tunnel' || t <= 0.06 || t >= 0.94).toBe(true);
          }
  });
});

it('track-builder: the line can be kept and drawn', () => {
  for (const e of ENGINES.items) {
    const style = railStyle(e.id, ['tunnel', 'bridge', 'twin'], 4);
    expect(piece(style, fabric('red')).style).toBe(style);
    expect(lawnRailSvg(style, fabric('red', { accent: 'blue' }), 'green')).toContain('0 0 340 226');
  }
  expect(lawnRailSvg('puffer.hill.2', fabric('red'), 'green')).toBeNull();
  expect(lawnRailSvg('nothing', fabric('red'), 'green')).toBeNull();
});

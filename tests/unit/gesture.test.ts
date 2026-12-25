import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { carriedOver, carriedTo, dist, distToBox, Effort, NEAR, nearestBox, type Pt } from '../../src/activities/gesture';

const OPTS = { stride: 56, hold: 640, still: 320, gap: 130 };

/** Play a finger's path at 60 frames a second and count the steps, the touch itself included. */
function play(path: readonly Pt[], o = OPTS, after = 400): { steps: number; at: number[]; shown: number[] } {
  const e = new Effort(o);
  let now = 1000;
  let steps = 0;
  const at: number[] = [];
  const shown: number[] = [];
  const took = (): void => {
    steps += 1;
    at.push(now - 1000);
  };
  e.press(1, path[0], now);
  if (e.tap(now)) took();
  const tick = (): void => {
    now += 16;
    e.rest(16, now);
    if (e.due(now)) took();
    shown.push(steps + e.part);
  };
  for (const p of path.slice(1)) {
    e.move(1, p, now);
    tick();
  }
  e.lift(1);
  for (let t = 0; t < after; t += 16) tick();
  return { steps, at, shown };
}
const circle = (deg: number, r = 26, n = 30): Pt[] => Array.from({ length: n + 1 }, (_, i) => ({ x: r * Math.cos((i * deg * Math.PI) / n / 180), y: r * Math.sin((i * deg * Math.PI) / n / 180) }));
const line = (a: Pt, b: Pt, n = 12): Pt[] => Array.from({ length: n + 1 }, (_, i) => ({ x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n }));

describe('any honest effort counts', () => {
  it('a tap is one step, and only one', () => {
    expect(play([{ x: 0, y: 0 }]).steps).toBe(1);
  });

  it('one circle finishes a fastener of three steps, whichever way it goes', () => {
    expect(play(circle(360)).steps).toBeGreaterThanOrEqual(3);
    expect(play(circle(-360)).steps).toBe(play(circle(360)).steps);
  });

  it('twisting to and fro adds up instead of cancelling out', () => {
    const twist = [40, -40, 40, -40].flatMap((d, i) => circle(d, 30, 8).map((p) => (i % 2 ? { x: p.x, y: -p.y } : p)));
    expect(play(twist).steps).toBeGreaterThanOrEqual(3);
  });

  it('a straight swipe through the very middle counts: there is no dead zone', () => {
    expect(play(line({ x: -56, y: 0 }, { x: 56, y: 0 })).steps).toBe(3);
  });

  it('a finger that stays down keeps the work going, gently', () => {
    const still = Array.from({ length: 125 }, () => ({ x: 0, y: 0 }));
    const r = play(still, OPTS, 0);
    expect(r.steps).toBeGreaterThanOrEqual(3);
    expect(r.steps).toBeLessThanOrEqual(4);
    // A tap that lingers a little is still only a tap.
    expect(play(still.slice(0, 18)).steps).toBe(1);
  });

  it('a trembling finger counts as one that stays down', () => {
    const shaky = Array.from({ length: 125 }, (_, i) => ({ x: i % 2 ? 1.2 : 0, y: 0 }));
    expect(play(shaky, OPTS, 0).steps).toBeGreaterThanOrEqual(3);
  });

  it('two fingers add up, and lifting one takes nothing away', () => {
    const e = new Effort(OPTS);
    e.press(1, { x: -20, y: 0 }, 0);
    e.press(2, { x: 20, y: 0 }, 0);
    e.move(1, { x: -20, y: -30 }, 10);
    e.move(2, { x: 20, y: 30 }, 10);
    expect(e.waiting).toBe(true);
    e.lift(1);
    expect(e.touching).toBe(1);
    expect(e.due(200)).toBe(true);
    expect(e.part).toBeCloseTo(4 / 56);
  });

  it('what is shown never goes back', () => {
    for (const path of [circle(400), circle(-200, 40), line({ x: 0, y: 0 }, { x: 300, y: 40 }, 5)]) {
      const { shown } = play(path);
      shown.forEach((v, i) => i && expect(v).toBeGreaterThanOrEqual(shown[i - 1] - 1e-9));
    }
  });
});

describe('mashing', () => {
  it('ten fingers landing together are one tap', () => {
    const e = new Effort(OPTS);
    expect(Array.from({ length: 10 }, (_, i) => e.tap(1000 + i * 5)).filter(Boolean)).toHaveLength(1);
  });

  it('however far and with however many fingers, steps keep their distance and little is saved up', () => {
    const e = new Effort(OPTS);
    let steps = 0;
    let now = 0;
    for (let i = 0; i < 10; i += 1) e.press(i, { x: 0, y: 0 }, 0);
    for (; now < 1000; now += 16) {
      for (let i = 0; i < 10; i += 1) e.move(i, { x: Math.sin(now) * 200, y: i }, now);
      if (e.due(now)) steps += 1;
    }
    expect(steps).toBeLessThanOrEqual(Math.ceil(1000 / OPTS.gap));
    for (let i = 0; i < 10; i += 1) e.lift(i);
    let after = 0;
    for (; now < 4000; now += 16) if (e.due(now)) after += 1;
    expect(after).toBeLessThanOrEqual(2);
  });

  it('a finger that was never put down here does nothing', () => {
    const e = new Effort(OPTS);
    e.move(5, { x: 900, y: 0 }, 10);
    e.rest(5000, 5000);
    expect(e.waiting).toBe(false);
  });
});

describe('what a finger means', () => {
  const boxes = [{ x: 0, y: 0, w: 88, h: 88 }, { x: 106, y: 0, w: 88, h: 88 }];
  it('takes the one under it, else the nearest, else none', () => {
    expect(nearestBox({ x: 40, y: 40 }, boxes)).toBe(0);
    expect(nearestBox({ x: 95, y: 40 }, boxes)).toBe(0);
    expect(nearestBox({ x: 100, y: 40 }, boxes)).toBe(1);
    expect(nearestBox({ x: 150, y: 88 + NEAR - 1 }, boxes)).toBe(1);
    expect(nearestBox({ x: 150, y: 88 + NEAR + 1 }, boxes)).toBe(-1);
    expect(nearestBox({ x: 0, y: 0 }, [])).toBe(-1);
  });
  it('measures to the edge of a box', () => {
    expect(distToBox({ x: 91, y: 92 }, boxes[0])).toBe(5);
    expect(dist({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
  });
  it('a carried colour need not get all the way, but one that goes nowhere stays put', () => {
    const doll = { x: 100, y: 100, w: 100, h: 200 };
    const from = { x: 400, y: 200 };
    expect(carriedOver(from, { x: 150, y: 200 }, doll)).toBe(true);
    expect(carriedOver(from, { x: 330, y: 215 }, doll)).toBe(true);
    expect(carriedOver(from, { x: 390, y: 200 }, doll)).toBe(false);
    expect(carriedOver(from, { x: 480, y: 210 }, doll)).toBe(false);
  });
});

it('the gesture maths is pure', () => {
  const code = readFileSync(join(__dirname, '../../src/activities/gesture.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  expect(code).not.toMatch(/\b(document|window|performance|requestAnimationFrame|setTimeout|Math\.random|import)\b/);
});

it('a colour let go short prefers a pale place ahead, but a place it lies on wins', () => {
  const near = { x: 100, y: 0, w: 80, h: 80 };
  const far = { x: 200, y: 0, w: 80, h: 80 };
  const from = { x: 0, y: 40 };
  expect(carriedTo(from, { x: 70, y: 40 }, [near, far], [true, true])).toBe(0);
  expect(carriedTo(from, { x: 70, y: 40 }, [near, far], [false, true])).toBe(1);
  expect(carriedTo(from, { x: 96, y: 40 }, [near, far], [false, true])).toBe(0);
  expect(carriedTo(from, { x: 140, y: 40 }, [near, far], [false, true])).toBe(0);
  expect(carriedTo(from, { x: 70, y: 40 }, [near, far], [false, false])).toBe(0);
});

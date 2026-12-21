/**
 * Paint the rainbow: the pure pieces (which stripe a tap lands on, the colour
 * a tap gives, what the board receives).
 */
import { describe, expect, it } from 'vitest';
import {
  bandOf,
  finalColours,
  nextColour,
  paintTarget,
  RAINBOW_ARCH,
  RAINBOW_CLASSIC,
  RAINBOW_CYCLE,
  stripeAt,
  stripePoint,
  stripeRadius,
  STRIPES,
  type Arch,
} from '../../src/activities/draw-lina-b';
import { paint } from '../../src/art';
import { ZONES } from '../../src/world/layout';

/** The play region between the corner portraits (as in kit.ts, which cannot load outside a browser). */
const PLAY = { x: ZONES.goLeft.x + ZONES.goLeft.w + 18, y: 120, w: ZONES.goRight.x - 18 - (ZONES.goLeft.x + ZONES.goLeft.w + 18) };

const ARCH: Arch = RAINBOW_ARCH;

describe('paint the rainbow', () => {
  it('has 5 or 6 stripes, each a soft paint colour, all different', () => {
    expect(STRIPES).toBeGreaterThanOrEqual(5);
    expect(STRIPES).toBeLessThanOrEqual(6);
    expect(new Set(RAINBOW_CLASSIC).size).toBe(RAINBOW_CLASSIC.length);
    expect(new Set(RAINBOW_CYCLE).size).toBe(RAINBOW_CYCLE.length);
    const soft = Object.values(paint);
    for (const c of RAINBOW_CYCLE) expect(soft).toContain(c);
    for (const c of RAINBOW_CLASSIC) expect(RAINBOW_CYCLE).toContain(c);
  });

  it('gives every stripe its classic colour on the first tap, then cycles', () => {
    for (let i = 0; i < STRIPES; i += 1) {
      expect(nextColour(i, null)).toBe(RAINBOW_CLASSIC[i]);
      let c = nextColour(i, null);
      const seen = new Set([c]);
      for (let k = 1; k < RAINBOW_CYCLE.length; k += 1) {
        const next = nextColour(i, c);
        expect(next).not.toBe(c);
        c = next;
        seen.add(c);
      }
      // A full round visits every colour and comes back.
      expect(seen.size).toBe(RAINBOW_CYCLE.length);
      expect(nextColour(i, c)).toBe(RAINBOW_CLASSIC[i]);
    }
  });

  it('finds the stripe under a point, and clamps points off the rainbow', () => {
    for (let i = 0; i < STRIPES; i += 1) {
      for (const deg of [5, 30, 90, 150, 175]) {
        const p = stripePoint(ARCH, i, deg);
        expect(stripeAt(ARCH, p.x, p.y)).toBe(i);
      }
    }
    expect(stripeAt(ARCH, ARCH.cx, ARCH.cy - ARCH.outer - 80)).toBe(0);
    expect(stripeAt(ARCH, ARCH.cx, ARCH.cy)).toBe(STRIPES - 1);
    expect(stripeAt(ARCH, 0, 0)).toBe(0);
    expect(stripeRadius(ARCH, 0)).toBeCloseTo(ARCH.outer - bandOf(ARCH) / 2);
  });

  it('keeps the rainbow inside the play field (between the portraits) and below the caption', () => {
    expect(ARCH.cx).toBe(PLAY.x + PLAY.w / 2);
    expect(ARCH.cx - ARCH.outer).toBeGreaterThanOrEqual(PLAY.x);
    expect(ARCH.cx + ARCH.outer).toBeLessThanOrEqual(PLAY.x + PLAY.w);
    expect(ARCH.cy - ARCH.outer).toBeGreaterThanOrEqual(PLAY.y);
  });

  it('hands the board a full rainbow, outermost first', () => {
    const none = finalColours(Array(STRIPES).fill(null));
    expect(none).toEqual([...RAINBOW_CLASSIC]);
    const some = finalColours([paint.pink, null, null, paint.aqua, null, null]);
    expect(some).toHaveLength(STRIPES);
    expect(some[0]).toBe(paint.pink);
    expect(some[1]).toBe(RAINBOW_CLASSIC[1]);
    expect(some[3]).toBe(paint.aqua);
  });

  describe('paintTarget', () => {
    const blank = (): Array<string | null> => Array.from({ length: STRIPES }, () => null);
    const at = (r: number, deg = 90): { x: number; y: number } => {
      const t = (deg * Math.PI) / 180;
      return { x: ARCH.cx + Math.cos(t) * r, y: ARCH.cy - Math.sin(t) * r };
    };

    it('paints the stripe under the finger while it is unpainted', () => {
      for (let i = 0; i < STRIPES; i += 1) {
        const p = stripePoint(ARCH, i, 60);
        expect(paintTarget(ARCH, p.x, p.y, blank())).toBe(i);
      }
    });

    it('reaches an unpainted neighbour when the finger lands near its edge on a painted stripe', () => {
      const band = bandOf(ARCH);
      for (let i = 0; i < STRIPES; i += 1) {
        const painted = blank();
        painted[i] = RAINBOW_CLASSIC[i];
        // Just inside stripe i, towards the next stripe in (i + 1) or out (i - 1).
        if (i + 1 < STRIPES) {
          const p = at(stripeRadius(ARCH, i) - band * 0.4);
          expect(paintTarget(ARCH, p.x, p.y, painted)).toBe(i + 1);
        }
        if (i - 1 >= 0) {
          const p = at(stripeRadius(ARCH, i) + band * 0.4);
          expect(paintTarget(ARCH, p.x, p.y, painted)).toBe(i - 1);
        }
      }
    });

    it('never jumps more than a band away, and recolours the stripe under the finger once all are painted', () => {
      const painted = blank();
      for (let i = 0; i < STRIPES - 1; i += 1) painted[i] = RAINBOW_CLASSIC[i];
      // The middle of the outermost stripe: the only unpainted one (innermost) is far away.
      const p = stripePoint(ARCH, 0, 90);
      expect(paintTarget(ARCH, p.x, p.y, painted)).toBe(0);
      const all = [...RAINBOW_CLASSIC];
      for (let i = 0; i < STRIPES; i += 1) {
        const q = stripePoint(ARCH, i, 120);
        expect(paintTarget(ARCH, q.x, q.y, all)).toBe(i);
      }
    });

    it('one sloppy tap near each stripe still fills the whole rainbow', () => {
      const band = bandOf(ARCH);
      for (const off of [-0.45, -0.2, 0.2, 0.45]) {
        const painted = blank();
        for (let i = 0; i < STRIPES; i += 1) {
          const p = at(stripeRadius(ARCH, i) + band * off, 40 + i * 20);
          const s = paintTarget(ARCH, p.x, p.y, painted);
          painted[s] = nextColour(s, painted[s]);
        }
        expect(painted.every((c) => c !== null)).toBe(true);
      }
    });
  });
});

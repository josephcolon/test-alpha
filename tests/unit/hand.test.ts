import { describe, expect, it } from 'vitest';
import { HAND } from '../../src/art';
import { handFlip, handLean } from '../../src/ui/hand';

const W = 694;

describe('demo hand placement', () => {
  it('hangs towards the middle: unmirrored on the left half, mirrored on the right', () => {
    expect(handFlip(66)).toBe(false);
    expect(handFlip(119)).toBe(false);
    expect(handFlip(300)).toBe(false);
    expect(handFlip(400)).toBe(true);
    expect(handFlip(575)).toBe(true);
    expect(handFlip(662)).toBe(true);
  });

  it('never reaches past the left or right edge of the field', () => {
    const reach = HAND.w - HAND.tipX;
    for (let x = reach; x <= W - reach; x += 1) {
      const [from, to] = handFlip(x) ? [x - reach, x] : [x, x + reach];
      expect(from).toBeGreaterThanOrEqual(0);
      expect(to).toBeLessThanOrEqual(W);
    }
  });

  it('stands upright when there is room and leans over near the bottom edge', () => {
    expect(handLean(120)).toBe(0);
    expect(handLean(300)).toBe(0);
    const low = [326, 334, 345, 360];
    let last = 0;
    for (const y of low) {
      const lean = handLean(y);
      expect(lean).toBeGreaterThanOrEqual(last);
      expect(lean).toBeLessThanOrEqual(80);
      last = lean;
    }
    expect(handLean(345)).toBeGreaterThan(0);
  });
});

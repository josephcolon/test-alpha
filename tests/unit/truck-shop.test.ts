/** The truck workshop: what is on offer is pure (slot + truck + rng in, three parts out). */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { bodyColour, FIXING, HIGH_SLOTS, keepStripeVisible, LOW_SLOTS, offerPaints, offerParts, planShop } from '../../src/activities/truck-shop-plan';
import { applyCreations, emptyCreations, emptyTruck, fabric, piece, TRUCK_STYLES } from '../../src/core/creations';
import { makeRng } from '../../src/core/rng';
import type { TruckKind } from '../../src/core/types';

const KINDS: TruckKind[] = ['dump', 'fire', 'tow'];
const SLOTS = [...LOW_SLOTS, ...HIGH_SLOTS];

describe('truck-shop', () => {
  it('is a player two delight', () => {
    const src = readFileSync(join(__dirname, '../../src/activities/defs/truck-shop.ts'), 'utf8');
    expect(src).toMatch(/id: 'truck-shop',\s*track: 'p2',\s*kind: 'delight'/);
  });

  it('offers three parts that differ in shape and colour, all of them savable', () => {
    for (const slot of SLOTS)
      for (const kind of KINDS)
        for (let seed = 1; seed <= 100; seed += 1) {
          const parts = offerParts(slot, kind, emptyTruck(), makeRng(seed));
          expect(parts).toHaveLength(3);
          expect(new Set(parts.map((p) => p.style)).size).toBe(3);
          expect(new Set(parts.map((p) => p.fabric.color)).size).toBe(3);
          for (const p of parts) {
            expect(TRUCK_STYLES[slot] as readonly string[]).toContain(p.style);
            expect(p.fabric.accent).not.toBe(p.fabric.color);
            expect(applyCreations(emptyCreations(), { truck: { [slot]: p } }).truck[slot]).toEqual(p);
          }
        }
  });

  it('never offers the colour a slot already has, nor a stripe or paint in the body colour', () => {
    for (const kind of KINDS)
      for (let seed = 1; seed <= 200; seed += 1) {
        const build = { ...emptyTruck(), body: piece('paint', fabric('blue')), wheels: piece('star', fabric('red')) };
        expect(offerParts('wheels', kind, build, makeRng(seed)).some((p) => p.fabric.color === 'red')).toBe(false);
        expect(offerParts('stripe', kind, build, makeRng(seed)).some((p) => p.fabric.color === 'blue')).toBe(false);
        expect(offerParts('stripe', kind, emptyTruck(), makeRng(seed)).some((p) => p.fabric.color === bodyColour(kind, {}))).toBe(false);
        expect(offerPaints(kind, build, makeRng(seed)).some((f) => f.color === 'blue')).toBe(false);
      }
  });

  it('keeps a stripe visible when the body is painted its colour', () => {
    const stripe = piece('flames', fabric('pink', { pattern: 'dots' }));
    const same = keepStripeVisible('dump', { ...emptyTruck(), stripe, body: piece('paint', fabric('pink')) });
    expect(same.stripe?.style).toBe('flames');
    expect(same.stripe?.fabric.color).toBe('white');
    const other = { ...emptyTruck(), stripe, body: piece('paint', fabric('green')) };
    expect(keepStripeVisible('dump', other)).toBe(other);
    expect(keepStripeVisible('fire', emptyTruck()).stripe).toBeNull();
  });

  it('gives every slot a tool, and a few more turns at higher levels', () => {
    for (const s of SLOTS) expect(FIXING[s]).toBeTruthy();
    expect([1, 2, 3].map((l) => planShop(l, 'wheels', 'horn').turns)).toEqual([4, 5, 6]);
    expect(planShop(Number.NaN, 'wheels', 'horn').turns).toBe(4);
  });
});

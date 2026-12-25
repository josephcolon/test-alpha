import { describe, expect, it } from 'vitest';
import {
  BLOOM_GAP, BLOOM_LEAST, bloomArea, bloomSvg, bunchOf, bunchOnLawnSvg, bunchPieces, FILLERS, FLOWERS, FORMS, niceSpots, pickedTray, plainBunch, planReceivers, POTS, RECEIVERS, roomFor, safeGarden, seedPackets, wrapParts, type BunchLook,
} from '../../src/activities/draw-flower-studio';
import { freeSpot, within } from '../../src/activities/place-free';
import { fabric, safeFabric } from '../../src/core/creations';
import { hashString, makeRng } from '../../src/core/rng';
import { COLOURS, available } from '../../src/core/supplies';
import type { Level } from '../../src/core/types';

const LEVELS: readonly Level[] = [1, 2, 3, 4, 5];
const SEEDS = Array.from({ length: 30 }, (_, i) => `flower-${i}`);

describe('flower studio', () => {
  it('lays out four different packets in four colours, the drawn and the newest flower among them', () => {
    for (const level of LEVELS)
      for (const seed of SEEDS) {
        const all = available(FLOWERS, { level, trips: 0 });
        const packets = seedPackets(makeRng(hashString(seed)), all[0], all, available(COLOURS, { level, trips: 0 }));
        expect(new Set(packets.map((p) => p.what)).size).toBe(4);
        expect(new Set(packets.map((p) => p.color)).size).toBe(4);
        expect(packets.map((p) => p.what)).toContain(all[0]);
        expect(packets.map((p) => p.what)).toContain(all[all.length - 1]);
      }
  });
  it('has everything that grew on the table, with greenery in the first handful', () => {
    for (const level of LEVELS) {
      const packets = seedPackets(makeRng(hashString('x')), 'tulip', available(FLOWERS, { level, trips: 0 }), available(COLOURS, { level, trips: 0 }));
      for (const grown of [packets.slice(0, 1), packets.slice(0, POTS[level]), [packets[0], packets[0], packets[1]]]) {
        const tray = pickedTray(grown, available(FILLERS, { level, trips: 0 }));
        expect(tray.length % 4).toBe(0);
        for (const g of grown) expect(tray).toContainEqual(g);
        expect(tray.slice(0, 4).map((b) => b.what)).toContain('fern');
      }
    }
  });
  it('has the teammate and the drawn friend among three', () => {
    for (const seed of SEEDS)
      for (const first of available(RECEIVERS, { level: 5, trips: 0 })) {
        const three = planReceivers(makeRng(hashString(seed)), first, available(RECEIVERS, { level: 5, trips: 0 }));
        expect(new Set(three).size).toBe(3);
        expect(three).toEqual(expect.arrayContaining(['truck', first]));
      }
  });
  it('grows, and every shape has room for what it needs', () => {
    for (let i = 1; i < 5; i += 1) {
      expect(POTS[LEVELS[i]]).toBeGreaterThanOrEqual(POTS[LEVELS[i - 1]]);
      expect(BLOOM_LEAST[LEVELS[i]]).toBeGreaterThanOrEqual(BLOOM_LEAST[LEVELS[i - 1]]);
    }
    for (const { id } of FORMS.items) {
      expect(roomFor(id)).toBeGreaterThanOrEqual(BLOOM_LEAST[5]);
      const area = bloomArea(id);
      const taken: Array<[number, number]> = [];
      for (let k = 0; k < BLOOM_LEAST[5]; k += 1) {
        const at = freeSpot([120, 120], taken, area, BLOOM_GAP);
        expect(within(area, at)).toBe(true);
        for (const [x, y] of taken) expect(Math.hypot(x - at[0], y - at[1])).toBeGreaterThan(22);
        taken.push(at);
      }
      for (const p of niceSpots(id)) {
        const at = freeSpot(p, [], area, BLOOM_GAP);
        expect(Math.hypot(at[0] - p[0], at[1] - p[1])).toBeLessThan(14);
      }
    }
  });
  it('has big parts to wrap, well apart', () => {
    for (const { id } of FORMS.items) {
      const { wrap, ribbon } = wrapParts(id);
      for (const r of [wrap, ribbon]) {
        expect(Math.min(r.w, r.h)).toBeGreaterThanOrEqual(80);
        expect(r.x).toBeGreaterThanOrEqual(4);
        expect(r.x + r.w).toBeLessThanOrEqual(231);
        expect(r.y + r.h).toBeLessThanOrEqual(250);
      }
      const dy = Math.max(ribbon.y - wrap.y - wrap.h, wrap.y - ribbon.y - ribbon.h);
      expect(dy).toBeGreaterThanOrEqual(18);
    }
  });
  const bunch: BunchLook = { ...plainBunch('heart'), wrap: fabric('pink', { pattern: 'dots' }), ribbon: fabric('aqua'), blooms: [{ what: { what: 'rose', color: 'red' }, at: [32, 100] }, { what: { what: 'fern', color: 'green' }, at: [200, 66] }] };
  it('saves a bunch and draws the same one again', () => {
    const pieces = bunchPieces(bunch);
    expect(pieces[pieces.length - 1].id).toBe('flower-studio.bunch');
    for (const p of pieces) for (const v of [p.id, p.style]) expect(v).toMatch(/^[a-z][a-z0-9.-]{0,39}$/i);
    expect(bunchOf(pieces)).toEqual(bunch);
    for (const { id } of FORMS.items) expect(bunchOnLawnSvg({ ...bunch, form: id })).not.toMatch(/NaN|undefined/);
    expect(bunchOf(pieces.map((p) => ({ ...p, style: 'nobody-knows' })))).toBeNull();
    const draft = { grown: [bunch.blooms[0].what], look: bunch };
    expect(safeGarden(JSON.parse(JSON.stringify(draft)), safeFabric)).toEqual(draft);
    for (const bad of [null, {}, { ...draft, grown: [] }, { ...draft, look: { ...bunch, form: 'x' } }]) expect(safeGarden(bad, safeFabric)).toBeNull();
  });
  it('draws every flower', () => {
    for (const f of [...FLOWERS.items, ...FILLERS.items]) expect(bloomSvg({ what: f.id, color: 'pink' })).not.toMatch(/NaN|undefined/);
  });
});

import { describe, expect, it } from 'vitest';
import { BEDS, BOXES, CRITTERS, EXTRA_AREA, EXTRA_GAP, EXTRA_LEAST, EXTRA_MOST, EXTRA_NICE, EXTRAS, extraTray, planGuests, plainRoom, roomOf, roomPieces, safeRoom, towerOnLawnSvg, type RoomLook } from '../../src/activities/draw-room-maker';
import { boltsFor, clothBolts, mixUp } from '../../src/activities/makeover-plan';
import { freeSpot, within } from '../../src/activities/place-free';
import { fabric, safeFabric } from '../../src/core/creations';
import { hashString, makeRng } from '../../src/core/rng';
import { COLOURS, available, PATTERNS_SHELF, TEXTURES_SHELF } from '../../src/core/supplies';
import { made } from '../../src/scenes/made/room-maker';
import type { Level } from '../../src/core/types';

const LEVELS: readonly Level[] = [1, 2, 3, 4, 5];
const SEEDS = Array.from({ length: 30 }, (_, i) => `room-${i}`);

describe('room maker', () => {
  it('offers three different friends with a bed each at every level, the drawn bed among them', () => {
    for (const level of LEVELS)
      for (const seed of SEEDS) {
        const beds = available(BEDS, { level, trips: 0 });
        const first = beds[beds.length - 1];
        const guests = planGuests(makeRng(hashString(seed)), first, available(CRITTERS, { level, trips: 0 }), beds);
        expect(guests).toHaveLength(3);
        expect(new Set(guests.map((g) => g.who)).size).toBe(3);
        expect(new Set(guests.map((g) => g.bed)).size).toBe(3);
        expect(guests.map((g) => g.bed)).toContain(first);
      }
  });

  it('grows: never fewer boxes, little things, friends or cloths at a higher level', () => {
    for (let i = 1; i < 5; i += 1) {
      const [a, b] = [LEVELS[i - 1], LEVELS[i]];
      expect(BOXES[b].length).toBeGreaterThanOrEqual(BOXES[a].length);
      expect(EXTRA_LEAST[b]).toBeGreaterThanOrEqual(EXTRA_LEAST[a]);
      expect(boltsFor(b)).toBeGreaterThanOrEqual(boltsFor(a));
      for (const s of [CRITTERS, BEDS, EXTRAS]) expect(available(s, { level: b, trips: 0 }).length).toBeGreaterThanOrEqual(available(s, { level: a, trips: 0 }).length);
    }
  });

  it('lays out each cloth in four colours to a handful, none twice', () => {
    for (const level of LEVELS)
      for (const seed of SEEDS) {
        const bolts = clothBolts(makeRng(hashString(seed)), { colours: available(COLOURS, { level, trips: 0 }), patterns: available(PATTERNS_SHELF, { level, trips: 0 }), textures: available(TEXTURES_SHELF, { level, trips: 0 }) }, boltsFor(level));
        expect(bolts).toHaveLength(boltsFor(level));
        for (let p = 0; p < bolts.length; p += 4) expect(new Set(bolts.slice(p, p + 4).map((f) => f.color)).size).toBe(4);
        expect(new Set(bolts.map((f) => `${f.color} ${f.pattern} ${f.texture}`)).size).toBe(bolts.length);
        for (const f of bolts) if (f.pattern !== 'plain') expect(f.accent).not.toBe(f.color);
      }
  });

  it('keeps every colour when mixing them up', () => {
    const all = available(COLOURS, { level: 5, trips: 0 });
    expect([...mixUp(makeRng(hashString('a')), all)].sort()).toEqual([...all].sort());
  });

  it('puts every little thing on the table once, and has room for all that fit', () => {
    for (const level of LEVELS) {
      const all = available(EXTRAS, { level, trips: 0 });
      expect([...extraTray(makeRng(hashString('t')), all)].sort()).toEqual([...all].sort());
    }
    expect(EXTRA_NICE.length).toBe(EXTRA_MOST);
    const taken: Array<[number, number]> = [];
    // All in one corner: they move over and none hides another.
    for (let i = 0; i < EXTRA_MOST; i += 1) {
      const spot = freeSpot([0, 0], taken, EXTRA_AREA, EXTRA_GAP);
      for (const [x, y] of taken) expect(Math.hypot(x - spot[0], y - spot[1])).toBeGreaterThan(EXTRA_GAP - 0.01);
      taken.push(spot);
    }
    for (const p of EXTRA_NICE) expect(within(EXTRA_AREA, p)).toBe(true);
  });

  const room: RoomLook = {
    ...plainRoom({ who: 'fox', bed: 'moon' }),
    wall: [fabric('pink', { pattern: 'dots' }), fabric('aqua')],
    cover: fabric('purple', { texture: 'velvet' }),
    extras: [{ what: 'rocket', at: [136, 40] }, { what: 'teddy', at: [30, 190] }],
  };
  it('saves a room and draws the same one again', () => {
    const pieces = roomPieces(room);
    expect(pieces[pieces.length - 1].id).toBe('room-maker.room');
    for (const p of pieces) for (const v of [p.id, p.style]) expect(v).toMatch(/^[a-z][a-z0-9.-]{0,39}$/i);
    expect(roomOf(pieces)).toEqual(room);
    expect(towerOnLawnSvg(room)).toMatch(/^<svg/);
    expect(made[0].svg(pieces[pieces.length - 1], pieces)).toMatch(/^<svg/);
    expect(roomOf(pieces.map((p) => ({ ...p, style: 'nobody-knows' })))).toBeNull();
  });
  it('reads a draft back and refuses a broken one', () => {
    expect(safeRoom(JSON.parse(JSON.stringify(room)), safeFabric)).toEqual(room);
    for (const bad of [null, 3, {}, { ...room, who: 'nobody' }, { ...room, wall: [] }]) expect(safeRoom(bad, safeFabric)).toBeNull();
  });
});

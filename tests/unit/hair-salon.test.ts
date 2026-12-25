import { describe, expect, it } from 'vitest';
import {
  CARES, CLIENTS, clipArea, CLIP_GAP, CLIP_LEAST, CLIP_MOST, CLIP_NICE, CLIPS, clipTray, dab, hairOf, hairPieces, hairShelf, headSvg, maneOf, photoOnLawnSvg, plainHair, planCare, planClients, planStyles, safeHair, SPOTS_AT, HAIR_SPOTS, STYLES, type HairLook,
} from '../../src/activities/draw-hair-salon';
import { freeSpot, within } from '../../src/activities/place-free';
import { fabric, safeFabric } from '../../src/core/creations';
import { hashString, makeRng } from '../../src/core/rng';
import { COLOURS, available, PATTERNS_SHELF } from '../../src/core/supplies';
import type { Level } from '../../src/core/types';

const LEVELS: readonly Level[] = [1, 2, 3, 4, 5];
const SEEDS = Array.from({ length: 30 }, (_, i) => `hair-${i}`);

describe('hair salon', () => {
  it('always has the unicorn and the drawn guest among three', () => {
    for (const level of LEVELS)
      for (const seed of SEEDS)
        for (const first of available(CLIENTS, { level, trips: 0 })) {
          const three = planClients(makeRng(hashString(seed)), first, available(CLIENTS, { level, trips: 0 }));
          expect(new Set(three).size).toBe(3);
          expect(three).toContain('unicorn');
          expect(three).toContain(first);
        }
  });
  it('has one thing to do first, and two from level 3, the wash last', () => {
    for (const level of LEVELS)
      for (const seed of SEEDS)
        for (const first of CARES) {
          const cares = planCare(makeRng(hashString(seed)), first, level);
          expect(cares).toHaveLength(level < 3 ? 1 : 2);
          expect(new Set(cares).size).toBe(cares.length);
          expect(cares).toContain(first);
          if (cares.length > 1) expect(cares[0]).not.toBe('wash');
        }
    for (const level of LEVELS) expect(SPOTS_AT[level]).toBeLessThanOrEqual(HAIR_SPOTS.length);
  });
  it('shows the newest hairstyle and the drawn one', () => {
    for (const level of LEVELS)
      for (const seed of SEEDS) {
        const all = available(STYLES, { level, trips: 0 });
        const three = planStyles(makeRng(hashString(seed)), all[0], all);
        expect(new Set(three).size).toBe(3);
        expect(three).toContain(all[0]);
        expect(three).toContain(all[all.length - 1]);
      }
  });
  it('fills every handful with three colours and one fancy thing', () => {
    for (const level of LEVELS)
      for (const seed of SEEDS) {
        const shelf = hairShelf(makeRng(hashString(seed)), { colours: available(COLOURS, { level, trips: 0 }), patterns: available(PATTERNS_SHELF, { level, trips: 0 }) }, level);
        expect(shelf).toHaveLength(level <= 2 ? 8 : level <= 4 ? 12 : 16);
        shelf.forEach((i, k) => expect(i.kind === 'dye').toBe(k % 4 !== 3));
        for (let p = 0; p < shelf.length; p += 4) expect(new Set(shelf.slice(p, p + 3).map((i) => (i.kind === 'dye' ? i.color : ''))).size).toBe(3);
      }
  });
  it('dyes without losing the streaks, and never hides them in their own colour', () => {
    const streaked = dab(fabric('pink'), { kind: 'pattern', pattern: 'stripes', accent: 'yellow' });
    expect(streaked).toMatchObject({ color: 'pink', pattern: 'stripes', accent: 'yellow' });
    const yellow = dab(streaked, { kind: 'dye', color: 'yellow' });
    expect(yellow.pattern).toBe('stripes');
    expect(yellow.accent).not.toBe('yellow');
    expect(dab(streaked, { kind: 'pattern', pattern: 'stripes', accent: 'yellow' }).pattern).toBe('plain');
    expect(dab(fabric('white'), { kind: 'pattern', pattern: 'dots', accent: 'white' }).accent).not.toBe('white');
  });
  it('keeps clips on the hair, off the face and off each other', () => {
    for (const { id } of STYLES.items) {
      const area = clipArea(id);
      expect(within(area, [120, 104])).toBe(false);
      for (const want of [...CLIP_NICE, [120, 104] as const]) {
        const taken: Array<[number, number]> = [];
        for (let i = 0; i < CLIP_MOST; i += 1) {
          const at = freeSpot(want, taken, area, CLIP_GAP);
          expect(within(area, at)).toBe(true);
          for (const [x, y] of taken) expect(Math.hypot(x - at[0], y - at[1])).toBeGreaterThan(CLIP_GAP - 0.01);
          taken.push(at);
        }
      }
    }
    for (const level of LEVELS) {
      const tray = clipTray(makeRng(hashString('c')), available(CLIPS, { level, trips: 0 }), available(COLOURS, { level, trips: 0 }));
      expect(tray.length % 4).toBe(0);
      expect(new Set(tray.map((c) => c.what)).size).toBe(available(CLIPS, { level, trips: 0 }).length);
      expect(CLIP_LEAST[level]).toBeLessThanOrEqual(CLIP_MOST);
    }
  });
  const hair: HairLook = { ...plainHair('moon', 'aqua'), style: 'bun', left: fabric('pink'), clips: [{ what: { what: 'bow', color: 'red' }, at: [84, 50] }] };
  it('saves a head of hair and draws the same one again', () => {
    const pieces = hairPieces(hair);
    expect(pieces[pieces.length - 1].id).toBe('hair-salon.photo');
    for (const p of pieces) for (const v of [p.id, p.style]) expect(v).toMatch(/^[a-z][a-z0-9.-]{0,39}$/i);
    expect(hairOf(pieces)).toEqual(hair);
    expect(photoOnLawnSvg(hair)).toMatch(/^<svg/);
    expect(hairOf(pieces.map((p) => ({ ...p, style: 'nobody-knows' })))).toBeNull();
    expect(safeHair(JSON.parse(JSON.stringify({ ...hair, clips: [] })), safeFabric)).toEqual({ ...hair, clips: [] });
    for (const bad of [null, {}, { ...hair, style: 'x' }]) expect(safeHair(bad, safeFabric)).toBeNull();
  });
  it('gives the unicorn a mane of the main colour, or a rainbow of three', () => {
    expect(maneOf(hair)).toBe('aqua');
    expect(maneOf({ ...hair, right: fabric('yellow') })).toBe('rainbow');
  });
  it('draws every guest in every style at every step', () => {
    for (const c of CLIENTS.items) for (const s of STYLES.items) for (const n of [0, 1, 2, 3]) expect(headSvg({ ...plainHair(c.id), style: s.id }, n)).not.toMatch(/NaN|undefined/);
  });
});

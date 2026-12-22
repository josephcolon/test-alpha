/** The dress studio's pure plans: outfits, cloth and trims, paint mixing, and the print shop. */
import { describe, expect, it } from 'vitest';
import {
  blanksFor, clothPiece, clothShelf, dip, DIPS, firstInks, makePrint, makings, MIX_IDS, MIXES, pageCount, pageOf, paintPiece, paintShelf,
  planMix, plainOutfit, rowFor, RULES, rulesFor, showsOn, slotOf, SPOTS, stampTray, trimOf, trimShelf, UNICORN_PARTS, UNICORN_SETS, VISIBLE, wearable,
} from '../../src/activities/studio-plan';
import { friendSvg, mixDyes, fabricPaint } from '../../src/art';
import { applyCreations, DYES, emptyCreations, fabric, FRIENDS, GOWNS, MAX_PRINTS, OUTFIT_SLOTS, OUTFIT_STYLES, piece, safeCreations } from '../../src/core/creations';
import { makeRng } from '../../src/core/rng';
import type { Fabric } from '../../src/core/types';

const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);
const print = (color: Fabric['color']): Fabric => ({ ...fabric(color), print: { unit: [{ shape: 'heart', color: 'red' }, { shape: 'drop', color: 'blue' }], rows: 'steps' } });

describe('outfits', () => {
  it('every set dresses all four parts in garments that exist', () => {
    for (const [name, set] of Object.entries(UNICORN_SETS)) {
      for (const slot of OUTFIT_SLOTS) if (set[slot]) expect(OUTFIT_STYLES[slot], `${name} ${slot}`).toContain(set[slot]);
      const outfit = plainOutfit(name);
      expect(wearable(outfit), name).toBe(true);
      expect(new Set(UNICORN_PARTS.map((p) => slotOf(p, outfit))).size).toBe(4);
    }
    expect(slotOf('back', plainOutfit('rider'))).toBe('saddle');
    expect(wearable(emptyCreations().wardrobe.outfit)).toBe(false);
  });

  it('the paint shelf holds every paint once, the first page never doubling up', () => {
    for (const s of SEEDS) {
      const shelf = paintShelf(makeRng(s));
      expect([...shelf].sort()).toEqual([...DYES].sort());
      expect(shelf.slice(0, VISIBLE)).not.toContain('white');
    }
  });

  it('"more" goes through every item, always a full table', () => {
    for (let n = 1; n < 20; n += 1) {
      const items = Array.from({ length: n }, (_, i) => i);
      const seen = new Set<number>();
      for (let p = 0; p < pageCount(n); p += 1) {
        const page = pageOf(items, p);
        expect(page.length).toBe(Math.min(n, VISIBLE));
        expect(new Set(page).size).toBe(page.length);
        page.forEach((i) => seen.add(i));
      }
      expect(seen.size).toBe(n);
    }
  });

  it('her own prints lie on top, newest first', () => {
    const shelf = clothShelf(makeRng(1), [print('pink'), print('aqua'), print('gold')]);
    expect(shelf[0]).toEqual({ kind: 'print', fabric: print('gold') });
    expect(shelf[1]).toEqual({ kind: 'print', fabric: print('aqua') });
    expect(shelf.filter((i) => i.kind === 'print')).toHaveLength(2);
    expect(clothShelf(makeRng(1), []).some((i) => i.kind === 'print')).toBe(false);
  });

  it('a pattern always shows, whatever was painted before or after', () => {
    for (const s of SEEDS) {
      const rng = makeRng(s);
      let p = piece('cape', fabric('silver'));
      const cloths = clothShelf(rng, [print('pink')]);
      for (let k = 0; k < 12; k += 1) {
        p = rng.chance(0.5) ? paintPiece(p, rng.pick(DYES)) : clothPiece(p, rng.pick(cloths));
        if (p.fabric.pattern !== 'plain' && !p.fabric.print) expect(p.fabric.accent).not.toBe(p.fabric.color);
      }
    }
  });

  it('paint covers a print, a print keeps the surface, and the same choice again moves on', () => {
    const velvet = piece('cape', fabric('blue', { texture: 'velvet' }));
    const printed = clothPiece(velvet, { kind: 'print', fabric: print('pink') });
    expect(printed.fabric.texture).toBe('velvet');
    expect(printed.fabric.print).toBeDefined();
    expect(paintPiece(printed, 'red').fabric.print).toBeUndefined();
    const dots = { kind: 'pattern', pattern: 'dots', accent: 'pink' } as const;
    const one = clothPiece(velvet, dots);
    const two = clothPiece(one, dots);
    expect(one.fabric.accent).toBe('pink');
    expect(two.fabric.pattern).toBe('dots');
    expect(two.fabric.accent).not.toBe('pink');
    expect(trimOf({ kind: 'gems', color: 'gold' }, { kind: 'gems', color: 'gold' }).color).not.toBe('gold');
  });

  it('stickers are for the unicorn only, one of them on the first page', () => {
    for (const s of SEEDS) {
      expect(trimShelf(makeRng(s), false).every((i) => i.kind === 'trim')).toBe(true);
      expect(trimShelf(makeRng(s), true).slice(0, VISIBLE).filter((i) => i.kind === 'sticker')).toHaveLength(1);
    }
  });
});

describe('paint mixing', () => {
  it('the mixes agree with the paint art', () => {
    for (const m of MIXES) {
      expect(mixDyes(m.a, m.b)).toBe(m.makes);
      expect(mixDyes(m.b, m.a)).toBe(m.makes);
    }
  });

  it('every round has exactly one right pot, and what she just saw helps', () => {
    for (const s of SEEDS)
      for (const first of MIX_IDS)
        for (const level of [1, 2, 3]) {
          const { guess, makes } = planMix(first, level, makeRng(s));
          expect(guess.options).toHaveLength(3);
          expect(guess.options).toContain(guess.mix.makes);
          expect(makes).toHaveLength(level >= 3 ? 2 : 1);
          expect(new Set([guess.mix.makes, ...makes.map((r) => r.mix.makes)]).size).toBe(makes.length + 1);
          for (const r of makes) {
            expect(r.options).toHaveLength(level >= 2 ? 3 : 2);
            expect(new Set(r.options).size).toBe(r.options.length);
            expect(r.options).not.toContain(r.given);
            expect(r.options.filter((c) => mixDyes(r.given, c) === r.mix.makes)).toEqual([r.answer]);
            expect([guess.mix.a, guess.mix.b]).toContain(r.given);
          }
        }
  });

  it('dipping: the first dip colours it, every later one changes something or nothing at all', () => {
    for (const [slot, style] of Object.values(DIPS)) expect(OUTFIT_STYLES[slot]).toContain(style);
    let p = dip(piece('cape', fabric('white')), 'orange', 0);
    expect(p.fabric).toMatchObject({ color: 'orange', pattern: 'plain' });
    expect(dip(p, 'orange', 1)).toEqual(p);
    p = dip(p, 'purple', 1);
    expect(p.fabric).toMatchObject({ color: 'orange', accent: 'purple' });
    expect(p.fabric.pattern).not.toBe('plain');
    for (let k = 2; k < 20; k += 1) {
      const next = dip(p, k % 3 ? 'purple' : 'orange', k);
      expect(next).not.toEqual(p);
      expect(next.fabric.accent).not.toBe(next.fabric.color);
      p = next;
    }
  });
});

describe('print shop', () => {
  it('offers AB and AAB at every level, and ABB later', () => {
    for (const s of SEEDS) {
      expect(rulesFor(1, makeRng(s))).toEqual(['AB', 'AAB']);
      expect([...rulesFor(2, makeRng(s))].sort()).toEqual(['AAB', 'AB', 'ABB']);
    }
  });

  it('a whole repeat is on the cloth before she stamps, and both stamps are needed', () => {
    for (const level of [1, 2, 3])
      for (const rule of ['AB', 'AAB', 'ABB'] as const) {
        const row = rowFor(rule);
        const shown = SPOTS - blanksFor(level);
        expect(row).toHaveLength(SPOTS);
        expect(shown).toBeGreaterThanOrEqual(RULES[rule].length);
        expect(new Set(row.slice(shown)).size).toBe(2);
      }
  });

  it('stamps differ, inks show, and the print follows the order she chose', () => {
    for (const s of SEEDS) {
      const rng = makeRng(s);
      expect(new Set(stampTray(rng)).size).toBe(4);
      const inks = firstInks(rng);
      expect(inks.a).not.toBe(inks.b);
      for (const [slot, style] of makings(rng)) expect(OUTFIT_STYLES[slot]).toContain(style);
      const p = makePrint([{ shape: 'heart', color: inks.a }, { shape: 'star', color: inks.b }], 'AAB', rng);
      expect(p.unit.map((x) => x.shape)).toEqual(['heart', 'heart', 'star']);
    }
    for (const a of DYES) for (const b of DYES) expect(showsOn(a, b)).not.toBe(b);
  });
});

describe('what the studio saves', () => {
  it('keeps the last few prints and the friends in their clothes, through a reload', () => {
    let c = emptyCreations();
    for (const color of ['red', 'pink', 'aqua', 'gold', 'green'] as const) c = applyCreations(c, { prints: [print(color)] });
    expect(c.wardrobe.prints).toHaveLength(MAX_PRINTS);
    expect(c.wardrobe.prints.some((f) => f.color === 'green')).toBe(true);
    const look = { bodice: piece('ball', print('pink')), sleeves: piece('ball', fabric('red')), skirt: piece('ball', fabric('aqua')), head: { kind: 'gems', color: 'gold' } } as const;
    c = applyCreations(c, { friends: { moon: look } });
    expect(safeCreations(JSON.parse(JSON.stringify(c)))).toEqual(c);
  });

  it('drops damaged prints and friends without losing the good ones', () => {
    const good = print('pink');
    const c = safeCreations({ wardrobe: { prints: [null, { ...good, print: { unit: [{ shape: 'skull', color: 'red' }], rows: 'x' } }, good, 'no'], friends: { moon: 4, dragon: {} } } });
    expect(c.wardrobe.prints).toContainEqual(good);
    expect(c.wardrobe.prints.every((f) => f.print)).toBe(true);
    expect(c.wardrobe.friends).toEqual({});
  });

  it('prints and friends draw as sound markup', () => {
    expect(fabricPaint(print('pink')).defs).toContain('<pattern');
    for (const id of FRIENDS)
      for (const g of GOWNS) {
        const p = piece(g, print('aqua'));
        const m = friendSvg(id, { bodice: p, sleeves: p, skirt: p, head: { kind: 'gems', color: 'gold' } });
        expect(m).not.toMatch(/NaN|undefined|filter=|mask=/);
      }
  });
});

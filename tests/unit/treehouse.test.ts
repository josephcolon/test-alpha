/** The treehouse: what is offered, how it grows, what it is painted with, and how it is saved. */
import { describe, expect, it } from 'vitest';
import { KEEPSAKE_SLOTS, SLOTS_PER_KIND, TREE, TREE_SPOTS, treehouseLightsSvg, treehouseSvg, treePartSvg } from '../../src/art';
import { BREATH_THINGS, breathThingSvg } from '../../src/activities/breath-things';
import { DYES, fabric, PATTERNS, piece, safeCreations, TEXTURES } from '../../src/core/creations';
import { makeRng } from '../../src/core/rng';
import {
  isComplete,
  TREE_PARTS,
  TREE_PLACES,
  treeFabric,
  treehouseOf,
  treeId,
  treeOffer,
  treePaints,
  type Treehouse,
  type TreeOption,
} from '../../src/core/treehouse';
import type { HomePiece } from '../../src/core/types';
import { addTreePiece, builtThisTrip, treeSeed } from '../../src/game/tree-saves';
import { deepFreeze, makePlan, playToPhase, progress, startTrip } from './helpers';

const SEEDS = Array.from({ length: 80 }, (_, i) => i * 7919 + 3);
const made = (o: TreeOption): HomePiece => ({ id: treeId(o.place), by: 'both', ...piece(o.style, fabric('blue')) });

describe('what is offered', () => {
  it('has at least ten places, each with two shapes and something to stand on', () => {
    expect(TREE_PLACES.length).toBeGreaterThanOrEqual(10);
    TREE_PLACES.forEach((p, i) => {
      expect(new Set(TREE_PARTS[p].styles).size).toBe(2);
      const needs = TREE_PARTS[p].needs;
      if (needs) expect(TREE_PLACES.indexOf(needs)).toBeLessThan(i);
    });
  });

  it('always offers two different pieces that can go up now, until it is finished', () => {
    for (const seed of SEEDS) {
      const t: Treehouse = {};
      for (let trip = 0; trip < TREE_PLACES.length; trip++) {
        expect(isComplete(t)).toBe(false);
        const offer = treeOffer(t, makeRng(seed + trip));
        expect(offer).toHaveLength(2);
        expect(`${offer[0].place}.${offer[0].style}`).not.toBe(`${offer[1].place}.${offer[1].style}`);
        for (const o of offer) {
          expect(t[o.place]).toBeUndefined();
          const needs = TREE_PARTS[o.place].needs;
          if (needs) expect(t[needs]).toBeDefined();
          expect(TREE_PARTS[o.place].styles as readonly string[]).toContain(o.style);
        }
        const pick = offer[seed % 2];
        t[pick.place] = made(pick);
      }
      expect(isComplete(t)).toBe(true);
    }
  });

  it('once finished it offers other shapes, resting the ones just changed', () => {
    const t = treehouseOf(TREE_PLACES.map((p) => made({ place: p, style: TREE_PARTS[p].styles[0] })));
    const recent = TREE_PLACES.slice(0, 6);
    for (const seed of SEEDS) {
      const offer = treeOffer(t, makeRng(seed), recent);
      expect(offer[0].place).not.toBe(offer[1].place);
      for (const o of offer) {
        expect(o.style).toBe(TREE_PARTS[o.place].styles[1]);
        expect(recent).not.toContain(o.place);
      }
    }
    // Even a memory of everything never leaves it without an offer.
    expect(treeOffer(t, makeRng(1), TREE_PLACES)).toHaveLength(2);
  });

  it('offers four colours and three cloths that are all real, and varies them', () => {
    const seen = new Set<string>();
    for (const seed of SEEDS) {
      const paints = treePaints(makeRng(seed));
      expect(new Set(paints.colors).size).toBe(4);
      expect(new Set(paints.cloths.map((c) => c.pattern)).size).toBe(3);
      for (const c of paints.colors) expect(DYES).toContain(c);
      for (const c of paints.cloths) {
        expect(PATTERNS).toContain(c.pattern);
        expect(TEXTURES).toContain(c.texture);
        for (const color of paints.colors) expect(treeFabric(color, c).accent).not.toBe(color);
      }
      seen.add(JSON.stringify(paints));
    }
    expect(seen.size).toBeGreaterThan(SEEDS.length * 0.9);
  });
});

describe('reading a saved treehouse', () => {
  it('ignores what it does not know and mends an unknown shape', () => {
    const t = treehouseOf([made({ place: 'roof', style: 'no-such-roof' }), { ...made({ place: 'roof', style: 'peak' }), id: 'pond.duck' }, made({ place: 'walls', style: 'barrel' })]);
    expect(Object.keys(t).sort()).toEqual(['roof', 'walls']);
    expect(t.roof?.style).toBe(TREE_PARTS.roof.styles[0]);
    expect(t.walls?.style).toBe('barrel');
  });
});

describe('saving', () => {
  const atHome = (seed: number) => playToPhase(startTrip(makePlan({ seed })), 'keepsake');

  it('keeps the piece, remembers the place and marks the trip in one change', () => {
    const p = deepFreeze(progress({ tripsCompleted: 4, keepsakes: [{ kind: 'flag', slot: 0, by: 'p1' }] }));
    expect(builtThisTrip(p)).toBe(false);
    const after = addTreePiece(p, { home: [made({ place: 'platform', style: 'deck' })] });
    expect(builtThisTrip(after)).toBe(true);
    expect(after.creations.home.pieces.map((h) => h.id)).toEqual(['treehouse.platform']);
    expect(after.jobs.treehouse).toEqual(['platform']);
    expect(after.keepsakes).toEqual(p.keepsakes);
    // The next trip builds again.
    expect(builtThisTrip({ ...after, tripsCompleted: 5 })).toBe(false);
  });

  it('survives saving and loading with every piece in every shape', () => {
    for (const k of [0, 1] as const) {
      const pieces = TREE_PLACES.map((place) => made({ place, style: TREE_PARTS[place].styles[k] }));
      const back = safeCreations(JSON.parse(JSON.stringify({ home: { pieces } })));
      expect(treehouseOf(back.home.pieces)).toEqual(treehouseOf(pieces));
    }
  });

  it('a reload before the piece is painted offers the same two; the next trip does not', () => {
    const g = atHome(77);
    const p = progress();
    expect(treeSeed(JSON.parse(JSON.stringify(g)), p)).toBe(treeSeed(g, p));
    expect(treeSeed(g, addTreePiece(p, { home: [made({ place: 'platform', style: 'deck' })] }))).not.toBe(treeSeed(g, p));
  });
});

describe('the pictures', () => {
  it('draws every piece in both shapes, inside the box, with somewhere to fix it', () => {
    for (const place of TREE_PLACES) {
      const s = TREE_SPOTS[place];
      expect(s.fix.length).toBeGreaterThanOrEqual(1);
      for (const [x, y] of s.fix) {
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(TREE.w);
        expect(y).toBeGreaterThan(0);
        expect(y).toBeLessThan(TREE.h);
      }
      const drawings = TREE_PARTS[place].styles.map((style) => treePartSvg(place, piece(style, fabric('blue'))).replace(/id="[^"]*"|url\([^)]*\)/g, ''));
      expect(drawings[0]).not.toBe(drawings[1]);
      for (const d of drawings) expect(d).not.toMatch(/NaN|undefined|<filter|<mask/);
    }
  });

  it('has something to light from the very first evening, and more for each lamp', () => {
    const first = { platform: made({ place: 'platform', style: 'deck' }) };
    const full = treehouseOf(TREE_PLACES.map((p) => made({ place: p, style: TREE_PARTS[p].styles[0] })));
    expect(treehouseLightsSvg(first, 'lamps').length).toBeGreaterThan(300);
    expect(treehouseLightsSvg(full, 'lamps').length).toBeGreaterThan(treehouseLightsSvg(first, 'lamps').length);
    expect(treehouseSvg({})).toContain('<svg');
  });

  it('every keepsake slot is still drawn somewhere, on the board and at home', () => {
    for (const kind of Object.keys(SLOTS_PER_KIND) as Array<keyof typeof SLOTS_PER_KIND>) {
      expect(KEEPSAKE_SLOTS.arrival[kind].length).toBe(SLOTS_PER_KIND[kind]);
      expect(KEEPSAKE_SLOTS.board[kind].length).toBe(SLOTS_PER_KIND[kind]);
    }
  });
});

describe('what swells with the breath', () => {
  it('has four different things, all in the same box', () => {
    const drawn = BREATH_THINGS.map((t) => breathThingSvg(t, makeRng(5)));
    expect(new Set(drawn).size).toBe(4);
    for (const d of drawn) {
      expect(d).toContain('viewBox="0 0 100 130"');
      expect(d).not.toMatch(/NaN|undefined|<filter|<mask/);
    }
  });
});

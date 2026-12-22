/** Creations: old and damaged saves load soundly, new work merges in, and it is all on the device at once. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applyCreations, DYES, drawJob, emptyCreations, fabric, keepDecor, MAX_HOME_PIECES, MAX_JOBS, MAX_LOOKS, OUTFIT_SLOTS, OUTFIT_STYLES,
  PATTERNS, piece, rememberJobs, safeCreations, safeJobs, TEXTURES, TRIMS, TRUCK_SLOTS, TRUCK_STYLES,
} from '../../src/core/creations';
import { makeRng } from '../../src/core/rng';
import { fabricPaint, garmentSvg, mixDyes, truckPartSvg, truckSvg, unicornSvg } from '../../src/art';

const cape = piece('cape', fabric('blue', { pattern: 'stars', texture: 'velvet' }), { kind: 'gems', color: 'gold' });
const wheels = piece('star', fabric('red'));

describe('loading creations', () => {
  it('turns anything into sound, empty creations', () => {
    for (const v of [undefined, null, 0, 'x', [], {}, { wardrobe: 3, truck: 'red', home: [] }, { wardrobe: { outfit: [], looks: {}, decor: 1 } }]) {
      expect(safeCreations(v)).toEqual(emptyCreations());
    }
  });

  it('keeps good pieces and drops or repairs damaged ones, each on its own', () => {
    const c = safeCreations({
      wardrobe: {
        outfit: { cape, hat: { style: 'top secret', fabric: { color: 'red', pattern: 'lava', texture: 7 }, trim: null }, boots: { style: 'boots', fabric: { color: '<svg>' } }, wings: cape },
        looks: [null, {}, { cape }],
        decor: { mane: 'aqua', crown: 'paper', sticker: 5 },
      },
      truck: { wheels, horn: 'loud' },
      home: { pieces: [{ id: 'shed.door', style: 'round', by: 'p2', fabric: fabric('green') }, { id: '"><script>', style: 'a', fabric: fabric('red') }, { id: 'x', style: 4, fabric: fabric('red') }, 9] },
    });
    expect(c.wardrobe.outfit.cape).toEqual(cape);
    expect(c.wardrobe.outfit.hat).toEqual(piece('party', fabric('red')));
    expect(c.wardrobe.outfit.boots).toBeNull();
    expect(Object.keys(c.wardrobe.outfit).sort()).toEqual([...OUTFIT_SLOTS].sort());
    expect(c.wardrobe.looks).toHaveLength(1);
    expect(c.wardrobe.decor).toEqual({ mane: 'aqua', crown: null, sticker: null });
    expect(c.truck.wheels).toEqual(wheels);
    expect(c.truck.horn).toBeNull();
    expect(c.home.pieces).toEqual([{ id: 'shed.door', by: 'p2', ...piece('round', fabric('green')) }]);
  });

  it('is not fooled by names that live on every object', () => {
    const c = safeCreations({ wardrobe: { outfit: { cape: { style: 'constructor', fabric: { color: 'toString' } } } } });
    expect(c.wardrobe.outfit.cape).toBeNull();
  });

  it('loads what it saved', () => {
    const c = applyCreations(emptyCreations(), { outfit: { cape }, saveLook: true, truck: { wheels }, home: [{ id: 'a', by: 'p1', ...cape }] });
    expect(safeCreations(JSON.parse(JSON.stringify(c)))).toEqual(c);
  });

  it('loads the remembered jobs', () => {
    expect(safeJobs({ a: ['x', 3, 'y'], b: 'no', c: Array(20).fill('z') })).toEqual({ a: ['x', 'y'], c: Array(MAX_JOBS).fill('z') });
    expect(safeJobs(null)).toEqual({});
  });
});

describe('new work', () => {
  it('changes only what it names, and applying it twice is the same as once', () => {
    const first = applyCreations(emptyCreations(), { outfit: { cape }, truck: { wheels } });
    const patch = { outfit: { cape: null, hat: piece('sunhat', fabric('pink')) }, saveLook: true, home: [{ id: 'a', by: 'p1' as const, ...cape }] };
    const once = applyCreations(first, patch);
    expect(once.wardrobe.outfit.cape).toBeNull();
    expect(once.wardrobe.outfit.hat?.style).toBe('sunhat');
    expect(once.truck.wheels).toEqual(wheels);
    expect(applyCreations(once, patch)).toEqual(once);
  });

  it('keeps a short list of looks and one piece per place, the newest last', () => {
    let c = emptyCreations();
    for (const color of DYES) c = applyCreations(c, { outfit: { cape: piece('cape', fabric(color)) }, saveLook: true });
    expect(c.wardrobe.looks).toHaveLength(MAX_LOOKS);
    expect(c.wardrobe.looks[MAX_LOOKS - 1].cape?.fabric.color).toBe(DYES[DYES.length - 1]);
    const put = (id: string, color: (typeof DYES)[number]) => ({ id, by: 'both' as const, ...piece('wall', fabric(color)) });
    c = applyCreations(c, { home: [put('a', 'red'), put('b', 'red')] });
    c = applyCreations(c, { home: [put('a', 'blue')] });
    expect(c.home.pieces.map((p) => [p.id, p.fabric.color])).toEqual([['b', 'red'], ['a', 'blue']]);
    c = applyCreations(c, { home: Array.from({ length: 200 }, (_, i) => put(`n${i}`, 'red')) });
    expect(c.home.pieces).toHaveLength(MAX_HOME_PIECES);
  });

  it('a newly chosen little crown takes the hat off; the same one again does not', () => {
    const hatted = applyCreations(emptyCreations(), { outfit: { hat: piece('party', fabric('red')) } });
    const crowned = keepDecor(hatted, { mane: null, crown: 'stars', sticker: 'moon' });
    expect(crowned.wardrobe.outfit.hat).toBeNull();
    const again = keepDecor(applyCreations(crowned, { outfit: { hat: piece('beret', fabric('red')) } }), { mane: 'gold', crown: 'stars', sticker: null });
    expect(again.wardrobe.outfit.hat?.style).toBe('beret');
    expect(again.wardrobe.decor).toEqual({ mane: 'gold', crown: 'stars', sticker: 'moon' });
  });

  it('draws every job before one comes back', () => {
    const all = ['a', 'b', 'c', 'd'];
    let jobs: Record<string, string[]> = {};
    const seen: string[] = [];
    for (let i = 0; i < 12; i += 1) {
      const j = drawJob(all, jobs.x ?? [], makeRng(i + 1));
      seen.push(j);
      jobs = rememberJobs(jobs, 'x', [j]);
    }
    for (let i = 0; i + 4 <= seen.length; i += 1) expect(new Set(seen.slice(i, i + 4)).size, seen.join('')).toBe(4);
  });
});

describe('drawing creations', () => {
  const ids = (svg: string): string[] => [...svg.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  const sound = (svg: string, what: string): void => {
    expect(svg, what).not.toMatch(/NaN|undefined|null|<filter|<mask/);
    const own = ids(svg);
    expect(new Set(own).size, `${what}: unique ids`).toBe(own.length);
    for (const m of svg.matchAll(/url\(#([^)]+)\)/g)) expect(own, what).toContain(m[1]);
  };

  it('has at least eight patterns and every fabric is a different drawing with ids of its own', () => {
    expect(PATTERNS.length).toBeGreaterThanOrEqual(8);
    const seen = new Set<string>();
    for (const pattern of PATTERNS)
      for (const texture of TEXTURES) {
        const { defs, layers } = fabricPaint(fabric('blue', { pattern, texture }));
        const plain = (defs + layers.join()).replace(/rh[fs][0-9a-z]+/g, '');
        expect(seen.has(plain), `${pattern} ${texture}`).toBe(false);
        seen.add(plain);
      }
    const twice = garmentSvg('cape', cape) + garmentSvg('cape', cape);
    expect(new Set(ids(twice)).size).toBe(ids(twice).length);
  });

  it('draws every garment and part, in every style and trim, on every ride', () => {
    for (const slot of OUTFIT_SLOTS)
      for (const style of OUTFIT_STYLES[slot])
        for (const kind of TRIMS) {
          const p = piece(style, fabric('pink', { pattern: 'dots', texture: 'knit' }), { kind, color: 'gold' });
          sound(garmentSvg(slot, p), `${slot} ${style} ${kind}`);
          for (const look of ['blossom', 'starlight', 'sunny'] as const) sound(unicornSvg(look, { outfit: { [slot]: p } }), `${look} ${slot} ${style}`);
        }
    for (const slot of TRUCK_SLOTS)
      for (const style of TRUCK_STYLES[slot]) {
        const p = piece(style, fabric('green', { pattern: 'checks', texture: 'satin' }));
        sound(truckPartSvg(slot, p), `${slot} ${style}`);
        for (const kind of ['dump', 'fire', 'tow'] as const) {
          const drawn = truckSvg(kind, { build: { [slot]: p } });
          sound(drawn, `${kind} ${slot} ${style}`);
          expect(drawn).not.toBe(truckSvg(kind));
        }
      }
  });

  it('mixes paints the way pots do, either way round', () => {
    expect(mixDyes('blue', 'yellow')).toBe('green');
    for (const a of DYES) for (const b of DYES) expect(mixDyes(a, b)).toBe(mixDyes(b, a));
  });
});

describe('the saved state', () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    vi.resetModules();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
  });
  const KEY = 'roadhome.v1.progress';

  it('an older save gains empty creations and keeps everything else', async () => {
    store.set(KEY, JSON.stringify({ rides: { p1: 'sunny', p2: 'tow' }, tripsCompleted: 7, keepsakes: [] }));
    const { state } = await import('../../src/state');
    expect(state.progress.creations).toEqual(emptyCreations());
    expect(state.progress.jobs).toEqual({});
    expect(state.progress.tripsCompleted).toBe(7);
    expect(state.progress.rides).toEqual({ p1: 'sunny', p2: 'tow' });
  });

  it('a damaged one never stops the game', async () => {
    for (const bad of ['{', '3', '"x"', '[]', JSON.stringify({ tripsCompleted: 2, creations: { wardrobe: null, home: { pieces: 'a' } }, jobs: 4 })]) {
      vi.resetModules();
      store.set(KEY, bad);
      const { state } = await import('../../src/state');
      expect(state.progress.creations, bad).toEqual(emptyCreations());
    }
  });

  it('keepCreations is on the device before it returns, and a reload has it', async () => {
    const a = await import('../../src/state');
    a.keepCreations({ outfit: { cape }, truck: { wheels } });
    vi.resetModules();
    const b = await import('../../src/state');
    expect(b.state).not.toBe(a.state);
    expect(b.state.progress.creations.wardrobe.outfit.cape).toEqual(cape);
    expect(b.state.progress.creations.truck.wheels).toEqual(wheels);
  });
});

/**
 * What a new game must get right, for every file on disk: nothing here has to
 * be edited when one is added.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LINES } from '../../src/content/all-lines';
import { PLACE_IDS, type HomePiece } from '../../src/core/types';
import { SHARED_ACTIVITY } from '../../src/engine';
import type { Made } from '../../src/scenes/made/contract';
import { activityDefs, activityPools } from '../e2e/matrix';

const root = join(__dirname, '../../src');
const defs = readdirSync(join(root, 'activities/defs')).filter((f) => f.endsWith('.ts'));
const known = new Set(LINES.map((l) => l.id));

describe('every game', () => {
  it('is called what its file is called, and nothing is there twice', () => {
    expect(activityDefs().map((d) => d.id).sort()).toEqual(defs.map((f) => f.slice(0, -3)).sort());
  });

  it.each(defs)('%s asks only for lines that exist', (f) => {
    const src = readFileSync(join(root, 'activities/defs', f), 'utf8');
    const asked = [...src.matchAll(/(?:\bcaption\(|\bcaption: |\blineId: )'([a-z0-9_]+)'/g)].map((m) => m[1]);
    expect(asked.filter((id) => !known.has(id))).toEqual([]);
  });

  it('has a place in some trip: both tracks, and at least one game done together, everywhere', () => {
    const pools = activityPools();
    for (const place of PLACE_IDS) {
      const here = (ids: readonly string[]): string[] => ids.filter((id) => !pools.places[id] || pools.places[id].includes(place));
      for (const p of ['p1', 'p2'] as const) for (const kind of ['learning', 'delight'] as const) expect(here(pools[p][kind]).length, `${place} ${p} ${kind}`).toBeGreaterThanOrEqual(2);
      expect(here(pools.together).length, `${place} together`).toBeGreaterThanOrEqual(1);
    }
    expect(pools.both).toEqual([SHARED_ACTIVITY]);
  });
});

describe('the lines of a lane', () => {
  it.each(readdirSync(join(root, 'content/voice')))('%s: a game names its lines after itself', (f) => {
    const game = f.replace(/\.json$/, '');
    if (!defs.includes(`${game}.ts`)) return; // a lane's own file for things that are not a game
    const lines = JSON.parse(readFileSync(join(root, 'content/voice', f), 'utf8')) as Array<{ id: string }>;
    for (const l of lines) expect(l.id.startsWith(`act_${game.replace(/-/g, '_')}`), l.id).toBe(true);
  });
});

describe('what stands on the lawn', () => {
  const files = import.meta.glob<{ made: readonly Made[] }>(['../../src/scenes/made/*.ts', '!**/contract.ts'], { eager: true });
  const all = Object.values(files).flatMap((m) => m.made);
  const odd = (id: string): HomePiece => ({ id, style: 'nobody-knows', fabric: { color: 'pink', accent: 'white', pattern: 'dots', texture: 'cotton' }, trim: { kind: 'none', color: 'white' }, by: 'both' });

  it('has one drawer for each thing', () => {
    expect(all.length).toBeGreaterThan(0);
    expect(new Set(all.map((m) => m.id)).size).toBe(all.length);
  });

  it.each(all.map((m) => [m.id, m] as const))('%s: draws a style it does not know, or nothing', (id, m) => {
    const piece = odd(id.endsWith('.') ? `${id}1` : id);
    const svg = m.svg(piece, [piece]);
    if (svg !== null) expect(svg).toMatch(/^<svg/);
  });
});

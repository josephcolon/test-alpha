/**
 * The trip matrix, and what the planner will make of each trip.
 *
 * The planner is pure (src/engine/plan.ts), so the suite can predict every
 * trip's road, rolls and activities in Node. Each browser trip checks that the
 * game drew exactly the predicted plan, which is what lets the coverage test
 * prove, without playing anything, that the matrix opens every activity.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PlayerId, RideStyle, TripPlan } from '../../src/core/types';
import { planTrip, type ActivityPools } from '../../src/engine/plan';
import type { BotMode } from './bot';

const DEFS = join(dirname(fileURLToPath(import.meta.url)), '../../src/activities/defs');

export interface ActivityMeta {
  id: string;
  track: PlayerId | 'both';
  kind: 'learning' | 'delight' | 'both';
  /** Always offers wrong answers somewhere (the def's own `hasWrong`). */
  chooser: boolean;
  favourite: boolean;
  near: boolean;
  cozy: boolean;
}

/** Every activity def on disk, read from the plain fields at the top of its ActivityDef. */
export function activityDefs(): ActivityMeta[] {
  return readdirSync(DEFS)
    .filter((f) => f.endsWith('.ts'))
    .map((f) => {
      const src = readFileSync(join(DEFS, f), 'utf8');
      // Projects have steps and tools with ids and kinds of their own, so read only the def itself.
      const own = src.slice(Math.max(0, src.indexOf('ActivityDef = {')));
      const pick = (key: string): string => {
        const m = new RegExp(`\\b${key}:\\s*'([^']+)'`).exec(own);
        if (!m) throw new Error(`${f}: no ${key}`);
        return m[1];
      };
      return { id: pick('id'), track: pick('track') as ActivityMeta['track'], kind: pick('kind') as ActivityMeta['kind'], chooser: /\bhasWrong: true/.test(own), favourite: /\bfavourite: true/.test(own), near: /\bfavourite: 'near'/.test(own), cozy: /\bcozy: true/.test(own) };
    });
}

/** The pools exactly as src/activities/registry.ts builds them (sorted by id). */
export function activityPools(): ActivityPools {
  const out: ActivityPools = { p1: { learning: [], delight: [] }, p2: { learning: [], delight: [] }, both: [] };
  const favourites: Record<PlayerId, string[]> = { p1: [], p2: [] };
  const nearFavourites: Record<PlayerId, string[]> = { p1: [], p2: [] };
  const cozy: Record<PlayerId, string[]> = { p1: [], p2: [] };
  for (const d of activityDefs().sort((a, b) => a.id.localeCompare(b.id))) {
    if (d.track !== 'both') {
      if (d.favourite) favourites[d.track].push(d.id);
      if (d.near) nearFavourites[d.track].push(d.id);
      if (d.cozy) cozy[d.track].push(d.id);
    }
    if (d.track === 'both') out.both.push(d.id);
    else if (d.kind === 'learning') out[d.track].learning.push(d.id);
    else out[d.track].delight.push(d.id);
  }
  return { ...out, favourites, nearFavourites, cozy };
}

export interface TripCase {
  name: string;
  seed: number;
  style: RideStyle;
  width: number;
  height: number;
  mode: BotMode;
  solo?: PlayerId;
  /** Player one sits on the right (saved the way the grown-up panel saves it). */
  swapped?: boolean;
  /** `?day=` value; every other trip is pinned to a weekday so plans never depend on the calendar. */
  day?: string;
  /** Part of `npm run e2e:quick`. */
  quick?: boolean;
}

export const STYLES: RideStyle[] = ['cozy', 'mixed', 'school'];
export const SIZES: Array<[number, number]> = [
  [667, 375],
  [844, 390],
  [932, 430],
  [1920, 1080],
];

/** Seeds per style, one per size x mode. Chosen so school and mixed between them open every learning stop. */
const SEEDS: Record<RideStyle, number[]> = {
  cozy: [11, 12, 13, 14, 15, 16, 17, 18],
  mixed: [1, 2, 3, 4, 5, 6, 7, 8],
  school: [1, 143, 4, 6, 9, 10, 21, 22],
};

export function tripCases(): TripCase[] {
  const out: TripCase[] = [];
  for (const style of STYLES) {
    SIZES.forEach(([width, height], i) => {
      (['random', 'wrong'] as const).forEach((mode, j) => {
        out.push({
          name: `${style} ${width}x${height} ${mode}`,
          seed: SEEDS[style][i * 2 + j],
          style,
          width,
          height,
          mode,
          quick: width === 844 && mode === 'random',
        });
      });
    });
  }
  out.push({ name: 'solo p1 mixed', seed: 31, style: 'mixed', width: 844, height: 390, mode: 'right', solo: 'p1', quick: true });
  out.push({ name: 'solo p2 mixed', seed: 32, style: 'mixed', width: 844, height: 390, mode: 'random', solo: 'p2' });
  out.push({ name: 'swapped sides', seed: 33, style: 'mixed', width: 844, height: 390, mode: 'right', swapped: true });
  out.push({ name: 'weekend start', seed: 34, style: 'mixed', width: 667, height: 375, mode: 'random', day: 'sat' });
  return out;
}

/** The plan the game will draw for this case on a fresh device (player two starts the first trip). */
export function predictPlan(c: TripCase): TripPlan {
  return planTrip({
    seed: c.seed >>> 0,
    weekend: ['sat', 'sun', 'saturday', 'sunday', 'weekend'].includes(c.day ?? ''),
    firstRoller: c.solo ?? 'p2',
    solo: c.solo ?? null,
    style: c.style,
    pools: activityPools(),
    recent: { p1: [], p2: [] },
  });
}

export function tripQuery(c: TripCase): string {
  return `?fresh=1&fast=1&seed=${c.seed}&style=${c.style}&day=${c.day ?? 'weekday'}`;
}

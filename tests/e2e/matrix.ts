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
import { PLACE_IDS, type PlaceId, type PlayerId, type RideStyle, type TripPlan } from '../../src/core/types';
import { planTrip, SHARED_ACTIVITY, type ActivityPools } from '../../src/engine/plan';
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
  /** The places it belongs to; empty when it is found everywhere. */
  places: PlaceId[];
  /** Its steps last: closed in the middle, it goes on where it was (project.ts, `draft`). */
  draft: boolean;
}

/** `places: ['farm', 'city']`, written out in the def itself. */
function placesOf(file: string, own: string): PlaceId[] {
  const top = own.slice(0, own.search(/\basync run\(|\brun\(|\brun:/));
  const list = /\bplaces:\s*\[([^\]]*)\]/.exec(top);
  if (!list) {
    if (/\bplaces\b/.test(top)) throw new Error(`${file}: write places out as a plain list`);
    return [];
  }
  const ids = [...list[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  for (const id of ids) if (!(PLACE_IDS as readonly string[]).includes(id)) throw new Error(`${file}: no place called ${id}`);
  return ids as PlaceId[];
}

/** Every activity def on disk, read from the plain fields at the top of its ActivityDef. */
export function activityDefs(): ActivityMeta[] {
  return (defsRead ??= readDefs());
}
let defsRead: ActivityMeta[] | null = null;

function readDefs(): ActivityMeta[] {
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
      return { id: pick('id'), track: pick('track') as ActivityMeta['track'], kind: pick('kind') as ActivityMeta['kind'], chooser: /\bhasWrong: true/.test(own), favourite: /\bfavourite: true/.test(own), near: /\bfavourite: 'near'/.test(own), cozy: /\bcozy: true/.test(own), places: placesOf(f, own), draft: /\bdraft: \{/.test(own) };
    });
}

/** The pools exactly as src/activities/registry.ts builds them (sorted by id). */
export function activityPools(): Required<ActivityPools> {
  const out = { p1: { learning: [] as string[], delight: [] as string[] }, p2: { learning: [] as string[], delight: [] as string[] }, both: [] as string[], together: [] as string[] };
  const places: Record<string, readonly PlaceId[]> = {};
  const favourites: Record<PlayerId, string[]> = { p1: [], p2: [] };
  const nearFavourites: Record<PlayerId, string[]> = { p1: [], p2: [] };
  const cozy: Record<PlayerId, string[]> = { p1: [], p2: [] };
  for (const d of [...activityDefs()].sort((a, b) => a.id.localeCompare(b.id))) {
    if (d.track !== 'both') {
      if (d.favourite) favourites[d.track].push(d.id);
      if (d.near) nearFavourites[d.track].push(d.id);
      if (d.cozy) cozy[d.track].push(d.id);
    }
    if (d.places.length) places[d.id] = d.places;
    if (d.track === 'both') (d.id === SHARED_ACTIVITY ? out.both : out.together).push(d.id);
    else if (d.kind === 'learning') out[d.track].learning.push(d.id);
    else out[d.track].delight.push(d.id);
  }
  return { ...out, places, favourites, nearFavourites, cozy };
}

export interface TripCase {
  name: string;
  seed: number;
  style: RideStyle;
  width: number;
  height: number;
  mode: BotMode;
  solo?: PlayerId;
  /** Where the trip goes (default: the valley, which a new game offers first). */
  place?: PlaceId;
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

/** Seeds a case may choose from. */
const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1);

/**
 * The matrix: every style at every size, played at random and wrong-first, and
 * the special rides. The cases take the five places in turn. Seeds are not
 * written down: each case in turn takes the seed that opens the most stops no
 * earlier case has opened, so a new game is in the matrix as soon as its file
 * is there.
 */
export function tripCases(): TripCase[] {
  return (casesMade ??= makeCases());
}
let casesMade: TripCase[] | null = null;

function makeCases(): TripCase[] {
  const out: TripCase[] = [];
  const seen = new Set<string>();
  const choosers = new Set(activityDefs().filter((d) => d.chooser).map((d) => d.id));
  const playedWrong = new Set<string>();
  const add = (c: Omit<TripCase, 'seed'>): void => {
    const full = { ...c, place: PLACE_IDS[out.length % PLACE_IDS.length] };
    const news = (seed: number): number =>
      predictPlan({ ...full, seed }).stars.reduce((n, { activityId: id }) => n + (seen.has(id) ? 0 : 2) + (c.mode === 'wrong' && choosers.has(id) && !playedWrong.has(id) ? 1 : 0), 0);
    // Nothing new to open any more: every case a seed of its own.
    let best = SEEDS[out.length % SEEDS.length];
    let most = 0;
    for (const seed of SEEDS) {
      const n = news(seed);
      if (n > most) [best, most] = [seed, n];
    }
    out.push({ ...full, seed: best });
    for (const { activityId: id } of predictPlan({ ...full, seed: best }).stars) {
      seen.add(id);
      if (c.mode === 'wrong') playedWrong.add(id);
    }
  };
  for (const style of STYLES) {
    SIZES.forEach(([width, height]) => {
      (['random', 'wrong'] as const).forEach((mode) => {
        add({
          name: `${style} ${width}x${height} ${mode}`,
          style,
          width,
          height,
          mode,
          quick: width === 844 && mode === 'random',
        });
      });
    });
  }
  add({ name: 'solo p1 mixed', style: 'mixed', width: 844, height: 390, mode: 'right', solo: 'p1', quick: true });
  add({ name: 'solo p2 mixed', style: 'mixed', width: 844, height: 390, mode: 'random', solo: 'p2' });
  add({ name: 'swapped sides', style: 'mixed', width: 844, height: 390, mode: 'right', swapped: true });
  add({ name: 'weekend start', style: 'mixed', width: 667, height: 375, mode: 'random', day: 'sat' });
  // Any place the special rides left out of the quick run is in it all the same.
  for (const place of PLACE_IDS) {
    if (out.some((c) => c.quick && c.place === place)) continue;
    const c = out.find((x) => x.place === place && x.width === 844 && x.mode !== 'wrong') ?? out.find((x) => x.place === place);
    if (c) c.quick = true;
  }
  return out;
}

/** The first seeds of a mixed trip (in the valley, for two, unless said otherwise), on a fresh device, whose star number `star` is one of `ids`. */
export function seedsWith(ids: readonly string[], star: number | null = null, count = 1, at: Pick<TripCase, 'place' | 'solo'> = {}): number[] {
  const out: number[] = [];
  for (let seed = 1; seed <= 600 && out.length < count; seed += 1) {
    const stars = predictPlan({ name: '', seed, style: 'mixed', width: 844, height: 390, mode: 'right', ...at }).stars.map((s) => s.activityId);
    if (star === null ? stars.some((id) => ids.includes(id)) : ids.includes(stars[star])) out.push(seed);
  }
  if (out.length === 0) throw new Error(`no seed opens ${ids.join(' or ')}`);
  return out;
}

/** The plan the game will draw for this case on a fresh device (player two starts the first trip). */
export function predictPlan(c: TripCase): TripPlan {
  return planTrip({
    seed: c.seed >>> 0,
    weekend: ['sat', 'sun', 'saturday', 'sunday', 'weekend'].includes(c.day ?? ''),
    firstRoller: c.solo ?? 'p2',
    solo: c.solo ?? null,
    place: c.place ?? 'valley',
    style: c.style,
    pools: activityPools(),
    recent: { p1: [], p2: [] },
  });
}

/** Where on a mixed trip for two this stop can be met: the place, its star and a seed. */
export function whereIs(id: string): { place: PlaceId; star: number; seed: number } {
  const def = activityDefs().find((d) => d.id === id);
  for (const place of def?.places?.length ? def.places : (['valley'] as const)) {
    for (let seed = 1; seed <= 600; seed += 1) {
      const star = predictPlan({ name: '', seed, style: 'mixed', width: 844, height: 390, mode: 'right', place }).stars.findIndex((s) => s.activityId === id);
      if (star >= 0) return { place, star, seed };
    }
  }
  throw new Error(`no seed opens ${id}`);
}

export function tripQuery(c: TripCase): string {
  return `?fresh=1&fast=1&seed=${c.seed}&style=${c.style}&day=${c.day ?? 'weekday'}`;
}

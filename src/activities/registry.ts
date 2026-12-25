/**
 * Discovers the activities: every file in `defs/` default-exports one
 * ActivityDef. Adding an activity is adding one file.
 */
import type { ActivityKind } from '../core/types';
import { SHARED_ACTIVITY } from '../engine/plan';
import { curriculum } from '../state';
import type { ActivityPools } from './index';
import type { ActivityDef } from './kit';

const modules = import.meta.glob<{ default: ActivityDef }>('./defs/*.ts', { eager: true });

const defs = new Map<string, ActivityDef>();
for (const mod of Object.values(modules)) {
  const def = mod.default;
  if (def && typeof def.id === 'string' && typeof def.run === 'function') defs.set(def.id, def);
}

export const findDef = (id: string): ActivityDef | undefined => defs.get(id);

export const allDefs = (): ActivityDef[] => [...defs.values()];

/** The activities as the trip planner groups them, leaving out any this week's curriculum cannot fill. */
export function pools(): ActivityPools {
  const out: ActivityPools = {
    p1: { learning: [], delight: [] }, p2: { learning: [], delight: [] }, both: [], together: [], places: {},
    favourites: { p1: [], p2: [] }, nearFavourites: { p1: [], p2: [] }, cozy: { p1: [], p2: [] },
  };
  const c = curriculum();
  for (const def of [...defs.values()].sort((a, b) => a.id.localeCompare(b.id))) {
    if (def.playable && !def.playable(c)) continue;
    if (def.track !== 'both') {
      if (def.favourite === true) out.favourites[def.track].push(def.id);
      if (def.favourite === 'near') out.nearFavourites[def.track].push(def.id);
      if (def.cozy) out.cozy[def.track].push(def.id);
    }
    if (def.places?.length) out.places[def.id] = def.places;
    if (def.track === 'both') (def.id === SHARED_ACTIVITY ? out.both : out.together).push(def.id);
    else if (def.kind === 'learning') out[def.track].learning.push(def.id);
    else out[def.track].delight.push(def.id);
  }
  return out;
}

export function kindOf(id: string): ActivityKind {
  const def = defs.get(id);
  if (!def) return 'both';
  return def.track === 'both' ? 'both' : def.kind;
}

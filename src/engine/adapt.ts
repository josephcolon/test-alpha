/**
 * How the games grow, quietly, per player and activity, over five levels.
 * Nothing here is ever shown to the players. Delights and the games done
 * together grow by being played, and with the finished trips. A learning stop
 * adapts: a skill steps up after two unassisted completions in a row and steps
 * down after two assisted ones since its last change.
 *
 * Pure: every function returns new objects.
 */
import { PLAYERS } from '../core/types';
import { SHARED_ACTIVITY } from './plan';
import type { ActivityKind, Level, PlayerId, Progress, Settings, SkillState, Who } from '../core/types';

export const LEVEL_MIN = 1;
export const LEVEL_MAX = 5;
/** Unassisted completions in a row that step a skill up. */
export const STREAK_TO_STEP_UP = 2;
/** Assisted completions since the last level change that step a skill down. */
export const ASSISTS_TO_STEP_DOWN = 2;
/** How many recently played activities are remembered per player: about ten trips' worth. */
export const RECENT_KEPT = 20;
/** The same for the games done together (one a trip). */
export const TOGETHER_KEPT = 6;
/** How often a stop has been played before it opens at level 1, 2, 3, 4 and 5. */
export const PLAYS_FOR_LEVEL = [0, 1, 2, 3, 4] as const;
/** After how many finished trips everything that is making opens at level 1, 2, 3, 4 and 5 at least, however often it was played. */
export const TRIPS_FOR_LEVEL = [0, 2, 5, 9, 14] as const;
/** A stop that was never played before opens no higher than this: a first look stays easy to take in. */
export const FIRST_VISIT_MAX = 3;

export function newSkill(): SkillState {
  return { level: LEVEL_MIN, streak: 0, assists: 0 };
}

/** A whole level within bounds, whatever was stored. */
export const clampLevel = (level: unknown): Level =>
  (typeof level === 'number' && Number.isFinite(level) ? Math.min(LEVEL_MAX, Math.max(LEVEL_MIN, Math.round(level))) : LEVEL_MIN) as Level;

/** A stored counter, or 0 if it is not a sensible one. */
const count = (n: unknown): number => (typeof n === 'number' && Number.isInteger(n) && n > 0 ? n : 0);

/** The skill after one more completion of its activity. */
export function adapt(skill: SkillState, assisted: boolean): SkillState {
  const level = clampLevel(skill.level);
  if (assisted) {
    const assists = count(skill.assists) + 1;
    if (assists >= ASSISTS_TO_STEP_DOWN) return { level: Math.max(LEVEL_MIN, level - 1), streak: 0, assists: 0 };
    return { level, streak: 0, assists };
  }
  const streak = count(skill.streak) + 1;
  // A full streak also wipes the assists at the top level, so the odd bit of
  // help there never adds up to a step down.
  if (streak >= STREAK_TO_STEP_UP) return { level: Math.min(LEVEL_MAX, level + 1), streak: 0, assists: 0 };
  return { level, streak, assists: count(skill.assists) };
}

export function skillKey(player: Who, activityId: string): string {
  return `${player}:${activityId}`;
}

/** The level a stop that grows by playing has reached after `plays` visits. */
export const grownLevel = (plays: unknown): Level => clampLevel(PLAYS_FOR_LEVEL.filter((n) => count(plays) >= n).length);

/** The level that finished trips alone bring. */
export const tripLevel = (trips: unknown): Level => clampLevel(TRIPS_FOR_LEVEL.filter((n) => count(trips) >= n).length);

/** The level a grown-up fixed for whoever is riding (for two: the gentler, once both have one), or null. */
function fixedLevel(settings: Settings, who: Who): Level | null {
  const fixed = PLAYERS.filter((p) => who === 'both' || p === who).map((p) => settings.level[p]);
  return fixed.every((level) => level !== 'auto') ? clampLevel(Math.min(...fixed.map(Number))) : null;
}

/**
 * The level to play at: the grown-up's fixed level if one is set, else the
 * one the stop has grown to. `who` is the owner of the star; for a game done
 * together (`kind` 'both') that is the rider, or 'both', and a fixed level
 * counts once everybody riding has one: the gentler of the two.
 */
export function effectiveLevel(progress: Progress, settings: Settings, who: Who, activityId: string, kind: ActivityKind): Level {
  const fixed = fixedLevel(settings, who);
  if (fixed) return fixed;
  if (kind === 'learning') return clampLevel(progress.skills[skillKey(who, activityId)]?.level);
  const plays = count(progress.plays[skillKey(kind === 'both' ? 'both' : who, activityId)]);
  const byTrips = tripLevel(progress.tripsCompleted);
  return Math.max(grownLevel(plays), plays === 0 ? Math.min(byTrips, FIRST_VISIT_MAX) : byTrips) as Level;
}

/**
 * The level of the free making inside a stop: its own level, or what the
 * finished trips have brought. So a learning stop gets its extra making (a cake
 * to decorate, a frame to paint) with time, while its questions keep to the
 * child's own pace.
 */
export function makingLevel(progress: Progress, settings: Settings, who: Who, activityId: string, kind: ActivityKind): Level {
  const level = effectiveLevel(progress, settings, who, activityId, kind);
  return fixedLevel(settings, who) ?? (kind === 'learning' ? (Math.max(level, tripLevel(progress.tripsCompleted)) as Level) : level);
}

/**
 * Progress after a stop was finished: once per stop, `who` being its owner.
 * It joins the end of the recent list (the trip planner reads it for variety);
 * a learning stop adapts its skill unless a grown-up fixed that player's
 * level, and every other one counts as played once more.
 */
export function recordActivity(
  progress: Progress,
  settings: Settings,
  who: Who,
  activityId: string,
  kind: ActivityKind,
  assisted: boolean,
): Progress {
  // The breath comes round on every trip and never grows: there is nothing to remember.
  if (activityId === SHARED_ACTIVITY) return progress;
  if (kind === 'both' || who === 'both') {
    const key = skillKey('both', activityId);
    return {
      ...progress,
      recentTogether: [...progress.recentTogether, activityId].slice(-TOGETHER_KEPT),
      plays: { ...progress.plays, [key]: count(progress.plays[key]) + 1 },
    };
  }
  const recent = [...(progress.recent[who] ?? []), activityId].slice(-RECENT_KEPT);
  const next: Progress = { ...progress, recent: { ...progress.recent, [who]: recent } };
  const key = skillKey(who, activityId);
  if (kind === 'delight') next.plays = { ...progress.plays, [key]: count(progress.plays[key]) + 1 };
  else if (settings.level[who] === 'auto') next.skills = { ...progress.skills, [key]: adapt(progress.skills[key] ?? newSkill(), assisted) };
  return next;
}

/** `plays` for a save from before stops were counted: what the recent lists still remember. */
export function playsFromRecent(recent: Progress['recent']): Record<string, number> {
  const plays: Record<string, number> = {};
  for (const p of PLAYERS) for (const id of recent[p] ?? []) plays[skillKey(p, id)] = (plays[skillKey(p, id)] ?? 0) + 1;
  return plays;
}

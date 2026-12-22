/**
 * Quiet difficulty adaptation, per player and activity. Nothing here is ever
 * shown to the players: a skill steps up after three unassisted completions in
 * a row and steps down after two assisted ones since its last change.
 *
 * Pure: every function returns new objects.
 */
import type { ActivityKind, PlayerId, Progress, Settings, SkillState } from '../core/types';

export const LEVEL_MIN = 1;
export const LEVEL_MAX = 3;
/** Unassisted completions in a row that step a skill up. */
export const STREAK_TO_STEP_UP = 3;
/** Assisted completions since the last level change that step a skill down. */
export const ASSISTS_TO_STEP_DOWN = 2;
/** How many recently played activities are remembered per player: about six trips' worth. */
export const RECENT_KEPT = 12;

export function newSkill(): SkillState {
  return { level: LEVEL_MIN, streak: 0, assists: 0 };
}

/** A whole level within bounds, whatever was stored. */
const clampLevel = (level: unknown): number =>
  typeof level === 'number' && Number.isFinite(level) ? Math.min(LEVEL_MAX, Math.max(LEVEL_MIN, Math.round(level))) : LEVEL_MIN;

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
  // Three in a row also wipes the assists at the top level, so the odd bit of
  // help there never adds up to a step down.
  if (streak >= STREAK_TO_STEP_UP) return { level: Math.min(LEVEL_MAX, level + 1), streak: 0, assists: 0 };
  return { level, streak, assists: count(skill.assists) };
}

export function skillKey(player: PlayerId, activityId: string): string {
  return `${player}:${activityId}`;
}

/** The level to play at: the grown-up's fixed level if one is set, else the adapted one, else the gentlest. */
export function effectiveLevel(progress: Progress, settings: Settings, player: PlayerId, activityId: string): number {
  const fixed = settings.level[player];
  if (fixed !== 'auto') return clampLevel(fixed);
  return clampLevel(progress.skills[skillKey(player, activityId)]?.level);
}

/**
 * Progress after `player` finished an activity. The activity joins the end of
 * the player's recent list (the trip planner reads it for variety), and a
 * learning activity adapts its skill unless a grown-up fixed that player's level.
 */
export function recordActivity(
  progress: Progress,
  settings: Settings,
  player: PlayerId,
  activityId: string,
  kind: ActivityKind,
  assisted: boolean,
): Progress {
  // The shared stop comes round on every trip, so remembering it would only push out the others.
  const before = progress.recent[player] ?? [];
  const recent = kind === 'both' ? before : [...before, activityId].slice(-RECENT_KEPT);
  const next: Progress = { ...progress, recent: { ...progress.recent, [player]: recent } };
  if (kind === 'learning' && settings.level[player] === 'auto') {
    const key = skillKey(player, activityId);
    next.skills = { ...progress.skills, [key]: adapt(progress.skills[key] ?? newSkill(), assisted) };
  }
  return next;
}

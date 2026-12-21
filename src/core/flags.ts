/**
 * URL switches. `?seed=` and `?fast=1` are the documented test hooks; the rest
 * exist only for the automated bots.
 */
const q = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');

const num = (key: string): number | null => {
  if (!q.has(key)) return null;
  const n = Number(q.get(key));
  return Number.isFinite(n) ? n : null;
};

export const flags = {
  /** Deterministic RNG seed for trip planning and activities. */
  seed: num('seed') === null ? null : (num('seed') as number) >>> 0,
  /** Shorten animations and idle timers (tests). */
  fast: q.get('fast') === '1',
  /** Ignore any saved session and start at the title (tests). */
  fresh: q.get('fresh') === '1',
  /** Force the trip's starting place: `?day=weekday` or `?day=weekend` (tests). */
  day: q.get('day') === 'weekend' ? 'weekend' : q.get('day') === 'weekday' ? 'weekday' : null,
  /** Force a ride style for this page load without touching saved settings (tests). */
  style: (['cozy', 'mixed', 'school'] as const).find((s) => s === q.get('style')) ?? null,
  /** Simulated safe-area insets in CSS px, `?safe=left,right,bottom` (tests; WebKit on desktop reports 0). */
  safe: (q.get('safe') ?? '')
    .split(',')
    .map((s) => Number(s))
    .filter((n) => Number.isFinite(n)),
  /** Show debug overlays. */
  debug: q.get('debug') === '1',
} as const;

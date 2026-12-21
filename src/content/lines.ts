/**
 * Captions and voice-clip lookup. Child-facing text has one source:
 * `voice-lines.json`. The same text is the on-screen caption and the script
 * for the narrator clip, so the two cannot drift apart.
 *
 * The rules themselves are pure functions in `lines-core.ts`; this module
 * binds them to the live settings and to the build-time clip manifest.
 */
import manifest from 'virtual:vo-manifest';
import type { PlayerId, VoiceLine } from '../core/types';
import { nameOf } from '../state';
import { captionFor, clipUsable, findLine, playerLineId, type Names } from './lines-core';
import data from './voice-lines.json';

export { NUMBER_LINE_IDS } from './lines-core';

const LINES: readonly VoiceLine[] = data as VoiceLine[];

const names = (): Names => ({ p1: nameOf('p1'), p2: nameOf('p2') });

const warned = new Set<string>();

/**
 * The line's text with the default names replaced by the current display
 * names. An unknown id gives '' (and one warning per id while developing).
 */
export function line(id: string): string {
  if (import.meta.env.DEV && !warned.has(id) && !findLine(LINES, id)) {
    warned.add(id);
    console.warn(`[lines] unknown voice line id "${id}"`);
  }
  return captionFor(LINES, id, names());
}

/** The id of a per-player line: lineFor('turn', 'p2') === 'turn_p2'. */
export function lineFor(base: string, player: PlayerId): string {
  return playerLineId(base, player);
}

/**
 * True when the narrator clip for this line may play: it is in the manifest
 * and it does not speak a name that the grown-up has changed.
 */
export function clipAvailable(id: string): boolean {
  return clipUsable(findLine(LINES, id), names(), manifest);
}

export function allLines(): VoiceLine[] {
  return LINES.map((l) => ({ ...l }));
}

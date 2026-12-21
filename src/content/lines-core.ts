/**
 * The pure half of the caption and voice-slot rules: name substitution and
 * the "skip a clip that speaks a changed name" rule. No DOM, no state, no
 * virtual modules, so it runs in plain node under the unit tests.
 * `lines.ts` binds these to the live settings and the clip manifest.
 */
import type { PlayerId, VoiceLine } from '../core/types';

export type Names = Record<PlayerId, string>;

/** The names the voice script is written (and recorded) with. */
export const SCRIPT_NAMES: Readonly<Names> = { p1: 'Lina', p2: 'Jojo' };

export const NUMBER_LINE_IDS: readonly string[] = ['one', 'two', 'three', 'four', 'five'];

/** Voice lines and captions are 8 words or fewer. */
export const MAX_LINE_WORDS = 8;

const NAME_PATTERN = new RegExp(`\\b(${SCRIPT_NAMES.p1}|${SCRIPT_NAMES.p2})\\b`, 'g');

const playerOfScriptName = (name: string): PlayerId => (name === SCRIPT_NAMES.p1 ? 'p1' : 'p2');

/** A display name, falling back to the script name when it is blank. */
const shown = (names: Names, player: PlayerId): string => names[player].trim() || SCRIPT_NAMES[player];

/**
 * Replace the script names in a line with the current display names.
 * One pass over the text, so swapping the two names works too.
 */
export function substituteNames(text: string, names: Names): string {
  return text.replace(NAME_PATTERN, (found: string) => shown(names, playerOfScriptName(found)));
}

/** Which players a line names, in the order p1, p2. */
export function playersNamed(text: string): PlayerId[] {
  const out: PlayerId[] = [];
  for (const player of ['p1', 'p2'] as const) {
    if (new RegExp(`\\b${SCRIPT_NAMES[player]}\\b`).test(text)) out.push(player);
  }
  return out;
}

/** True when the display name still sounds like the recorded one (case and spacing do not matter). */
export function nameUnchanged(names: Names, player: PlayerId): boolean {
  return shown(names, player).toLowerCase() === SCRIPT_NAMES[player].toLowerCase();
}

/**
 * The clip skip rule. A clip may play when it exists in the manifest and
 * every name it speaks is still the player's display name. A clip that says
 * a name the grown-up has changed is skipped; the caption carries the line.
 */
export function clipUsable(line: VoiceLine | undefined, names: Names, manifest: readonly string[]): boolean {
  if (!line) return false;
  if (!manifest.includes(line.id)) return false;
  return playersNamed(line.text).every((player) => nameUnchanged(names, player));
}

export function findLine(lines: readonly VoiceLine[], id: string): VoiceLine | undefined {
  return lines.find((l) => l.id === id);
}

/** The caption for a line id with current names, or '' for an unknown id. */
export function captionFor(lines: readonly VoiceLine[], id: string, names: Names): string {
  const found = findLine(lines, id);
  return found ? substituteNames(found.text, names) : '';
}

/** The id of a per-player line, e.g. playerLineId('turn', 'p2') === 'turn_p2'. */
export const playerLineId = (base: string, player: PlayerId): string => `${base}_${player}`;

export const wordCount = (text: string): number => text.trim().split(/\s+/).filter(Boolean).length;

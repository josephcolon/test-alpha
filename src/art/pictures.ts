/**
 * PLACEHOLDER art behind the fixed art API (see index.ts for the conventions).
 */
import { esc } from '../core/dom';
import { palette } from './palette';

/** Drawn picture cards for words with no unmistakable emoji, viewBox "0 0 100 100". Null when unknown. */
export function pictureSvg(artId: string): string | null {
  const known = ['igloo', 'ink', 'iguana', 'necklace', 'ostrich', 'pan', 'mat', 'pot', 'top', 'mop', 'cup', 'fan', 'bat'];
  if (!known.includes(artId)) return null;
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="34" fill="${palette.p1Soft}"/><text x="50" y="58" text-anchor="middle" font-size="16" fill="${palette.ink}">${esc(artId)}</text></svg>`;
}


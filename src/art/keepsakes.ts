/**
 * PLACEHOLDER art behind the fixed art API (see index.ts for the conventions).
 */
import type { KeepsakeKind } from '../core/types';

/** A keepsake drawing, viewBox "0 0 60 60", anchor bottom-centre. */
export function keepsakeSvg(kind: KeepsakeKind): string {
  const fill: Record<KeepsakeKind, string> = {
    flowerBox: '#f7a8cf',
    flag: '#f08a8a',
    tireSwing: '#8d86a8',
    cone: '#ffb070',
    lantern: '#ffd166',
  };
  return `<svg viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg"><rect x="14" y="20" width="32" height="38" rx="8" fill="${fill[kind]}"/></svg>`;
}

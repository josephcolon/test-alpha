/**
 * PLACEHOLDER art behind the fixed art API (see index.ts for the conventions).
 */
import { palette } from './palette';

export const HAND = { w: 64, h: 72, tipX: 22, tipY: 8 } as const;
/** The demonstration hand. Its fingertip is at (tipX, tipY). */
export function handSvg(): string {
  return `<svg viewBox="0 0 64 72" xmlns="http://www.w3.org/2000/svg"><rect x="15" y="4" width="14" height="40" rx="7" fill="#ffe1c4"/><rect x="12" y="30" width="40" height="38" rx="14" fill="#ffe1c4"/></svg>`;
}

export type IconName =
  | 'lock'
  | 'muted'
  | 'buckle'
  | 'check'
  | 'zz'
  | 'swap'
  | 'rotate'
  | 'home'
  | 'heart'
  | 'photo'
  | 'close';
/** Simple one-colour icons, viewBox "0 0 24 24", drawn with currentColor. */
export function iconSvg(name: IconName): string {
  const body: Record<IconName, string> = {
    lock: '<rect x="5" y="11" width="14" height="10" rx="3"/><path d="M8 11 V8 a4 4 0 0 1 8 0 V11" fill="none" stroke="currentColor" stroke-width="2.4"/>',
    muted: '<path d="M4 9 h4 l5 -4 v14 l-5 -4 H4 z"/><path d="M16 9 l5 6 M21 9 l-5 6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    buckle: '<rect x="3" y="8" width="18" height="8" rx="3"/><rect x="9" y="6" width="6" height="12" rx="2" fill="#fff" opacity="0.6"/>',
    check: '<path d="M5 12 l5 5 9 -10" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
    zz: '<path d="M5 7 h7 l-7 8 h7 M14 12 h5 l-5 6 h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    swap: '<path d="M4 8 h13 l-3 -3 M20 16 H7 l3 3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    rotate: '<rect x="8" y="3" width="8" height="18" rx="2.5"/>',
    home: '<path d="M3 12 L12 4 l9 8 v8 H3 z"/>',
    heart: '<path d="M12 20 C4 14 4 7 8.5 6 c2 -.4 3 1 3.5 2 c.5 -1 1.500 -2.400 3.500 -2 C20 7 20 14 12 20 z"/>',
    photo: '<rect x="3" y="6" width="18" height="13" rx="3"/><circle cx="12" cy="12.500" r="3.5" fill="#fff" opacity="0.7"/>',
    close: '<path d="M6 6 l12 12 M18 6 L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
  };
  return `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="currentColor">${body[name]}</svg>`;
}

/** The "turn me sideways" picture for the portrait overlay, viewBox "0 0 200 160". */
export function turnSidewaysSvg(): string {
  return `<svg viewBox="0 0 200 160" xmlns="http://www.w3.org/2000/svg"><rect x="70" y="20" width="60" height="110" rx="12" fill="${palette.p2Soft}" stroke="${palette.p2}" stroke-width="4"/><path d="M150 60 q20 30 -6 54" fill="none" stroke="${palette.goldDeep}" stroke-width="6" stroke-linecap="round"/></svg>`;
}


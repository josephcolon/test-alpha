/**
 * PLACEHOLDER art behind the fixed art API (see index.ts for the conventions).
 */
import { esc } from '../core/dom';
import type { TruckKind, UnicornDecor, UnicornLook } from '../core/types';
import { paint } from './palette';

export const CHAR = { w: 120, h: 100, groundY: 92 } as const;

export interface TruckOpts {
  /** 0 = clean, 1 = very muddy (car wash). */
  mud?: number;
  /** Little sparkle marks after the car wash. */
  shiny?: boolean;
  /** What the dump truck carries. */
  load?: 'none' | 'dirt';
  /** Photo badge (data URL), shown as a small round badge. */
  photo?: string | null;
}

export interface UnicornOpts {
  decor?: UnicornDecor | null;
  /** Hide the crown (it is hanging on its hook at home). */
  noCrown?: boolean;
  photo?: string | null;
}

const badge = (photo: string | null | undefined, x: number, y: number): string =>
  photo
    ? `<g class="rh-badge"><circle cx="${x}" cy="${y}" r="11" fill="#fff"/><image href="${esc(photo)}" x="${x - 9}" y="${y - 9}" width="18" height="18" preserveAspectRatio="xMidYMid slice" clip-path="circle(9px at 9px 9px)"/></g>`
    : '';

export function truckSvg(kind: TruckKind, opts: TruckOpts = {}): string {
  const body = kind === 'dump' ? '#ffd66b' : kind === 'fire' ? '#f08a8a' : '#7fd8d4';
  return `<svg viewBox="0 0 120 100" xmlns="http://www.w3.org/2000/svg" class="rh-char rh-truck rh-truck-${kind}">
  <ellipse cx="60" cy="93" rx="48" ry="5" fill="rgba(74,68,102,0.15)"/>
  <g class="rh-bed"><rect x="10" y="38" width="62" height="34" rx="8" fill="${body}"/>${opts.load === 'dirt' ? '<path d="M16 40 Q40 18 66 40 Z" fill="#c9a27a"/>' : ''}</g>
  <g class="rh-body"><rect x="66" y="30" width="44" height="46" rx="12" fill="${body}"/><rect x="8" y="66" width="104" height="12" rx="6" fill="#8d86a8"/></g>
  <g class="rh-eyes-open"><circle cx="86" cy="48" r="7" fill="#fff"/><circle cx="100" cy="48" r="7" fill="#fff"/><circle cx="88" cy="49" r="3.4" fill="#4a4466"/><circle cx="102" cy="49" r="3.4" fill="#4a4466"/></g>
  <g class="rh-eyes-closed"><path d="M80 49 q6 5 12 0 M94 49 q6 5 12 0" fill="none" stroke="#4a4466" stroke-width="2.5" stroke-linecap="round"/></g>
  <circle class="rh-lights" cx="112" cy="64" r="9" fill="#fff3b0"/>
  ${kind === 'fire' ? '<circle class="rh-beacon" cx="88" cy="27" r="6" fill="#ffd166"/>' : ''}
  ${opts.mud ? `<g opacity="${Math.min(1, opts.mud)}"><circle cx="30" cy="60" r="9" fill="#b08968"/><circle cx="80" cy="66" r="7" fill="#b08968"/></g>` : ''}
  <g class="rh-wheel"><circle cx="32" cy="80" r="12" fill="#4a4466"/><circle cx="32" cy="80" r="5" fill="#d9d4ea"/></g>
  <g class="rh-wheel"><circle cx="90" cy="80" r="12" fill="#4a4466"/><circle cx="90" cy="80" r="5" fill="#d9d4ea"/></g>
  ${badge(opts.photo, 52, 54)}
</svg>`;
}

export function unicornSvg(look: UnicornLook, opts: UnicornOpts = {}): string {
  const coat = look === 'blossom' ? '#fff6ee' : look === 'starlight' ? '#e4d9fb' : '#ffe1c4';
  const baseMane = look === 'blossom' ? 'pink' : look === 'starlight' ? 'aqua' : 'gold';
  const mane = paint[opts.decor?.mane && opts.decor.mane !== 'rainbow' ? opts.decor.mane : baseMane];
  const crown = opts.noCrown ? '' : `<path class="rh-crown" d="M76 22 l4 -9 4 6 4 -6 4 9 z" fill="#ffd166"/>`;
  return `<svg viewBox="0 0 120 100" xmlns="http://www.w3.org/2000/svg" class="rh-char rh-unicorn rh-unicorn-${look}">
  <ellipse cx="58" cy="93" rx="40" ry="5" fill="rgba(74,68,102,0.15)"/>
  <path class="rh-tail" d="M22 52 q-16 8 -8 30 q8 -12 14 -18 z" fill="${mane}"/>
  <g class="rh-body"><rect x="22" y="44" width="60" height="34" rx="17" fill="${coat}"/><rect x="30" y="70" width="10" height="22" rx="5" fill="${coat}"/><rect x="62" y="70" width="10" height="22" rx="5" fill="${coat}"/>
  <ellipse cx="86" cy="38" rx="20" ry="18" fill="${coat}"/></g>
  <path class="rh-mane" d="M70 22 q-14 10 -8 34 q10 -8 14 -22 z" fill="${mane}"/>
  <path class="rh-horn" d="M92 20 l8 -16 2 18 z" fill="#ffd166"/>
  ${crown}
  <g class="rh-eyes-open"><circle cx="92" cy="38" r="5" fill="#4a4466"/><circle cx="93.5" cy="36.5" r="1.6" fill="#fff"/></g>
  <g class="rh-eyes-closed"><path d="M87 39 q5 4 10 0" fill="none" stroke="#4a4466" stroke-width="2.5" stroke-linecap="round"/></g>
  ${opts.decor?.sticker ? `<circle class="rh-sticker" cx="46" cy="58" r="6" fill="#f7a8cf"/>` : ''}
  ${badge(opts.photo, 52, 60)}
</svg>`;
}


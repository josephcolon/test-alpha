/**
 * PLACEHOLDER art behind the fixed art API (see index.ts for the conventions).
 */
import { esc } from '../core/dom';
import type { Who } from '../core/types';
import { FIELD, ROAD_PATH_D, STAGE_VIEWBOX } from '../world/layout';
import { ownerColor, palette } from './palette';

export interface BoardOpts {
  start: 'school' | 'park';
  /** True when player one sits on the right: the little house is drawn mirrored. */
  mirrored: boolean;
}

/** The static board: sky band, hillside, scenery, road ribbon, start place and the unlit house. No pads, stars or characters. */
export function boardSvg(opts: BoardOpts): string {
  return `<svg viewBox="${STAGE_VIEWBOX}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
  <rect x="-80" y="0" width="860" height="390" fill="${palette.sky}"/>
  <rect x="-80" y="62" width="860" height="330" fill="${palette.meadow}"/>
  <path d="${ROAD_PATH_D}" fill="none" stroke="${palette.roadEdge}" stroke-width="38" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="${ROAD_PATH_D}" fill="none" stroke="${palette.road}" stroke-width="32" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="20" y="62" width="88" height="56" rx="8" fill="${opts.start === 'school' ? '#f7c9a8' : '#a5d39a'}"/>
  <g transform="${opts.mirrored ? `translate(${FIELD.w} 0) scale(-1 1)` : ''}">
    <rect x="300" y="290" width="96" height="72" rx="8" fill="#f7d9c4"/><rect x="290" y="262" width="34" height="100" rx="10" fill="#e9c9f2"/><rect x="356" y="318" width="44" height="44" rx="6" fill="#c9d8ee"/>
  </g>
</svg>`;
}

/** Overlay with only the warm lit windows and lamps of the board (shown near dusk). */
export function boardLightsSvg(opts: BoardOpts): string {
  return `<svg viewBox="${STAGE_VIEWBOX}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
  <g transform="${opts.mirrored ? `translate(${FIELD.w} 0) scale(-1 1)` : ''}"><rect x="328" y="302" width="18" height="18" rx="4" fill="#ffe08a"/></g>
</svg>`;
}

/** A translucent full-stage wash for time of day. Stack over the board and fade with opacity. */
export function todLayerSvg(which: 'golden' | 'dusk'): string {
  const fill = which === 'golden' ? 'rgba(255,190,110,0.35)' : 'rgba(70,60,130,0.45)';
  return `<svg viewBox="${STAGE_VIEWBOX}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none"><rect x="-80" y="0" width="860" height="390" fill="${fill}"/></svg>`;
}

/** Layer opacities for trip progress f (0 at the start, 1 at home). */
export function timeOfDay(f: number): { golden: number; dusk: number; lights: number } {
  const s = (a: number, b: number): number => {
    const t = Math.min(1, Math.max(0, (f - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  return { golden: s(0.25, 0.6) * (1 - 0.6 * s(0.7, 1)), dusk: s(0.62, 1), lights: s(0.7, 0.95) };
}

export const PAD = { w: 40, h: 24 } as const;
/** A road space marker. `.rh-pad-lit` is invisible until an ancestor has `.is-lit`. */
export function padSvg(): string {
  return `<svg viewBox="0 0 40 24" xmlns="http://www.w3.org/2000/svg"><ellipse cx="20" cy="12" rx="15" ry="8" fill="#fff" opacity="0.7"/><ellipse class="rh-pad-lit" cx="20" cy="12" rx="17" ry="9.5" fill="${palette.gold}"/></svg>`;
}

const STAR_D = 'M20 3 l4.9 10.4 11.4 1.4 -8.4 7.8 2.2 11.3 -10.1 -5.6 -10.1 5.6 2.2 -11.3 -8.4 -7.8 11.4 -1.4 z';

export const STAR_STOP = { w: 44, h: 48 } as const;
/** The star standing on a star stop, coloured for its owner. Anchor bottom-centre. */
export function starStopSvg(owner: Who): string {
  return `<svg viewBox="0 0 44 48" xmlns="http://www.w3.org/2000/svg"><ellipse cx="22" cy="44" rx="12" ry="3" fill="rgba(74,68,102,0.18)"/><g transform="translate(2 2)"><path d="${STAR_D}" fill="${ownerColor(owner)}" stroke="#fff" stroke-width="3" stroke-linejoin="round"/></g></svg>`;
}

/** A star for the rail and for flying. Empty slots show the owner's colour as a soft outline. */
export function starSvg(owner: Who, filled: boolean): string {
  return filled
    ? `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg"><path d="${STAR_D}" fill="${palette.gold}" stroke="${ownerColor(owner)}" stroke-width="3" stroke-linejoin="round"/></svg>`
    : `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg"><path d="${STAR_D}" fill="rgba(255,255,255,0.55)" stroke="${ownerColor(owner)}" stroke-width="3" stroke-linejoin="round"/></svg>`;
}

export const RAINBOW = { w: 120, h: 64 } as const;
/** A rainbow arch that stands across the road. Colours are outermost first. Anchor bottom-centre. */
export function rainbowSvg(colors: string[]): string {
  const bands = colors
    .map((c, i) => `<path d="M${8 + i * 6} 64 A${52 - i * 6} ${52 - i * 6} 0 0 1 ${112 - i * 6} 64" fill="none" stroke="${esc(c)}" stroke-width="6"/>`)
    .join('');
  return `<svg viewBox="0 0 120 64" xmlns="http://www.w3.org/2000/svg">${bands}</svg>`;
}

export const FLAG_HILL = { w: 60, h: 48 } as const;
export function flagHillSvg(): string {
  return `<svg viewBox="0 0 60 48" xmlns="http://www.w3.org/2000/svg"><path d="M4 46 Q30 6 56 46 Z" fill="#c9a27a"/><rect x="29" y="6" width="2.5" height="18" fill="#8d86a8"/><path d="M31.5 6 l14 5 -14 5 z" fill="#f08a8a"/></svg>`;
}


/**
 * PLACEHOLDER art behind the fixed art API (see index.ts for the conventions).
 */
import type { CrownKind, UnicornLook } from '../core/types';
import { FIELD, STAGE_VIEWBOX } from '../world/layout';

export interface ArrivalOpts {
  /** True when player one sits on the right: tower and garage swap sides. */
  mirrored: boolean;
}

/**
 * Anchor points for the arrival ritual, in field units, for the unmirrored
 * scene (player one's tower on the left, player two's garage on the right).
 * Use mirrorX() for the mirrored scene. Characters stand on groundY.
 */
export const ARRIVAL = {
  groundY: 248,
  truck: { from: { x: 640, y: 248 }, parked: { x: 479, y: 248 }, scale: 1.1 },
  /** The garage opening; the door sprite covers it when closed. */
  garage: { x: 404, y: 132, w: 150, h: 116 },
  /** How far (units) the door slides down from its hidden position. */
  doorDrop: 60,
  blanket: { from: { x: 455, y: 110 }, to: { x: 455, y: 196 } },
  unicorn: { from: { x: 60, y: 248 }, stable: { x: 205, y: 248 }, scale: 1.1 },
  crownHook: { x: 262, y: 176 },
  roofStars: [
    { x: 271, y: 92 },
    { x: 309, y: 70 },
    { x: 347, y: 60 },
    { x: 385, y: 70 },
    { x: 423, y: 92 },
  ],
  caption: { x: 347, y: 318 },
} as const;

export const mirrorX = (x: number, mirrored: boolean): number => (mirrored ? FIELD.w - x : x);

/** The static dusk close-up of the house: tower and stable on player one's side, open garage on player two's side. */
export function arrivalSvg(opts: ArrivalOpts): string {
  return `<svg viewBox="${STAGE_VIEWBOX}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
  <rect x="-80" y="0" width="860" height="390" fill="#8f86c9"/><rect x="-80" y="248" width="860" height="142" fill="#7fb08a"/>
  <g transform="${opts.mirrored ? `translate(${FIELD.w} 0) scale(-1 1)` : ''}">
    <rect x="230" y="120" width="190" height="128" rx="6" fill="#f3d3bd"/><path d="M220 124 L325 70 L430 124 Z" fill="#d98f8f"/>
    <rect x="160" y="60" width="90" height="188" rx="12" fill="#dcc3ee"/><path d="M152 66 L205 22 L258 66 Z" fill="#b68ae8"/><rect x="170" y="150" width="70" height="98" rx="30" fill="#6b5f93"/>
    <rect x="396" y="118" width="166" height="130" rx="8" fill="#c9d8ee"/><rect x="404" y="132" width="150" height="116" fill="#56507a"/>
  </g>
</svg>`;
}

/** Warm window glow overlay for the arrival scene. */
export function arrivalLightsSvg(opts: ArrivalOpts): string {
  return `<svg viewBox="${STAGE_VIEWBOX}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice"><g transform="${opts.mirrored ? `translate(${FIELD.w} 0) scale(-1 1)` : ''}"><rect x="300" y="160" width="30" height="34" rx="6" fill="#ffe08a"/><rect x="190" y="90" width="26" height="30" rx="13" fill="#ffe08a"/></g></svg>`;
}

export const GARAGE_DOOR = { w: 150, h: 116 } as const;
/** The garage door panel (a sprite that slides down over the opening). */
export function garageDoorSvg(): string {
  return `<svg viewBox="0 0 150 116" xmlns="http://www.w3.org/2000/svg"><rect width="150" height="116" rx="4" fill="#e9eef8"/><path d="M0 29 H150 M0 58 H150 M0 87 H150" stroke="#c9d3e6" stroke-width="3"/></svg>`;
}

export const BLANKET = { w: 70, h: 40 } as const;
export function blanketSvg(): string {
  return `<svg viewBox="0 0 70 40" xmlns="http://www.w3.org/2000/svg"><path d="M4 8 Q35 -2 66 8 L62 36 Q35 28 8 36 Z" fill="#f7a8cf"/></svg>`;
}

export const CROWN = { w: 40, h: 30 } as const;
/** A crown on its own (for flying to the hook). 'default' is the look's own little crown. */
export function crownSvg(kind: CrownKind | 'default', _look: UnicornLook = 'blossom'): string {
  const fill = kind === 'flowers' ? '#f7a8cf' : kind === 'stars' ? '#b68ae8' : '#ffd166';
  return `<svg viewBox="0 0 40 30" xmlns="http://www.w3.org/2000/svg"><path d="M4 26 L6 8 l8 9 6 -13 6 13 8 -9 2 18 z" fill="${fill}"/></svg>`;
}


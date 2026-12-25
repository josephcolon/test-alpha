/**
 * What the places share: the ground in three terraces, a sky, trees that know
 * where they stand. A place file draws with these and with ../toy; anything
 * only one place needs stays in that place's file.
 */
import { uid } from '../../core/dom';
import { BLEED, FIELD } from '../../world/layout';
import { palette } from '../palette';
import { at, bush, circle, ellipse, path, rect, TREES, type TreeKind, type TreeTint, fence } from '../toy';
import type { Box, Prop, RoadTones, WashStop } from './contract';

export const L = -BLEED;
export const R = FIELD.w + BLEED;

/** The board's usual lilac road. */
export const LILAC_ROAD: RoadTones = { lip: palette.roadLip, kerb: palette.kerb, light: palette.roadLight, top: palette.road };

/** The sky band (y 0 to 84) in two tones. Clouds and far hills go on top. */
export function skyBand(top: string, low: string): string {
  const id = uid('rhsky');
  return (
    `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${low}"/></linearGradient></defs>` +
    rect(L, 0, R - L, 84, 0, `url(#${id})`)
  );
}

const DUSK_SKY: readonly WashStop[] = [
  [0, '#4f44ae', 0.66],
  [0.08, '#8d5fc0', 0.56],
  [0.155, '#f58f94', 0.56],
  [0.21, '#b97fd0', 0.36],
];
/** Dusk over warm greens and straw: more blue below, so nothing turns brown. */
export const DUSK_ON_FIELDS: readonly WashStop[] = [...DUSK_SKY, [0.34, '#6f6cd4', 0.28], [0.7, '#4468cc', 0.3], [1, '#3558b4', 0.38]];
/** Dusk over sand or pale paving: rose and violet first, blue on the lawn at home. */
export const DUSK_ON_SAND: readonly WashStop[] = [...DUSK_SKY, [0.34, '#9470dc', 0.36], [0.68, '#6f66d8', 0.36], [1, '#3c5cbc', 0.38]];

export interface GroundTones {
  /** Far, middle and near terrace, each with the tone of its light patches. */
  far: string;
  farLight: string;
  middle: string;
  middleLight: string;
  near: string;
  nearLight: string;
}
/** The hillside, far terrace paler and near one richer, with a few light patches. */
export function terraces(c: GroundTones): string {
  return (
    path(`M${L} 70Q347 54 ${R} 70V390H${L}Z`, c.middle) +
    path(`M${L} 70Q347 54 ${R} 70V160Q640 176 520 164Q380 150 250 166Q120 180 ${L} 160Z`, c.far) +
    path(`M${L} 286Q30 268 150 280Q250 292 347 276Q470 258 600 276Q700 288 ${R} 272V390H${L}Z`, c.near) +
    ellipse(250, 86, 120, 11, c.farLight) +
    ellipse(610, 92, 90, 9, c.farLight) +
    ellipse(-10, 150, 60, 10, c.farLight) +
    ellipse(430, 196, 130, 12, c.middleLight) +
    ellipse(60, 232, 80, 13, c.middleLight) +
    ellipse(716, 250, 60, 12, c.middleLight) +
    ellipse(200, 374, 96, 10, c.nearLight) +
    ellipse(690, 380, 90, 9, c.nearLight)
  );
}

/** Something that stands on the ground at (x, y): drawn around (0, 0), taking up `foot` around it before scaling. */
export function prop(x: number, y: number, foot: Box, markup: string, s = 1, lights?: string): Prop {
  return {
    ...(lights ? { lights: at(x, y, lights, s) } : null),
    y,
    box: { l: x + foot.l * s, r: x + foot.r * s, t: y + foot.t * s, b: y + foot.b * s },
    svg: at(x, y, markup, s),
  };
}

/** A tree's footprint around its base point, before scaling (see the trees in toy.ts). */
export const TREE_FOOT: Record<TreeKind, Box> = {
  round: { l: -19, r: 19, t: -50, b: 4 },
  cloud: { l: -24, r: 23, t: -53, b: 4 },
  cone: { l: -14, r: 14, t: -48, b: 4 },
};
export const tree = (kind: TreeKind, tone: TreeTint, x: number, y: number, s: number): Prop => prop(x, y, TREE_FOOT[kind], TREES[kind](tone), s);
export const shrub = (tone: TreeTint, x: number, y: number, w: number): Prop => prop(x, y, { l: -w, r: w, t: -w, b: 3 }, bush(tone, w));

/** The three terraces without their light patches, for a place with a far edge of its own. */
export const slopes = (c: { far: string; middle: string; near: string }): string =>
  path(`M${L} 70Q347 54 ${R} 70V160Q640 176 520 164Q380 150 250 166Q120 180 ${L} 160Z`, c.far) +
  path(`M${L} 160Q120 180 250 166Q380 150 520 164Q640 176 ${R} 160V390H${L}Z`, c.middle) +
  path(`M${L} 286Q30 268 150 280Q250 292 347 276Q470 258 600 276Q700 288 ${R} 272V390H${L}Z`, c.near);

/** The ground of a map picture: a soft hill across the lower half of 180 x 120. */
export const mapHill = (tone: string, light: string): string =>
  path('M0 74Q50 56 100 66Q146 74 180 62V120H0Z', tone) + ellipse(60, 84, 40, 6, light) + ellipse(140, 100, 34, 6, light);
/** The road on a map picture, winding to the front. */
export const mapRoad = (c: RoadTones): string => {
  const d = 'M104 68C150 74 150 88 96 92C52 96 60 110 92 124';
  const line = (tone: string, w: number): string => `<path d="${d}" fill="none" stroke="${tone}" stroke-width="${w}" stroke-linecap="round"/>`;
  return line(c.kerb, 14) + line(c.light, 10);
};
export const mapSun = (x: number, y: number): string => circle(x, y, 11, palette.goldSoft) + circle(x, y, 8, palette.gold);

/** The fence behind the lawn at home, on both sides of the house; `cap` lays something on every picket (snow). */
export const homeFence = (cap?: string): string => {
  const run = (x: number, x0: number, x1: number): string => {
    let caps = '';
    if (cap) for (let i = x0; i <= x1 + 0.1; i += 12.4) caps += rect(i - 3.4, -15.6, 6.8, 4.4, 2.2, cap);
    return at(x, 245, fence(x0, x1, 0, 12.4) + caps, 1.7);
  };
  return run(L, 4, 108) + run(588, 0, 106);
};

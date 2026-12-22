/**
 * What swells and floats during the shared breath: one of four, by seed. Each
 * is drawn in the same 100 x 130 box with its middle at (50, 62), so the
 * breath itself (its size, its path and its eight slow seconds) never changes.
 * Pure: SVG markup only.
 */
import type { Rng } from '../core/rng';
import { palette } from '../art/palette';
import { circle, crescent, ellipse, n, path, stroke, svg } from '../art/toy';
import { lanternSvg } from './draw';

export const BREATH_THINGS = ['lantern', 'balloon', 'bubble', 'puff'] as const;
export type BreathThing = (typeof BREATH_THINGS)[number];

export const isBreathThing = (v: string): v is BreathThing => (BREATH_THINGS as readonly string[]).includes(v);

const BALLOONS = [
  { body: '#f79ac0', shade: '#e57fae', light: '#ffd3e4' },
  { body: '#6fb1ee', shade: '#5798d8', light: '#c9e3fb' },
  { body: '#ffc65c', shade: '#f0ac3c', light: '#ffe9b3' },
  { body: '#b79af0', shade: '#9f80de', light: '#e3d7fc' },
] as const;

function balloon(rng: Rng): string {
  const c = rng.pick(BALLOONS);
  const body = 'M50 12C76 12 90 32 88 56C86 80 66 98 50 104C34 98 14 80 12 56C10 32 24 12 50 12Z';
  return (
    stroke('M50 110Q44 118 50 124T48 130', '#fff3cf', 2.4) +
    path(body, c.body) +
    path('M72 20C84 28 90 40 88 56C86 80 66 98 50 104C70 84 82 56 72 20Z', c.shade, { opacity: 0.75 }) +
    ellipse(33, 38, 8, 14, c.light, { transform: 'rotate(24 33 38)', opacity: 0.9 }) +
    path('M43 110Q50 100 57 110Q50 114 43 110Z', c.shade)
  );
}

function bubble(): string {
  return (
    circle(50, 62, 45, '#e6f6ff', { opacity: 0.42 }) +
    path(crescent(50, 62, 45, 20, 120, 7), '#c9b6f5', { opacity: 0.7 }) +
    path(crescent(50, 62, 45, 130, 220, 6), '#8fdde0', { opacity: 0.7 }) +
    path(crescent(50, 62, 45, -70, 10, 6), '#ffc7dd', { opacity: 0.75 }) +
    `<circle cx="50" cy="62" r="44" fill="none" stroke="#ffffff" stroke-width="2.4" opacity="0.75"/>` +
    ellipse(32, 39, 7, 13, '#ffffff', { transform: 'rotate(38 32 39)', opacity: 0.9 }) +
    circle(46, 26, 3.6, '#ffffff', { opacity: 0.85 }) +
    circle(69, 88, 4.4, '#ffffff', { opacity: 0.6 })
  );
}

const turned = (body: string, transform: string): string => `<g transform="${transform}">${body}</g>`;

/** One seed of the puff, pointing up from (0, 0). */
const seed = (long: number): string => stroke(`M0 0V${n(-long)}`, '#f3ead2', 1.6) + [-34, 0, 34].map((a) => `<path d="M0 ${n(-long)}l0 -9" stroke="#fffdf6" stroke-width="2.6" stroke-linecap="round" transform="rotate(${a} 0 ${n(-long)})"/>`).join('') + circle(0, -long - 9, 2.1, '#fffdf6');

function puff(): string {
  let seeds = '';
  for (let i = 0; i < 16; i += 1) seeds += turned(seed(31), `translate(50 62) rotate(${n(i * 22.5)})`);
  for (let i = 0; i < 9; i += 1) seeds += turned(seed(16), `translate(50 62) rotate(${i * 40 + 11})`);
  return stroke('M50 66Q54 100 49 130', palette.leafShade, 4.4) + circle(50, 62, 43, '#fff8e2', { opacity: 0.35 }) + seeds + circle(50, 62, 6.4, '#d9b98a') + circle(48.6, 60.4, 2.6, '#edd3ab');
}

/** One loose seed that drifts off the puff on the breath out. viewBox 0 0 30 40. */
export const puffSeedSvg = (): string => svg('0 0 30 40', turned(seed(19), 'translate(15 34)') + ellipse(15, 34, 1.8, 3, '#d9b98a'));

export function breathThingSvg(thing: BreathThing, rng: Rng): string {
  switch (thing) {
    case 'lantern':
      return lanternSvg();
    case 'balloon':
      return svg('0 0 100 130', balloon(rng));
    case 'bubble':
      return svg('0 0 100 130', bubble());
    case 'puff':
      return svg('0 0 100 130', puff());
  }
}

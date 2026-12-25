/**
 * What lies on the table in the paint and design games (hair-salon,
 * room-maker, flower-studio): bolts of cloth and pots of colour, drawn afresh
 * for every visit. Pure.
 */
import { fabric } from '../core/creations';
import type { Rng } from '../core/rng';
import type { DyeColor, Fabric, PatternKind, TextureKind } from '../core/types';

/** Second colours that show on each cloth: never close to it. */
const SHOWS: Record<DyeColor, readonly DyeColor[]> = {
  red: ['white', 'yellow', 'pink'],
  orange: ['white', 'yellow', 'red'],
  yellow: ['white', 'orange', 'aqua', 'purple'],
  green: ['white', 'yellow', 'aqua'],
  aqua: ['white', 'yellow', 'blue', 'pink'],
  blue: ['white', 'yellow', 'aqua', 'pink'],
  purple: ['white', 'yellow', 'pink', 'aqua'],
  pink: ['white', 'yellow', 'red', 'purple'],
  white: ['pink', 'aqua', 'purple', 'yellow', 'blue', 'green'],
  brown: ['white', 'yellow', 'orange'],
  gold: ['white', 'red', 'purple'],
  silver: ['white', 'purple', 'blue', 'pink'],
};

const WARM: readonly DyeColor[] = ['red', 'orange', 'yellow', 'pink', 'gold', 'brown'];

/** The colours in an order of the visit's own: warm and cool by turns, so neighbours never look alike. */
export function mixUp(rng: Rng, colours: readonly DyeColor[]): DyeColor[] {
  const warm = rng.shuffle(colours.filter((c) => WARM.includes(c)));
  const cool = rng.shuffle(colours.filter((c) => !WARM.includes(c)));
  const out: DyeColor[] = [];
  while (warm.length || cool.length) out.push(...warm.splice(0, 1), ...cool.splice(0, 1));
  return out;
}

/** `count` different cloths from what is in reach. Every handful of four has four colours in it, and one or two are plain or soft. */
export function clothBolts(rng: Rng, from: { colours: readonly DyeColor[]; patterns: readonly PatternKind[]; textures: readonly TextureKind[] }, count: number): Fabric[] {
  const colours = mixUp(rng, from.colours);
  const patterns = rng.shuffle(from.patterns.filter((p) => p !== 'plain'));
  const soft = rng.shuffle(from.textures.filter((t) => t !== 'cotton'));
  return Array.from({ length: count }, (_, i) => {
    const color = colours[i % colours.length];
    // Every fourth one shows its surface instead of a pattern.
    if (i % 4 === 3 && soft.length) return fabric(color, { texture: soft[Math.floor(i / 4) % soft.length] });
    // The second time round, the same colour gets another pattern.
    const pattern = patterns[(i + Math.floor(i / colours.length)) % patterns.length] ?? 'plain';
    return fabric(color, { accent: rng.pick(SHOWS[color]), pattern });
  });
}

/** How many cloths there are to look through at each level. */
export const boltsFor = (level: number): number => 4 + 4 * Math.min(3, Math.max(1, Math.ceil(level / 2)));

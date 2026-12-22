/**
 * The treehouse in the yard: the one thing both players build, a piece at the
 * end of every trip. Pure: which pieces there are, what may be built next,
 * and what a visit offers. The drawing is src/art/treehouse.ts, the building
 * is src/activities/treehouse.ts.
 *
 * Every place holds one HomePiece with the id 'treehouse.<place>'.
 */
import type { DyeColor, Fabric, HomePiece, PatternKind, TextureKind } from './types';
import type { Rng } from './rng';

/** The name it is opened and remembered under. */
export const TREEHOUSE_ID = 'treehouse';

export type TreePlace =
  | 'platform' | 'ladder' | 'walls' | 'roof' | 'door' | 'window'
  | 'slide' | 'swing' | 'flowers' | 'lanterns' | 'flag' | 'bell';

/** What a piece needs under it before it can go up, and the two shapes it comes in. Listed in building order. */
export const TREE_PARTS = {
  platform: { needs: null, styles: ['deck', 'nest'] },
  ladder: { needs: 'platform', styles: ['rungs', 'steps'] },
  walls: { needs: 'platform', styles: ['cabin', 'barrel'] },
  roof: { needs: 'walls', styles: ['peak', 'dome'] },
  door: { needs: 'walls', styles: ['arch', 'round'] },
  window: { needs: 'walls', styles: ['round', 'heart'] },
  slide: { needs: 'platform', styles: ['swoop', 'wavy'] },
  swing: { needs: 'platform', styles: ['seat', 'hoop'] },
  flowers: { needs: 'window', styles: ['daisies', 'tulips'] },
  lanterns: { needs: 'platform', styles: ['bulbs', 'stars'] },
  flag: { needs: 'roof', styles: ['pennant', 'banner'] },
  bell: { needs: 'roof', styles: ['bell', 'chimes'] },
} as const satisfies Record<TreePlace, { needs: TreePlace | null; styles: readonly [string, string] }>;

export const TREE_PLACES = Object.keys(TREE_PARTS) as TreePlace[];

const PREFIX = 'treehouse.';
export const treeId = (place: TreePlace): string => PREFIX + place;

export type Treehouse = Partial<Record<TreePlace, HomePiece>>;

/** The treehouse as saved. A shape this version does not know becomes the plainest one. */
export function treehouseOf(pieces: readonly HomePiece[]): Treehouse {
  const out: Treehouse = {};
  for (const p of pieces) {
    const place = TREE_PLACES.find((t) => treeId(t) === p.id);
    if (!place) continue;
    const styles: readonly string[] = TREE_PARTS[place].styles;
    out[place] = styles.includes(p.style) ? p : { ...p, style: styles[0] };
  }
  return out;
}

export const isComplete = (t: Treehouse): boolean => TREE_PLACES.every((p) => t[p]);

export interface TreeOption {
  place: TreePlace;
  style: string;
}

/**
 * The two pieces on offer. While it is being built: the next one in order and
 * one more that could go up now, or the only possible one in both its shapes.
 * Once it is finished: two places in the shape they do not have yet, not the
 * ones changed on the last few visits. It never runs out.
 */
export function treeOffer(t: Treehouse, rng: Rng, recent: readonly string[] = []): [TreeOption, TreeOption] {
  const ready = TREE_PLACES.filter((p) => {
    const needs: TreePlace | null = TREE_PARTS[p].needs;
    return !t[p] && (needs === null || t[needs] !== undefined);
  });
  const styled = (place: TreePlace): TreeOption => ({ place, style: rng.pick(TREE_PARTS[place].styles as readonly string[]) });
  if (ready.length >= 2) {
    const pair = [styled(ready[0]), styled(rng.pick(ready.slice(1, 4)))];
    return rng.shuffle(pair) as [TreeOption, TreeOption];
  }
  if (ready.length === 1) return TREE_PARTS[ready[0]].styles.map((style) => ({ place: ready[0], style })) as [TreeOption, TreeOption];
  const rested = TREE_PLACES.filter((p) => !recent.includes(p));
  return rng.sample(rested.length >= 2 ? rested : TREE_PLACES, 2).map((place) => {
    const styles: readonly string[] = TREE_PARTS[place].styles;
    return { place, style: styles.find((s) => s !== t[place]?.style) ?? styles[0] };
  }) as [TreeOption, TreeOption];
}

export interface TreePaints {
  colors: DyeColor[];
  cloths: Array<{ pattern: PatternKind; texture: TextureKind }>;
}

/** Four colours and three cloths for this visit, always a different handful. */
export function treePaints(rng: Rng): TreePaints {
  // Two warm, two cool, so there is always a real choice. (White would not show on its paper.)
  const colors = rng.shuffle([
    ...rng.sample<DyeColor>(['red', 'orange', 'yellow', 'pink', 'gold'], 2),
    ...rng.sample<DyeColor>(['aqua', 'blue', 'purple', 'green'], 2),
  ]);
  const patterns = rng.sample<PatternKind>(['stripes', 'dots', 'stars', 'hearts', 'checks', 'waves', 'scales', 'flowers', 'zigzag'], 3);
  const textures: TextureKind[] = ['cotton', rng.pick(['velvet', 'satin'] as const), rng.pick(['sparkle', 'knit', 'fluffy'] as const)];
  return { colors, cloths: patterns.map((pattern, i) => ({ pattern, texture: textures[i] })) };
}

/** A colour and a cloth together, with an accent that shows on that colour. */
export function treeFabric(color: DyeColor, cloth: TreePaints['cloths'][number] | null): Fabric {
  const pale = color === 'yellow' || color === 'gold';
  return { color, accent: pale ? 'pink' : 'white', pattern: cloth?.pattern ?? 'plain', texture: cloth?.texture ?? 'cotton' };
}

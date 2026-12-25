/**
 * The truck workshop (player two track), the pure half: which parts are on
 * offer, how each one is fastened, and which paints. No DOM.
 */
import { fabric, piece, TRUCK_STYLES } from '../core/creations';
import type { Rng } from '../core/rng';
import { shelf } from '../core/supplies';
import type { DyeColor, Fabric, PatternKind, Piece, TruckBuild, TruckKind, TruckSlot } from '../core/types';

/** A visit fits one part from each row. */
export type LowSlot = 'wheels' | 'stripe' | 'bumper';
export type HighSlot = 'horn' | 'light' | 'flag';
export const LOW_SLOTS: readonly LowSlot[] = ['wheels', 'stripe', 'bumper'];
export const HIGH_SLOTS: readonly HighSlot[] = ['horn', 'light', 'flag'];

/** How a part stays on. Every truck part has its own tool. */
export type Fixing = 'bolt' | 'screw' | 'nail' | 'rub';
export const FIXING: Record<LowSlot | HighSlot, Fixing> = { wheels: 'bolt', bumper: 'bolt', stripe: 'rub', horn: 'screw', light: 'screw', flag: 'nail' };

/** The colour a truck has before anybody paints it: a stripe in it would not show. */
const OWN_COLOUR: Record<TruckKind, DyeColor> = { dump: 'yellow', fire: 'red', tow: 'aqua' };
export const bodyColour = (kind: TruckKind, build: Partial<TruckBuild>): DyeColor => build.body?.fabric.color ?? OWN_COLOUR[kind] ?? 'yellow';

const BRIGHT: readonly DyeColor[] = ['red', 'orange', 'yellow', 'green', 'aqua', 'blue', 'purple', 'pink'];
const PATTERNS: readonly PatternKind[] = ['stripes', 'dots', 'stars', 'checks', 'zigzag', 'waves'];
/** What parts and paints are made of. */
export interface TruckCloth {
  colours: readonly DyeColor[];
  patterns: readonly PatternKind[];
}
export const FIRST_CLOTH: TruckCloth = { colours: BRIGHT, patterns: PATTERNS };
/** The same, and whatever else is on the shelves by now. */
export const truckCloth = (colours: readonly DyeColor[], patterns: readonly PatternKind[]): TruckCloth => ({
  colours: [...new Set([...BRIGHT, ...colours.filter((c) => c === 'gold' || c === 'silver')])],
  patterns: [...new Set([...PATTERNS, ...patterns.filter((p) => p !== 'plain')])],
});

/** The road for the test drive, and how high the truck rides over it, from start to end. */
export type TestRoad = 'bump' | 'puddle' | 'bridge' | 'hill' | 'bumps';
export const ROAD_SHELF = shelf<TestRoad>('test-road', [{ id: 'bump' }, { id: 'puddle' }, { id: 'bridge' }, { id: 'hill', level: 4, trips: 5 }, { id: 'bumps', level: 5, trips: 7 }]);
export const ROAD_RIDE: Record<TestRoad, readonly number[]> = { bump: [0, 0, 12, 0, 0], puddle: [0, 0, -2, 0, 0], bridge: [0, 10, 20, 10, 0], hill: [0, 14, 26, 14, 0], bumps: [0, 9, 0, 9, 0] };

/** Slots with room for a pattern. */
const ROOMY: readonly TruckSlot[] = ['stripe', 'flag', 'wheels', 'body'];

const accentFor = (c: DyeColor, rng: Rng): DyeColor => rng.pick((['white', 'yellow', 'purple'] as const).filter((a) => a !== c));

/** Three parts for one slot: no two alike in shape or colour, and never just what is on the truck already. */
export function offerParts(slot: LowSlot | HighSlot, kind: TruckKind, build: Partial<TruckBuild>, rng: Rng, from: TruckCloth = FIRST_CLOTH): Piece[] {
  const body = bodyColour(kind, build);
  const now = build[slot];
  const styles = rng.sample<string>(TRUCK_STYLES[slot], 3);
  const colours = rng.sample(from.colours.filter((c) => (slot !== 'stripe' || c !== body) && c !== now?.fabric.color), 3);
  return styles.map((style, i) => {
    const color = colours[i];
    const pattern = ROOMY.includes(slot) && i > 0 ? rng.pick(from.patterns) : 'plain';
    return piece(style, fabric(color, { pattern, accent: accentFor(color, rng) }));
  });
}

/** Three paints: one plain, two with a pattern. */
export function offerPaints(kind: TruckKind, build: Partial<TruckBuild>, rng: Rng, from: TruckCloth = FIRST_CLOTH): Fabric[] {
  const now = bodyColour(kind, build);
  return rng.sample(from.colours.filter((c) => c !== now), 3).map((color, i) => fabric(color, { pattern: i === 0 ? 'plain' : rng.pick(from.patterns), accent: accentFor(color, rng) }));
}

/** A stripe the colour of the body would vanish: it turns white (or yellow on white) and keeps its shape. */
export function keepStripeVisible(kind: TruckKind, build: TruckBuild): TruckBuild {
  const s = build.stripe;
  if (!s || s.fabric.color !== bodyColour(kind, build)) return build;
  const color: DyeColor = s.fabric.color === 'white' ? 'yellow' : 'white';
  return { ...build, stripe: { ...s, fabric: { ...s.fabric, color, accent: s.fabric.color } } };
}

export interface ShopPlan {
  low: LowSlot;
  high: HighSlot;
  /** Turns (or taps) for each fixing. */
  turns: number;
}
export function planShop(level: number, low: LowSlot, high: HighSlot): ShopPlan {
  const lv = Math.min(3, Math.max(1, Math.round(level) || 1));
  return { low, high, turns: 3 };
}

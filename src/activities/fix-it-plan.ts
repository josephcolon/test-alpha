/**
 * The fix-it shop, planning only (no DOM): who comes in, what is wrong, which
 * tools and parts lie ready, and what the player's own truck keeps.
 * Drawn by draw-fix-it.ts, played by defs/fix-it-wheel.ts and defs/fix-it-panel.ts.
 */
import { fabric, piece, TRUCK_STYLES } from '../core/creations';
import type { Rng } from '../core/rng';
import type { DyeColor, Piece, TruckBuild, TruckSlot } from '../core/types';

export type Level = 1 | 2 | 3;
export type Visitor = 'truck' | 'digger' | 'bus' | 'tractor' | 'train' | 'cart';

export const WHEEL_JOBS = ['change', 'flat', 'wobbly', 'rods', 'spokes'] as const;
export type WheelJob = (typeof WHEEL_JOBS)[number];
export const PANEL_JOBS = ['gears', 'engine', 'light', 'bumper'] as const;
export type PanelJob = (typeof PANEL_JOBS)[number];

/** Who may come in with what. The cart belongs to the teammate. */
export const VISITORS: Record<WheelJob | PanelJob, readonly Visitor[]> = {
  change: ['truck', 'digger', 'bus'],
  flat: ['bus', 'tractor', 'truck'],
  wobbly: ['tractor', 'digger', 'truck'],
  rods: ['train'],
  spokes: ['cart'],
  gears: ['digger', 'train', 'cart'],
  engine: ['tractor', 'bus', 'truck'],
  light: ['cart', 'truck', 'train'],
  bumper: ['truck', 'bus', 'digger'],
};

/** Visitors are remembered next to the jobs (`ctx.draw`), under names of their own. */
export const visitorKey = (v: Visitor): string => `v.${v}`;
/** The visitors mended lately, oldest first, read back from the remembered draws. */
export function lately(recent: readonly string[] | undefined, max = 3): Visitor[] {
  const known = new Set<string>(Object.values(VISITORS).flat());
  const seen: Visitor[] = [];
  for (const r of recent ?? []) {
    const v = r.startsWith('v.') ? r.slice(2) : '';
    if (known.has(v)) seen.push(v as Visitor);
  }
  return seen.slice(-max);
}

/* ---------- One right part among a few ---------- */

export interface Option<T extends string> {
  key: T;
  correct: boolean;
}
/** The answer and `count - 1` others from `pool`, shuffled. */
export function optionsFor<T extends string>(answer: T, pool: readonly T[], count: number, rng: Rng): Option<T>[] {
  const others = rng.sample(pool.filter((p) => p !== answer), count - 1);
  return rng.shuffle([answer, ...others]).map((key) => ({ key, correct: key === answer }));
}
/** Two choices for beginners, then three. */
export const choicesAt = (level: Level): number => (level === 1 ? 2 : 3);

/* ---------- Tools ---------- */

export type Tool = 'spanner' | 'driver' | 'hammer' | 'pump' | 'brush';
/** What turns this fastener? Beginners choose between very different tools; later the look-alike job is on the tray too. */
export function planTools(need: 'spanner' | 'driver', level: Level, rng: Rng): Option<Tool>[] {
  const twin: Tool = need === 'spanner' ? 'driver' : 'spanner';
  const plain: Tool[] = ['hammer', 'pump', 'brush'];
  if (level === 1) return optionsFor<Tool>(need, plain, 2, rng);
  const others: Tool[] = [twin, rng.pick(plain)];
  return rng.shuffle([need, ...others]).map((key) => ({ key, correct: key === need }));
}

/* ---------- Wheels ---------- */

export type Shape = 'circle' | 'square' | 'triangle' | 'star' | 'heart';
export const SHAPES: readonly Shape[] = ['circle', 'square', 'triangle', 'star', 'heart'];
/** Bolt holes a wheel can have. */
export type Holes = 2 | 3 | 4;
export type WheelKey = `${Shape}-${Holes}`;
export const wheelKey = (s: Shape, h: Holes): WheelKey => `${s}-${h}`;
export const readWheel = (k: WheelKey): { shape: Shape; holes: Holes } => {
  const [shape, holes] = k.split('-');
  return { shape: shape as Shape, holes: Number(holes) as Holes };
};

/** This week's shapes come first; there are always enough to choose from. */
export function shapesFrom(known: readonly string[]): Shape[] {
  const own = SHAPES.filter((s) => known.includes(s));
  return [...own, ...SHAPES.filter((s) => !own.includes(s))];
}

export interface WheelPlan {
  shape: Shape;
  holes: Holes;
  options: Option<WheelKey>[];
}
/**
 * The new wheel must fit the middle of the axle, and at the top level also
 * the number of bolts: one of the others has the right middle and a hole too
 * few or too many.
 */
export function planWheel(known: readonly string[], level: Level, rng: Rng): WheelPlan {
  const shapes = shapesFrom(known).slice(0, 4);
  const shape = rng.pick(shapes);
  const holes: Holes = level === 1 ? 3 : level === 2 ? rng.pick([3, 4] as const) : 4;
  const answer = wheelKey(shape, holes);
  const others = rng.sample(shapes.filter((s) => s !== shape), 2).map((s) => wheelKey(s, holes));
  const near = wheelKey(shape, holes === 4 ? 3 : 2);
  const wrong = level === 1 ? others.slice(0, 1) : level === 2 ? others : [near, others[0]];
  return { shape, holes, options: rng.shuffle([answer, ...wrong]).map((key) => ({ key, correct: key === answer })) };
}

export type RodKey = `${Shape}-${Shape}`;
export interface RodPlan {
  ends: [Shape, Shape];
  options: Option<RodKey>[];
}
/** A rod with an end for each wheel. At the top level the two ends differ, and one of the others has them the wrong way round. */
export function planRod(known: readonly string[], level: Level, rng: Rng): RodPlan {
  const [a, b, c] = rng.shuffle(shapesFrom(known).slice(0, 4));
  const key = (x: Shape, y: Shape): RodKey => `${x}-${y}`;
  const ends: [Shape, Shape] = level === 3 ? [a, b] : [a, a];
  const wrong = level === 1 ? [key(b, b)] : level === 2 ? [key(b, b), key(c, c)] : [key(b, a), key(a, a)];
  const answer = key(...ends);
  return { ends, options: rng.shuffle([answer, ...wrong]).map((k) => ({ key: k, correct: k === answer })) };
}

/** The hole in a flat tyre, and the patches on the tray. */
export function planPatch(known: readonly string[], level: Level, rng: Rng): { shape: Shape; options: Option<Shape>[] } {
  const shapes = shapesFrom(known).slice(0, 4);
  const shape = rng.pick(shapes);
  return { shape, options: optionsFor(shape, shapes, choicesAt(level), rng) };
}

export const SPOKE_COLORS: readonly DyeColor[] = ['pink', 'yellow', 'aqua', 'purple'];

/* ---------- Under the lid ---------- */

export type GearKey = 'large' | 'middle' | 'small' | 'between';
export const GEAR_R: Record<GearKey, number> = { large: 52, middle: 36, small: 22, between: 44 };
export const GEAR_TEETH: Record<GearKey, number> = { large: 14, middle: 10, small: 6, between: 12 };
/** Which places are empty, in the order they are filled, and what lies on the tray. */
export function planGears(level: Level, rng: Rng): { places: GearKey[]; tray: GearKey[] } {
  const places: GearKey[] = level === 1 ? ['large', 'middle'] : ['large', 'middle', 'small'];
  return { places, tray: rng.shuffle(level === 3 ? [...places, 'between'] : places) };
}

export type EnginePart = 'battery' | 'tank' | 'fan' | 'pipe';
export const ENGINE_PARTS: readonly EnginePart[] = ['battery', 'tank', 'fan', 'pipe'];
export function planEngine(level: Level, rng: Rng): { places: EnginePart[]; tray: EnginePart[] } {
  const mixed = rng.shuffle(ENGINE_PARTS);
  const places = mixed.slice(0, level === 1 ? 2 : 3);
  return { places, tray: rng.shuffle(level === 3 ? mixed : places) };
}

export type Bulb = 'circle' | 'star' | 'heart' | 'square';
export const BULBS: readonly Bulb[] = ['circle', 'star', 'heart', 'square'];
export function planBulb(level: Level, rng: Rng): { bulb: Bulb; options: Option<Bulb>[] } {
  const bulb = rng.pick(BULBS);
  return { bulb, options: optionsFor(bulb, BULBS, choicesAt(level), rng) };
}

/** Screws round a lid, and quarter turns each: about the same work at every level, with more to count. */
export const LID_SCREWS: Record<Level, number> = { 1: 2, 2: 3, 3: 4 };
export const TURNS: Record<Level, number> = { 1: 3, 2: 3, 3: 2 };

/* ---------- What the player's own truck keeps ---------- */

/** The part that goes with a repair, when its place on the truck is still free. */
const OWN_PART: Partial<Record<WheelJob | PanelJob, TruckSlot>> = { change: 'wheels', flat: 'wheels', wobbly: 'wheels', engine: 'horn', light: 'light', bumper: 'bumper' };
const EXTRAS: readonly TruckSlot[] = ['horn', 'light', 'flag', 'bumper', 'wheels', 'stripe'];
const COLORS: readonly DyeColor[] = ['red', 'orange', 'yellow', 'green', 'aqua', 'blue', 'purple', 'pink'];

export interface Reward {
  slot: TruckSlot;
  piece: Piece;
}
/**
 * A new part for the truck, always in a free place: what a child has fitted
 * or painted before is never replaced. Null when the truck has everything.
 */
export function planReward(job: WheelJob | PanelJob, truck: TruckBuild, rng: Rng): Reward | null {
  const own = OWN_PART[job];
  const free = EXTRAS.filter((s) => !truck[s]);
  const slot = own && !truck[own] ? own : free.length ? rng.pick(free) : null;
  if (!slot) return null;
  const body = truck.body?.fabric.color;
  const color = rng.pick(COLORS.filter((c) => c !== body));
  return { slot, piece: piece(rng.pick(TRUCK_STYLES[slot] as readonly string[]), fabric(color, { accent: color === 'yellow' ? 'red' : 'yellow' })) };
}

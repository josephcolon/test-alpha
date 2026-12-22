/**
 * What happens in player two's little projects: which cargo, which letters,
 * which shapes, which dirt. Pure (no DOM): the curriculum, the level and the
 * rng in, a plan out. The defs draw it.
 */
import type { Rng } from '../core/rng';
import type { Curriculum, DyeColor } from '../core/types';

const clampLevel = (level: number): 1 | 2 | 3 => Math.min(3, Math.max(1, Math.round(level) || 1)) as 1 | 2 | 3;

/* ---------- Load the truck: a delivery ---------- */

export type FriendKind = 'rabbit' | 'bear' | 'sheep' | 'pig' | 'hen' | 'cat' | 'frog';
export type Cargo = 'carrots' | 'hay' | 'parcels' | 'melons' | 'flowers' | 'crates';
export const FRIENDS: readonly FriendKind[] = ['rabbit', 'bear', 'sheep', 'pig', 'hen', 'cat', 'frog'];
export const CARGOES: readonly Cargo[] = ['carrots', 'hay', 'parcels', 'melons', 'flowers', 'crates'];
const FOR: Record<Cargo, FriendKind> = { carrots: 'rabbit', hay: 'sheep', parcels: 'bear', melons: 'pig', flowers: 'hen', crates: 'cat' };

/** The dock holds this many, so that it stays clear of the step pictures. */
export const DOCK_MAX = 5;

export interface Delivery {
  cargo: Cargo;
  /** How many go on the truck. */
  need: number;
  /** How many wait on the dock: at least `need`. */
  onDock: number;
  /** Who gets how many. Level 3 shares the load between two friends. */
  drops: Array<{ friend: FriendKind; count: number }>;
}

export function planDelivery(c: Curriculum, level: number, rng: Rng, cargo: Cargo): Delivery {
  const lvl = clampLevel(level);
  const max = Math.max(1, Math.min(DOCK_MAX, Math.round(c.playerTwo.countMax) || 5));
  const [lo, hi] = lvl === 1 ? [2, 3] : lvl === 2 ? [3, 4] : [4, 5];
  const need = Math.min(max, rng.int(Math.min(lo, max), Math.min(hi, max)));
  const onDock = Math.min(DOCK_MAX, need + rng.int(0, 2));
  const first = FOR[cargo];
  if (lvl < 3 || need < 2) return { cargo, need, onDock, drops: [{ friend: first, count: need }] };
  const a = rng.int(1, need - 1);
  const second = rng.pick(FRIENDS.filter((f) => f !== first));
  return { cargo, need, onDock, drops: [{ friend: first, count: a }, { friend: second, count: need - a }] };
}

/* ---------- Color garage: one car after another ---------- */

export type CarKind = 'car' | 'van' | 'bus';
export const CAR_KINDS: readonly CarKind[] = ['car', 'van', 'bus'];
/** The paints in the pots. Any two of them make a new colour. */
export const POTS: readonly DyeColor[] = ['red', 'yellow', 'blue'];

/** The order the cars come home in, and what each one is: never the same kind twice running. */
export function planArrivals<T>(doors: readonly T[], rng: Rng): Array<{ color: T; kind: CarKind }> {
  const kinds = rng.shuffle(CAR_KINDS);
  return rng.shuffle(doors).map((color, i) => ({ color, kind: kinds[i % kinds.length] }));
}

/* ---------- Find your name: building it ---------- */

/** Letters laid out at once: four tiles fill the space between the corner portraits. */
export const TILES_MAX = 4;
/** Capitals that stand well apart from each other. */
const DECOYS = [...'AEHKMSTXZ'];

export interface LetterRound {
  /** Places in the name filled by this tray, left to right. */
  slots: number[];
  /**
   * The tiles. At level 1 there is one for every place and each knows its own;
   * above that there is one of each letter and the places are filled in order.
   */
  tiles: string[];
}

/** The name in trays of up to four letters. Level 2 and up add letters that are not in the name. */
export function planLetters(name: string, level: number, rng: Rng): LetterRound[] {
  const lvl = clampLevel(level);
  const letters = [...name];
  const rounds: LetterRound[] = [];
  for (let i = 0; i < letters.length; i += TILES_MAX) {
    const slots = letters.slice(i, i + TILES_MAX).map((_, k) => i + k);
    if (lvl === 1) {
      rounds.push({ slots, tiles: rng.shuffle(slots.map((s) => letters[s])) });
      continue;
    }
    const own = [...new Set(slots.map((s) => letters[s]))];
    const spare = rng.shuffle(DECOYS.filter((d) => !letters.includes(d)));
    const size = Math.min(TILES_MAX, Math.max(own.length, lvl === 2 ? 3 : 4));
    rounds.push({ slots, tiles: rng.shuffle([...own, ...spare.slice(0, size - own.length)]) });
  }
  return rounds;
}

/* ---------- Fix the truck: a puzzle of shapes ---------- */

export type BlockShape = 'circle' | 'square' | 'triangle' | 'rectangle';
export const BLOCK_SHAPES: readonly BlockShape[] = ['circle', 'square', 'triangle', 'rectangle'];

/** One block of a toy vehicle, by its middle. */
export interface Block {
  shape: BlockShape;
  x: number;
  y: number;
  w: number;
  h: number;
  /** The point is at the bottom. */
  down?: boolean;
  /** The one with the eyes. */
  face?: boolean;
}
export interface ToyVehicle {
  /** Back to front. */
  blocks: Block[];
  wheels: Array<{ x: number; r: number }>;
  /** Where the nails go, on the plank. */
  nails: number[];
}

export type VehicleId = 'lorry' | 'camper' | 'train' | 'icevan' | 'digger';
export const VEHICLE_IDS: readonly VehicleId[] = ['lorry', 'camper', 'train', 'icevan', 'digger'];

/** Toy box units: 300 x 150, everything on a plank at y 108..124, wheels standing on y = 148. */
export const TOY = { w: 300, h: 150, plankY: 108, plankH: 16, ground: 148 } as const;

export const VEHICLES: Record<VehicleId, ToyVehicle> = {
  lorry: {
    blocks: [
      { shape: 'triangle', x: 226, y: 34, w: 56, h: 30 },
      { shape: 'rectangle', x: 98, y: 75, w: 132, h: 66 },
      { shape: 'square', x: 226, y: 79, w: 60, h: 60, face: true },
      { shape: 'circle', x: 98, y: 75, w: 38, h: 38 },
      { shape: 'square', x: 60, y: 27, w: 30, h: 30 },
    ],
    wheels: [{ x: 62, r: 20 }, { x: 134, r: 20 }, { x: 234, r: 20 }],
    nails: [30, 270],
  },
  camper: {
    blocks: [
      { shape: 'triangle', x: 108, y: 24, w: 122, h: 38 },
      { shape: 'square', x: 108, y: 75, w: 66, h: 66 },
      { shape: 'circle', x: 108, y: 71, w: 34, h: 34 },
      { shape: 'rectangle', x: 176, y: 90, w: 62, h: 36 },
      { shape: 'square', x: 234, y: 82, w: 52, h: 52, face: true },
    ],
    wheels: [{ x: 76, r: 20 }, { x: 226, r: 20 }],
    nails: [30, 270],
  },
  train: {
    blocks: [
      { shape: 'triangle', x: 84, y: 25, w: 104, h: 34 },
      { shape: 'square', x: 84, y: 74, w: 68, h: 68 },
      { shape: 'rectangle', x: 172, y: 82, w: 104, h: 50 },
      { shape: 'square', x: 188, y: 43, w: 28, h: 28 },
      { shape: 'circle', x: 238, y: 80, w: 56, h: 56, face: true },
    ],
    wheels: [{ x: 78, r: 26 }, { x: 156, r: 18 }, { x: 226, r: 18 }],
    nails: [30, 270],
  },
  icevan: {
    blocks: [
      { shape: 'circle', x: 92, y: 14, w: 36, h: 36 },
      { shape: 'triangle', x: 92, y: 32, w: 40, h: 34, down: true },
      { shape: 'rectangle', x: 108, y: 78, w: 146, h: 60 },
      { shape: 'square', x: 226, y: 82, w: 54, h: 54, face: true },
      { shape: 'square', x: 142, y: 76, w: 34, h: 34 },
    ],
    wheels: [{ x: 72, r: 20 }, { x: 226, r: 20 }],
    nails: [30, 270],
  },
  digger: {
    blocks: [
      { shape: 'rectangle', x: 206, y: 50, w: 108, h: 26 },
      { shape: 'triangle', x: 254, y: 78, w: 52, h: 42, down: true },
      { shape: 'circle', x: 62, y: 86, w: 44, h: 44 },
      { shape: 'square', x: 126, y: 71, w: 74, h: 74, face: true },
      { shape: 'square', x: 186, y: 92, w: 32, h: 32 },
    ],
    wheels: [{ x: 66, r: 24 }, { x: 186, r: 24 }],
    nails: [30, 270],
  },
};

/** The curriculum's shapes that can be drawn, in its order, no repeats (the usual three when there are none). */
export function blockShapes(c: Curriculum): BlockShape[] {
  const out: BlockShape[] = [];
  for (const raw of c.playerTwo.shapes ?? []) {
    const s = String(raw).trim().toLowerCase() as BlockShape;
    if (BLOCK_SHAPES.includes(s) && !out.includes(s)) out.push(s);
  }
  return out.length ? out : ['circle', 'square', 'triangle'];
}

export interface PuzzlePiece {
  shape: BlockShape;
  w: number;
  h: number;
  down?: boolean;
  /** Which block of the vehicle it is; null for the one that belongs nowhere. */
  block: number | null;
}
export interface Puzzle {
  vehicle: VehicleId;
  /** The empty places, in the order they are asked for (block numbers). */
  holes: number[];
  /** Everything that comes onto the tray, in order. At most four lie there at once. */
  pieces: PuzzlePiece[];
}

/** Two pieces a small child could not tell apart must never lie on the tray together. */
export const looksLike = (a: { shape: BlockShape; w: number }, b: { shape: BlockShape; w: number }): boolean =>
  a.shape === b.shape && Math.max(a.w, b.w) / Math.min(a.w, b.w) < 1.3;

/**
 * Level 1: three places, three different shapes. Level 2: four places; two may
 * be one shape in two sizes. Level 3: the same, and a piece in the wrong size
 * that belongs nowhere. A small curriculum simply leaves fewer places empty.
 */
export function planPuzzle(c: Curriculum, level: number, rng: Rng, vehicle: VehicleId): Puzzle {
  const lvl = clampLevel(level);
  const allowed = blockShapes(c);
  const v = VEHICLES[vehicle];
  const order = rng.shuffle(v.blocks.map((_, i) => i).filter((i) => allowed.includes(v.blocks[i].shape)));
  const holes: number[] = [];
  const want = lvl === 1 ? 3 : 4;
  const take = (ok: (b: Block) => boolean): void => {
    for (const i of order) if (holes.length < want && !holes.includes(i) && ok(v.blocks[i])) holes.push(i);
  };
  const newShape = (b: Block): boolean => holes.every((h) => v.blocks[h].shape !== b.shape);
  take(newShape);
  if (lvl > 1) take((b) => holes.every((h) => !looksLike(v.blocks[h], b)));
  // Built from the ground up, big ones before the little ones on them.
  const foot = (i: number): number => v.blocks[i].y + v.blocks[i].h / 2;
  holes.sort((a, b) => foot(b) - foot(a) || v.blocks[b].w * v.blocks[b].h - v.blocks[a].w * v.blocks[a].h);
  const pieces: PuzzlePiece[] = rng.shuffle(holes).map((i) => {
    const { shape, w, h, down } = v.blocks[i];
    return { shape, w, h, down, block: i };
  });
  // One that fits nowhere: a clearly bigger or smaller one of a shape that is asked for.
  if (lvl === 3 || pieces.length < 2) {
    const spare = rng.shuffle(pieces).flatMap((p) => [0.56, 1.6].map((k) => ({ shape: p.shape, w: p.w * k, h: p.h * k, down: p.down, block: null })));
    const good = spare.find((s) => s.w <= 100 && s.w >= 20 && pieces.every((p) => !looksLike(p, s)));
    if (good) pieces.push(good);
  }
  return { vehicle, holes, pieces };
}

/* ---------- Dump it: the hill and what goes on it ---------- */

export type HillForm = 'round' | 'twin' | 'mountain' | 'castle';
export const HILL_FORMS: readonly HillForm[] = ['round', 'twin', 'mountain', 'castle'];
export type Topper = 'flag' | 'tree' | 'flower' | 'windmill' | 'lantern' | 'house' | 'duck' | 'balloon';
export const TOPPERS: readonly Topper[] = ['flag', 'tree', 'flower', 'windmill', 'lantern', 'house', 'duck', 'balloon'];

/** How many things stand on the hill, and how many there are to pick from. */
export const TOPPER_PLACES = 3;
export const planToppers = (rng: Rng): Topper[] => rng.shuffle(TOPPERS).slice(0, TOPPER_PLACES + 1);
/** Scoops until the truck is full. */
export const scoopsFor = (level: number): number => 2 + clampLevel(level);

/* ---------- Car wash ---------- */

export type Dirt = 'mud' | 'dust' | 'paint';
export const DIRTS: readonly Dirt[] = ['mud', 'dust', 'paint'];
export type DryWith = 'cloth' | 'fan';

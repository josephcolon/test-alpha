/**
 * What happens in player two's little projects: which cargo, which letters,
 * which shapes, which dirt. Pure (no DOM): the curriculum, the level and the
 * rng in, a plan out. The defs draw it.
 */
import type { Rng } from '../core/rng';
import { shelf } from '../core/supplies';
import type { Curriculum, DyeColor } from '../core/types';

const clampLevel = (level: number): 1 | 2 | 3 => Math.min(3, Math.max(1, Math.round(level) || 1)) as 1 | 2 | 3;

/* ---------- Load the truck: a delivery ---------- */

export type FriendKind = 'rabbit' | 'bear' | 'sheep' | 'pig' | 'hen' | 'cat' | 'frog' | 'panda' | 'mouse' | 'fox';
export type Cargo = 'carrots' | 'hay' | 'parcels' | 'melons' | 'flowers' | 'crates' | 'apples' | 'books' | 'pumpkins' | 'honey' | 'lamps' | 'balls';
export const FRIENDS: readonly FriendKind[] = ['rabbit', 'bear', 'sheep', 'pig', 'hen', 'cat', 'frog', 'panda', 'mouse', 'fox'];
export const CARGO_SHELF = shelf<Cargo>('cargo', [
  { id: 'carrots' }, { id: 'hay' }, { id: 'parcels' }, { id: 'melons' }, { id: 'flowers' }, { id: 'crates' },
  { id: 'apples', level: 2, trips: 1 }, { id: 'books', level: 2, trips: 2 }, { id: 'pumpkins', level: 3, trips: 3 }, { id: 'honey', level: 4, trips: 5 }, { id: 'lamps', level: 4, trips: 6 }, { id: 'balls', level: 5, trips: 8 },
]);
export const CARGOES: readonly Cargo[] = CARGO_SHELF.items.map((c) => c.id);
const FOR: Record<Cargo, FriendKind> = { carrots: 'rabbit', hay: 'sheep', parcels: 'bear', melons: 'pig', flowers: 'hen', crates: 'cat', apples: 'fox', books: 'mouse', pumpkins: 'frog', honey: 'bear', lamps: 'cat', balls: 'panda' };
/** What holds the load on the trailer. */
export type Cover = 'strap' | 'net' | 'sheet';
export const COVER_SHELF = shelf<Cover>('cover', [{ id: 'strap' }, { id: 'net', level: 2, trips: 3 }, { id: 'sheet', level: 4, trips: 5 }]);

/** The dock holds this many, so that it stays clear of the step pictures. */
export const DOCK_MAX = 5;

export interface Delivery {
  cargo: Cargo;
  /** How many go on the truck. */
  need: number;
  /** How many wait on the dock: at least `need`. */
  onDock: number;
  /** Who gets how many, and of what. Level 3 shares one load between two friends; from level 4 every friend has asked for something else. */
  drops: Array<{ friend: FriendKind; count: number; cargo: Cargo }>;
  /** What waits on the dock, one lot after another (never more than DOCK_MAX at once). */
  lots: Cargo[][];
}

export function planDelivery(c: Curriculum, level: number, rng: Rng, cargo: Cargo, known: readonly Cargo[] = CARGOES): Delivery {
  const lvl = clampLevel(level);
  if (level >= 4) return planBigDelivery(c, level, rng, cargo, known);
  const max = Math.max(1, Math.min(DOCK_MAX, Math.round(c.playerTwo.countMax) || 5));
  const [lo, hi] = lvl === 1 ? [2, 3] : lvl === 2 ? [3, 4] : [4, 5];
  const need = Math.min(max, rng.int(Math.min(lo, max), Math.min(hi, max)));
  const onDock = Math.min(DOCK_MAX, need + rng.int(0, 2));
  const first = FOR[cargo];
  const lots = [Array.from({ length: onDock }, () => cargo)];
  if (lvl < 3 || need < 2) return { cargo, need, onDock, lots, drops: [{ friend: first, count: need, cargo }] };
  const a = rng.int(1, need - 1);
  const second = rng.pick(FRIENDS.filter((f) => f !== first));
  return { cargo, need, onDock, lots, drops: [{ friend: first, count: a, cargo }, { friend: second, count: need - a, cargo }] };
}

/** The most that go on the trailer: two rows of four. */
export const LOAD_MAX = 8;
/** A round through the neighbourhood: two friends, or three, each waiting for something of their own. */
function planBigDelivery(c: Curriculum, level: number, rng: Rng, cargo: Cargo, known: readonly Cargo[]): Delivery {
  const max = Math.max(1, Math.min(LOAD_MAX, Math.round(c.playerTwo.countMax) || 5));
  const need = level === 4 ? Math.min(max, rng.int(5, 6)) : Math.min(max, rng.int(6, LOAD_MAX));
  const stops = Math.min(need, level === 4 ? 2 : 3);
  const cargoes: Cargo[] = [cargo];
  const others = rng.shuffle(known);
  // Another thing for everybody, and somebody else to bring it to.
  for (const k of others) if (cargoes.length < stops && !cargoes.includes(k) && cargoes.every((x) => FOR[x] !== FOR[k])) cargoes.push(k);
  const counts = cargoes.map(() => 1);
  // Shared out one by one, so nobody gets a mountain and somebody else a crumb.
  for (let left = need - counts.length; left > 0; left -= 1) {
    const open = counts.map((_, i) => i).filter((i) => counts[i] < Math.ceil(need / counts.length) + 1);
    counts[rng.pick(open)] += 1;
  }
  const drops = cargoes.map((k, i) => ({ friend: FOR[k], count: counts[i], cargo: k }));
  const all = rng.shuffle(drops.flatMap((d) => Array.from({ length: d.count }, () => d.cargo)));
  const half = all.length > DOCK_MAX ? Math.ceil(all.length / 2) : all.length;
  const lots = all.length > half ? [all.slice(0, half), all.slice(half)] : [all];
  return { cargo, need, onDock: half, drops, lots };
}

/* ---------- Color garage: one car after another ---------- */

export type CarKind = 'car' | 'van' | 'bus' | 'pickup' | 'camper' | 'racer' | 'tram';
export const CAR_SHELF = shelf<CarKind>('garage-car', [{ id: 'car' }, { id: 'van' }, { id: 'bus' }, { id: 'pickup', level: 2, trips: 1 }, { id: 'camper', level: 3, trips: 3 }, { id: 'racer', level: 4, trips: 5 }, { id: 'tram', level: 5, trips: 7 }]);
export const CAR_KINDS: readonly CarKind[] = CAR_SHELF.items.map((c) => c.id);
/** The paints in the pots. Any two of them make a new colour. */
export const POTS: readonly DyeColor[] = ['red', 'yellow', 'blue'];
/** From level 3 the pots may be softer ones; any two of these make a new colour as well. */
export const SOFT_POTS: readonly DyeColor[] = ['pink', 'yellow', 'blue'];
/** What a freshly painted car is decorated with. */
export type CarDeco = 'star' | 'heart' | 'flower' | 'stripe' | 'dots' | 'wave' | 'rainbow';
export const DECO_SHELF = shelf<CarDeco>('car-deco', [{ id: 'star' }, { id: 'heart' }, { id: 'flower' }, { id: 'stripe' }, { id: 'dots' }, { id: 'wave', level: 5, trips: 7 }, { id: 'rainbow', level: 5, trips: 9 }]);
/** Rounds of decorating: none for beginners. */
export const decoRounds = (level: number): number => Math.max(0, Math.min(2, Math.round(level) - 3));

/** The order the cars come home in, and what each one is: never the same kind twice running. */
export function planArrivals<T>(doors: readonly T[], rng: Rng, known: readonly CarKind[] = CAR_KINDS): Array<{ color: T; kind: CarKind }> {
  const kinds = rng.shuffle(known);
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

export type VehicleId = 'lorry' | 'camper' | 'train' | 'icevan' | 'digger' | 'bus' | 'crane' | 'castle' | 'ship';
export const VEHICLE_SHELF = shelf<VehicleId>('toy', [{ id: 'lorry' }, { id: 'camper' }, { id: 'train' }, { id: 'icevan' }, { id: 'digger' }, { id: 'bus', level: 2, trips: 2 }, { id: 'crane', level: 3, trips: 3 }, { id: 'castle', level: 4, trips: 5 }, { id: 'ship', level: 5, trips: 7 }]);
export const VEHICLE_IDS: readonly VehicleId[] = VEHICLE_SHELF.items.map((v) => v.id);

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
  bus: {
    blocks: [
      { shape: 'rectangle', x: 104, y: 79, w: 148, h: 58 },
      { shape: 'square', x: 220, y: 77, w: 62, h: 62, face: true },
      { shape: 'rectangle', x: 104, y: 37, w: 96, h: 24 },
      { shape: 'circle', x: 62, y: 76, w: 34, h: 34 },
      { shape: 'triangle', x: 220, y: 32, w: 60, h: 26 },
    ],
    wheels: [{ x: 58, r: 20 }, { x: 146, r: 20 }, { x: 232, r: 20 }],
    nails: [30, 270],
  },
  crane: {
    blocks: [
      { shape: 'rectangle', x: 192, y: 92, w: 130, h: 32 },
      { shape: 'square', x: 86, y: 73, w: 70, h: 70, face: true },
      { shape: 'rectangle', x: 176, y: 24, w: 84, h: 20 },
      { shape: 'triangle', x: 96, y: 21, w: 72, h: 32 },
      { shape: 'circle', x: 208, y: 54, w: 40, h: 40 },
    ],
    wheels: [{ x: 66, r: 22 }, { x: 150, r: 22 }, { x: 234, r: 22 }],
    nails: [30, 270],
  },
  castle: {
    blocks: [
      { shape: 'rectangle', x: 154, y: 84, w: 98, h: 48 },
      { shape: 'square', x: 226, y: 75, w: 66, h: 66, face: true },
      { shape: 'square', x: 80, y: 84, w: 48, h: 48 },
      { shape: 'triangle', x: 80, y: 42, w: 64, h: 34 },
      { shape: 'circle', x: 154, y: 42, w: 36, h: 36 },
    ],
    wheels: [{ x: 76, r: 24 }, { x: 226, r: 24 }],
    nails: [30, 270],
  },
  ship: {
    blocks: [
      { shape: 'rectangle', x: 128, y: 91, w: 150, h: 34 },
      { shape: 'triangle', x: 236, y: 89, w: 68, h: 38, down: true },
      { shape: 'triangle', x: 96, y: 39, w: 92, h: 66 },
      { shape: 'square', x: 178, y: 50, w: 48, h: 48, face: true },
      { shape: 'circle', x: 178, y: 13, w: 26, h: 26 },
    ],
    wheels: [{ x: 74, r: 20 }, { x: 150, r: 20 }, { x: 226, r: 20 }],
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
 * that belongs nowhere. Levels 4 and 5: every place whose piece can be told
 * from the others, so the toy is built from its bare plank. A small curriculum simply leaves fewer places empty.
 */
export function planPuzzle(c: Curriculum, level: number, rng: Rng, vehicle: VehicleId): Puzzle {
  const lvl = clampLevel(level);
  const allowed = blockShapes(c);
  const v = VEHICLES[vehicle];
  const order = rng.shuffle(v.blocks.map((_, i) => i).filter((i) => allowed.includes(v.blocks[i].shape)));
  const holes: number[] = [];
  const want = lvl === 1 ? 3 : level >= 4 ? 5 : 4;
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

export type HillForm = 'round' | 'twin' | 'mountain' | 'castle' | 'steps' | 'arch' | 'swirl';
export const HILL_SHELF = shelf<HillForm>('hill', [{ id: 'round' }, { id: 'twin' }, { id: 'mountain' }, { id: 'castle' }, { id: 'steps', level: 3, trips: 3 }, { id: 'arch', level: 4, trips: 5 }, { id: 'swirl', level: 5, trips: 7 }]);
export const HILL_FORMS: readonly HillForm[] = HILL_SHELF.items.map((h) => h.id);
export type Topper = 'flag' | 'tree' | 'flower' | 'windmill' | 'lantern' | 'house' | 'duck' | 'balloon' | 'kite' | 'snowman' | 'lighthouse' | 'rocket' | 'swing';
export const TOPPER_SHELF = shelf<Topper>('topper', [
  { id: 'flag' }, { id: 'tree' }, { id: 'flower' }, { id: 'windmill' }, { id: 'lantern' }, { id: 'house' }, { id: 'duck' }, { id: 'balloon' },
  { id: 'kite', level: 2, trips: 2 }, { id: 'snowman', level: 3, trips: 3 }, { id: 'swing', level: 3, trips: 4 }, { id: 'lighthouse', level: 4, trips: 5 }, { id: 'rocket', level: 5, trips: 7 },
]);
export const TOPPERS: readonly Topper[] = TOPPER_SHELF.items.map((t) => t.id);
/** What the truck brings. Each is kept as a dye, so the hill at home has its colour too. */
export type Earth = 'soil' | 'sand' | 'snow' | 'pebbles' | 'confetti';
export const EARTH_SHELF = shelf<Earth>('earth', [{ id: 'soil' }, { id: 'sand' }, { id: 'snow', level: 2, trips: 2 }, { id: 'pebbles', level: 3, trips: 4 }, { id: 'confetti', level: 5, trips: 6 }]);
export const EARTH_DYE: Record<Earth, DyeColor> = { soil: 'brown', sand: 'yellow', snow: 'white', pebbles: 'silver', confetti: 'pink' };
/** From level 4 something is sown on the hill and watered. */
export const BLOOM_DYES: readonly DyeColor[] = ['pink', 'yellow', 'purple', 'aqua', 'orange'];

/** How many things stand on the hill, and how many there are to pick from. */
export const TOPPER_PLACES = 3;
export const planToppers = (rng: Rng, known: readonly Topper[] = TOPPERS): Topper[] => rng.shuffle(known).slice(0, TOPPER_PLACES + 1);
/** Scoops until the truck is full. */
export const scoopsFor = (level: number): number => 2 + clampLevel(level);

/* ---------- Car wash ---------- */

export type Dirt = 'mud' | 'dust' | 'paint' | 'leaves' | 'jam' | 'glitter';
export const DIRT_SHELF = shelf<Dirt>('dirt', [{ id: 'mud' }, { id: 'dust' }, { id: 'paint' }, { id: 'leaves', level: 2, trips: 2 }, { id: 'jam', level: 3, trips: 4 }, { id: 'glitter', level: 5, trips: 6 }]);
export const DIRTS: readonly Dirt[] = DIRT_SHELF.items.map((d) => d.id);
export type DryWith = 'cloth' | 'fan' | 'sun';
export const DRY_SHELF = shelf<DryWith>('dry', [{ id: 'cloth' }, { id: 'fan' }, { id: 'sun', level: 3, trips: 3 }]);
/** What the foam is like: a plain heap, or a heap with stars, hearts or flowers in it. */
export type Foam = 'plain' | 'stars' | 'hearts' | 'flowers' | 'curls';
export const FOAM_SHELF = shelf<Foam>('foam', [{ id: 'plain' }, { id: 'stars', level: 2, trips: 1 }, { id: 'hearts', level: 3, trips: 2 }, { id: 'curls', level: 4, trips: 4 }, { id: 'flowers', level: 5, trips: 6 }]);

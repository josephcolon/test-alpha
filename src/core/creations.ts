/**
 * Creations: what the players make, kept from trip to trip. CONTRACT.
 *
 * Pure: the vocabulary every lane chooses from, the loader that turns any
 * saved value into a sound one, and the one function that merges new work in.
 * Drawing lives in src/art (fabrics.ts, wear.ts, truck-parts.ts).
 */
import type {
  CreationPatch,
  Creations,
  CrownKind,
  DyeColor,
  Fabric,
  FriendId,
  FriendLook,
  HomePiece,
  ManeColor,
  Outfit,
  OutfitSlot,
  PatternKind,
  Piece,
  Print,
  Stamp,
  StampShape,
  StickerKind,
  TextureKind,
  Trim,
  TrimKind,
  TruckBuild,
  TruckSlot,
  UnicornDecor,
} from './types';
import type { Rng } from './rng';

/* ---------- Vocabulary ---------- */

export const DYES: readonly DyeColor[] = [
  'red', 'orange', 'yellow', 'green', 'aqua', 'blue', 'purple', 'pink', 'white', 'brown', 'gold', 'silver',
];
export const PATTERNS: readonly PatternKind[] = [
  'plain', 'stripes', 'dots', 'stars', 'hearts', 'checks', 'waves', 'scales', 'flowers', 'zigzag',
];
export const TEXTURES: readonly TextureKind[] = ['cotton', 'velvet', 'satin', 'sparkle', 'knit', 'fluffy'];
export const TRIMS: readonly TrimKind[] = ['none', 'ribbon', 'lace', 'pompoms', 'stars', 'gems'];

/** The shapes each garment comes in. The first is the one an unknown style falls back to. */
export const OUTFIT_STYLES = {
  cape: ['cape', 'blanket', 'skirt'],
  saddle: ['saddle', 'cushion'],
  boots: ['boots', 'slippers'],
  neck: ['scarf', 'bow', 'necklace', 'shells'],
  hat: ['party', 'sunhat', 'beret', 'crown', 'bow', 'tiara'],
} as const satisfies Record<OutfitSlot, readonly string[]>;

/** The shapes each truck part comes in. */
export const TRUCK_STYLES = {
  body: ['paint'],
  stripe: ['band', 'double', 'wave', 'stars', 'flames'],
  wheels: ['spokes', 'chunky', 'star', 'flower'],
  bumper: ['bar', 'round', 'grille'],
  light: ['dome', 'bar', 'star'],
  horn: ['trumpet', 'twin', 'bell'],
  flag: ['pennant', 'square', 'swallow'],
} as const satisfies Record<TruckSlot, readonly string[]>;

export const STAMPS: readonly StampShape[] = ['star', 'heart', 'flower', 'moon', 'dot', 'leaf', 'drop', 'gem'];
export const FRIENDS: readonly FriendId[] = ['royal', 'garden', 'moon', 'sea'];
/** The gowns a storybook friend can wear (the same style for all three pieces, or mixed). */
export const GOWNS = ['ball', 'twirl', 'tiers', 'explorer'] as const;
export type Gown = (typeof GOWNS)[number];

export const OUTFIT_SLOTS = Object.keys(OUTFIT_STYLES) as OutfitSlot[];
export const TRUCK_SLOTS = Object.keys(TRUCK_STYLES) as TruckSlot[];

export const MAX_LOOKS = 6;
/** Gems in the row on one garment. */
export const MAX_GEMS = 6;
/** Room for the treehouse and for a handful of pieces from every game (a game reuses its own few ids). */
export const MAX_HOME_PIECES = 160;
/** Printed cloths kept (the newest). */
export const MAX_PRINTS = 4;
/** How many past jobs are remembered per activity. */
export const MAX_JOBS = 6;

const MANES: readonly ManeColor[] = [
  'pink', 'aqua', 'gold', 'violet', 'rainbow', 'red', 'orange', 'yellow', 'green', 'blue', 'purple', 'white', 'brown', 'silver',
];
const CROWNS: readonly CrownKind[] = ['gold', 'flowers', 'stars'];
const STICKERS: readonly StickerKind[] = ['heart', 'star', 'moon', 'flower'];

/* ---------- Making pieces ---------- */

export const fabric = (color: DyeColor, more: Partial<Omit<Fabric, 'color'>> = {}): Fabric => ({
  color,
  accent: more.accent ?? (color === 'white' ? 'pink' : 'white'),
  pattern: more.pattern ?? 'plain',
  texture: more.texture ?? 'cotton',
});
export const NO_TRIM: Trim = { kind: 'none', color: 'white' };
export const piece = (style: string, f: Fabric, trim: Trim = NO_TRIM): Piece => ({ style, fabric: f, trim });

/** A cheerful random cloth whose pattern shows against its colour. */
export function randomFabric(rng: Rng, from: { colors?: readonly DyeColor[]; patterns?: readonly PatternKind[]; textures?: readonly TextureKind[] } = {}): Fabric {
  const colors = from.colors?.length ? from.colors : DYES.slice(0, 8);
  const color = rng.pick(colors);
  const accents = (['white', 'yellow', 'pink', 'aqua', 'purple'] as const).filter((c) => c !== color);
  return { color, accent: rng.pick(accents), pattern: rng.pick(from.patterns ?? PATTERNS), texture: rng.pick(from.textures ?? TEXTURES) };
}

export const emptyOutfit = (): Outfit => ({ cape: null, saddle: null, boots: null, neck: null, hat: null });
export const emptyTruck = (): TruckBuild => ({
  body: null, stripe: null, wheels: null, bumper: null, light: null, horn: null, flag: null,
});
export const emptyCreations = (): Creations => ({
  wardrobe: { outfit: emptyOutfit(), looks: [], decor: { mane: null, crown: null, sticker: null }, prints: [], friends: {} },
  truck: emptyTruck(),
  home: { pieces: [] },
});

/* ---------- Loading: any value in, a sound value out ---------- */

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {});
const own = (o: Obj, k: string): unknown => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
const one = <T extends string>(v: unknown, list: readonly T[], fallback: T): T => (list.includes(v as T) ? (v as T) : fallback);
const oneOrNull = <T extends string>(v: unknown, list: readonly T[]): T | null => (list.includes(v as T) ? (v as T) : null);

function safePrint(v: unknown): Print | null {
  const o = obj(v);
  const unit = list(own(o, 'unit'))
    .slice(0, 4)
    .map((s): Stamp | null => {
      const shape = oneOrNull(own(obj(s), 'shape'), STAMPS);
      const color = oneOrNull(own(obj(s), 'color'), DYES);
      return shape && color ? { shape, color } : null;
    });
  if (unit.length === 0 || unit.includes(null)) return null;
  return { unit: unit as Stamp[], rows: one(own(o, 'rows'), ['straight', 'steps'] as const, 'straight') };
}
export function safeFabric(v: unknown): Fabric | null {
  const o = obj(v);
  // Without a known colour there is nothing to show; anything else falls back to the plainest choice.
  const color = oneOrNull(own(o, 'color'), DYES);
  if (!color) return null;
  const print = safePrint(own(o, 'print'));
  return {
    ...(print ? { print } : {}),
    color,
    accent: one(own(o, 'accent'), DYES, color === 'white' ? 'pink' : 'white'),
    pattern: one(own(o, 'pattern'), PATTERNS, 'plain'),
    texture: one(own(o, 'texture'), TEXTURES, 'cotton'),
  };
}
function safeTrim(v: unknown): Trim {
  const o = obj(v);
  return { kind: one(own(o, 'kind'), TRIMS, 'none'), color: one(own(o, 'color'), DYES, 'white') };
}
function safePiece(v: unknown, styles: readonly string[]): Piece | null {
  const o = obj(v);
  const f = safeFabric(own(o, 'fabric'));
  if (!f) return null;
  const gems = list(own(o, 'gems')).filter((g): g is DyeColor => DYES.includes(g as DyeColor)).slice(0, MAX_GEMS);
  const places = list(own(o, 'gemAt')).filter((p): p is [number, number] => Array.isArray(p) && p.length === 2 && p.every((v) => typeof v === 'number' && v >= 0 && v <= 120));
  return {
    style: one(own(o, 'style'), styles, styles[0]), fabric: f, trim: safeTrim(own(o, 'trim')),
    ...(gems.length ? { gems } : {}),
    ...(gems.length && places.length === gems.length ? { gemAt: places.map(([x, y]): [number, number] => [x, y]) } : {}),
  };
}
export function safeOutfit(v: unknown): Outfit {
  const out = emptyOutfit();
  for (const s of OUTFIT_SLOTS) out[s] = safePiece(own(obj(v), s), OUTFIT_STYLES[s]);
  return out;
}
export function safeTruck(v: unknown): TruckBuild {
  const out = emptyTruck();
  for (const s of TRUCK_SLOTS) out[s] = safePiece(own(obj(v), s), TRUCK_STYLES[s]);
  return out;
}
export function safeFriendLook(v: unknown): FriendLook | null {
  const o = obj(v);
  const bodice = safePiece(own(o, 'bodice'), GOWNS);
  const sleeves = safePiece(own(o, 'sleeves'), GOWNS);
  const skirt = safePiece(own(o, 'skirt'), GOWNS);
  return bodice && sleeves && skirt ? { bodice, sleeves, skirt, head: safeTrim(own(o, 'head')) } : null;
}
function safeFriends(v: unknown): Partial<Record<FriendId, FriendLook>> {
  const out: Partial<Record<FriendId, FriendLook>> = {};
  // In their own order: the one dressed last comes last.
  for (const id of Object.keys(obj(v)).filter((k): k is FriendId => FRIENDS.includes(k as FriendId))) {
    const look = safeFriendLook(own(obj(v), id));
    if (look) out[id] = look;
  }
  return out;
}
/** The newest few printed cloths, each once. */
const safePrints = (v: unknown): Fabric[] => {
  const all = list(v).map(safeFabric).filter((f): f is Fabric => f?.print !== undefined);
  return all.filter((f, i) => !all.slice(i + 1).some((g) => same(f, g))).slice(-MAX_PRINTS);
};
export function safeDecor(v: unknown): UnicornDecor {
  const o = obj(v);
  return { mane: oneOrNull(own(o, 'mane'), MANES), crown: oneOrNull(own(o, 'crown'), CROWNS), sticker: oneOrNull(own(o, 'sticker'), STICKERS) };
}
/** Home places and styles are named by the lane that draws them: short, plain ids. */
const HOME_ID = /^[a-z][a-z0-9.-]{0,39}$/i;
function safeHomePiece(v: unknown): HomePiece | null {
  const o = obj(v);
  const id = own(o, 'id');
  const style = own(o, 'style');
  const f = safeFabric(own(o, 'fabric'));
  if (typeof id !== 'string' || !HOME_ID.test(id) || typeof style !== 'string' || !HOME_ID.test(style) || !f) return null;
  return { id, style, fabric: f, trim: safeTrim(own(o, 'trim')), by: one(own(o, 'by'), ['p1', 'p2', 'both'] as const, 'both') };
}
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
/** One piece per place, the newest of each, at most MAX_HOME_PIECES. */
function placed(pieces: HomePiece[]): HomePiece[] {
  const byId = new Map<string, HomePiece>();
  // The newest work comes last, also when it replaces something: scenes with little room show the last few.
  for (const p of pieces) {
    byId.delete(p.id);
    byId.set(p.id, p);
  }
  return [...byId.values()].slice(-MAX_HOME_PIECES);
}
const isBare = (o: Outfit): boolean => OUTFIT_SLOTS.every((s) => o[s] === null);

/** Any saved value (an older save, a damaged one, nothing at all) -> sound creations. Never throws. */
export function safeCreations(v: unknown): Creations {
  const o = obj(v);
  const w = obj(own(o, 'wardrobe'));
  return {
    wardrobe: {
      outfit: safeOutfit(own(w, 'outfit')),
      looks: list(own(w, 'looks')).map(safeOutfit).filter((l) => !isBare(l)).slice(-MAX_LOOKS),
      decor: safeDecor(own(w, 'decor')),
      prints: safePrints(own(w, 'prints')),
      friends: safeFriends(own(w, 'friends')),
    },
    truck: safeTruck(own(o, 'truck')),
    home: { pieces: placed(list(own(obj(own(o, 'home')), 'pieces')).map(safeHomePiece).filter((p): p is HomePiece => p !== null)) },
  };
}

/** The remembered jobs, loaded the same careful way. */
export function safeJobs(v: unknown): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [id, jobs] of Object.entries(obj(v))) {
    const good = list(jobs).filter((j): j is string => typeof j === 'string');
    if (good.length) out[id] = good.slice(-MAX_JOBS);
  }
  return out;
}

/* ---------- Changing ---------- */

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** Put `more` into `all`, at the end. */
function newestLast<T extends object>(all: T, more: T): T {
  const rest = Object.entries(all).filter(([k]) => !Object.hasOwn(more, k));
  return { ...(Object.fromEntries(rest) as T), ...more };
}

/**
 * New work on top of what is already there. Applying the same patch twice
 * changes nothing the second time, so it may be saved the moment it is made
 * and again when the stop ends. Unsound parts of a patch are left out.
 */
export function applyCreations(c: Creations, patch: CreationPatch): Creations {
  const outfit = { ...c.wardrobe.outfit };
  for (const s of OUTFIT_SLOTS) {
    const p = patch.outfit?.[s];
    if (p === null) outfit[s] = null;
    else if (p) outfit[s] = safePiece(p, OUTFIT_STYLES[s]) ?? outfit[s];
  }
  let looks = c.wardrobe.looks;
  if (patch.saveLook && !isBare(outfit)) looks = [...looks.filter((l) => !same(l, outfit)), outfit].slice(-MAX_LOOKS);
  const truck = { ...c.truck };
  for (const s of TRUCK_SLOTS) {
    const p = patch.truck?.[s];
    if (p === null) truck[s] = null;
    else if (p) truck[s] = safePiece(p, TRUCK_STYLES[s]) ?? truck[s];
  }
  const added = (patch.home ?? []).map(safeHomePiece).filter((p): p is HomePiece => p !== null);
  return {
    wardrobe: {
      outfit,
      looks,
      decor: c.wardrobe.decor,
      prints: patch.prints?.length ? safePrints([...c.wardrobe.prints, ...patch.prints]) : c.wardrobe.prints,
      friends: patch.friends ? newestLast(c.wardrobe.friends, safeFriends(patch.friends)) : c.wardrobe.friends,
    },
    truck,
    home: { pieces: added.length ? placed([...c.home.pieces, ...added]) : c.home.pieces },
  };
}

/**
 * The mane, little crown and sticker chosen on a trip last too. A newly
 * chosen little crown takes the hat off, or it would never be seen.
 */
export function keepDecor(c: Creations, decor: UnicornDecor): Creations {
  const was = c.wardrobe.decor;
  const next = safeDecor({ mane: decor.mane ?? was.mane, crown: decor.crown ?? was.crown, sticker: decor.sticker ?? was.sticker });
  const crowned = next.crown !== null && next.crown !== was.crown;
  const outfit = crowned ? { ...c.wardrobe.outfit, hat: null } : c.wardrobe.outfit;
  return { ...c, wardrobe: { ...c.wardrobe, outfit, decor: next } };
}

/** Add the jobs an activity just drew to its short memory. */
export function rememberJobs(jobs: Record<string, string[]>, activityId: string, drawn: readonly string[]): Record<string, string[]> {
  if (drawn.length === 0) return jobs;
  return { ...jobs, [activityId]: [...(jobs[activityId] ?? []).filter((j) => !drawn.includes(j)), ...drawn].slice(-MAX_JOBS) };
}

/** Draw one job, never one of the last few while another is left: the one not seen for longest, ties by the seed. */
export function drawJob<T extends string>(all: readonly T[], recent: readonly string[], rng: Rng): T {
  const last = (j: T): number => recent.lastIndexOf(j);
  const fresh = all.filter((j) => last(j) < 0);
  if (fresh.length) return rng.pick(fresh);
  const oldest = Math.min(...all.map(last));
  return all.find((j) => last(j) === oldest) ?? all[0];
}

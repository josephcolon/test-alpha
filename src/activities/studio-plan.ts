/**
 * The dress studio (player one track): what each visit offers, and what a tap
 * does to a piece of clothing. Pure: no DOM, randomness only through the Rng
 * that is passed in. Used by outfit-studio, paint-mix and print-shop.
 */
import { fabric, OUTFIT_SLOTS, PATTERNS, piece, STAMPS, TEXTURES, TRIMS } from '../core/creations';
import type { Rng } from '../core/rng';
import { shelf } from '../core/supplies';
import type { DyeColor, Fabric, Outfit, OutfitSlot, PatternKind, Piece, Print, Stamp, StampShape, StickerKind, TextureKind, Trim, TrimKind } from '../core/types';

/** How many swatches lie on the table at once; the "more" button shows the next ones. */
export const VISIBLE = 4;
export const pageCount = (n: number): number => Math.max(1, Math.ceil(n / VISIBLE));
/** The items on a page. The last page is filled up from the first, so the table is never half empty. */
export function pageOf<T>(items: readonly T[], page: number): T[] {
  if (items.length <= VISIBLE) return [...items];
  return Array.from({ length: VISIBLE }, (_, i) => items[(page * VISIBLE + i) % items.length]);
}

/* =====================================================================
 * Outfit studio
 * ===================================================================== */

/** Whole outfits for the unicorn: which garment goes where. A part left out is taken off. */
export const UNICORN_SETS: Readonly<Record<string, Partial<Record<OutfitSlot, string>>>> = {
  parade: { cape: 'cape', neck: 'scarf', hat: 'party', boots: 'boots' },
  garden: { cape: 'skirt', neck: 'bow', hat: 'sunhat', boots: 'slippers' },
  cosy: { cape: 'blanket', neck: 'scarf', hat: 'beret', boots: 'boots' },
  royal: { cape: 'cape', neck: 'bow', hat: 'crown', boots: 'slippers' },
  dance: { cape: 'skirt', neck: 'scarf', hat: 'bow', boots: 'boots' },
  rider: { saddle: 'saddle', neck: 'bow', hat: 'beret', boots: 'boots' },
  picnic: { saddle: 'cushion', neck: 'scarf', hat: 'sunhat', boots: 'slippers' },
  seashore: { cape: 'skirt', neck: 'shells', hat: 'tiara', boots: 'slippers' },
  jewels: { cape: 'cape', neck: 'necklace', hat: 'tiara', boots: 'boots' },
  party: { cape: 'blanket', neck: 'necklace', hat: 'party', boots: 'slippers' },
  journey: { saddle: 'saddle', neck: 'shells', hat: 'sunhat', boots: 'boots' },
};
/** New shapes keep coming as the studio grows. */
export const SET_SHELF = shelf<string>('outfit-set', [
  { id: 'parade' }, { id: 'garden' }, { id: 'cosy' }, { id: 'royal' }, { id: 'dance' }, { id: 'rider' },
  { id: 'picnic', level: 2, trips: 2 }, { id: 'seashore', level: 3, trips: 3 }, { id: 'jewels', level: 4, trips: 5 }, { id: 'party', level: 4, trips: 6 }, { id: 'journey', level: 5, trips: 8 },
]);
/** The unicorn's parts in the studio. 'back' is the cape, the blanket, the skirt or the saddle. */
export const UNICORN_PARTS = ['hat', 'neck', 'back', 'boots'] as const;
export type UnicornPart = (typeof UNICORN_PARTS)[number];
/** The slot a part lives in for this outfit. */
export const slotOf = (part: UnicornPart, outfit: Outfit): OutfitSlot => (part !== 'back' ? part : outfit.saddle && !outfit.cape ? 'saddle' : 'cape');

/** Pale grey rather than cream: the unicorn is cream itself. */
const plainCloth = (): Fabric => fabric('silver');

/** An outfit cut out of plain cloth, waiting for paint. */
export function plainOutfit(set: string): Outfit {
  const styles = UNICORN_SETS[set] ?? UNICORN_SETS.parade;
  const out: Outfit = { cape: null, saddle: null, boots: null, neck: null, hat: null };
  for (const slot of OUTFIT_SLOTS) {
    const style = styles[slot];
    if (style) out[slot] = piece(style, plainCloth());
  }
  return out;
}

/** A saved look can be worn again when it has every part the studio works on. */
export const wearable = (look: Outfit | undefined): look is Outfit => !!look && UNICORN_PARTS.every((p) => look[slotOf(p, look)] !== null);

/** All the paints: bright ones first, in an order of the visit's own, the first four never close to each other. */
export function paintShelf(rng: Rng): DyeColor[] {
  const warm = rng.shuffle<DyeColor>(['red', 'orange', 'yellow', 'pink']);
  const cool = rng.shuffle<DyeColor>(['green', 'aqua', 'blue', 'purple']);
  const first = rng.shuffle([warm[0], cool[0], warm[1], cool[1]]);
  const second = rng.shuffle([warm[2], cool[2], warm[3], cool[3]]);
  return [...first, ...second, ...rng.shuffle<DyeColor>(['white', 'gold', 'silver', 'brown'])];
}

/** The colours a pattern goes through when the same one is dabbed on again. */
const ACCENTS: readonly DyeColor[] = ['white', 'yellow', 'pink', 'aqua', 'purple', 'red'];

export type ClothItem =
  | { kind: 'pattern'; pattern: PatternKind; accent: DyeColor }
  | { kind: 'texture'; texture: TextureKind }
  | { kind: 'print'; fabric: Fabric };

/** The cloth table: the players' own prints first (newest first), then patterns and surfaces in turn. */
export function clothShelf(rng: Rng, prints: readonly Fabric[]): ClothItem[] {
  const own = prints.filter((f) => f.print).slice(-2).reverse().map((f): ClothItem => ({ kind: 'print', fabric: f }));
  const patterns = rng.shuffle(PATTERNS.filter((p) => p !== 'plain')).map((pattern): ClothItem => ({ kind: 'pattern', pattern, accent: rng.pick(ACCENTS.slice(0, 5)) }));
  const textures = rng.shuffle(TEXTURES.filter((t) => t !== 'cotton')).map((texture): ClothItem => ({ kind: 'texture', texture }));
  const mixed: ClothItem[] = [];
  while (patterns.length || textures.length) {
    mixed.push(...patterns.splice(0, 2), ...textures.splice(0, 1));
  }
  return [...own, ...mixed];
}

export type TrimItem = { kind: 'trim'; trim: Trim } | { kind: 'sticker'; sticker: StickerKind };

/** Trims (each in a colour of the visit's own), and for the unicorn its stickers too. */
export function trimShelf(rng: Rng, unicorn: boolean): TrimItem[] {
  const colors = rng.shuffle<DyeColor>(['gold', 'pink', 'aqua', 'white', 'purple', 'yellow', 'red']);
  const trims = rng.shuffle(TRIMS.filter((t) => t !== 'none')).map((kind, i): TrimItem => ({ kind: 'trim', trim: { kind: kind as TrimKind, color: colors[i] } }));
  const stickers = rng.shuffle<StickerKind>(['heart', 'star', 'moon', 'flower']).map((sticker): TrimItem => ({ kind: 'sticker', sticker }));
  return unicorn ? [...trims.slice(0, 3), stickers[0], ...trims.slice(3), ...stickers.slice(1, 3)] : trims;
}

export function nextAccent(color: DyeColor, now: DyeColor | null): DyeColor {
  const list = ACCENTS.filter((c) => c !== color);
  return list[(now === null ? 0 : list.indexOf(now) + 1) % list.length];
}

/** Paint changes the colour only; cloth and trim stay. A pattern in the very same colour moves on to one that shows. */
export function paintPiece(p: Piece, color: DyeColor): Piece {
  const { print: _print, ...rest } = p.fabric;
  return { ...p, fabric: { ...rest, color, accent: rest.accent === color || rest.pattern === 'plain' ? nextAccent(color, null) : rest.accent } };
}

/** Cloth onto a piece: a pattern (again: its next colour), a surface, or a print of the player's own. */
export function clothPiece(p: Piece, item: ClothItem): Piece {
  const { print, ...now } = p.fabric;
  if (item.kind === 'texture') return { ...p, fabric: { ...p.fabric, texture: item.texture } };
  if (item.kind === 'print') return { ...p, fabric: { ...item.fabric, texture: now.texture } };
  const again = !print && now.pattern === item.pattern;
  return { ...p, fabric: { ...now, pattern: item.pattern, accent: again ? nextAccent(now.color, now.accent) : item.accent !== now.color ? item.accent : nextAccent(now.color, null) } };
}

const TRIM_COLORS: readonly DyeColor[] = ['gold', 'pink', 'aqua', 'white', 'purple', 'red', 'yellow'];
/** A trim onto an edge. The same one again: its next colour. */
export function trimOf(now: Trim, item: Trim): Trim {
  if (now.kind !== item.kind) return item;
  return { kind: item.kind, color: TRIM_COLORS[(TRIM_COLORS.indexOf(now.color) + 1) % TRIM_COLORS.length] };
}

/* =====================================================================
 * Paint mixing
 * ===================================================================== */

export interface Mix {
  a: DyeColor;
  b: DyeColor;
  makes: DyeColor;
}
/** The mixes a child can name: every result is a colour with a name of its own. */
export const MIXES: readonly Mix[] = [
  { a: 'red', b: 'yellow', makes: 'orange' },
  { a: 'blue', b: 'yellow', makes: 'green' },
  { a: 'red', b: 'blue', makes: 'purple' },
  { a: 'red', b: 'white', makes: 'pink' },
  { a: 'blue', b: 'green', makes: 'aqua' },
];
export type MixId = 'orange' | 'green' | 'purple' | 'pink' | 'aqua';
export const MIX_IDS: readonly MixId[] = ['orange', 'green', 'purple', 'pink', 'aqua'];
export const MIX_SHELF = shelf<MixId>('mix', [{ id: 'orange' }, { id: 'green' }, { id: 'purple' }, { id: 'pink' }, { id: 'aqua', level: 4, trips: 5 }]);
const mixOf = (makes: DyeColor): Mix => MIXES.find((m) => m.makes === makes) ?? MIXES[0];

/** Round one: two paints are known; which colour will come? A free guess, then she sees. */
export interface GuessRound {
  mix: Mix;
  options: DyeColor[];
}
/** Round two: the colour is known, and one paint; which other paint makes it? */
export interface MakeRound {
  mix: Mix;
  /** The paint already standing there. */
  given: DyeColor;
  /** The paint to find. */
  answer: DyeColor;
  options: DyeColor[];
}
export interface MixPlan {
  guess: GuessRound;
  makes: MakeRound[];
}

/**
 * The first mix is the visit's job. Every "make" round shares a paint with
 * the first mix, so what was just seen helps: the first mix's other paint is
 * always among the choices, and she has seen what that one makes.
 * Level 1: two choices. Level 2: three. Level 3: three, and two colours to make.
 */
export function planMix(first: MixId, level: number, rng: Rng, known: readonly MixId[] = MIX_IDS.slice(0, 4)): MixPlan {
  const mix0 = mixOf(first);
  const mix = rng.chance(0.5) ? mix0 : { a: mix0.b, b: mix0.a, makes: mix0.makes };
  const others = rng.shuffle(known.filter((m) => m !== first));
  const guess: GuessRound = { mix, options: rng.shuffle([first, ...others.slice(0, 2)]) };

  const sharing = others.map(mixOf).filter((m) => [m.a, m.b].some((c) => c === mix.a || c === mix.b));
  const makes = sharing.slice(0, level >= 3 ? 2 : 1).map((m): MakeRound => {
    const given = m.a === mix.a || m.a === mix.b ? m.a : m.b;
    const answer = given === m.a ? m.b : m.a;
    const seen = given === mix.a ? mix.b : mix.a;
    // Never a paint that would make the same colour, and never the one already in the bowl.
    const spare = rng.shuffle<DyeColor>(['red', 'yellow', 'blue', 'white']).filter((c) => c !== given && c !== answer && c !== seen);
    return { mix: m, given, answer, options: rng.shuffle([answer, seen, ...(level >= 2 ? spare.slice(0, 1) : [])]) };
  });
  return { guess, makes };
}

/** The clothes that can be dipped: [slot, style]. */
export const DIPS: Readonly<Record<string, readonly [OutfitSlot, string]>> = {
  cape: ['cape', 'cape'],
  skirt: ['cape', 'skirt'],
  scarf: ['neck', 'scarf'],
  bow: ['neck', 'bow'],
  sunhat: ['hat', 'sunhat'],
  blanket: ['cape', 'blanket'],
  beret: ['hat', 'beret'],
  boots: ['boots', 'boots'],
  slippers: ['boots', 'slippers'],
  hatbow: ['hat', 'bow'],
};
export const DIP_SHELF = shelf<string>('dip', [{ id: 'cape' }, { id: 'skirt' }, { id: 'scarf' }, { id: 'bow' }, { id: 'sunhat' }, { id: 'blanket', level: 2, trips: 2 }, { id: 'beret', level: 3, trips: 3 }, { id: 'boots', level: 4, trips: 5 }, { id: 'slippers', level: 4, trips: 6 }, { id: 'hatbow', level: 5, trips: 7 }]);
const DIP_PATTERNS: readonly PatternKind[] = ['dots', 'waves', 'stripes', 'hearts', 'stars', 'zigzag', 'checks', 'flowers', 'scales'];

/** Into the paint: the first dip colours the whole cloth, a dip in another pot adds a pattern in that colour, the same pot again tries the next pattern. */
export function dip(p: Piece, color: DyeColor, dips: number): Piece {
  const f = p.fabric;
  if (dips === 0) return { ...p, fabric: fabric(color, { texture: f.texture }) };
  if (f.color === color && f.pattern === 'plain') return p;
  if (f.color === color) return { ...p, fabric: { ...f, color: f.accent, accent: color } };
  const next = f.accent === color && f.pattern !== 'plain' ? DIP_PATTERNS[(DIP_PATTERNS.indexOf(f.pattern) + 1) % DIP_PATTERNS.length] : f.pattern === 'plain' ? DIP_PATTERNS[0] : f.pattern;
  return { ...p, fabric: { ...f, accent: color, pattern: next } };
}

/* =====================================================================
 * Print shop
 * ===================================================================== */

export type Rule = 'AB' | 'AAB' | 'ABB' | 'AABB' | 'ABBB';
export const RULES: Readonly<Record<Rule, readonly number[]>> = { AB: [0, 1], AAB: [0, 0, 1], ABB: [0, 1, 1], AABB: [0, 0, 1, 1], ABBB: [0, 1, 1, 1] };
/** The places on the printing table. */
export const SPOTS = 8;

/** Four stamps to choose two from, each a different shape. */
export const stampTray = (rng: Rng): StampShape[] => rng.sample(STAMPS, 4);
/** Which orders are offered: the plain one and one that repeats a stamp, then all three. */
export const rulesFor = (level: number, rng: Rng): Rule[] => {
  if (level <= 1) return ['AB', 'AAB'];
  if (level <= 3) return rng.shuffle<Rule>(['AB', 'AAB', 'ABB']);
  // Grown up: always a longer one among them.
  return rng.shuffle<Rule>([level >= 5 ? rng.pick<Rule>(['AABB', 'ABBB']) : 'AABB', ...rng.sample<Rule>(['AB', 'AAB', 'ABB'], 2)]);
};
/** How many places are left for the child: 3, 4 or 5. Two of the first ones always show both stamps. */
export const blanksFor = (level: number, rule: Rule = 'AB'): number => Math.min(SPOTS - RULES[rule].length, 2 + Math.min(3, Math.max(1, level)));

/** The row on the table: 0 is the first stamp, 1 the second. */
export const rowFor = (rule: Rule): number[] => Array.from({ length: SPOTS }, (_, i) => RULES[rule][i % RULES[rule].length]);

export function makePrint(stamps: readonly [Stamp, Stamp], rule: Rule, rng: Rng): Print {
  return { unit: RULES[rule].map((i) => ({ ...stamps[i] })), rows: rng.chance(0.5) ? 'steps' : 'straight' };
}

/** Inks for two stamps and a cloth, all different, the cloth light so the stamps show. */
export function firstInks(rng: Rng): { a: DyeColor; b: DyeColor; cloth: DyeColor } {
  const [a, b] = rng.sample<DyeColor>(['red', 'blue', 'green', 'purple', 'orange', 'pink'], 2);
  return { a, b, cloth: 'white' };
}
/** Ink in the cloth's own colour would vanish, so it prints in white (or silver on white) instead. */
export const showsOn = (ink: DyeColor, cloth: DyeColor): DyeColor => (ink !== cloth ? ink : cloth === 'white' ? 'silver' : 'white');

/** What the new cloth can be made into. */
export const MAKE_SHELF = shelf<string>('making', [
  { id: 'cape.cape' }, { id: 'cape.skirt' }, { id: 'neck.scarf' }, { id: 'neck.bow' }, { id: 'hat.sunhat' }, { id: 'hat.party' },
  { id: 'cape.blanket', level: 2, trips: 2 }, { id: 'saddle.cushion', level: 3, trips: 3 }, { id: 'hat.beret', level: 4, trips: 5 }, { id: 'saddle.saddle', level: 4, trips: 6 }, { id: 'boots.boots', level: 5, trips: 7 },
]);
export const makings = (rng: Rng, from: readonly string[] = MAKE_SHELF.items.slice(0, 6).map((m) => m.id)): Array<readonly [OutfitSlot, string]> =>
  rng.sample(from, 3).map((id) => id.split('.') as unknown as readonly [OutfitSlot, string]);

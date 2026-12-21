/**
 * Word bridge and Royal add-up (player one track): their pure round planning
 * and their props, drawn in the soft toy look (chunky rounded pieces, a
 * lighter patch on top, a darker lip below, soft plum shadows, no outlines,
 * no filters or masks).
 *
 * Everything here is pure: no DOM, no timers, randomness only through the Rng
 * that is passed in. The planners are unit tested (tests/unit/word-bridge,
 * tests/unit/royal-add-up). Kept apart from the defs so the tests do not pull
 * in the audio and kit modules.
 */
import { palette } from '../art/palette';
import { pictureSvg } from '../art/pictures';
import { cvcPool, cvcTargets } from '../content/curriculum';
import { esc, uid } from '../core/dom';
import type { Rng } from '../core/rng';
import type { Curriculum, PictureRef } from '../core/types';

const SHADOW = '#4a4466';

const svg = (viewBox: string, body: string, extra = ''): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" aria-hidden="true" focusable="false"${extra}>${body}</svg>`;

/* =====================================================================
 * Word bridge: planning
 * ===================================================================== */

/**
 * CVC pictures that are not used as targets, even though the bank has them:
 * a child would name the picture with another word (a crying face is "crying",
 * a tin is "soup", a pushpin is "tack", a bat drawn with its ball is "baseball",
 * the mat is drawn in front of a big door so it reads "door", a spinning top
 * is "a spinner"). They can still turn up as wrong words.
 */
export const UNCLEAR_CVC: readonly string[] = ['sad', 'can', 'pin', 'bat', 'mat', 'top'];

/** Real but unfamiliar words, never offered as wrong words: a wrong plank should still be a word she might know. */
export const RARE_WORDS: readonly string[] = ['cod', 'pod', 'dab', 'sub', 'tot', 'cop', 'tab', 'bud', 'cob', 'dim', 'nod', 'sip'];

/**
 * Words a child might also say for a picture. Never offered as a wrong word
 * for that picture, so the picture names exactly one plank.
 */
export const SAME_PICTURE: Readonly<Record<string, readonly string[]>> = {
  cap: ['hat'],
  hat: ['cap'],
  pot: ['pan'],
  pan: ['pot'],
  cup: ['mug'],
  mug: ['cup'],
  mat: ['rug'],
  rug: ['mat'],
  bus: ['van'],
  van: ['bus'],
  bed: ['cot'],
  cot: ['bed'],
  dog: ['pup'],
  pup: ['dog'],
};

export type WordRound =
  | { mode: 'sight'; word: string; words: string[]; hide: boolean }
  | { mode: 'cvc'; word: string; picture: PictureRef; words: string[] };

const drawable = (p: PictureRef): boolean => Boolean(p.emoji) || (p.art ? pictureSvg(p.art) !== null : false);

/** How many letters differ between two words (length difference counts too). */
export function letterDistance(a: string, b: string): number {
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  let d = Math.abs(x.length - y.length);
  for (let i = 0; i < Math.min(x.length, y.length); i += 1) if (x[i] !== y[i]) d += 1;
  return d;
}

/** Two sight words that a beginning reader could mix up: same start, same end, or nearly the same letters. */
export function looksLike(a: string, b: string): boolean {
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  if (x[0] === y[0]) return true;
  if (x.length === y.length && x[x.length - 1] === y[y.length - 1]) return true;
  const shared = [...new Set(x)].filter((ch) => y.includes(ch)).length;
  return shared * 2 >= Math.max(new Set(x).size, new Set(y).size) && Math.abs(x.length - y.length) <= 1;
}

/** Usable sight words: distinct (ignoring case), short enough for a plank. */
export function sightWordPool(c: Curriculum): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of c.playerOne.sightWords) {
    const w = raw.trim();
    const key = w.toLowerCase();
    if (!w || w.length > 6 || seen.has(key) || /\s/.test(w)) continue;
    seen.add(key);
    out.push(w);
  }
  return out;
}

/** CVC words with a picture a child names the same way, using only letters already taught. */
export function cvcPictureTargets(c: Curriculum): PictureRef[] {
  return cvcTargets(c).filter((p) => drawable(p) && !UNCLEAR_CVC.includes(p.word));
}

/** Planks for a level: two at level 1, three after that. */
export const plankCount = (level: number): number => (level <= 1 ? 2 : 3);

function planSight(c: Curriculum, level: number, rng: Rng): WordRound | null {
  const pool = sightWordPool(c);
  const n = plankCount(level);
  if (pool.length < n) return null;
  const word = rng.pick(pool);
  const others = rng.shuffle(pool.filter((w) => w.toLowerCase() !== word.toLowerCase()));
  const wrong: string[] = [];
  const take = (ok: (w: string) => boolean): void => {
    for (const w of others) {
      if (wrong.length >= n - 1) return;
      if (!wrong.includes(w) && ok(w)) wrong.push(w);
    }
  };
  if (level <= 1) {
    // Clearly different: another start, another length, and not like each other either.
    take((w) => !looksLike(w, word) && w.length !== word.length && wrong.every((v) => !looksLike(v, w)));
    take((w) => !looksLike(w, word));
  } else if (level === 2) {
    take((w) => w[0].toLowerCase() !== word[0].toLowerCase());
  } else {
    take((w) => looksLike(w, word));
  }
  take(() => true);
  return { mode: 'sight', word, words: rng.shuffle([word, ...wrong]), hide: level >= 2 };
}

function planCvc(c: Curriculum, level: number, rng: Rng): WordRound | null {
  const n = plankCount(level);
  const all = cvcPool(c).map((w) => w.toLowerCase());
  /** Words that may stand on a wrong plank beside `word`. */
  const wrongFor = (word: string): string[] => {
    const banned = new Set([word, ...(SAME_PICTURE[word] ?? []), ...RARE_WORDS]);
    return all.filter((w) => !banned.has(w) && w.length === word.length);
  };
  // Only pictures that have enough wrong words beside them, so whether a round exists never depends on the draw.
  const targets = cvcPictureTargets(c).filter((p) => wrongFor(p.word.toLowerCase()).length >= n - 1);
  if (targets.length === 0) return null;
  const picture = rng.pick(targets);
  const word = picture.word.toLowerCase();
  const pool = rng.shuffle(wrongFor(word));
  const wrong: string[] = [];
  /** Add up to `most` words that pass `ok` (never past the planks there are). */
  const take = (ok: (w: string) => boolean, most = n - 1): void => {
    let added = 0;
    for (const w of pool) {
      if (wrong.length >= n - 1 || added >= most) return;
      if (!wrong.includes(w) && ok(w)) {
        wrong.push(w);
        added += 1;
      }
    }
  };
  const d = (w: string): number => letterDistance(w, word);
  if (level <= 1) {
    // Far apart: no letter in the same place if possible, then two.
    take((w) => d(w) >= 3 && wrong.every((v) => letterDistance(v, w) >= 2));
    take((w) => d(w) >= 2);
  } else if (level === 2) {
    // Exactly one close word, and one further away.
    take((w) => d(w) === 1, 1);
    take((w) => d(w) >= 2);
  } else {
    // Each differs by one letter.
    take((w) => d(w) === 1);
    take((w) => d(w) === 2);
  }
  take(() => true);
  return { mode: 'cvc', word, picture, words: rng.shuffle([word, ...wrong]) };
}

/**
 * One round of Word bridge. The mode leans to sight words early and to
 * picture words later, and falls back to whichever the curriculum can fill.
 * Returns null only when the curriculum has neither enough sight words nor a
 * picturable word.
 */
export function planWordRound(c: Curriculum, level: number, rng: Rng): WordRound | null {
  const lv = Math.min(3, Math.max(1, Math.round(level) || 1));
  const sightFirst = rng.chance(lv === 1 ? 0.6 : lv === 2 ? 0.5 : 0.4);
  const a = sightFirst ? planSight : planCvc;
  const b = sightFirst ? planCvc : planSight;
  return a(c, lv, rng) ?? b(c, lv, rng);
}

/* =====================================================================
 * Royal add-up: planning
 * ===================================================================== */

export interface AddRound {
  a: number;
  b: number;
  total: number;
  /** Three distinct numerals, smallest first; exactly one is the total. */
  choices: number[];
}

/** The largest sum the grown-up setting allows (5 by default, 10 when set). */
export const sumLimit = (c: Curriculum): number => Math.min(10, Math.max(3, Math.round(c.playerOne.math.sumsTo) || 5));

/** The range of totals for a level: 2-3, then up to 5, then up to the setting's limit. */
export function totalRange(level: number, limit: number): [number, number] {
  if (level <= 1) return [2, 3];
  if (level === 2) return [3, Math.min(5, limit)];
  return [Math.min(4, limit), limit];
}

export function planAddRound(c: Curriculum, level: number, rng: Rng): AddRound {
  const lv = Math.min(3, Math.max(1, Math.round(level) || 1));
  const limit = sumLimit(c);
  const [lo, hi] = totalRange(lv, limit);
  // Numerals stay small and familiar: from one, never past the setting (six
  // at most when it is five, and at level 1, where the sums are 2 and 3).
  const top = lv <= 1 ? 6 : Math.max(6, limit);
  // The tiles stand in number order, so where the answer stands is chosen
  // first (evenly left, middle, right), then a total that can stand there:
  // `slot` numerals below it and the rest above, all within 1..top.
  const fits = (t: number, slot: number): boolean => t - 1 >= slot && top - t >= 2 - slot;
  const slots = [0, 1, 2].filter((k) => {
    for (let t = lo; t <= hi; t += 1) if (fits(t, k)) return true;
    return false;
  });
  const slot = rng.pick(slots);
  const totals: number[] = [];
  for (let t = lo; t <= hi; t += 1) if (fits(t, slot)) totals.push(t);
  const total = rng.pick(totals);
  const a = rng.int(1, total - 1);
  const b = total - a;
  // Each side's candidates, best first for the level: clearly apart at
  // level 1, within two at level 2, one away first at level 3.
  const rank = (k: number): number => {
    const d = Math.abs(k - total);
    if (lv <= 1) return d >= 2 ? 0 : 1;
    if (lv === 2) return d <= 2 ? 0 : d;
    return d;
  };
  const pickSide = (from: number, to: number, count: number): number[] => {
    const side: number[] = [];
    for (let k = from; k <= to; k += 1) side.push(k);
    const order = new Map(rng.shuffle(side).map((k, i) => [k, i]));
    side.sort((x, y) => rank(x) - rank(y) || (order.get(x) ?? 0) - (order.get(y) ?? 0));
    return side.slice(0, count);
  };
  const wrong = [...pickSide(1, total - 1, slot), ...pickSide(total + 1, top, 2 - slot)];
  return { a, b, total, choices: [total, ...wrong].sort((x, y) => x - y) };
}

/* =====================================================================
 * Word bridge: props
 * ===================================================================== */

const WOOD = { main: '#f3c592', light: '#fbdcb6', deep: '#dba56f', grain: '#e9b47f' };

/** A font size (viewBox units) that keeps a word inside `room` wide at Andika's proportions. */
export function fitFont(word: string, room: number, max: number): number {
  const per = 0.6; // average advance of a lowercase Andika bold letter, in ems
  return Math.min(max, Math.floor(room / Math.max(1, word.length * per)));
}

/** A chunky wooden plank with a word on it, viewBox 0 0 120 80. */
export function plankSvg(word: string): string {
  const fs = fitFont(word, 96, 42);
  return svg(
    '0 0 120 80',
    `<rect x="4" y="12" width="112" height="62" rx="18" fill="${WOOD.deep}"/>` +
      `<rect x="4" y="8" width="112" height="60" rx="18" fill="${WOOD.main}"/>` +
      `<rect x="10" y="12" width="100" height="16" rx="8" fill="${WOOD.light}"/>` +
      `<circle cx="16" cy="56" r="3.2" fill="${WOOD.grain}"/><circle cx="104" cy="56" r="3.2" fill="${WOOD.grain}"/>` +
      `<text x="60" y="${(38 + fs * 0.27).toFixed(1)}" text-anchor="middle" font-size="${fs}" font-weight="700" fill="${palette.ink}">${esc(word)}</text>`,
  );
}

/**
 * The scene behind the bridge, full field (viewBox 0 0 694 390, only the
 * middle band is drawn): a sandy path from the left, a little stream crossing
 * it in a gap, and the castle on the right.
 */
export const BRIDGE = {
  pathY: 204,
  pathH: 32,
  gapX: 296,
  gapW: 102,
  castleX: 566,
  castleW: 112,
  castleTop: 116,
} as const;

export function bridgeSceneSvg(): string {
  const { pathY, pathH, gapX, gapW, castleX, castleW, castleTop } = BRIDGE;
  const base = pathY + pathH;
  const water = uid('wbw');
  const path =
    `<ellipse cx="300" cy="${base + 6}" rx="300" ry="8" fill="${SHADOW}" opacity="0.07"/>` +
    // the path in two pieces with the gap between them
    `<rect x="18" y="${pathY + 4}" width="${gapX - 18 + 12}" height="${pathH}" rx="16" fill="#e6cfa8"/>` +
    `<rect x="18" y="${pathY}" width="${gapX - 18 + 12}" height="${pathH - 4}" rx="14" fill="#f6e4c3"/>` +
    `<rect x="${gapX + gapW - 12}" y="${pathY + 4}" width="${castleX + 30 - (gapX + gapW - 12)}" height="${pathH}" rx="16" fill="#e6cfa8"/>` +
    `<rect x="${gapX + gapW - 12}" y="${pathY}" width="${castleX + 30 - (gapX + gapW - 12)}" height="${pathH - 4}" rx="14" fill="#f6e4c3"/>` +
    // soft stepping-stone dots on the path
    [60, 130, 200, 470, 530].map((x) => `<ellipse cx="${x}" cy="${pathY + 14}" rx="9" ry="4" fill="#efd7ae"/>`).join('');
  // The stream in the gap: calm, pale blue, with two flat ripples.
  const stream =
    `<defs><linearGradient id="${water}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe6f4"/><stop offset="1" stop-color="#9fd4ec"/></linearGradient></defs>` +
    `<path d="M${gapX + 4} ${pathY - 26}Q${gapX + gapW / 2} ${pathY - 34} ${gapX + gapW - 4} ${pathY - 26}L${gapX + gapW + 2} ${base + 30}Q${gapX + gapW / 2} ${base + 40} ${gapX - 2} ${base + 30}Z" fill="url(#${water})"/>` +
    `<rect x="${gapX + 22}" y="${pathY + 6}" width="26" height="5" rx="2.5" fill="#ffffff" opacity="0.7"/>` +
    `<rect x="${gapX + 54}" y="${pathY + 22}" width="22" height="5" rx="2.5" fill="#ffffff" opacity="0.6"/>` +
    `<rect x="${gapX + 30}" y="${base + 14}" width="18" height="4" rx="2" fill="#ffffff" opacity="0.55"/>`;
  return svg('0 0 694 390', stream + path + castleSvgBody(castleX, castleTop, castleW, base), ' style="overflow:visible"');
}

/** A small pale castle standing on the path's end. */
function castleSvgBody(x: number, top: number, w: number, ground: number): string {
  const wall = '#f3ecfd';
  const shade = '#ddd0f5';
  const roofA = '#f6b3cf';
  const roofB = '#c9aef3';
  const midX = x + w / 2;
  const tower = (tx: number, ty: number, tw: number, roof: string): string =>
    `<rect x="${tx}" y="${ty}" width="${tw}" height="${ground - ty}" rx="6" fill="${wall}"/>` +
    `<rect x="${tx + tw - 7}" y="${ty + 6}" width="7" height="${ground - ty - 6}" rx="3" fill="${shade}"/>` +
    `<path d="M${tx - 5} ${ty + 3}L${tx + tw / 2 - 2} ${ty - tw * 0.95}Q${tx + tw / 2} ${ty - tw} ${tx + tw / 2 + 2} ${ty - tw * 0.95}L${tx + tw + 5} ${ty + 3}Z" fill="${roof}"/>` +
    `<rect x="${tx + tw / 2 - 4.5}" y="${ty + 12}" width="9" height="13" rx="4.5" fill="#cdbcf0"/>`;
  return (
    `<ellipse cx="${midX}" cy="${ground + 2}" rx="${w / 2 + 8}" ry="6" fill="${SHADOW}" opacity="0.1"/>` +
    tower(x, top + 34, 30, roofB) +
    tower(x + w - 30, top + 34, 30, roofB) +
    `<rect x="${x + 18}" y="${top + 52}" width="${w - 36}" height="${ground - top - 52}" rx="6" fill="${wall}"/>` +
    // crenellations
    [0, 1, 2].map((i) => `<rect x="${x + 22 + i * 26}" y="${top + 44}" width="16" height="12" rx="4" fill="${wall}"/>`).join('') +
    tower(midX - 17, top + 18, 34, roofA) +
    // the flag on the middle tower
    `<rect x="${midX - 1.5}" y="${top - 30}" width="3" height="18" rx="1.5" fill="#b9a6d6"/>` +
    `<path d="M${midX + 1.5} ${top - 30}Q${midX + 12} ${top - 32} ${midX + 18} ${top - 26}Q${midX + 12} ${top - 20} ${midX + 1.5} ${top - 22}Z" fill="${palette.gold}"/>` +
    // the gate
    `<path d="M${midX - 14} ${ground}V${ground - 22}Q${midX - 14} ${ground - 36} ${midX} ${ground - 36}Q${midX + 14} ${ground - 36} ${midX + 14} ${ground - 22}V${ground}Z" fill="#b9a0e6"/>` +
    `<path d="M${midX - 9} ${ground}V${ground - 21}Q${midX - 9} ${ground - 30} ${midX} ${ground - 30}Q${midX + 9} ${ground - 30} ${midX + 9} ${ground - 21}V${ground}Z" fill="#a88bdc"/>`
  );
}

/** The bridge over the stream once it is built, with the chosen word on it. viewBox 0 0 120 44. */
export function bridgePlankSvg(word: string): string {
  const fs = fitFont(word, 84, 26);
  return svg(
    '0 0 120 44',
    `<rect x="2" y="10" width="116" height="30" rx="12" fill="${WOOD.deep}"/>` +
      `<rect x="2" y="6" width="116" height="30" rx="12" fill="${WOOD.main}"/>` +
      `<rect x="8" y="9" width="104" height="8" rx="4" fill="${WOOD.light}"/>` +
      `<text x="60" y="${(29 + fs * 0.05).toFixed(1)}" text-anchor="middle" font-size="${fs}" font-weight="700" fill="${palette.ink}">${esc(word)}</text>`,
    ' style="overflow:visible"',
  );
}

/** The banner the word or picture hangs on: two posts and a soft cloth. viewBox 0 0 184 100. */
export const BANNER = { w: 184, h: 100, cloth: { x: 14, y: 8, w: 156, h: 80 } } as const;

export function bannerSvg(): string {
  const { cloth } = BANNER;
  const post = (x: number): string =>
    `<rect x="${x}" y="6" width="10" height="94" rx="5" fill="#cfa184"/><rect x="${x}" y="6" width="10" height="12" rx="5" fill="#e3bb98"/>` +
    `<circle cx="${x + 5}" cy="6" r="6" fill="${palette.gold}"/>`;
  return svg(
    `0 0 ${BANNER.w} ${BANNER.h}`,
    post(4) +
      post(BANNER.w - 14) +
      `<rect x="${cloth.x}" y="${cloth.y + 4}" width="${cloth.w}" height="${cloth.h}" rx="18" fill="#e6dcc8"/>` +
      `<rect x="${cloth.x}" y="${cloth.y}" width="${cloth.w}" height="${cloth.h}" rx="18" fill="${palette.paper}"/>`,
    ' style="overflow:visible"',
  );
}

/** A small resting star on the banner while its word is hidden. viewBox 0 0 40 40. */
export function restingStarSvg(): string {
  let d = '';
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? 15 : 7.4;
    const a = ((-90 + i * 36) * Math.PI) / 180;
    d += `${i === 0 ? 'M' : 'L'}${(20 + r * Math.cos(a)).toFixed(2)} ${(21 + r * Math.sin(a)).toFixed(2)}`;
  }
  return svg(
    '0 0 40 40',
    `<path d="${d}Z" fill="${palette.p1Soft}" stroke="${palette.p1Soft}" stroke-width="4" stroke-linejoin="round"/>`,
  );
}

/* =====================================================================
 * Royal add-up: props
 * ===================================================================== */

/** Jewel colours for the two groups (light, main, deep). */
export const JEWEL_TINTS = [
  { light: '#fde3ee', main: '#f59ac0', deep: '#e0739f', ink: '#c2577f' },
  { light: '#d6f3f2', main: '#6fcfd3', deep: '#46b3b9', ink: '#2f8f95' },
] as const;

/** A small cut jewel, viewBox 0 0 40 40, with a soft gold ring behind it that a count lights up. */
export function jewelSvg(tint: 0 | 1): string {
  const c = JEWEL_TINTS[tint];
  const d = 'M11 7H29L37 16.5L20 34L3 16.5Z';
  return svg(
    '0 0 40 40',
    `<circle class="lina-jewel-ring" cx="20" cy="20" r="20" fill="${palette.gold}" opacity="0"/>` +
      `<path d="${d}" fill="${c.deep}" stroke="${c.deep}" stroke-width="4" stroke-linejoin="round" transform="translate(0 2.5)"/>` +
      `<path d="${d}" fill="${c.main}" stroke="${c.main}" stroke-width="4" stroke-linejoin="round"/>` +
      `<path d="M11 7H29L37 16.5H3Z" fill="${c.light}" stroke="${c.light}" stroke-width="4" stroke-linejoin="round"/>` +
      `<path d="M13 19.5H27L20 28Z" fill="${c.light}" opacity="0.55"/>`,
    ' style="overflow:visible"',
  );
}

/** How big each jewel is drawn (units) when a cushion holds n. */
export const jewelSize = (n: number): number => (n <= 3 ? 36 : n <= 6 ? 29 : 24);

/** A plump royal cushion with gold tassels, viewBox 0 0 160 100. Its top face is y 22..70. */
export function cushionSvg(tint: 0 | 1): string {
  const fill = tint === 0 ? ['#efe3fb', '#dccaf4', '#c7b0ec'] : ['#fdf1e4', '#f8dfc4', '#efcaa6'];
  const tassel = (x: number, y: number): string =>
    `<circle cx="${x}" cy="${y}" r="5.5" fill="${palette.goldDeep}"/><path d="M${x - 4} ${y + 3}L${x - 5} ${y + 14}Q${x} ${y + 17} ${x + 5} ${y + 14}L${x + 4} ${y + 3}Z" fill="${palette.gold}"/>`;
  return svg(
    '0 0 160 100',
    `<ellipse cx="80" cy="92" rx="70" ry="6" fill="${SHADOW}" opacity="0.12"/>` +
      `<path d="M14 30Q8 18 22 16Q80 6 138 16Q152 18 146 30L150 70Q154 84 138 86Q80 94 22 86Q6 84 10 70Z" fill="${fill[2]}"/>` +
      `<path d="M14 26Q8 14 22 12Q80 2 138 12Q152 14 146 26L150 64Q154 78 138 80Q80 88 22 80Q6 78 10 64Z" fill="${fill[1]}"/>` +
      `<path d="M24 20Q80 10 136 20Q142 22 140 30L141 60Q142 70 132 71Q80 77 28 71Q18 70 19 60L20 30Q18 22 24 20Z" fill="${fill[0]}"/>` +
      tassel(16, 14) +
      tassel(144, 14) +
      tassel(16, 78) +
      tassel(144, 78),
    ' style="overflow:visible"',
  );
}

/**
 * Where n jewels sit on a cushion: centres in the cushion's 160 x 100 box,
 * in one row up to three, then two rows (the top row has the extra one).
 */
export function jewelSpots(n: number): Array<{ x: number; y: number }> {
  const rows = n <= 3 ? [n] : [Math.ceil(n / 2), Math.floor(n / 2)];
  const step = n <= 3 ? 42 : n <= 6 ? 36 : 27;
  const rowGap = n <= 6 ? 30 : 28;
  const y0 = 45 - ((rows.length - 1) * rowGap) / 2;
  const out: Array<{ x: number; y: number }> = [];
  rows.forEach((count, r) => {
    const x0 = 80 - ((count - 1) * step) / 2;
    for (let i = 0; i < count; i += 1) out.push({ x: x0 + i * step, y: y0 + r * rowGap });
  });
  return out;
}

/** A numeral tile for the choices: a paper gem shape would read as a jewel, so a round shield. viewBox 0 0 100 100. */
export function numeralTileSvg(n: number): string {
  return svg(
    '0 0 100 100',
    `<rect x="4" y="9" width="92" height="88" rx="30" fill="#e6dcc8"/>` +
      `<rect x="4" y="4" width="92" height="88" rx="30" fill="${palette.paper}"/>` +
      `<rect x="14" y="10" width="72" height="16" rx="8" fill="#ffffff" opacity="0.8"/>` +
      `<text x="50" y="${n >= 10 ? 70 : 72}" text-anchor="middle" font-size="${n >= 10 ? 52 : 60}" font-weight="700" fill="${palette.ink}">${n}</text>`,
  );
}

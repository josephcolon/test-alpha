/**
 * Small props and backdrops for the activities, drawn in the game's soft toy
 * look: chunky rounded pieces, a lighter patch up top, a darker lip below,
 * soft plum shadows, no outlines, no filters or masks.
 * Pure functions that return SVG markup strings.
 */
import { paint, palette } from '../art';
import { uid } from '../core/dom';
import type { CrownKind, ManeColor, StickerKind } from '../core/types';
import { STAGE_VIEWBOX } from '../world/layout';

const SHADOW = '#4a4466';

const svg = (viewBox: string, body: string, extra = ''): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" aria-hidden="true" focusable="false"${extra}>${body}</svg>`;

/** A chunky five-point star path centred on (cx, cy). */
function starPath(cx: number, cy: number, outer: number, inner = outer * 0.52): string {
  let d = '';
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? outer : inner;
    const a = ((-90 + i * 36) * Math.PI) / 180;
    d += `${i === 0 ? 'M' : 'L'}${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
  }
  return `${d}Z`;
}

/* ---------- Tiny effects ---------- */

/** A soft four-point sparkle, viewBox 0 0 24 24. */
export function sparkleSvg(fill: string = palette.gold): string {
  return svg(
    '0 0 24 24',
    `<path d="M12 1.5Q13.4 9 22.5 12Q13.4 15 12 22.5Q10.6 15 1.5 12Q10.6 9 12 1.5Z" fill="${fill}"/><circle cx="12" cy="12" r="2.6" fill="#fffbe6"/>`,
  );
}

/** A soap bubble, viewBox 0 0 24 24. */
export function bubbleSvg(): string {
  return svg(
    '0 0 24 24',
    `<circle cx="12" cy="12" r="10.5" fill="#ffffff" opacity="0.72"/><circle cx="12" cy="12" r="8.4" fill="#d9f1fb" opacity="0.8"/><ellipse cx="8.6" cy="7.8" rx="3.4" ry="2.2" fill="#ffffff" transform="rotate(-30 8.6 7.8)"/>`,
  );
}

/* ---------- Load the truck ---------- */

const WOOD = { main: '#f3c592', light: '#fbdcb6', deep: '#dba56f', band: '#e9b47f' };

/** A wooden crate with a friendly star stamp, viewBox 0 0 60 60. */
export function crateSvg(): string {
  return svg(
    '0 0 60 60',
    `<rect x="4" y="5" width="52" height="52" rx="10" fill="${WOOD.deep}"/>` +
      `<rect x="4" y="3" width="52" height="49" rx="10" fill="${WOOD.main}"/>` +
      `<rect x="4" y="3" width="52" height="13" rx="6.5" fill="${WOOD.light}"/>` +
      `<rect x="4" y="38" width="52" height="8" fill="${WOOD.band}"/>` +
      `<path d="${starPath(30, 27.5, 8.4)}" fill="#fff6e2" stroke="#fff6e2" stroke-width="2.4" stroke-linejoin="round"/>`,
  );
}

/**
 * The flat trailer: a deck on two wheels with `slots` outlined places.
 * viewBox width is `w`, height 60; the deck top is y = 34 and wheels stand on y = 58.
 * Slot i spans x = slotX(i) .. slotX(i) + slot, sitting on the deck.
 */
export const TRAILER = { deckY: 34, h: 60, pad: 8, gap: 5 } as const;
export const trailerSlotX = (i: number, slot: number): number => TRAILER.pad + i * (slot + TRAILER.gap);
export const trailerWidth = (slots: number, slot: number): number =>
  TRAILER.pad * 2 + slots * slot + (slots - 1) * TRAILER.gap;

export function trailerSvg(slots: number, slot: number): string {
  const w = trailerWidth(slots, slot);
  const wheel = (cx: number): string =>
    `<circle cx="${cx}" cy="47" r="11" fill="#625d80"/><circle cx="${cx}" cy="47" r="6" fill="#f7f2e8"/><circle cx="${cx}" cy="47" r="2" fill="${palette.p2}"/>`;
  return svg(
    `0 0 ${w} ${TRAILER.h}`,
    `<ellipse cx="${w / 2}" cy="58.5" rx="${w / 2 - 4}" ry="3.6" fill="${SHADOW}" opacity="0.14"/>` +
      `<rect x="0" y="${TRAILER.deckY}" width="${w}" height="13" rx="6.5" fill="#9892b6"/>` +
      `<rect x="0" y="${TRAILER.deckY}" width="${w}" height="6" rx="3" fill="#d4cfe5"/>` +
      wheel(Math.min(26, w * 0.28)) +
      wheel(w - Math.min(26, w * 0.28)),
    ' style="overflow:visible"',
  );
}

/** One outlined place on the trailer: a soft dashed ghost of a crate, viewBox 0 0 60 60. */
export function slotSvg(): string {
  return svg(
    '0 0 60 60',
    `<rect x="5" y="5" width="50" height="50" rx="10" fill="#ffffff" opacity="0.5"/>` +
      `<rect x="5" y="5" width="50" height="50" rx="10" fill="none" stroke="#ffffff" stroke-width="4" stroke-dasharray="9 7" stroke-linecap="round"/>`,
  );
}

/** A sign on a post showing how many: the numeral and that many dots. viewBox 0 0 70 104. */
export function countSignSvg(n: number): string {
  let dots = '';
  const step = 9.6;
  const x0 = 35 - ((n - 1) * step) / 2;
  for (let i = 0; i < n; i += 1) dots += `<circle cx="${(x0 + i * step).toFixed(1)}" cy="57" r="3.6" fill="${palette.p2Deep}"/>`;
  return svg(
    '0 0 70 104',
    `<ellipse cx="35" cy="101" rx="16" ry="3" fill="${SHADOW}" opacity="0.14"/>` +
      `<rect x="31" y="56" width="8" height="46" rx="4" fill="#cfa184"/>` +
      `<rect x="3" y="5" width="64" height="66" rx="16" fill="#e6dcc8"/>` +
      `<rect x="3" y="2" width="64" height="64" rx="16" fill="${palette.paper}"/>` +
      `<text x="35" y="44" text-anchor="middle" font-size="42" font-weight="700" fill="${palette.ink}">${n}</text>` +
      dots,
  );
}

/** The loading dock the crates wait on: a chunky plank on short legs. viewBox 0 0 w 26. */
export function dockSvg(w: number): string {
  let posts = '';
  for (let x = 30; x < w - 20; x += 102) posts += `<rect x="${x}" y="12" width="12" height="14" rx="3" fill="#b98a70"/>`;
  return svg(
    `0 0 ${w} 26`,
    posts +
      `<rect x="0" y="3" width="${w}" height="16" rx="8" fill="#cfa184"/>` +
      `<rect x="0" y="0" width="${w}" height="12" rx="6" fill="#e6c3a3"/>` +
      `<rect x="10" y="2.5" width="${w - 20}" height="3.5" rx="1.75" fill="#f3dcc4"/>`,
  );
}

/* ---------- Car wash ---------- */

/** Six mud patches in character-box coordinates (viewBox 0 0 120 100), clear of the truck's eyes. */
export const MUD_SPOTS: ReadonlyArray<{ x: number; y: number; r: number }> = [
  { x: 21, y: 46, r: 11 },
  { x: 46, y: 58, r: 12 },
  { x: 59, y: 37, r: 9 },
  { x: 29, y: 77, r: 10 },
  { x: 76, y: 66, r: 10 },
  { x: 105, y: 69, r: 9 },
];

/** One mud patch: a soft brown splat, viewBox 0 0 40 40. */
export function mudSvg(variant: number): string {
  const rot = [0, 70, 150, 215, 290, 35][variant % 6];
  return svg(
    '0 0 40 40',
    `<g transform="rotate(${rot} 20 20)">` +
      `<path d="M20 4C27 3 34 8 35 16C38 20 37 28 31 31C28 36 20 38 14 35C7 35 2 28 4 21C2 14 7 7 13 7C15 5 17 4 20 4Z" fill="#b8916f"/>` +
      `<path d="M14 11C19 8 26 9 29 14C24 12 18 12 14 11Z" fill="#cfab8b"/>` +
      `<circle cx="34.5" cy="33" r="2.6" fill="#b8916f"/><circle cx="5" cy="9.5" r="2" fill="#b8916f"/>` +
      `</g>`,
  );
}

/** The wash arch: two soft posts and a top bar with little spray heads. viewBox 0 0 360 236. */
export const ARCH = { w: 360, h: 236 } as const;
export function washArchSvg(): string {
  let nozzles = '';
  for (let i = 0; i < 6; i += 1) nozzles += `<rect x="${72 + i * 40}" y="27" width="16" height="9" rx="4.5" fill="#9fd0f1"/>`;
  const post = (x: number): string =>
    `<rect x="${x}" y="20" width="24" height="212" rx="12" fill="#86cdd0"/>` +
    `<rect x="${x}" y="20" width="9" height="212" rx="4.5" fill="#aee1e0"/>` +
    `<rect x="${x - 5}" y="218" width="34" height="16" rx="8" fill="#63b5bd"/>`;
  const stripes = (x: number): string => {
    let s = '';
    for (let y = 58; y < 200; y += 34) s += `<rect x="${x}" y="${y}" width="24" height="12" fill="#fff7e8" opacity="0.75"/>`;
    return s;
  };
  return svg(
    `0 0 ${ARCH.w} ${ARCH.h}`,
    `<ellipse cx="180" cy="232" rx="176" ry="4" fill="${SHADOW}" opacity="0.1"/>` +
      post(6) +
      stripes(6) +
      post(330) +
      stripes(330) +
      `<rect x="0" y="4" width="360" height="28" rx="14" fill="#63b5bd"/>` +
      `<rect x="0" y="2" width="360" height="24" rx="12" fill="#86cdd0"/>` +
      `<rect x="10" y="5" width="340" height="8" rx="4" fill="#aee1e0"/>` +
      nozzles,
  );
}

/** The rinse: a soft curtain of water that sweeps across. viewBox 0 0 90 220. */
export function rinseSvg(): string {
  let drops = '';
  [10, 26, 42, 58, 73].forEach((x, i) => {
    drops += `<rect x="${x}" y="${(i % 2) * 14}" width="8" height="${204 - (i % 3) * 16}" rx="4" fill="#ffffff" opacity="0.9"/>`;
  });
  return svg('0 0 90 220', `<rect x="0" y="0" width="90" height="220" rx="36" fill="#a9def5" opacity="0.7"/>${drops}`);
}

/* ---------- Sound gems ---------- */

const GEM_TINTS = [
  { main: '#f9c3da', light: '#fde3ee', deep: '#ee9dbb' },
  { main: '#aee4e6', light: '#d6f3f2', deep: '#7fcfd4' },
  { main: '#ffe08a', light: '#fff1c9', deep: '#f5c452' },
];

/** A big cut gem, pale enough to carry a dark letter. viewBox 0 0 100 100. */
export function gemSvg(tint: number): string {
  const c = GEM_TINTS[tint % GEM_TINTS.length];
  const d = 'M28 5H72Q78 5 82 9L92 21Q96 26 96 32V60Q96 66 92 71L75 89Q71 93 65 93H35Q29 93 25 89L8 71Q4 66 4 60V32Q4 26 8 21L18 9Q22 5 28 5Z';
  return svg(
    '0 0 100 100',
    `<path d="${d}" fill="${c.deep}" transform="translate(0 5)"/>` +
      `<path d="${d}" fill="${c.main}"/>` +
      `<path d="M28 5H72Q78 5 82 9L92 21Q94.6 24 95.5 27H4.5Q5.4 24 8 21L18 9Q22 5 28 5Z" fill="${c.light}"/>` +
      `<rect x="19" y="27" width="62" height="48" rx="12" fill="${c.light}" opacity="0.55"/>`,
  );
}

/* ---------- Decorate ---------- */

const MANES: Record<ManeColor, [string, string, string]> = {
  pink: ['#fcc5db', '#f79ac0', '#e4749f'],
  aqua: ['#b9ede7', '#7fd8d6', '#4fbcc0'],
  gold: ['#ffe596', '#ffc94f', '#f2a531'],
  violet: ['#dcc8f8', '#b68ae8', '#8a5cc9'],
  rainbow: ['#ffd972', '#f79ac0', '#7fd8d6'],
};

/** A little lock of mane in the given colour, viewBox 0 0 60 60. */
export function maneSwatchSvg(color: ManeColor): string {
  const [light, main, deep] = MANES[color];
  const lock = (dx: number, fill: string): string =>
    `<path d="M${14 + dx} 10C${26 + dx} 4 ${38 + dx} 10 ${36 + dx} 24C${34 + dx} 34 ${24 + dx} 36 ${24 + dx} 46C${24 + dx} 51 ${27 + dx} 54 ${31 + dx} 55C${21 + dx} 58 ${11 + dx} 52 ${11 + dx} 41C${11 + dx} 31 ${21 + dx} 29 ${21 + dx} 21C${21 + dx} 16 ${18 + dx} 12 ${14 + dx} 10Z" fill="${fill}"/>`;
  if (color === 'rainbow') {
    return svg('0 0 60 60', lock(-6, paint.pink) + lock(2, paint.gold) + lock(10, paint.aqua) + lock(18, paint.violet));
  }
  return svg('0 0 60 60', lock(-2, deep) + lock(6, main) + lock(14, light));
}

/** A sticker, viewBox 0 0 60 60. */
export function stickerSvg(kind: StickerKind): string {
  const fill = { heart: '#f79ac0', star: palette.gold, moon: '#b9a6ee', flower: '#f8a8c6' }[kind];
  const deep = { heart: '#e4749f', star: palette.goldDeep, moon: '#9f89d8', flower: '#ee8fb4' }[kind];
  let body = '';
  if (kind === 'heart') {
    const d = 'M30 50C8 36 8 16 20 13C25 12 29 15 30 19C31 15 35 12 40 13C52 16 52 36 30 50Z';
    body = `<path d="${d}" fill="${deep}" transform="translate(0 2.5)"/><path d="${d}" fill="${fill}"/><ellipse cx="21" cy="21" rx="4.6" ry="3" fill="#fcc5db" transform="rotate(-30 21 21)"/>`;
  } else if (kind === 'star') {
    const d = starPath(30, 31, 20);
    body = `<path d="${d}" fill="${deep}" stroke="${deep}" stroke-width="6" stroke-linejoin="round" transform="translate(0 2.5)"/><path d="${d}" fill="${fill}" stroke="${fill}" stroke-width="6" stroke-linejoin="round"/><circle cx="24" cy="25" r="3.2" fill="#fff1c9"/>`;
  } else if (kind === 'moon') {
    const d = 'M36 8A22 22 0 1 0 52 40A18 18 0 0 1 36 8Z';
    body = `<path d="${d}" fill="${deep}" transform="translate(0 2.5)"/><path d="${d}" fill="${fill}"/><circle cx="22" cy="24" r="3" fill="#dcd2f8"/>`;
  } else {
    let petals = '';
    for (let i = 0; i < 5; i += 1) {
      const a = ((-90 + i * 72) * Math.PI) / 180;
      petals += `<circle cx="${(30 + 13 * Math.cos(a)).toFixed(1)}" cy="${(30 + 13 * Math.sin(a)).toFixed(1)}" r="10.5" fill="${fill}"/>`;
    }
    body = `<g transform="translate(0 2.5)" opacity="0.9">${petals.replaceAll(fill, deep)}</g>${petals}<circle cx="30" cy="30" r="7.5" fill="${palette.gold}"/>`;
  }
  return svg('0 0 60 60', body);
}

export const CROWN_KINDS: readonly CrownKind[] = ['gold', 'flowers', 'stars'];
export const MANE_COLORS: readonly ManeColor[] = ['pink', 'aqua', 'gold', 'violet', 'rainbow'];
export const STICKER_KINDS: readonly StickerKind[] = ['heart', 'star', 'moon', 'flower'];

/** A round rug for the unicorn to stand on, viewBox 0 0 220 40. */
export function rugSvg(): string {
  return svg(
    '0 0 220 40',
    `<ellipse cx="110" cy="22" rx="108" ry="17" fill="#c9a6f2" opacity="0.55"/><ellipse cx="110" cy="20" rx="96" ry="13.5" fill="#eadcfb" opacity="0.9"/><ellipse cx="110" cy="19" rx="70" ry="8.5" fill="#ffffff" opacity="0.55"/>`,
  );
}

/* ---------- Shared breath ---------- */

/** The paper lantern (without its glow), viewBox 0 0 100 130; its centre is (50, 62). */
export function lanternSvg(): string {
  return svg(
    '0 0 100 130',
    `<rect x="41" y="4" width="18" height="10" rx="4" fill="#e7a86a"/>` +
      `<path d="M50 4Q50 0 54 0" fill="none" stroke="#e7a86a" stroke-width="2.4" stroke-linecap="round"/>` +
      `<path d="M50 10C82 10 92 38 92 62C92 86 82 114 50 114C18 114 8 86 8 62C8 38 18 10 50 10Z" fill="#ffc98a"/>` +
      `<path d="M50 10C70 10 76 38 76 62C76 86 70 114 50 114C30 114 24 86 24 62C24 38 30 10 50 10Z" fill="#ffdb9f"/>` +
      `<path d="M50 10C58 10 61 38 61 62C61 86 58 114 50 114C42 114 39 86 39 62C39 38 42 10 50 10Z" fill="#ffecc0"/>` +
      `<ellipse class="act-lantern-core" cx="50" cy="66" rx="17" ry="24" fill="#fffbe6" opacity="0.85"/>` +
      `<rect x="38" y="110" width="24" height="9" rx="4" fill="#e7a86a"/>` +
      `<path d="M46 119V127M54 119V125" fill="none" stroke="#f2b233" stroke-width="2.4" stroke-linecap="round"/>`,
    ' style="overflow:visible"',
  );
}

/** The lantern's warm halo: flat stacked discs, no blur. viewBox 0 0 200 200. */
export function haloSvg(): string {
  return svg(
    '0 0 200 200',
    `<circle cx="100" cy="100" r="98" fill="#ffe89a" opacity="0.12"/><circle cx="100" cy="100" r="78" fill="#ffe89a" opacity="0.16"/><circle cx="100" cy="100" r="58" fill="#fff0b0" opacity="0.22"/>`,
  );
}

/* ---------- Backdrops (full stage, static) ---------- */

const X0 = -80;
const W = 860;

function cloud(x: number, y: number, s: number, opacity = 0.9): string {
  return `<g transform="translate(${x} ${y}) scale(${s})" opacity="${opacity}"><ellipse cx="0" cy="0" rx="26" ry="11" fill="#ffffff"/><circle cx="-10" cy="-7" r="10" fill="#ffffff"/><circle cx="6" cy="-10" r="13" fill="#ffffff"/></g>`;
}

function flower(x: number, y: number, fill: string, s = 1): string {
  let petals = '';
  for (let i = 0; i < 5; i += 1) {
    const a = ((-90 + i * 72) * Math.PI) / 180;
    petals += `<circle cx="${(3.2 * Math.cos(a)).toFixed(1)}" cy="${(3.2 * Math.sin(a)).toFixed(1)}" r="2.6" fill="${fill}"/>`;
  }
  return `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-0.9" y="0" width="1.8" height="9" rx="0.9" fill="#8fd3a0"/>${petals}<circle cx="0" cy="0" r="1.7" fill="${palette.gold}"/></g>`;
}

/** Player two's track: a tidy workshop yard on a bright afternoon. */
function yardBackdrop(): string {
  const g = uid('actsky');
  let fence = '';
  for (let x = X0; x < X0 + W; x += 22) fence += `<rect x="${x + 2}" y="172" width="16" height="36" rx="6" fill="#fff7e8"/>`;
  const tyre = (cx: number, cy: number): string =>
    `<rect x="${cx - 21}" y="${cy - 8}" width="42" height="16" rx="8" fill="#625d80"/><rect x="${cx - 21}" y="${cy - 8}" width="42" height="6" rx="3" fill="#7d7899"/>`;
  const cone = (x: number, y: number): string =>
    `<path d="M${x - 9} ${y}L${x - 3} ${y - 24}Q${x} ${y - 28} ${x + 3} ${y - 24}L${x + 9} ${y}Z" fill="#ffb070"/><rect x="${x - 6.5}" y="${y - 14}" width="13" height="5" fill="#fff7e8"/><rect x="${x - 13}" y="${y - 3}" width="26" height="6" rx="3" fill="#f0995a"/>`;
  return svg(
    STAGE_VIEWBOX,
    `<defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe3f6"/><stop offset="1" stop-color="#e6f5f4"/></linearGradient></defs>` +
      `<rect x="${X0}" y="0" width="${W}" height="220" fill="url(#${g})"/>` +
      cloud(92, 96, 1.1, 0.85) +
      cloud(610, 78, 0.9, 0.8) +
      `<path d="M${X0} 190Q60 120 220 168Q360 118 520 166Q640 128 ${X0 + W} 176V230H${X0}Z" fill="#c3e6cf"/>` +
      `<path d="M${X0} 200Q120 150 300 186Q470 150 ${X0 + W} 192V230H${X0}Z" fill="#b5dfc0"/>` +
            fence +
      `<rect x="${X0}" y="188" width="${W}" height="6" rx="3" fill="#ecdcc4" opacity="0.9"/>` +
      `<rect x="${X0}" y="206" width="${W}" height="190" fill="#f1e7d6"/>` +
      `<rect x="${X0}" y="206" width="${W}" height="10" fill="#e3d6c0"/>` +
      `<path d="M${X0} 262Q200 246 420 258Q620 268 ${X0 + W} 252V396H${X0}Z" fill="#f7efe1"/>` +
      // soft painted lane marks
      `<rect x="150" y="372" width="60" height="7" rx="3.5" fill="#ffffff" opacity="0.7"/><rect x="317" y="372" width="60" height="7" rx="3.5" fill="#ffffff" opacity="0.7"/><rect x="484" y="372" width="60" height="7" rx="3.5" fill="#ffffff" opacity="0.7"/>` +
      // tidy props in the scenery bleed
      tyre(-42, 240) +
      tyre(-42, 226) +
      tyre(-42, 212) +
      cone(-36, 330) +
      cone(732, 236) +
      `<rect x="706" y="300" width="52" height="30" rx="8" fill="#f08a8a"/><rect x="706" y="300" width="52" height="11" rx="5.5" fill="#f8ada4"/><rect x="724" y="292" width="16" height="10" rx="5" fill="#9892b6"/>`,
    ' preserveAspectRatio="xMidYMid slice"',
  );
}

/** Player one's track: a castle garden. */
function gardenBackdrop(): string {
  const g = uid('actsky');
  const tower = (x: number, y: number, w: number, h: number, roof: string): string =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#ece4fa"/>` +
    `<path d="M${x - 6} ${y + 4}L${x + w / 2 - 2} ${y - w * 0.9}Q${x + w / 2} ${y - w * 0.95} ${x + w / 2 + 2} ${y - w * 0.9}L${x + w + 6} ${y + 4}Z" fill="${roof}"/>` +
    `<rect x="${x + w / 2 - 5}" y="${y + 16}" width="10" height="16" rx="5" fill="#d9cdf3"/>`;
  let hedge = '';
  for (let x = X0; x < X0 + W; x += 46) hedge += `<circle cx="${x + 23}" cy="206" r="27" fill="#a5d8ae"/><circle cx="${x + 10}" cy="196" r="12" fill="#bfe6c2"/>`;
  const blooms =
    flower(-40, 250, '#f8a8c6', 1.6) +
    flower(-16, 300, '#fffdf6', 1.5) +
    flower(-52, 340, '#cdb7f2', 1.6) +
    flower(716, 262, '#fffdf6', 1.6) +
    flower(744, 318, '#f8a8c6', 1.6) +
    flower(712, 356, '#ffd972', 1.5) +
    flower(238, 378, '#fffdf6', 1.2) +
    flower(458, 380, '#f8a8c6', 1.2);
  return svg(
    STAGE_VIEWBOX,
    `<defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe2fb"/><stop offset="1" stop-color="#fbeaf3"/></linearGradient></defs>` +
      `<rect x="${X0}" y="0" width="${W}" height="230" fill="url(#${g})"/>` +
      cloud(560, 92, 1, 0.8) +
      cloud(150, 84, 0.8, 0.7) +
      `<path d="M${X0} 186Q80 130 240 170Q400 126 560 168Q680 140 ${X0 + W} 172V230H${X0}Z" fill="#d6ecd9"/>` +
      // far castle, pale so it sits behind everything
      `<g opacity="0.9">${tower(36, 118, 34, 90, '#d9c4f6')}${tower(92, 140, 46, 70, '#f6c3d8')}${tower(602, 124, 36, 86, '#f6c3d8')}${tower(548, 146, 44, 64, '#d9c4f6')}</g>` +
      hedge +
      `<rect x="${X0}" y="212" width="${W}" height="184" fill="#cdeab6"/>` +
      `<path d="M${X0} 256Q180 238 400 252Q600 264 ${X0 + W} 246V396H${X0}Z" fill="#d8f0c4"/>` +
      `<path d="M${X0} 396V352Q200 336 347 344Q520 352 ${X0 + W} 338V396Z" fill="#c3e6aa" opacity="0.7"/>` +
      blooms,
    ' preserveAspectRatio="xMidYMid slice"',
  );
}

/** The shared star: a dusk sky with soft hills and the first lit windows. */
function duskBackdrop(): string {
  const g = uid('actsky');
  const stars = [
    [40, 100, 2.2],
    [128, 150, 1.6],
    [212, 96, 1.8],
    [520, 104, 2],
    [600, 152, 1.6],
    [668, 92, 2.2],
    [-40, 140, 1.8],
    [740, 130, 1.8],
    [300, 138, 1.4],
    [430, 150, 1.4],
  ]
    .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff6d6" opacity="0.85"/>`)
    .join('');
  const cottage = (x: number, y: number): string =>
    `<rect x="${x}" y="${y}" width="34" height="24" rx="4" fill="#6f65a8"/><path d="M${x - 5} ${y + 3}L${x + 17} ${y - 14}L${x + 39} ${y + 3}Z" fill="#5d5496"/><rect x="${x + 12}" y="${y + 8}" width="10" height="10" rx="3" fill="#ffe08a"/>`;
  return svg(
    STAGE_VIEWBOX,
    `<defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6f6bb5"/><stop offset="0.55" stop-color="#b08fc9"/><stop offset="1" stop-color="#f7c3a6"/></linearGradient></defs>` +
      `<rect x="${X0}" y="0" width="${W}" height="300" fill="url(#${g})"/>` +
      stars +
      `<circle cx="596" cy="118" r="15" fill="#fff3cf" opacity="0.9"/><circle cx="602" cy="113" r="13" fill="#8f82c2"/>` +
      `<path d="M${X0} 262Q40 196 200 236Q340 190 470 232Q600 196 ${X0 + W} 240V300H${X0}Z" fill="#9c8fd0"/>` +
      cottage(178, 232) +
      cottage(470, 228) +
      `<path d="M${X0} 284Q120 240 320 272Q500 240 ${X0 + W} 270V396H${X0}Z" fill="#7f79bd"/>` +
      `<path d="M${X0} 326Q200 296 420 316Q620 330 ${X0 + W} 304V396H${X0}Z" fill="#6f6aae"/>` +
      `<path d="M${X0} 368Q240 346 460 360Q640 368 ${X0 + W} 352V396H${X0}Z" fill="#625d9f"/>`,
    ' preserveAspectRatio="xMidYMid slice"',
  );
}

export function backdropSvg(track: 'p1' | 'p2' | 'both'): string {
  return track === 'p2' ? yardBackdrop() : track === 'p1' ? gardenBackdrop() : duskBackdrop();
}

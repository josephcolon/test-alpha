/**
 * Cloth, paint and wallpaper for anything a child makes. CONTRACT.
 *
 *   cloth((fill) => path(d, fill), fabric)     any shape, covered in a fabric
 *   swatchSvg(fabric)                          a round sample for a button
 *   dyeSvg(color)                              a blob of paint for a button
 *
 * A fabric is a colour, a pattern in a second colour and a surface (texture).
 * It is drawn as an SVG <pattern> (its own unique id every time) with the
 * surface laid over the same shape, so it works on any outline at any size.
 * No filters and no masks.
 *
 * `scale` is the size of one pattern repeat: 1 suits the 120 x 100 character
 * box. For a drawing whose viewBox is k times bigger pass k.
 */
import { uid } from '../core/dom';
import type { DyeColor, Fabric, Print, Stamp, TextureKind, Trim } from '../core/types';
import { circle, ellipse, group, mix, n, path, rect, soft, sparkle, starPath, stroke, svg } from './toy';

/** Every dye as a CSS colour, with its deeper and lighter tone. */
export const DYE: Record<DyeColor, string> = {
  red: '#f1837e',
  orange: '#ffb070',
  yellow: '#ffd65e',
  green: '#8fd3a0',
  aqua: '#7fd8d6',
  blue: '#6fb4ee',
  purple: '#b99aee',
  pink: '#f79ac0',
  white: '#fffaf2',
  brown: '#c79a78',
  gold: '#f7c04a',
  silver: '#cfcfe2',
};
const DEEP: Partial<Record<DyeColor, string>> = { white: '#ecdcd6', yellow: '#efb63c', gold: '#dd9a2c', silver: '#a9a8c6' };
/** The shade of a dye: toy lips, folds, soles. */
export const dyeDeep = (c: DyeColor): string => DEEP[c] ?? mix(DYE[c], '#6a4c86', 0.24);
export const dyeLight = (c: DyeColor): string => mix(DYE[c], '#ffffff', 0.5);

/** Two dyes stirred together, the way paint pots mix (used by paint-mixing jobs). Same dye in, same dye out. */
export function mixDyes(a: DyeColor, b: DyeColor): DyeColor {
  if (a === b) return a;
  const key = [a, b].sort().join('+');
  const known: Record<string, DyeColor> = {
    'red+yellow': 'orange',
    'blue+yellow': 'green',
    'blue+red': 'purple',
    'red+white': 'pink',
    'blue+green': 'aqua',
    'blue+pink': 'purple',
    'pink+yellow': 'orange',
    'aqua+yellow': 'green',
  };
  if (known[key]) return known[key];
  // White only softens: the colour stays itself.
  if (a === 'white') return b;
  if (b === 'white') return a;
  return 'brown';
}

/* ---------- Pattern tiles ---------- */

interface Tile {
  w: number;
  h: number;
  body: string;
}
const heart = (x: number, y: number, s: number, fill: string): string =>
  path(`M${n(x)} ${n(y + 3.6 * s)}C${n(x - 6 * s)} ${n(y - 0.6 * s)} ${n(x - 3.4 * s)} ${n(y - 4.8 * s)} ${n(x)} ${n(y - 1.6 * s)}C${n(x + 3.4 * s)} ${n(y - 4.8 * s)} ${n(x + 6 * s)} ${n(y - 0.6 * s)} ${n(x)} ${n(y + 3.6 * s)}Z`, fill);
const daisy = (x: number, y: number, s: number, fill: string, eye: string): string => {
  let out = '';
  for (let i = 0; i < 5; i += 1) {
    const a = ((i * 72 - 90) * Math.PI) / 180;
    out += circle(x + 1.9 * s * Math.cos(a), y + 1.9 * s * Math.sin(a), 1.35 * s, fill);
  }
  return out + circle(x, y, 1.1 * s, eye);
};

/** One stamped shape about `s` units in radius, centred on (x, y): used on cloth, on the stamps and on the printing table. */
export function stampMark(st: Stamp, x: number, y: number, s: number): string {
  const c = DYE[st.color];
  const k = s / 10;
  const put = (body: string): string => group(null, body, { transform: `translate(${n(x)} ${n(y)}) scale(${n(k)})` });
  switch (st.shape) {
    case 'star':
      return put(soft(starPath(0, 0.6, 8.6), c, 2.6));
    case 'heart':
      return put(path('M0 9C-15 -1 -11 -10.5 -5 -9.6C-2.4 -9.2 -0.6 -7.4 0 -5.4C0.6 -7.4 2.4 -9.2 5 -9.6C11 -10.5 15 -1 0 9Z', c));
    case 'flower':
      return put(daisy(0, 0, 2.9, c, st.color === 'yellow' || st.color === 'gold' ? '#fffaf2' : '#ffd65e'));
    case 'moon':
      return put(path('M3.4 -9.4A9.6 9.6 0 1 0 9.4 4.4A8 8 0 0 1 3.4 -9.4Z', c));
    case 'leaf':
      return put(path('M-8.4 8.4C-10.4 -4 -2 -9.6 9 -9C9.6 2 4 10.4 -8.4 8.4Z', c) + stroke('M-6 6L4.4 -4.4', dyeDeep(st.color), 1.4));
    case 'drop':
      return put(path('M0 -10C4 -4 7.6 -0.6 7.6 3.4A7.6 7 0 0 1 -7.6 3.4C-7.6 -0.6 -4 -4 0 -10Z', c));
    case 'gem':
      return put(soft('M0 -8L7.4 0L0 8L-7.4 0Z', c, 2.4) + path('M0 -8L7.4 0H-7.4Z', '#ffffff', { opacity: 0.35 }));
    default:
      return put(circle(0, 0, 8.4, c));
  }
}

/** A player's own print: the unit runs along the row, over two rows ('steps' shifts the second by one stamp). */
function printTile(p: Print): Tile {
  const step = 9.4;
  const w = step * p.unit.length;
  let body = '';
  for (let r = 0; r < 2; r += 1)
    for (let i = 0; i < p.unit.length; i += 1) {
      const st = p.unit[(i + (p.rows === 'steps' ? r : 0)) % p.unit.length];
      body += stampMark(st, step * (i + 0.5), step * (r + 0.5), 3.7);
    }
  return { w, h: step * 2, body };
}

function tile(f: Fabric): Tile {
  if (f.print) return printTile(f.print);
  // A pattern in the cloth's own colour still shows, as a deeper tone.
  const a = f.accent === f.color ? dyeDeep(f.color) : DYE[f.accent];
  switch (f.pattern) {
    case 'plain':
      return { w: 20, h: 20, body: '' };
    case 'stripes':
      return { w: 8, h: 8, body: rect(4, 0, 4, 8, 0, a) };
    case 'dots':
      return { w: 10, h: 10, body: circle(2.5, 2.5, 2, a) + circle(7.5, 7.5, 2, a) };
    case 'stars':
      return { w: 13, h: 13, body: soft(starPath(3.6, 3.8, 2.7), a, 0.7) + soft(starPath(10.1, 10.2, 2.7), a, 0.7) };
    case 'hearts':
      return { w: 12, h: 12, body: heart(3.2, 3.4, 0.68, a) + heart(9.2, 9.4, 0.68, a) };
    case 'checks':
      return { w: 9, h: 9, body: rect(0, 0, 4.5, 4.5, 0, a) + rect(4.5, 4.5, 4.5, 4.5, 0, a) };
    case 'waves':
      return { w: 12, h: 7, body: stroke('M-3 3.5Q0 0.4 3 3.5T9 3.5T15 3.5', a, 2.1, { 'stroke-linecap': 'butt' }) };
    case 'scales':
      return {
        w: 9,
        h: 9,
        body:
          stroke('M0 0A4.5 4.5 0 0 0 9 0', a, 1.3) +
          stroke('M-4.5 4.5A4.5 4.5 0 0 0 4.5 4.5A4.5 4.5 0 0 0 13.5 4.5', a, 1.3),
      };
    case 'flowers': {
      const eye = f.color === 'yellow' || f.accent === 'yellow' ? '#ef8f7a' : '#ffd65e';
      return { w: 14, h: 14, body: daisy(4, 4, 1.05, a, eye) + daisy(11, 11, 1.05, a, eye) };
    }
    case 'zigzag':
      return { w: 9, h: 8, body: stroke('M-1 6L4.5 1.6L10 6', a, 2.2, { 'stroke-linecap': 'butt' }) };
  }
}

/* ---------- Surfaces ---------- */

/** The surface laid over the cloth: [definitions, fill], or null for plain cotton. */
function surface(texture: TextureKind, color: DyeColor, scale: number): [string, string] | null {
  const id = uid('rhs');
  const ref = `url(#${id})`;
  const stops = (list: Array<[number, string, number]>): string =>
    list.map(([at, c, o]) => `<stop offset="${at}" stop-color="${c}" stop-opacity="${o}"/>`).join('');
  const pat = (w: number, h: number, body: string): string =>
    `<pattern id="${id}" width="${w}" height="${h}" patternUnits="userSpaceOnUse" patternTransform="scale(${n(scale)})">${body}</pattern>`;
  const deep = dyeDeep(color);
  switch (texture) {
    case 'cotton':
      return null;
    // Deep and soft: dark folds with a gentle bloom of light between them.
    case 'velvet':
      return [
        `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0.35">${stops([
          [0, '#5a3a80', 0.36], [0.2, '#ffffff', 0.2], [0.4, '#5a3a80', 0.34], [0.62, '#ffffff', 0.18], [0.82, '#5a3a80', 0.36], [1, '#5a3a80', 0.2],
        ])}</linearGradient>`,
        ref,
      ];
    // Shiny: crisp bright bands.
    case 'satin':
      return [
        `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0.8">${stops([
          [0, '#ffffff', 0], [0.22, '#ffffff', 0.1], [0.3, '#ffffff', 0.85], [0.38, '#ffffff', 0.12], [0.6, '#ffffff', 0], [0.68, '#ffffff', 0.6], [0.74, '#ffffff', 0.05], [1, deep, 0.35],
        ])}</linearGradient>`,
        ref,
      ];
    case 'sparkle':
      return [
        pat(15, 14, sparkle(3.6, 4, 3, '#ffffff') + sparkle(11.4, 10.6, 2.3, '#fff3b0') + circle(10, 2.6, 0.75, '#ffffff') + circle(3, 11.4, 0.85, '#fff3b0') + circle(7.2, 7.4, 0.55, '#ffffff')),
        ref,
      ];
    // Rows of little V stitches.
    case 'knit':
      return [
        pat(5, 4.4, stroke('M0.5 0.4L2.5 2.9L4.5 0.4', deep, 1.25, { opacity: 0.75 }) + stroke('M0.5 2.6L2.5 5.1L4.5 2.6', '#ffffff', 0.8, { opacity: 0.55 }) + stroke('M0.5 -1.8L2.5 0.7L4.5 -1.8', '#ffffff', 0.8, { opacity: 0.55 })),
        ref,
      ];
    // Woolly curls.
    case 'fluffy':
      return [
        pat(9, 8, stroke('M1 3.4A1.8 1.8 0 1 1 4.4 3.8A1.3 1.3 0 0 1 2.6 3.4', '#ffffff', 1, { opacity: 0.85 }) + stroke('M5.4 7.2A1.8 1.8 0 1 1 8.8 7.6A1.3 1.3 0 0 1 7 7.2', deep, 1, { opacity: 0.6 })),
        ref,
      ];
  }
}

export interface ClothOpts {
  /** Size of the pattern (default 1, for the 120 x 100 character box). */
  scale?: number;
  /** Turn the pattern (degrees). */
  angle?: number;
}

/** The fills of a fabric, for drawings that place them by hand: put `defs` in the same SVG, then fill the shape with each layer in turn. */
export function fabricPaint(f: Fabric, opts: ClothOpts = {}): { defs: string; layers: string[] } {
  const scale = opts.scale ?? 1;
  const base = DYE[f.color] ?? DYE.pink;
  const layers: string[] = [];
  let defs = '';
  if (f.pattern === 'plain' && !f.print) layers.push(base);
  else {
    const id = uid('rhf');
    const t = tile(f);
    defs += `<pattern id="${id}" width="${t.w}" height="${t.h}" patternUnits="userSpaceOnUse" patternTransform="rotate(${n(opts.angle ?? 0)}) scale(${n(scale)})">${rect(-1, -1, t.w + 2, t.h + 2, 0, base)}${t.body}</pattern>`;
    layers.push(`url(#${id})`);
  }
  const s = surface(f.texture, f.color, scale);
  if (s) {
    defs += s[0];
    layers.push(s[1]);
  }
  return { defs: defs ? `<defs>${defs}</defs>` : '', layers };
}

/**
 * Cover any shape in a fabric. `draw` returns the shape with the given fill;
 * it is drawn once for the cloth and once more for its surface.
 */
export function cloth(draw: (fill: string) => string, f: Fabric, opts: ClothOpts = {}): string {
  const { defs, layers } = fabricPaint(f, opts);
  return defs + layers.map(draw).join('');
}

/** A trim along an edge given as points (character units): lace, ribbon, pompoms, stars or gems. */
export function trimAlong(points: ReadonlyArray<readonly [number, number]>, trim: Trim | null, size = 1): string {
  if (!trim || trim.kind === 'none' || points.length < 2) return '';
  const c = DYE[trim.color];
  const d = dyeDeep(trim.color);
  const line = `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}`;
  if (trim.kind === 'ribbon') return stroke(line, d, 3.4 * size) + stroke(line, c, 2.2 * size);
  // Beads at even steps along the line.
  const step = (trim.kind === 'lace' ? 3.4 : trim.kind === 'pompoms' ? 6 : 6.6) * size;
  let total = 0;
  for (let i = 1; i < points.length; i += 1) total += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  const count = Math.max(2, Math.round(total / step));
  const at = (dist: number): [number, number] => {
    let left = dist;
    for (let i = 1; i < points.length; i += 1) {
      const [x0, y0] = points[i - 1];
      const [x1, y1] = points[i];
      const len = Math.hypot(x1 - x0, y1 - y0);
      if (left <= len || i === points.length - 1) {
        const t = len === 0 ? 0 : Math.min(1, left / len);
        return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
      }
      left -= len;
    }
    return [points[0][0], points[0][1]];
  };
  let out = trim.kind === 'lace' ? '' : stroke(line, d, 1.1 * size);
  for (let i = 0; i <= count; i += 1) {
    const [x, y] = at((total * i) / count);
    if (trim.kind === 'lace') out += circle(x, y, 2.3 * size, c) + circle(x, y, 0.8 * size, d, { opacity: 0.7 });
    else if (trim.kind === 'pompoms') out += circle(x, y, 2.7 * size, d) + circle(x - 0.3 * size, y - 0.4 * size, 2.2 * size, c) + circle(x - 0.9 * size, y - 1.1 * size, 0.7 * size, '#ffffff', { opacity: 0.8 });
    else if (trim.kind === 'stars') out += soft(starPath(x, y, 2.6 * size), c, 0.8 * size);
    else out += soft(`M${n(x)} ${n(y - 2.3 * size)}L${n(x + 2 * size)} ${n(y)}L${n(x)} ${n(y + 2.3 * size)}L${n(x - 2 * size)} ${n(y)}Z`, c, 0.8 * size) + circle(x - 0.4 * size, y - 0.6 * size, 0.6 * size, '#ffffff', { opacity: 0.9 });
  }
  return out;
}

/** A round sample of a fabric, for a swatch button (viewBox 0 0 60 60). */
export function swatchSvg(f: Fabric): string {
  return svg(
    '0 0 60 60',
    circle(30, 32.5, 26, dyeDeep(f.color)) + cloth((fill) => circle(30, 29.5, 26, fill), f, { scale: 1.35 }) + (f.texture === 'cotton' ? ellipse(21, 15, 8, 4.4, '#ffffff', { opacity: 0.35, transform: 'rotate(-28 21 15)' }) : ''),
  );
}

/** A square of the same cloth, folded at one corner (viewBox 0 0 60 60). */
export function clothSampleSvg(f: Fabric): string {
  return svg(
    '0 0 60 60',
    rect(5, 8, 50, 49, 8, dyeDeep(f.color)) + cloth((fill) => rect(5, 4, 50, 49, 8, fill), f, { scale: 1.35 }) + path('M55 38V45Q55 53 47 53H40Z', dyeLight(f.color)),
  );
}

/** A blob of paint for a colour button (viewBox 0 0 60 60). */
export function dyeSvg(c: DyeColor): string {
  const blob = 'M30 5C44 3 56 13 55 27C57 41 46 55 31 54C16 57 4 45 5 30C3 16 16 4 30 5Z';
  return svg('0 0 60 60', path(blob, dyeDeep(c), { transform: 'translate(0 3)' }) + path(blob, DYE[c]) + ellipse(20, 17, 8, 4.6, '#ffffff', { opacity: 0.55, transform: 'rotate(-32 20 17)' }));
}

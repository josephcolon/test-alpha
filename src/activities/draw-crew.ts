/**
 * The animals of jewel-maker and winter-wardrobe: one soft toy body, standing
 * and facing the front, with the ears, face and colours of eight animals, and
 * everything they can put on. Pure SVG markup.
 *
 * One box for all of them: viewBox "0 -24 120 180", standing on y = 150.
 */
import { charm, treasure, type CharmShape } from '../art/treasures';
import { DYE, dyeDeep, dyeLight } from '../art';
import { circle, ellipse, flipAbout, group, n, path, rect, shadow, soft, starPath, stroke, svg } from '../art/toy';
import { uid } from '../core/dom';
import type { DyeColor } from '../core/types';

export const CREW = { w: 120, h: 180, top: -24, groundY: 150 } as const;
export const ANIMALS = ['bear', 'bunny', 'fox', 'penguin', 'mouse', 'deer', 'seal', 'otter'] as const;
export type Animal = (typeof ANIMALS)[number];

interface Look {
  fur: string;
  deep: string;
  /** Tummy, muzzle, the inside of an ear. */
  pale: string;
  ear: string;
  cheek: string;
  nose: string;
}
const LOOKS: Record<Animal, Look> = {
  bear: { fur: '#c99a76', deep: '#ad7e5c', pale: '#f3dcc2', ear: '#f0b9a4', cheek: '#f29a8c', nose: '#6b4a44' },
  bunny: { fur: '#e6d9ee', deep: '#c4b3d6', pale: '#fffaf5', ear: '#f9bfd2', cheek: '#f79ac0', nose: '#ee86a6' },
  fox: { fur: '#f3a066', deep: '#dc8349', pale: '#fff4e6', ear: '#8a5a50', cheek: '#f08a78', nose: '#5c4550' },
  penguin: { fur: '#6d7fb8', deep: '#56679f', pale: '#fdfaf4', ear: '#ffb35c', cheek: '#f7a3b0', nose: '#ffb35c' },
  mouse: { fur: '#b9b6cc', deep: '#9c98b6', pale: '#f3eff8', ear: '#f7bccd', cheek: '#f79ab0', nose: '#ee86a6' },
  deer: { fur: '#d9a878', deep: '#bd8a5c', pale: '#fbeedb', ear: '#f5c7b4', cheek: '#f29a8c', nose: '#6b4a44' },
  seal: { fur: '#9db4d8', deep: '#8098c2', pale: '#e6eefa', ear: '#9db4d8', cheek: '#f7a3b8', nose: '#565378' },
  otter: { fur: '#a98068', deep: '#8d6651', pale: '#f0dcc6', ear: '#c9a088', cheek: '#ee9484', nose: '#54424a' },
};

/** A colour as one letter, for things kept in one short word. New colours only ever go at the end. */
const LETTERS: readonly DyeColor[] = ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'aqua', 'brown', 'white', 'gold', 'silver'];
export const letter = (c: DyeColor): string => String.fromCharCode(97 + LETTERS.indexOf(c));
export const colorOf = (l: string): DyeColor | null => LETTERS[l.charCodeAt(0) - 97] ?? null;

/* ---------- Knitting ---------- */

export const MOTIFS = ['plain', 'dots', 'zigzag', 'hearts', 'flakes'] as const;
export type Motif = (typeof MOTIFS)[number];
/** One row of knitting: its yarn, and what is worked into it. */
export interface KnitRow {
  color: DyeColor;
  motif: Motif;
}
/** The yarn a motif is worked in: it always shows. */
export const motifInk = (c: DyeColor): DyeColor => (c === 'white' || c === 'silver' ? 'red' : 'white');

/** One row, `w` wide and `h` high, its top left at (0, y): rows of little V stitches. */
export function knitRow(r: KnitRow, w: number, h: number, y = 0): string {
  const s = h * 0.62;
  const count = Math.ceil(w / s);
  let v = '';
  for (let i = 0; i < count; i += 1) v += `M${n(i * s + s * 0.16)} ${n(y + h * 0.2)}L${n(i * s + s * 0.5)} ${n(y + h * 0.78)}L${n(i * s + s * 0.84)} ${n(y + h * 0.2)}`;
  const ink = DYE[motifInk(r.color)];
  let more = '';
  if (r.motif !== 'plain') {
    const every = h * 1.24;
    for (let k = 0, x = every / 2; x < w + every / 2; k += 1, x += every) {
      const cy = y + h * 0.5;
      if (r.motif === 'dots') more += circle(x, cy, h * 0.22, ink);
      else if (r.motif === 'hearts') more += path(`M${n(x)} ${n(cy + h * 0.32)}C${n(x - h * 0.56)} ${n(cy - h * 0.06)} ${n(x - h * 0.3)} ${n(cy - h * 0.42)} ${n(x)} ${n(cy - h * 0.14)}C${n(x + h * 0.3)} ${n(cy - h * 0.42)} ${n(x + h * 0.56)} ${n(cy - h * 0.06)} ${n(x)} ${n(cy + h * 0.32)}Z`, ink);
      else if (r.motif === 'flakes') more += [0, 60, 120].map((a) => rect(x - h * 0.36, cy - h * 0.055, h * 0.72, h * 0.11, h * 0.05, ink, { transform: `rotate(${a} ${n(x)} ${n(cy)})` })).join('');
      else more += stroke(`M${n(x - every / 2)} ${n(cy + h * 0.24)}L${n(x)} ${n(cy - h * 0.24)}L${n(x + every / 2)} ${n(cy + h * 0.24)}`, ink, h * 0.17, { 'stroke-linecap': 'butt' });
    }
  }
  return rect(0, y - 0.2, w, h + 0.4, 0, dyeDeep(r.color)) + stroke(v, DYE[r.color], h * 0.34) + stroke(v, dyeLight(r.color), h * 0.08, { opacity: 0.6 }) + more;
}
/** The whole piece as a fill: the first row knitted is the lowest. `top` and `height` are where it lies on the drawing. */
function knitFill(rows: readonly KnitRow[], top: number, height: number): { defs: string; fill: string } {
  const id = uid('rhk');
  const h = height / rows.length;
  const w = h * 1.24 * 4;
  const body = [...rows].reverse().map((r, i) => knitRow(r, w, h, i * h)).join('');
  return { defs: `<defs><pattern id="${id}" width="${n(w)}" height="${n(height)}" patternUnits="userSpaceOnUse" patternTransform="translate(60 ${n(top)})">${body}</pattern></defs>`, fill: `url(#${id})` };
}

/* ---------- Clothes ---------- */

export const DECOS = ['button', 'heart', 'star', 'flower', 'tree'] as const;
export type Deco = (typeof DECOS)[number];
/** Something sewn on: where it sits on the sweater's front (crew units). */
export interface Sewn {
  kind: Deco;
  color: DyeColor;
  x: number;
  y: number;
}
export interface HatLook {
  color: DyeColor;
  /** Its band. */
  band: DyeColor;
  /** The yarns wound into the pompom. */
  pompom: readonly DyeColor[];
  /** With flaps over the ears. */
  flaps?: boolean;
}
export interface Worn {
  sweater?: { rows: readonly KnitRow[]; sewn?: readonly Sewn[] } | null;
  hat?: HatLook | null;
  scarf?: DyeColor | null;
  mittens?: DyeColor | null;
  boots?: DyeColor | null;
  necklace?: { metal: DyeColor; charm: CharmShape; stone: DyeColor | null; beads: readonly DyeColor[] } | null;
  tiara?: { metal: DyeColor; beads: readonly DyeColor[] } | null;
}

/** A button or a patch centred on (x, y), about `r` in radius, with its stitches. */
export function sewnMark(s: Pick<Sewn, 'kind' | 'color'>, x: number, y: number, r: number): string {
  const c = DYE[s.color];
  const d = dyeDeep(s.color);
  const l = dyeLight(s.color);
  const flower = [0, 72, 144, 216, 288].map((a) => [5.4 * Math.sin((a * Math.PI) / 180), -5.4 * Math.cos((a * Math.PI) / 180)] as const);
  const body = {
    button: () => circle(0, 1.2, 9.4, d) + circle(0, 0, 9.2, c) + circle(0, 0, 6.4, l, { opacity: 0.55 }) + [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]].map(([a, b]) => circle(a, b, 1.35, d)).join(''),
    heart: () => path('M0 10C-15 -0.6 -11.4 -10.6 -5.2 -9.8C-2.4 -9.4 -0.6 -7.4 0 -5.4C0.6 -7.4 2.4 -9.4 5.2 -9.8C11.4 -10.6 15 -0.6 0 10Z', d, { transform: 'translate(0 1.2)' }) + path('M0 10C-15 -0.6 -11.4 -10.6 -5.2 -9.8C-2.4 -9.4 -0.6 -7.4 0 -5.4C0.6 -7.4 2.4 -9.4 5.2 -9.8C11.4 -10.6 15 -0.6 0 10Z', c) + stroke('M0 6.4C-9.6 -0.6 -8 -7.4 -4.8 -6.8C-2.6 -6.4 -0.8 -4 0 -1.6C0.8 -4 2.6 -6.4 4.8 -6.8C8 -7.4 9.6 -0.6 0 6.4Z', l, 1.1, { 'stroke-dasharray': '2.4 2.2' }),
    star: () => soft(starPath(0, 1.6, 8.6), d, 3) + soft(starPath(0, 0.4, 8.6), c, 3) + stroke(starPath(0, 0.4, 6), l, 1.1, { 'stroke-dasharray': '2.2 2' }),
    flower: () => flower.map(([a, b]) => circle(a, b + 1.2, 4.6, d)).join('') + flower.map(([a, b]) => circle(a, b, 4.5, c)).join('') + circle(0, 0, 3.4, s.color === 'yellow' || s.color === 'gold' ? '#fffaf2' : DYE.yellow),
    tree: () => soft('M0 -9L6.4 -1H3.4L8 7H-8L-3.4 -1H-6.4Z', d, 2.4, { transform: 'translate(0 1.2)' }) + soft('M0 -9L6.4 -1H3.4L8 7H-8L-3.4 -1H-6.4Z', c, 2.4) + circle(-1.6, 2.6, 1.2, l) + circle(2.6, 4.4, 1.2, l) + circle(0.6, -3, 1.2, l),
  }[s.kind]();
  return group(null, body, { transform: `translate(${n(x)} ${n(y)}) scale(${n(r / 10)})` });
}

/** A fluffy ball of yarn ends, centred on (x, y): each colour wound in takes its share of the round. */
export function pompomMark(colors: readonly DyeColor[], x: number, y: number, r: number): string {
  const list = colors.length ? colors : (['white'] as const);
  const puffs = 14;
  let deep = '';
  let main = '';
  let inner = '';
  for (let i = 0; i < puffs; i += 1) {
    const a = (i / puffs) * Math.PI * 2 - Math.PI / 2;
    const c = list[Math.floor((i / puffs) * list.length)];
    deep += circle(x + r * 0.76 * Math.cos(a), y + r * 0.76 * Math.sin(a) + r * 0.1, r * 0.27, dyeDeep(c));
    main += circle(x + r * 0.74 * Math.cos(a), y + r * 0.74 * Math.sin(a), r * 0.27, DYE[c]);
    if (i % 2 === 0) inner += circle(x + r * 0.4 * Math.cos(a), y + r * 0.4 * Math.sin(a), r * 0.36, DYE[list[Math.floor(((i + 3) / puffs) * list.length) % list.length]]);
  }
  const ticks = [20, 80, 140, 200, 260, 320].map((g) => {
    const a = (g * Math.PI) / 180;
    return `M${n(x + r * 0.3 * Math.cos(a))} ${n(y + r * 0.3 * Math.sin(a))}L${n(x + r * 0.56 * Math.cos(a))} ${n(y + r * 0.56 * Math.sin(a))}`;
  }).join('');
  return deep + main + inner + circle(x, y, r * 0.34, DYE[list[0]]) + stroke(ticks, '#ffffff', r * 0.09, { opacity: 0.55 });
}

const DOME = 'M35 40C34 14 46 5 60 5C74 5 86 14 85 40Z';
/** A knitted hat, in the crew's own coordinates (its band across the forehead). */
function hatMark(h: HatLook): string {
  const deep = dyeDeep(h.color);
  const rib = [38, 46, 54, 62, 70, 78].map((x) => `M${x + 2} 35.5V43.5`).join('');
  const flap = path('M22 40H37C38 52 36 62 30 63C24 62 21 52 22 40Z', deep, { transform: 'translate(0 1.4)' }) + path('M22 40H37C38 52 36 62 30 63C24 62 21 52 22 40Z', DYE[h.color]) + stroke('M30 63V74', DYE[h.band], 2.6) + circle(30, 76, 3.4, DYE[h.band]);
  return (
    (h.flaps ? flap + flipAbout(60, flap) : '') +
    path(DOME, DYE[h.color]) +
    stroke('M40 27L45 31L50 27L55 31L60 27L65 31L70 27L75 31L80 27', DYE[h.band], 2.6) + stroke('M48 14Q46 19 45 23M60 11V21M72 14Q74 19 75 23', deep, 1.8, { opacity: 0.45 }) +
    rect(30, 34, 60, 13, 6.5, dyeDeep(h.band)) + rect(30, 32.6, 60, 13, 6.5, DYE[h.band]) + stroke(rib, dyeDeep(h.band), 1.8, { opacity: 0.55 }) +
    pompomMark(h.pompom, 60, 1, 12)
  );
}
const scarfMark = (c: DyeColor): string => {
  const d = dyeDeep(c);
  const l = dyeLight(c);
  const tail = 'M71 88L82 86L85 113Q79 116 73.6 114Z';
  return (
    path(tail, d, { transform: 'translate(0 1.6)' }) + path(tail, DYE[c]) + stroke('M75.4 105L83.4 103.6M76 109.6L84 108.2', l, 2.2) + stroke('M75 115V119M79 116V120M83 115V119', d, 1.8) +
    stroke('M38.6 84Q60 97 81.4 84', d, 12.6, { transform: 'translate(0 1.6)' }) + stroke('M38.6 84Q60 97 81.4 84', DYE[c], 12) + stroke('M45 82.6V91M55 87V95M65 87V95M75 82.6V91', l, 2.2)
  );
};

/** Points along the string of beads on an animal's chest; the charm hangs at the middle. */
export const NECK_POINTS: ReadonlyArray<readonly [number, number]> = [[34.6, 89.6], [38.8, 98.6], [47, 105], [73, 105], [81.2, 98.6], [85.4, 89.6]];
function necklaceMark(k: NonNullable<Worn['necklace']>): string {
  return (
    stroke('M35 84.6Q39 106.6 60 107.6Q81 106.6 85 84.6', dyeDeep(k.metal), 1.8) + stroke('M35 84Q39 106 60 107Q81 106 85 84', DYE[k.metal], 1.4) +
    charm(k.charm, k.metal, k.stone, 60, 118, 10.4) + k.beads.slice(0, 6).map((b, i) => treasure(b, NECK_POINTS[i][0], NECK_POINTS[i][1], 5.8)).join('')
  );
}
/** The necklace on its own, for the hand that puts it on. */
export const NECKLACE_BOX = { x: 26, y: 76, w: 68, h: 56 } as const;
export const necklaceSvg = (k: NonNullable<Worn['necklace']>): string => svg(`${NECKLACE_BOX.x} ${NECKLACE_BOX.y} ${NECKLACE_BOX.w} ${NECKLACE_BOX.h}`, necklaceMark(k));
/** The beach crown on its own, about 60 wide, sitting on y = 40. */
export function tiaraMark(metal: DyeColor, beads: ReadonlyArray<DyeColor | null>): string {
  const d = 'M34 39C34 28 38 22 43 27C45 15 53 8 60 8C67 8 75 15 77 27C82 22 86 28 86 39Q60 31 34 39Z';
  const at = [[60, 19.6, 8.4], [43.6, 30.4, 6], [76.4, 30.4, 6]] as const;
  return soft(d, dyeDeep(metal), 3, { transform: 'translate(0 2)' }) + soft(d, DYE[metal], 3) + stroke('M36 36.6Q60 29.6 84 36.6', dyeLight(metal), 2) + beads.map((b, i) => circle(at[i][0], at[i][1], at[i][2] * 1.16, dyeLight(metal)) + (b ? treasure(b, at[i][0], at[i][1], at[i][2]) : '')).join('');
}

export const TIARA_BOX = { x: 30, y: 4, w: 60, h: 40 } as const;
export const tiaraSvg = (metal: DyeColor, beads: ReadonlyArray<DyeColor | null>): string => svg(`${TIARA_BOX.x} ${TIARA_BOX.y} ${TIARA_BOX.w} ${TIARA_BOX.h}`, tiaraMark(metal, beads));

/* ---------- The animals ---------- */

const EYE = '#4a4466';
const both = (b: string): string => b + flipAbout(60, b);

/** Ears that lie behind the head, and those that come out through a hat. */
function ears(a: Animal, l: Look): { behind: string; through: string } {
  switch (a) {
    case 'bear':
      return { behind: both(circle(31, 33, 11, l.deep) + circle(31, 32, 10.6, l.fur) + circle(31.6, 33, 6, l.ear)), through: '' };
    case 'mouse':
      return { behind: both(circle(26, 32, 17.4, l.deep) + circle(26, 30.6, 17, l.fur) + circle(26.6, 31.6, 11.4, l.ear)), through: '' };
    case 'bunny': {
      const ear = ellipse(43, 6, 9, 25, l.deep, { transform: 'rotate(-13 43 6) translate(0 1.2)' }) + ellipse(43, 6, 8.8, 25, l.fur, { transform: 'rotate(-13 43 6)' }) + ellipse(43, 8, 4.6, 18, l.ear, { transform: 'rotate(-13 43 6)' });
      return { behind: '', through: both(ear) };
    }
    case 'fox':
      return { behind: both(soft('M29 38L28 11L50 27Z', l.deep, 5, { transform: 'translate(0 1.4)' }) + soft('M29 38L28 11L50 27Z', l.fur, 5) + soft('M32 32L31.6 19L43 28Z', l.ear, 2.6)), through: '' };
    case 'deer':
      return {
        behind: both(ellipse(23, 40, 13, 7.4, l.deep, { transform: 'rotate(22 23 40)' }) + ellipse(23, 39, 12.8, 7, l.fur, { transform: 'rotate(22 23 39)' }) + ellipse(24, 39.6, 8, 3.8, l.ear, { transform: 'rotate(22 24 39.6)' })),
        through: both(stroke('M46 26Q42 12 40 0M43 13Q37 11 34 4', '#a98068', 5)),
      };
    case 'otter':
      return { behind: both(circle(29, 42, 7.4, l.deep) + circle(29, 41, 7, l.fur) + circle(29.4, 41.4, 3.6, l.ear)), through: '' };
    default:
      return { behind: '', through: '' };
  }
}

function face(a: Animal, l: Look): string {
  const eye = (x: number): string => ellipse(x, 56, 4.7, 5.5, EYE) + circle(x + 1.6, 53.8, 1.8, '#ffffff') + circle(x - 1.4, 58.6, 0.9, '#ffffff', { opacity: 0.8 });
  const wide = a === 'seal' || a === 'otter';
  const nose = (y: number): string => soft(`M56.6 ${y}H63.4L60 ${y + 3.6}Z`, l.nose, 2.6);
  const smile = (y: number): string => stroke(`M60 ${y - 4}V${y}M54.4 ${y - 0.6}Q57 ${y + 3} 60 ${y}Q63 ${y + 3} 65.6 ${y - 0.6}`, l.nose, 2);
  const whiskers = both(stroke('M41 66L31 64M41 69.6L32 71', l.deep, 1.5, { opacity: 0.8 }));
  const cheeks = both(ellipse(35.6, 65, 5.4, 3.7, l.cheek, { opacity: 0.6 }));
  const middle = ((): string => {
    switch (a) {
      case 'penguin':
        return both(ellipse(48.6, 58, 14.6, 15, l.pale)) + ellipse(60, 70, 18, 10, l.pale) + soft('M54.4 64H65.6L60 70.6Z', l.nose, 3.4) + stroke('M55 66.4H65', '#e8933f', 1.6);
      case 'fox':
        return path('M27.6 60C36 60 45 62 52 66L60 63L68 66C75 62 84 60 92.4 60C90 74 76 85 60 85C44 85 30 74 27.6 60Z', l.pale) + nose(67) + smile(76);
      case 'mouse':
        return ellipse(60, 71, 11, 8, l.pale) + circle(60, 66.6, 3.6, l.nose) + smile(75) + whiskers;
      default:
        return ellipse(60, 70, wide ? 18 : 13.6, wide ? 11.4 : 10, l.pale) + nose(wide ? 63.4 : 64.4) + smile(wide ? 73 : 74) + (wide ? whiskers : '');
    }
  })();
  return middle + cheeks + eye(45.6) + eye(74.4);
}

const BODY = 'M42 82C32 90 28 106 28 122C28 142 40 147 60 147C80 147 92 142 92 122C92 106 88 90 78 82Z';
const SWEATER = 'M41 81C31 88 27 104 27 119Q26.6 126 31 128Q45 134 60 134Q75 134 89 128Q93.4 126 93 119C93 104 89 88 79 81Q60 92 41 81Z';
const ARM = 'M38 92Q26 101 22.6 113';

/** The part of the sweater that takes a button or a patch (crew units). */
export const FRONT: ReadonlyArray<readonly [number, number]> = [[42, 98], [78, 98], [81, 124], [39, 124]];

export function crewSvg(a: Animal, worn: Worn = {}, opts: { shade?: boolean } = {}): string {
  const l = LOOKS[a];
  const e = ears(a, l);
  const hand = circle(21.6, 116.6, 6.6, l.fur);
  const knit = worn.sweater ? knitFill(worn.sweater.rows, 82, 52) : null;
  const hem = worn.sweater?.rows[0]?.color ?? 'red';
  const neckline = worn.sweater?.rows[worn.sweater.rows.length - 1]?.color ?? 'red';
  const tail = a === 'fox'
    ? stroke('M84 133Q107 133 107 109', l.deep, 15, { transform: 'translate(0 1.6)' }) + stroke('M84 133Q107 133 107 109', l.fur, 15) + circle(107, 106, 7.4, l.pale) + ellipse(107, 111.6, 7.2, 3, l.fur)
    : a === 'mouse' ? stroke('M88 134Q106 136 108 122Q109 114 114 116', l.ear, 4) : a === 'otter' ? soft('M84 138C96 146 108 144 112 134C102 134 94 128 88 122Z', l.deep, 4) : '';
  const foot = worn.boots
    ? path('M38 130H54V146Q54 151 49 151H36Q30 151 31 145Q33 140 38 139Z', dyeDeep(worn.boots), { transform: 'translate(0 1)' }) + path('M38 130H54V146Q54 150 49 150H36Q30 150 31 145Q33 140 38 139Z', DYE[worn.boots]) + rect(35.6, 128, 20, 7, 3.5, dyeLight(worn.boots))
    : a === 'penguin' ? ellipse(46, 147, 12.4, 5, '#e8933f') + ellipse(46, 146, 12, 4.6, l.nose) : ellipse(45, 146.6, 12.6, 5.8, l.deep) + ellipse(45, 145.4, 12.2, 5.6, l.fur);
  const arm = knit
    ? stroke(ARM, dyeDeep(hem), 16.6, { transform: 'translate(0 1.2)' }) + `<g>${stroke(ARM, knit.fill, 15.6)}</g>` + stroke('M16.6 108.6L29.4 113.2', dyeDeep(hem), 6.4) + stroke('M16.8 107.8L29.6 112.4', DYE[hem], 5.4)
    : stroke(ARM, l.deep, 13.6, { transform: 'translate(0 1.2)' }) + stroke(ARM, l.fur, 13);
  const mitten = worn.mittens ? circle(20.6, 120.4, 8.4, dyeDeep(worn.mittens)) + circle(20.6, 119.4, 8.2, DYE[worn.mittens]) + circle(28, 116.4, 3.6, DYE[worn.mittens]) + stroke('M15.4 113.4L27 115.4', dyeLight(worn.mittens), 3.6) : hand;
  const body =
    path(BODY, l.deep, { transform: 'translate(0 1.4)' }) + path(BODY, l.fur) + ellipse(60, 119, a === 'penguin' ? 25 : 20, a === 'penguin' ? 28 : 24, l.pale) +
    (a === 'deer' ? both(circle(33.6, 118, 2.2, l.pale) + circle(36, 128, 2, l.pale)) : '') +
    (knit
      ? path(SWEATER, dyeDeep(hem), { transform: 'translate(0 2)' }) + path(SWEATER, knit.fill) +
        stroke('M31.6 125.6Q45 131.6 60 131.6Q75 131.6 88.4 125.6', dyeDeep(hem), 6.6) + stroke('M31.6 124.6Q45 130.6 60 130.6Q75 130.6 88.4 124.6', DYE[hem], 5) +
        stroke('M42 84.4Q60 94.6 78 84.4', dyeDeep(neckline), 8) + stroke('M42 83.4Q60 93.6 78 83.4', DYE[neckline], 6.4) +
        (worn.sweater?.sewn ?? []).map((s) => sewnMark(s, s.x, s.y, 6.2)).join('')
      : '');
  const head = 'M60 27C82 27 95 40 95 57C95 74 80 85 60 85C40 85 25 74 25 57C25 40 38 27 60 27Z';
  return svg(
    `0 ${CREW.top} ${CREW.w} ${CREW.h}`,
    (knit?.defs ?? '') + (opts.shade === false ? '' : shadow(60, 151, 40, 5, 0.14)) + tail + both(foot) + body + both(arm + mitten) +
      (worn.necklace ? necklaceMark(worn.necklace) : '') +
      e.behind + path(head, l.deep, { transform: 'translate(0 1.6)' }) + path(head, l.fur) + face(a, l) +
      (worn.scarf ? scarfMark(worn.scarf) : '') +
      (worn.hat ? hatMark(worn.hat) : '') + e.through + (worn.tiara ? tiaraMark(worn.tiara.metal, worn.tiara.beads) : ''),
    { className: 'rh-crew' },
  );
}

/* ---------- One thing on its own, for a tray ---------- */

export const hatSvg = (h: HatLook): string => svg('24 -13 72 78', hatMark(h));
export const scarfSvg = (c: DyeColor): string => svg('28 74 64 50', scarfMark(c));
export const sweaterSvg = (rows: readonly KnitRow[], sewn: readonly Sewn[] = []): string => {
  const k = knitFill(rows, 82, 52);
  const hem = rows[0].color;
  const neck = rows[rows.length - 1].color;
  const sleeve = stroke(ARM, dyeDeep(hem), 16.6, { transform: 'translate(0 1.2)' }) + stroke(ARM, k.fill, 15.6) + stroke('M16.8 107.8L29.6 112.4', DYE[hem], 5.8);
  return svg(
    '10 74 100 64',
    k.defs + both(sleeve) + path(SWEATER, dyeDeep(hem), { transform: 'translate(0 2)' }) + path(SWEATER, k.fill) + stroke('M31.6 124.6Q45 130.6 60 130.6Q75 130.6 88.4 124.6', DYE[hem], 5.4) +
      path('M44 80Q60 92 76 80L74 78Q60 86 46 78Z', dyeDeep(neck)) + stroke('M42 83.4Q60 93.6 78 83.4', DYE[neck], 6.4) + sewn.map((s) => sewnMark(s, s.x, s.y, 6.2)).join(''),
  );
};
export const mittensSvg = (c: DyeColor): string => {
  const m = path('M8 34V20C8 6 28 6 28 20V24C32 18 38 22 34 28L28 36V40H8Z', dyeDeep(c), { transform: 'translate(0 1.6)' }) + path('M8 34V20C8 6 28 6 28 20V24C32 18 38 22 34 28L28 36V40H8Z', DYE[c]) + rect(5.6, 36, 25, 10, 5, dyeLight(c));
  return svg('0 4 84 50', flipAbout(21, m) + `<g transform="translate(42 0)">${m}</g>`);
};
export const bootsSvg = (c: DyeColor): string => {
  const b = path('M38 130H54V146Q54 151 49 151H36Q30 151 31 145Q33 140 38 139Z', dyeDeep(c), { transform: 'translate(0 1)' }) + path('M38 130H54V146Q54 150 49 150H36Q30 150 31 145Q33 140 38 139Z', DYE[c]) + rect(35.6, 128, 20, 7, 3.5, dyeLight(c));
  return svg('28 124 64 30', both(b));
};

/** One, two or three of them side by side in the box of the things on the lawn (0 0 340 226, standing on y = 216). */
export function onLawn(who: readonly string[], sizes: readonly number[] = []): string {
  const gap = 104;
  const x0 = 170 - ((who.length - 1) * gap) / 2;
  return svg(
    '0 0 340 226',
    who
      .map((markup, i) => {
        const h = 210 * (sizes[i] ?? 1);
        const w = (h * CREW.w) / CREW.h;
        // Its feet, at 174 of 180 down, stand on y = 216.
        return markup.replace('<svg', `<svg x="${n(x0 + i * gap - w / 2)}" y="${n(216 - (h * (CREW.groundY - CREW.top)) / CREW.h)}" width="${n(w)}" height="${n(h)}"`);
      })
      .join(''),
  );
}

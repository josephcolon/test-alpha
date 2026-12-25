/**
 * What the unicorn wears, drawn on its 120 x 100 box, and each garment on its
 * own for pickers. Internal to the art lane except through characters.ts and
 * index.ts: `garmentSvg(slot, piece)` and `UnicornOpts.outfit`.
 */
import { OUTFIT_STYLES } from '../core/creations';
import type { DyeColor, OutfitSlot, Piece } from '../core/types';
import { cloth, DYE, dyeDeep, dyeLight, trimAlong } from './fabrics';
import { palette } from './palette';
import { charm, charmOf, treasure } from './treasures';
import { circle, ellipse, group, n, path, rect, soft, starPath, stroke, svg } from './toy';

type Pts = Array<[number, number]>;

/* ---------- Gems set on a garment (`piece.gems`) ---------- */

/** One small cut gem centred on (x, y): each colour has its own shape, so a row reads without colour too. */
export function gemBead(c: DyeColor, x: number, y: number, r: number): string {
  const k = r / 10;
  const at = `translate(${n(x)} ${n(y)}) scale(${n(k)})`;
  const shape = (fill: string): string => {
    switch (c) {
      case 'pink':
        return path('M0 10C-8 4 -11 -1 -9.6 -5.4C-8 -9.8 -2.6 -10 0 -5.6C2.6 -10 8 -9.8 9.6 -5.4C11 -1 8 4 0 10Z', fill);
      case 'blue':
        return rect(-8.6, -8.6, 17.2, 17.2, 4, fill);
      case 'yellow':
        return soft(starPath(0, 0.6, 9), fill, 2.6);
      case 'purple':
        return soft('M0 -7.4L8 6.4H-8Z', fill, 4);
      default:
        return circle(0, 0, 9, fill);
    }
  };
  return group(null, group(null, shape(dyeDeep(c)), { transform: 'translate(0 2)' }) + shape(DYE[c]) + ellipse(-2.6, -3, 2.6, 1.7, '#ffffff', { opacity: 0.85 }), { transform: at });
}

/** Where gems sit on each garment that can carry three (character units). */
export const GEM_SPOTS: Record<string, Pts> = {
  cape: [[22, 66], [36, 61], [50, 56]],
  blanket: [[37, 56], [48, 56], [59, 55]],
  skirt: [[30, 65], [43, 66], [56, 61]],
  saddle: [[37.4, 54], [44.4, 60], [51.4, 54]],
  cushion: [[35.4, 44.6], [43.4, 44.6], [51.6, 43.4]],
};
/** The part of each garment a gem may sit on (its middle; never under the mane), and how big the gems on it are. */
export const GEM_AREA: Record<string, { area: Pts; r: number }> = {
  cape: { area: [[46, 47], [36, 48.6], [26, 53], [18, 62], [15, 72], [34, 74], [45, 71], [49, 58]], r: 6.6 },
  blanket: { area: [[35, 51], [54, 49], [55, 62], [36, 64]], r: 5.4 },
  skirt: { area: [[31, 53], [53, 51], [55, 63], [26, 65]], r: 5.8 },
  saddle: { area: [[36, 40], [53, 41], [52, 61], [37, 61]], r: 4.8 },
  cushion: { area: [[34.4, 42.4], [54, 41], [53, 46.4], [34.6, 47.4]], r: 4.2 },
};

/** A big cut gem with a light rim, so it stands out on any cloth. It may carry a letter. */
export function cutGem(c: DyeColor, x: number, y: number, r: number, letter = ''): string {
  const d = 'M-4.4 -9H4.4L9.2 -4V3.6L5 9H-5L-9.2 3.6V-4Z';
  const text = letter ? `<text x="0" y="4.4" text-anchor="middle" font-size="14" font-weight="700" fill="${palette.ink}">${letter}</text>` : '';
  return group(
    null,
    soft(d, '#fffaf2', 5.4) + soft(d, dyeDeep(c), 2, { transform: 'translate(0 1.2)' }) + soft(d, DYE[c], 2) + path('M-4.4 -9H4.4L8.4 -4.6H-8.4Z', '#ffffff', { opacity: 0.6 }) + rect(-6, -4, 12, 10, 3, '#ffffff', { opacity: letter ? 0.55 : 0.25 }) + text,
    { transform: `translate(${n(x)} ${n(y)}) scale(${n(r / 11.4)})` },
  );
}
function gemsOn(p: Piece, r: number): string {
  const gems = (p.gems ?? []).slice(0, 3);
  const at = p.gemAt;
  if (at?.length === gems.length) return gems.map((c, i) => cutGem(c, at[i][0], at[i][1], GEM_AREA[p.style]?.r ?? 6, p.gemText?.[i])).join('');
  return gems.map((c, i) => gemBead(c, ...(GEM_SPOTS[p.style] ?? GEM_SPOTS.cape)[i], r)).join('');
}

/** A string of beads round the neck with a charm: a heart, a star, a flower or a round pearl (its pattern). */
function necklace(p: Piece): string {
  const gems = p.gems?.length ? p.gems : [p.fabric.color, p.fabric.accent, p.fabric.color];
  const pts: Pts = [[60, 52], [64.4, 57.4], [70, 60.8], [82, 60.4], [87.4, 56.6], [91.4, 51]];
  const charm = p.fabric.color;
  const [x, y] = [76, 65.4];
  const petals = [0, 72, 144, 216, 288].map((a) => circle(x + 3.4 * Math.sin((a * Math.PI) / 180), y - 3.4 * Math.cos((a * Math.PI) / 180), 2.9, DYE[charm])).join('');
  const drawn = p.fabric.pattern === 'flowers'
    ? circle(x, y + 1, 6, dyeDeep(charm)) + petals + circle(x, y, 2.4, charm === 'yellow' ? '#ffffff' : DYE.gold)
    : p.fabric.pattern === 'stars'
      ? soft(starPath(x, y + 1.2, 5.4), dyeDeep(charm), 1.8) + soft(starPath(x, y, 5.4), DYE[charm], 1.8) + circle(x - 1.4, y - 1.6, 1.1, '#ffffff', { opacity: 0.85 })
      : p.fabric.pattern === 'hearts'
        ? gemBead('pink', x, y, 6.2)
        : circle(x, y + 1, 5.6, dyeDeep(charm)) + circle(x, y, 5.4, DYE[charm]) + circle(x - 1.6, y - 1.8, 1.5, '#ffffff', { opacity: 0.85 });
  return stroke('M58.6 49.4Q63 61.6 76 62Q88.6 61.4 92.6 48.6', DYE.gold, 1.8) + drawn + pts.map(([bx, by], i) => circle(bx, by + 0.4, 4.3, '#fffaf2') + gemBead(gems[i % gems.length], bx, by, 3.6)).join('');
}

/** A string of beach treasures (jewel-maker): each colour is its own shell or stone. The metal is the cloth's colour, the charm its pattern, the stone its accent. */
function shells(p: Piece): string {
  const beads = p.gems?.length ? p.gems : ([p.fabric.accent, 'white', p.fabric.accent] as DyeColor[]);
  const pts: Pts = [[60, 52], [64, 57.8], [69.4, 61.8], [82.6, 61.4], [88, 57], [91.6, 51]];
  return stroke('M58.6 49.4Q63 61.6 76 62.6Q88.6 61.4 92.6 48.6', DYE[p.fabric.color], 1.8) + charm(charmOf(p.fabric.pattern), p.fabric.color, p.fabric.accent === p.fabric.color ? null : p.fabric.accent, 76, 69, 7.6) + pts.map(([x, y], i) => treasure(beads[i % beads.length], x, y, 4.4)).join('');
}
/** The little beach crown that goes with it: three treasures on a wave of metal. */
function tiara(p: Piece): string {
  const m = DYE[p.fabric.color];
  const deep = dyeDeep(p.fabric.color);
  const d = 'M76.6 16.6C77 10.4 79 7.4 81.4 9.6C82.6 4 86.4 0.6 88 0.6C89.6 0.6 92.6 3.6 93.6 9C96.4 6.4 98.4 9 98.6 14.8Q88 18.6 76.6 16.6Z';
  const beads = p.gems?.length ? p.gems : [p.fabric.accent];
  const at: Pts = [[88, 7.2], [80.4, 12], [95.4, 11]];
  return soft(d, deep, 1.6, { transform: 'translate(0 1.2)' }) + soft(d, m, 1.6) + stroke('M77.4 14.8Q88 17.4 98 13.4', dyeLight(p.fabric.color), 1.3) + at.slice(0, Math.max(1, beads.length)).map(([x, y], i) => circle(x, y, i ? 4.2 : 5.8, dyeLight(p.fabric.color)) + treasure(beads[i], x, y, i ? 3.6 : 5)).join('');
}

/* ---------- Capes, blankets and skirts: over the back ---------- */

const CAPE = {
  cape: {
    d: 'M72 45.5C60 40.6 44 39.6 32 43.6C18 48.6 10.4 60 7 77Q12.4 82.4 18.6 79.4Q25 85 32 80.8Q39 84.6 45.6 78.6Q53 79.6 57 72C64 68 71 61 75 54Z',
    edge: [[7.6, 77], [13, 80.4], [18.6, 79.4], [25, 82.8], [32, 80.8], [39, 82], [45.6, 78.6], [52, 77.6], [57, 72]] as Pts,
    fold: 'M58 45C44 47 30 56 24 79M66 48C56 52 46 62 42 79',
  },
  blanket: {
    d: 'M30.6 46.6Q46 41.4 65.6 43.2L68.4 66Q64.4 70.6 60 67.4Q55.6 72.6 50.6 69.4Q46 74 41 70.4Q36.4 74 31.6 69.4Q28.4 58 30.6 46.6Z',
    edge: [[31.4, 69], [36.4, 71.8], [41, 70.4], [46, 72], [50.6, 69.4], [55.6, 70.6], [60, 67.4], [64.4, 69], [68.2, 66]] as Pts,
    fold: '',
  },
  skirt: {
    d: 'M27 50Q44 43 62 45.6L68.6 64Q65 69.4 60 66.6Q56.4 73 50 69.8Q45.4 76 39 72Q33.6 76.6 28 71.4Q22.6 73.4 19.6 67Q20.8 57 27 50Z',
    edge: [[20, 67.4], [23.6, 71], [28, 71.4], [33.6, 74], [39, 72], [45, 73.4], [50, 69.8], [56, 70.6], [60, 66.6], [65, 67.6], [68.4, 64]] as Pts,
    fold: '',
  },
};

function cape(p: Piece): string {
  const s = CAPE[(p.style in CAPE ? p.style : 'cape') as keyof typeof CAPE];
  const deep = dyeDeep(p.fabric.color);
  let out = path(s.d, deep, { transform: 'translate(0 1.8)' }) + cloth((f) => path(s.d, f), p.fabric);
  if (s.fold) out += stroke(s.fold, deep, 1.6, { opacity: 0.55 });
  if (p.style === 'skirt') {
    // A second, shorter frill on top.
    const top = 'M29.4 48.4Q45 42.4 61.6 44.8L65 55Q60.4 60 56 56.4Q51 62 45.6 58Q40.4 63.4 35 59.4Q30.6 62.6 26 58Q26.4 52 29.4 48.4Z';
    out += path(top, deep, { transform: 'translate(0 1.6)', opacity: 0.8 }) + cloth((f) => path(top, f), p.fabric);
    out += stroke('M29.6 48Q45 42.2 61.8 44.8', dyeLight(p.fabric.color), 2.4);
  }
  if (p.style === 'cape') out += circle(71.6, 50, 4, dyeDeep(p.trim.color)) + circle(71.6, 49.4, 3.4, p.trim.kind === 'none' ? DYE.gold : DYE[p.trim.color]) + circle(70.6, 48.2, 1, '#ffffff', { opacity: 0.9 });
  return out + trimAlong(s.edge, p.trim) + gemsOn(p, 4.2);
}

/* ---------- Saddles ---------- */

function saddle(p: Piece, alone = false): string {
  const deep = dyeDeep(p.fabric.color);
  // The girth only makes sense round a unicorn.
  const strap = alone ? '' : stroke('M42.6 56V78.6', deep, 4) + rect(40.4, 66, 4.4, 5, 1.4, DYE.gold);
  if (p.style === 'cushion') {
    const d = 'M29.6 45Q28 37.4 35.6 37.6Q43.4 40 51 37Q58.6 36.4 57.4 44Q56 51.4 48.6 50.4Q43 49 37 51Q30.8 52 29.6 45Z';
    return strap + path(d, deep, { transform: 'translate(0 2)' }) + cloth((f) => path(d, f), p.fabric) + trimAlong([[30, 46], [33, 50.4], [37, 51.4], [43, 49.8], [48.6, 51], [54, 49.8], [57.2, 45]], p.trim, 0.85) + gemsOn(p, 3.2);
  }
  const flap = 'M33.6 47H54.6L56 60Q55.6 65.6 49.4 66H40.4Q34.2 65.8 33 60Z';
  const seat = 'M29.8 43.6Q29.4 35.8 34.4 36.6Q37 42.8 44 42.8Q50.6 42.4 52.4 35.4Q57.6 34 58 42.4Q58 50 50 50.4H37.4Q30.6 50 29.8 43.6Z';
  return (
    strap +
    path(flap, deep, { transform: 'translate(0 1.6)' }) +
    cloth((f) => path(flap, f), p.fabric) +
    path(seat, deep, { transform: 'translate(0 1.6)' }) +
    path(seat, dyeLight(p.fabric.color)) +
    path('M29.8 43.6Q29.4 35.8 34.4 36.6Q36 41.6 40 42.8Q34 45.6 29.8 43.6Z', DYE[p.fabric.color]) +
    trimAlong([[33.4, 60], [36, 64.6], [40.4, 66], [44.8, 66], [49.4, 66], [53.6, 64.4], [55.8, 60]], p.trim, 0.85) +
    gemsOn(p, 3.2)
  );
}

/* ---------- Boots ---------- */

/** One boot on a leg whose centre line is `cx` and whose hoof stands on `bottom`. */
function boot(p: Piece, cx: number, bottom: number, far: boolean): string {
  const low = p.style === 'slippers';
  const top = bottom - (low ? 7.6 : 14.6);
  const deep = dyeDeep(p.fabric.color);
  const d = `M${n(cx - 6.6)} ${n(top)}H${n(cx + 6.6)}V${n(bottom - 7)}Q${n(cx + 11.6)} ${n(bottom - 6.4)} ${n(cx + 11.6)} ${n(bottom - 2.2)}Q${n(cx + 11.4)} ${n(bottom + 0.6)} ${n(cx + 8.6)} ${n(bottom + 0.6)}H${n(cx - 5)}Q${n(cx - 7.4)} ${n(bottom + 0.6)} ${n(cx - 7.2)} ${n(bottom - 3)}Z`;
  const body = cloth((f) => path(d, f), p.fabric) + rect(cx - 7.2, bottom - 1.4, 18.6, 2.4, 1.2, deep);
  const cuffY = top + 0.4;
  const cuff =
    p.trim.kind === 'none' || p.trim.kind === 'ribbon'
      ? rect(cx - 7.6, cuffY - 1.8, 15.2, 4.4, 2.2, p.trim.kind === 'none' ? dyeLight(p.fabric.color) : DYE[p.trim.color])
      : rect(cx - 7.2, cuffY - 1.2, 14.4, 2.6, 1.3, deep) + trimAlong([[cx - 6.2, cuffY], [cx, cuffY + 0.5], [cx + 6.2, cuffY]], p.trim, 0.8);
  const tip = low ? circle(cx + 8.4, bottom - 6, 2.6, p.trim.kind === 'none' ? dyeLight(p.fabric.color) : DYE[p.trim.color]) : '';
  return body + (far ? path(d, '#4a4466', { opacity: 0.16 }) : '') + cuff + tip;
}

/* ---------- Round the neck ---------- */

function neck(p: Piece): string {
  const deep = dyeDeep(p.fabric.color);
  if (p.style === 'bow') return bow(p, 78, 57, 1.05);
  if (p.style === 'necklace') return necklace(p);
  if (p.style === 'shells') return shells(p);
  const wrap = 'M58.6 51.6Q74 60.4 92.4 48.6Q95.4 55.4 90.6 58.8Q74 68.6 57.4 60Q55 54.6 58.6 51.6Z';
  const tail = 'M75.6 58.6L85.4 56.6L88.6 74.6Q83 78 77.4 76Z';
  return (
    path(tail, deep, { transform: 'translate(0 1.4)' }) +
    cloth((f) => path(tail, f), p.fabric) +
    trimAlong([[77.8, 76], [83, 77], [88.4, 74.6]], p.trim, 0.8) +
    path(wrap, deep, { transform: 'translate(0 1.4)' }) +
    cloth((f) => path(wrap, f), p.fabric)
  );
}

/** A big soft bow centred on (x, y). */
function bow(p: Piece, x: number, y: number, s: number): string {
  const deep = dyeDeep(p.fabric.color);
  const at = `translate(${n(x)} ${n(y)}) scale(${n(s)})`;
  const loops = 'M0 0C-4 -9 -14 -9.6 -14.6 -3C-15 5 -6 7 0 0C6 7 15 5 14.6 -3C14 -9.6 4 -9 0 0Z';
  const tails = 'M-1.6 1L-8 11.6L-3.4 10.4L-1 13.6L1.4 3L4.2 13L6.6 9.6L10.6 10.4L2 1Z';
  return group(
    null,
    soft(tails, deep, 1.6) +
      path(loops, deep, { transform: 'translate(0 1.5)' }) +
      cloth((f) => path(loops, f), p.fabric, { scale: 0.9 }) +
      circle(0, -0.4, 3.4, deep) +
      circle(0, -0.9, 2.9, p.trim.kind === 'none' ? dyeLight(p.fabric.color) : DYE[p.trim.color]) +
      (p.trim.kind === 'none' ? '' : trimAlong([[-13, -5], [-14.4, -1], [-12, 2.6]], p.trim, 0.6) + trimAlong([[13, -5], [14.4, -1], [12, 2.6]], p.trim, 0.6)),
    { transform: at },
  );
}

/* ---------- Hats: on the head, between the ear and the horn ---------- */

/** Head coordinates: the same place as the little crown (centre x 88.5, brim y 15.4). */
export function hatMarkup(p: Piece): string {
  const deep = dyeDeep(p.fabric.color);
  const trimDye = p.trim.kind === 'none' ? DYE[p.fabric.accent] : DYE[p.trim.color];
  switch (p.style) {
    case 'sunhat': {
      const dome = 'M75.6 14.6Q75.4 0.6 86 0.4Q96.8 0.6 96.6 14.6Z';
      return (
        ellipse(86, 16, 19.4, 5, deep) +
        cloth((f) => ellipse(86, 14.6, 19.4, 4.8, f), p.fabric) +
        path(dome, deep) +
        cloth((f) => path(dome, f, { transform: 'translate(0 -0.9)' }), p.fabric) +
        stroke('M76 11.4Q86 15.4 96.2 11.4', trimDye, 3) +
        trimAlong([[67.4, 15.8], [74, 18.4], [82, 19.4], [90, 19.4], [98, 18.4], [104.6, 15.8]], p.trim, 0.8) +
        circle(78.6, 11, 2.7, trimDye) + circle(78.6, 11, 1.1, '#ffffff', { opacity: 0.9 })
      );
    }
    case 'beret': {
      const d = 'M71.4 11Q71 0.8 86 0.4Q102 0.2 101 9.6Q99.6 15.6 87 15.8Q73 16.2 71.4 11Z';
      return (
        path(d, deep, { transform: 'translate(0 1.5)' }) +
        cloth((f) => path(d, f), p.fabric) +
        circle(86.4, 0.4, 2.2, deep) + circle(86.1, -0.1, 1.7, trimDye) +
        (p.trim.kind === 'none' ? '' : trimAlong([[76, 15.2], [82, 16.4], [88, 16.6], [94, 15.8]], p.trim, 0.85))
      );
    }
    case 'crown': {
      const d = 'M77.4 16L75 2.6L82 8.6L87.4 -1L92.8 8.6L99.8 2.6L97.4 16Z';
      return (
        soft(d, deep, 2, { transform: 'translate(0 1.2)' }) +
        cloth((f) => path(d, f, { stroke: f, 'stroke-width': 2, 'stroke-linejoin': 'round' }), p.fabric, { scale: 0.85 }) +
        circle(75, 1.4, 2.1, trimDye) + circle(87.4, -2.2, 2.3, trimDye) + circle(99.8, 1.4, 2.1, trimDye) +
        (p.gems ? p.gems.map((g, i, all) => gemBead(g, 87.4 + (i - (all.length - 1) / 2) * 3.7, 12.6 - 0.16 * (i - (all.length - 1) / 2) ** 2 + 0.8, 2.1)).join('') : trimAlong([[78, 14.4], [84, 15.2], [91, 15.2], [97, 14.4]], p.trim, 0.8))
      );
    }
    case 'tiara':
      return tiara(p);
    case 'bow':
      return bow(p, 84.6, 8.4, 0.98);
    default: {
      const d = 'M76.6 16L87.6 -6.4L97.6 14.6Q87 19 76.6 16Z';
      return (
        soft(d, deep, 1.6, { transform: 'translate(0 1.1)' }) +
        cloth((f) => path(d, f, { stroke: f, 'stroke-width': 1.6, 'stroke-linejoin': 'round' }), p.fabric, { angle: 14 }) +
        circle(87.6, -7, 4, dyeDeep(p.trim.color)) + circle(87.4, -7.4, 3.5, trimDye) + circle(86.2, -8.6, 1.1, '#ffffff', { opacity: 0.8 }) +
        (p.trim.kind === 'none' ? stroke('M77 15.4Q87 18.4 97.2 14', trimDye, 2.6) : trimAlong([[77, 15.6], [83, 17], [90, 16.8], [97.2, 14.2]], p.trim, 0.8))
      );
    }
  }
}

/** Where each hat fits a 4:3 box of its own (it hangs on the hook at home). */
export function hatBox(p: Piece): string {
  const [x, y, w] = p.style === 'sunhat' ? [65, -8, 42] : p.style === 'beret' ? [69, -7, 35] : p.style === 'crown' || p.style === 'tiara' ? [71.4, -7, 32] : p.style === 'bow' ? [66, -4, 36] : [69, -14, 46];
  return `${x} ${y} ${w} ${n(w * 0.75)}`;
}

/** The unicorn's near and far legs: [centre line, hoof line]. */
const LEGS = { far: [[42.4, 90.6], [67.6, 90.6]], near: [[35.6, 92], [74.4, 92]] } as const;

export const wear = {
  cape,
  saddle,
  neck,
  boots: (p: Piece, which: 'near' | 'far'): string => LEGS[which].map(([x, y]) => boot(p, x, y, which === 'far')).join(''),
};

/** Tight boxes for a garment on its own. */
const BOX: Record<string, string> = {
  cape: '2 34 76 57', blanket: '24 36 50 42', skirt: '16 38 56 42',
  saddle: '26 32 35 37', cushion: '26 34 35 20',
  boots: '20 73 43 23', slippers: '20 78 43 17',
  scarf: '54 46 42 34', necklace: '55 46 42 28', shells: '55 46 42 34', 'neck-bow': '60 45 36 28',
};

/** The box (x, y, w, h in character units) a garment on its own is drawn in. */
export const garmentBox = (style: string): [number, number, number, number] => (BOX[style] ?? BOX.cape).split(' ').map(Number) as [number, number, number, number];

/** A garment by itself, for a picker tile or a hook. `piece.style` picks its shape. */
export function garmentSvg(slot: OutfitSlot, p: Piece): string {
  const style = (OUTFIT_STYLES[slot] as readonly string[]).includes(p.style) ? p.style : OUTFIT_STYLES[slot][0];
  const q: Piece = { ...p, style };
  if (slot === 'hat') return svg(hatBox(q), hatMarkup(q), { className: 'rh-garment' });
  const body = slot === 'cape' ? cape(q) : slot === 'saddle' ? saddle(q, true) : slot === 'neck' ? neck(q) : boot(q, 29, 92, false) + boot(q, 50, 92, false);
  return svg(BOX[slot === 'neck' && style === 'bow' ? 'neck-bow' : style], body, { className: 'rh-garment' });
}

/** A star used by lanes that decorate a garment (kept here so every star is the same star). */
export const patchStar = (x: number, y: number, r: number, fill: string): string => soft(starPath(x, y, r), fill, r * 0.3);

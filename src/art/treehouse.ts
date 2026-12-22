/**
 * The treehouse the players build together, a piece each trip.
 *
 * TREE box: 200 x 250, the tree standing on y = 242 at x = 100. The same
 * drawing serves the board (small), the arrival (middle) and the building
 * scene (full size and closer). Every piece is covered in its own fabric.
 */
import type { Fabric, HomePiece, Piece } from '../core/types';
import type { TreePlace, Treehouse } from '../core/treehouse';
import { cloth, dyeDeep, dyeLight, DYE, trimAlong } from './fabrics';
import { palette } from './palette';
import { circle, crescent, ellipse, halo, n, path, rect, shadow, soft, sparkle, starPath, stroke, svg, tint } from './toy';

export const TREE = { w: 200, h: 250, groundY: 242, x: 100 } as const;

export interface TreeSpot {
  /** The square around the piece (TREE units): x, y of its top left, and its side. */
  x: number;
  y: number;
  side: number;
  /** The part of it that is really there: middle, width and height. */
  cx: number;
  cy: number;
  w: number;
  h: number;
  /** Where it is fixed on. */
  fix: ReadonlyArray<readonly [number, number]>;
}
const spot = (x0: number, y0: number, x1: number, y1: number, fix: ReadonlyArray<readonly [number, number]>): TreeSpot => {
  const w = x1 - x0;
  const h = y1 - y0;
  const side = Math.max(w, h);
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  return { x: cx - side / 2, y: cy - side / 2, side, cx, cy, w, h, fix };
};

export const TREE_SPOTS: Record<TreePlace, TreeSpot> = {
  platform: spot(28, 126, 172, 184, [[60, 157], [140, 157]]),
  ladder: spot(26, 146, 66, 243, [[53, 154]]),
  walls: spot(62, 90, 138, 152, [[71, 146], [129, 146]]),
  roof: spot(48, 42, 152, 100, [[66, 92], [134, 92]]),
  door: spot(103, 112, 133, 151, [[129, 131]]),
  window: spot(70, 100, 98, 128, [[84, 125]]),
  slide: spot(154, 144, 200, 242, [[163, 154]]),
  swing: spot(120, 160, 150, 218, [[135, 163]]),
  flowers: spot(66, 119, 102, 145, [[84, 139]]),
  lanterns: spot(32, 158, 168, 186, [[36, 162], [164, 162]]),
  flag: spot(96, 6, 136, 50, [[100, 46]]),
  bell: spot(136, 94, 160, 124, [[148, 97]]),
};

/* ---------- The tree itself ---------- */

const ball = (x: number, y: number, r: number): string =>
  circle(x, y, r, palette.leaf) + path(crescent(x, y, r, -10, 125, 1.6), palette.leafShade) + ellipse(x - r * 0.34, y - r * 0.42, r * 0.36, r * 0.24, palette.leafLight, { transform: `rotate(-24 ${n(x - r * 0.34)} ${n(y - r * 0.42)})` });

const blossom = (x: number, y: number, r = 2.6): string =>
  [0, 1, 2, 3, 4]
    .map((i) => {
      const a = ((i * 72 - 90) * Math.PI) / 180;
      return circle(x + r * Math.cos(a), y + r * Math.sin(a), r * 0.72, palette.blossomTreeLight);
    })
    .join('') + circle(x, y, r * 0.55, palette.petalGold);

function crown(deep: boolean): string {
  return (
    ball(52, 82, 38) +
    ball(149, 80, 39) +
    ball(101, 52, 48) +
    (deep ? circle(100, 98, 44, palette.leafShade) : ball(100, 92, 42)) +
    [[40, 62], [66, 34], [122, 24], [160, 58], [28, 92], [174, 92], [92, 14], [146, 104], [48, 106]].map(([x, y]) => blossom(x, y)).join('')
  );
}

function trunk(): string {
  return (
    shadow(100, TREE.groundY + 0.5, 62, 6, 0.14) +
    stroke('M96 196Q80 176 54 160M104 196Q120 176 146 160', palette.trunkShade, 12) +
    stroke('M96 192Q80 172 54 156', palette.trunk, 10) +
    path('M85 120H115V200Q115 230 131 242Q118 246 108 241Q100 248 92 241Q80 246 69 242Q85 230 85 200Z', palette.trunk) +
    path('M103 120H115V200Q115 230 131 242Q118 246 108 241Q104 226 103 200Z', palette.trunkShade, { opacity: 0.6 }) +
    // a little knot hole with a heart-shaped shade
    ellipse(95, 208, 5, 6.4, palette.trunkShade) +
    ellipse(95.6, 209, 3, 4.2, '#8f6a5c', { opacity: 0.7 })
  );
}

/** Leaves in front, so the house nestles into the tree. */
const nestling = (): string => ball(45, 127, 15) + ball(159, 126, 13) + circle(31, 138, 9, palette.leaf) + blossom(40, 121) + blossom(163, 121, 2.2);

/* ---------- The pieces ---------- */

const heads = (place: TreePlace): string =>
  TREE_SPOTS[place].fix.map(([x, y]) => circle(x, y + 0.4, 1.9, '#8f8ab0') + circle(x, y, 1.7, '#d9d6ea') + circle(x - 0.5, y - 0.6, 0.6, '#ffffff')).join('');

const wrap = (f: Fabric, scale = 1.05) => (draw: (fill: string) => string): string => cloth(draw, f, { scale });

function platform(p: Piece): string {
  const f = p.fabric;
  const on = wrap(f);
  const deep = dyeDeep(f.color);
  if (p.style === 'nest') {
    // A deep round basket, woven, with a thick rolled rim.
    const d = 'M34 149H166Q164 179 132 181H68Q36 179 34 149Z';
    const weave = 'M40 160Q100 171 160 160M46 170Q100 181 154 170';
    const ribs = 'M58 154Q60 168 70 179M80 156Q81 170 85 180M120 156Q119 170 115 180M142 154Q140 168 130 179';
    return (
      path(d, deep, { transform: 'translate(0 2)' }) + on((fill) => path(d, fill)) + stroke(`${weave}${ribs}`, deep, 1.8, { opacity: 0.5 }) +
      rect(28, 144.4, 144, 10, 5, palette.woodShade) + rect(28, 143, 144, 9, 4.5, palette.wood) + [40, 58, 76, 94, 112, 130, 148].map((x) => stroke(`M${x} 144.6L${x + 9} 150.6`, palette.woodShade, 1.8, { opacity: 0.7 })).join('')
    );
  }
  // A flat deck of boards with a railing all along.
  const post = (x: number): string => rect(x - 2, 129, 4, 24, 2, palette.wood) + circle(x, 129, 2.8, palette.woodShade) + circle(x - 0.4, 128.4, 2.4, palette.wood);
  return (
    [36, 52, 68, 132, 148, 164].map(post).join('') +
    rect(34, 134.6, 132, 4, 2, palette.woodShade) + rect(34, 133.6, 132, 3.6, 1.8, palette.wood) +
    rect(30, 151, 140, 14, 5, deep) +
    on((fill) => rect(30, 149, 140, 13, 5, fill)) +
    [58, 86, 114, 142].map((x) => rect(x - 0.7, 150, 1.4, 11, 0.7, deep, { opacity: 0.55 })).join('')
  );
}

function ladder(p: Piece): string {
  const on = wrap(p.fabric);
  const deep = dyeDeep(p.fabric.color);
  if (p.style === 'steps') {
    // Chunky wooden steps that climb out of the grass, each one covered.
    const at = [0, 1, 2, 3, 4].map((i) => ({ x: 28 + i * 5.4, y: 226 - i * 16.6 }));
    return (
      stroke('M33 242L55 152M54 242L64 156', palette.woodShade, 4) +
      at.map(({ x, y }) => rect(x, y + 2, 23 - i4(x), 9, 4, deep)).join('') +
      on((fill) => at.map(({ x, y }) => rect(x, y, 23 - i4(x), 8.4, 4, fill)).join(''))
    );
  }
  const rungs = [0, 1, 2, 3, 4].map((i) => ({ x: 47 - i * 3.6, y: 164 + i * 15.5 }));
  return (
    rungs.map(({ x, y }) => rect(x - 9, y + 1.4, 19, 5, 2.5, deep)).join('') +
    on((fill) => rungs.map(({ x, y }) => rect(x - 9, y, 19, 4.8, 2.4, fill)).join('')) +
    stroke('M40 150L22 240M60 150L42 240', palette.woodShade, 4.8, { transform: 'translate(0.8 0.8)' }) +
    stroke('M40 150L22 240M60 150L42 240', palette.wood, 4.4)
  );
}
const i4 = (x: number): number => (x - 28) * 0.22;

function walls(p: Piece): string {
  const on = wrap(p.fabric);
  const deep = dyeDeep(p.fabric.color);
  const d = p.style === 'barrel' ? 'M66 151Q56 121 69 91H131Q144 121 134 151Z' : 'M66 90H134V148Q134 151 131 151H69Q66 151 66 148Z';
  return (
    on((fill) => path(d, fill)) +
    path(p.style === 'barrel' ? 'M124 91H131Q144 121 134 151H124Q133 121 124 91Z' : 'M125 90H134V148Q134 151 131 151H125Z', deep, { opacity: 0.45 }) +
    rect(p.style === 'barrel' ? 64 : 64.6, 146, p.style === 'barrel' ? 72 : 70.8, 5.4, 2.7, deep)
  );
}

function roof(p: Piece): string {
  const on = wrap(p.fabric);
  const deep = dyeDeep(p.fabric.color);
  const light = dyeLight(p.fabric.color);
  if (p.style === 'dome') {
    const d = 'M50 95Q54 46 100 46Q146 46 150 95Z';
    return soft(d, deep, 6, { transform: 'translate(0 2.6)' }) + on((fill) => soft(d, fill, 6)) + path('M66 78Q72 58 92 53Q78 64 76 82Z', light, { opacity: 0.5 }) + rect(47, 92, 106, 7, 3.5, deep) + circle(100, 43.6, 4, palette.goldDeep) + circle(100, 42.8, 3.8, palette.gold);
  }
  const d = 'M100 47L149 93H51Z';
  return soft(d, deep, 7, { transform: 'translate(0 2.8)' }) + on((fill) => soft(d, fill, 7)) + soft('M95 57L70 81H80Z', light, 4, { opacity: 0.5 }) + rect(47, 91.6, 106, 6.6, 3.3, deep);
}

function door(p: Piece): string {
  const on = wrap(p.fabric);
  const deep = dyeDeep(p.fabric.color);
  const round = p.style === 'round';
  const outer = round ? circle(118, 133, 16, palette.wallLight) + rect(106, 144, 24, 6.6, 2, palette.wallLight) : path('M104 151V126A14 14 0 0 1 132 126V151Z', palette.wallLight);
  const inner = (fill: string): string => (round ? circle(118, 133, 13, fill) : path('M107.400 151V126A10.600 10.600 0 0 1 128.600 126V151Z', fill));
  return outer + on(inner) + (round ? '' : path('M118 115.400A10.600 10.600 0 0 1 128.600 126V151H118Z', deep, { opacity: 0.28 })) + circle(round ? 109.6 : 111.4, 134, 1.9, palette.goldDeep) + circle(round ? 109.6 : 111.4, 133.5, 1.8, palette.gold);
}

const HEART = 'M84 126C68 115 72 102 80 103.500Q83 104 84 107.500Q85 104 88 103.500C96 102 100 115 84 126Z';
function window(p: Piece): string {
  const on = wrap(p.fabric, 0.8);
  const deep = dyeDeep(p.fabric.color);
  // The frame is what is painted; the glass stays glass.
  if (p.style === 'heart') return soft(HEART, deep, 5, { transform: 'translate(0 1.200)' }) + on((fill) => soft(HEART, fill, 4.6)) + path(HEART, palette.glass, { transform: 'translate(84 114) scale(0.800) translate(-84 -114)' }) + path('M76.500 112Q75.500 106.500 80 106.500Q77.500 109 78.500 114Z', palette.glassLight);
  return circle(84, 114.8, 13, deep) + on((fill) => circle(84, 114, 13, fill)) + circle(84, 114, 9, palette.glass) + path('M75.400 116.500A9 9 0 0 1 88 106Z', palette.glassLight) + rect(83.200, 105, 1.6, 18, 0.8, palette.wallLight) + rect(75, 113.200, 18, 1.6, 0.8, palette.wallLight);
}

function slide(p: Piece): string {
  const on = wrap(p.fabric);
  const deep = dyeDeep(p.fabric.color);
  const d = p.style === 'wavy' ? 'M162 154C176 162 164 184 174 196C182 206 176 230 193 234' : 'M162 154C172 186 174 226 193 234';
  return stroke('M182 208V240', palette.woodShade, 4) + stroke(d, deep, 14, { transform: 'translate(0 3)' }) + on((fill) => stroke(d, fill, 14)) + stroke(d, dyeLight(p.fabric.color), 2, { transform: 'translate(-4.400 1)', opacity: 0.7 });
}

function swing(p: Piece): string {
  const on = wrap(p.fabric);
  const deep = dyeDeep(p.fabric.color);
  const ropes = stroke('M126 164V206M144 164V206', '#f0cf96', 2.2);
  if (p.style === 'hoop') return stroke('M135 164V190', '#f0cf96', 2.4) + circle(135, 204, 10, 'none', { stroke: deep, 'stroke-width': 7 }) + on((fill) => `<circle cx="135" cy="202.600" r="10" fill="none" stroke="${fill}" stroke-width="7"/>`);
  return ropes + rect(121.500, 206, 27, 8, 4, deep) + on((fill) => rect(121.500, 203.600, 27, 7.6, 3.8, fill));
}

function flowers(p: Piece): string {
  const on = wrap(p.fabric, 0.9);
  const deep = dyeDeep(p.fabric.color);
  const bloom = DYE[p.fabric.accent === 'white' ? 'yellow' : p.fabric.accent];
  const xs = [71, 79.600, 88.400, 97];
  const leaves = xs.map((x) => ellipse(x - 2.4, 131, 3.4, 2, palette.leafShade, { transform: `rotate(-24 ${n(x - 2.4)} 131)` }) + ellipse(x + 2.4, 131, 3.4, 2, palette.leaf, { transform: `rotate(24 ${n(x + 2.4)} 131)` })).join('');
  const heads_ = xs
    .map((x, i) => {
      const y = i % 2 ? 125.600 : 127;
      if (p.style === 'tulips') return path(`M${n(x - 3)} ${n(y - 3)}L${n(x - 1.4)} ${n(y - 1)}L${n(x)} ${n(y - 3.6)}L${n(x + 1.4)} ${n(y - 1)}L${n(x + 3)} ${n(y - 3)}Q${n(x + 3.6)} ${n(y + 3.4)} ${n(x)} ${n(y + 3.6)}Q${n(x - 3.6)} ${n(y + 3.4)} ${n(x - 3)} ${n(y - 3)}Z`, i % 2 ? '#f79ac0' : bloom);
      let petals = '';
      for (let k = 0; k < 5; k += 1) {
        const a = ((k * 72 - 90) * Math.PI) / 180;
        petals += circle(x + 2.4 * Math.cos(a), y + 2.4 * Math.sin(a), 1.7, i % 2 ? '#fffdf6' : bloom);
      }
      return petals + circle(x, y, 1.4, i % 2 ? palette.gold : '#fffdf6');
    })
    .join('');
  return leaves + heads_ + rect(66, 134.600, 36, 10.4, 3.6, deep) + on((fill) => rect(66, 132.600, 36, 10, 3.6, fill));
}

/** Two gentle swags under the platform, and where the lamps hang on them. */
const SWAG = 'M36 163Q68 180 100 165Q132 180 164 163';
const LAMPS: ReadonlyArray<readonly [number, number]> = [[47, 170], [68, 175], [89, 171], [111, 171], [132, 175], [153, 170]];
function lanterns(p: Piece): string {
  const on = wrap(p.fabric, 0.7);
  const shape = (fill: string): string => LAMPS.map(([x, y]) => (p.style === 'stars' ? soft(starPath(x, y + 4.6, 4.8), fill, 2.2) : rect(x - 4.2, y + 0.6, 8.4, 9.6, 4, fill))).join('');
  return stroke(SWAG, palette.slate, 1.5) + on(shape) + (p.style === 'stars' ? '' : LAMPS.map(([x, y]) => rect(x - 2.8, y - 0.6, 5.6, 2.4, 1.2, palette.slateDeep)).join(''));
}

function flag(p: Piece): string {
  const on = wrap(p.fabric);
  const deep = dyeDeep(p.fabric.color);
  const d = p.style === 'banner' ? 'M101 12Q110 7 118 12T135 12V30Q127 35 118 30T101 30Z' : 'M101 11Q118 9 135 20.500Q118 31 101 31Z';
  return path(d, deep, { transform: 'translate(0 1.800)' }) + on((fill) => path(d, fill)) + rect(98, 9, 4.2, 41, 2.1, palette.wood) + rect(100.400, 10, 1.8, 39, 0.9, palette.woodShade) + circle(100, 8.600, 3.4, palette.goldDeep) + circle(100, 8, 3.2, palette.gold);
}

function bell(p: Piece): string {
  const on = wrap(p.fabric, 0.7);
  const deep = dyeDeep(p.fabric.color);
  if (p.style === 'chimes') {
    const bars: ReadonlyArray<readonly [number, number]> = [[140.5, 13], [146, 17], [151.5, 11], [157, 15]];
    return stroke('M148 95V100', palette.slateDeep, 1.6) + rect(137, 99, 23, 3.4, 1.7, palette.woodShade) + bars.map(([x, h]) => rect(x - 1.8, 104.4, 4.2, h, 2, deep)).join('') + on((fill) => bars.map(([x, h]) => rect(x - 2, 103.6, 4, h, 2, fill)).join(''));
  }
  const d = 'M148 100Q154.500 100.500 155 108Q155.400 113 158.500 116H137.500Q140.600 113 141 108Q141.500 100.500 148 100Z';
  return stroke('M148 94V101', palette.slateDeep, 1.8) + circle(148, 119, 2.6, palette.goldDeep) + path(d, deep, { transform: 'translate(0 1.400)' }) + on((fill) => path(d, fill)) + ellipse(144.500, 105.500, 1.4, 3, '#ffffff', { opacity: 0.6 });
}

const DRAW: Record<TreePlace, (p: Piece) => string> = { platform, ladder, walls, roof, door, window, slide, swing, flowers, lanterns, flag, bell };

/** Where a trim from an older or later save runs, for the pieces that have a straight edge to carry one. */
const TRIM_EDGE: Partial<Record<TreePlace, ReadonlyArray<readonly [number, number]>>> = { platform: [[33, 164], [167, 164]], roof: [[50, 98], [150, 98]] };

const pieceBody = (place: TreePlace, p: Piece, fixed: boolean): string => DRAW[place](p) + (TRIM_EDGE[place] ? trimAlong(TRIM_EDGE[place], p.trim) : '') + (fixed ? heads(place) : '');

/** From behind to in front. */
const LAYERS: readonly TreePlace[] = ['swing', 'slide', 'ladder', 'platform', 'walls', 'window', 'door', 'roof', 'flowers', 'flag', 'bell', 'lanterns'];

export interface TreehouseOpts {
  /** Lean the colours towards the evening (0..1), for the arrival's dusk. */
  evening?: number;
  /** This piece is only standing in its place so far: its nails and bolts are not in yet. */
  loose?: TreePlace;
}

/** The tree and everything built on it so far. */
export function treehouseSvg(t: Treehouse, opts: TreehouseOpts = {}): string {
  let body = crown(t.walls !== undefined) + trunk();
  for (const place of LAYERS) {
    const p: HomePiece | undefined = t[place];
    if (p) body += pieceBody(place, p, opts.loose !== place);
    if (place === 'platform' && t.platform) body += nestling();
  }
  return svg(`0 0 ${TREE.w} ${TREE.h}`, opts.evening ? tint(body, '#8672c8', opts.evening) : body, { className: 'rh-treehouse' });
}

/**
 * The evening lights, laid over the same box. 'lamps' are the windows and
 * lanterns; 'leaves' are the little lights among the leaves. There is
 * something to light from the very first piece on.
 */
export function treehouseLightsSvg(t: Treehouse, which: 'lamps' | 'leaves' | 'all' = 'all'): string {
  let body = '';
  if (which !== 'leaves') {
    // A lantern stands on the platform from the first evening.
    if (t.platform && !t.walls) body += halo(100, 140, 13) + rect(95, 133, 10, 14, 4, palette.windowLit) + rect(97.4, 135.4, 5.2, 9, 2.4, palette.windowLitCore) + rect(94, 146.4, 12, 3.4, 1.7, palette.slateDeep) + rect(94, 131, 12, 3.4, 1.7, palette.slateDeep);
    if (t.walls && !t.window) body += halo(84, 114, 7) + circle(84, 114, 4.4, palette.windowLit);
    if (t.window) {
      body += halo(84, 114, 13);
      body += t.window.style === 'heart' ? path(HEART, palette.windowLit, { transform: 'translate(84 114) scale(0.800) translate(-84 -114)' }) : circle(84, 114, 9, palette.windowLit) + circle(84, 114, 5.4, palette.windowLitCore) + rect(83.2, 105, 1.6, 18, 0.8, palette.wallLight) + rect(75, 113.2, 18, 1.6, 0.8, palette.wallLight);
    }
    if (t.door) body += halo(118, 126, 5) + circle(118, 126, 3.8, palette.windowLit);
    if (t.lanterns) {
      body += LAMPS.map(([x, y]) => halo(x, y + 5, 7.6, 1.2) + (t.lanterns?.style === 'stars' ? soft(starPath(x, y + 4.6, 2.8), palette.windowLitCore, 1.6) : rect(x - 2.4, y + 2.6, 4.8, 6, 2.4, palette.windowLitCore))).join('');
    }
    body += ellipse(100, TREE.groundY + 1, 56, 5, palette.glow, { opacity: 0.22 });
  }
  if (which !== 'lamps') {
    const dots: ReadonlyArray<readonly [number, number, number]> = [[30, 74, 2.4], [50, 56, 2], [66, 20, 2.4], [96, 28, 2], [130, 12, 2.2], [142, 50, 2.4], [172, 70, 2.2], [178, 96, 1.8], [24, 104, 1.8], [44, 92, 2], [160, 104, 2]];
    body += dots.map(([x, y, r], i) => halo(x, y, r * 2.6, 1.6) + (i % 3 === 0 ? sparkle(x, y, r * 2.4, palette.windowLitCore) : circle(x, y, r * 1.15, palette.windowLitCore))).join('');
  }
  return svg(`0 0 ${TREE.w} ${TREE.h}`, body, { className: 'rh-treehouse-lights' });
}

/** One piece alone in the square around it (`TREE_SPOTS`), for a button that then flies to its place. */
export function treePartSvg(place: TreePlace, p: Piece): string {
  const s = TREE_SPOTS[place];
  return svg(`${n(s.x)} ${n(s.y)} ${n(s.side)} ${n(s.side)}`, pieceBody(place, p, false));
}

/**
 * Drawings for the fix-it shop: the garage, the visitors, and what is seen
 * close up. Pure markup. Everything on the workbench is drawn in root units
 * (`benchSvg`), so buttons and pictures share one set of coordinates.
 */
import { DYE, dyeDeep, dyeLight, palette } from '../art';
import { spannerSvg } from './hands-art';
import { at, circle, crescent, ellipse, group, mix, n, path, rect, shadow, soft, sparkle, starPath, stroke, svg } from '../art/toy';
import type { DyeColor } from '../core/types';
import { STAGE_VIEWBOX, type Rect } from '../world/layout';
import { GEAR_R, GEAR_TEETH, type Bulb, type EnginePart, type GearKey, type Holes, type Shape, type Visitor } from './fix-it-plan';

export interface Tone {
  main: string;
  light: string;
  deep: string;
}
export const tone = (main: string): Tone => ({ main, light: mix(main, '#ffffff', 0.42), deep: mix(main, '#6a4c86', 0.24) });

/** Everybody but the player's own truck, which wears its own paint. */
export const VISITOR_TONE: Record<Exclude<Visitor, 'truck'>, Tone> = {
  digger: tone('#ffb765'),
  bus: tone('#8dbcf2'),
  tractor: tone('#8fd3a0'),
  train: tone('#f29488'),
  cart: tone('#cbb0f3'),
  icevan: tone('#f7b3cf'),
  plane: tone('#7fd0cf'),
};

/* ---------- Small shapes ---------- */

/** The middle of a wheel, a patch, a hole, a bulb: one outline each. */
export function shapeD(s: Shape, cx: number, cy: number, r: number): string {
  switch (s) {
    case 'circle':
      return `M${n(cx - r)} ${n(cy)}A${n(r)} ${n(r)} 0 1 1 ${n(cx + r)} ${n(cy)}A${n(r)} ${n(r)} 0 1 1 ${n(cx - r)} ${n(cy)}Z`;
    case 'square': {
      const k = r * 0.86;
      return `M${n(cx - k)} ${n(cy - k)}H${n(cx + k)}V${n(cy + k)}H${n(cx - k)}Z`;
    }
    case 'triangle':
      return `M${n(cx)} ${n(cy - r * 1.02)}L${n(cx + r * 1.02)} ${n(cy + r * 0.78)}H${n(cx - r * 1.02)}Z`;
    case 'star':
      return starPath(cx, cy + r * 0.04, r * 1.12, r * 0.6);
    case 'heart':
      return `M${n(cx)} ${n(cy + r)}C${n(cx - r * 1.7)} ${n(cy - r * 0.1)} ${n(cx - r * 0.95)} ${n(cy - r * 1.35)} ${n(cx)} ${n(cy - r * 0.45)}C${n(cx + r * 0.95)} ${n(cy - r * 1.35)} ${n(cx + r * 1.7)} ${n(cy - r * 0.1)} ${n(cx)} ${n(cy + r)}Z`;
  }
}
/** A shape as one soft toy piece. */
export const shapePiece = (s: Shape, cx: number, cy: number, r: number, fill: string, deep = ''): string =>
  (deep ? soft(shapeD(s, cx, cy + r * 0.14, r), deep, r * 0.3) : '') + soft(shapeD(s, cx, cy, r), fill, r * 0.3);

/** An empty place: a pale hollow with a light rim. */
const hollow = (draw: (fill: string, grow: number) => string): string => draw('#ffffff', 5) + draw('#8d83ad', 0);

/* ---------- The garage ---------- */

const X0 = -75.5;
const W = 845;

/** Warm walls, a tool board, an open door with the road outside, a tidy floor. Drawn once; nothing in it moves. */
export function garageSvg(): string {
  let boards = '';
  for (let x = X0; x < X0 + W; x += 58) boards += rect(x, 62, 2, 200, 0, '#ecd9bb', { opacity: 0.6 });
  const peg = (x: number, y: number, body: string): string => at(x, y, body, 1, { opacity: 0.9 });
  const door =
    // outside
    rect(588, 78, 172, 190, 26, '#cfe9f5') +
    path('M588 196Q640 168 690 188T760 178V268H588Z', '#c3e6cf') +
    path('M588 214Q650 196 760 212V268H588Z', '#a9d9b0') +
    path('M612 268Q640 232 676 222Q700 216 706 212L716 214Q710 226 700 236Q684 250 684 268Z', palette.roadLight) +
    ellipse(636, 104, 18, 7, '#ffffff', { opacity: 0.9 }) + ellipse(648, 99, 13, 8, '#ffffff', { opacity: 0.9 }) +
    circle(722, 104, 13, '#ffe08a') +
    // the rolled-up door and its frame
    rect(580, 70, 188, 20, 10, '#9fd0f1') + rect(580, 84, 188, 7, 3.5, '#77b7e6') +
    rect(576, 72, 13, 198, 6, '#d9b48f') + rect(576, 72, 5, 198, 2.5, '#eccfae') + rect(760, 72, 13, 198, 6, '#d9b48f');
  const tools =
    rect(-64, 92, 150, 104, 16, '#d9b48f') + rect(-64, 88, 150, 104, 16, '#efd6b4') +
    [-46, -18, 10, 38, 66].map((x) => circle(x, 100, 2.4, '#d9b48f')).join('') +
    peg(-44, 104, rect(-4, 0, 8, 26, 4, '#f1837e') + rect(-2, 24, 4, 28, 2, palette.slateLight)) +
    peg(-16, 101, `<g transform="rotate(90) scale(0.5) translate(0 -35)">${spannerSvg().replace('<svg', '<svg width="124" height="70"')}</g>`) +
    peg(14, 104, rect(-3.4, 12, 6.8, 44, 3.4, '#ffb070') + rect(-14, 2, 28, 14, 5, palette.slate)) +
    peg(46, 104, circle(0, 16, 15, '#625d80') + circle(0, 16, 7, '#efd6b4'));
  const tyre = (y: number): string => rect(-62, y, 60, 20, 10, palette.tyre) + rect(-62, y, 60, 8, 4, palette.tyreLight);
  return svg(
    STAGE_VIEWBOX,
    rect(X0, 0, W, 270, 0, '#f9ecd3') + rect(X0, 0, W, 66, 0, '#fdf5e4') + boards +
      rect(X0, 62, W, 8, 0, '#ecd3ae') +
      door + tools +
      // floor, with a soft mat where the work is done
      rect(X0, 262, W, 130, 0, '#d8d2e8') + rect(X0, 262, W, 9, 0, '#c4bcdc') +
      path(`M${X0} 330Q200 306 420 322T${X0 + W} 312V392H${X0}Z`, '#e2ddef') +
      ellipse(347, 338, 208, 30, '#c9c2e0') + ellipse(347, 335, 200, 27, '#efeaf8') +
      tyre(246) + tyre(228) + tyre(210) +
      rect(702, 280, 58, 36, 9, '#ee8a86') + rect(702, 280, 58, 13, 6.5, '#f8ada4') + rect(721, 271, 20, 11, 5.5, palette.slate),
    { fit: 'slice' },
  );
}

/** A little framed picture of a visitor on the wall. */
export const photoSvg = (inner: string): string =>
  svg('0 0 60 52', rect(1, 3, 58, 48, 10, '#d9b48f') + rect(1, 0, 58, 48, 10, '#fffaf0') + rect(6, 5, 48, 38, 6, '#d5ebfb') + rect(6, 32, 48, 11, 5, '#c3e6cf') + `<g>${inner.replace('<svg', '<svg x="9" y="8" width="42" height="33"')}</g>`);

/* ---------- Visitors ---------- */

/** Eyes on the glass (or on white eyeballs), a cheek and a mouth that can smile. */
function face(x: number, y: number, k: number, opts: { ball?: boolean; mouth: [number, number]; ink: string; blush: string }): string {
  const [mx, my] = opts.mouth;
  return (
    group(
      'rh-eyes-open',
      (opts.ball ? circle(x - 7 * k, y, 8 * k, '#ffffff') + circle(x + 8 * k, y, 8 * k, '#ffffff') : '') +
        ellipse(x - 6 * k, y, 4.6 * k, 5.8 * k, palette.eye) + ellipse(x + 8.4 * k, y + 0.5 * k, 4.4 * k, 5.6 * k, palette.eye) +
        circle(x - 4.4 * k, y - 2.2 * k, 1.9 * k, '#ffffff') + circle(x + 9.9 * k, y - 1.7 * k, 1.8 * k, '#ffffff'),
    ) +
    group('rh-eyes-closed', stroke(`M${n(x - 11 * k)} ${y}Q${n(x - 6 * k)} ${n(y + 5 * k)} ${n(x - 1 * k)} ${y}M${n(x + 4 * k)} ${n(y + 0.5 * k)}Q${n(x + 8.4 * k)} ${n(y + 5.5 * k)} ${n(x + 13 * k)} ${n(y + 0.5 * k)}`, palette.eye, 2.7 * k), { opacity: 0 }) +
    circle(mx - 12 * k, my - 1.5 * k, 4.2 * k, opts.blush, { opacity: 0.85 }) +
    group('fix-sad', stroke(`M${n(mx - 5 * k)} ${n(my + 2 * k)}Q${mx} ${n(my - 0.6 * k)} ${n(mx + 5 * k)} ${n(my + 2 * k)}`, opts.ink, 2.7 * k)) +
    group('fix-glad', path(`M${n(mx - 7 * k)} ${n(my - 1.4 * k)}Q${mx} ${n(my + 11 * k)} ${n(mx + 7 * k)} ${n(my - 1.4 * k)}Q${mx} ${n(my + 2 * k)} ${n(mx - 7 * k)} ${n(my - 1.4 * k)}Z`, opts.ink, { stroke: opts.ink, 'stroke-width': 2 * k, 'stroke-linejoin': 'round' }), { opacity: 0 })
  );
}

const inkOf = (t: Tone): string => mix(t.deep, '#4a4466', 0.5);
const BLUSH = '#ffa3a0';

const wheelAt = (cx: number, cy: number, r: number, hub: string, spokes = 5): string => {
  let holes = '';
  for (let i = 0; i < spokes; i += 1) {
    const a = ((i * 360) / spokes) * (Math.PI / 180);
    holes += circle(cx + r * 0.34 * Math.cos(a), cy + r * 0.34 * Math.sin(a), r * 0.1, palette.rimShade);
  }
  return circle(cx, cy, r, palette.tyre) + path(crescent(cx, cy, r, 160, 290, 1.5), palette.tyreLight) + group('rh-wheel', circle(cx, cy, r, palette.tyre, { opacity: 0 }) + circle(cx, cy, r * 0.58, palette.rim) + holes + circle(cx, cy, r * 0.2, hub));
};
const woodWheel = (cx: number, cy: number, r: number, flower?: DyeColor): string => {
  let spokes = '';
  for (let i = 0; i < 4; i += 1) spokes += rect(cx - r * 0.09, cy - r * 0.8, r * 0.18, r * 1.6, r * 0.08, DYE[(['pink', 'yellow', 'aqua', 'purple'] as const)[i]], { transform: `rotate(${i * 45} ${cx} ${cy})` });
  return circle(cx, cy, r, 'none', { stroke: '#b98f68', 'stroke-width': r * 0.24 }) + circle(cx, cy - 1, r, 'none', { stroke: '#d9b48f', 'stroke-width': r * 0.17 }) + group('rh-wheel', circle(cx, cy, r * 1.1, '#ffffff', { opacity: 0 }) + spokes + (flower ? at(cx, cy, flowerMarkup(flower), r * 0.015) : circle(cx, cy, r * 0.24, '#fffaf0') + circle(cx, cy, r * 0.12, '#f79ac0')));
};
const lamp = (x: number, y: number, k = 1): string => rect(x - 3.4 * k, y - 6 * k, 8 * k, 12 * k, 3.6 * k, palette.lamp);
/** Lamp light: hidden until `.is-lit`. */
const beam = (x: number, y: number): string =>
  group('rh-lights', path(`M${x} ${y}L${x + 34} ${y - 14}Q${x + 42} ${y} ${x + 34} ${y + 14}Z`, palette.lampGlow, { opacity: 0.55 }) + circle(x, y, 10, palette.lampGlow, { opacity: 0.8 }), { opacity: 0 });

export interface VisitorLook {
  /** Its box, and the ground in it. */
  w: number;
  h: number;
  ground: number;
  /** Where each kind of trouble is, in the box. */
  wheel: { x: number; y: number; r: number };
  panel: { x: number; y: number; r: number };
  lamp: { x: number; y: number; r: number };
  bumper: { x: number; y: number; r: number };
  /** The part of the box with the face. */
  face: Rect;
}
/** The player's own truck is drawn by characterSvg in its 120 x 100 box. */
export const LOOKS: Record<Visitor, VisitorLook> = {
  truck: { w: 120, h: 100, ground: 92, wheel: { x: 90, y: 78, r: 15 }, panel: { x: 38, y: 50, r: 17 }, lamp: { x: 114, y: 51, r: 10 }, bumper: { x: 110, y: 74, r: 13 }, face: { x: 60, y: 12, w: 64, h: 64 } },
  digger: { w: 240, h: 150, ground: 138, wheel: { x: 132, y: 112, r: 26 }, panel: { x: 54, y: 78, r: 26 }, lamp: { x: 144, y: 74, r: 14 }, bumper: { x: 146, y: 100, r: 18 }, face: { x: 66, y: 4, w: 104, h: 104 } },
  bus: { w: 240, h: 150, ground: 138, wheel: { x: 62, y: 116, r: 22 }, panel: { x: 122, y: 92, r: 24 }, lamp: { x: 222, y: 98, r: 14 }, bumper: { x: 216, y: 112, r: 18 }, face: { x: 140, y: 18, w: 104, h: 104 } },
  tractor: { w: 240, h: 150, ground: 138, wheel: { x: 68, y: 96, r: 42 }, panel: { x: 148, y: 78, r: 24 }, lamp: { x: 210, y: 76, r: 14 }, bumper: { x: 210, y: 96, r: 16 }, face: { x: 142, y: 32, w: 90, h: 90 } },
  train: { w: 240, h: 150, ground: 138, wheel: { x: 88, y: 116, r: 30 }, panel: { x: 116, y: 74, r: 24 }, lamp: { x: 196, y: 42, r: 14 }, bumper: { x: 212, y: 112, r: 18 }, face: { x: 142, y: 32, w: 90, h: 90 } },
  cart: { w: 240, h: 150, ground: 138, wheel: { x: 126, y: 110, r: 28 }, panel: { x: 92, y: 80, r: 24 }, lamp: { x: 212, y: 66, r: 14 }, bumper: { x: 200, y: 100, r: 16 }, face: { x: 132, y: 42, w: 90, h: 90 } },
  icevan: { w: 240, h: 150, ground: 138, wheel: { x: 62, y: 116, r: 22 }, panel: { x: 84, y: 98, r: 20 }, lamp: { x: 224, y: 96, r: 14 }, bumper: { x: 216, y: 112, r: 18 }, face: { x: 140, y: 30, w: 98, h: 98 } },
  plane: { w: 240, h: 150, ground: 138, wheel: { x: 154, y: 122, r: 17 }, panel: { x: 92, y: 74, r: 21 }, lamp: { x: 206, y: 92, r: 14 }, bumper: { x: 208, y: 84, r: 16 }, face: { x: 132, y: 30, w: 90, h: 90 } },
};

/** A visitor, facing right. State classes on the holder: is-asleep, is-glad, is-lit, is-rolling, is-testing. */
export function visitorSvg(v: Exclude<Visitor, 'truck'>, opts: { viewBox?: Rect; flower?: DyeColor; flat?: boolean; track?: boolean } = {}): string {
  const { viewBox, flower, flat, track } = opts;
  // A flat tyre sits squashed on the ground.
  const low = (x: number, wheel: string): string => (flat ? `<g transform="translate(${n(x - x * 1.07)} ${n(138 - 138 * 0.8)}) scale(1.07 0.8)">${wheel}</g>` : wheel);
  const t = VISITOR_TONE[v];
  const ink = inkOf(t);
  let body = '';
  switch (v) {
    case 'digger':
      body =
        rect(26, 88, 132, 20, 10, palette.slate) + rect(26, 88, 132, 8, 4, palette.slateLight, { opacity: 0.6 }) +
        // engine box and counterweight
        rect(24, 58, 74, 40, 13, t.deep) + rect(24, 54, 74, 40, 13, t.main) + rect(30, 58, 58, 8, 4, t.light) +
        [40, 52, 64].map((x) => rect(x, 72, 6, 14, 3, t.deep, { opacity: 0.7 })).join('') +
        // the arm: boom, stick, bucket
        group('fix-arm', stroke('M144 84L182 40L212 74', t.deep, 15) + stroke('M144 82L182 38L212 72', t.main, 14) + stroke('M150 74L181 38', t.light, 4) + circle(182, 39, 6, t.deep) + path('M198 70H226Q230 86 220 98Q206 106 192 98Q202 90 198 70Z', palette.slate, { transform: 'translate(0 2)' }) + path('M198 70H226Q230 86 220 96Q206 104 192 96Q202 88 198 70Z', '#b7b0d8') + circle(211, 74, 5, t.deep)) +
        // cab
        path('M80 98V32Q80 18 94 18H132Q146 18 150 30L156 60V90Q156 98 148 98Z', t.deep, { transform: 'translate(0 3)' }) +
        path('M80 98V32Q80 18 94 18H132Q146 18 150 30L156 60V90Q156 98 148 98Z', t.main) +
        path('M80 34V32Q80 18 94 18H132Q146 18 150 30L151 34Z', t.light) +
        soft('M94 36H138L144 62H94Z', palette.glassLight, 8) + soft('M94 52H142L144 62H94Z', palette.glass, 8) +
        face(116, 50, 1.15, { mouth: [128, 80], ink, blush: BLUSH }) + lamp(150, 74) + beam(154, 74) +
        (track
          ? rect(18, 88, 148, 50, 25, palette.tyre) + rect(18, 88, 148, 12, 6, palette.tyreLight, { opacity: 0.7 }) + rect(27, 97, 130, 32, 16, palette.slate) + [34, 56, 78, 100, 122, 144].map((x) => rect(x, 133, 12, 7, 3, palette.tyre)).join('') +
            [43, 92, 141].map((x, i) => circle(x, 113, i === 1 ? 10 : 14, palette.slateLight) + circle(x, 113, i === 1 ? 6 : 9, t.main) + circle(x, 113, 3, '#fffaf0')).join('')
          : wheelAt(52, 112, 26, t.main) + wheelAt(132, 112, 26, t.main));
      break;
    case 'bus':
      body =
        rect(14, 28, 212, 94, 24, t.deep) + rect(14, 24, 212, 92, 24, t.main) + path('M14 44Q14 24 38 24H202Q224 24 226 44Z', t.light) +
        [30, 70, 110].map((x) => rect(x, 46, 32, 28, 9, palette.glass) + path(`M${x} 66V55Q${x} 46 ${x + 9} 46H${x + 22}Z`, palette.glassLight)).join('') +
        rect(14, 84, 212, 9, 0, '#fffaf0', { opacity: 0.85 }) + rect(14, 104, 212, 12, 6, t.deep, { opacity: 0.5 }) +
        path('M152 40H208Q221 40 222 54V76H160Q152 76 152 68Z', palette.glassLight) + path('M152 60H222V76H160Q152 76 152 68Z', palette.glass) +
        face(186, 58, 1.2, { mouth: [198, 92], ink, blush: BLUSH }) + lamp(221, 98) + beam(225, 98) +
        rect(200, 106, 32, 11, 5.5, palette.slateLight) + rect(200, 112, 32, 5, 2.5, palette.slate, { opacity: 0.5 }) +
        path('M36 117A26 26 0 0 1 88 117Z', t.deep) + path('M148 117A26 26 0 0 1 200 117Z', t.deep) +
        low(62, wheelAt(62, 116, 22, t.main)) + wheelAt(174, 116, 22, t.main);
      break;
    case 'tractor':
      body =
        rect(172, 22, 9, 40, 4.5, palette.slate) + rect(169, 16, 15, 9, 4.5, palette.slateDeep) +
        // cab
        rect(46, 26, 74, 64, 12, t.deep) + rect(56, 34, 56, 40, 9, palette.glass) + path('M56 62V43Q56 34 65 34H98Z', palette.glassLight) + rect(38, 18, 90, 13, 6.5, t.light) + rect(38, 25, 90, 6, 3, t.main) +
        // hood
        rect(96, 54, 122, 52, 18, t.deep) + rect(96, 50, 122, 52, 18, t.main) + rect(104, 53, 96, 9, 4.5, t.light) + rect(110, 98, 104, 13, 6.5, palette.slate) +
        [126, 137, 148].map((x) => rect(x, 72, 5, 18, 2.5, t.deep, { opacity: 0.65 })).join('') +
        face(184, 72, 1.1, { ball: true, mouth: [193, 88], ink, blush: BLUSH }) + lamp(214, 76) + beam(218, 76) +
        path('M20 96A48 48 0 0 1 116 96L106 96A38 38 0 0 0 30 96Z', t.main) + low(68, wheelAt(68, 96, 42, t.light, 6)) + wheelAt(186, 116, 22, t.light);
      break;
    case 'train':
      body =
        group('fix-puff', circle(170, 6, 8, '#ffffff') + circle(182, -4, 11, '#ffffff') + circle(196, -14, 8, '#ffffff'), { opacity: 0 }) +
        rect(150, 22, 22, 34, 5, palette.slate) + rect(145, 14, 32, 12, 6, palette.slateDeep) +
        // cab
        rect(16, 22, 74, 84, 12, t.deep) + rect(16, 18, 74, 84, 12, t.main) + rect(28, 34, 46, 34, 9, palette.glass) + path('M28 58V43Q28 34 37 34H62Z', palette.glassLight) + rect(8, 12, 90, 13, 6.5, '#8dbcf2') + rect(8, 20, 90, 5, 2.5, '#6a9bd6') +
        // boiler
        rect(74, 50, 146, 56, 27, t.deep) + rect(74, 46, 146, 56, 27, t.main) + rect(92, 50, 104, 9, 4.5, t.light) + rect(134, 46, 9, 56, 0, '#ffd65e') + rect(98, 38, 22, 13, 6.5, '#ffd65e') +
        rect(24, 98, 188, 13, 6.5, palette.slate) + path('M196 100H222L234 126Q235 130 230 130H200Z', palette.slateLight) + [206, 215, 223].map((x) => stroke(`M${x} 106L${x + 3} 126`, palette.slate, 3)).join('') +
        face(184, 72, 1.15, { ball: true, mouth: [194, 90], ink, blush: '#ffb9a8' }) + rect(188, 34, 16, 15, 5, '#ffd65e') + lamp(202, 42) + beam(206, 42) +
        wheelAt(52, 116, 22, t.light) + wheelAt(124, 116, 22, t.light) + wheelAt(178, 122, 16, t.light) + rect(48, 111, 80, 8, 4, palette.slateLight) + circle(52, 115, 4, palette.slateDeep) + circle(124, 115, 4, palette.slateDeep);
      break;
    case 'cart':
      body =
        // canopy on two posts
        rect(40, 26, 6, 48, 3, '#d9b48f') + rect(160, 26, 6, 48, 3, '#d9b48f') +
        [30, 54, 78, 102, 126, 150].map((x, i) => path(`M${x} 26H${x + 25}V34A12.5 11 0 0 1 ${x} 34Z`, i % 2 ? '#fffaf0' : '#f79ac0')).join('') + path('M44 8H162L175 28H30Z', '#f9b4d0', { stroke: '#f9b4d0', 'stroke-width': 5, 'stroke-linejoin': 'round' }) + path('M50 11H156L159 16H46Z', '#ffffff', { opacity: 0.5 }) +
        // basket
        path('M26 64H204Q212 64 211 74L206 100Q203 110 193 110H46Q36 110 32 100L22 74Q20 64 26 64Z', t.deep, { transform: 'translate(0 4)' }) + path('M26 64H204Q212 64 211 74L206 100Q203 110 193 110H46Q36 110 32 100L22 74Q20 64 26 64Z', t.main) + rect(20, 59, 196, 12, 6, t.light) +
        [44, 66, 88, 110].map((x, i) => circle(x, 60, 7, ['#ffd65e', '#f79ac0', '#7fd8d6', '#ffb070'][i]) + circle(x, 60, 3, '#fffaf0')).join('') +
        stroke('M204 100Q224 104 234 96', '#b98f68', 7) +
        // the lantern
        stroke('M196 60V50H212V56', '#b98f68', 4) + rect(204, 56, 17, 20, 6, palette.lamp) + rect(203, 53, 19, 6, 3, '#dd9a2c') + rect(203, 74, 19, 5, 2.5, '#dd9a2c') + beam(214, 66) +
        face(176, 82, 1.05, { ball: true, mouth: [180, 99], ink, blush: '#f79ac0' }) +
        woodWheel(56, 110, 25, flower) + woodWheel(126, 110, 25, flower);
      break;
  }
  if (v === 'icevan')
    body =
      // a big soft cone on the roof
      path('M58 30L74 2L90 30Z', '#e6b980', { transform: 'rotate(180 74 16)' }) + circle(63, 0, 10, '#fff3f8') + circle(85, 0, 10, '#ffd9e8') + circle(74, -8, 12, '#f79ac0') + circle(78, -13, 3.4, '#ffffff', { opacity: 0.7 }) +
      // the van
      rect(14, 32, 148, 88, 20, t.deep) + rect(14, 28, 148, 88, 20, t.main) + rect(24, 31, 126, 8, 4, t.light) +
      path('M140 50H188Q204 50 211 64L224 88Q230 92 230 102V112Q230 120 220 120H140Z', t.deep) + path('M140 46H188Q204 46 211 60L224 84Q230 88 230 98V108Q230 116 220 116H140Z', t.main) +
      path('M158 54H186Q197 54 203 65L211 82H158Z', palette.glassLight) + path('M158 68H204.500L211 82H158Z', palette.glass) +
      // the hatch with its striped blind and a counter
      rect(34, 50, 92, 34, 8, '#fff7ec') + rect(34, 50, 92, 12, 6, '#f0dcc3', { opacity: 0.7 }) + [48, 68, 88, 108].map((x, i) => path(`M${x - 6} 74H${x + 6}L${x} 84Z`, '#e6b980') + circle(x, 71, 7, ['#f79ac0', '#fff3f8', '#a9e0dc', '#ffe08a'][i])).join('') +
      [28, 46, 64, 82, 100, 118].map((x, i) => path(`M${x} 44H${x + 18}V52A9 9 0 0 1 ${x} 52Z`, i % 2 ? '#fffaf0' : '#7fd8d6')).join('') + rect(28, 82, 106, 8, 4, '#fffaf0') +
      rect(14, 104, 216, 12, 6, t.deep, { opacity: 0.5 }) + face(184, 66, 1.1, { mouth: [208, 92], ink, blush: '#f57fb0' }) + lamp(224, 98) + beam(228, 98) +
      path('M36 117A26 26 0 0 1 88 117Z', t.deep) + path('M154 117A26 26 0 0 1 206 117Z', t.deep) + low(62, wheelAt(62, 116, 22, '#fffaf0')) + wheelAt(180, 116, 22, '#fffaf0');
  if (v === 'plane')
    body =
      // tail, far wing
      path('M20 34Q18 24 30 24H40Q48 24 52 34L62 62H30Z', t.deep) + path('M24 34Q22 26 32 26H40Q47 26 50 34L58 58H32Z', '#ffd65e') + rect(8, 60, 46, 12, 6, '#ffbf5a') +
      path('M96 60L78 30Q76 24 84 24H100Q106 24 110 30L132 60Z', t.deep, { opacity: 0.8 }) +
      // body
      path('M30 60Q60 46 120 44H176Q216 44 216 80Q216 112 176 112H128Q60 108 30 76Q22 66 30 60Z', t.deep, { transform: 'translate(0 4)' }) + path('M30 60Q60 46 120 44H176Q216 44 216 80Q216 112 176 112H128Q60 108 30 76Q22 66 30 60Z', t.main) + path('M52 58Q92 48 130 49H170Q190 49 198 56Q150 54 110 57T52 62Z', t.light) +
      // cockpit
      path('M112 46Q116 22 140 22Q162 22 168 46Z', palette.glassLight) + path('M113 40H167L168 47H112Z', palette.glass) +
      // near wing
      path('M78 88H142Q152 88 146 97L128 116Q124 121 116 121H76Q66 121 68 112Z', t.deep) + path('M78 84H142Q152 84 146 93L128 112Q124 117 116 117H76Q66 117 68 108Z', '#ffd65e') + rect(82, 88, 52, 6, 3, '#fff0b0') +
      face(176, 72, 1.2, { ball: true, mouth: [190, 92], ink, blush: BLUSH }) +
      // nose and propeller
      group('fix-prop', ellipse(222, 80, 7, 40, '#ffffff', { opacity: 0.55 }) + rect(218, 44, 8, 72, 4, '#d9b48f')) + ellipse(220, 80, 9, 12, '#f1837e') + circle(218, 76, 3, '#ffffff', { opacity: 0.6 }) + lamp(204, 98) + beam(208, 98) +
      // legs
      stroke('M150 108L154 122M44 78L46 124', palette.slate, 7) + wheelAt(154, 122, 17, '#ffd65e') + wheelAt(46, 128, 10, '#ffd65e');
  const box = viewBox ? `${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}` : '0 0 240 150';
  return svg(box, group('rh-shadow', shadow(122, 139, 106, 6)) + group('rh-body', body), { className: `rh-char fix-visitor fix-visitor-${v}` });
}

/* ---------- The workbench: the broken place, close up ---------- */

/** The close-up card (the kit's PLAY region). */
export const BENCH: Rect = { x: 140, y: 120, w: 414, h: 246 };
export const benchSvg = (body: string): string => svg(`${BENCH.x} ${BENCH.y} ${BENCH.w} ${BENCH.h}`, body);

export type Back = 'arch' | 'plain' | 'chassis' | 'wood';
/** The dark arch a wheel sits in. It moves with the wheel. */
export const archSvg = (t: Tone): string => benchSvg(path('M214 400V246A133 126 0 0 1 480 246V400Z', mix(t.deep, '#4a4466', 0.35)));
/** The floor in front of the arch. */
export const floorSvg = (): string => benchSvg(rect(140, 340, 414, 30, 0, '#d8d2e8') + rect(140, 340, 414, 6, 0, '#c4bcdc'));
/** The side of the visitor behind the work. */
export function benchBack(t: Tone, kind: Back): string {
  if (kind === 'wood') {
    return rect(140, 120, 414, 246, 0, '#e6f3df') + rect(140, 338, 414, 30, 0, '#bfe3a6') + rect(140, 338, 414, 6, 0, '#a3d188') + rect(140, 138, 414, 60, 0, t.main) + rect(140, 186, 414, 12, 0, t.deep, { opacity: 0.6 }) + [172, 232, 292, 402, 462, 522].map((x, i) => circle(x, 160, 9, ['#ffd65e', '#f79ac0', '#7fd8d6'][i % 3]) + circle(x, 160, 4, '#fffaf0')).join('');
  }
  if (kind === 'chassis') return rect(140, 120, 414, 246, 0, t.main) + rect(140, 120, 414, 34, 0, t.light) + rect(140, 238, 414, 140, 0, '#e6e1f1') + rect(140, 232, 414, 12, 0, t.deep) + rect(140, 332, 414, 34, 0, '#c9a98c') + [150, 206, 262, 318, 374, 430, 486, 542].map((x) => rect(x, 336, 34, 12, 4, '#b08a6a')).join('') + rect(140, 326, 414, 9, 0, palette.slateLight) + rect(140, 326, 414, 3, 0, '#ffffff', { opacity: 0.6 });
  if (kind === 'arch') return rect(140, 120, 414, 246, 0, t.main) + rect(140, 120, 414, 26, 0, t.light) + rect(140, 316, 414, 26, 0, t.deep, { opacity: 0.55 });
  return rect(140, 120, 414, 246, 0, t.main) + rect(140, 120, 414, 20, 0, t.light) + rect(140, 350, 414, 20, 0, t.deep, { opacity: 0.6 });
}

/* ---------- A big wheel ---------- */

/** The middle of the big wheel on the bench, and its radius. */
export const WHEEL = { x: 347, y: 244, r: 110 } as const;
/** Bolt places round the middle. Their buttons are 80 wide, so every pair is 98 apart one way or the other. */
export const HOLES: Record<Holes, ReadonlyArray<readonly [number, number]>> = {
  2: [[-52, 0], [52, 0]],
  3: [[0, -52], [-50, 48], [50, 48]],
  4: [[-50, -48], [50, -48], [-50, 50], [50, 50]],
};

export interface BigWheel {
  rim: string;
  rimDeep: string;
  shape: Shape;
  holes: Holes;
  /** Chunky blocks round the edge. */
  lugs?: boolean;
  /** The old wheel: dull, with a dent. */
  old?: boolean;
  /** A thick, soft tyre with a small rim and no bolts. */
  fat?: boolean;
}
/** A wheel round (0, 0) with radius 110. `see` is the axle's colour seen through the middle. */
export function bigWheel(o: BigWheel, see = '#8d83ad'): string {
  const rim = o.old ? mix(o.rim, '#a59cb4', 0.55) : o.rim;
  const deep = o.old ? mix(o.rimDeep, '#8d86a0', 0.55) : o.rimDeep;
  let tread = '';
  const lugs = o.lugs ? 16 : 0;
  for (let i = 0; i < lugs; i += 1) tread += rect(-11, -112, 22, 22, 6, palette.tyre, { transform: `rotate(${n((i * 360) / lugs)})` });
  if (o.fat) {
    let holes = '';
    for (let i = 0; i < 5; i += 1) holes += circle(33 * Math.cos((i * 2 * Math.PI) / 5 - 0.3), 33 * Math.sin((i * 2 * Math.PI) / 5 - 0.3), 7.5, deep);
    return tread + circle(0, 0, o.lugs ? 102 : 110, palette.tyre) + path(crescent(0, 0, o.lugs ? 100 : 108, 160, 290, 1.5), palette.tyreLight) + circle(0, 0, 56, deep) + circle(0, -2, 53, rim) + path(crescent(0, -2, 53, 175, 285, 1.4), '#ffffff', { opacity: 0.4 }) + holes + circle(0, 0, 14, deep) + circle(0, -1, 11, '#fffaf0');
  }
  return (
    tread + circle(0, 0, o.lugs ? 102 : 110, palette.tyre) + path(crescent(0, 0, o.lugs ? 100 : 108, 160, 290, 1.35), palette.tyreLight) +
    circle(0, 0, 87, deep) + circle(0, -2, 84, rim) + path(crescent(0, -2, 84, 175, 285, 1.4), '#ffffff', { opacity: 0.35 }) +
    (o.old ? stroke('M-62 -34Q-46 -30 -40 -44M58 6Q50 18 60 28', deep, 5) : '') +
    HOLES[o.holes].map(([x, y]) => ellipse(x, y + 1, 15, 14, deep) + ellipse(x, y, 11, 10, '#6f6694')).join('') +
    soft(shapeD(o.shape, 0, 0, 25), deep, 12) + soft(shapeD(o.shape, 0, 0, 22), see, 6)
  );
}
/** The bare axle: a plate with the bolt places and the shape the wheel must fit over. */
export function axlePlate(shape: Shape, holes: Holes, post: string): string {
  return (
    circle(0, 0, 92, '#ffffff', { opacity: 0.12 }) +
    circle(0, 4, 78, palette.slateDeep) + circle(0, 0, 78, palette.slate) + path(crescent(0, 0, 78, 175, 285, 1.4), '#ffffff', { opacity: 0.35 }) +
    HOLES[holes].map(([x, y]) => circle(x, y, 13, '#ffffff', { opacity: 0.4 }) + circle(x, y, 10, '#6f6694')).join('') +
    shapePiece(shape, 0, 0, 24, post, mix(post, '#4a4466', 0.3))
  );
}
/** The big wheel in its own box (114 round the middle), for a layer on the bench. */
export const wheelTile = (o: BigWheel): string => svg('-114 -114 228 228', bigWheel(o, '#fffaf0'));

/** The hole that lets the air out, with its little bubbles, and the patch that covers it. */
export const leakSvg = (s: Shape, x: number, y: number, r = 19): string => hollow((fill, grow) => soft(shapeD(s, x, y, r + grow), fill, r * 0.3)) ;
export const patchSvg = (s: Shape, c: DyeColor): string =>
  svg('0 0 80 80', soft(shapeD(s, 40, 43, 25), dyeDeep(c), 13) + soft(shapeD(s, 40, 40, 25), DYE[c], 13) + soft(shapeD(s, 40, 40, 16), dyeLight(c), 5));
export const bubbleSvg = (): string => svg('0 0 20 20', circle(10, 10, 9, '#ffffff', { opacity: 0.85 }) + circle(10, 10, 6.5, '#d5ebfb') + circle(7.4, 7, 2.2, '#ffffff'));
/** The valve where the pump's hose goes. */
export const hoseSvg = (): string => benchSvg(stroke('M470 340Q440 372 400 350T347 330', '#7e789f', 7) + stroke('M470 338Q440 370 400 348T347 328', '#a9a3d2', 4));

/** The shiny cap over a wheel's middle, with a star on it. */
export const hubcapSvg = (): string => svg('-46 -46 92 92', circle(0, 4, 40, dyeDeep('gold')) + circle(0, 0, 40, DYE.gold) + circle(0, 0, 30, dyeLight('gold')) + soft(starPath(0, 1, 16), DYE.gold, 5) + ellipse(-14, -20, 9, 5, '#ffffff', { opacity: 0.8, transform: 'rotate(-30 -14 -20)' }));

/* ---------- The engine's rod ---------- */

export const ROD = { left: { x: 236, y: 206 }, right: { x: 458, y: 206 }, wheelR: 60, crank: 22 } as const;
export const engineWheel = (t: Tone, old = false): string => {
  let spokes = '';
  for (let i = 0; i < 6; i += 1) spokes += rect(-3.6, -46, 7.2, 92, 3, t.deep, { transform: `rotate(${i * 30})` });
  return svg('-62 -62 124 124', circle(0, 2, 59, palette.slateDeep) + circle(0, 0, 58, palette.slateLight) + circle(0, 0, 48, '#8d83ad') + spokes + circle(0, 0, 22, t.deep) + circle(0, -1, 20, old ? palette.slate : t.main));
};
const rodEnd = (s: Shape, x: number, y: number, c: DyeColor, see: string): string => circle(x, y + 3, 29, dyeDeep(c)) + circle(x, y, 29, DYE[c]) + soft(shapeD(s, x, y, 12), dyeDeep(c), 9) + soft(shapeD(s, x, y, 11), see, 4);
/** The rod between two points `len` apart, its middle at (0, 0). */
export function rodMarkup(a: Shape, b: Shape, c: DyeColor, len: number, see = '#6f6694'): string {
  const h = len / 2;
  return rect(-h, -7, len, 20, 10, dyeDeep(c)) + rect(-h, -11, len, 20, 10, DYE[c]) + rect(-h + 34, -7, len - 68, 5, 2.5, '#ffffff', { opacity: 0.5 }) + rodEnd(a, -h, 0, c, see) + rodEnd(b, h, 0, c, see);
}
export const rodTile = (a: Shape, b: Shape, c: DyeColor): string => svg('-80 -34 160 68', rodMarkup(a, b, c, 96, '#fffaf0'));

/* ---------- The teammate's wooden wheel ---------- */

export function woodRim(): string {
  return circle(0, 4, 92, 'none', { stroke: '#a87f5f', 'stroke-width': 26 }) + circle(0, 0, 92, 'none', { stroke: '#d9b48f', 'stroke-width': 26 }) + circle(0, 0, 98, 'none', { stroke: '#ecd0ac', 'stroke-width': 5 });
}
export const woodHub = (): string => circle(0, 3, 27, '#a87f5f') + circle(0, 0, 27, '#d9b48f') + circle(0, 0, 18, '#ecd0ac');
/** One spoke pointing at `deg`, in a square box of 88 round its middle. */
export const spokeSvg = (c: DyeColor, deg: number): string =>
  svg('-44 -44 88 88', group(null, rect(-34, -8, 68, 20, 9, dyeDeep(c)) + rect(-34, -11, 68, 20, 9, DYE[c]) + rect(-26, -7, 40, 5, 2.5, '#ffffff', { opacity: 0.55 }) + circle(-25, 0, 4.4, dyeDeep(c)) + circle(25, 0, 4.4, dyeDeep(c)), { transform: `rotate(${deg})` }));
/** Where that spoke is missing. */
export const spokeGap = (deg: number): string => rect(26, -9, 54, 18, 8, '#ffffff', { opacity: 0.55, transform: `rotate(${deg})` });
export const FLOWERS: readonly DyeColor[] = ['pink', 'yellow', 'aqua'];
export function flowerMarkup(c: DyeColor): string {
  let petals = '';
  for (let i = 0; i < 6; i += 1) {
    const a = (i * Math.PI) / 3;
    petals += circle(23 * Math.cos(a), 23 * Math.sin(a) + 3, 14, dyeDeep(c));
  }
  for (let i = 0; i < 6; i += 1) {
    const a = (i * Math.PI) / 3;
    petals += circle(23 * Math.cos(a), 23 * Math.sin(a), 14, i % 2 ? DYE[c] : dyeLight(c));
  }
  return petals + circle(0, 0, 15, c === 'yellow' ? '#ffb070' : '#ffd65e') + circle(-4, -4, 4.4, '#ffffff', { opacity: 0.7 });
}
export const flowerSvg = (c: DyeColor): string => svg('-42 -42 84 84', flowerMarkup(c));

/* ---------- A lid and what is under it ---------- */

/** The lid's box, and the places of its screws (holes) by how many there are. */
export const LID: Rect = { x: 150, y: 132, w: 394, h: 224 };
export const LID_HOLES: Record<2 | 3 | 4, ReadonlyArray<readonly [number, number]>> = {
  2: [[200, 262], [494, 262]],
  3: [[200, 236], [494, 236], [347, 322]],
  4: [[198, 230], [496, 230], [198, 328], [496, 328]],
};
export function lidSvg(t: Tone, holes: 2 | 3 | 4, emblem: string): string {
  const { x, y, w, h } = LID;
  return svg(
    `${x} ${y} ${w} ${h}`,
    rect(x, y + 6, w, h - 6, 26, t.deep) + rect(x, y, w, h - 6, 26, mix(t.main, '#ffffff', 0.22)) + rect(x + 18, y + 8, w - 36, 9, 4.5, '#ffffff', { opacity: 0.6 }) +
      [0, 1, 2].map((i) => rect(297, 160 + i * 13, 100, 7, 3.5, t.deep, { opacity: 0.55 })).join('') +
      LID_HOLES[holes].map(([hx, hy]) => ellipse(hx, hy, 30, 16, t.deep, { opacity: 0.4 })).join('') + at(347, 246, emblem),
  );
}
/** The open box: a soft lit inside, with a tray of its own on the right. */
export function insideSvg(t: Tone): string {
  const { x, y, w, h } = LID;
  return (
    rect(x - 4, y - 4, w + 8, h + 6, 28, t.deep) + rect(x + 2, y + 2, w - 4, h - 6, 24, '#a49bc4') + rect(x + 2, y + 10, w - 4, h - 14, 24, '#bdb5d8') +
    rect(350, 136, 190, 210, 20, '#d9d3ea')
  );
}

export const GEAR_AT: Record<Exclude<GearKey, 'between'>, { x: number; y: number }> = { large: { x: 216, y: 288 }, middle: { x: 276, y: 222 }, small: { x: 246, y: 172 } };
export const GEAR_COLOR: Record<GearKey, DyeColor> = { large: 'orange', middle: 'aqua', small: 'pink', between: 'purple' };
/** A gear outline with fat round teeth, middle at (0, 0). */
function gearShape(r: number, teeth: number, fill: string, grow = 0): string {
  let out = circle(0, 0, r - 5 + grow, fill);
  const w = (Math.PI * r) / teeth;
  for (let i = 0; i < teeth; i += 1) out += rect(-w / 2 - grow, -r - 4 - grow, w + 2 * grow, 14, 3.4, fill, { transform: `rotate(${n((i * 360) / teeth)})` });
  return out;
}
export function gearMarkup(k: GearKey): string {
  const r = GEAR_R[k];
  const c = GEAR_COLOR[k];
  const holes = k === 'small' ? '' : [0, 1, 2, 3].map((i) => circle(r * 0.5 * Math.cos((i * Math.PI) / 2 + 0.4), r * 0.5 * Math.sin((i * Math.PI) / 2 + 0.4), r * 0.15, dyeDeep(c))).join('');
  return at(0, 3, gearShape(r, GEAR_TEETH[k], dyeDeep(c))) + gearShape(r, GEAR_TEETH[k], DYE[c]) + circle(0, 0, r * 0.76, dyeLight(c), { opacity: 0.5 }) + holes + circle(0, 0, Math.max(7, r * 0.2), palette.slate) + circle(-1.4, -1.6, Math.max(3, r * 0.09), '#ffffff', { opacity: 0.8 });
}
/** All gears are shown at one scale on the tray, so bigger is really bigger. */
export const gearTile = (k: GearKey): string => svg('-59 -59 118 118', gearMarkup(k));
export const gearSprite = (k: GearKey): string => svg(`${-GEAR_R[k] - 7} ${-GEAR_R[k] - 7} ${2 * GEAR_R[k] + 14} ${2 * GEAR_R[k] + 14}`, gearMarkup(k));
export const gearGhost = (k: GearKey, hint: boolean): string => gearShape(GEAR_R[k], GEAR_TEETH[k], hint ? dyeLight(GEAR_COLOR[k]) : '#e4dff1', 1) + circle(0, 0, 9, palette.slateDeep) + circle(-1.5, -2, 3.4, '#ffffff', { opacity: 0.7 });

/* The engine's parts, each in a 88 x 88 box round (0, 0). */
const PART_SHAPE: Record<EnginePart, (fill: string, grow: number) => string> = {
  battery: (f, g) => rect(-34 - g, -18 - g, 68 + 2 * g, 46 + 2 * g, 9 + g, f) + rect(-25 - g, -28 - g, 15 + 2 * g, 14, 4, f) + rect(10 - g, -28 - g, 15 + 2 * g, 14, 4, f),
  tank: (f, g) => rect(-21 - g, -22 - g, 42 + 2 * g, 56 + 2 * g, 17 + g, f) + rect(-10 - g, -36 - g, 20 + 2 * g, 20, 6, f),
  fan: (f, g) => [0, 90, 180, 270].map((a) => ellipse(0, -21, 12 + g, 17 + g, f, { transform: `rotate(${a})` })).join('') + circle(0, 0, 13 + g, f),
  pipe: (f, g) => stroke('M-28 24V2Q-28 -20 -7 -20T14 0T35 8', f, 20 + 2 * g, { 'stroke-linecap': 'butt', transform: 'translate(-3 2)' }) + rect(-44 - g, 18 - g, 26 + 2 * g, 13 + 2 * g, 5, f) + rect(24 - g, -4 - g, 13 + 2 * g, 28 + 2 * g, 5, f),
};
export const PART_COLOR: Record<EnginePart, DyeColor> = { battery: 'blue', tank: 'red', fan: 'yellow', pipe: 'purple' };
export function enginePart(k: EnginePart): string {
  const c = PART_COLOR[k];
  const detail: Record<EnginePart, string> = {
    battery: rect(-28, -12, 56, 9, 4.5, dyeLight(c)) + path('M4 -6L-10 10H-1L-5 24L10 6H1Z', '#ffd65e', { stroke: '#ffd65e', 'stroke-width': 2.4, 'stroke-linejoin': 'round' }),
    tank: rect(-14, -14, 8, 38, 4, '#ffffff', { opacity: 0.55 }) + rect(-11, -34, 22, 8, 4, palette.slate) + path('M4 -2Q14 10 4 17Q-6 10 4 -2Z', '#ffffff', { opacity: 0.85 }),
    fan: circle(0, 0, 8, palette.slate) + circle(-2, -2, 2.6, '#ffffff', { opacity: 0.8 }),
    pipe: stroke('M-28 14V2Q-28 -20 -7 -20T14 0', dyeLight(c), 4, { transform: 'translate(-6 0)' }) + rect(-44, 18, 26, 13, 5, palette.slate) + rect(24, -4, 13, 28, 5, palette.slate),
  };
  return at(0, 3, PART_SHAPE[k](dyeDeep(c), 0)) + PART_SHAPE[k](DYE[c], 0) + detail[k];
}
export const enginePartTile = (k: EnginePart): string => svg('-46 -42 92 84', enginePart(k));
export const enginePartGhost = (k: EnginePart, hint: boolean): string => PART_SHAPE[k]('#f2eefa', 3) + PART_SHAPE[k](hint ? mix(DYE[PART_COLOR[k]], '#ffffff', 0.35) : '#a49bc4', 0);
/** Where each place is on the left half of the open box. */
export const ENGINE_AT: ReadonlyArray<{ x: number; y: number }> = [{ x: 202, y: 184 }, { x: 294, y: 236 }, { x: 208, y: 296 }];
/** The engine block behind the parts. */
export const engineBlock = (): string =>
  rect(156, 142, 186, 204, 22, '#8d83ad') + rect(156, 142, 186, 196, 22, '#c9c2de') + stroke('M202 184L294 236L208 296', '#a49bc4', 12) + rect(280, 156, 48, 10, 5, '#a49bc4') + rect(280, 172, 48, 10, 5, '#a49bc4') + rect(276, 310, 52, 10, 5, '#a49bc4');

/* ---------- The lamp ---------- */

export const LAMP = { x: 347, y: 240, r: 112 } as const;
export const LAMP_HOLES: Record<2 | 3 | 4, ReadonlyArray<readonly [number, number]>> = {
  2: [[-96, 0], [96, 0]],
  3: [[-90, -12], [90, -12], [0, 94]],
  4: [[-84, -13], [84, -13], [-50, 88], [50, 88]],
};
export const BULB_COLOR: Record<Bulb, DyeColor> = { circle: 'yellow', star: 'aqua', heart: 'pink', square: 'green', triangle: 'orange' };
export function lampBack(holes: 2 | 3 | 4): string {
  return (
    circle(0, 4, LAMP.r, palette.slateDeep) + circle(0, 0, LAMP.r, palette.slateLight) + path(crescent(0, 0, LAMP.r, 175, 285, 1.4), '#ffffff', { opacity: 0.6 }) +
    LAMP_HOLES[holes].map(([x, y]) => ellipse(x, y, 17, 13, '#8d83ad')).join('') + circle(0, 0, 70, '#8d83ad') + circle(0, 0, 66, '#c9c2de') + circle(0, 0, 50, '#dcd6ea') + circle(0, 0, 34, '#e9e4f3')
  );
}
export function bulbMarkup(b: Bulb, lit: boolean): string {
  const c = BULB_COLOR[b];
  const main = lit ? DYE[c] : '#aaa3bd';
  const deep = lit ? dyeDeep(c) : '#8d86a0';
  return rect(-11, 22, 22, 20, 5, palette.slateDeep) + rect(-13, 26, 26, 5, 2.5, palette.slate) + rect(-13, 34, 26, 5, 2.5, palette.slate) + soft(shapeD(b, 0, -3, 24), deep, 8) + soft(shapeD(b, 0, -6, 24), main, 8) + ellipse(-8, -14, 6, 4, '#ffffff', { opacity: lit ? 0.85 : 0.4, transform: 'rotate(-30 -8 -14)' }) + circle(0, 2, 7, lit ? '#ffffff' : '#7e789f', { opacity: lit ? 0.75 : 0.5 });
}
export const bulbTile = (b: Bulb, lit = true): string => svg('-44 -44 88 88', bulbMarkup(b, lit));
export const bulbGhost = (b: Bulb): string => soft(shapeD(b, 0, -6, 24), '#ffffff', 14) + soft(shapeD(b, 0, -6, 24), '#a49bc4', 8) + rect(-13, 26, 26, 16, 5, '#a49bc4');
/** The glass and its ring, which the screws hold. */
export function lensSvg(holes: 2 | 3 | 4, dim: boolean): string {
  const r = LAMP.r;
  return svg(
    `${-r - 6} ${-r - 6} ${2 * r + 12} ${2 * r + 12}`,
    `<path fill-rule="evenodd" d="${shapeD('circle', 0, 3, r)}${shapeD('circle', 0, 3, 62)}" fill="#dd9a2c"/><path fill-rule="evenodd" d="${shapeD('circle', 0, 0, r)}${shapeD('circle', 0, 0, 64)}" fill="#f7c04a"/>` + path(crescent(0, 0, r - 4, 175, 285, 1.25), '#fff0b0', { opacity: 0.8 }) +
      circle(0, 0, 65, dim ? '#a59cb4' : '#ffffff', { opacity: dim ? 0.88 : 0.34 }) + stroke('M-40 -14A42 42 0 0 1 -8 -42', '#ffffff', 8, { opacity: dim ? 0.35 : 0.85 }) +
      LAMP_HOLES[holes].map(([x, y]) => ellipse(x, y, 17, 13, '#dd9a2c')).join(''),
  );
}
export const lampGlow = (b: Bulb): string => `<div class="fix-glow" style="--g:${dyeLight(BULB_COLOR[b])}"></div>`;

/* ---------- The bumper ---------- */

export const BUMPER: Rect = { x: 164, y: 226, w: 366, h: 104 };
/** Bolt places along it, and its dents, always between the bolts. */
export const BUMPER_HOLES: Record<2 | 3, ReadonlyArray<readonly [number, number]>> = { 2: [[214, 282], [480, 282]], 3: [[214, 282], [347, 282], [480, 282]] };
export const DENTS: ReadonlyArray<readonly [number, number]> = [[280, 278], [414, 278]];
export function bumperFront(t: Tone): string {
  const eye = (x: number): string => circle(x, 178, 33, t.deep) + circle(x, 175, 31, '#fffaf0') + circle(x, 175, 23, palette.lamp) + ellipse(x - 8, 166, 8, 5, '#ffffff', { transform: `rotate(-30 ${x - 8} 166)` });
  return eye(206) + eye(488) + rect(268, 152, 158, 50, 18, t.deep) + [0, 1, 2, 3, 4, 5].map((i) => rect(282 + i * 23, 160, 12, 34, 6, mix(t.deep, '#4a4466', 0.35))).join('') + rect(186, 262, 322, 40, 12, mix(t.deep, '#4a4466', 0.35));
}
export function bumperBar(c: DyeColor, holes: 2 | 3): string {
  const { x, y, w, h } = BUMPER;
  return svg(
    `${x} ${y} ${w} ${h}`,
    rect(x, y + 12, w, h - 14, 42, dyeDeep(c)) + rect(x, y + 4, w, h - 14, 42, DYE[c]) + rect(x + 30, y + 14, w - 60, 11, 5.5, '#ffffff', { opacity: 0.6 }) + BUMPER_HOLES[holes].map(([hx, hy]) => ellipse(hx, hy, 24, 12, dyeDeep(c))).join(''),
  );
}
export const dentSvg = (): string => svg('0 0 80 60', ellipse(40, 30, 30, 20, '#4a4466', { opacity: 0.2 }) + ellipse(40, 33, 22, 13, '#4a4466', { opacity: 0.24 }) + stroke('M14 40Q40 56 66 40', '#ffffff', 4, { opacity: 0.5 }) + stroke('M24 14L32 24M52 12L48 24', '#4a4466', 3, { opacity: 0.28 }));

/* ---------- Bits ---------- */

/** A soft round "here" marker over the trouble. */
export const spotSvg = (): string => svg('0 0 100 100', circle(50, 50, 44, '#fff6c4', { opacity: 0.45 }) + circle(50, 50, 44, 'none', { stroke: '#ffd166', 'stroke-width': 8 }));
export const emblems: Record<'gears' | 'engine', string> = {
  gears: circle(0, 0, 25, '#fffaf0') + at(-6, 3, gearMarkup('small'), 0.62) + at(11, -9, gearMarkup('small'), 0.4),
  engine: circle(0, 0, 25, '#fffaf0') + path('M5 -19L-13 3H-1L-5 19L13 -3H1Z', '#ffc44f', { stroke: '#ffc44f', 'stroke-width': 3, 'stroke-linejoin': 'round' }),
};
/* ---------- Loose wires ---------- */

/** Where the sockets are, by how many. Their lamps sit to the left, on the same line. */
export const socketAt = (i: number, n: number): { x: number; y: number } => ({ x: 262, y: 244 + (i - (n - 1) / 2) * (n > 3 ? 52 : 66) });
export const socketSvg = (c: DyeColor): string => svg('0 0 100 46', rect(4, 18, 60, 10, 5, '#8d83ad') + circle(18, 23, 15, dyeDeep(c)) + circle(18, 23, 11, '#efeaf8') + rect(56, 3, 40, 40, 13, dyeDeep(c)) + rect(56, 1, 40, 40, 13, DYE[c]) + rect(66, 11, 20, 20, 8, '#6f6694'));
export const lampOn = (c: DyeColor): string => svg('0 0 46 46', circle(23, 23, 22, dyeLight(c), { opacity: 0.6 }) + circle(23, 23, 15, DYE[c]) + circle(18, 17, 4.6, '#ffffff', { opacity: 0.9 }));
/** A plug with the end of its wire, pointing left. viewBox 0 0 88 88. */
export const plugSvg = (c: DyeColor): string => svg('0 0 88 88', stroke('M54 46Q74 46 76 62T86 78', dyeDeep(c), 11) + stroke('M54 44Q74 44 76 60T86 76', DYE[c], 9) + rect(6, 32, 22, 7, 3.5, '#b7b0d8') + rect(6, 49, 22, 7, 3.5, '#b7b0d8') + rect(20, 22, 42, 46, 14, dyeDeep(c)) + rect(20, 20, 42, 46, 14, DYE[c]) + rect(27, 25, 22, 7, 3.5, '#ffffff', { opacity: 0.55 }));
/** The wire once it is in, from its socket to the edge of the box, in root units. */
export const wireSvg = (i: number, n: number, c: DyeColor): string => {
  const { x, y } = socketAt(i, n);
  const end = 200 + i * (88 / Math.max(1, n - 1));
  const d = (o: number): string => `M${x + 34} ${y + o}C${x + 96} ${y + o} 380 ${end + o} 534 ${end + o}`;
  return svg(`${LID.x} ${LID.y} ${LID.w} ${LID.h}`, stroke(d(3), dyeDeep(c), 11) + stroke(d(0), DYE[c], 9) + stroke(d(-2), '#ffffff', 2.4, { opacity: 0.45 }) + rect(x + 2, y - 16, 38, 34, 11, dyeDeep(c)) + rect(x + 2, y - 18, 38, 34, 11, DYE[c]) + rect(x + 9, y - 13, 18, 6, 3, '#ffffff', { opacity: 0.55 }));
};

/* ---------- The digger's track ---------- */

/** The loop of links round its rollers: middle, and the places at the top that have come open. */
export const TRACK = { x: 347, y: 268, half: 118, r: 58 } as const;
export const LINK_AT: readonly number[] = [-84, 0, 84];
export const linkSvg = (lit = true): string => svg('-40 -20 80 40', rect(-37, -13, 74, 30, 10, palette.tyre) + rect(-37, -16, 74, 29, 10, lit ? '#8a84ad' : palette.tyreLight) + rect(-28, -11, 40, 6, 3, '#ffffff', { opacity: 0.35 }) + circle(-24, 1, 4.6, palette.tyre) + circle(24, 1, 4.6, palette.tyre));
export function trackSvg(t: Tone, gaps: readonly number[] = LINK_AT): string {
  const { half, r } = TRACK;
  const run = (y: number, skip: readonly number[]): string => [-84, 0, 84].filter((x) => !skip.includes(x)).map((x) => at(x, y, linkSvg(false).replace(/^<svg[^>]*>|<\/svg>$/g, ''))).join('');
  const roller = (x: number, rr: number): string => circle(x, 2, rr, palette.slateDeep) + circle(x, 0, rr, palette.slateLight) + circle(x, 0, rr * 0.66, t.main) + circle(x, 0, rr * 0.24, '#fffaf0');
  let ends = '';
  for (const s of [-1, 1]) for (const a of [-62, 0, 62]) ends += `<g transform="translate(${n(s * half + s * r * Math.cos((a * Math.PI) / 180))} ${n(r * Math.sin((a * Math.PI) / 180))}) rotate(${n(s * a + 90)})">${rect(-28, -13, 56, 28, 10, palette.tyre) + rect(-28, -15, 56, 27, 10, palette.tyreLight)}</g>`;
  return (
    rect(-half, -30, half * 2, 60, 26, palette.slate) + ends + run(r, []) + run(-r, gaps) +
    gaps.map((x) => rect(x - 36, -r - 15, 72, 30, 10, '#ffffff', { opacity: 0.35 })).join('') + roller(-half, 40) + roller(0, 28) + roller(half, 40)
  );
}

export const twinkle = (): string => svg('0 0 24 24', sparkle(12, 12, 11, '#ffffff'));

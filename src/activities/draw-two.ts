/**
 * Drawings for player two's little projects: friends who are waiting for
 * something, cargo, the road out of the yard, little cars, the name plate and
 * its truck, toy blocks, the digger and the hill, hoses and foam.
 *
 * The soft toy look of src/art/toy.ts: chunky rounded pieces, a lighter patch
 * up top, a darker lip below, soft plum shadows, no outlines, filters or
 * masks. Pure functions that return SVG markup.
 */
import { DYE, dyeDeep, dyeLight, palette } from '../art';
import { at, bush, circle, cloudTree, coneTree, ellipse, fence, flowers, group, mix, n, path, rect, roundTree, shadow, soft, starPath, stroke, svg } from '../art/toy';
import { esc } from '../core/dom';
import type { DyeColor, Fabric } from '../core/types';
import { cloth } from '../art';
import { TOY, VEHICLES, type Block, type BlockShape, type CarKind, type Cargo, type Dirt, type FriendKind, type HillForm, type Topper, type VehicleId } from './plan-two';

/* ================================================================== */
/* Friends                                                             */
/* ================================================================== */

interface Fur {
  main: string;
  light: string;
  deep: string;
  shirt: DyeColor;
}
const FUR: Record<FriendKind, Fur> = {
  rabbit: { main: '#efe3dc', light: '#fffaf5', deep: '#d9c6bf', shirt: 'aqua' },
  bear: { main: '#d6ab84', light: '#ecd0b2', deep: '#bd8f69', shirt: 'red' },
  sheep: { main: '#fffaf0', light: '#ffffff', deep: '#e6dccf', shirt: 'blue' },
  pig: { main: '#f9bccb', light: '#fdd9e1', deep: '#ee9db1', shirt: 'green' },
  hen: { main: '#fff6e2', light: '#ffffff', deep: '#ecdcc4', shirt: 'purple' },
  cat: { main: '#ffc891', light: '#ffe2c2', deep: '#eea56a', shirt: 'blue' },
  frog: { main: '#a5dba6', light: '#c9ecc4', deep: '#83c48b', shirt: 'orange' },
};

/** A friend from the front, waiting: viewBox 0 0 80 96, standing on y = 94. Ears may reach above the box. */
export function friendSvg(kind: FriendKind): string {
  const c = FUR[kind];
  const shirt = DYE[c.shirt];
  const eye = (x: number, y = 36): string => ellipse(x, y, 4.1, 5.2, palette.eye) + circle(x + 1.4, y - 2, 1.6, palette.eyeShine);
  const cheeks = circle(22, 45, 4, '#ff9f9f', { opacity: 0.4 }) + circle(58, 45, 4, '#ff9f9f', { opacity: 0.4 });
  const smile = stroke('M34.5 46.500Q40 51.5 45.5 46.5', mix(c.deep, '#4a4466', 0.5), 2.4);
  const head = circle(40, 39, 25, c.deep) + circle(40, 37, 25, c.main) + ellipse(32, 21, 11, 5.5, c.light, { opacity: 0.8 });
  let back = '';
  let front = '';
  if (kind === 'rabbit') {
    const ear = (x: number, tilt: number): string => group(null, rect(x - 7, -20, 14, 42, 7, c.main) + rect(x - 3.2, -14, 6.4, 30, 3.2, '#f9c3d2'), { transform: `rotate(${tilt} ${x} 22)` });
    back = ear(29, -9) + ear(51, 9);
    front = ellipse(40, 43.4, 3.4, 2.5, '#f08fa8') + smile;
  } else if (kind === 'bear') {
    back = [20, 60].map((x) => circle(x, 17, 10, c.deep) + circle(x, 16, 10, c.main) + circle(x, 16.5, 5, c.light)).join('');
    front = ellipse(40, 46, 11.5, 8.6, c.light) + ellipse(40, 42, 4.2, 3, '#7a5f6e') + stroke('M35.5 47Q40 51.5 44.5 47', '#7a5f6e', 2.2);
  } else if (kind === 'sheep') {
    back = [[17, 28], [22, 15], [40, 10], [58, 15], [63, 28], [16, 42], [64, 42]].map(([x, y]) => circle(x, y + 1.5, 11, c.deep) + circle(x, y, 11, c.main)).join('');
    front = ellipse(14, 38, 8, 4.6, '#e9c9b8', { transform: 'rotate(-18 14 38)' }) + ellipse(66, 38, 8, 4.6, '#e9c9b8', { transform: 'rotate(18 66 38)' }) + ellipse(40, 40, 19, 20, '#f3d9ca') + [[31, 19], [40, 16.5], [49, 19]].map(([x, y]) => circle(x, y, 7.4, c.main)).join('') + smile;
  } else if (kind === 'pig') {
    back = soft('M19 24L17 10L31 16Z', c.deep, 5) + soft('M61 24L63 10L49 16Z', c.deep, 5);
    front = ellipse(40, 44, 10, 7.4, c.deep) + ellipse(40, 43, 10, 7.2, mix(c.main, c.deep, 0.35)) + circle(36.5, 43, 1.8, '#c9708a') + circle(43.5, 43, 1.8, '#c9708a') + stroke('M35.5 53Q40 56 44.5 53', '#c9708a', 2.2);
  } else if (kind === 'hen') {
    back = circle(33, 11, 6, '#f1837e') + circle(41, 7.5, 7, '#f1837e') + circle(49, 11.5, 5.5, '#f1837e');
    front = soft('M34.5 42H45.500L40 50Z', '#ffb84f', 4) + path('M33.5 42H46.500L40 46Z', '#ffd07a');
  } else if (kind === 'cat') {
    back = soft('M18 26L17 6L34 15Z', c.main, 5) + soft('M62 26L63 6L46 15Z', c.main, 5) + soft('M21.5 20L21 12L28 16Z', '#f9c3d2', 2) + soft('M58.5 20L59 12L52 16Z', '#f9c3d2', 2);
    front = soft('M37.5 41.500H42.500L40 44Z', '#f08fa8', 2) + stroke('M34 46.500Q37 50 40 46.500Q43 50 46 46.5', mix(c.deep, '#4a4466', 0.5), 2.2);
  } else {
    back = circle(25, 17, 10.5, c.main) + circle(55, 17, 10.5, c.main);
    front = stroke('M27 45Q40 55 53 45', '#5f9d6d', 2.6);
  }
  const eyes = kind === 'frog' ? [25, 55].map((x) => circle(x, 16, 7.4, '#ffffff') + ellipse(x, 16.5, 4, 4.8, palette.eye) + circle(x + 1.4, 14.5, 1.6, palette.eyeShine)).join('') : eye(30) + eye(50);
  const body = shadow(40, 93, 24, 3.4) + rect(19, 58, 42, 35, 16, dyeDeep(c.shirt)) + rect(19, 56, 42, 34, 16, shirt) + rect(26, 59, 28, 5, 2.5, dyeLight(c.shirt), { opacity: 0.7 });
  const arms = rect(12, 60, 13, 25, 6.5, c.main, { transform: 'rotate(14 18 62)' }) + rect(55, 60, 13, 25, 6.5, c.main, { transform: 'rotate(-14 62 62)' });
  return svg('0 0 80 96', body + arms + back + head + cheeks + front + eyes, { className: 'two-friend' });
}

/* ================================================================== */
/* Load the truck                                                      */
/* ================================================================== */

/** One piece of cargo, viewBox 0 0 60 60, sitting on y = 57. */
export function cargoSvg(kind: Cargo): string {
  const wood = { main: '#f3c592', light: '#fbdcb6', deep: '#dba56f' };
  if (kind === 'hay') {
    const straw = (x: number, y: number, d: number): string => stroke(`M${x} ${y}l${6 + d} ${d - 2}`, '#e9bf57', 2.2);
    return svg('0 0 60 60', rect(4, 13, 52, 44, 11, '#e2b14b') + rect(4, 10, 52, 43, 11, '#ffdd7c') + rect(4, 10, 52, 12, 6, '#ffeaa6') + straw(11, 30, 1) + straw(27, 27, 3) + straw(42, 32, 0) + straw(12, 43, 3) + straw(28, 45, 0) + straw(43, 45, 2) + rect(17, 10, 5, 43, 0, '#f29b6b') + rect(38, 10, 5, 43, 0, '#f29b6b'));
  }
  if (kind === 'melons') {
    return svg('0 0 60 60', circle(30, 32, 25.5, '#5fae78') + circle(30, 30, 25.5, '#8bd19b') + stroke('M30 5.500Q24 30 30 54.500M14 11Q4 30 14 49M46 11Q56 30 46 49', '#5fae78', 5.5) + ellipse(21, 15, 7, 4, '#ffffff', { opacity: 0.45, transform: 'rotate(-30 21 15)' }) + stroke('M30 6Q31 1 36 1', '#8a7f5a', 3.4));
  }
  if (kind === 'parcels') {
    return svg('0 0 60 60', rect(5, 17, 50, 40, 9, '#6fa6d8') + rect(5, 14, 50, 40, 9, '#9fd0f1') + rect(2, 12, 56, 13, 6, '#c1e2f8') + rect(25, 12, 10, 42, 0, '#f79ac0') + ellipse(20, 8.5, 8.5, 5.5, '#f79ac0', { transform: 'rotate(18 20 8.5)' }) + ellipse(40, 8.5, 8.5, 5.5, '#f79ac0', { transform: 'rotate(-18 40 8.5)' }) + circle(30, 10.5, 4.6, '#e4749f'));
  }
  if (kind === 'flowers') {
    let petals = '';
    for (let i = 0; i < 6; i += 1) petals += circle(30 + 9.5 * Math.cos((i * Math.PI) / 3), 17 + 9.5 * Math.sin((i * Math.PI) / 3), 7, '#f79ac0');
    return svg('0 0 60 60', stroke('M30 24V42', '#6fbf8c', 4.6) + ellipse(20, 34, 8, 4.4, '#8fd3a0', { transform: 'rotate(24 20 34)' }) + ellipse(40, 34, 8, 4.4, '#8fd3a0', { transform: 'rotate(-24 40 34)' }) + petals + circle(30, 17, 6.4, '#ffd65e') + path('M13 41H47L43 54Q42.5 57 39 57H21Q17.5 57 17 54Z', '#e58a62') + rect(10, 37, 40, 9, 4.5, '#f7a982'));
  }
  if (kind === 'carrots') {
    const top = (x: number, t: number): string => group(null, ellipse(x, 9, 3, 7.5, '#6fbf8c', { transform: `rotate(-20 ${x} 15)` }) + ellipse(x, 9, 3, 7.5, '#8fd3a0', { transform: `rotate(18 ${x} 15)` }) + soft(`M${x - 5} 17H${x + 5}L${x} 40Z`, '#ff9f5a', 5) + stroke(`M${x - 4} 22H${x + 1}`, '#f0833c', 1.8), { transform: `rotate(${t} ${x} 40)` });
    return svg('0 0 60 60', top(18, -10) + top(42, 10) + top(30, 0) + path('M6 30H54L49 53Q48 57 44 57H16Q12 57 11 53Z', wood.deep) + path('M6 28H54L49.5 49Q48.5 53 44 53H16Q12 53 10.5 49Z', wood.main) + rect(4, 26, 52, 8, 4, wood.light) + stroke('M12 41H48', wood.deep, 2.4, { opacity: 0.6 }));
  }
  return svg('0 0 60 60', rect(4, 5, 52, 52, 10, wood.deep) + rect(4, 3, 52, 50, 10, wood.main) + rect(4, 3, 52, 13, 6.5, wood.light) + rect(4, 39, 52, 8, 0, '#e9b47f') + soft(starPath(30, 27.5, 8.4), '#fff6e2', 2.4));
}

/** The strap over the whole load, from deck to deck: viewBox 0 0 w h, its feet on y = h. */
export function strapSvg(w: number, h: number): string {
  const d = `M5 ${h}V14Q5 5 14 5H${n(w - 14)}Q${n(w - 5)} 5 ${n(w - 5)} 14V${h}`;
  return svg(`0 0 ${n(w)} ${n(h)}`, stroke(d, '#2c82c4', 9.5) + stroke(d, '#52ace6', 7) + stroke(d, '#a9d8f6', 1.8, { 'stroke-dasharray': '7 7' }));
}

/** A little market stall seen from the front: its back (goes behind the friend). viewBox 0 0 170 140, standing on y = 138. */
export function stallBackSvg(color: DyeColor): string {
  let awning = '';
  for (let i = 0; i < 6; i += 1) {
    const x = 7 + i * 26;
    const c = i % 2 ? '#fffaf2' : DYE[color];
    awning += path(`M${x} 14H${x + 26}V34A13 11 0 0 1 ${x} 34Z`, c);
  }
  return svg(
    '0 0 170 140',
    ellipse(85, 137, 80, 5, palette.shadow, { opacity: 0.12 }) + rect(14, 24, 10, 112, 4, palette.wood) + rect(146, 24, 10, 112, 4, palette.wood) + rect(24, 30, 122, 104, 6, '#fbeed6', { opacity: 0.9 }) +
      path(`M7 34A13 11 0 0 0 33 34A13 11 0 0 0 59 34A13 11 0 0 0 85 34A13 11 0 0 0 111 34A13 11 0 0 0 137 34A13 11 0 0 0 163 34V40H7Z`, palette.shadow, { opacity: 0.08 }) + awning + rect(2, 6, 166, 14, 7, dyeDeep(color)) + rect(2, 4, 166, 13, 6.5, dyeLight(color)),
  );
}
/** The stall's counter (goes in front of the friend): viewBox 0 0 170 54. Things stand on y = 8. */
export const stallTableSvg = (): string =>
  svg('0 0 170 54', rect(12, 10, 146, 42, 8, '#e3bd98') + rect(12, 10, 146, 34, 8, '#f0d3b2') + [34, 64, 94, 124].map((x) => rect(x, 14, 3, 32, 1.5, '#e3bd98')).join('') + rect(2, 3, 166, 13, 6.5, '#cfa17c') + rect(2, 1, 166, 11, 5.5, '#f7e0c6'));

/** How many a friend would like: a paper card with the numeral and that many dots. viewBox 0 0 60 58. */
export function wishSvg(count: number): string {
  let dots = '';
  const step = 9;
  for (let i = 0; i < count; i += 1) dots += circle(30 - ((count - 1) * step) / 2 + i * step, 47, 3.4, palette.p2Deep);
  return svg('0 0 60 58', rect(3, 5, 54, 53, 14, palette.paperShade) + rect(3, 2, 54, 53, 14, palette.paper) + `<text x="30" y="37" text-anchor="middle" font-size="36" font-weight="700" fill="${palette.ink}">${count}</text>` + dots);
}

/* ================================================================== */
/* The road out of the yard                                            */
/* ================================================================== */

/** The still part: soft hills, a meadow and the road, wide enough for the scenery bleed. viewBox -90 0 874 400. */
export function countrySvg(): string {
  return svg(
    '-90 0 874 400',
    path('M-90 172Q60 132 230 164Q400 128 560 160Q690 138 784 166V240H-90Z', palette.hillFar) + path('M-90 190Q120 158 330 186Q540 160 784 188V260H-90Z', palette.hillFarLight) + rect(-90, 204, 874, 196, 0, palette.meadowA) +
      path('M-90 262Q180 244 420 258Q620 268 784 252V400H-90Z', palette.meadowALight) + rect(-90, 322, 874, 60, 0, palette.roadLip) + rect(-90, 318, 874, 58, 0, palette.road) + rect(-90, 316, 874, 5, 0, palette.roadEdge) + rect(-90, 376, 874, 24, 0, palette.meadowB),
    { fit: 'slice' },
  );
}

/** Dashes on the road, one long strip. viewBox 0 0 w 6. */
export function dashesSvg(w: number): string {
  let out = '';
  for (let x = 0; x < w; x += 74) out += rect(x, 0, 38, 6, 3, '#ffffff', { opacity: 0.55 });
  return svg(`0 0 ${w} 6`, out);
}

/** Trees, bushes and fences along the way: viewBox 0 0 w 130, standing on y about 100 (far) or 124 (near). `picks` are numbers 0..1. */
export function roadsideSvg(w: number, picks: readonly number[], far: boolean): string {
  let out = '';
  const step = far ? 96 : 150;
  let i = 0;
  for (let x = 30; x < w - 20; x += step, i += 1) {
    const p = picks[i % picks.length] ?? 0.5;
    const q = picks[(i * 3 + 1) % picks.length] ?? 0.5;
    const cx = x + p * step * 0.5;
    const y = far ? 96 + q * 6 : 122;
    const kind = Math.floor(q * 5);
    if (far) out += at(cx, y, [roundTree('leaf'), coneTree('teal'), cloudTree('leaf'), roundTree('blossom'), coneTree('teal')][kind] ?? roundTree('leaf'), 1.05 + p * 0.35);
    else if (kind < 2) out += at(cx, y, bush(kind ? 'teal' : 'leaf', 17));
    else if (kind < 4) out += flowers(cx, y - 5, 5, 17);
    else out += fence(cx, cx + 58, y);
  }
  return svg(`0 0 ${w} 130`, out);
}

/** A little puff of air behind a rolling truck, viewBox 0 0 24 24. */
export const puffSvg = (): string => svg('0 0 24 24', circle(9, 14, 6.5, '#ffffff', { opacity: 0.85 }) + circle(15.5, 11, 5.5, '#ffffff', { opacity: 0.85 }));

/* ================================================================== */
/* Color garage                                                        */
/* ================================================================== */

/** One wheel that turns (rh-wheel) for the little cars. */
function carWheel(cx: number, cy: number, r: number, hub: string): string {
  let holes = '';
  for (let i = 0; i < 3; i += 1) {
    const a = ((-90 + i * 120) * Math.PI) / 180;
    holes += circle(cx + r * 0.31 * Math.cos(a), cy + r * 0.31 * Math.sin(a), r * 0.11, palette.rimShade);
  }
  return circle(cx, cy, r, palette.tyre) + group('rh-wheel', circle(cx, cy, r, palette.tyre, { opacity: 0 }) + circle(cx, cy, r * 0.56, palette.rim) + holes + circle(cx, cy, r * 0.17, hub));
}
const windowEyes = (x: number, y: number): string =>
  ellipse(x, y, 3.8, 4.9, palette.eye) + ellipse(x + 10, y + 0.4, 3.6, 4.7, palette.eye) + circle(x + 1.3, y - 1.8, 1.5, palette.eyeShine) + circle(x + 11.2, y - 1.4, 1.4, palette.eyeShine);

/** A van or a little bus in one colour: the same 120 x 100 box, wheels and class hooks as `garageCarSvg`. */
export function garageBigCarSvg(kind: Exclude<CarKind, 'car'>, main: string): string {
  const light = mix(main, '#ffffff', 0.42);
  const deep = mix(main, palette.ink, 0.2);
  const van = kind === 'van';
  const shape = van ? 'M8 78V32Q8 20 20 20H76Q86 20 92 29L102 45Q116 47 116 60V71Q116 78 109 78Z' : 'M6 78V26Q6 13 19 13H100Q114 13 115 27L116.5 60V71Q116.5 78 109.5 78Z';
  const top = van ? 'M8.3 29Q9.6 20 20 20H76Q84 20 89 26L91 29Z' : 'M6.3 23Q7.6 13 19 13H100Q112 13 114.6 23Z';
  let windows = '';
  if (van) windows = rect(17, 33, 34, 5, 2.5, light) + soft('M72 33H81L91 48H72Z', palette.glassLight, 6) + windowEyes(76, 41);
  else windows = [16, 38, 60].map((x) => rect(x, 28, 17, 19, 5, palette.glassLight) + rect(x, 39, 17, 8, 4, palette.glass)).join('') + rect(82, 27, 28, 24, 7, palette.glassLight) + windowEyes(91, 39);
  const lamp = van ? 53 : 56;
  const body =
    path(shape, main) + path(top, light) + path(`M${van ? 8 : 6} 67H116.500V71Q116.5 78 109.5 78H${van ? 15 : 13}Q${van ? 8 : 6} 78 ${van ? 8 : 6} 71Z`, deep) + path('M14 78A17 17 0 0 1 48 78Z', deep) + path('M74 78A17 17 0 0 1 108 78Z', deep) + windows +
    (van ? stroke('M63 34V65', deep, 1.8, { opacity: 0.45 }) : rect(12, 54, 88, 5, 2.5, '#fffaf2', { opacity: 0.8 })) + circle(98, 60, 3.6, mix(main, '#f79a8c', 0.45), { opacity: 0.8 }) + stroke('M104.5 63Q108.5 66.5 112.5 63.2', deep, 2.4) + rect(111, lamp - 4, 6.4, 8.4, 3.1, palette.lamp) + rect(4, 67, 11, 7.6, 3.8, palette.slateLight) + rect(105, 67, 14, 7.6, 3.8, palette.slateLight);
  const lights = group('rh-lights', path(`M115 ${lamp}L137 ${lamp - 9}Q143 ${lamp} 137 ${lamp + 9}Z`, palette.lampGlow, { opacity: 0.4 }) + circle(114.2, lamp, 6.4, palette.lampGlow, { opacity: 0.7 }) + rect(111, lamp - 4, 6.4, 8.4, 3.1, '#fffbe6'), { opacity: 0 });
  return svg('0 0 120 100', shadow(62, 92.5, 54, 4.4) + body + lights + carWheel(31, 79, 13, main) + carWheel(91, 79, 13, main), { className: 'rh-char' });
}

/** An open pot of paint, viewBox 0 0 84 88. */
export function potSvg(c: DyeColor): string {
  return svg('0 0 84 88', ellipse(42, 82, 32, 4.5, palette.shadow, { opacity: 0.14 }) + path('M12 26H72L68 74Q67.5 82 59 82H25Q16.5 82 16 74Z', palette.slateLight) + path('M14.5 40H69.500L67 70H17Z', DYE[c]) + path('M14.5 40H69.500L69 46H15Z', dyeLight(c)) + ellipse(42, 26, 32, 11, palette.slate) + ellipse(42, 25, 28.5, 8.8, dyeDeep(c)) + ellipse(42, 26.5, 26.5, 7, DYE[c]) + ellipse(33, 24.5, 9, 2.4, '#ffffff', { opacity: 0.5 }));
}
/** The big mixing tub: its back and paint, then its front. viewBox 0 0 130 92. The paint itself is `tubPaintSvg`. */
export const tubSvg = (): string =>
  svg('0 0 130 92', ellipse(65, 86, 54, 5, palette.shadow, { opacity: 0.14 }) + path('M6 26H124L116 74Q114.5 86 102 86H28Q15.5 86 14 74Z', '#9fd0f1') + path('M10 48H120L118 60H12Z', '#c1e2f8', { opacity: 0.8 }) + ellipse(65, 26, 59, 18, '#77b7e6') + ellipse(65, 26, 53, 14.5, '#5f9fd0'));
/** Paint in the tub, viewBox 0 0 106 30. */
export const tubPaintSvg = (c: DyeColor): string => svg('0 0 106 30', ellipse(53, 15, 52, 14, dyeDeep(c)) + ellipse(53, 16, 50, 12.5, DYE[c]) + ellipse(34, 11, 14, 3, '#ffffff', { opacity: 0.4 }));
/** A swirl of the second colour, viewBox 0 0 106 30. */
export const swirlSvg = (c: DyeColor): string => svg('0 0 106 30', stroke('M22 17Q36 5 56 11T86 13Q90 21 70 22T40 19Q38 14 54 15', DYE[c], 6));
/** A blob of paint falling, viewBox 0 0 24 34. */
export const dripSvg = (c: string): string => svg('0 0 24 34', path('M12 1Q21 16 21 23A9 9 0 0 1 3 23Q3 16 12 1Z', c) + ellipse(8.5, 21, 2.2, 4.5, '#ffffff', { opacity: 0.5 }));

/** A paint brush, tip at the lower left: viewBox 0 0 60 60. */
export const paintBrushSvg = (c: string): string =>
  svg('0 0 60 60', group(null, rect(26, -8, 8, 32, 4, '#e58a4e') + rect(26, -8, 4, 32, 2, '#ffb070') + rect(23, 20, 14, 11, 3, palette.slateLight) + path('M22 30H38Q40 42 30 52Q20 42 22 30Z', c) + ellipse(27, 36, 2.4, 5, '#ffffff', { opacity: 0.4 }), { transform: 'rotate(38 30 30)' }));

/* ================================================================== */
/* Find your name                                                      */
/* ================================================================== */

/** The plate being built, in units. */
export const PLATE = { w: 300, h: 74 } as const;
/** The middle of letter i of n on the plate, and how far apart they stand. */
export function plateSlot(i: number, count: number): { x: number; pitch: number } {
  const pitch = Math.min(60, 262 / Math.max(1, count));
  return { x: PLATE.w / 2 + (i - (count - 1) / 2) * pitch, pitch };
}
export const plateLetterSize = (count: number): number => Math.min(52, plateSlot(0, count).pitch * 1.02);

const cap = (ch: string, x: number, y: number, size: number, fill: string, opacity = 1): string =>
  `<text x="${n(x)}" y="${n(y)}" text-anchor="middle" font-size="${n(size)}" font-weight="700" fill="${fill}"${opacity < 1 ? ` opacity="${opacity}"` : ''}>${esc(ch)}</text>`;

/**
 * The name plate. `filled` letters are printed; the others show as a faint
 * print (`ghosts`) in a soft dent. `now` is the place being asked for.
 * `lit` letters turn player two's blue.
 */
export function bigPlateSvg(name: string, o: { filled: ReadonlySet<number>; ghosts: boolean; now?: number | null; lit?: number; gold?: boolean }): string {
  const { w, h } = PLATE;
  const letters = [...name];
  const size = plateLetterSize(letters.length);
  let body = rect(0, 5, w, h, 18, palette.paperShade) + rect(0, 0, w, h, 18, o.gold ? palette.goldSoft : palette.paper) + rect(5, 5, w - 10, h - 10, 14, 'none', { stroke: o.gold ? palette.gold : palette.p2Soft, 'stroke-width': 4 });
  letters.forEach((ch, i) => {
    const { x, pitch } = plateSlot(i, letters.length);
    const on = o.filled.has(i);
    if (!on) body += rect(x - pitch / 2 + 3, 12, pitch - 6, h - 24, 10, i === o.now ? palette.goldSoft : '#efe7d8') + (i === o.now ? rect(x - pitch / 2 + 4.5, 13.5, pitch - 9, h - 27, 9, 'none', { stroke: palette.gold, 'stroke-width': 3 }) : '');
    if (on || o.ghosts) body += cap(ch, x, h / 2 + size * 0.36, size, on ? (i < (o.lit ?? 0) ? palette.p2Deep : palette.ink) : '#b9afc4', on ? 1 : 0.6);
  });
  return svg(`0 0 ${w} ${h}`, body);
}

/** A letter tile, viewBox 0 0 60 60. */
export function letterTileSvg(ch: string, tint: number): string {
  const c = ['#d5ebfb', '#fff1c9', '#dff3e1', '#fbdfe9'][tint % 4];
  // Nothing reaches outside; letting it show keeps a tall font's line box from counting as cut off.
  return svg('0 0 60 60', rect(2, 5, 56, 54, 13, mix(c, palette.ink, 0.16)) + rect(2, 1, 56, 54, 13, c) + rect(8, 5, 44, 7, 3.5, '#ffffff', { opacity: 0.6 }) + cap(ch, 30, 44, 42, palette.ink)).replace('<svg', '<svg overflow="visible"');
}

/** The front of the truck, big, with a bumper that waits for its plate: viewBox 0 0 380 236. Class hook rh-lights. */
export function truckFrontSvg(paintFill: { main: string; light: string; deep: string }, bumper: Fabric): string {
  const { main, light, deep } = paintFill;
  const lamp = (x: number): string => circle(x, 126, 19, deep) + circle(x, 124, 17, palette.paper) + circle(x, 124, 12.5, palette.lamp);
  const eye = (x: number): string => ellipse(x, 56, 13, 17, palette.eye) + circle(x + 4.5, 49, 5, palette.eyeShine);
  return svg(
    '0 0 380 236',
    ellipse(190, 231, 168, 6, palette.shadow, { opacity: 0.14 }) + rect(44, 178, 54, 54, 16, palette.tyre) + rect(282, 178, 54, 54, 16, palette.tyre) +
      path('M70 104L84 26Q88 6 110 6H270Q292 6 296 26L310 104Z', main) + path('M83 28Q88 6 110 6H270Q292 6 297 28L298 32H82Z', light) + rect(100, 28, 180, 60, 18, palette.glassLight) + path('M100 62H280V70Q280 88 262 88H118Q100 88 100 70Z', palette.glass) + eye(160) + eye(220) +
      rect(34, 96, 312, 104, 34, deep) + rect(34, 90, 312, 102, 34, main) + rect(60, 96, 260, 9, 4.5, light) + lamp(76) + lamp(304) + circle(120, 130, 10, mix(main, '#f79a8c', 0.5), { opacity: 0.75 }) + circle(260, 130, 10, mix(main, '#f79a8c', 0.5), { opacity: 0.75 }) + stroke('M172 124Q190 138 208 124', mix(deep, palette.ink, 0.3), 5) +
      group('rh-lights', circle(76, 124, 31, palette.lampGlow, { opacity: 0.6 }) + circle(304, 124, 31, palette.lampGlow, { opacity: 0.6 }) + circle(76, 124, 14, '#fffbe6') + circle(304, 124, 14, '#fffbe6'), { opacity: 0 }) +
      rect(8, 152, 364, 62, 26, dyeDeep(bumper.color)) + cloth((f) => rect(8, 146, 364, 61, 26, f), bumper, { scale: 2 }) + rect(34, 151, 312, 6, 3, '#ffffff', { opacity: 0.4 }),
    { className: 'rh-char' },
  );
}

/* ================================================================== */
/* Fix the truck: toy blocks                                           */
/* ================================================================== */

export const BLOCK_COLORS: readonly DyeColor[] = ['red', 'orange', 'yellow', 'green', 'aqua', 'blue', 'purple', 'pink'];

function outline(shape: BlockShape, x: number, y: number, w: number, h: number, down?: boolean): (fill: string, extra?: Record<string, string | number>) => string {
  return (fill, extra = {}) => {
    if (shape === 'circle') return circle(x, y, w / 2, fill, extra);
    if (shape === 'triangle') {
      const k = Math.min(w, h) * 0.09;
      const top = y - h / 2 + k;
      const foot = y + h / 2 - k;
      const d = down ? `M${n(x - w / 2 + k * 1.6)} ${n(top)}H${n(x + w / 2 - k * 1.6)}L${n(x)} ${n(foot - k * 0.4)}Z` : `M${n(x)} ${n(top + k * 0.4)}L${n(x + w / 2 - k * 1.6)} ${n(foot)}H${n(x - w / 2 + k * 1.6)}Z`;
      return 'stroke' in extra ? path(d, fill, { 'stroke-linejoin': 'round', ...extra }) : soft(d, fill, k * 2, extra);
    }
    return rect(x - w / 2, y - h / 2, w, h, Math.min(w, h) * 0.14, fill, extra);
  };
}

/** One wooden block: a darker lip, the painted face, a light patch. */
export function blockMarkup(b: Pick<Block, 'shape' | 'x' | 'y' | 'w' | 'h' | 'down' | 'face'>, c: DyeColor): string {
  const { shape, x, y, w, h } = b;
  const face = outline(shape, x, y, w, h, b.down);
  const inner = outline(shape, x, y - (shape === 'triangle' && b.down ? h * 0.06 : 0) + (shape === 'triangle' && !b.down ? h * 0.08 : 0), w * 0.72, h * 0.66, b.down);
  let out = face(dyeDeep(c)) + outline(shape, x, y - 2, w * 0.985, h * 0.97, b.down)(DYE[c]) + inner(dyeLight(c), { opacity: 0.45 });
  if (b.face) {
    const s = Math.min(w, h) / 60;
    out += rect(x - 21 * s, y - 20 * s, 44 * s, 29 * s, 9 * s, palette.glassLight) + [-7, 11].map((dx) => ellipse(x + dx * s, y - 5.5 * s, 5.4 * s, 7 * s, palette.eye) + circle(x + (dx + 2) * s, y - 8.4 * s, 2.1 * s, palette.eyeShine)).join('') + stroke(`M${n(x - 3 * s)} ${n(y + 16 * s)}Q${n(x + 3 * s)} ${n(y + 21.5 * s)} ${n(x + 9 * s)} ${n(y + 16 * s)}`, mix(dyeDeep(c), palette.ink, 0.45), 2.8 * s);
  }
  return out;
}

/** An empty place: a soft dent with a dashed white edge; `now` lights the one being asked for. */
function holeMarkup(b: Block, now: boolean): string {
  const o = outline(b.shape, b.x, b.y, b.w - 3, b.h - 3, b.down);
  return o(now ? '#ffe9ae' : '#b9b1cf', { opacity: now ? 0.95 : 0.38 }) + o('none', { stroke: now ? palette.goldDeep : '#ffffff', 'stroke-width': now ? 4 : 3, 'stroke-dasharray': '7 6', 'stroke-linecap': 'round', opacity: now ? 1 : 0.95 });
}

/** The colours of a wooden toy, from the first three: those are enough to know it again. */
export const toyColors = (first: readonly DyeColor[]): DyeColor[] => [...first, ...BLOCK_COLORS.filter((c) => !first.includes(c))];

export interface ToyOpts {
  colors: readonly DyeColor[];
  /** Blocks not there yet. */
  missing: ReadonlySet<number>;
  /** The empty place being asked for. */
  now?: number | null;
  /** How many wheels are on (default all); the others show as empty places. */
  wheels?: number;
  /** The nails are in: their heads show on the plank. */
  nailed?: boolean;
  /** Wheels still to come are not hinted at yet. */
  noWheelHoles?: boolean;
}

/** The toy vehicle, viewBox 0 0 300 150 (see TOY), facing right. */
export function toySvg(id: VehicleId, o: ToyOpts): string {
  const v = VEHICLES[id];
  const on = o.wheels ?? v.wheels.length;
  let out = ellipse(150, TOY.ground, 132, 4.5, palette.shadow, { opacity: 0.13 });
  const blocks = v.blocks.map((b, i) => (o.missing.has(i) ? '' : blockMarkup(b, o.colors[i % o.colors.length])));
  out += blocks.join('');
  out += v.blocks.map((b, i) => (o.missing.has(i) ? holeMarkup(b, i === o.now) : '')).join('');
  out += rect(18, TOY.plankY + 3, 264, TOY.plankH - 1, 7, palette.woodShade) + rect(18, TOY.plankY, 264, TOY.plankH - 2, 7, '#edc9a5') + rect(28, TOY.plankY + 2.5, 244, 3, 1.5, '#fbe3cb') + circle(278, TOY.plankY + 7, 4.6, palette.lamp);
  if (o.nailed) out += v.nails.map((x) => rect(x - 8, TOY.plankY - 3, 16, 6, 3, palette.slate) + rect(x - 8, TOY.plankY - 4, 16, 4, 2, palette.slateLight)).join('');
  v.wheels.forEach((w, i) => {
    const y = TOY.ground - w.r;
    if (i < on) out += toyWheelMarkup(w.x, y, w.r, o.colors[5 % o.colors.length]);
    else if (!o.noWheelHoles) out += holeMarkup({ shape: 'circle', x: w.x, y, w: w.r * 2, h: w.r * 2 }, true);
  });
  return svg(`0 0 ${TOY.w} ${TOY.h}`, out, { className: 'rh-char' });
}
function toyWheelMarkup(x: number, y: number, r: number, c: DyeColor): string {
  let spokes = '';
  for (let i = 0; i < 5; i += 1) {
    const a = ((i * 72 - 90) * Math.PI) / 180;
    spokes += circle(x + r * 0.4 * Math.cos(a), y + r * 0.4 * Math.sin(a), r * 0.12, dyeDeep(c));
  }
  return circle(x, y, r, palette.tyre) + group('rh-wheel', circle(x, y, r, palette.tyre, { opacity: 0 }) + circle(x, y, r * 0.7, DYE[c]) + spokes + circle(x, y, r * 0.16, '#fffaf2'));
}
/** A loose wheel, edge to edge. */
export const toyWheelSvg = (c: DyeColor): string => svg('0 0 60 60', toyWheelMarkup(30, 30, 30, c));
/** A loose block, edge to edge in its own w x h box. */
export function blockSvg(b: { shape: BlockShape; w: number; h: number; down?: boolean }, c: DyeColor): string {
  return svg(`0 0 ${n(b.w)} ${n(b.h)}`, blockMarkup({ ...b, x: b.w / 2, y: b.h / 2 }, c));
}

/* ================================================================== */
/* Dump it                                                             */
/* ================================================================== */

/** The digger without its arm, facing right: viewBox 0 0 130 110, standing on y = 106. The arm's pin is at DIGGER.pin. */
export const DIGGER = { w: 130, h: 110, pin: { x: 92, y: 48 }, arm: 150 } as const;
export function diggerSvg(): string {
  const o = { m: '#ffb070', l: '#ffd1a6', d: '#ee9450' };
  return svg(
    '0 0 130 110',
    ellipse(62, 106, 58, 4.5, palette.shadow, { opacity: 0.14 }) + rect(8, 76, 108, 30, 15, palette.tyre) + [24, 43, 62, 81, 100].map((x) => circle(x, 91, 8, palette.slateLight) + circle(x, 91, 3, palette.slate)).join('') + rect(14, 66, 96, 14, 6, palette.slate) +
      rect(10, 38, 56, 34, 11, o.d) + rect(10, 35, 56, 33, 11, o.m) + rect(16, 38, 40, 6, 3, o.l) + path('M46 72V22Q46 10 58 10H86Q96 10 98 22L103 62Q104 72 94 72Z', o.d) + path('M46 68V20Q46 8 58 8H86Q96 8 98 20L103 58Q104 68 94 68Z', o.m) + path('M46.5 17Q48 8 58 8H86Q95 8 97.5 17Z', o.l) + rect(55, 20, 38, 28, 8, palette.glassLight) + rect(55, 35, 38, 13, 6, palette.glass) + ellipse(69, 34, 4.8, 6.2, palette.eye) + ellipse(83, 34.4, 4.6, 6, palette.eye) + circle(70.8, 31.6, 1.9, palette.eyeShine) + circle(84.8, 32, 1.8, palette.eyeShine) + stroke('M74 57Q80 62 86 57', '#b8683a', 2.8),
  );
}
/** The arm with its bucket, from the pin at (12, 26) to the right: viewBox 0 0 190 70. `rh-scoop` is the dirt in it. */
export const DIGGER_ARM = { w: 190, h: 70, pin: { x: 12, y: 26 }, tip: { x: 160, y: 44 } } as const;
export function diggerArmSvg(): string {
  return svg(
    '0 0 190 70',
    rect(4, 18, 150, 18, 9, '#ee9450') + rect(4, 15, 150, 17, 8.5, '#ffb070') + rect(12, 18, 132, 4.5, 2.2, '#ffd1a6') + circle(12, 25, 8, palette.slateDeep) + circle(12, 25, 3.4, palette.slateLight) +
      group('two-scoop', path('M136 38Q142 22 156 26Q170 16 180 38Z', palette.dirt) + path('M148 30Q156 24 164 28Q156 28 148 30Z', palette.dirtLight), { opacity: 0 }) + path('M132 35H186L180 58Q178 66 168 66H152Q140 66 136 54Z', palette.slate) + path('M132 33H186L184 41H134Z', palette.slateLight) + circle(150, 28, 6.5, palette.slateDeep),
  );
}
/** The pile that waits to be dug: viewBox 0 0 150 90, on y = 86. */
export function dirtPileSvg(): string {
  return svg('0 0 150 90', ellipse(75, 86, 72, 4.5, palette.shadow, { opacity: 0.14 }) + path('M3 86Q8 58 32 54Q46 22 78 26Q108 20 120 50Q146 58 147 86Z', palette.dirt) + path('M42 48Q54 30 76 33Q56 36 42 48Z', palette.dirtLight) + path('M96 86Q122 80 122 54Q146 60 147 86Z', palette.dirtShade, { opacity: 0.5 }) + circle(52, 66, 4, palette.dirtShade, { opacity: 0.6 }) + circle(88, 56, 3.2, palette.dirtShade, { opacity: 0.6 }) + circle(74, 74, 4.6, palette.dirtLight));
}

/** The hill, viewBox 0 0 200 130, on y = 124. `lumpy` is how it lands off the truck. */
export function hillSvg(form: HillForm | 'lumpy'): string {
  const ground = ellipse(100, 124, 96, 6, palette.shadow, { opacity: 0.14 });
  const D = palette.dirt;
  const L = palette.dirtLight;
  const S = palette.dirtShade;
  if (form === 'lumpy') return svg('0 0 200 130', ground + path('M4 124Q0 98 24 92Q22 66 50 66Q54 34 86 40Q104 18 126 38Q156 38 154 66Q180 68 178 92Q200 98 196 124Z', D) + path('M62 56Q72 42 90 48Q74 48 62 56Z', L) + path('M104 38Q112 30 122 40Q112 36 104 38Z', L) + path('M30 92Q36 78 50 80Q38 84 30 92Z', L) + path('M140 124Q174 112 172 90Q198 100 196 124Z', S, { opacity: 0.5 }) + circle(84, 88, 7, S, { opacity: 0.45 }) + circle(122, 74, 6, S, { opacity: 0.45 }) + circle(60, 104, 6, S, { opacity: 0.45 }));
  if (form === 'twin') return svg('0 0 200 130', ground + path('M102 124Q108 40 146 40Q190 44 196 124Z', S) + path('M4 124Q12 24 66 24Q116 28 132 124Z', D) + path('M34 60Q44 34 66 34Q48 44 40 66Z', L) + path('M132 54Q140 46 150 48Q140 52 136 62Z', D) + path('M4 124Q6 104 20 98Q60 114 104 98Q130 104 132 124Z', palette.leaf) + path('M108 124Q120 104 150 106Q192 104 196 124Z', palette.leafShade));
  if (form === 'mountain') return svg('0 0 200 130', ground + soft('M12 120L84 22Q100 8 116 22L188 120Z', D, 8) + path('M104 13Q110 15 116 22L188 122H130Q120 60 104 13Z', S, { opacity: 0.5 }) + soft('M70 45L86 23Q100 10 114 23L130 45L116 40L102 50L86 40Z', '#fffaf2', 5) + path('M24 104Q60 92 74 60Q64 96 40 112Z', L, { opacity: 0.8 }));
  if (form === 'castle') {
    const teeth = (x0: number, y: number, count: number, w: number): string => Array.from({ length: count }, (_, i) => rect(x0 + i * w * 1.6, y, w, 14, 3, '#e9c79a')).join('');
    return svg('0 0 200 130', ground + rect(10, 70, 180, 54, 10, '#d9b07f') + rect(10, 66, 180, 54, 10, '#ecc99b') + teeth(16, 56, 3, 12) + teeth(134, 56, 3, 12) + rect(58, 34, 84, 88, 10, '#d9b07f') + rect(58, 30, 84, 88, 10, '#f3d6ae') + teeth(62, 20, 4, 13) + path('M84 122V100A16 16 0 0 1 116 100V122Z', '#c4976a') + [28, 164].map((x) => rect(x, 84, 10, 18, 5, '#c4976a')).join('') + rect(70, 46, 10, 18, 5, '#c4976a') + rect(120, 46, 10, 18, 5, '#c4976a') + rect(64, 34, 6, 60, 3, '#fbe8cc', { opacity: 0.7 }));
  }
  return svg('0 0 200 130', ground + path('M4 124Q12 30 100 26Q188 30 196 124Z', D) + path('M36 74Q52 42 92 37Q60 50 46 80Z', L) + path('M4 124Q8 102 22 92Q60 112 100 98Q150 114 180 92Q194 104 196 124Z', palette.leaf) + path('M22 92Q60 112 100 98Q150 114 180 92L182 96Q150 120 100 104Q60 118 19 97Z', palette.leafLight));
}

/** Where things stand on each hill, in its own drawing's units: left, middle, right. */
export const HILL_PLACES: Record<HillForm, ReadonlyArray<readonly [number, number]>> = {
  round: [[40, 58], [100, 28], [160, 60]],
  twin: [[34, 54], [92, 40], [152, 43]],
  mountain: [[46, 76], [100, 17], [154, 76]],
  castle: [[34, 58], [100, 23], [166, 58]],
};
/** Bare ground to work on, covering the road; its left edge is a soft bank. viewBox -210 0 994 400. */
export const clearingSvg = (): string =>
  svg('-210 0 994 400', path('M-206 400Q-190 300 -110 296Q60 280 240 290Q420 276 600 292Q700 284 784 300V400Z', '#ecd7b9') + path('M-190 400Q-174 312 -100 308Q100 294 300 306Q520 292 784 314V400Z', '#f6e8d2') + [30, 210, 420, 640].map((x, i) => ellipse(x, 372 - (i % 2) * 8, 16, 4, '#ecd7b9')).join(''));

/** Something for the hill, viewBox 0 0 60 60, standing on y = 56. */
export function topperSvg(kind: Topper): string {
  const pole = (x: number, y0 = 6): string => rect(x - 2, y0, 4, 52 - y0 + 4, 2, palette.slate);
  const body: Record<Topper, () => string> = {
    flag: () => pole(20) + soft('M24 9L50 17L24 27Z', '#dc686b', 4) + soft('M24 8L50 16L24 24Z', '#f1837e', 3) + circle(20, 5, 4, palette.gold),
    tree: () => at(30, 56, roundTree('leaf'), 1.02),
    flower: () => stroke('M30 30V55', palette.leafShade, 4.6) + ellipse(20, 46, 9, 4.6, palette.leaf, { transform: 'rotate(24 20 46)' }) + ellipse(40, 46, 9, 4.6, palette.leaf, { transform: 'rotate(-24 40 46)' }) + [0, 1, 2, 3, 4, 5].map((i) => circle(30 + 10.5 * Math.cos((i * Math.PI) / 3), 19 + 10.5 * Math.sin((i * Math.PI) / 3), 7.6, '#b99aee')).join('') + circle(30, 19, 7, palette.gold),
    windmill: () => path('M20 56L25 24H35L40 56Z', '#fff4df') + path('M30 56V24H35L40 56Z', '#f2dfc2') + soft('M24 24L30 15L36 24Z', '#f1837e', 4) + group('two-spin', [0, 90, 180, 270].map((a) => rect(28, 3, 9, 20, 3.5, a % 180 ? '#7fd8d6' : '#9fd0f1', { transform: `rotate(${a} 30 24)` })).join('') + circle(30, 24, 4, palette.gold)) + rect(26, 42, 8, 14, 4, '#cfa184'),
    lantern: () => pole(30, 26) + rect(18, 6, 24, 25, 8, '#ffe08a') + rect(23, 10, 14, 17, 6, '#fffbe2') + rect(15, 3, 30, 7, 3.5, '#52ace6') + rect(18, 28, 24, 6, 3, '#52ace6') + rect(22, 52, 16, 5, 2.5, palette.slateDeep),
    house: () => rect(11, 27, 38, 29, 5, '#fff4df') + soft('M8 27L30 8L52 27Z', '#c2a3ee', 5) + rect(25, 38, 11, 18, 5, '#ffcf6b') + rect(39, 34, 7, 8, 2.5, palette.windowLit) + rect(14, 34, 7, 8, 2.5, palette.windowLit),
    duck: () => ellipse(29, 43, 20, 13, '#f5c23f') + ellipse(29, 41, 20, 13, '#ffd65e') + circle(41, 24, 12, '#ffd65e') + soft('M51 23L59 26L51 29Z', '#ff9f5a', 3.5) + ellipse(43, 21, 2.7, 3.4, palette.eye) + circle(44, 19.8, 1, palette.eyeShine) + ellipse(23, 40, 10, 6.5, '#ffeaa6') + soft('M10 38L5 30L15 33Z', '#ffd65e', 3) + stroke('M25 53V57M34 53V57', '#ff9f5a', 3.4),
    balloon: () => stroke('M30 34Q26 44 31 56', palette.slate, 2.2) + ellipse(30, 19.5, 15.5, 18, '#e4749f') + ellipse(30, 18, 15.5, 17.5, '#f79ac0') + ellipse(24, 11, 4.4, 6, '#ffffff', { opacity: 0.55, transform: 'rotate(24 24 11)' }) + soft('M27.5 38L30 35L32.5 38Z', '#e4749f', 2),
  };
  return svg('0 0 60 60', body[kind](), { className: 'two-topper' });
}

/** A little spade for patting: viewBox 0 0 60 90, its blade at the bottom. */
export const spadeSvg = (): string =>
  svg('0 0 60 90', rect(26, 8, 8, 46, 4, '#e58a4e') + rect(26, 8, 4, 46, 2, '#ffb070') + rect(16, 2, 28, 10, 5, '#ffb070') + path('M10 50H50V70Q50 88 30 88T10 70Z', '#2c82c4') + path('M10 48H50V66Q50 84 30 84T10 66Z', '#6fb4ee') + rect(16, 53, 6, 20, 3, '#ffffff', { opacity: 0.5 }));

/* ================================================================== */
/* Car wash                                                            */
/* ================================================================== */

/** A splat on the truck, viewBox 0 0 60 60. */
export function splatSvg(dirt: Dirt, i: number): string {
  const [m, l] = dirt === 'mud' ? ['#b08a6a', '#c5a184'] : dirt === 'dust' ? ['#cbbfae', '#ded5c8'] : [['#f79ac0', '#fcc5db'], ['#7fd8d6', '#b9ede7'], ['#ffd65e', '#ffeaa6'], ['#b99aee', '#dcc8f8']][i % 4];
  return svg('0 0 60 60', group(null, path('M30 5C40 3 51 11 52 23C57 29 55 42 46 46C42 54 30 57 21 52C10 53 3 42 6 31C3 21 11 10 19 10C22 7 26 5 30 5Z', m) + path('M21 16C28 11 39 13 43 20C36 17 27 17 21 16Z', l) + circle(38, 36, 4, l) + circle(23, 38, 3, l) + circle(54, 50, 3.6, m) + circle(6, 13, 2.8, m), { transform: `rotate(${(i * 67) % 360} 30 30)` }));
}
/** Foam, viewBox 0 0 90 70: a heap of soft bubbles in a tint. */
export function foamSvg(c: DyeColor, i: number): string {
  const tint = mix(DYE[c], '#ffffff', c === 'white' ? 0.2 : 0.35);
  const dots: Array<[number, number, number]> = i % 2 ? [[20, 42, 17], [42, 30, 21], [66, 40, 18], [34, 52, 15], [56, 54, 14]] : [[18, 36, 16], [38, 46, 19], [48, 25, 17], [70, 44, 17], [26, 56, 12], [58, 57, 12]];
  return svg('0 0 90 70', dots.map(([x, y, r]) => circle(x, y + 2, r, mix(tint, DYE[c], 0.5), { opacity: 0.55 })).join('') + dots.map(([x, y, r]) => circle(x, y, r, tint)).join('') + dots.map(([x, y, r]) => ellipse(x - r * 0.3, y - r * 0.4, r * 0.34, r * 0.2, '#ffffff', { opacity: 0.9, transform: `rotate(-28 ${n(x - r * 0.3)} ${n(y - r * 0.4)})` })).join(''));
}
/** A bubble pot to choose from, viewBox 0 0 60 60. */
export const bubbleDyeSvg = (c: DyeColor): string => svg('0 0 60 60', circle(24, 34, 19, mix(DYE[c], '#ffffff', 0.12)) + circle(43, 22, 12.5, mix(DYE[c], '#ffffff', 0.3)) + circle(46, 45, 8, mix(DYE[c], '#ffffff', 0.2)) + ellipse(17, 26, 6, 3.6, '#ffffff', { opacity: 0.85, transform: 'rotate(-30 17 26)' }) + ellipse(39, 17, 4, 2.4, '#ffffff', { opacity: 0.85, transform: 'rotate(-30 39 17)' }));

/** The hose's nozzle, pointing left; the water leaves at (4, 24). viewBox 0 0 120 100. */
export const hoseSvg = (): string =>
  svg('0 0 120 100', stroke('M62 32Q92 40 90 66T116 98', '#3e9c74', 13) + stroke('M62 30Q92 38 90 64T116 96', '#8fd3a0', 9) + group(null, rect(18, 16, 48, 20, 8, '#e0686f') + rect(18, 13, 48, 19, 8, '#f1837e') + rect(24, 16, 32, 4.5, 2.2, '#f9c0b1') + path('M20 12L4 17V31L20 36Z', palette.gold) + rect(40, 32, 13, 24, 6, '#e0686f')));
/** A jet of water from the nozzle's mouth going left: viewBox 0 0 160 70. */
export const jetSvg = (): string =>
  svg('0 0 160 70', path('M158 29Q90 10 10 6Q-4 34 10 64Q90 58 158 41Z', '#a9def5', { opacity: 0.75 }) + stroke('M150 33Q90 22 22 20M150 35Q90 36 14 38M150 37Q90 46 22 52', '#ffffff', 4, { opacity: 0.85, 'stroke-dasharray': '18 10' }));
/** A drop, viewBox 0 0 20 26. */
export const dropSvg = (): string => svg('0 0 20 26', path('M10 1Q18 12 18 17A8 8 0 0 1 2 17Q2 12 10 1Z', '#8ccbeb') + ellipse(7, 16, 2, 3.4, '#ffffff', { opacity: 0.8 }));
/** The big fan that blows it dry, facing left: viewBox 0 0 110 130, on y = 126. `two-spin` turns. */
export const fanSvg = (): string =>
  svg('0 0 110 130', ellipse(55, 126, 40, 4.5, palette.shadow, { opacity: 0.14 }) + rect(47, 84, 16, 38, 6, palette.slate) + rect(24, 114, 62, 13, 6.5, palette.slateDeep) + circle(55, 52, 48, '#5fb6be') + circle(55, 50, 48, '#86cdd0') + circle(55, 50, 39, '#eef8fb') + group('two-spin', [0, 90, 180, 270].map((a) => path('M55 50Q38 34 50 16Q66 12 66 30Q64 42 55 50Z', a % 180 ? '#ffd65e' : '#f79ac0', { transform: `rotate(${a} 55 50)` })).join('')) + circle(55, 50, 8, palette.slate) + circle(53, 48, 3, '#ffffff', { opacity: 0.7 }));
/** A soft streak of air, viewBox 0 0 90 40. */
export const breezeSvg = (): string => svg('0 0 90 40', stroke('M86 10Q50 2 20 10M80 21Q44 14 6 22M86 32Q56 26 26 33', '#ffffff', 4.6, { opacity: 0.85 }));

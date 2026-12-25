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
import { shelf } from '../core/supplies';
import { TOY, VEHICLES, type Block, type BlockShape, type CarDeco, type CarKind, type Cargo, type Cover, type Dirt, type Earth, type Foam, type FriendKind, type HillForm, type Topper, type VehicleId } from './plan-two';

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
  panda: { main: '#fffaf5', light: '#ffffff', deep: '#ddd3dc', shirt: 'yellow' },
  mouse: { main: '#c9c3dc', light: '#e6e1f1', deep: '#aca5c6', shirt: 'pink' },
  fox: { main: '#f7a469', light: '#ffc79c', deep: '#e0854a', shirt: 'green' },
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
  } else if (kind === 'panda') {
    back = [19, 61].map((x) => circle(x, 16, 10, '#7a7191') + circle(x, 15, 8, '#8d85a5')).join('');
    front = ellipse(29.5, 37, 8.5, 9.5, '#8d85a5', { transform: 'rotate(18 29.5 37)' }) + ellipse(50.5, 37, 8.5, 9.5, '#8d85a5', { transform: 'rotate(-18 50.5 37)' }) + [30, 50].map((x) => circle(x, 36, 5.8, '#ffffff')).join('') + ellipse(40, 46, 4, 2.8, '#7a5f6e') + stroke('M35.5 50Q40 54 44.5 50', '#7a5f6e', 2.2);
  } else if (kind === 'mouse') {
    back = [17, 63].map((x) => circle(x, 16, 13, c.deep) + circle(x, 15, 13, c.main) + circle(x, 16, 8, '#f9c3d2')).join('');
    front = ellipse(40, 43.6, 3.6, 2.7, '#f08fa8') + smile;
  } else if (kind === 'fox') {
    back = soft('M17 28L16 5L35 16Z', c.main, 6) + soft('M63 28L64 5L45 16Z', c.main, 6) + soft('M21 20L20.5 12L28 17Z', '#fff3e6', 2) + soft('M59 20L59.5 12L52 17Z', '#fff3e6', 2);
    front = path('M17 44Q28 40 40 47Q52 40 63 44Q58 62 40 62Q22 62 17 44Z', '#fff7ee') + ellipse(40, 45.500, 4, 3, '#7a5f6e') + stroke('M35.500 51Q40 55 44.500 51', '#7a5f6e', 2.2);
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
  if (kind === 'apples') {
    const apple = (x: number, y: number, c: string, d: string): string => circle(x, y + 1.5, 9.5, d) + circle(x, y, 9.5, c) + ellipse(x - 3, y - 4, 3, 2, '#ffffff', { opacity: 0.55 }) + stroke(`M${x} ${y - 8}Q${x + 1} ${y - 12} ${x + 4} ${y - 13}`, '#8a7f5a', 2.2);
    return svg('0 0 60 60', apple(19, 21, '#f1837e', '#d9605f') + apple(41, 21, '#a7d98c', '#83bd6a') + apple(30, 17, '#f7a08e', '#e07468') + path('M5 27H55L51 52Q50 57 45 57H15Q10 57 9 52Z', wood.deep) + path('M5 25H55L51 49Q50 53 45 53H15Q10 53 9 49Z', wood.main) + rect(3, 23, 54, 8, 4, wood.light) + stroke('M12 40H48', wood.deep, 2.4, { opacity: 0.6 }));
  }
  if (kind === 'books') {
    const book = (y: number, x: number, w: number, c: string, d: string): string => rect(x, y + 2, w, 13, 4, d) + rect(x, y, w, 13, 4, c) + rect(x + 8, y + 3.5, w - 10, 6, 1.5, '#fffaf2') + rect(x + 4, y, 3, 13, 0, d, { opacity: 0.5 });
    return svg('0 0 60 60', book(42, 4, 52, '#9fd0f1', '#6fa6d8') + book(27, 8, 46, '#f79ac0', '#e4749f') + book(12, 5, 48, '#ffd65e', '#e9b93f'));
  }
  if (kind === 'pumpkins') {
    return svg('0 0 60 60', ellipse(30, 36, 27, 21, '#e8863d') + [10, 50].map((x) => ellipse(x, 34, 10, 17, '#f59a4c')).join('') + [21, 39].map((x) => ellipse(x, 34, 11, 20, '#ffad62')).join('') + ellipse(30, 34, 10, 21, '#ffbd7c') + ellipse(22, 22, 5, 3, '#ffffff', { opacity: 0.5 }) + stroke('M30 14Q29 7 35 5', '#7fae6c', 5) + ellipse(41, 11, 7, 4, '#9ccf8b', { transform: 'rotate(16 41 11)' }));
  }
  if (kind === 'honey') {
    return svg('0 0 60 60', rect(7, 17, 46, 40, 13, '#e59f38') + rect(7, 15, 46, 38, 13, '#ffc65a') + rect(12, 21, 7, 24, 3.5, '#ffffff', { opacity: 0.55 }) + rect(5, 6, 50, 14, 6, '#e58a62') + rect(5, 5, 50, 12, 6, '#f7a982') + ellipse(33, 36, 12, 10, '#fff6e2') + stroke('M27 36H39M33 30V42', '#efa93c', 2.6));
  }
  if (kind === 'lamps') {
    return svg('0 0 60 60', stroke('M20 12A10 10 0 0 1 40 12', palette.slate, 3.4) + rect(13, 12, 34, 9, 4.5, '#5fb6be') + rect(12, 48, 36, 9, 4.5, '#5fb6be') + rect(16, 20, 28, 30, 8, '#ffe9ae') + rect(21, 25, 18, 20, 7, '#fffbe2') + soft(starPath(30, 35, 5.5), palette.gold, 2) + rect(16, 20, 4, 30, 1.5, '#86cdd0') + rect(40, 20, 4, 30, 1.5, '#86cdd0'));
  }
  if (kind === 'balls') {
    return svg('0 0 60 60', circle(30, 32, 25.5, '#d9605f') + circle(30, 30, 25.5, '#fffaf2') + path('M30 30L12 12A25.5 25.5 0 0 1 48 12Z', '#f1837e') + path('M30 30L55 33A25.5 25.5 0 0 1 39 54Z', '#9fd0f1') + path('M30 30L21 54A25.5 25.5 0 0 1 5 33Z', '#ffd65e') + circle(30, 30, 6, '#ffffff') + ellipse(19, 15, 6, 3.5, '#ffffff', { opacity: 0.7, transform: 'rotate(-35 19 15)' }));
  }
  return svg('0 0 60 60', rect(4, 5, 52, 52, 10, wood.deep) + rect(4, 3, 52, 50, 10, wood.main) + rect(4, 3, 52, 13, 6.5, wood.light) + rect(4, 39, 52, 8, 0, '#e9b47f') + soft(starPath(30, 27.5, 8.4), '#fff6e2', 2.4));
}

/** The strap over the whole load, from deck to deck: viewBox 0 0 w h, its feet on y = h. */
export function strapSvg(w: number, h: number): string {
  const d = `M5 ${h}V14Q5 5 14 5H${n(w - 14)}Q${n(w - 5)} 5 ${n(w - 5)} 14V${h}`;
  return svg(`0 0 ${n(w)} ${n(h)}`, stroke(d, '#2c82c4', 9.5) + stroke(d, '#52ace6', 7) + stroke(d, '#a9d8f6', 1.8, { 'stroke-dasharray': '7 7' }));
}

/** The other ways to hold a load, in the same box as the strap: a rope net, or a striped sheet. */
export function coverSvg(kind: Cover, w: number, h: number, color: DyeColor): string {
  if (kind === 'strap') return strapSvg(w, h);
  const r = Math.min(16, h / 3);
  const d = `M3 ${h}V${r + 3}Q3 3 ${r + 3} 3H${n(w - r - 3)}Q${n(w - 3)} 3 ${n(w - 3)} ${r + 3}V${h}`;
  if (kind === 'net') {
    let ropes = '';
    for (let x = 24; x < w - 14; x += 24) ropes += stroke(`M${x} 4V${h}`, '#fbeed6', 3);
    for (let y = 24; y < h - 4; y += 22) ropes += stroke(`M4 ${y}H${n(w - 4)}`, '#fbeed6', 3);
    return svg(`0 0 ${n(w)} ${n(h)}`, stroke(d, '#cfa184', 8) + stroke(d, '#f0d3b2', 5) + ropes);
  }
  let stripes = '';
  for (let x = 16; x < w - 16; x += 36) stripes += rect(x, 4, 16, h - 5, 0, DYE[color]);
  // The sheet is short: what it covers shows below its scalloped edge.
  return svg(`0 0 ${n(w)} ${n(h)}`, path(`${d}H3Z`, '#fffaf2', { opacity: 0.86 }) + `<g opacity="0.8">${stripes}</g>` + stroke(d, dyeDeep(color), 5));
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
export function wishSvg(count: number, cargo?: Cargo): string {
  // With something of their own on the card, the numeral makes room for its picture.
  if (cargo) return svg('0 0 60 58', rect(3, 5, 54, 53, 14, palette.paperShade) + rect(3, 2, 54, 53, 14, palette.paper) + `<text x="18" y="40" text-anchor="middle" font-size="32" font-weight="700" fill="${palette.ink}">${count}</text>` + cargoSvg(cargo).replace('<svg', '<svg x="28" y="14" width="27" height="27"'));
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
  if (kind !== 'van' && kind !== 'bus') return garageNewCarSvg(kind, main);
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

/** Pickup, camper, racing car and tram: the same box, wheels and class hooks. */
function garageNewCarSvg(kind: 'pickup' | 'camper' | 'racer' | 'tram', main: string): string {
  const light = mix(main, '#ffffff', 0.42);
  const deep = mix(main, palette.ink, 0.2);
  const face = (y: number, x = 0): string => circle(98 + x, y, 3.5, mix(main, '#f79a8c', 0.45), { opacity: 0.8 }) + stroke(`M${104.5 + x} ${y + 3}Q${108.5 + x} ${y + 6.5} ${112 + x} ${y + 3}`, deep, 2.4);
  const bumpers = rect(3, 67, 11, 7.6, 3.8, palette.slateLight) + rect(106, 67, 13, 7.6, 3.8, palette.slateLight);
  const arches = path('M14 78A17 17 0 0 1 48 78Z', deep) + path('M74 78A17 17 0 0 1 108 78Z', deep);
  const lampY = { pickup: 54, camper: 56, racer: 62, tram: 58 }[kind];
  const lampX = kind === 'racer' ? 112 : 111;
  let body = '';
  if (kind === 'pickup') {
    body = path('M8 78V54Q8 49 13 49H60V31Q60 22 70 22H80Q90 22 95 31L101 46Q116 48 116 60V71Q116 78 109 78Z', main) + path('M60 32Q60 22 70 22H80Q88 22 92 28Z', light) + rect(5, 45, 54, 9, 4.5, light) + path('M8 68H116V71Q116 78 109 78H15Q8 78 8 71Z', deep) + arches + soft('M70 33H84L91 46H70Z', palette.glassLight, 6) + windowEyes(75, 40) + stroke('M66 52V65', deep, 1.8, { opacity: 0.45 }) + stroke('M22 57V65M36 57V65', deep, 2, { opacity: 0.35 });
  } else if (kind === 'camper') {
    body = path('M6 78V22Q6 12 17 12H86Q104 12 104 26V46Q117 48 117 60V71Q117 78 110 78Z', main) + path('M6 24Q6 12 17 12H86Q102 12 104 24Z', light) + rect(28, 5, 34, 9, 4.5, deep) + path('M6 68H117V71Q117 78 110 78H13Q6 78 6 71Z', deep) + arches + rect(16, 29, 38, 19, 6, palette.glassLight) + rect(16, 29, 7, 19, 3, '#f79ac0') + rect(47, 29, 7, 19, 3, '#f79ac0') + soft('M74 31H94L99 45H74Z', palette.glassLight, 6) + windowEyes(80, 39) + rect(58, 30, 12, 36, 4, light, { opacity: 0.8 });
  } else if (kind === 'racer') {
    body = path('M6 78V56Q6 50 14 50L40 48Q48 34 64 34H70Q82 36 88 50Q117 54 117 68V71Q117 78 110 78Z', main) + path('M42 47Q50 34 64 34H70Q79 36 85 46Q64 40 42 47Z', light) + rect(2, 36, 26, 8, 4, deep) + rect(12, 42, 6, 12, 2, deep) + path('M6 69H117V71Q117 78 110 78H13Q6 78 6 71Z', deep) + arches + soft('M60 40H72Q78 42 82 50H60Z', palette.glassLight, 5) + windowEyes(65, 46) + circle(42, 60, 10, '#fffaf2') + soft(starPath(42, 60, 5), palette.gold, 2);
  } else {
    body = path('M4 78V24Q4 14 15 14H105Q117 14 117 26V71Q117 78 110 78Z', main) + path('M4 26Q4 14 15 14H105Q117 14 117 26Z', light) + stroke('M60 14L48 3H72Z', palette.slate, 3.4) + path('M4 68H117V71Q117 78 110 78H11Q4 78 4 71Z', deep) + arches + [13, 33, 53].map((x) => rect(x, 30, 16, 20, 5, palette.glassLight) + rect(x, 42, 16, 8, 4, palette.glass)).join('') + rect(76, 28, 36, 24, 7, palette.glassLight) + windowEyes(88, 40) + rect(8, 56, 78, 5, 2.5, '#fffaf2', { opacity: 0.8 });
  }
  body += (kind === 'racer' ? face(63, -1) : face(60)) + rect(lampX, lampY - 4, 6.4, 8.4, 3.1, palette.lamp) + bumpers;
  const lights = group('rh-lights', path(`M115 ${lampY}L137 ${lampY - 9}Q143 ${lampY} 137 ${lampY + 9}Z`, palette.lampGlow, { opacity: 0.4 }) + circle(114.2, lampY, 6.4, palette.lampGlow, { opacity: 0.7 }) + rect(lampX, lampY - 4, 6.4, 8.4, 3.1, '#fffbe6'), { opacity: 0 });
  return svg('0 0 120 100', shadow(62, 92.5, 54, 4.4) + body + lights + carWheel(31, 79, 13, main) + carWheel(91, 79, 13, main), { className: 'rh-char' });
}

/** Something pretty for a car door, viewBox 0 0 60 60. */
export function carDecoSvg(kind: CarDeco): string {
  const flower = [0, 1, 2, 3, 4].map((i) => circle(30 + 12 * Math.cos((i * 72 * Math.PI) / 180), 30 + 12 * Math.sin((i * 72 * Math.PI) / 180), 10, '#fffaf2')).join('') + circle(30, 30, 8, palette.gold);
  const art: Record<CarDeco, () => string> = {
    star: () => soft(starPath(30, 31, 20), '#fff6d8', 7) + soft(starPath(30, 31, 13), palette.gold, 5),
    heart: () => path('M30 54C2 36 6 10 21 11C26 11.500 29 15 30 18C31 15 34 11.500 39 11C54 10 58 36 30 54Z', '#ffe3ee') + path('M30 46C12 34 14 18 23 18C27 18 29 21 30 24C31 21 33 18 37 18C46 18 48 34 30 46Z', '#f79ac0'),
    flower: () => flower,
    stripe: () => rect(2, 17, 56, 10, 5, '#fffaf2') + rect(2, 33, 56, 10, 5, '#fffaf2'),
    dots: () => [[14, 18], [34, 14], [50, 26], [22, 36], [42, 42], [10, 46], [28, 52]].map(([x, y]) => circle(x, y, 6, '#fffaf2')).join(''),
    wave: () => stroke('M4 24Q14 10 24 24T44 24T58 20M4 42Q14 28 24 42T44 42T58 38', '#fffaf2', 7),
    rainbow: () => ['red', 'orange', 'yellow', 'green', 'blue'].map((c, i) => `<path d="M${6 + i * 5} 46A${24 - i * 5} ${24 - i * 5} 0 0 1 ${54 - i * 5} 46" fill="none" stroke="${DYE[c as DyeColor]}" stroke-width="5.4"/>`).join('') + circle(10, 47, 7, '#fffaf2') + circle(50, 47, 7, '#fffaf2'),
  };
  return svg('0 0 60 60', art[kind]());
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

/** Frames for the plate, viewBox 0 0 326 105: the plate lies 13 units inside. */
export type PlateFrame = 'rope' | 'stars' | 'checks' | 'lamps' | 'flowers' | 'rainbow';
export const FRAME_SHELF = shelf<PlateFrame>('plate-frame', [{ id: 'rope' }, { id: 'stars' }, { id: 'checks' }, { id: 'lamps', level: 4, trips: 4 }, { id: 'flowers', level: 5, trips: 6 }, { id: 'rainbow', level: 5, trips: 8 }]);
export function plateFrameSvg(kind: PlateFrame): string {
  const ring = (c: string, w: number, inset: number, extra: Record<string, string | number> = {}): string => rect(inset, inset, 326 - inset * 2, 100 - inset * 2, 25 - inset * 0.6, 'none', { stroke: c, 'stroke-width': w, ...extra });
  /** All the way round, `step` units apart. */
  const round = (step: number, put: (x: number, y: number, i: number) => string): string => {
    const pts: Array<[number, number]> = [];
    const nx = Math.round(282 / step);
    const ny = Math.round(56 / step);
    for (let i = 0; i <= nx; i += 1) pts.push([22 + (282 * i) / nx, 7]);
    for (let i = 1; i < ny + 1; i += 1) pts.push([319, 14 + (72 * i) / (ny + 1)]);
    for (let i = nx; i >= 0; i -= 1) pts.push([22 + (282 * i) / nx, 93]);
    for (let i = ny; i > 0; i -= 1) pts.push([7, 14 + (72 * i) / (ny + 1)]);
    return pts.map(([x, y], i) => put(x, y, i)).join('');
  };
  const bright: readonly DyeColor[] = ['pink', 'aqua', 'yellow', 'purple', 'green'];
  let body = '';
  if (kind === 'rope') body = ring('#cfa184', 13, 7) + ring('#f0d3b2', 9, 7) + ring('#cfa184', 9, 7, { 'stroke-dasharray': '3 11' });
  else if (kind === 'checks') body = ring('#fffaf2', 13, 7) + ring(DYE.blue, 13, 7, { 'stroke-dasharray': '13 13' });
  else if (kind === 'rainbow') body = (['red', 'yellow', 'green', 'blue'] as const).map((c, i) => ring(DYE[c], 3.6, 2 + i * 3.4)).join('');
  else body = ring({ stars: '#7a86d6', lamps: palette.slate, flowers: '#7cc48f' }[kind], 13, 7) + round(28, (x, y, i) => (kind === 'stars' ? soft(starPath(x, y, 5), palette.gold, 3) : kind === 'lamps' ? circle(x, y, 7, '#fff0a8', { opacity: 0.4 }) + circle(x, y, 4.6, ['#ffe08a', '#ffc2d6', '#bfe6f7'][i % 3]) : [0, 1, 2, 3, 4].map((k) => circle(x + 4 * Math.cos((k * 72 * Math.PI) / 180), y + 4 * Math.sin((k * 72 * Math.PI) / 180), 3.2, DYE[bright[i % 5]])).join('') + circle(x, y, 2.6, '#fffaf2')));
  return svg('0 0 326 105', body);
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

/** The same drawing made of something else: the three tones of soil become sand, snow, pebbles or confetti. */
const EARTH_TONES: Record<Earth, readonly [string, string, string]> = {
  soil: [palette.dirt, palette.dirtLight, palette.dirtShade],
  sand: ['#f6dc9d', '#fdeec4', '#e2bf75'],
  snow: ['#eef4fb', '#ffffff', '#cbdaec'],
  pebbles: ['#c3bdd3', '#dfdbe9', '#a59fbb'],
  confetti: ['#f9c3d6', '#fde1ea', '#eba1bd'],
};
export function inEarth(markup: string, e: Earth): string {
  const [d, l, s] = EARTH_TONES[e];
  // By way of placeholders, so that a new tone is never taken for an old one.
  return markup.replaceAll(palette.dirt, '%d%').replaceAll(palette.dirtLight, '%l%').replaceAll(palette.dirtShade, '%s%').replaceAll('%d%', d).replaceAll('%l%', l).replaceAll('%s%', s);
}
/** Seeds in a paper bag, and a tuft of flowers that came of them. viewBox 0 0 60 60, on y = 56. */
export const tuftSvg = (c: DyeColor): string => svg('0 0 60 60', stroke('M12 56Q14 38 10 30M30 56V20M48 56Q46 40 51 32M20 56Q22 44 21 40M40 56Q38 44 40 40', palette.leafShade, 4) + [[10, 28, 7], [30, 17, 9], [51, 30, 7]].map(([x, y, r]) => [0, 1, 2, 3, 4].map((i) => circle(x + r * 0.8 * Math.cos((i * 72 * Math.PI) / 180), y + r * 0.8 * Math.sin((i * 72 * Math.PI) / 180), r * 0.62, DYE[c])).join('') + circle(x, y, r * 0.5, c === 'yellow' ? '#fffaf2' : palette.gold)).join('') + ellipse(20, 50, 9, 4, palette.leaf, { transform: 'rotate(-24 20 50)' }) + ellipse(40, 50, 9, 4, palette.leaf, { transform: 'rotate(24 40 50)' }));
/** A watering can, its spout to the lower left: viewBox 0 0 90 70. */
export const canSvg = (): string => svg('0 0 90 70', stroke('M66 20Q90 12 84 44Q80 54 68 54', '#2c82c4', 7) + path('M36 40L10 22L6 30L34 60Z', '#5aa3de') + soft('M3 16L16 26L4 36Z', '#8cc8f2', 4) + path('M32 18H70L74 60Q74 66 68 66H36Q30 66 30 60Z', '#5aa3de') + path('M32 16H70L73.500 54Q74 61 68 61H36Q30 61 30.500 54Z', '#8cc8f2') + ellipse(51, 17, 19, 5, '#5aa3de') + rect(38, 28, 6, 22, 3, '#ffffff', { opacity: 0.55 }));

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
  if (form === 'steps') {
    const step = (x: number, y: number, w: number): string => rect(x, y, w, 126 - y, 13, S) + rect(x, y, w, 120 - y, 13, D) + rect(x + 8, y + 16, w - 16, 5, 2.5, L, { opacity: 0.8 }) + rect(x - 2, y - 3, w + 4, 13, 6.5, palette.leaf) + rect(x + 6, y - 1, w - 12, 4, 2, palette.leafLight);
    return svg('0 0 200 130', ground + step(6, 92, 188) + step(32, 61, 136) + step(64, 31, 72));
  }
  if (form === 'arch') return svg('0 0 200 130', ground + path('M4 124Q12 30 100 26Q188 30 196 124H138Q136 74 100 74T62 124Z', D) + path('M36 74Q52 42 92 37Q60 50 46 80Z', L) + path('M62 124Q62 76 100 76Q132 76 137 124H126Q124 88 100 88T74 124Z', S) + path('M4 124Q8 102 22 92Q44 102 60 100L62 124ZM196 124Q194 104 180 92Q158 102 140 100L138 124Z', palette.leaf) + ellipse(100, 122, 30, 4, L, { opacity: 0.7 }));
  if (form === 'swirl') return svg('0 0 200 130', ground + path('M4 124Q40 116 62 66Q78 22 100 20Q122 22 138 66Q160 116 196 124Z', D) + path('M118 28Q150 100 196 124H130Q146 70 118 28Z', S, { opacity: 0.4 }) + stroke('M34 112Q100 128 158 102Q138 88 70 88M58 82Q104 96 134 72Q118 62 80 60M76 54Q102 62 116 46', L, 7));
  return svg('0 0 200 130', ground + path('M4 124Q12 30 100 26Q188 30 196 124Z', D) + path('M36 74Q52 42 92 37Q60 50 46 80Z', L) + path('M4 124Q8 102 22 92Q60 112 100 98Q150 114 180 92Q194 104 196 124Z', palette.leaf) + path('M22 92Q60 112 100 98Q150 114 180 92L182 96Q150 120 100 104Q60 118 19 97Z', palette.leafLight));
}

/** Where things stand on each hill, in its own drawing's units: left, middle, right. */
export const HILL_PLACES: Record<HillForm, ReadonlyArray<readonly [number, number]>> = {
  round: [[40, 58], [100, 28], [160, 60]],
  twin: [[34, 54], [92, 40], [152, 43]],
  mountain: [[46, 76], [100, 17], [154, 76]],
  castle: [[34, 58], [100, 23], [166, 58]],
  steps: [[46, 58], [100, 28], [154, 58]],
  arch: [[40, 58], [100, 28], [160, 60]],
  swirl: [[48, 94], [100, 22], [152, 94]],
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
    kite: () => stroke('M34 28Q18 40 24 56', palette.slate, 2.2) + soft('M38 2L54 18L36 36L22 16Z', '#e4749f', 4, { transform: 'translate(0 2)' }) + soft('M38 2L54 18L36 36L22 16Z', '#f79ac0', 4) + path('M38 2L36 36L22 16Z', '#ffd65e', { opacity: 0.85 }) + soft('M22 41L14 38V45Z', '#7fd8d6', 2) + soft('M22 41L30 38V45Z', '#7fd8d6', 2),
    snowman: () => circle(30, 43, 14, '#cbdaec') + circle(30, 41.5, 14, '#ffffff') + circle(30, 21, 10.5, '#cbdaec') + circle(30, 20, 10.5, '#ffffff') + ellipse(26, 18, 1.8, 2.4, palette.eye) + ellipse(34, 18, 1.8, 2.4, palette.eye) + soft('M30 21L39 23L30 24.5Z', '#ff9f5a', 1.5) + stroke('M20 29Q30 34 40 29', '#f1837e', 5) + rect(20, 7, 20, 5, 2.5, '#52ace6') + rect(23, -1, 14, 10, 3, '#52ace6') + circle(30, 40, 1.8, palette.slate) + circle(30, 47, 1.8, palette.slate),
    swing: () => stroke('M10 56L18 8M50 56L42 8', palette.woodShade, 4.4) + stroke('M12 9H48', palette.wood, 5.4) + stroke('M24 10V38M36 10V38', palette.slate, 2.2) + rect(20, 36, 20, 6, 3, '#f1837e'),
    lighthouse: () => path('M20 56L24 20H36L40 56Z', '#fffaf2') + path('M22.4 34L23.3 26H36.7L37.6 34ZM20.600 50L21.500 42H38.500L39.400 50Z', '#f1837e') + rect(21, 14, 18, 8, 3, palette.slate) + rect(23.500, 5, 13, 11, 4, '#ffe08a') + circle(30, 11, 13, '#fff0a8', { opacity: 0.35 }) + soft('M23 6L30 0L37 6Z', '#f1837e', 3),
    rocket: () => soft('M17 46L22 32V48ZM43 46L38 32V48Z', '#f1837e', 5) + path('M30 2Q42 14 41 32L38 50H22L19 32Q18 14 30 2Z', '#eef1fb') + path('M30 2Q38 10 40.500 20H19.500Q22 10 30 2Z', '#9fd0f1') + circle(30, 29, 6.5, '#52ace6') + circle(30, 29, 4.2, '#c1e2f8') + rect(24, 49, 12, 7, 2.5, palette.slate),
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
  if (dirt === 'leaves') {
    const [a, b, c] = [['#f2a65a', '#f7c27e', '#d98a3e'], ['#e58a62', '#f3ad8a', '#c96f49'], ['#d9b84a', '#eed27a', '#bd9c34']][i % 3];
    const leaf = (x: number, y: number, r: number, k: number): string => group(null, path('M0 -17C13 -10 13 8 0 17C-13 8 -13 -10 0 -17Z', a) + path('M0 -17C-13 -10 -13 8 0 17Z', b) + stroke('M0 -13V22', c, 2.4), { transform: `translate(${x} ${y}) rotate(${r}) scale(${k})` });
    return svg('0 0 60 60', leaf(20, 24, -40 + i * 20, 1.05) + leaf(41, 34, 50 + i * 24, 1.15) + leaf(24, 46, 100 + i * 15, 0.75));
  }
  if (dirt === 'glitter') return svg('0 0 60 60', group(null, path('M30 6C46 6 54 18 52 32C50 48 38 55 26 53C12 51 5 40 8 26C10 14 18 6 30 6Z', '#e9ddfa', { opacity: 0.9 }) + [[18, 20, '#f79ac0'], [34, 15, '#ffd65e'], [45, 27, '#7fd8d6'], [25, 33, '#b99aee'], [39, 41, '#f79ac0'], [18, 43, '#ffd65e'], [31, 47, '#7fd8d6']].map(([x, y, c]) => soft(starPath(x as number, y as number, 4.2), c as string, 1.6)).join(''), { transform: `rotate(${(i * 67) % 360} 30 30)` }));
  const [m, l] = dirt === 'jam' ? ['#a98bd6', '#cdb8ec'] : dirt === 'mud' ? ['#b08a6a', '#c5a184'] : dirt === 'dust' ? ['#cbbfae', '#ded5c8'] : [['#f79ac0', '#fcc5db'], ['#7fd8d6', '#b9ede7'], ['#ffd65e', '#ffeaa6'], ['#b99aee', '#dcc8f8']][i % 4];
  return svg('0 0 60 60', group(null, path('M30 5C40 3 51 11 52 23C57 29 55 42 46 46C42 54 30 57 21 52C10 53 3 42 6 31C3 21 11 10 19 10C22 7 26 5 30 5Z', m) + path('M21 16C28 11 39 13 43 20C36 17 27 17 21 16Z', l) + circle(38, 36, 4, l) + circle(23, 38, 3, l) + circle(54, 50, 3.6, m) + circle(6, 13, 2.8, m), { transform: `rotate(${(i * 67) % 360} 30 30)` }));
}
/** Foam, viewBox 0 0 90 70: a heap of soft bubbles in a tint. */
export function foamSvg(c: DyeColor, i: number, kind: Foam = 'plain'): string {
  if (kind !== 'plain') return foamSvg(c, i).replace('</svg>', `${foamBits(kind, c)}</svg>`);
  const tint = mix(DYE[c], '#ffffff', c === 'white' ? 0.2 : 0.35);
  const dots: Array<[number, number, number]> = i % 2 ? [[20, 42, 17], [42, 30, 21], [66, 40, 18], [34, 52, 15], [56, 54, 14]] : [[18, 36, 16], [38, 46, 19], [48, 25, 17], [70, 44, 17], [26, 56, 12], [58, 57, 12]];
  return svg('0 0 90 70', dots.map(([x, y, r]) => circle(x, y + 2, r, mix(tint, DYE[c], 0.5), { opacity: 0.55 })).join('') + dots.map(([x, y, r]) => circle(x, y, r, tint)).join('') + dots.map(([x, y, r]) => ellipse(x - r * 0.3, y - r * 0.4, r * 0.34, r * 0.2, '#ffffff', { opacity: 0.9, transform: `rotate(-28 ${n(x - r * 0.3)} ${n(y - r * 0.4)})` })).join(''));
}
function foamBits(kind: Foam, c: DyeColor): string {
  const ink = c === 'white' ? '#cfe3f3' : mix(DYE[c], dyeDeep(c), 0.35);
  const spots: Array<[number, number, number]> = [[24, 44, 1], [44, 28, 1.25], [66, 44, 1], [46, 54, 0.8]];
  return spots
    .map(([x, y, s]) => {
      const shape = kind === 'stars' ? soft(starPath(0, 0, 6), ink, 2.4) : kind === 'hearts' ? path('M0 7C-11 -1 -8 -8 -4 -7.500C-2 -7 -0.500 -5.500 0 -4C0.500 -5.500 2 -7 4 -7.500C8 -8 11 -1 0 7Z', ink) : kind === 'curls' ? stroke('M-6 3A6.500 6.500 0 1 1 5 4A4 4 0 1 1 -1 -1', ink, 2.6) : [0, 1, 2, 3, 4].map((k) => circle(4.6 * Math.cos((k * 72 * Math.PI) / 180), 4.6 * Math.sin((k * 72 * Math.PI) / 180), 3.4, ink)).join('') + circle(0, 0, 2.8, '#ffffff');
      return `<g transform="translate(${x} ${y}) scale(${s})">${shape}</g>`;
    })
    .join('');
}
/** The sun that dries the truck, viewBox 0 0 110 110; `two-spin` turns its rays. */
export const drySunSvg = (): string => svg('0 0 110 110', group('two-spin', Array.from({ length: 10 }, (_, i) => rect(50, 2, 10, 20, 5, '#ffd98a', { transform: `rotate(${i * 36} 55 55)` })).join('')) + circle(55, 57, 31, '#f5b942') + circle(55, 55, 31, '#ffd65e') + ellipse(45, 52, 3.6, 4.6, palette.eye) + ellipse(65, 52, 3.6, 4.6, palette.eye) + circle(46.4, 50.4, 1.4, '#ffffff') + circle(66.4, 50.4, 1.4, '#ffffff') + stroke('M47 63Q55 70 63 63', '#c98a2e', 3) + circle(38, 61, 4, '#ff9f8a', { opacity: 0.5 }) + circle(72, 61, 4, '#ff9f8a', { opacity: 0.5 }));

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

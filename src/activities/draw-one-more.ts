/**
 * More props for player one's games, for when they have grown: what floats in
 * the sky, what swims under the bridge, and the places a parade can go to.
 * Pure SVG in the soft toy look (no outlines, filters or masks).
 */
import { DYE, dyeDeep, dyeLight, palette } from '../art';
import { at, circle, ellipse, group, path, rect, soft, starPath, stroke, svg } from '../art/toy';
import { STAGE_VIEWBOX } from '../world/layout';

const bit = (body: string): string => svg('0 0 60 60', body);

/* ---------- The sky over the rainbow ---------- */

export type SkyThing = 'star' | 'cloud' | 'heart' | 'balloon' | 'kite' | 'bird' | 'airship';
export function skySvg(kind: SkyThing): string {
  switch (kind) {
    case 'star':
      return bit(soft(starPath(30, 33, 19), palette.goldDeep, 8) + soft(starPath(30, 30, 19), palette.gold, 8) + ellipse(23, 24, 4, 2.6, '#fff6d6', { transform: 'rotate(-30 23 24)' }));
    case 'cloud':
      return bit(`<g transform="translate(0 3)">${circle(18, 34, 13, '#cfdcf0')}${circle(33, 27, 16, '#cfdcf0')}${circle(45, 35, 12, '#cfdcf0')}</g>${circle(18, 34, 13, '#ffffff')}${circle(33, 27, 16, '#ffffff')}${circle(45, 35, 12, '#ffffff')}${rect(12, 34, 38, 13, 6.5, '#ffffff')}`);
    case 'heart': {
      const d = 'M30 52C8 38 7 17 20 14C25 13 29 16 30 20C31 16 35 13 40 14C53 17 52 38 30 52Z';
      return bit(path(d, dyeDeep('pink'), { transform: 'translate(0 2.6)' }) + path(d, DYE.pink) + ellipse(20, 23, 4.6, 3, '#fcd3e2', { transform: 'rotate(-30 20 23)' }));
    }
    case 'balloon':
      return bit(stroke('M30 43Q26 50 31 58', '#b9a6d6', 2.4) + ellipse(30, 25, 17.6, 20, dyeDeep('red')) + ellipse(29.4, 24, 17, 19.4, DYE.red) + soft('M27 45H33L30 41Z', dyeDeep('red'), 2.4) + ellipse(23, 16, 4, 6, '#ffffff', { opacity: 0.55, transform: 'rotate(24 23 16)' }));
    case 'kite':
      return bit(stroke('M30 45Q22 50 31 54T30 62', '#b9a6d6', 2.4) + soft('M30 5L47 23L30 46L13 23Z', dyeDeep('aqua'), 5, { transform: 'translate(0 2)' }) + soft('M30 5L47 23L30 46L13 23Z', DYE.aqua, 5) + path('M30 5V46L13 23Z', DYE.yellow) + path('M30 5L47 23H30Z', DYE.pink) + soft('M22 53L30 56L22 59Z', DYE.purple, 2) + soft('M39 53L31 56L39 59Z', DYE.purple, 2));
    case 'bird':
      return bit(path('M8 34L20 26V40Z', dyeDeep('blue')) + ellipse(31, 34, 17, 13.4, dyeDeep('blue')) + ellipse(31, 32.4, 17, 13, DYE.blue) + ellipse(34, 38, 11, 6.4, '#e8f3fd') + path('M20 30Q18 12 34 10Q40 24 32 32Q25 36 20 30Z', dyeLight('blue')) + soft('M47 30L55 33L47 36Z', DYE.orange, 2) + circle(41, 28, 2.9, palette.eye) + circle(42, 27, 1, '#ffffff'));
    case 'airship':
      return bit(path('M10 26L2 17V37L10 30Z', dyeDeep('orange')) + ellipse(32, 26, 25, 15.4, dyeDeep('orange')) + ellipse(32, 24.6, 25, 15, DYE.orange) + ellipse(32, 24.6, 25, 6, '#fff3cf') + ellipse(24, 16, 7, 2.6, '#ffffff', { opacity: 0.6 }) + stroke('M24 39L26 45M40 39L38 45', '#cfa184', 2.4) + rect(22, 44, 20, 10, 5, '#e2b184') + rect(22, 43, 20, 8, 4, '#f3d0a6'));
  }
}

/* ---------- The water under the bridge ---------- */

export type WaterThing = 'lily' | 'duck' | 'boat' | 'fish' | 'swan';
export function waterSvg(kind: WaterThing): string {
  const ripple = ellipse(30, 49, 25, 5, '#ffffff', { opacity: 0.55 });
  switch (kind) {
    case 'lily':
      return bit(ripple + ellipse(30, 46, 24, 8, dyeDeep('green')) + ellipse(30, 44, 24, 8, DYE.green) + [-34, 34, -14, 14].map((r) => ellipse(30, 32, 6.4, 13, r % 34 ? '#fde3ee' : DYE.pink, { transform: `rotate(${r} 30 44)` })).join('') + circle(30, 40, 4.6, palette.gold));
    case 'duck':
      return bit(ripple + path('M8 34Q12 50 30 50Q50 50 51 36Q40 40 34 32Q20 28 8 34Z', dyeDeep('yellow')) + path('M8 32Q12 47 30 47Q49 47 50 34Q40 38 34 31Q20 27 8 32Z', DYE.yellow) + circle(41, 23, 11.4, DYE.yellow) + path('M17 36Q26 30 34 38Q26 45 17 36Z', dyeDeep('yellow')) + soft('M51 22L59 25L51 28Z', DYE.orange, 2.4) + circle(44, 20, 2.7, palette.eye) + circle(45, 19, 1, '#ffffff'));
    case 'boat':
      return bit(ripple + soft('M30 8V33H12Z', '#ffffff', 3) + soft('M33 12V33H47Z', DYE.pink, 3) + path('M6 36H54L46 49Q45 51 42 51H18Q15 51 14 49Z', dyeDeep('red')) + path('M6 35H54L47 46Q46 48 43 48H17Q14 48 13 46Z', DYE.red));
    case 'fish':
      return bit(ellipse(30, 50, 21, 4.6, '#ffffff', { opacity: 0.55 }) + path('M14 34L3 24V45Z', dyeDeep('orange')) + ellipse(31, 35, 19, 13.4, dyeDeep('orange')) + ellipse(31, 33.6, 19, 13, DYE.orange) + path('M28 21Q36 13 41 23Z', dyeDeep('orange')) + path('M27 22Q32 33 27 45', 'none', { stroke: '#fff3cf', 'stroke-width': 5, 'stroke-linecap': 'round' }) + circle(40, 31, 3, palette.eye) + circle(41, 30, 1.1, '#ffffff'));
    case 'swan':
      return bit(ripple + path('M8 30Q8 50 30 50Q50 50 50 38Q40 42 34 34Q22 24 8 30Z', '#d9d3ea') + path('M8 28Q9 47 30 47Q49 47 50 36Q40 40 34 33Q22 23 8 28Z', '#ffffff') + stroke('M43 38Q52 26 42 20Q37 16 42 10', '#ffffff', 8) + circle(44, 11, 7, '#ffffff') + soft('M50 10L57 13L50 15Z', DYE.orange, 2) + circle(45.6, 9.4, 2.2, palette.eye) + path('M15 33Q24 27 33 37Q23 43 15 33Z', '#e9e4f5'));
  }
}

/* ---------- Where the parade goes ---------- */

export type SceneKind = 'garden' | 'theatre' | 'seaside' | 'moonlight' | 'castle';
const FLOOR = 292;
/** A backdrop for the walk down the rug, the size of the whole stage; quiet, so what she made stands out. */
export function sceneSvg(kind: SceneKind, viewBox: string = STAGE_VIEWBOX): string {
  const L = -90;
  const W = 880;
  const sky = (c: string): string => rect(L, -4, W, 404, 0, c);
  const floor = (c: string, light: string): string => rect(L, FLOOR, W, 110, 0, c) + rect(L, FLOOR, W, 6, 0, light);
  const bush = (x: number, y: number, s: number, c: string): string => at(x, y, circle(-22, -14, 24, c) + circle(8, -24, 30, c) + circle(34, -10, 22, c), s);
  const cloud = (x: number, y: number, o = 0.8): string => group(null, circle(x, y, 18, '#ffffff') + circle(x + 24, y - 8, 23, '#ffffff') + circle(x + 48, y, 17, '#ffffff') + rect(x - 10, y, 70, 18, 9, '#ffffff'), { opacity: o });
  switch (kind) {
    case 'garden': {
      const flowers = [-60, 10, 70, 128, 560, 618, 676, 738].map((x, i) => stroke(`M${x} ${FLOOR + 2}V${262 - (i % 3) * 8}`, '#a9d8b0', 5) + [0, 72, 144, 216, 288].map((a) => circle(x + 8 * Math.sin((a * Math.PI) / 180), 256 - (i % 3) * 8 - 8 * Math.cos((a * Math.PI) / 180), 7, (['#f9c0d6', '#dccdf6', '#fbe3a4'] as const)[i % 3])).join('') + circle(x, 256 - (i % 3) * 8, 5, '#fff3cf')).join('');
      return svg(viewBox, sky('#dff1fb') + cloud(40, 60) + cloud(560, 80) + bush(-20, 290, 2, '#c4e6c6') + bush(210, 296, 1.6, '#cfecd0') + bush(480, 296, 1.7, '#cfecd0') + bush(700, 290, 2, '#c4e6c6') + stroke(`M196 ${FLOOR}V150Q196 40 347 40Q498 40 498 150V${FLOOR}`, '#ffffff', 13) + [[196, 180], [206, 112], [262, 58], [347, 40], [432, 58], [488, 112], [498, 180], [196, 244], [498, 244]].map(([x, y], i) => circle(x, y, 13, (['#f9c0d6', '#fbe3a4', '#dccdf6'] as const)[i % 3]) + circle(x, y, 5, '#fffaf0')).join('') + floor('#cbe7c4', '#ddf1d6') + flowers);
    }
    case 'theatre': {
      const drape = (x: number, dir: 1 | -1): string => [0, 1, 2, 3].map((i) => rect(x + dir * i * 34 - 20, -4, 40, 304, 20, i % 2 ? '#e7a9c4' : '#f2bfd4')).join('');
      return svg(viewBox, sky('#fbeef4') + rect(156, 30, 382, 270, 40, '#fff8ee') + [0, 1, 2, 3, 4, 5, 6].map((i) => circle(210 + i * 46, 62 + (i % 2) * 12, 6, palette.goldSoft)).join('') + rect(-90, -4, 110, 304, 0, '#e7a9c4') + rect(674, -4, 110, 304, 0, '#e7a9c4') + drape(34, 1) + drape(660, -1) + Array.from({ length: 12 }, (_, i) => ellipse(L + 40 + i * 74, 4, 40, 30, i % 2 ? '#e7a9c4' : '#f2bfd4')).join('') + floor('#eccfae', '#f8e3c8') + [320, 346, 372].map((y) => rect(L, y, W, 3, 0, '#deba93', { opacity: 0.6 })).join(''));
    }
    case 'seaside':
      return svg(viewBox, sky('#d9effa') + circle(520, 96, 32, '#fff0bf') + cloud(60, 66) + cloud(290, 52, 0.6) + rect(L, 190, W, 110, 0, '#a9dcec') + [204, 224, 246].map((y, i) => [0, 1, 2, 3, 4, 5].map((k) => rect(L + 40 + k * 150 + i * 46, y, 52, 5, 2.5, '#ffffff', { opacity: 0.6 })).join('')).join('') + at(204, 200, soft('M0 -54V-6H-34Z', '#ffffff', 4) + soft('M6 -44V-6H30Z', '#f9c0d6', 4) + path('M-40 0H40L30 18H-30Z', '#f1a7a0')) + path(`M${L} 282Q100 262 347 276T790 270V400H${L}Z`, '#f6e4c3') + path(`M${L} 296Q100 276 347 290T790 284V400H${L}Z`, '#fbeed4') + [[40, 330], [660, 344], [118, 366], [590, 312]].map(([x, y], i) => (i % 2 ? soft(starPath(x, y, 10), '#ffc8a0', 5) : path(`M${x - 14} ${y + 8}Q${x} ${y - 20} ${x + 14} ${y + 8}Z`, '#f9c0d6'))).join(''));
    case 'moonlight':
      return svg(viewBox, sky('#c9c1ee') + ellipse(347, 300, 460, 150, '#d9d0f6') + circle(604, 92, 42, '#fff6d6') + circle(620, 82, 34, '#c9c1ee') + [[60, 60], [150, 110], [250, 44], [330, 96], [420, 50], [540, 120], [690, 50], [10, 140], [480, 34]].map(([x, y], i) => soft(starPath(x, y, i % 3 ? 5 : 8), '#fffbe2', 3)).join('') + bush(20, 296, 1.8, '#a9b9dc') + bush(640, 296, 1.8, '#a9b9dc') + [170, 524].map((x) => rect(x - 3, 200, 6, 96, 3, '#9b8fd0') + circle(x, 192, 26, '#fff1c4', { opacity: 0.35 }) + circle(x, 192, 14, '#fff1c4')).join('') + floor('#b9b0e4', '#d0c8f2'));
    case 'castle': {
      const tower = (x: number, y: number, w: number, roof: string): string => rect(x, y, w, FLOOR - y, 8, '#f6effd') + rect(x + w - 14, y, 14, FLOOR - y, 6, '#e6dbf7') + soft(`M${x - 8} ${y + 2}L${x + w / 2} ${y - w * 0.95}L${x + w + 8} ${y + 2}Z`, roof, 9) + rect(x + w / 2 - 9, y + 28, 18, 28, 9, '#d6c8f2');
      return svg(viewBox, sky('#e6effc') + cloud(-10, 60) + cloud(620, 70) + rect(150, 170, 394, 130, 10, '#efe6fb') + Array.from({ length: 9 }, (_, i) => rect(152 + i * 45, 150, 30, 30, 6, '#efe6fb')).join('') + tower(96, 130, 82, '#d8c3f5') + tower(516, 130, 82, '#d8c3f5') + tower(236, 104, 62, '#f9c0d6') + tower(396, 104, 62, '#f9c0d6') + path(`M297 ${FLOOR}V232Q297 186 347 186Q397 186 397 232V${FLOOR}Z`, '#d6c8f2') + bush(20, 296, 1.5, '#c4e6c6') + bush(660, 296, 1.5, '#c4e6c6') + floor('#e6dcc9', '#f5eddd'));
    }
  }
}
/** The middle of it, small, for a card. */
export const sceneCardSvg = (kind: SceneKind): string => sceneSvg(kind, '107 20 480 320').replace('<svg', '<svg preserveAspectRatio="xMidYMid slice" style="border-radius:1.4rem;overflow:hidden"');

/**
 * The puppet show (defs/puppet-show.ts): what a visit offers, and the drawings.
 * Pure: puppets, hats, scenery, the little theatre, and the small one for the lawn.
 */
import { cloth, DYE, dyeDeep, dyeLight, palette } from '../art';
import { circle, cloud, crescent, ellipse, path, rect, shadow, soft, sparkle, starPath, stroke, svg } from '../art/toy';
import { fabric } from '../core/creations';
import type { Rng } from '../core/rng';
import { shelf } from '../core/supplies';
import type { DyeColor, Fabric, Level, PatternKind, TextureKind } from '../core/types';

/* ---------- What there is ---------- */

export type PuppetKind = 'bunny' | 'fox' | 'owl' | 'mouse' | 'lion' | 'dragon' | 'robot' | 'panda';
export const PUPPETS = shelf<PuppetKind>('puppet', [
  { id: 'bunny' }, { id: 'fox' }, { id: 'owl' }, { id: 'mouse' }, { id: 'lion', level: 2, trips: 2 }, { id: 'dragon', level: 3, trips: 4 }, { id: 'panda', level: 4, trips: 6 }, { id: 'robot', level: 5, trips: 8 },
]);
export type PuppetHat = 'crown' | 'cone' | 'flower' | 'bow' | 'wizard' | 'pirate' | 'halo';
export const PUPPET_HATS = shelf<PuppetHat>('puppet-hat', [
  { id: 'crown' }, { id: 'cone' }, { id: 'flower' }, { id: 'bow' }, { id: 'wizard', level: 2, trips: 1 }, { id: 'pirate', level: 3, trips: 3 }, { id: 'halo', level: 4, trips: 5 },
]);
export type Scenery = 'garden' | 'moon' | 'sea' | 'castle' | 'forest' | 'snow';
export const SCENERIES = shelf<Scenery>('scenery', [
  { id: 'garden' }, { id: 'moon' }, { id: 'sea' }, { id: 'castle' }, { id: 'forest', level: 3, trips: 3 }, { id: 'snow', level: 4, trips: 5 },
]);
export type StageSign = 'star' | 'heart' | 'moon' | 'crown' | 'flower';
export const STAGE_SIGNS = shelf<StageSign>('stage-sign', [
  { id: 'star' }, { id: 'heart' }, { id: 'moon' }, { id: 'crown', level: 3, trips: 3 }, { id: 'flower', level: 4, trips: 5 },
]);

/** How a visit grows: puppets on the stage, hats to choose, bolts and lamps, turns of the crank, a nailed sign. */
export interface PuppetSize {
  puppets: 1 | 2;
  hats: 1 | 2;
  bolts: 2 | 3;
  lamps: 2 | 3;
  turns: number;
  nails: 0 | 1 | 2;
}
export const PUPPET_SIZES: Record<Level, PuppetSize> = {
  1: { puppets: 1, hats: 1, bolts: 2, lamps: 2, turns: 4, nails: 0 },
  2: { puppets: 1, hats: 1, bolts: 2, lamps: 3, turns: 4, nails: 0 },
  3: { puppets: 2, hats: 1, bolts: 2, lamps: 2, turns: 4, nails: 1 },
  4: { puppets: 2, hats: 2, bolts: 3, lamps: 2, turns: 5, nails: 1 },
  5: { puppets: 2, hats: 2, bolts: 3, lamps: 3, turns: 5, nails: 2 },
};

/** Two different puppets to choose from, for each one that will stand on the stage. Nobody is offered twice. */
export function offerPuppets(from: readonly PuppetKind[], first: PuppetKind, count: number, rng: Rng): Array<[PuppetKind, PuppetKind]> {
  const rest = rng.shuffle(from.filter((k) => k !== first));
  const all = [first, ...rest];
  return Array.from({ length: count }, (_, i) => [all[i * 2], all[i * 2 + 1]]);
}

/** Cloths to choose from: every one another colour, and no two the same pattern while there are enough. */
export function offerCloths(colours: readonly DyeColor[], patterns: readonly PatternKind[], textures: readonly TextureKind[], count: number, rng: Rng): Fabric[] {
  const cs = rng.shuffle(colours);
  const ps = rng.shuffle(patterns);
  return Array.from({ length: count }, (_, i) => {
    const color = cs[i % cs.length];
    const accent = (['white', 'yellow', 'pink', 'aqua'] as const).filter((a) => a !== color)[i % 3];
    return fabric(color, { pattern: ps[i % ps.length], texture: rng.pick(textures), accent });
  });
}

/* ---------- Puppets: 100 x 150, the stick reaches y = 150 ---------- */

export const PUPPET = { w: 100, h: 150 } as const;
export const PALE: Fabric = fabric('white', { accent: 'silver' });
interface Skin { main: string; light: string; deep: string }
const SKIN: Record<PuppetKind, Skin> = {
  bunny: { main: '#f4e8e4', light: '#fffaf5', deep: '#dcc9c4' },
  fox: { main: '#ffb880', light: '#fff3e2', deep: '#ea965a' },
  owl: { main: '#c9a7dc', light: '#efe2f7', deep: '#a986c2' },
  mouse: { main: '#c5cbe0', light: '#eef0f8', deep: '#a3abc8' },
  lion: { main: '#ffd98a', light: '#fff0c9', deep: '#efb95a' },
  dragon: { main: '#9fdcae', light: '#d3f2d3', deep: '#74bd8d' },
  robot: { main: '#b9d6ea', light: '#e4f2fa', deep: '#8fb4d0' },
  panda: { main: '#fffaf2', light: '#ffffff', deep: '#e2dbe0' },
};
const eyes = (l: number, r: number, y: number, s = 1): string => [l, r].map((x) => ellipse(x, y, 4.6 * s, 5.8 * s, palette.eye) + circle(x + 1.6 * s, y - 2.2 * s, 1.9 * s, palette.eyeShine)).join('');
const cheeks = (y: number): string => circle(29, y, 4.6, '#ff9f9f', { opacity: 0.42 }) + circle(71, y, 4.6, '#ff9f9f', { opacity: 0.42 });
const smile = (y: number, c = '#8a6f86'): string => stroke(`M43.500 ${y}Q50 ${y + 6} 56.500 ${y}`, c, 2.6);

function headOf(k: PuppetKind): string {
  const c = SKIN[k];
  const ball = circle(50, 47, 27, c.deep) + circle(50, 44.5, 27, c.main) + ellipse(41, 28, 11, 5, c.light, { opacity: 0.8 });
  switch (k) {
    case 'bunny': {
      const ear = (x: number, t: number): string => `<g transform="rotate(${t} ${x} 26)">${rect(x - 7.5, -14, 15, 44, 7.5, c.main)}${rect(x - 3.4, -7, 6.800, 30, 3.4, '#f9c3d2')}</g>`;
      return ear(38, -10) + ear(62, 10) + ball + cheeks(54) + eyes(39, 61, 45) + ellipse(50, 52, 3.6, 2.7, '#f08fa8') + smile(55);
    }
    case 'fox':
      return soft('M26 34L23 10L44 22Z', c.main, 6) + soft('M74 34L77 10L56 22Z', c.main, 6) + soft('M29 26L28 17L37 22Z', '#fff3e2', 2) + soft('M71 26L72 17L63 22Z', '#fff3e2', 2) + ball + path('M50 71C36 70 27 60 25 50C36 48 45 52 50 60C55 52 64 48 75 50C73 60 64 70 50 71Z', c.light) + eyes(39, 61, 43) + ellipse(50, 58.500, 4.4, 3.3, '#7a5f6e') + smile(62);
    case 'owl':
      return soft('M29 28L26 12L42 21Z', c.deep, 5) + soft('M71 28L74 12L58 21Z', c.deep, 5) + ball + circle(39, 44, 12.5, c.light) + circle(61, 44, 12.5, c.light) + eyes(40, 60, 44.5, 1.1) + soft('M46.500 53H53.500L50 60Z', '#ffb84f', 3.4);
    case 'mouse':
      return circle(26, 22, 13.5, c.deep) + circle(26, 20.500, 13.5, c.main) + circle(26, 21.500, 8, '#f9c3d2') + circle(74, 22, 13.5, c.deep) + circle(74, 20.500, 13.5, c.main) + circle(74, 21.500, 8, '#f9c3d2') + ball + cheeks(54) + eyes(40, 60, 45) + circle(50, 53, 4, '#f08fa8') + smile(58);
    case 'lion': {
      let mane = '';
      for (let i = 0; i < 12; i += 1) mane += circle(50 + 27 * Math.cos((i * Math.PI) / 6), 45 + 27 * Math.sin((i * Math.PI) / 6), 10.5, i % 2 ? '#ef9f62' : '#f6b072');
      return mane + circle(50, 47, 24, c.deep) + circle(50, 45, 24, c.main) + ellipse(50, 54, 11, 8.5, c.light) + eyes(41, 59, 43) + ellipse(50, 50.500, 4.6, 3.3, '#8a5f58') + smile(55, '#8a5f58');
    }
    case 'dragon':
      return [[50, 13], [40, 16], [60, 16]].map(([x, y]) => soft(`M${x - 5} ${y + 8}L${x} ${y - 4}L${x + 5} ${y + 8}Z`, '#ffcf6b', 4)).join('') + ellipse(24, 32, 9, 6, c.main, { transform: 'rotate(-32 24 32)' }) + ellipse(76, 32, 9, 6, c.main, { transform: 'rotate(32 76 32)' }) + ball + ellipse(50, 57, 17, 11.5, c.light) + circle(44, 54.500, 1.9, c.deep) + circle(56, 54.500, 1.9, c.deep) + cheeks(52) + eyes(39, 61, 41) + smile(60, '#5f9d6d');
    case 'robot':
      return rect(47, 6, 6, 16, 3, c.deep) + circle(50, 7, 6, DYE.red) + rect(17, 38, 10, 18, 5, c.deep) + rect(73, 38, 10, 18, 5, c.deep) + rect(23, 21, 54, 51, 16, c.deep) + rect(23, 18, 54, 50, 16, c.main) + rect(29, 22, 26, 5, 2.5, '#ffffff', { opacity: 0.6 }) + circle(39, 42, 9, '#ffffff') + circle(61, 42, 9, '#ffffff') + eyes(39.500, 60.500, 42) + rect(39, 56, 22, 6, 3, '#f9f3e6') + [44, 50, 56].map((x) => rect(x - 0.8, 56, 1.6, 6, 0, c.deep)).join('');
    default:
      return circle(28, 22, 11, '#7b7698') + circle(72, 22, 11, '#7b7698') + ball + ellipse(38, 45, 9, 10.5, '#8d88ab', { transform: 'rotate(18 38 45)' }) + ellipse(62, 45, 9, 10.5, '#8d88ab', { transform: 'rotate(-18 62 45)' }) + eyes(39, 61, 45, 0.95) + ellipse(50, 53.500, 4.2, 3, '#6a6488') + smile(57);
  }
}

/** A hat on its own, drawn about its foot at (0, 0); about 44 wide and 34 high. */
export function puppetHat(h: PuppetHat): string {
  switch (h) {
    case 'crown':
      return soft('M-17 0L-20 -20L-9 -11L0 -25L9 -11L20 -20L17 0Z', palette.goldDeep, 5, { transform: 'translate(0 2)' }) + soft('M-17 0L-20 -20L-9 -11L0 -25L9 -11L20 -20L17 0Z', palette.gold, 5) + circle(0, -5, 3.4, DYE.pink) + circle(-11, -4, 2.6, DYE.aqua) + circle(11, -4, 2.6, DYE.aqua);
    case 'cone':
      return soft('M-16 0L0 -34L16 0Z', DYE.pink, 6) + soft('M4 0L0 -30L15 0Z', dyeDeep('pink'), 4, { opacity: 0.35 }) + circle(-5, -8, 3, '#fffaf2') + circle(5, -14, 3, '#fffaf2') + circle(-1, -23, 2.4, '#fffaf2') + circle(0, -37, 5.5, DYE.yellow);
    case 'flower': {
      let p = '';
      for (let i = 0; i < 6; i += 1) p += circle(10 * Math.cos((i * Math.PI) / 3), -10 + 10 * Math.sin((i * Math.PI) / 3), 7.4, DYE.pink);
      return ellipse(-15, 0, 9, 4.6, DYE.green, { transform: 'rotate(-14 -15 0)' }) + ellipse(15, 0, 9, 4.6, DYE.green, { transform: 'rotate(14 15 0)' }) + p + circle(0, -10, 6.4, DYE.yellow);
    }
    case 'bow':
      return soft('M0 -9L-19 -20V2Z', DYE.aqua, 7) + soft('M0 -9L19 -20V2Z', DYE.aqua, 7) + soft('M-6 -9L-16 -14V-4Z', dyeDeep('aqua'), 3, { opacity: 0.4 }) + soft('M6 -9L16 -14V-4Z', dyeDeep('aqua'), 3, { opacity: 0.4 }) + circle(0, -9, 6.4, dyeDeep('aqua')) + circle(0, -10, 6, dyeLight('aqua'));
    case 'wizard':
      return ellipse(0, 1, 26, 6, dyeDeep('purple')) + ellipse(0, -1, 26, 5.4, DYE.purple) + soft('M-14 -3L4 -40Q10 -34 14 -3Z', DYE.purple, 5) + rect(-15, -8, 30, 6, 3, palette.gold) + soft(starPath(0, -20, 4.6), palette.gold, 1.6) + circle(8, -30, 1.8, palette.goldSoft);
    case 'pirate':
      return soft('M-26 2Q-22 -16 -8 -16Q0 -26 8 -16Q22 -16 26 2Q0 -10 -26 2Z', '#6f7bb0', 5) + stroke('M-26 2Q0 -10 26 2', palette.gold, 3) + soft('M0 -15.500C-9 -20 -6 -26 0 -22.500C6 -26 9 -20 0 -15.500Z', '#fffaf2', 1);
    default:
      return stroke('M-20 0Q0 -9 20 0', DYE.green, 5) + ([[-16, -2, 'pink'], [-6, -6, 'yellow'], [6, -6, 'aqua'], [16, -2, 'purple']] as const).map(([x, y, c]) => soft(starPath(x, y, 5), DYE[c], 2.2)).join('');
  }
}
export const hatSvg = (h: PuppetHat): string => svg('-34 -46 68 54', puppetHat(h));

/** How high each head sits: where a hat goes. */
const HAT_Y: Record<PuppetKind, number> = { bunny: 23, fox: 22, owl: 21, mouse: 21, lion: 17, dragon: 19, robot: 20, panda: 21 };

export function puppetMarkup(k: PuppetKind, gown: Fabric, hat: PuppetHat | null): string {
  const c = SKIN[k];
  const dress = 'M41 70Q50 76 59 70Q73 92 80 124Q80 131 73 131H27Q20 131 20 124Q27 92 41 70Z';
  const arm = (x: number, t: number): string => `<g transform="rotate(${t} ${x} 80)">${rect(x - 6.500, 76, 13, 30, 6.500, dyeDeep(gown.color))}${circle(x, 107, 7.5, c.main)}</g>`;
  return (
    rect(46, 124, 8, 27, 3, palette.woodShade) + rect(46, 124, 4.500, 27, 2, palette.wood) + arm(34, 34) + arm(66, -34) +
    path(dress, dyeDeep(gown.color), { transform: 'translate(0 3)' }) + cloth((fill) => path(dress, fill), gown, { scale: 1.15 }) +
    [28, 39, 50, 61, 72].map((x) => circle(x, 129.500, 5.4, dyeLight(gown.accent))).join('') +
    ellipse(50, 73, 14, 5, dyeLight(gown.accent)) + headOf(k) + (hat ? `<g transform="translate(50 ${HAT_Y[k]})">${puppetHat(hat)}</g>` : '')
  );
}
export const puppetSvg = (k: PuppetKind, gown: Fabric, hat: PuppetHat | null): string => svg(`0 0 ${PUPPET.w} ${PUPPET.h}`, puppetMarkup(k, gown, hat));

/* ---------- The theatre ---------- */

/** The inside of the stage, 300 x 150: the painted scenery. */
export const STAGE = { w: 300, h: 150 } as const;
export function sceneryMarkup(s: Scenery): string {
  const sky = (top: string, low: string): string => rect(0, 0, 300, 150, 0, low) + rect(0, 0, 300, 56, 0, top) + ellipse(150, 58, 190, 18, top);
  const tree = (x: number, y: number, k: number, c: string = palette.leaf, d: string = palette.leafShade): string => rect(x - 4 * k, y - 20 * k, 8 * k, 22 * k, 3 * k, palette.trunk) + circle(x, y - 34 * k, 20 * k, c) + path(crescent(x, y - 34 * k, 20 * k), d);
  switch (s) {
    case 'garden':
      return sky('#bfe3f6', '#dff2f5') + circle(248, 30, 16, '#ffe08a') + cloud(70, 34, 0.9) + path('M0 104Q70 78 150 100T300 96V150H0Z', '#bfe6b0') + path('M0 122Q90 104 170 120T300 116V150H0Z', '#a8d99a') + tree(36, 118, 1) + tree(268, 116, 0.86, palette.blossomTree, palette.blossomTreeShade) + [[92, 128, 'pink'], [118, 136, 'yellow'], [186, 130, 'purple'], [212, 138, 'pink']].map(([x, y, c]) => circle(x as number, y as number, 5, DYE[c as DyeColor]) + circle(x as number, y as number, 2, '#fffaf2')).join('');
    case 'moon':
      return sky('#6d6bb4', '#9a8bcb') + circle(232, 40, 24, '#fff3c4') + circle(242, 34, 20, '#6d6bb4') + [[40, 24], [84, 46], [128, 20], [176, 34], [20, 70], [276, 78], [150, 64]].map(([x, y], i) => sparkle(x, y, i % 2 ? 4 : 6, '#fff3c4')).join('') + path('M0 112Q80 92 150 108T300 100V150H0Z', '#7f79bd') + path('M0 130Q100 114 190 126T300 122V150H0Z', '#6a65a8') + circle(60, 122, 8, '#8f89ca') + circle(214, 116, 6, '#8f89ca');
    case 'sea':
      return sky('#bfe6f4', '#d9f2f4') + circle(60, 32, 15, '#ffe08a') + cloud(210, 36, 1) + rect(0, 84, 300, 66, 0, '#8ccfe8') + [96, 114, 132].map((y, i) => path(`M${-20 + i * 10} ${y}q15 -9 30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0V150H-20Z`, ['#a2dbef', '#7fc6e4', '#6ab6da'][i])).join('') + soft('M214 84H262L254 98H224Z', '#f4a391', 5) + rect(236, 42, 4, 42, 2, palette.woodShade) + path('M241 44Q264 58 262 78H241Z', '#fffaf2') + path('M235 50Q220 62 220 78H235Z', DYE.yellow);
    case 'castle':
      return sky('#d5c8f2', '#f7dfe9') + path('M0 118Q80 100 150 114T300 108V150H0Z', '#bfe0b4') + [[70, 60, 34], [112, 40, 40], [162, 60, 34]].map(([x, y, w]) => rect(x, y, w, 80, 4, '#f3eafc') + rect(x + w * 0.62, y, w * 0.38, 80, 3, '#dccdf0') + soft(`M${x - 3} ${y}L${x + w / 2} ${y - 28}L${x + w + 3} ${y}Z`, '#f4a9c4', 5) + rect(x + w / 2 - 5, y + 16, 10, 16, 5, '#b9a3e2')).join('') + path('M122 120V104A10 10 0 0 1 142 104V120Z', '#a98fd8') + tree(28, 126, 0.8) + tree(254, 124, 1) + cloud(236, 30, 0.8);
    case 'forest':
      return sky('#c4e8d5', '#e2f3d8') + [20, 72, 128, 190, 246, 288].map((x, i) => tree(x, 112 + (i % 2) * 5, 1.15 + (i % 3) * 0.16, i % 2 ? '#86cbb0' : '#79bf98', i % 2 ? '#67b096' : '#5fa984')).join('') + path('M0 118Q80 106 150 116T300 112V150H0Z', '#a5d797') + [[60, 134], [168, 130], [232, 138]].map(([x, y]) => rect(x - 3, y - 6, 6, 9, 3, '#fff3e2') + path(`M${x - 9} ${y - 5}A9 8 0 0 1 ${x + 9} ${y - 5}Z`, DYE.red) + circle(x - 3, y - 9, 1.6, '#ffffff') + circle(x + 3, y - 8, 1.4, '#ffffff')).join('');
    default:
      return sky('#c3dcf4', '#eaf3fb') + path('M0 108L56 56L96 92L150 40L210 96L250 66L300 104V150H0Z', '#d4daf4') + path('M130 60L150 40L172 62Q150 54 130 60Z', '#ffffff') + path('M0 116Q80 98 160 112T300 106V150H0Z', '#f7faff') + path('M0 132Q90 120 180 130T300 126V150H0Z', '#e4ecf9') + [[34, 122], [262, 120]].map(([x, y]) => [0, 1, 2].map((i) => soft(`M${x} ${y - 52 + i * 13}L${x + 9 + i * 4} ${y - 32 + i * 13}H${x - 9 - i * 4}Z`, '#8fd0c0', 4)).join('')).join('') + [[80, 20], [120, 74], [196, 28], [226, 84], [180, 70], [24, 46]].map(([x, y]) => circle(x, y, 2.8, '#ffffff')).join('');
  }
}
export const scenerySvg = (s: Scenery): string => svg('0 0 300 150', `<svg width="300" height="150" viewBox="0 0 300 150" overflow="hidden">${sceneryMarkup(s)}</svg>`);
/** The scenery as a painted board to pick, 120 x 74. */
export const boardSceneSvg = (s: Scenery): string => svg('0 0 120 74', rect(1, 4, 118, 70, 10, palette.woodShade) + rect(1, 1, 118, 69, 10, palette.wood) + `<svg x="7" y="7" width="106" height="57" viewBox="20 0 260 140" preserveAspectRatio="xMidYMid slice" overflow="hidden">${sceneryMarkup(s)}</svg>`);

/** A curtain, one half, w x h: folds in a cloth. */
export function curtainSvg(f: Fabric, w: number, h: number): string {
  const folds = Math.max(2, Math.round(w / 26));
  const step = w / folds;
  let hem = `M0 0H${w}V${h - 6}`;
  for (let i = folds; i > 0; i -= 1) hem += `Q${step * (i - 0.5)} ${h + 6} ${step * (i - 1)} ${h - 6}`;
  hem += 'Z';
  let shade = '';
  for (let i = 0; i < folds; i += 1) shade += rect(step * i + step * 0.66, 0, step * 0.3, h - 4, 3, '#4a4466', { opacity: 0.1 }) + rect(step * i + step * 0.18, 0, step * 0.16, h - 6, 3, '#ffffff', { opacity: 0.2 });
  return svg(`0 0 ${w} ${h}`, path(hem, dyeDeep(f.color), { transform: 'translate(0 2)' }) + cloth((fill) => path(hem, fill), f, { scale: 1.6 }) + shade);
}

/** The sign for the roof, about 40 across, round (0, 0). */
export function signMarkup(s: StageSign): string {
  const [c, d] = [palette.gold, palette.goldDeep];
  const both = (draw: (fill: string) => string): string => `<g transform="translate(0 3)">${draw(d)}</g>${draw(c)}`;
  switch (s) {
    case 'heart':
      return both((f) => path('M0 17C-27 -2 -20 -20 -9 -18.500C-4 -18 -1 -14 0 -10C1 -14 4 -18 9 -18.500C20 -20 27 -2 0 17Z', f === c ? DYE.pink : dyeDeep('pink')));
    case 'moon':
      return both((f) => path('M7 -19A19.500 19.500 0 1 0 19 8A16 16 0 0 1 7 -19Z', f));
    case 'crown':
      return both((f) => soft('M-17 14L-20 -10L-9 -1L0 -16L9 -1L20 -10L17 14Z', f, 6)) + circle(0, 7, 3.6, DYE.pink) + circle(-10, 8, 2.8, DYE.aqua) + circle(10, 8, 2.8, DYE.aqua);
    case 'flower': {
      let p = '';
      for (let i = 0; i < 6; i += 1) p += circle(12 * Math.cos((i * Math.PI) / 3), 12 * Math.sin((i * Math.PI) / 3), 8.5, DYE.purple);
      return p + circle(0, 0, 8, c);
    }
    default:
      return both((f) => soft(starPath(0, 1, 16), f, 7)) + ellipse(-5, -6, 4, 2.6, '#ffffff', { opacity: 0.6, transform: 'rotate(-28 -5 -6)' });
  }
}
export const signSvg = (s: StageSign): string => svg('-26 -26 52 54', signMarkup(s));

/** The front of the theatre round the stage: 380 x 236. The opening is x 40..340, y 58..208. */
export const THEATRE = { w: 380, h: 236, x: 40, y: 58 } as const;
export function theatreSvg(sign: StageSign, f: Fabric, bolts: number): string {
  const W = palette.wood;
  const D = palette.woodShade;
  const L = '#f0d2b4';
  const bolt = (x: number, y: number): string => circle(x, y + 1.5, 6, dyeDeep('silver')) + circle(x, y, 6, DYE.silver) + circle(x - 1.6, y - 1.8, 1.8, '#ffffff');
  // The valance hangs over the top of the opening.
  let scallops = '';
  for (let i = 0; i < 10; i += 1) scallops += `M${40 + i * 30} 54V70A15 13 0 0 0 ${70 + i * 30} 70V54Z`;
  return svg(
    `0 0 ${THEATRE.w} ${THEATRE.h}`,
    `<g transform="translate(0 3)">${cloth((fill) => path(scallops, fill), { ...f, texture: 'cotton' }, { scale: 1.4 })}</g>` + path(scallops, '#4a4466', { opacity: 0.08 }) +
      soft('M14 56L190 14L366 56Z', D, 12, { transform: 'translate(0 4)' }) + soft('M14 56L190 14L366 56Z', W, 12) + soft('M60 50L190 20L320 50Z', L, 6) +
      rect(12, 58, 30, 160, 8, D) + rect(12, 58, 24, 160, 8, W) + rect(17, 66, 5, 140, 2.500, L) + rect(338, 58, 30, 160, 8, D) + rect(338, 58, 24, 160, 8, W) + rect(343, 66, 5, 140, 2.500, L) +
      rect(2, 200, 376, 34, 10, D) + rect(2, 197, 376, 31, 10, W) + rect(12, 203, 356, 5, 2.500, L) + [70, 130, 190, 250, 310].map((x) => circle(x, 217, 4, palette.goldSoft)).join('') +
      bolt(24, 78) + bolt(350, 78) + (bolts > 2 ? bolt(24, 190) + bolt(350, 190) : '') + `<g transform="translate(190 36)">${signMarkup(sign)}</g>`,
  );
}

/** The beam of the theatre lying ready for its bolts, `w` x 44, with the sign's place in the middle when it wants nails. */
export const stageBeamSvg = (w: number): string =>
  svg(`0 0 ${w} 46`, shadow(w / 2, 44, w * 0.46, 3, 0.13) + rect(0, 7, w, 36, 12, palette.woodShade) + rect(0, 2, w, 36, 12, palette.wood) + rect(12, 7, w - 24, 5, 2.500, '#f0d2b4') + [0.14, 0.38, 0.62, 0.86].map((k) => circle(w * k, 30, 3, palette.goldSoft)).join(''));

/** A stage lamp with its screw hole below: 80 x 74, `on` once it is tight. */
export const stageLampSvg = (c: DyeColor, on: boolean): string =>
  svg('0 0 80 74', (on ? circle(40, 36, 37, DYE[c], { opacity: 0.25 }) + circle(40, 36, 29, DYE[c], { opacity: 0.3 }) : '') + path('M18 62Q14 34 40 34Q66 34 62 62Z', palette.slateDeep) + path('M18 59Q14 31 40 31Q66 31 62 59Z', palette.slate) + circle(40, 33, 20, on ? DYE[c] : '#d9d3e4') + ellipse(33, 25, 6, 4, '#ffffff', { opacity: 0.7, transform: 'rotate(-28 33 25)' }) + rect(10, 58, 60, 13, 6, palette.slateDeep) + rect(10, 55, 60, 12, 6, palette.slate));

/** The small theatre for the lawn: 340 x 226, standing on y = 216. */
export function theatreThingSvg(s: Scenery, sign: StageSign, curtain: Fabric, puppets: ReadonlyArray<{ kind: PuppetKind; hat: PuppetHat | null; gown: Fabric }>): string {
  const n = Math.max(1, puppets.length);
  const inside = `<svg x="54" y="62" width="232" height="118" viewBox="0 0 300 150" preserveAspectRatio="xMidYMid slice" overflow="hidden">${sceneryMarkup(s)}</svg>`;
  const folk = puppets.map((p, i) => `<g transform="translate(${170 + (i - (n - 1) / 2) * 92 - 44} 74) scale(0.88)">${puppetMarkup(p.kind, p.gown, p.hat)}</g>`).join('');
  const drape = (x: number, flip: boolean): string => `<g transform="translate(${x} 60)${flip ? ' scale(-1 1)' : ''}">${cloth((fill) => path('M0 0H48Q40 60 10 92L14 122H0Z', fill), { ...curtain, texture: 'cotton' }, { scale: 1.5 })}</g>`;
  return svg(
    '0 0 340 226',
    shadow(170, 216, 148, 7, 0.16) + inside + folk + drape(50, false) + drape(290, true) +
      soft('M32 62L170 26L308 62Z', palette.woodShade, 10, { transform: 'translate(0 4)' }) + soft('M32 62L170 26L308 62Z', palette.wood, 10) + rect(28, 62, 26, 150, 7, palette.woodShade) + rect(28, 62, 20, 150, 7, palette.wood) + rect(286, 62, 26, 150, 7, palette.woodShade) + rect(286, 62, 20, 150, 7, palette.wood) +
      rect(18, 176, 304, 40, 10, palette.woodShade) + rect(18, 173, 304, 37, 10, palette.wood) + rect(28, 180, 284, 6, 3, '#f0d2b4') + `<g transform="translate(170 40)">${signMarkup(sign)}</g>`,
  );
}

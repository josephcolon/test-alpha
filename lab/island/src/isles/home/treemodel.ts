/** The treehouse: one storey for home and one more for every isle that has begun to bloom, each in the manner of that isle. */
import type { IsleId } from '../types.ts';
import { PAL } from '../../render/palette.ts';
import { Builder } from '../../render/toy.ts';
import { shapeOf, type Shape } from './pool.ts';

const BARK = 0xb98a68, STEP = 2.75, FIRST = 2.95, LEAVES = [0x63bd76, 0x7bcf80, 0x9ce08f];

/** Middle of the deck of a storey, seen from the foot of the tree. */
export const deckAt = (i: number): { x: number; y: number } => ({ x: i === 0 ? 0 : i % 2 ? 0.75 : -0.75, y: FIRST + i * STEP });

function cabin(b: Builder, kind: IsleId, x: number, y: number): void {
  const f = 0.96, z = 0.1;
  const door = (c: number): Builder => b.box(0.7, 1.15, 0.12, 0.28, c, { at: [x - 0.45, y + 0.66, z + f] });
  const light = (dx: number, dy: number, r = 0.32): Builder => b.ball(r, 0xbfe6f7, { at: [x + dx, y + dy, z + f - 0.02], scale: [1, 1, 0.3], seg: 12, pat: 'glow', color2: 0xffcf74 });
  const gable = (c: number, w = 1.7): void => { for (const s of [-1, 1]) b.box(w, 0.2, 2.5, 0.08, c, { at: [x + s * 0.66, y + 2.05, z + 0.05], rot: [0, 0, -s * 0.6] }); };
  if (kind === 'home') { b.box(2.3, 1.7, 1.9, 0.16, 0xffe3c2, { at: [x, y + 0.9, z] }); gable(PAL.coral); door(0x8d6f86); light(0.55, 1.0); }
  if (kind === 'farm') {
    b.box(2.3, 1.7, 1.9, 0.12, 0xf0796c, { at: [x, y + 0.9, z] });
    gable(0xfff3dc);
    door(0xfff3dc);
    for (const s of [-1, 1]) b.box(0.1, 0.75, 0.06, 0.02, 0xf0796c, { at: [x - 0.45, y + 0.66, z + f + 0.07], rot: [0, 0, s * 0.62] });
    light(0.55, 1.0, 0.28);
    b.ball(0.4, 0xffd75e, { at: [x + 1.3, y + 0.3, z + 0.9], scale: [1, 0.8, 0.8], seg: 8, rings: 5 });
  }
  if (kind === 'seaside') {
    b.box(2.3, 1.7, 1.9, 0.3, 0xffffff, { at: [x, y + 0.9, z], pat: 'stripes', color2: 0x8fd0ee });
    b.box(2.6, 0.24, 2.3, 0.1, 0x5fb3dc, { at: [x, y + 1.84, z] });
    door(0x5fb3dc);
    b.ring(0.33, 0.09, PAL.coral, { at: [x + 0.55, y + 1.0, z + f + 0.02], seg: 14 });
    light(0.55, 1.0, 0.26);
    b.tube(0.05, 0.05, 1, PAL.woodDark, { at: [x + 0.7, y + 2.4, z], seg: 5 }).box(0.6, 0.36, 0.05, 0.02, PAL.coral, { at: [x + 1.0, y + 2.68, z] });
  }
  if (kind === 'snow') {
    b.ball(1.35, 0xf4f8ff, { at: [x, y + 0.35, z - 0.05], scale: [1, 1.25, 0.85], seg: 16, rings: 9 });
    b.tube(0.55, 0.55, 0.5, 0xdfeaf9, { at: [x - 0.35, y + 0.55, z + f - 0.05], rot: [Math.PI / 2, 0, 0], seg: 12 });
    b.ball(0.42, 0x8d9fd0, { at: [x - 0.35, y + 0.55, z + f + 0.16], scale: [1, 1, 0.2], seg: 10 });
    light(0.62, 1.05, 0.26);
    for (let i = 0; i < 5; i++) b.cone(0.07, 0.3, 0xd4ecff, { at: [x - 1 + i * 0.5, y - 0.2, 2.15 - Math.abs(i - 2) * 0.22], rot: [Math.PI, 0, 0], seg: 5 });
  }
  if (kind === 'city') {
    b.box(2.2, 1.8, 1.9, 0.12, 0x9fe0cd, { at: [x, y + 0.95, z] }).box(2.5, 0.22, 2.2, 0.08, 0xfff3dc, { at: [x, y + 1.9, z] });
    door(PAL.lilac);
    for (const [dx, dy] of [[0.3, 1.3], [0.8, 1.3], [0.3, 0.72], [0.8, 0.72]] as const) b.box(0.34, 0.4, 0.1, 0.06, 0xbfe6f7, { at: [x + dx, y + dy, z + f], pat: 'glow', color2: 0xffcf74 });
    for (let i = 0; i < 6; i++) b.box(0.4, 0.1, 0.6, 0.04, i % 2 ? PAL.cream : PAL.pink, { at: [x - 1 + i * 0.4, y + 1.72, z + f + 0.25], rot: [0.4, 0, 0] });
  }
}

export function treeModel(kinds: readonly IsleId[]): Builder {
  const b = new Builder(), n = kinds.length, top = FIRST + (n - 1) * STEP;
  b.lathe([[1.25, 0], [0.85, 0.5], [0.7, 1.6], [0.8, 3], [0.55, top + 0.4], [0.3, top + 2.6]], BARK, { seg: 12, at: [0, 0, -0.4] });
  kinds.forEach((k, i) => {
    const { x, y } = deckAt(i);
    b.tube(2.35, 2.2, 0.22, PAL.wood, { at: [x, y, 0.75], seg: 18 }).tube(2.42, 2.42, 0.08, PAL.woodDark, { at: [x, y - 0.12, 0.75], seg: 18 });
    // A low rail with a gap in front, where one climbs up and slides down.
    for (let j = 0; j < 9; j++) {
      const a = (j / 8 - 0.5) * Math.PI * 1.15 + (j < 4 ? -0.35 : j > 4 ? 0.35 : 0);
      if (j === 4) continue;
      b.tube(0.055, 0.055, 0.42, PAL.cream, { at: [x + Math.sin(a) * 2.2, y + 0.36, 0.75 + Math.cos(a) * 2.2], seg: 5 });
      if (j % 4 !== 3) { const c = a + 0.23; b.tube(0.045, 0.045, 0.85, PAL.cream, { at: [x + Math.sin(c) * 2.17, y + 0.6, 0.75 + Math.cos(c) * 2.17], rot: [0, c, Math.PI / 2], seg: 5 }); }
    }
    cabin(b, k, x, y + 0.1);
    const s = i % 2 ? -1 : 1;
    b.ball(1.35, LEAVES[i % 3]!, { at: [x - s * 2.1, y + 1.5, -1.3], seg: 12, rings: 8 }).ball(1.1, LEAVES[(i + 1) % 3]!, { at: [x + s * 2.0, y + 2.0, -1.5], seg: 11, rings: 7 });
    // The ladder to the next storey.
    if (i + 1 < n) {
      const q = deckAt(i + 1), lx = (x + q.x) / 2 + s * 1.5;
      for (const e of [-1, 1]) b.tube(0.055, 0.055, STEP, PAL.woodDark, { at: [lx + e * 0.26, y + STEP / 2, 0.25], rot: [0.06, 0, 0], seg: 5 });
      for (let j = 0; j < 5; j++) b.tube(0.045, 0.045, 0.46, PAL.wood, { at: [lx, y + 0.45 + j * 0.5, 0.3], rot: [0, 0, Math.PI / 2], seg: 5 });
    }
  });
  for (const [x, y, z, r, c] of [[0, 3.6, -0.9, 1.6, 2], [-1.3, 2.9, -1.4, 1.3, 1], [1.4, 3.0, -1.4, 1.3, 0]] as const) b.ball(r, LEAVES[c]!, { at: [x, top + y, z], seg: 13, rings: 8 });
  for (const s of [-1, 1]) b.tube(0.07, 0.07, 3.1, PAL.woodDark, { at: [-0.45 + s * 0.38, 1.5, 3.0], rot: [-0.12, 0, 0], seg: 6 });
  for (let i = 0; i < 6; i++) b.tube(0.055, 0.055, 0.7, PAL.wood, { at: [-0.45, 0.35 + i * 0.5, 3.14 - i * 0.06], rot: [0, 0, Math.PI / 2], seg: 6 });
  return b;
}

/** What can stand on a deck. */
export function furniture(): Shape[] {
  const list: ((b: Builder) => void)[] = [
    // A lamp that shines at dusk.
    (b) => { b.tube(0.07, 0.07, 1.3, PAL.woodDark, { at: [0, 0.65, 0], seg: 6 }).tube(0.32, 0.36, 0.1, PAL.woodDark, { at: [0, 0.05, 0], seg: 10 }).ball(0.42, 0xffe9b0, { at: [0, 1.5, 0], scale: [1, 0.85, 1], seg: 12, pat: 'glow', color2: 0xffb84d }); },
    // A big soft cushion with a teddy.
    (b) => {
      b.ball(0.62, PAL.pink, { at: [0, 0.2, 0], scale: [1, 0.42, 1], seg: 12, pat: 'dots', color2: 0xfff1f6 });
      b.ball(0.24, 0xd9a878, { at: [0, 0.62, 0], scale: [1, 1.1, 0.9], seg: 9 }).ball(0.22, 0xd9a878, { at: [0, 1.0, 0.03], seg: 9 }).ball(0.1, 0xfff1dc, { at: [0, 0.95, 0.21], seg: 6 });
      for (const s of [-1, 1]) b.ball(0.09, 0xd9a878, { at: [s * 0.17, 1.18, 0], seg: 6 }).ball(0.11, 0xd9a878, { at: [s * 0.24, 0.5, 0.18], seg: 6 }).ball(0.03, PAL.ink, { at: [s * 0.08, 1.04, 0.22], seg: 5 });
    },
    // Plants in a pot.
    (b) => { b.tube(0.42, 0.3, 0.5, PAL.coral, { at: [0, 0.25, 0], seg: 12 }).ball(0.42, 0x7bcf80, { at: [0, 0.8, 0], seg: 10 }); for (let i = 0; i < 6; i++) b.ball(0.13, [PAL.sun, 0xffffff, PAL.pink][i % 3]!, { at: [Math.sin(i * 1.05) * 0.34, 0.85 + (i % 2) * 0.2, Math.cos(i * 1.05) * 0.34], seg: 6, rings: 4 }); },
    // A telescope.
    (b) => { for (let i = 0; i < 3; i++) b.pill(0.045, 0.95, PAL.woodDark, { at: [Math.sin(i * 2.1) * 0.22, 0.5, Math.cos(i * 2.1) * 0.22], rot: [-Math.cos(i * 2.1) * 0.4, 0, Math.sin(i * 2.1) * 0.4], seg: 5 }); b.tube(0.15, 0.2, 0.9, 0x7cc3ea, { at: [0, 1.15, 0.05], rot: [1.15, 0, 0], seg: 10 }).tube(0.22, 0.22, 0.12, PAL.sun, { at: [0, 1.34, 0.47], rot: [1.15, 0, 0], seg: 10 }); },
    // A drum with a flag.
    (b) => { b.tube(0.42, 0.42, 0.55, PAL.sun, { at: [0, 0.3, 0], seg: 14, pat: 'stripes', color2: PAL.coral }).tube(0.46, 0.46, 0.08, PAL.cream, { at: [0, 0.6, 0], seg: 14 }); for (const s of [-1, 1]) b.pill(0.04, 0.5, PAL.wood, { at: [s * 0.12, 0.7, 0], rot: [1.3, s * 0.4, 0], seg: 5 }).ball(0.08, PAL.cream, { at: [s * 0.02, 0.76, 0.3], seg: 6 }); },
  ];
  return list.map((f) => { const b = new Builder(); f(b); return shapeOf(b.build()); });
}

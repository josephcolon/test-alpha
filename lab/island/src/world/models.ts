/** Buildings and boats that every isle may use. Parts have names, so a child can paint them one by one. */
import { ExtrudeGeometry, Shape, SphereGeometry, type BufferGeometry } from 'three';
import { PAL } from '../render/palette.ts';
import { Builder, type Model } from '../render/toy.ts';

export function house(wall: number, roof: number, door: number, kind: number): Model {
  const b = new Builder(), w = 3.1, h = 1.75, g = 1.15, d = 2.5, s = new Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(0, h + g); s.lineTo(-w / 2, h); s.closePath();
  const ex = new ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 1, curveSegments: 1 }); ex.translate(0, 0, -d / 2);
  b.part('walls').add(ex, wall, { at: [0, 0.1, 0] });
  b.part('base').box(w + 0.45, 0.34, d + 0.5, 0.14, PAL.cream, { at: [0, 0.1, 0] });
  const a = Math.atan2(g, w / 2), len = Math.hypot(g, w / 2) + 0.62;
  b.part('roof'); for (const k of [-1, 1]) b.box(len, 0.26, d + 0.85, 0.12, roof, { at: [k * (w / 4 + 0.13), h + g / 2 + 0.2, 0], rot: [0, 0, -k * a] });
  for (const k of [-1, 1]) for (const u of [0.32, 0.7]) b.box(0.2, 0.1, d + 0.87, 0.045, roof, { at: [k * (w / 2 + 0.26) * u, h + g - (g + 0.2) * u + 0.385, 0], rot: [0, 0, -k * a] });
  b.pill(0.17, d + 0.5, roof, { at: [0, h + g + 0.3, 0], rot: [Math.PI / 2, 0, 0], seg: 7 });
  b.box(0.46, 0.95, 0.46, 0.1, PAL.cream, { at: [-0.85, h + g * 0.95, -0.5] }).box(0.6, 0.18, 0.6, 0.08, roof, { at: [-0.85, h + g * 0.95 + 0.5, -0.5] });
  const f = d / 2 + 0.13;
  b.part('door').box(0.82, 1.28, 0.16, 0.36, PAL.cream, { at: [kind === 1 ? -0.75 : 0, 0.86, f] }).box(0.62, 1.1, 0.2, 0.28, door, { at: [kind === 1 ? -0.75 : 0, 0.82, f + 0.03] }).ball(0.055, PAL.sun, { at: [(kind === 1 ? -0.75 : 0) + 0.19, 0.84, f + 0.15], seg: 8 });
  b.part('windows'); const win = kind === 1 ? [0.6] : [-1.02, 1.02];
  for (const x of win) { const ww = kind === 1 ? 1.15 : 0.62; b.box(ww + 0.18, 0.8, 0.14, 0.12, PAL.cream, { at: [x, 1.12, f] }).box(ww, 0.62, 0.18, 0.09, 0xbfe6f7, { at: [x, 1.12, f + 0.01], pat: 'glow', color2: 0xffcf74 }).box(ww + 0.26, 0.2, 0.3, 0.08, PAL.woodDark, { at: [x, 0.66, f + 0.12] }); for (let i = -1; i <= 1; i++) b.ball(0.11, [0xff9fc4, 0xffd35c, 0xffffff][i + 1]!, { at: [x + i * ww * 0.3, 0.8, f + 0.16], seg: 6, rings: 4 }); }
  b.tube(0.28, 0.28, 0.12, PAL.cream, { at: [0, h + 0.38, f - 0.01], rot: [Math.PI / 2, 0, 0], seg: 18 }).tube(0.2, 0.2, 0.16, 0xbfe6f7, { at: [0, h + 0.38, f], rot: [Math.PI / 2, 0, 0], seg: 18, pat: 'glow', color2: 0xffcf74 });
  if (kind === 1) { b.part('awning'); for (let i = 0; i < 5; i++) b.box(0.3, 0.12, 0.74, 0.05, i % 2 ? PAL.cream : door, { at: [0.0 + i * 0.3, 1.72, f + 0.3], rot: [0.5, 0, 0] }); }
  for (const x of [-w / 2 - 0.12, w / 2 + 0.12]) b.box(0.42, 0.42, 1.1, 0.1, PAL.cream, { at: [x, 1.05, 0] }).box(0.46, 0.5, 0.72, 0.1, 0xbfe6f7, { at: [x * 0.995, 1.12, 0], pat: 'glow', color2: 0xffcf74 });
  return b.build();
}
export function lighthouse(): Model {
  const b = new Builder(), r = (y: number): number => 1.55 - 0.115 * y, cols = [0xff8a7a, 0xfff6e4, 0xff8a7a, 0xfff6e4, 0xff8a7a];
  b.part('base').tube(1.95, 2.15, 0.5, PAL.stone, { at: [0, 0.15, 0], seg: 24 });
  cols.forEach((c, i) => { const y = 0.38 + i * 1.12; b.part('band' + (i + 1)).tube(r(y + 1.12), r(y), 1.125, c, { at: [0, y + 0.56, 0], seg: 26 }); });
  const t = 0.38 + 5.6;
  b.part('balcony').tube(1.32, 1.12, 0.24, PAL.cream, { at: [0, t + 0.1, 0], seg: 24 }).ring(1.24, 0.05, PAL.cream, { at: [0, t + 0.62, 0], rot: [Math.PI / 2, 0, 0], seg: 28 });
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; b.tube(0.035, 0.035, 0.42, PAL.cream, { at: [Math.cos(a) * 1.24, t + 0.42, Math.sin(a) * 1.24], seg: 6 }); }
  b.part('lamp').tube(0.66, 0.66, 0.92, 0xd9f1fb, { at: [0, t + 0.66, 0], seg: 18, pat: 'glow', color2: 0xffd86e });
  b.part('dome').ball(0.86, 0xff8a7a, { at: [0, t + 1.1, 0], scale: [1, 0.72, 1], seg: 20 }).ball(0.16, PAL.sun, { at: [0, t + 1.78, 0], seg: 10 });
  b.part('door').box(0.98, 1.5, 0.3, 0.4, PAL.cream, { at: [0, 1.1, 1.42], rot: [-0.1, 0, 0], seg: 3 }).box(0.74, 1.28, 0.36, 0.32, PAL.sky, { at: [0, 1.04, 1.45], rot: [-0.1, 0, 0], seg: 3 });
  for (const y of [2.6, 4.2]) b.ball(0.24, PAL.cream, { at: [0, y, r(y) + 0.0], scale: [1, 1.2, 0.5], seg: 12 }).ball(0.18, 0xbfe6f7, { at: [0, y, r(y) + 0.07], scale: [1, 1.2, 0.45], seg: 12, pat: 'glow', color2: 0xffcf74 });
  return b.build();
}
function hull(): BufferGeometry { const g = new SphereGeometry(1, 20, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2); return g; }
export function boat(color: number, sail: number | null): Model {
  const b = new Builder();
  b.part('hull').add(hull(), color, { at: [0, 0.42, 0], scale: [0.92, 0.82, 1.7] });
  b.part('rim').ring(1, 0.09, PAL.cream, { at: [0, 0.43, 0], rot: [Math.PI / 2, 0, 0], scale: [0.92, 1.7, 1.2], seg: 26 });
  b.part('deck').tube(0.88, 0.8, 0.1, PAL.wood, { at: [0, 0.3, 0], scale: [1, 1, 1.86], seg: 20 }).box(1.3, 0.12, 0.34, 0.05, PAL.woodDark, { at: [0, 0.45, -0.55] });
  b.eye(0.15, [-0.42, 0.24, 1.44], { rot: [0, -0.45, 0] }).eye(0.15, [0.42, 0.24, 1.44], { rot: [0, 0.45, 0] });
  if (sail !== null) {
    b.part('mast').tube(0.06, 0.08, 2.9, PAL.woodDark, { at: [0, 1.75, 0.2], seg: 8 }).ball(0.11, PAL.sun, { at: [0, 3.25, 0.2], seg: 8 });
    const s = new Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.8, 0.5, 1.45, 0.1); s.quadraticCurveTo(0.9, 1.2, 0, 2.2); s.closePath();
    const g = new ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1, curveSegments: 6 }); g.rotateY(Math.PI / 2);
    b.part('sail').add(g, sail, { at: [-0.03, 0.85, 0.1], pat: 'stripes', color2: PAL.cream });
  }
  return b.build();
}
export const lamp = (): Model => new Builder().tube(0.06, 0.09, 1.9, 0x8a80a8, { at: [0, 0.95, 0], seg: 6 }).tube(0.16, 0.22, 0.2, 0x8a80a8, { at: [0, 0.08, 0], seg: 8 }).ball(0.24, 0xfff1cf, { at: [0, 2.04, 0], seg: 10, rings: 6, pat: 'glow', color2: 0xffcf6b }).cone(0.3, 0.2, 0x8a80a8, { at: [0, 2.3, 0], seg: 10 }).build();
export function pier(b: Builder, x0: number, x1: number, z: number, y: number): void {
  const n = Math.round(Math.abs(x1 - x0) / 0.62);
  for (let i = 0; i < n; i++) b.box(0.54, 0.16, 2.9, 0.06, i % 3 ? PAL.wood : 0xeac596, { at: [x0 + ((x1 - x0) * (i + 0.5)) / n, y - 0.08, z + (i % 2 ? 0.05 : -0.04)] });
  for (let i = 0; i <= 4; i++) for (const s of [-1, 1]) { const x = x0 + ((x1 - x0) * i) / 4; b.tube(0.15, 0.17, 3.4, PAL.woodDark, { at: [x, y - 1.2, z + s * 1.45], seg: 8 }).ball(0.19, PAL.cream, { at: [x, y + 0.52, z + s * 1.45], seg: 8 }); }
}


/** A windmill: the tower, and its sails as a model of their own (put them at 0, 3.72, 1.5 of the tower and turn them round z). */
export function millTower(): Model {
  const b = new Builder(), w = 0xfff1dc;
  b.part('foot').tube(1.5, 1.62, 0.46, PAL.stone, { at: [0, 0.16, 0], seg: 18 });
  b.part('tower').lathe([[1.36, 0.3], [1.16, 1.5], [1.02, 2.5], [0.92, 3.6], [0, 3.7]], w, { seg: 18 });
  b.part('belt').tube(1.2, 1.24, 0.26, 0xffb95e, { at: [0, 1.62, 0], seg: 18 });
  b.part('cap').lathe([[1.16, 3.48], [1.12, 3.66], [0.96, 4.1], [0.55, 4.55], [0, 4.72]], 0x7cc3ea, { seg: 18 }).ball(0.14, PAL.sun, { at: [0, 4.8, 0], seg: 8 });
  b.part('door').box(0.86, 1.3, 0.3, 0.3, PAL.cream, { at: [0, 0.98, 1.2], rot: [-0.13, 0, 0] }).box(0.62, 1.08, 0.36, 0.24, 0xff9fc4, { at: [0, 0.94, 1.22], rot: [-0.13, 0, 0] });
  for (const [a, y, r] of [[0, 2.55, 1.0], [0.95, 2.2, 1.05], [-0.95, 2.2, 1.05]] as const) b.ball(0.27, PAL.cream, { at: [Math.sin(a) * r, y, Math.cos(a) * r], rot: [0, a, 0], scale: [1, 1.15, 0.4], seg: 12, rings: 6 }).ball(0.2, 0xbfe6f7, { at: [Math.sin(a) * (r + 0.05), y, Math.cos(a) * (r + 0.05)], rot: [0, a, 0], scale: [1, 1.15, 0.4], seg: 12, rings: 6, pat: 'glow', color2: 0xffcf74 });
  b.part('axle').tube(0.13, 0.13, 0.9, PAL.woodDark, { at: [0, 3.72, 1.05], rot: [Math.PI / 2, 0, 0], seg: 8 });
  return b.build();
}
export function millSails(): Model {
  const b = new Builder(), cols = [0xff8d7c, 0xffd05e, 0x7fd6a8, 0xc3a6f5];
  b.part('hub').ball(0.24, PAL.sun, { seg: 10, rings: 7 });
  for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2, s = Math.sin(a), c = Math.cos(a); b.part('spar' + i).box(0.1, 2.3, 0.1, 0.04, PAL.woodDark, { at: [-s * 1.15, c * 1.15, 0], rot: [0, 0, a] }); b.part('sail' + i).box(0.66, 1.62, 0.09, 0.05, cols[i]!, { at: [-s * 1.46 + c * 0.3, c * 1.46 + s * 0.3, 0.02], rot: [0, -0.16, a] }); }
  return b.build();
}

/** Plants, shells and other small models. Light on triangles: many of them are on screen at once. */
import { BufferAttribute, BufferGeometry } from 'three';
import { Builder, type Model } from '../render/toy.ts';

/** Warm light on top, cool shade below, painted into the vertices: roundness for free. */
export function sunlit(m: Model, lo: number, hi: number, from = 0): Model {
  const g = m.geometry, P = g.getAttribute('position'), N = g.getAttribute('normal'), C = (g.getAttribute('color') as BufferAttribute).array as Float32Array;
  for (let i = from; i < P.count; i++) {
    const k = Math.min(1, Math.max(0, ((P.getY(i) - lo) / (hi - lo)) * 0.55 + (N.getY(i) * 0.5 + 0.5) * 0.5));
    C[i * 3] = Math.min(1, C[i * 3]! * (0.6 + 0.62 * k)); C[i * 3 + 1] = Math.min(1, C[i * 3 + 1]! * (0.74 + 0.36 * k)); C[i * 3 + 2] = Math.min(1, C[i * 3 + 2]! * (0.88 + 0.08 * k));
  }
  return m;
}
/** A surface from a list of triangles, flat or with given normals. */
function raw(pos: number[], idx: number[], nor?: number[]): BufferGeometry {
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx);
  if (nor) g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); else g.computeVertexNormals(); return g;
}
export const leafy = (dark: number, mid: number, light: number): Model => { const b = new Builder(); b.tube(0.15, 0.3, 1.3, 0xb98a68, { at: [0, 0.55, 0], seg: 7 }); b.ball(0.95, mid, { at: [0, 1.85, 0], seg: 11, rings: 7, scale: [1, 0.9, 1] }).ball(0.62, dark, { at: [0.56, 1.42, 0.24], seg: 8, rings: 5 }).ball(0.6, dark, { at: [-0.54, 1.5, -0.08], seg: 8, rings: 5 }).ball(0.5, dark, { at: [-0.12, 1.36, 0.5], seg: 7, rings: 5 }).ball(0.56, light, { at: [-0.16, 2.42, 0.12], seg: 8, rings: 5 }); return sunlit(b.build(), 0.9, 2.9, 32); };
export const pine = (dark = 0x55b98c, mid = 0x62c595, light = 0x7ad3a4): Model => { const b = new Builder(); b.tube(0.14, 0.22, 0.8, 0xa87c62, { at: [0, 0.35, 0], seg: 7 }); [[1.05, 1.25, 1.2, dark], [0.84, 1.15, 1.95, mid], [0.6, 1.05, 2.65, light]].forEach((c) => b.lathe([[0, -0.4 * c[1]!], [c[0]! * 0.86, -0.46 * c[1]!], [c[0]!, -0.34 * c[1]!], [c[0]! * 0.6, 0.02], [0.13, 0.46 * c[1]!], [0, 0.5 * c[1]!]], c[3]!, { at: [0, c[2]!, 0], seg: 11 })); return sunlit(b.build(), 0.4, 3.4, 30); };
/** A palm leaf: arched, folded along its rib, with soft cuts along the edge. */
function frond(len: number, wide: number, droop: number): BufferGeometry {
  const P: number[] = [], I: number[] = [], S = 5;
  for (let i = 0; i <= S; i++) { const t = i / S, x = len * t * (1 - 0.16 * t * droop), y = 0.42 * Math.sin(t * 2) - droop * t * t, w = wide * Math.sin(Math.PI * Math.min(0.97, 0.1 + 0.88 * t) ** 0.85) * (i % 2 ? 1 : 0.7); P.push(x, y, 0, x + 0.05, y - w * 0.42, w, x + 0.05, y - w * 0.42, -w); }
  for (let i = 0; i < S; i++) { const a = i * 3, n = a + 3; I.push(a, a + 1, n + 1, a, n + 1, n, a, n, n + 2, a, n + 2, a + 2); }
  const n = P.length / 3, m = I.length; for (let i = 0; i < n * 3; i += 3) P.push(P[i]!, P[i + 1]! - 0.035, P[i + 2]!); for (let i = 0; i < m; i += 3) I.push(I[i]! + n, I[i + 2]! + n, I[i + 1]! + n);
  return raw(P, I);
}
export const palm = (): Model => {
  const b = new Builder(); let x = 0, y = 0; for (let i = 0; i < 6; i++) { b.tube(0.17 - i * 0.008, 0.2 - i * 0.012, 0.5, i % 2 ? 0xdcb184 : 0xcb9c6e, { at: [x, y + 0.22, 0], rot: [0, 0, -0.06 * i], seg: 6 }); x += 0.03 * i; y += 0.43; }
  const from = 6 * 26; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + (i % 2) * 0.12; b.add(frond(i % 2 ? 1.75 : 1.95, 0.36, i % 2 ? 0.75 : 1.15), i % 2 ? 0x86d68a : 0x62c47e, { at: [x, y + (i % 2 ? 0.14 : 0.04), 0], rot: [0, -a, 0] }); }
  for (let i = 0; i < 3; i++) b.ball(0.16, 0xb98a5e, { at: [x + Math.cos(i * 2.1 + 0.8) * 0.21, y - 0.06, Math.sin(i * 2.1 + 0.8) * 0.21], seg: 7 });
  return sunlit(b.build(), 1.4, 3.1, from);
};
/** Five round petals in one low shell, lifted at the rim. */
function petals(r: number): BufferGeometry {
  const P = [0, 0, 0], N = [0, 1, 0], I: number[] = [], per = 4, n = per * 5;
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, k = [0.62, 0.95, 1, 0.95][i % per]!; P.push(Math.cos(a) * r * k, i % per ? 0.045 : -0.02, Math.sin(a) * r * k); N.push(-Math.cos(a) * 0.35, 0.93, -Math.sin(a) * 0.35); I.push(0, 1 + ((i + 1) % n), 1 + i); }
  return raw(P, I, N);
}
const FIX = 'fixed' as const;
export const flower = (): Model => new Builder().cone(0.045, 0.4, 0x6fbf74, { at: [0, 0.18, 0], seg: 4, pat: FIX }).ball(0.12, 0x7fcf7a, { at: [0.12, 0.12, 0], scale: [1.2, 0.35, 0.6], seg: 4, rings: 2, pat: FIX }).add(petals(0.26), 0xffffff, { at: [0, 0.38, 0.02], rot: [0.32, 0, 0] }).ball(0.095, 0xffd65c, { at: [0, 0.41, 0.035], scale: [1, 0.75, 1], seg: 6, rings: 3, pat: FIX }).build();
export const tuft = (color = 0x9ddc82): Model => { const P: number[] = [], N: number[] = [], I: number[] = []; for (const [x, z, h, lean, w] of [[0, 0, 0.5, 0.04, 0.07], [0.09, 0.05, 0.38, 0.2, 0.06], [-0.09, 0.03, 0.42, -0.19, 0.06], [0.03, 0.1, 0.3, 0.07, 0.055], [-0.05, 0.09, 0.27, -0.09, 0.05]] as const) { const n = P.length / 3; P.push(x - w, -0.03, z, x + w, -0.03, z, x + lean * 0.4 + w * 0.7, h * 0.55, z + 0.02, x + lean * 0.4 - w * 0.7, h * 0.55, z + 0.02, x + lean, h, z + 0.05); for (let k = 0; k < 5; k++) N.push(0, 0.95, 0.3); I.push(n, n + 1, n + 2, n, n + 2, n + 3, n + 3, n + 2, n + 4); } const b = new Builder().add(raw(P, I, N), color); return sunlit(b.build(), -0.5, 0.42); };
export const bush = (dark = 0x6cc47f, mid = 0x7ed088, light = 0x94df92): Model => sunlit(new Builder().ball(0.5, mid, { at: [0, 0.32, 0], seg: 9, rings: 5, scale: [1.1, 0.85, 1] }).ball(0.36, light, { at: [0.36, 0.26, 0.16], seg: 7, rings: 4 }).ball(0.34, dark, { at: [-0.38, 0.24, 0.06], seg: 7, rings: 4 }).build(), -0.1, 0.75);
export const rock = (): Model => sunlit(new Builder().ball(0.6, 0xe2d9e6, { at: [0, 0.18, 0], scale: [1.1, 0.72, 0.9], seg: 9 }).ball(0.36, 0xd3c8dc, { at: [0.52, 0.1, 0.2], scale: [1, 0.75, 1], seg: 8 }).build(), -0.2, 0.6);
export const starfish = (): Model => {
  const P = [0, 0.1, 0], I: number[] = [], n = 20; for (let i = 0; i < n; i++) { const a = ((Math.floor(i / 4) + [-0.13, 0, 0.13, 0.5][i % 4]!) * Math.PI * 2) / 5, k = [0.26, 0.31, 0.26, 0.13][i % 4]!; P.push(Math.cos(a) * k, 0.02, Math.sin(a) * k); I.push(0, 1 + ((i + 1) % n), 1 + i); }
  for (let i = 0; i < n; i++) { P.push(P[3 + i * 3]! * 1.06, -0.05, P[5 + i * 3]! * 1.06); I.push(1 + i, 1 + ((i + 1) % n), n + 1 + i, 1 + ((i + 1) % n), n + 1 + ((i + 1) % n), n + 1 + i); }
  return new Builder().add(raw(P, I), 0xffffff).build();
};
/** A little scallop, ribs in two tones. */
export const shell = (): Model => {
  const b = new Builder(), n = 7; for (let i = 0; i < n; i++) { const a = -1.15 + (i / n) * 2.3, e = a + 2.3 / n, m = (a + e) / 2, r = 0.24; b.add(raw([0, 0.03, 0.1, Math.sin(a) * r, 0.02, 0.1 - Math.cos(a) * r, Math.sin(m) * r * 1.08, 0.075, 0.1 - Math.cos(m) * r * 1.08, Math.sin(e) * r, 0.02, 0.1 - Math.cos(e) * r, Math.sin(m) * r * 0.55, 0.13, 0.1 - Math.cos(m) * r * 0.55], [0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4].reverse()), i % 2 ? 0xffffff : 0xffdfe6); }
  return b.ball(0.06, 0xffffff, { at: [0, 0.03, 0.11], scale: [1.7, 0.6, 0.7], seg: 6, rings: 3 }).build();
};
/** Simple stand-ins that throw the shadows of all trees, bushes and lamps in one go. */
export function plantShade(b: Builder, kind: 'leafy' | 'pine' | 'palm' | 'bush' | 'lamp', x: number, y: number, z: number, yaw: number, s: number): void {
  const at = (px: number, py: number, pz = 0): readonly [number, number, number] => [x + (px * Math.cos(yaw) + pz * Math.sin(yaw)) * s, y + py * s, z + (pz * Math.cos(yaw) - px * Math.sin(yaw)) * s];
  if (kind === 'leafy') b.tube(0.15 * s, 0.3 * s, 1.3 * s, 0, { at: at(0, 0.55), seg: 4 }).ball(0.95 * s, 0, { at: at(0, 1.85), seg: 8, rings: 5 }).ball(0.6 * s, 0, { at: at(0.56, 1.42, 0.24), seg: 5, rings: 3 }).ball(0.6 * s, 0, { at: at(-0.54, 1.5, -0.08), seg: 5, rings: 3 }).ball(0.54 * s, 0, { at: at(-0.16, 2.42, 0.12), seg: 5, rings: 3 });
  else if (kind === 'pine') { for (const [r, h, py] of [[1.05, 1.25, 1.2], [0.84, 1.15, 1.95], [0.6, 1.05, 2.65]] as const) b.cone(r * s, h * s, 0, { at: at(0, py), seg: 7 }); }
  else if (kind === 'palm') { b.tube(0.15 * s, 0.2 * s, 2.7 * s, 0, { at: at(0.2, 1.3), rot: [0, yaw, -0.15], seg: 4 }); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + (i % 2) * 0.12; b.add(frond(i % 2 ? 1.75 : 1.95, 0.36, i % 2 ? 0.75 : 1.15), 0, { at: at(0.45, i % 2 ? 2.72 : 2.62), rot: [0, yaw - a, 0], scale: s }); } }
  else if (kind === 'bush') b.ball(0.46 * s, 0, { at: at(0, 0.32), scale: [1.6, 0.85, 1], seg: 6, rings: 3 });
  else b.tube(0.06, 0.09, 1.9, 0, { at: at(0, 0.95), seg: 4 }).ball(0.27, 0, { at: at(0, 2.12), seg: 6, rings: 4 });
}

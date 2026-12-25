/** The two heroes, built from rounded pieces. Forward is +z, feet at y = 0. */
import { BufferAttribute, BufferGeometry, Group, LatheGeometry, Mesh, Object3D, TorusGeometry, Vector2, type InstancedMesh } from 'three';
import { PAL } from '../render/palette.ts';
import { Builder, instances, shadeMesh, toyMat, type Model } from '../render/toy.ts';

/** A model split in moving groups. `skins` are the meshes painting may recolour. */
export interface Rig {
  root: Group;
  /** Everything above the ground contact: bobs, leans and squashes. */
  body: Group;
  parts: Record<string, Object3D>;
  /** Empty anchors for hats, capes, loads and carried things. */
  slots: Record<string, Object3D>;
  skins: { id: string; mesh: Mesh; model: Model }[];
  /** Four wheels or four legs, drawn together: call after moving their parts. */
  sync(): void;
}
/** Four equal limbs as one draw call. The parts are empty holders; `sync` copies them over. */
const limbs = (rig: Rig, model: Model, parent: Object3D, at: readonly (readonly [string, number, number, number])[]): InstancedMesh => {
  const m = instances(model, 4, toyMat, false); m.count = 4; parent.add(m);
  const holders = at.map(([n, x, y, z]) => { const o = new Object3D(); o.position.set(x, y, z); o.rotation.order = 'YXZ'; o.matrixAutoUpdate = false; rig.parts[n] = o; return o; });
  rig.sync = () => { for (let i = 0; i < 4; i++) { const o = holders[i]!; o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.instanceMatrix.needsUpdate = true; };
  rig.sync(); return m;
};
const piece = (rig: Rig, name: string, b: Builder, parent: Object3D, at: readonly [number, number, number], o: { shadow?: boolean; skin?: boolean } = {}): Mesh => {
  const model = b.build(), m = new Mesh(model.geometry, toyMat);
  m.position.set(at[0], at[1], at[2]); m.castShadow = o.shadow ?? false; m.receiveShadow = true; m.name = name;
  parent.add(m); rig.parts[name] = m; if (o.skin !== false) rig.skins.push({ id: name, mesh: m, model });
  return m;
};
const slot = (rig: Rig, name: string, parent: Object3D, at: readonly [number, number, number]): Group => {
  const g = new Group(); g.position.set(at[0], at[1], at[2]); parent.add(g); rig.slots[name] = g; return g;
};
const newRig = (): Rig => { const root = new Group(), body = new Group(); root.add(body); return { root, body, parts: {}, slots: {}, skins: [], sync() {} }; };

export function truckRig(): Rig {
  const r = newRig(), P = PAL, S = 1;
  const b = new Builder();
  b.part('frame').box(1.34, 0.34, 2.75, 0.14, 0x6f6888, { at: [0, 0.62, 0] });
  for (const z of [0.86, -0.86]) b.tube(0.15, 0.15, 1.5, 0x5b5470, { at: [0, 0.48, z], rot: [0, 0, Math.PI / 2], seg: 8 }).box(1.3, 0.42, 0.62, 0.12, 0x5b5470, { at: [0, 0.6, z] });
  b.box(1.5, 0.26, 0.34, 0.12, P.cream, { at: [0, 0.56, 1.42] }).box(1.4, 0.22, 0.24, 0.1, P.cream, { at: [0, 0.6, -1.42] });
  b.part('cab').box(1.52, 0.86, 1.18, 0.3, P.sun, { at: [0, 1.1, 0.72], seg: 2 });
  b.box(1.4, 0.86, 0.94, 0.3, P.sun, { at: [0, 1.72, 0.56], seg: 2 });
  for (const s of [-1, 1]) {
    b.box(0.2, 0.42, 0.92, 0.1, P.orange, { at: [s * 0.76, 0.86, 0.86] });
    b.box(0.1, 0.42, 0.5, 0.08, 0xc9ecfb, { at: [s * 0.68, 1.82, 0.56] });
  }
  b.part('trim').box(1.16, 0.6, 0.16, 0.2, 0xe4f6ff, { at: [0, 1.76, 0.99], rot: [-0.05, 0, 0], seg: 2 });
  b.box(1.44, 0.14, 1.0, 0.07, P.cream, { at: [0, 2.18, 0.56] });
  b.ball(0.13, P.coral, { at: [0, 2.3, 0.62], seg: 10, scale: [1.3, 0.9, 1.3], pat: 'glow', color2: 0xffa27a });
  // A soft smile and round lamps for cheeks.
  b.add(smile(0.27, 0.036), P.ink, { at: [0, 1.17, 1.32] });
  for (const s of [-1, 1]) { b.ball(0.13, P.white, { at: [s * 0.55, 0.94, 1.3], scale: [1, 1, 0.5], seg: 12, pat: 'glow', color2: 0xfff0b8 }); b.ball(0.1, 0xffa98f, { at: [s * 0.5, 1.2, 1.29], scale: [1.2, 0.8, 0.35], seg: 10 }); }
  b.tube(0.07, 0.07, 0.62, P.metal, { at: [-0.62, 1.86, -0.02], seg: 8 }).tube(0.1, 0.08, 0.12, P.metal, { at: [-0.62, 2.2, -0.02], seg: 8 });
  // Mirrors like little ears, a star on each door, and a handle.
  for (const s of [-1, 1]) { b.ball(0.13, P.orange, { at: [s * 0.86, 1.76, 0.92], scale: [0.7, 1.1, 0.6], seg: 8 }); b.add(star(0.17, 0.07), P.cream, { at: [s * 0.77, 1.26, 0.52], rot: [0, (s * Math.PI) / 2, 0] }); }
  piece(r, 'cab', b, r.body, [0, 0, 0]);
  const e = new Builder(); e.eye(0.18, [-0.27, 0, 0.03]).eye(0.18, [0.27, 0, 0.03]);
  piece(r, 'eyes', e, r.body, [0, 1.77, 1.08], { skin: false });
  // The bed tips backwards about its hind edge.
  const d = new Builder(), bc = P.coral;
  d.part('bed').box(1.56, 0.14, 1.5, 0.07, bc, { at: [0, 0.07, 0.72] });
  for (const s of [-1, 1]) d.box(0.14, 0.52, 1.5, 0.07, bc, { at: [s * 0.74, 0.32, 0.72] });
  d.box(1.56, 0.7, 0.14, 0.07, bc, { at: [0, 0.4, 1.42] }).box(1.5, 0.36, 0.12, 0.06, bc, { at: [0, 0.24, 0.02] });
  d.part('rim'); for (const s of [-1, 1]) d.box(0.2, 0.1, 1.56, 0.05, P.cream, { at: [s * 0.74, 0.6, 0.72] });
  const bed = piece(r, 'bed', d, r.body, [0, 0.8, -1.44]);
  slot(r, 'bed', bed, [0, 0.16, 0.72]);
  const l = new Builder(); l.ball(0.66, PAL.sand, { scale: [1, 0.66, 1], seg: 14 }).ball(0.34, 0xf3d59c, { at: [0.26, 0.24, 0.18], seg: 10, scale: [1, 0.8, 1] }).ball(0.28, 0xfbe9c0, { at: [-0.28, 0.22, -0.2], seg: 10, scale: [1, 0.8, 1] });
  const load = piece(r, 'load', l, bed, [0, 0.14, 0.72], { skin: false }); load.visible = false;
  // The scoop hangs in front and turns about the axle.
  const c = new Builder();
  for (const s of [-1, 1]) c.box(0.13, 0.16, 0.86, 0.06, P.metal, { at: [s * 0.62, 0.02, 0.36], rot: [0.12, 0, 0] });
  c.part('scoop').box(1.62, 0.12, 0.56, 0.06, P.mint, { at: [0, -0.24, 0.98] }).box(1.62, 0.5, 0.12, 0.06, P.mint, { at: [0, -0.02, 0.74], rot: [0.12, 0, 0] });
  for (const s of [-1, 1]) c.box(0.12, 0.42, 0.52, 0.06, P.mint, { at: [s * 0.76, -0.08, 0.96] });
  const scoop = piece(r, 'scoop', c, r.body, [0, 0.62, 1.1]);
  slot(r, 'scoop', scoop, [0, 0.02, 1.0]);
  const w = new Builder(); w.add(tyre(0.47, 0.38), P.tyre).tube(0.26, 0.26, 0.42, P.cream, { rot: [0, 0, Math.PI / 2], seg: 14 }).tube(0.12, 0.12, 0.47, P.sun, { rot: [0, 0, Math.PI / 2], seg: 10 });
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; w.tube(0.032, 0.032, 0.45, 0xc9bfd6, { at: [0, Math.cos(a) * 0.19, Math.sin(a) * 0.19], rot: [0, 0, Math.PI / 2], seg: 6 }); }
  const wm = w.build();
  limbs(r, wm, r.root, [['wheelFL', 0.72, 0.47, 0.86], ['wheelFR', -0.72, 0.47, 0.86], ['wheelBL', 0.72, 0.47, -0.86], ['wheelBR', -0.72, 0.47, -0.86]]);
  r.body.add(shadeMesh(new Builder().crate(1.5, 1.5, 1.1, { at: [0, 1.45, 0.62] }).crate(1.5, 0.7, 1.6, { at: [0, 1.1, -0.72] }).crate(1.6, 0.5, 0.9, { at: [0, 0.55, 1.75] }).crate(1.8, 0.5, 2.6, { at: [0, 0.55, 0] })));
  slot(r, 'hat', r.body, [0, 2.25, 0.5]); slot(r, 'back', r.body, [0, 1.3, -0.1]); slot(r, 'flag', r.body, [0.6, 2.1, 0.1]); slot(r, 'pipe', r.body, [-0.62, 2.3, -0.02]);
  r.root.scale.setScalar(S);
  return r;
}
export function unicornRig(): Rig {
  const r = newRig(), P = PAL, coat = 0xfff9fc, shade = 0xf6e6f5;
  const hue = [0xff9fc4, 0xffc27a, 0xffe07a, 0x9fe3a8, 0x8fd2f5, 0xc0a5f5];
  // Body: a plump bean, round hips and chest, a short soft neck.
  const b = new Builder();
  b.part('coat').lathe([[0, -0.9], [0.24, -0.86], [0.42, -0.74], [0.545, -0.52], [0.585, -0.28], [0.555, 0.0], [0.545, 0.26], [0.5, 0.46], [0.37, 0.64], [0.18, 0.74], [0, 0.77]], coat, { at: [0, 1.0, 0], rot: [Math.PI / 2, 0, 0], seg: 20 });
  b.lathe([[0.42, -0.3], [0.36, 0], [0.33, 0.28], [0.3, 0.44]], coat, { at: [0, 1.34, 0.42], rot: [0.42, 0, 0], seg: 14 });
  b.part('belly').ball(0.42, shade, { at: [0, 0.79, -0.06], scale: [1, 0.74, 1.4], seg: 12 });
  b.part('mark'); for (const s of [-1, 1]) b.add(heart(0.17, 0.05), 0xffb3cd, { at: [s * 0.5, 1.14, -0.44], rot: [-0.25, (s * Math.PI) / 2 + s * 0.12, 0] });
  piece(r, 'torso', b, r.body, [0, 0, 0]);
  // Head: big and round, with cheeks, ears, a spiral horn and soft locks.
  const h = new Builder();
  h.part('face').ball(0.62, coat, { at: [0, 0.26, 0.08], scale: [1.02, 0.95, 0.98], seg: 20 });
  h.part('nose').ball(0.37, 0xffe3ee, { at: [0, 0.04, 0.54], scale: [1.08, 0.74, 0.8], seg: 16 });
  for (const s of [-1, 1]) {
    h.ball(0.042, 0xd98fb0, { at: [s * 0.13, 0.12, 0.82], seg: 6 }); h.ball(0.12, 0xffb3cb, { at: [s * 0.47, 0.08, 0.42], scale: [0.55, 0.7, 0.9], seg: 9 });
    h.cone(0.17, 0.4, coat, { at: [s * 0.4, 0.84, -0.02], rot: [-0.1, 0, -s * 0.38], seg: 10 }).cone(0.1, 0.28, 0xffc3da, { at: [s * 0.392, 0.82, 0.055], rot: [-0.1, 0, -s * 0.38], seg: 8 });
    // Lashes: three soft strokes at the outer corner of each eye.
    for (let i = 0; i < 3; i++) h.pill(0.017, 0.085, P.ink, { at: [s * (0.545 + i * 0.035), 0.505 - i * 0.065, 0.43 - i * 0.045], rot: [0.35, 0, -s * (0.6 + i * 0.36)], seg: 5 });
  }
  h.add(smile(0.14, 0.026), 0xc9789c, { at: [0, 0.0, 0.8], rot: [0.12, 0, 0] });
  h.part('horn'); for (let i = 0; i < 5; i++) h.tube(0.11 - i * 0.022, 0.135 - i * 0.022, 0.13, i % 2 ? 0xffe9a8 : 0xffd05c, { at: [0, 0.83 + i * 0.12, 0.3 + i * 0.046], rot: [0.36, 0, 0], seg: 10 });
  h.ball(0.032, 0xffe9a8, { at: [0, 1.41, 0.52], seg: 6 });
  // Mane: locks that fall from the crown down the neck, a different colour each.
  h.part('mane');
  h.add(lock([[0.02, 0.84, 0.16, 0.1], [0.16, 0.86, 0.34, 0.15], [0.3, 0.72, 0.5, 0.12], [0.36, 0.56, 0.54, 0.03]]), hue[0]!).add(lock([[-0.02, 0.86, 0.12, 0.1], [-0.14, 0.87, 0.3, 0.13], [-0.25, 0.75, 0.46, 0.09], [-0.29, 0.64, 0.5, 0.02]]), hue[5]!);
  const fall = (x: number, w: number, k: number, c: number): void => { h.add(lock([[x * 0.4, 0.84, 0.04, 0.1], [x, 0.74, -0.34, 0.2 * k], [x * 1.5, 0.34, -0.6, 0.23 * k], [x * 1.3 + w, -0.08, -0.6, 0.21 * k], [x * 1.7, -0.42, -0.66 - Math.abs(w), 0.13 * k], [x * 1.4 + w, -0.6, -0.8, 0.02]]), hue[c]!); };
  fall(0, 0.05, 1.12, 1); fall(0.16, 0.05, 1, 2); fall(-0.16, -0.05, 1, 4); fall(0.29, 0.02, 0.8, 3); fall(-0.29, -0.02, 0.8, 0);
  const head = piece(r, 'head', h, r.body, [0, 1.72, 0.7]);
  const e = new Builder(); for (const s of [-1, 1]) e.eye(0.172, [s * 0.455, 0, 0], { rot: [0, s * 0.76, 0] }).ball(0.028, 0xffffff, { at: [s * 0.46, -0.075, 0.075], seg: 5 });
  piece(r, 'eyes', e, head, [0, 0.32, 0.46], { skin: false });
  // Tail: a fountain of the same colours.
  const t = new Builder(); t.part('tail').ball(0.13, hue[0]!, { at: [0, 0.02, -0.02], seg: 8 });
  [[0, 1, 5], [0.13, 0.92, 3], [-0.13, 0.92, 1], [0.07, 0.75, 4], [-0.07, 0.72, 2]].forEach(([x, k, c], i) => t.add(lock([[0, 0, 0, 0.09], [x! * 0.8, 0.12 * k! + (i > 2 ? 0.1 : 0), -0.24, 0.16 * k!], [x! * 1.7, -0.12, -0.52 * k!, 0.19 * k!], [x! * 2, -0.46 * k!, -0.6 * k!, 0.16 * k!], [x! * 1.6, -0.72 * k!, -0.74 * k!, 0.02]]), hue[c!]!));
  piece(r, 'tail', t, r.body, [0, 1.24, -0.84]);
  const g = new Builder(); g.part('leg').lathe([[0, 0.12], [0.17, 0.08], [0.215, -0.08], [0.18, -0.3], [0.165, -0.5]], coat, { seg: 12 }); g.part('hoof').lathe([[0, -0.68], [0.19, -0.68], [0.215, -0.62], [0.185, -0.46], [0.16, -0.44]], P.lilac, { seg: 12 });
  const gm = g.build(), lm = limbs(r, gm, r.body, [['legFL', 0.3, 0.68, 0.4], ['legFR', -0.3, 0.68, 0.4], ['legBL', 0.32, 0.68, -0.56], ['legBR', -0.32, 0.68, -0.56]]); r.skins.push({ id: 'legs', mesh: lm, model: gm });
  const sh = new Builder().ball(0.6, 0, { at: [0, 1.02, -0.14], scale: [1.02, 0.94, 1.36], seg: 10 }).pill(0.34, 0.34, 0, { at: [0, 1.38, 0.52], rot: [0.42, 0, 0], seg: 8 }).ball(0.64, 0, { at: [0, 1.98, 0.82], seg: 10 }).cone(0.13, 0.62, 0, { at: [0, 2.82, 1.14], rot: [0.36, 0, 0], seg: 6 }).ball(0.34, 0, { at: [0, 1.75, 0.1], scale: [1.2, 1.7, 0.8], seg: 8 }).ball(0.26, 0, { at: [0, 0.95, -1.32], scale: [1, 1.7, 0.9], seg: 8 });
  for (const [x, z] of [[0.3, 0.4], [-0.3, 0.4], [0.32, -0.56], [-0.32, -0.56]] as const) sh.tube(0.17, 0.2, 0.7, 0, { at: [x, 0.35, z], seg: 6 }); r.body.add(shadeMesh(sh));
  slot(r, 'hat', head, [0, 0.8, -0.1]); slot(r, 'back', r.body, [0, 1.52, -0.3]); slot(r, 'neck', r.body, [0, 1.36, 0.5]); slot(r, 'horn', head, [0, 1.08, 0.39]);
  return r;
}

/** A soft lock of hair: a tapered tube along points of [x, y, z, radius]. */
function lock(pts: readonly (readonly [number, number, number, number])[], steps = 9, seg = 7): BufferGeometry {
  const pos: number[] = [], idx: number[] = [], n = pts.length - 1, at = (u: number, k: number): number => {
    const f = Math.min(n - 1e-6, Math.max(0, u * n)), i = Math.floor(f), t = f - i, a = pts[Math.max(0, i - 1)]![k]!, b = pts[i]![k]!, c = pts[i + 1]![k]!, d = pts[Math.min(n, i + 2)]![k]!;
    return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  };
  for (let i = 0; i <= steps; i++) {
    const u = i / steps, x = at(u, 0), y = at(u, 1), z = at(u, 2), r = Math.max(0.004, at(u, 3)); let tx = at(u + 0.02, 0) - at(u - 0.02, 0), ty = at(u + 0.02, 1) - at(u - 0.02, 1), tz = at(u + 0.02, 2) - at(u - 0.02, 2); const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
    // One side vector near the x axis, the other from the cross product.
    let sx = 1 - tx * tx, sy = -tx * ty, sz = -tx * tz; const sl = Math.hypot(sx, sy, sz) || 1; sx /= sl; sy /= sl; sz /= sl; const nx = ty * sz - tz * sy, ny = tz * sx - tx * sz, nz = tx * sy - ty * sx;
    for (let j = 0; j < seg; j++) { const a = (j / seg) * Math.PI * 2, c = Math.cos(a) * r, d = Math.sin(a) * r; pos.push(x + sx * c + nx * d, y + sy * c + ny * d, z + sz * c + nz * d); }
    if (i) for (let j = 0; j < seg; j++) { const a = (i - 1) * seg + j, b = (i - 1) * seg + ((j + 1) % seg); idx.push(a, b, a + seg, b, b + seg, a + seg); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Flat rounded badges, a little raised. */
function badge(r: number, thick: number, n: number, rad: (a: number) => number): BufferGeometry {
  const pos: number[] = [0, 0, thick], idx: number[] = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, q = rad(a) * r; pos.push(Math.sin(a) * q, Math.cos(a) * q, thick * 0.7, Math.sin(a) * q * 1.08, Math.cos(a) * q * 1.08, 0); }
  for (let i = 0; i < n; i++) { const a = 1 + i * 2, b = 1 + ((i + 1) % n) * 2; idx.push(0, b, a, a, b, a + 1, b, b + 1, a + 1); } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export const star = (r: number, thick: number): BufferGeometry => badge(r, thick, 20, (a) => 0.8 + 0.24 * Math.cos(a * 5));
const heart = (r: number, thick: number): BufferGeometry => badge(r, thick, 20, (a) => { const k = Math.abs(a > Math.PI ? a - Math.PI * 2 : a) / Math.PI; return 0.62 + 0.62 * Math.sin(Math.min(1, k * 1.9) * Math.PI * 0.62) * (1 - k * 0.55) + (k > 0.8 ? (k - 0.8) * 1.6 : 0); });
function smile(r: number, thick: number): BufferGeometry { const g = new TorusGeometry(r, thick, 6, 12, Math.PI * 0.72); g.rotateZ(Math.PI * 1.14); return g; }
function tyre(r: number, w: number): BufferGeometry {
  const h = w / 2, k = 0.13, g = new LatheGeometry([new Vector2(r - 0.2, -h), new Vector2(r - k, -h), new Vector2(r - 0.03, -h + 0.05), new Vector2(r, -h + k), new Vector2(r, h - k), new Vector2(r - 0.03, h - 0.05), new Vector2(r - k, h), new Vector2(r - 0.2, h)], 20);
  g.rotateZ(Math.PI / 2); return g;
}

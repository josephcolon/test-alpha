/** The snow machine as a thing: a belt of links on each side, a cabin with lamps, and a tool on two arms. */
import { Group, InstancedMesh, Object3D, type Mesh } from 'three';
import { PAL } from '../../../render/palette.ts';
import { Builder, instances, type PatternId } from '../../../render/toy.ts';
import { Piece, flatten, oneOf, recOf, scrap } from '../../pieces.ts';
import { shapeBadge, tubeThrough } from '../../shapes.ts';
import type { V3 } from '../../types.ts';
import { FRAME, Q, STEEL, coatOf, type Coat } from './common.ts';

export const SNOW_TOOLS = ['blade', 'blower', 'broom', 'ball'] as const;
export type SnowTool = (typeof SNOW_TOOLS)[number];
/** What a link carries, and prints into the snow. */
export const PRINTS = ['star', 'heart', 'flower', 'drop'] as const;
export type Print = (typeof PRINTS)[number];
export const PRINT_COLOR: Record<Print, number> = { star: PAL.sun, heart: PAL.pink, flower: PAL.lilac, drop: PAL.mint };
export const SNOW_PARTS = ['body', 'cabin', 'arms'] as const;
export interface SnowLook { coat: Coat; /** Only when two built it. */ back?: SnowTool; tool: SnowTool | null; prints: Print[]; lamps: number[] }
const COLORS: Record<string, number> = { body: PAL.coral, cabin: PAL.sun, arms: PAL.sky };

// ---- The belt: a long loop round two rollers ----
export const LINKS = 14, R = 0.36, HALF = 0.82, BELT_X = 0.64, AXLE = 0.42;
const ROUND = HALF * 4 + Math.PI * 2 * R;
/** Link `i` when the belt has moved on by `way`: z, y and the angle. */
export function linkAt(i: number, way: number, o: Object3D): void {
  let s = ((((i / LINKS) * ROUND - way) % ROUND) + ROUND) % ROUND;
  if (s < HALF * 2) { o.position.set(0, AXLE + R, -HALF + s); o.rotation.set(0, 0, 0); return; }
  s -= HALF * 2;
  if (s < Math.PI * R) { const a = s / R; o.position.set(0, AXLE + Math.cos(a) * R, HALF + Math.sin(a) * R); o.rotation.set(a, 0, 0); return; }
  s -= Math.PI * R;
  if (s < HALF * 2) { o.position.set(0, AXLE - R, HALF - s); o.rotation.set(Math.PI, 0, 0); return; }
  const a = Math.PI + (s - HALF * 2) / R;
  o.position.set(0, AXLE + Math.cos(a) * R, -HALF + Math.sin(a) * R);
  o.rotation.set(a, 0, 0);
}
export const printMesh = (b: Builder, k: Print, r = 0.15): Builder => b.box(0.05, 0.26, 0.36, 0.06, PAL.cream, { seg: 2 }).add(shapeBadge(k, r, 0.05, 30), PRINT_COLOR[k], { at: [0.03, 0, 0], rot: [0, Q, 0] });

/** Tools stand at the end of the arms and look ahead (+z). `spin` parts turn about x. */
export const SNOW_TOOL: Record<SnowTool, { size: number; mid: V3; still(b: Builder): void; spin?(b: Builder): void }> = {
  blade: { size: 0.75, mid: [0, 0.05, 0.1], still: (b) => { for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.33; b.box(1.7, 0.2, 0.07, 0.03, i === 2 ? PAL.cream : PAL.orange, { at: [0, 0.08 + Math.sin(a) * 0.42, 0.34 - Math.cos(a) * 0.3], rot: [-a, 0, 0] }); } b.box(1.74, 0.09, 0.12, 0.03, STEEL, { at: [0, -0.32, 0.2] }); } },
  blower: {
    size: 0.75, mid: [0, 0.15, 0.1],
    still: (b) => { b.box(1.6, 0.12, 0.6, 0.05, PAL.mint, { at: [0, 0.36, 0.08], seg: 2 }).box(1.6, 0.62, 0.1, 0.05, PAL.mint, { at: [0, 0.06, -0.2] }); for (const s of [-1, 1]) b.box(0.08, 0.6, 0.42, 0.04, PAL.mint, { at: [s * 0.78, 0.04, 0] }).tube(0.17, 0.17, 0.1, PAL.cream, { at: [s * 0.79, 0.02, 0.0], rot: [0, 0, Q], seg: 16 }).tube(0.08, 0.08, 0.12, PAL.coral, { at: [s * 0.79, 0.02, 0.0], rot: [0, 0, Q], seg: 12 }); b.add(tubeThrough([[0, 0.4, 0, 0.13], [0, 0.72, 0, 0.12], [0.0, 0.92, 0.1, 0.12], [0, 0.98, 0.26, 0.14]], 12, 10), PAL.sun); },
    spin: (b) => { b.tube(0.07, 0.07, 1.5, STEEL, { rot: [0, 0, Q], seg: 8 }); for (let i = 0; i < 12; i++) { const x = -0.66 + i * 0.12, a = Math.abs(i - 5.5) * 0.9; b.box(0.1, 0.24, 0.08, 0.03, PAL.coral, { at: [x, Math.cos(a) * 0.15, Math.sin(a) * 0.15], rot: [a, 0, 0] }); } },
  },
  broom: {
    size: 0.75, mid: [0, 0, 0.1],
    still: (b) => { for (const s of [-1, 1]) b.box(0.07, 0.12, 0.5, 0.04, PAL.cream, { at: [s * 0.82, 0.1, 0] }); b.box(1.7, 0.1, 0.12, 0.04, PAL.cream, { at: [0, 0.1, -0.24] }); },
    spin: (b) => { const c = [PAL.pink, PAL.sun, PAL.mint, PAL.sky, PAL.lilac]; for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) { const a = (j / 7) * Math.PI * 2 + i * 0.4; b.cone(0.13, 0.34, c[i]!, { at: [-0.62 + i * 0.31, Math.cos(a) * 0.2, Math.sin(a) * 0.2], rot: [a + Math.PI, 0, 0], seg: 6 }); } b.tube(0.13, 0.13, 1.56, PAL.cream, { rot: [0, 0, Q], seg: 10 }); },
  },
  ball: {
    size: 0.7, mid: [0, 0, 0.15],
    still: (b) => { for (const s of [-1, 1]) b.box(0.08, 0.12, 0.8, 0.04, PAL.lilac, { at: [s * 0.62, 0, 0.12] }); b.box(1.3, 0.1, 0.12, 0.04, PAL.lilac, { at: [0, 0, -0.28] }); },
    spin: (b) => { b.ball(0.44, PAL.white, { seg: 16 }); for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 1 - (i + 0.5) / 4.5, r = Math.sqrt(1 - y * y); b.ball(0.1, 0xe3ecff, { at: [Math.cos(a) * r * 0.39, y * 0.39, Math.sin(a) * r * 0.39], seg: 6 }); } },
  },
};
export const ARM: V3 = [0, 0.52, 0.86], REACH = 0.72;
/** Where the lamps sit on the roof's edge, in the machine's space. */
export const lampAt = (i: number, n: number): V3 => [0.56, 2.08, 0.42 - (i / Math.max(1, n - 1)) * 1.15];

export interface SnowCat {
  root: Group;
  body: Group;
  pieces: Record<(typeof SNOW_PARTS)[number], Piece>;
  eyes: Mesh;
  /** Turns up and down with the hydraulics: 0 is on the ground. */
  arms: Group;
  tool: Group;
  spin: Group;
  links: InstancedMesh;
  /** One for each print, on the side that is seen. */
  prints: (Mesh | null)[];
  way: number;
  lamps: Piece[];
  setTool(id: SnowTool | null): void;
  /** A second tool, looking back: two children, a tool each. */ setBack(id: SnowTool | null): void;
  back: Group;
  backSpin: Group;
  setPrint(i: number, p: Print | null): void;
  /** Put every link where it belongs. */
  roll(): void;
}
const o = new Object3D();
const drop = (g: Group): void => { for (const c of [...g.children]) if (!c.userData.keep) { scrap(c); g.remove(c); } };
export function buildSnow(look: SnowLook, nPrints: number): SnowCat {
  const root = new Group(), body = new Group();
  root.add(body);
  const frame = new Builder().box(1.0, 0.3, 1.9, 0.1, FRAME, { at: [0, 0.62, 0], seg: 2 });
  // Rollers inside the belts.
  for (const s of [-1, 1]) for (const z of [-HALF, 0, HALF]) frame.tube(z ? 0.29 : 0.2, z ? 0.29 : 0.2, 0.3, PAL.cream, { at: [s * BELT_X, z ? AXLE : 0.3, z], rot: [0, 0, Q], seg: 16 }).tube(0.1, 0.1, 0.36, PAL.sky, { at: [s * BELT_X, z ? AXLE : 0.3, z], rot: [0, 0, Q], seg: 10 });
  root.add(frame.mesh());
  const lb = new Builder().box(0.42, 0.11, 0.38, 0.045, PAL.tyre, { seg: 1 }).box(0.44, 0.08, 0.09, 0.03, 0x7a7192, { at: [0, 0.07, 0] });
  const links = instances(lb.build(), LINKS * 2);
  links.count = LINKS * 2;
  links.frustumCulled = false;
  root.add(links);
  const piece = (id: (typeof SNOW_PARTS)[number], to: Object3D, draw: (b: Builder, h: number, p: PatternId, i: number) => void): Piece => {
    const c = coatOf(look.coat, id, COLORS[id]!), p = new Piece(c.hue, draw);
    if (c.pat !== 'plain') p.wear({ pat: c.pat });
    to.add(p.mesh);
    return p;
  };
  const arms = new Group(), tool = new Group(), spin = new Group();
  const pieces = {
    body: piece('body', body, (b, h, p, i) => {
      b.box(1.5, 0.3, 2.0, 0.12, h, { at: [0, 1.0, -0.02], seg: 3, pat: p, color2: i }).box(1.02, 0.42, 0.72, 0.18, h, { at: [0, 1.22, 0.72], seg: 3, pat: p, color2: i })
        .box(0.7, 0.2, 0.08, 0.07, PAL.cream, { at: [0, 1.06, 1.09], seg: 2 }).ring(0.12, 0.022, PAL.ink, { at: [0, 1.12, 1.125], rot: [0, 0, Math.PI * 1.2], arc: Math.PI * 0.6, seg: 10 });
    }),
    cabin: piece('cabin', body, (b, h, p, i) => {
      b.box(1.04, 0.86, 1.2, 0.2, h, { at: [0, 1.55, -0.2], seg: 3, pat: p, color2: i }).box(1.18, 0.13, 1.36, 0.06, PAL.cream, { at: [0, 2.0, -0.18], seg: 2 });
      // Big round windows with a shine, and a warm coat of snow never quite gone from the roof.
      for (const s of [-1, 1]) for (const z of [-0.45, 0.1]) b.tube(0.215, 0.215, 0.05, PAL.cream, { at: [s * 0.52, 1.6, z], rot: [0, 0, Q], seg: 18 }).tube(0.165, 0.165, 0.06, 0xbfe8fb, { at: [s * 0.525, 1.6, z], rot: [0, 0, Q], seg: 18 }).ball(0.04, PAL.white, { at: [s * 0.555, 1.67, z + 0.06], scale: [0.3, 1.3, 1], seg: 6 });
      b.box(0.82, 0.46, 0.05, 0.1, 0xbfe8fb, { at: [0, 1.68, 0.4], seg: 2 });
    }),
    arms: piece('arms', arms, (b, h, p, i) => {
      for (const s of [-1, 1]) b.box(0.12, 0.16, REACH, 0.05, h, { at: [s * 0.42, 0, REACH / 2], seg: 2, pat: p, color2: i }).ball(0.12, PAL.cream, { at: [s * 0.42, 0, 0], seg: 10 });
    }),
  };
  const eyes = new Builder().eye(0.125, [-0.17, 0, 0]).eye(0.125, [0.17, 0, 0]).mesh(undefined, false);
  eyes.position.set(0, 1.33, 1.09);
  body.add(eyes);
  arms.position.set(...ARM);
  tool.position.set(0, 0, REACH);
  spin.userData.keep = true;
  tool.add(spin);
  arms.add(tool);
  root.add(arms);
  const back = new Group(), backSpin = new Group();
  back.position.set(0.12, 0.72, -1.72);
  back.rotation.y = Math.PI;
  back.scale.setScalar(0.95);
  backSpin.userData.keep = true;
  back.add(backSpin);
  root.add(back);
  const mount = (id: SnowTool, on: Group, turn: Group): void => {
    const a = new Builder(), c = SNOW_TOOL[id];
    c.still(a);
    if (on === back) for (const s of [-1, 1]) a.box(0.12, 0.14, 0.62, 0.05, PAL.cream, { at: [s * 0.42, 0.06, -0.4] });
    on.add(a.mesh());
    if (c.spin) { const d = new Builder(); c.spin(d); turn.add(d.mesh()); }
  };
  const n = Math.max(2, look.lamps.length || 3), lamps = Array.from({ length: n }, (_, i) => {
    const l = new Piece(look.lamps[i] ?? 0xfff0b8, (b, h) => { b.tube(0.1, 0.12, 0.07, FRAME, { at: [0, 0, 0], seg: 12 }).ball(0.13, h, { at: [0, 0.1, 0], seg: 12, pat: h === DARK ? 'plain' : 'glow', color2: h }); }, false);
    l.mesh.position.set(...lampAt(i, n));
    body.add(l.mesh);
    return l;
  });
  const cat: SnowCat = {
    root, body, pieces, eyes, arms, tool, spin, back, backSpin, links, way: 0, lamps,
    prints: Array.from({ length: nPrints }, () => null),
    setTool(id) {
      drop(tool);
      drop(spin);
      spin.scale.setScalar(1);
      if (id) mount(id, tool, spin);
    },
    setBack(id) {
      drop(back);
      drop(backSpin);
      if (id) mount(id, back, backSpin);
    },
    setPrint(i, p) {
      const was = cat.prints[i];
      if (was) { scrap(was); root.remove(was); }
      cat.prints[i] = null;
      if (!p) return;
      const m = printMesh(new Builder(), p).mesh(undefined, false);
      cat.prints[i] = m;
      root.add(m);
    },
    roll() {
      for (let i = 0; i < LINKS; i++) {
        linkAt(i, cat.way, o);
        for (let s = 0; s < 2; s++) {
          o.position.x = s ? BELT_X : -BELT_X;
          // A missing link is a gap on the side that is seen.
          o.scale.setScalar(s && i < cat.prints.length && !cat.prints[i] ? 0.0001 : 1);
          o.updateMatrix();
          links.setMatrixAt(i * 2 + s, o.matrix);
        }
      }
      links.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < cat.prints.length; i++) {
        const m = cat.prints[i];
        if (!m) continue;
        linkAt(printLink(i), cat.way, o);
        m.position.set(BELT_X + 0.24, o.position.y, o.position.z);
        m.rotation.copy(o.rotation);
      }
    },
  };
  cat.setTool(look.tool);
  cat.setBack(look.back ?? null);
  look.prints.slice(0, nPrints).forEach((p, i) => cat.setPrint(i, p));
  cat.roll();
  return cat;
}
/** A lamp that is off. */
export const DARK = 0xb9b3cc;
/** The links with a picture: the first ones lie on top, where they are seen. */
export const printLink = (i: number): number => i;
export function readSnow(x: unknown): SnowLook {
  const c = recOf(x), coat: Coat = {};
  for (const p of SNOW_PARTS) { const q = coatOf(c.coat, p, COLORS[p]!); coat[p] = [q.hue, q.pat]; }
  const lamps = Array.isArray(c.lamps) ? c.lamps.filter((h): h is number => typeof h === 'number' && h >= 0 && h <= 0xffffff).slice(0, 5) : [];
  const prints = Array.isArray(c.prints) ? c.prints.filter((p): p is Print => PRINTS.includes(p as Print)).slice(0, 6) : [];
  return { coat, ...(SNOW_TOOLS.includes(c.back as SnowTool) ? { back: c.back as SnowTool } : {}), tool: c.tool === null ? null : oneOf(c.tool, SNOW_TOOLS, 'blade'), prints: prints.length ? prints : ['star', 'heart', 'star'], lamps: lamps.length > 1 ? lamps : [0xfff0b8, 0xffd0dc, 0xfff0b8] };
}
/** The whole machine as one mesh, facing +z, 2.1 high at scale 1; for outside. */
export function showSnow(x: unknown, scale = 0.55): Object3D {
  const look = readSnow(x), c = buildSnow(look, look.prints.length);
  c.arms.rotation.x = -0.12;
  const m = flatten(c.root, scale);
  scrap(c.root);
  return m;
}

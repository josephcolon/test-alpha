/** Models of the city: street things, the crane, the tram and what drives with it. */
import { BoxGeometry } from 'three';
import { PAL } from '../../render/palette.ts';
import { Builder, type Model, type V3 } from '../../render/toy.ts';
import type { Building } from '../../world/buildings.ts';

/** A plain box, twelve triangles: for thin things on which nobody sees a rounded edge. */
export const slab = (b: Builder, w: number, h: number, d: number, color: number, o?: Parameters<Builder['add']>[2]): Builder => b.add(new BoxGeometry(w, h, d).toNonIndexed(), color, o);

/**
 * The windows in the side walls of a house are only ever seen as a sliver between two houses. Their
 * flat panes stay, the rounded edges go: a third of the triangles of a row of houses.
 */
export function flatSides(house: Building): Building {
  const { geometry, parts } = house.model, { start, count } = parts.windows!, index = geometry.getIndex()!, P = geometry.getAttribute('position'), N = geometry.getAttribute('normal'), kept: number[] = [];
  const edge = (i: number): boolean => i >= start && i < start + count && Math.abs(P.getX(i)) > house.w / 2 - 0.1 && N.getX(i) * Math.sign(P.getX(i)) < 0.99;
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2);
    if (!edge(a) && !edge(b) && !edge(c)) kept.push(a, b, c);
  }
  geometry.setIndex(kept);
  return house;
}

const GLASS = 0xbfe6f7, LIT = 0xffcf74;

/** The basin of the fountain and the post its nozzle turns on. */
export function fountainBowl(b: Builder, [x, y, z]: V3): void {
  b.tube(1.5, 1.62, 0.6, PAL.cream, { at: [x, y + 0.28, z], seg: 18 }).tube(1.28, 1.28, 0.1, 0x8fe0ec, { at: [x, y + 0.56, z], seg: 18 });
  b.tube(0.24, 0.4, 1.1, PAL.lilac, { at: [x, y + 0.98, z], seg: 10 }).ring(0.34, 0.09, PAL.sun, { at: [x, y + 1.5, z], rot: [Math.PI / 2, 0, 0], seg: 12 });
}

/** A friendly fish that spouts, front towards +z. */
export function nozzle(): Builder {
  const b = new Builder();
  b.ball(0.5, PAL.coral, { at: [0, 0.4, 0], scale: [0.86, 0.95, 1.2], seg: 11 }).ball(0.3, PAL.cream, { at: [0, 0.22, 0.2], scale: [0.9, 0.7, 1.2], seg: 9 });
  b.ring(0.17, 0.09, PAL.pink, { at: [0, 0.52, 0.56], rot: [-0.4, 0, 0], seg: 12 }).ball(0.26, PAL.sun, { at: [0, 0.6, -0.68], rot: [0.5, 0, 0], scale: [0.35, 1.3, 0.9], seg: 8 });
  for (const s of [-1, 1]) b.eye(0.14, [s * 0.34, 0.62, 0.3], { rot: [0, s * 0.8, 0] }).ball(0.2, PAL.sun, { at: [s * 0.46, 0.3, -0.05], rot: [0, 0, s * 0.6], scale: [0.35, 0.8, 1], seg: 7 });
  return b;
}

export function hydrant(b: Builder, [x, y, z]: V3): void {
  b.tube(0.42, 0.46, 0.18, 0xe8705f, { at: [x, y + 0.09, z], seg: 8 }).tube(0.3, 0.32, 0.8, PAL.coral, { at: [x, y + 0.55, z], seg: 8 }).ring(0.32, 0.07, PAL.sun, { at: [x, y + 0.92, z], rot: [Math.PI / 2, 0, 0], seg: 8 });
  b.ball(0.31, PAL.coral, { at: [x, y + 0.96, z], seg: 8 }).tube(0.09, 0.09, 0.16, PAL.sun, { at: [x, y + 1.32, z], seg: 6 });
  for (const s of [-1, 1]) b.tube(0.14, 0.14, 0.24, PAL.sun, { at: [x + s * 0.36, y + 0.66, z], rot: [0, 0, Math.PI / 2], seg: 8 });
  b.eye(0.09, [x + -0.12, y + 0.76, z + 0.29]).eye(0.09, [x + 0.12, y + 0.76, z + 0.29]).tube(0.1, 0.1, 0.14, PAL.sun, { at: [x, y + 0.5, z + 0.33], rot: [Math.PI / 2, 0, 0], seg: 8 });
}

/** Height of the boom over the ground. */
export const BOOM = 12.4;

/** The mast of the crane: it never moves. */
export function mast(b: Builder, [x0, y0, z0]: V3): void {
  const h = BOOM - 0.7;
  b.box(2.2, 0.5, 2.2, 0.16, PAL.stone, { at: [x0, y0 + 0.25, z0] });
  for (const x of [-0.42, 0.42]) for (const z of [-0.42, 0.42]) slab(b, 0.17, h, 0.17, PAL.sun, { at: [x0 + x, y0 + h / 2, z0 + z] });
  for (let i = 0; i < 9; i++) {
    const y = 1.1 + i * 1.2, k = i % 2 ? 0.8 : -0.8;
    slab(b, 1.24, 0.13, 0.13, PAL.sun, { at: [x0, y0 + y, z0 + 0.42], rot: [0, 0, k] });
    slab(b, 0.13, 0.13, 1.24, PAL.sun, { at: [x0 + 0.42, y0 + y, z0], rot: [-k, 0, 0] });
  }
}

/** What swings: cabin with a face, boom towards +z, counterweight. The origin is the top of the mast. */
export function boom(reach: number): Model {
  const b = new Builder();
  b.tube(0.8, 0.8, 0.3, PAL.stoneDark, { at: [0, -0.75, 0], seg: 14 }).box(1.5, 1.35, 1.5, 0.34, PAL.coral, { at: [0, -0.1, 0.1], seg: 2 }).box(1.16, 0.6, 0.1, 0.14, 0xe4f6ff, { at: [0, 0.02, 0.86] });
  b.eye(0.18, [-0.27, 0.04, 0.9]).eye(0.18, [0.27, 0.04, 0.9]).pill(0.05, 0.3, 0xffd0c4, { at: [0, -0.46, 0.86], rot: [0, 0, Math.PI / 2], seg: 6 });
  b.box(0.3, 0.3, reach + 1.8, 0.1, PAL.sun, { at: [0, 0.72, reach / 2 - 0.9] }).box(0.2, 0.2, reach - 0.6, 0.07, PAL.sun, { at: [0, 1.3, reach / 2 - 0.3] });
  for (let i = 0; i < 8; i++) slab(b, 0.12, 0.12, 0.9, PAL.sun, { at: [0, 1.0, 0.4 + i * (reach / 8.2)], rot: [i % 2 ? 0.8 : -0.8, 0, 0] });
  b.box(1.1, 1, 0.9, 0.2, PAL.lilac, { at: [0, 0.4, -1.6] }).ball(0.2, PAL.coral, { at: [0, 0.8, reach + 0.1], seg: 9 });
  return b.build();
}

/** A magnet as big as a hat, with a face, hanging from its middle. */
export function magnet(): Model {
  const b = new Builder();
  b.ring(0.52, 0.2, PAL.coral, { at: [0, 0.06, 0], arc: Math.PI, seg: 14 }).ball(0.2, PAL.sun, { at: [0, 0.78, 0], seg: 9 });
  for (const s of [-1, 1]) b.tube(0.2, 0.2, 0.3, PAL.coral, { at: [s * 0.52, -0.06, 0], seg: 10 }).tube(0.21, 0.21, 0.2, PAL.metal, { at: [s * 0.52, -0.28, 0], seg: 8 });
  b.eye(0.1, [-0.16, 0.6, 0.2]).eye(0.1, [0.16, 0.6, 0.2]);
  return b.build();
}

// ---- Rails: the tram, its wagon and the little cars (front towards +z) ----

const wheels = (b: Builder, zs: readonly number[], x = 0.82): void => {
  for (const z of zs) for (const s of [-1, 1]) b.tube(0.34, 0.34, 0.24, PAL.tyre, { at: [s * x, 0.34, z], rot: [0, 0, Math.PI / 2], seg: 10 }).tube(0.16, 0.16, 0.26, PAL.sun, { at: [s * x, 0.34, z], rot: [0, 0, Math.PI / 2], seg: 6 });
};

/** The engine of the tram: an open roof, so that one sees who rides. */
export function tram(): Model {
  const b = new Builder(), L = 4.4;
  b.part('body').box(2, 1.05, L, 0.36, PAL.coral, { at: [0, 0.98, 0], seg: 2 }).box(1.9, 1.5, 1, 0.3, PAL.coral, { at: [0, 1.75, L / 2 - 0.55] });
  b.part('belt').box(2.08, 0.26, L + 0.06, 0.12, PAL.cream, { at: [0, 0.98, 0] });
  b.part('roof').box(2.1, 0.26, L + 0.1, 0.12, PAL.mint, { at: [0, 3.05, 0] }).ball(0.22, PAL.sun, { at: [0, 3.24, 1.5], seg: 9 });
  b.part('trim');
  for (const s of [-1, 1]) for (const z of [-1.9, -0.4, 1.3]) b.tube(0.06, 0.06, 1.6, PAL.cream, { at: [s * 0.88, 2.2, z], seg: 6 });
  b.box(1.6, 0.78, 0.1, 0.2, 0xe4f6ff, { at: [0, 1.96, L / 2 - 0.02] }).eye(0.2, [-0.4, 1.98, L / 2 + 0.05]).eye(0.2, [0.4, 1.98, L / 2 + 0.05]);
  b.ball(0.17, LIT, { at: [0, 1.22, L / 2 + 0.02], seg: 8, pat: 'glow', color2: LIT }).pill(0.05, 0.36, 0xffd0c4, { at: [0, 1.5, L / 2 - 0.02], rot: [0, 0, Math.PI / 2], seg: 6 });
  b.box(1.5, 0.2, 2.4, 0.08, PAL.wood, { at: [0, 1.52, -0.7] });
  wheels(b, [-1.4, 1.3]);
  return b.build();
}

/** The open wagon behind it, broad enough for a truck. */
export function wagon(): Model {
  const b = new Builder(), L = 4;
  b.part('body').box(2.3, 0.5, L, 0.2, PAL.sun, { at: [0, 0.72, 0], seg: 2 });
  b.part('belt').box(2.36, 0.18, L + 0.06, 0.08, PAL.cream, { at: [0, 0.7, 0] });
  b.part('trim').box(2.1, 0.08, L - 0.3, 0.04, PAL.wood, { at: [0, 0.98, 0] });
  for (const s of [-1, 1]) for (const z of [-1.8, 1.8]) b.ball(0.16, PAL.coral, { at: [s * 1.02, 1.12, z], seg: 8 });
  b.box(0.3, 0.2, 1.1, 0.08, PAL.stoneDark, { at: [0, 0.62, L / 2 + 0.4] });
  wheels(b, [-1.2, 1.2], 0.9);
  return b.build();
}

/** A small round car; its colour comes from the instance. */
export function car(): Model {
  const b = new Builder();
  b.box(1.5, 0.72, 2.5, 0.34, 0xffffff, { at: [0, 0.68, 0] }).box(1.3, 0.72, 1.3, 0.3, 0xffffff, { at: [0, 1.25, -0.2] });
  const F = { pat: 'fixed' } as const;
  b.box(1.08, 0.46, 0.1, 0.14, 0xe4f6ff, { at: [0, 1.28, 0.46], ...F }).eye(0.14, [-0.26, 1.3, 0.52]).eye(0.14, [0.26, 1.3, 0.52]);
  b.box(1.36, 0.4, 0.9, 0.12, GLASS, { at: [0, 1.28, -0.25], ...F }).pill(0.1, 1.1, PAL.cream, { at: [0, 0.5, 1.25], rot: [0, 0, Math.PI / 2], seg: 7, ...F });
  for (const s of [-1, 1]) {
    b.ball(0.13, LIT, { at: [s * 0.5, 0.78, 1.2], seg: 7, pat: 'glow', color2: LIT });
    for (const z of [-0.8, 0.82]) b.tube(0.3, 0.3, 0.24, PAL.tyre, { at: [s * 0.68, 0.3, z], rot: [0, 0, Math.PI / 2], seg: 11, ...F });
  }
  return b.build();
}

/** Somebody small who wants to go somewhere; colour from the instance, hat by the stop it wants. */
export function peg(): Model {
  const b = new Builder(), F = { pat: 'fixed' } as const;
  b.lathe([[0, 0], [0.32, 0.02], [0.34, 0.2], [0.2, 0.62], [0, 0.7]], 0xffffff, { seg: 9 }).ball(0.25, 0xffe0c8, { at: [0, 0.82, 0], seg: 9, ...F });
  for (const s of [-1, 1]) b.ball(0.042, 0x4a4060, { at: [s * 0.09, 0.86, 0.23], seg: 6, ...F }).ball(0.045, 0xffb8c0, { at: [s * 0.15, 0.77, 0.2], seg: 5, ...F });
  return b.build();
}

/** A tram stop: a round island with its sign on a pole. */
export function stop(b: Builder, shape: 0 | 1 | 2, color: number, [x, y, z]: V3): void {
  b.tube(1.15, 1.25, 0.16, color, { at: [x, y + 0.06, z], seg: 16 }).tube(0.95, 0.95, 0.06, PAL.cream, { at: [x, y + 0.16, z], seg: 16 });
  b.tube(0.08, 0.1, 2.6, PAL.cream, { at: [x + 0.8, y + 1.3, z], seg: 8 }).tube(0.42, 0.34, 0.16, PAL.cream, { at: [x + 0.8, y + 2.6, z], seg: 8 });
  if (shape === 0) b.ball(0.46, color, { at: [x + 0.8, y + 3.05, z], seg: 10 });
  else if (shape === 1) b.box(0.8, 0.8, 0.8, 0.16, color, { at: [x + 0.8, y + 3.06, z] });
  else b.box(0.78, 0.78, 0.78, 0.16, color, { at: [x + 0.8, y + 3.2, z], rot: [0, 0, Math.PI / 4] });
}

// ---- Street furniture ----

/** A soft road cone that always stands up again. */
export function cone(): Model {
  const b = new Builder();
  b.ball(0.46, PAL.orange, { at: [0, -0.16, 0], scale: [1, 0.7, 1], seg: 12 }).cone(0.36, 1.05, PAL.orange, { at: [0, 0.4, 0], seg: 12 }).tube(0.2, 0.28, 0.24, PAL.cream, { at: [0, 0.4, 0], seg: 12 }).ball(0.1, PAL.orange, { at: [0, 0.9, 0], seg: 8 });
  return b.build();
}

/** A park bench. */
export function bench(b: Builder, x: number, y: number, z: number, yaw: number): void {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  b.box(1.9, 0.14, 0.6, 0.05, PAL.wood, { at: [x, y + 0.5, z], rot: [0, yaw, 0] }).box(1.9, 0.5, 0.12, 0.05, PAL.wood, { at: [x - s * 0.3, y + 0.9, z - c * 0.3], rot: [0, yaw, 0] });
  for (const k of [-0.7, 0.7]) slab(b, 0.14, 0.5, 0.5, PAL.mint, { at: [x + c * k, y + 0.25, z - s * k], rot: [0, yaw, 0] });
}

/** A round bin with a lid that somebody can look out from under. */
export function bin(b: Builder, [x, y, z]: V3): void {
  b.tube(0.5, 0.42, 0.95, PAL.mint, { at: [x, y + 0.48, z], seg: 10 }).tube(0.52, 0.52, 0.1, PAL.cream, { at: [x, y + 0.94, z], seg: 10 });
  for (const s of [-1, 1]) b.ring(0.13, 0.04, PAL.cream, { at: [x + s * 0.52, y + 0.62, z], rot: [0, Math.PI / 2, 0], seg: 7 });
}

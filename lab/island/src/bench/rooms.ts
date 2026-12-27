/**
 * Three cosy rooms. Each is built facing +z and then turned to where the
 * project's camera looks from. One or two draw calls for everything in a room.
 */
import {
  BoxGeometry,
  BufferAttribute,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  RingGeometry,
  Vector3,
  type Camera,
} from 'three';
import { PAL } from '../render/palette.ts';
import { Builder, toyMat } from '../render/toy.ts';
import { MORE_ROOMS } from './moreRooms.ts';
import { prism, tubeThrough } from './shapes.ts';
import type { Half, RoomId } from './types.ts';

export interface Room {
  root: Group;
  back: number;
  /** How warm lamps shine, 0..1. */ glow: number;
  /** Height of the table or stage in the middle; 0 when things stand on the floor. */
  top: number;
  /** Where the watching friend stands. */
  friend: { x: number; z: number; yaw: number; scale: number };
  /** How far aside it waits while the work rolls in: x and z. */
  aside: readonly [number, number];
  /** The colour of that ring. */
  hue(half: Half, hex: number): void;
  /** The soft ring that says: here. */
  halo(half: Half, at: Vector3 | null, size: number, cam: Camera, strength?: number, time?: number): void;
}
const HALF = Math.PI / 2, WHITE = new Color(0xffffff);

/** Bunting between two points, hanging a little. */
export function bunting(b: Builder, x0: number, x1: number, y: number, z: number, n: number): void {
  const cols = [PAL.coral, PAL.sun, PAL.mint, PAL.sky, PAL.pink, PAL.lilac],
    sag = (u: number): number => y - Math.sin(u * Math.PI) * 0.34;
  b.add(
    tubeThrough(
      [
        [x0, sag(0), z, 0.012],
        [(x0 * 3 + x1) / 4, sag(0.25), z, 0.012],
        [(x0 + x1) / 2, sag(0.5), z, 0.012],
        [(x0 + x1 * 3) / 4, sag(0.75), z, 0.012],
        [x1, sag(1), z, 0.012],
      ],
      14,
      4,
    ),
    PAL.cream,
  );
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    b.cone(0.13, 0.24, cols[i % 6]!, {
      at: [x0 + (x1 - x0) * u, sag(u) - 0.11, z],
      rot: [Math.PI, 0, 0],
      scale: [1, 1, 0.18],
      seg: 4,
    });
  }
}
export function windowTo(b: Builder, x: number, y: number, z: number, w: number, h: number, sky: number, hill: number): void {
  b.box(w + 0.24, h + 0.24, 0.12, 0.1, PAL.cream, { at: [x, y, z], seg: 2 }).box(w, h, 0.1, 0.06, sky, {
    at: [x, y, z + 0.035],
  });
  b.ball(w * 0.34, hill, { at: [x - w * 0.18, y - h * 0.5, z + 0.05], scale: [1.2, 0.75, 0.1], seg: 16 }).ball(
    w * 0.28,
    0x9bdc9a,
    { at: [x + w * 0.24, y - h * 0.5, z + 0.055], scale: [1.1, 0.7, 0.1], seg: 16 },
  );
  b.ball(0.12, PAL.white, { at: [x + w * 0.2, y + h * 0.24, z + 0.07], scale: [1.5, 0.8, 0.2], seg: 12 }).ball(
    0.1,
    PAL.white,
    { at: [x + w * 0.06, y + h * 0.22, z + 0.07], scale: [1.3, 0.8, 0.2], seg: 10 },
  );
  b.box(0.06, h, 0.1, 0.03, PAL.cream, { at: [x, y, z + 0.06] })
    .box(w, 0.06, 0.1, 0.03, PAL.cream, { at: [x, y, z + 0.06] })
    .box(w + 0.44, 0.1, 0.26, 0.05, PAL.wood, { at: [x, y - h / 2 - 0.14, z + 0.1] });
}
export const lamp = (b: Builder, x: number, y: number, z: number, c: number): void => {
  b.tube(0.012, 0.012, 1.4, PAL.ink, { at: [x, y + 0.8, z], seg: 5 })
    .lathe(
      [
        [0.09, 0.16],
        [0.13, 0.12],
        [0.3, -0.06],
        [0.31, -0.09],
      ],
      c,
      { at: [x, y, z], seg: 18 },
    )
    .ball(0.13, 0xfff2c0, { at: [x, y - 0.06, z], seg: 12, pat: 'glow', color2: 0xffe6a0 });
};
export const jar = (b: Builder, x: number, y: number, z: number, c: number, k = 1): void => {
  b.tube(0.12 * k, 0.12 * k, 0.22 * k, PAL.cream, { at: [x, y + 0.11 * k, z], seg: 14 })
    .tube(0.125 * k, 0.125 * k, 0.1 * k, c, { at: [x, y + 0.1 * k, z], seg: 14 })
    .tube(0.105 * k, 0.105 * k, 0.03 * k, c, { at: [x, y + 0.225 * k, z], seg: 14 });
};

function garage(b: Builder): void {
  const wall = -2.7;
  b.box(24, 0.2, 14, 0.02, 0xd8cde6, { at: [0, -0.1, 3] });
  // Big soft floor tiles; a painted lane shows where to drive in.
  for (let i = -7; i <= 7; i++)
    for (let j = -1; j <= 3; j++)
      if ((i + j) & 1) b.add(new BoxGeometry(1.28, 0.02, 1.28), 0xe4dbef, { at: [i * 1.32, 0.004, j * 1.32 - 0.6] });
  b.box(24, 5.6, 0.2, 0.02, 0xfff0da, { at: [0, 2.7, wall - 0.1] })
    .box(24, 1.15, 0.12, 0.03, 0xa6e6cc, { at: [0, 0.56, wall + 0.02] })
    .box(24, 0.1, 0.18, 0.04, PAL.cream, { at: [0, 1.16, wall + 0.04] });
  for (let i = 0; i < 28; i++)
    b.add(new BoxGeometry(0.035, 1.0, 0.03), 0x93d8bb, { at: [-10.8 + i * 0.8, 0.55, wall + 0.09] });
  // The board with everybody's outline of tools.
  b.box(2.5, 1.25, 0.09, 0.09, 0xe9c194, { at: [-0.55, 2.1, wall + 0.05], seg: 2 }).box(
    2.34,
    1.09,
    0.04,
    0.05,
    0xf4d6ad,
    { at: [-0.55, 2.1, wall + 0.09] },
  );
  const t = wall + 0.14;
  b.add(prism(0.12, 0.065, 0.05, 6), PAL.coral, { at: [-1.45, 2.42, t] })
    .box(0.07, 0.5, 0.05, 0.02, PAL.coral, { at: [-1.45, 2.08, t] })
    .add(prism(0.09, 0.05, 0.05, 6), PAL.coral, { at: [-1.45, 1.8, t] });
  b.box(0.3, 0.13, 0.09, 0.04, 0xc3cade, { at: [-0.98, 2.42, t] }).box(0.06, 0.55, 0.06, 0.025, PAL.wood, {
    at: [-0.98, 2.1, t],
  });
  b.pill(0.05, 0.16, PAL.sun, { at: [-0.55, 2.38, t], seg: 8 }).tube(0.018, 0.018, 0.36, 0xc3cade, {
    at: [-0.55, 2.08, t],
    seg: 6,
  });
  b.box(0.52, 0.12, 0.03, 0.01, 0xd3d8e6, { at: [-0.08, 2.4, t], rot: [0, 0, -0.1] }).box(
    0.13,
    0.18,
    0.06,
    0.04,
    PAL.mint,
    { at: [0.22, 2.38, t], rot: [0, 0, -0.1] },
  );
  b.add(prism(0.15, 0.06, 0.05, 6, 8), PAL.lilac, { at: [-0.2, 1.92, t] })
    .add(prism(0.1, 0.04, 0.05, 6, 6), PAL.sky, { at: [0.06, 1.8, t] })
    .ring(0.13, 0.03, PAL.pink, { at: [0.42, 1.92, t], seg: 14 });
  // Tyres to choose from, and a bench full of paint.
  for (let i = 0; i < 3; i++)
    b.ring(0.3, 0.14, i === 1 ? 0x6d6684 : PAL.tyre, {
      at: [-3.3 + (i === 2 ? 0.05 : 0), 0.15 + i * 0.27, wall + 0.75],
      rot: [HALF, 0, 0],
      seg: 18,
    });
  b.ring(0.3, 0.14, PAL.tyre, { at: [-2.62, 0.42, wall + 0.42], rot: [-0.22, 0, 0], seg: 18 });
  b.box(2.3, 0.14, 0.86, 0.06, PAL.wood, { at: [2.75, 1.02, wall + 0.62], seg: 2 });
  for (const x of [1.78, 3.72]) b.box(0.16, 0.95, 0.66, 0.05, PAL.woodDark, { at: [x, 0.48, wall + 0.6] });
  b.box(1.8, 0.1, 0.6, 0.04, 0xd3a06b, { at: [2.75, 0.4, wall + 0.6] });
  [PAL.coral, PAL.sky, PAL.mint, PAL.lilac].forEach((c, i) => jar(b, 1.98 + i * 0.31, 1.09, wall + 0.52, c));
  b.box(0.52, 0.28, 0.32, 0.08, PAL.coral, { at: [3.5, 1.24, wall + 0.62], seg: 2 }).ring(0.1, 0.022, PAL.cream, {
    at: [3.5, 1.4, wall + 0.62],
    seg: 12,
    arc: Math.PI,
  });
  b.box(0.5, 0.36, 0.42, 0.06, 0xf1cd9a, { at: [2.3, 0.63, wall + 0.6] }).box(0.42, 0.26, 0.4, 0.06, PAL.sky, {
    at: [3.1, 0.58, wall + 0.6],
  });
  windowTo(b, 2.55, 2.5, wall + 0.02, 1.35, 1.05, 0xbfe8fb, 0x86d08d);
  windowTo(b, -3.35, 2.45, wall + 0.02, 1.2, 1.05, 0xbfe8fb, 0x86d08d);
  bunting(b, -4.6, 1.3, 3.55, wall + 0.16, 12);
  lamp(b, -1.9, 3.25, wall + 1.0, PAL.mint);
  lamp(b, 1.35, 3.25, wall + 1.0, PAL.coral);
}
function tower(b: Builder): void {
  // A round room: slats of wall bent about the middle.
  const R = 4.6,
    zc = 1.75;
  b.tube(9, 9, 0.2, 0xe6bd8f, { at: [0, -0.1, 0.4], seg: 28 });
  for (let i = -12; i <= 12; i++) b.add(new BoxGeometry(0.03, 0.012, 14), 0xd3a673, { at: [i * 0.52, 0.004, 0.4] });
  const cols = [0xffe4ec, 0xffeef2];
  for (let i = -15; i <= 15; i++) {
    const a = i * 0.121;
    b.add(new BoxGeometry(0.56, 5.4, 0.12), cols[Math.abs(i) & 1]!, {
      at: [Math.sin(a) * R, 2.6, zc - Math.cos(a) * R],
      rot: [0, -a, 0],
    })
      .add(new BoxGeometry(0.57, 0.34, 0.18), PAL.cream, {
        at: [Math.sin(a) * R, 0.17, zc - Math.cos(a) * R],
        rot: [0, -a, 0],
      })
      .add(new BoxGeometry(0.57, 0.1, 0.2), PAL.sun, {
        at: [Math.sin(a) * R, 3.02, zc - Math.cos(a) * R],
        rot: [0, -a, 0],
      });
  }
  // Rug under the round stage.
  b.tube(2.05, 2.05, 0.035, PAL.lilac, { at: [0, 0.015, 0], seg: 30 })
    .tube(1.86, 1.86, 0.045, 0xf3e6ff, { at: [0, 0.016, 0], seg: 30 })
    .tube(1.7, 1.7, 0.05, 0xd9c2f6, { at: [0, 0.018, 0], seg: 30 });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * 6.2832;
    b.ball(0.07, PAL.pink, { at: [Math.cos(a) * 2.08, 0.03, Math.sin(a) * 2.08], scale: [1, 0.4, 1], seg: 6 });
  }
  // Windows with evening sky, shelves with boxes, wool and hats, curtains.
  const put = (a: number, y: number, r = R - 0.14): [number, number, number] => [
    Math.sin(a) * r,
    y,
    zc - Math.cos(a) * r,
  ];
  for (const s of [-1, 1]) {
    const a = s * 0.62,
      p = put(a, 1.75, R - 0.32);
    b.box(0.95, 0.09, 0.36, 0.04, PAL.wood, { at: p, rot: [0, -a, 0] }).box(0.95, 0.09, 0.36, 0.04, PAL.wood, {
      at: [p[0], 1.05, p[2]],
      rot: [0, -a, 0],
    });
    const q = (o: number, y: number): [number, number, number] => put(a + o / R, y, R - 0.32);
    b.tube(0.17, 0.17, 0.2, s < 0 ? PAL.mint : PAL.sun, { at: q(-0.24, 1.9), seg: 12 })
      .tube(0.185, 0.185, 0.06, PAL.cream, { at: q(-0.24, 2.0), seg: 12 })
      .ball(0.13, PAL.pink, { at: q(0.1, 1.92), seg: 12 })
      .ball(0.11, PAL.sky, { at: q(0.3, 1.9), seg: 12 });
    for (let i = 0; i < 4; i++)
      b.tube(0.07, 0.07, 0.3, [PAL.coral, PAL.lilac, PAL.sky, PAL.sun][i]!, {
        at: q(-0.3 + i * 0.19, 1.17),
        rot: [HALF, 0, -a],
        seg: 10,
      }).tube(0.03, 0.03, 0.32, PAL.cream, { at: q(-0.3 + i * 0.19, 1.17), rot: [HALF, 0, -a], seg: 8 });
  }
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const a = s * (0.36 + i * 0.037);
      b.pill(0.1, 2.5, i & 1 ? 0xf7a8c4 : PAL.pink, { at: put(a, 1.62, R - 0.24), seg: 6 });
    }
  for (const s of [-1, 1])
    b.ring(0.15, 0.035, PAL.sun, { at: put(s * 0.415, 1.3, R - 0.24), rot: [HALF, 0, 0], seg: 12 });
  bunting(b, -1.9, 1.9, 3.5, -1.75, 10);
  lamp(b, -1.75, 3.1, -0.9, PAL.pink);
  lamp(b, 1.75, 3.1, -0.9, PAL.lilac);
}
function kitchen(b: Builder): void {
  const wall = -2.3;
  b.box(12, 0.2, 8, 0.02, 0xf2cfa6, { at: [0, -0.1, 0.6] }).box(12, 5.4, 0.2, 0.02, 0xfff0d8, {
    at: [0, 2.6, wall - 0.1],
  });
  for (let i = -8; i <= 8; i++)
    for (let j = 0; j < 3; j++)
      b.box(0.46, 0.46, 0.04, 0.05, (i + j) & 1 ? 0xbfe6f4 : 0xe3f5fb, { at: [i * 0.5, 1.25 + j * 0.5, wall + 0.02] });
  b.box(9, 0.95, 0.8, 0.06, 0xffc7a8, { at: [0, 0.48, wall + 0.42], seg: 2 }).box(9.2, 0.1, 0.95, 0.05, PAL.wood, {
    at: [0, 1.0, wall + 0.45],
    seg: 2,
  });
  for (let i = -4; i <= 4; i++) b.ball(0.05, PAL.cream, { at: [i, 0.6, wall + 0.85], seg: 8 });
  [PAL.coral, PAL.sun, PAL.mint, PAL.sky].forEach((c, i) => jar(b, -2.7 + i * 0.36, 1.05, wall + 0.4, c, 1.15));
  windowTo(b, 1.9, 2.75, wall + 0.02, 1.5, 0.95, 0xbfe8fb, 0x86d08d);
  bunting(b, -4, 1, 3.5, wall + 0.2, 10);
  lamp(b, 0, 3.2, wall + 1, PAL.sun);
  // The table everything stands on.
  b.tube(1.75, 1.75, 0.12, PAL.wood, { at: [0, 0.86, 0], seg: 36 })
    .tube(1.55, 1.55, 0.13, 0xfff6e4, { at: [0, 0.865, 0], seg: 36, pat: 'checks', color2: 0xffd9d0 })
    .tube(0.2, 0.3, 0.84, PAL.woodDark, { at: [0, 0.42, 0], seg: 14 });
}
export function buildRoom(id: RoomId): Room {
  const root = new Group(),
    b = new Builder();
  const more = MORE_ROOMS[id];
  if (more) more.build(b);
  else ({ garage, tower, kitchen })[id as 'garage' | 'tower' | 'kitchen'](b);
  const m = b.mesh(toyMat, false);
  m.renderOrder = -3;
  root.add(m);
  if (id === 'garage') root.rotation.y = HALF;
  const halos: Mesh[] = [],
    mat = new MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
      side: DoubleSide,
      vertexColors: true,
    });
  for (let i = 0; i < 2; i++) {
    const own = mat.clone();
    own.userData.own = true;
    const h = new Mesh(new RingGeometry(0.76, 1.04, 40, 3), own);
    h.renderOrder = 9;
    h.visible = false;
    h.frustumCulled = false;
    root.add(h);
    halos.push(h);
  }
  mat.dispose();
  const q = new Quaternion();
  const friend = more
    ? more.friend
    : id === 'garage'
      ? { x: -0.35, z: -2.62, yaw: 1.05, scale: 0.6 }
      : id === 'tower'
        ? { x: -2.05, z: -0.75, yaw: 0.7, scale: 0.5 }
        : { x: -1.95, z: -0.95, yaw: 0.65, scale: 0.62 };
  return {
    root,
    back: more ? more.back : id === 'garage' ? 0xfff0da : id === 'tower' ? 0xffe4ec : 0xfff0d8,
    glow: 0.35,
    top: more ? more.top ?? 0 : id === 'kitchen' ? 0.93 : 0,
    friend,
    aside: more ? more.aside : id === 'garage' ? [-1.5, 0.5] : [0, 0],
    hue(half, hex) {
      // White inside, the child's colour outside: seen on cream wood as well as on dark metal.
      const g = halos[half]!.geometry, p = g.getAttribute('position'), out = new Color(hex), col = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) (Math.hypot(p.getX(i), p.getY(i)) > 0.86 ? out : WHITE).toArray(col, i * 3);
      g.setAttribute('color', new BufferAttribute(col, 3));
    },
    halo(half, at, size, cam, strength = 1, time = 0) {
      const h = halos[half]!,
        mm = h.material as MeshBasicMaterial;
      if (!at) {
        h.visible = false;
        return;
      }
      h.visible = true;
      root.worldToLocal(h.position.copy(at));
      h.quaternion.copy(root.getWorldQuaternion(q).invert().multiply(cam.quaternion));
      const w = Math.sin(time * 4.2);
      h.scale.setScalar(size * (1.08 + w * 0.09));
      mm.opacity = (0.82 + w * 0.16) * strength;
    },
  };
}

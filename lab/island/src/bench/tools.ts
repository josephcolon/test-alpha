/**
 * The tools a hand works with. A tool is drawn with its working end at the
 * origin; +z points away from the work, towards the child. While nobody works
 * it hovers over the next thing to do and breathes a little.
 */
import { Matrix4, Mesh, Quaternion, Vector3, type BufferGeometry } from 'three';
import { Spring, clamp, damp } from '../core/math.ts';
import { PAL } from '../render/palette.ts';
import { Builder, toyMat } from '../render/toy.ts';
import type { Bench } from './bench.ts';
import { coil, prism, tubeThrough } from './shapes.ts';

/** How a tool moves with its work. */
export type Grip =
  | 'spin' /** wrench: goes round with the thing */
  | 'drill' /** turns fast about its own axis while working */
  | 'swing' /** hammer: one blow for each notch */
  | 'follow' /** goes where the finger goes, inside the spot */
  | 'glide' /** rides along the line that is being made */;
export interface ToolSpec {
  id: string;
  grip: Grip;
  build(b: Builder): void;
  size?: number;
  /** Leans away from the straight, so its side can be seen. */ lean?: readonly [number, number, number];
}

const STEEL = 0xd3d8e6,
  STEEL2 = 0xb4bccf;
export const TOOLS: Record<string, ToolSpec> = {
  wrench: {
    id: 'wrench',
    grip: 'spin',
    build: (b) => {
      b.add(prism(0.2, 0.115, 0.09, 6), PAL.coral, {})
        .box(0.12, 0.62, 0.075, 0.035, PAL.coral, { at: [0, 0.48, 0.02], seg: 2 })
        .ball(0.1, PAL.cream, { at: [0, 0.8, 0.02], scale: [1, 1, 0.6], seg: 12 })
        .box(0.13, 0.16, 0.085, 0.04, PAL.cream, { at: [0, 0.42, 0.02], seg: 2 });
    },
  },
  driver: {
    id: 'driver',
    grip: 'drill',
    lean: [0.55, 0.55, 0],
    build: (b) => {
      const r = Math.PI / 2;
      b.tube(0.028, 0.02, 0.3, STEEL, { at: [0, 0, 0.17], rot: [r, 0, 0], seg: 8 })
        .tube(0.055, 0.045, 0.07, STEEL2, { at: [0, 0, 0.33], rot: [r, 0, 0], seg: 12 })
        .lathe(
          [
            [0, 0],
            [0.07, 0.01],
            [0.085, 0.06],
            [0.07, 0.12],
            [0.092, 0.24],
            [0.085, 0.36],
            [0.05, 0.42],
            [0, 0.43],
          ],
          PAL.sun,
          { at: [0, 0, 0.35], rot: [r, 0, 0], seg: 12 },
        );
      for (let i = 0; i < 4; i++)
        b.box(0.03, 0.03, 0.22, 0.014, PAL.coral, {
          at: [Math.cos(i * 1.57) * 0.082, Math.sin(i * 1.57) * 0.082, 0.58],
        });
    },
  },
  hammer: {
    id: 'hammer',
    grip: 'swing',
    build: (b) => {
      const r = Math.PI / 2;
      b.tube(0.12, 0.13, 0.1, PAL.coral, { at: [0, 0, 0.05], rot: [r, 0, 0], seg: 16 })
        .tube(0.1, 0.1, 0.24, STEEL, { at: [0, 0, 0.2], rot: [r, 0, 0], seg: 14 })
        .tube(0.13, 0.12, 0.1, PAL.coral, { at: [0, 0, 0.35], rot: [r, 0, 0], seg: 16 })
        .pill(0.045, 0.62, PAL.wood, { at: [0, -0.42, 0.2], seg: 10 })
        .pill(0.056, 0.2, PAL.sun, { at: [0, -0.62, 0.2], seg: 10 });
    },
  },
  block: {
    id: 'block',
    grip: 'follow',
    build: (b) => {
      b.box(0.44, 0.27, 0.05, 0.03, 0xd6a878, { at: [0, 0, 0.03], seg: 2 })
        .box(0.42, 0.25, 0.13, 0.06, PAL.mint, { at: [0, 0, 0.12], seg: 3 })
        .ball(0.09, PAL.cream, { at: [0, 0, 0.2], scale: [1.4, 0.8, 0.7], seg: 12 });
    },
  },
  sponge: {
    id: 'sponge',
    grip: 'follow',
    build: (b) => {
      b.box(0.4, 0.26, 0.18, 0.09, PAL.sun, { at: [0, 0, 0.09], seg: 3 });
      for (let i = 0; i < 7; i++)
        b.ball(0.022, 0xe8a93a, {
          at: [-0.14 + (i % 4) * 0.09, i > 3 ? 0.05 : -0.05, 0.18],
          seg: 6,
          scale: [1, 1, 0.4],
        });
    },
  },
  saw: {
    id: 'saw',
    grip: 'glide',
    build: (b) => {
      b.box(0.86, 0.2, 0.024, 0.01, STEEL, { at: [0.2, 0.1, 0.05] });
      for (let i = 0; i < 13; i++)
        b.cone(0.036, 0.055, STEEL2, {
          at: [-0.2 + i * 0.066, -0.008, 0.05],
          rot: [Math.PI, 0, 0],
          scale: [1, 1, 0.35],
          seg: 4,
        });
      b.box(0.24, 0.3, 0.09, 0.07, PAL.coral, { at: [0.7, 0.14, 0.05], seg: 3 }).box(0.08, 0.13, 0.1, 0.03, PAL.cream, {
        at: [0.7, 0.14, 0.05],
        seg: 2,
      });
    },
  },
  torch: {
    id: 'torch',
    grip: 'glide',
    lean: [0.7, 0.45, 0],
    build: (b) => {
      const r = Math.PI / 2;
      b.cone(0.045, 0.12, 0xffe6a0, { at: [0, 0, 0.05], rot: [-r, 0, 0], seg: 10, pat: 'glow', color2: 0xffd27a })
        .tube(0.05, 0.03, 0.16, PAL.sun, { at: [0, 0, 0.17], rot: [r, 0, 0], seg: 12 })
        .pill(0.062, 0.3, PAL.sky, { at: [0, 0, 0.42], rot: [r, 0, 0], seg: 12 })
        .tube(0.066, 0.066, 0.05, PAL.cream, { at: [0, 0, 0.34], rot: [r, 0, 0], seg: 12 });
    },
  },
  needle: {
    id: 'needle',
    grip: 'glide',
    lean: [0.75, 0.6, 0],
    build: (b) => {
      const r = Math.PI / 2;
      b.tube(0.017, 0.006, 0.46, 0xe9edf6, { at: [0, 0, 0.23], rot: [r, 0, 0], seg: 8 })
        .ring(0.026, 0.01, 0xe9edf6, { at: [0, 0, 0.49], rot: [0, r, 0], seg: 10 })
        .add(
          tubeThrough(
            [
              [0, 0, 0.49, 0.011],
              [0.1, 0.08, 0.6, 0.011],
              [0.02, 0.22, 0.7, 0.011],
              [0.16, 0.3, 0.66, 0.008],
            ],
            12,
            5,
          ),
          PAL.coral,
        )
        .ball(0.05, PAL.pink, { at: [0, 0, 0.4], seg: 10, scale: [1, 1, 0.7] });
    },
  },
  scissors: {
    id: 'scissors',
    grip: 'glide',
    build: (b) => {
      for (const s of [-1, 1])
        b.box(0.05, 0.36, 0.022, 0.01, STEEL, { at: [s * 0.045, 0.12, 0.05 + s * 0.012], rot: [0, 0, s * 0.22] })
          .ring(0.085, 0.028, PAL.coral, { at: [-s * 0.105, 0.42, 0.05], seg: 16, rot: [0, 0, 0] })
          .box(0.045, 0.14, 0.024, 0.01, PAL.coral, { at: [-s * 0.045, 0.31, 0.05], rot: [0, 0, s * 0.34] });
      b.ball(0.03, PAL.sun, { at: [0, 0.25, 0.08], seg: 8 });
    },
  },
  bag: {
    id: 'bag',
    grip: 'glide',
    lean: [0.5, 0.35, 0],
    build: (b) => {
      const r = Math.PI / 2;
      b.cone(0.045, 0.12, STEEL, { at: [0, 0, 0.05], rot: [-r, 0, 0], seg: 10 })
        .lathe(
          [
            [0.03, 0.1],
            [0.1, 0.24],
            [0.17, 0.42],
            [0.15, 0.54],
            [0.05, 0.6],
          ],
          PAL.pink,
          { rot: [r, 0, 0], seg: 14 },
        )
        .ball(0.1, PAL.pink, { at: [0, 0, 0.62], scale: [1.2, 0.7, 0.8], seg: 10 })
        .ring(0.06, 0.018, PAL.cream, { at: [0, 0, 0.585], seg: 12 });
    },
  },
  comb: {
    id: 'comb',
    grip: 'follow',
    build: (b) => {
      b.ball(0.17, PAL.lilac, { at: [0, 0.02, 0.14], scale: [1, 1.35, 0.38], seg: 16 })
        .pill(0.045, 0.3, PAL.lilac, { at: [0, -0.4, 0.14], seg: 10 })
        .ball(0.13, 0xfff0f6, { at: [0, 0.02, 0.1], scale: [1, 1.35, 0.3], seg: 14 });
      for (let i = 0; i < 12; i++)
        b.tube(0.011, 0.011, 0.09, 0xd0b8f2, {
          at: [-0.075 + (i % 3) * 0.075, -0.13 + Math.floor(i / 3) * 0.1, 0.045],
          rot: [Math.PI / 2, 0, 0],
          seg: 5,
        });
    },
  },
  can: {
    id: 'can',
    grip: 'follow',
    lean: [0.35, 0.55, 0],
    build: (b) => {
      b.pill(0.12, 0.24, PAL.cream, { at: [0, -0.2, 0.34], seg: 14 })
        .tube(0.125, 0.125, 0.16, PAL.sky, { at: [0, -0.22, 0.34], seg: 16 })
        .tube(0.06, 0.08, 0.08, STEEL, { at: [0, 0.02, 0.34], seg: 12 })
        .box(0.09, 0.08, 0.13, 0.03, PAL.coral, { at: [0, 0.09, 0.32], seg: 2 })
        .tube(0.02, 0.03, 0.06, STEEL2, { at: [0, 0.09, 0.23], rot: [Math.PI / 2, 0, 0], seg: 8 });
    },
  },
  roller: {
    id: 'roller',
    grip: 'follow',
    build: (b) => {
      b.tube(0.085, 0.085, 0.4, PAL.pink, { at: [0, 0, 0.09], rot: [0, 0, Math.PI / 2], seg: 16 });
      b.add(
        tubeThrough(
          [
            [0.24, 0, 0.09, 0.02],
            [0.28, -0.04, 0.12, 0.02],
            [0.22, -0.16, 0.16, 0.02],
            [0, -0.2, 0.18, 0.022],
            [0, -0.32, 0.2, 0.024],
          ],
          12,
          6,
        ),
        STEEL2,
      ).pill(0.045, 0.2, PAL.sun, { at: [0, -0.46, 0.2], seg: 10 });
    },
  },
  curler: {
    id: 'curler',
    grip: 'glide',
    lean: [0.2, 0.6, 0],
    build: (b) => {
      b.add(coil(0.075, 0.02, 0.32, 4), PAL.pink, { at: [0, 0, 0.12] })
        .tube(0.05, 0.05, 0.36, PAL.cream, { at: [0, 0.16, 0.12], seg: 10 })
        .pill(0.055, 0.2, PAL.lilac, { at: [0, -0.18, 0.12], seg: 10 });
    },
  },
};
/** Where a tool is wanted. Steps fill this in; the hand glides there. */
export interface ToolAim {
  pos: Vector3;
  out: Vector3;
  /** Turn about `out`. */ roll: number;
  /** 0 hovering, 1 pressed on. */ press: number;
  /** Counts up with every notch: a hammer strikes. */ beat: number;
  size: number;
}

const zAxis = new Vector3(0, 0, 1),
  q = new Quaternion(),
  q2 = new Quaternion(),
  p = new Vector3(),
  up = new Vector3(),
  side = new Vector3(),
  hand = new Vector3(),
  basis = new Matrix4();
/** One tool for each side of the picture. */
export class ToolHand {
  private readonly b: Bench;
  private mesh: Mesh | null = null;
  private spec: ToolSpec | null = null;
  readonly aim: ToolAim = { pos: new Vector3(), out: new Vector3(1, 0, 0), roll: 0, press: 0, beat: 0, size: 1 };
  private readonly pop = new Spring(0, 200, 16);
  private wanted = 0;
  private press = 0;
  private strike = 0;
  private seen = 0;
  private spin = 0;
  private fresh = true;
  private readonly geos = new Map<string, BufferGeometry>();
  constructor(b: Bench) {
    this.b = b;
  }
  /** Take this tool in hand (or put it away). */
  put(spec: ToolSpec | null): void {
    this.wanted = spec ? 1 : 0;
    if (!spec || spec === this.spec) return;
    let g = this.geos.get(spec.id);
    if (!g) {
      const k = new Builder();
      spec.build(k);
      g = k.build().geometry;
      this.geos.set(spec.id, g);
    }
    if (!this.mesh) {
      this.mesh = new Mesh(g, toyMat);
      this.mesh.frustumCulled = false;
      this.b.scene.add(this.mesh);
      this.mesh.castShadow = true;
    }
    this.mesh.geometry = g;
    this.spec = spec;
    this.pop.x = 0;
    this.fresh = true;
    this.seen = this.aim.beat;
    this.spin = 0;
    this.strike = 0;
  }
  get inHand(): boolean {
    return this.wanted === 1;
  }
  dispose(): void {
    for (const g of this.geos.values()) g.dispose();
    this.geos.clear();
  }
  /** Point of the tool now, for sparks. */
  tip(out: Vector3): Vector3 {
    return this.mesh ? out.copy(this.mesh.position) : out;
  }
  update(dt: number): void {
    const m = this.mesh,
      s = this.spec,
      a = this.aim;
    if (!m || !s) return;
    const g = this.pop.step(this.wanted, dt);
    m.visible = g > 0.02;
    if (!m.visible) return;
    this.press = damp(this.press, a.press, 16, dt);
    if (a.beat !== this.seen) {
      this.seen = a.beat;
      this.strike = 1;
    }
    this.strike = Math.max(0, this.strike - dt * 4.6);
    const quietMove = Math.sin(this.b.time * 2.4) * 0.02,
      lift = (1 - this.press) * 0.17 + quietMove * (1 - this.press);
    if (s.grip === 'drill') this.spin += dt * (this.press * 16 + 0.4);
    // Upright on the surface: +z along `out`, +y as near to up as it goes.
    up.set(0, 1, 0);
    if (Math.abs(a.out.y) > 0.9) up.set(0, 0, -1);
    side.crossVectors(up, a.out).normalize();
    up.crossVectors(a.out, side);
    q.setFromRotationMatrix(basis.makeBasis(side, up, a.out));
    if (s.lean) {
      q.multiply(q2.setFromAxisAngle(p.set(1, 0, 0), -s.lean[0]));
      q.multiply(q2.setFromAxisAngle(p.set(0, 1, 0), s.lean[1]));
    }
    const roll =
      s.grip === 'spin'
        ? a.roll
        : s.grip === 'drill'
          ? this.spin
          : s.grip === 'glide' || s.grip === 'follow'
            ? a.roll
            : 0;
    if (roll) q.multiply(q2.setFromAxisAngle(zAxis, roll));
    if (s.grip === 'swing') {
      const k = this.strike,
        blow = k > 0.72 ? (1 - k) / 0.28 : k / 0.72,
        back = (1 - this.press * 0.25) * 0.85 * (k > 0 ? 1 - blow : 1);
      hand.set(0, -0.62, 0.2).applyQuaternion(q);
      q.multiply(q2.setFromAxisAngle(p.set(1, 0, 0), back));
      hand.sub(p.set(0, -0.62, 0.2).applyQuaternion(q));
    } else hand.set(0, 0, 0);
    p.copy(a.pos)
      .add(hand)
      .addScaledVector(a.out, s.grip === 'swing' ? 0.06 * (this.strike > 0 ? 0 : 1) : lift);
    if (this.fresh) {
      this.fresh = false;
      m.position.copy(p);
      m.quaternion.copy(q);
    } else {
      const r = s.grip === 'follow' ? 24 : 15;
      m.position.lerp(p, 1 - Math.exp(-r * dt));
      m.quaternion.slerp(q, 1 - Math.exp(-(s.grip === 'swing' ? 60 : 20) * dt));
    }
    m.scale.setScalar(clamp(g, 0.001, 1.3) * (s.size ?? 1) * a.size);
  }
}

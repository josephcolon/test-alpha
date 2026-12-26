/** What all machine projects share: wheels, the GO post, ground that rolls by, eyes, and the plan of a visit. */
import { DynamicDrawUsage, Group, InstancedMesh, Object3D, Vector3 } from 'three';
import { clamp, easeOutBack } from '../../../core/math.ts';
import { PAL } from '../../../render/palette.ts';
import { Builder, instances, type PatternId } from '../../../render/toy.ts';
import type { Bench } from '../../bench.ts';
import { HUES, hexOf, pot, tile } from '../../items.ts';
import { prism, shapeBadge } from '../../shapes.ts';
import type { TestOpts } from '../../steps/index.ts';
import type { TraySpec } from '../../tray.ts';
import type { V3 } from '../../types.ts';

export const Q = Math.PI / 2;
export const v = new Vector3(), v2 = new Vector3();
export const STEEL = 0xd3d8e6, FRAME = 0x6f6888;

/** Hubs a wheel may have. All read well from far away. */
export const HUBS = ['disc', 'spokes', 'flower', 'star', 'heart', 'dots'] as const;
export type Hub = (typeof HUBS)[number];
const HUB_COLOR: Record<Hub, number> = { disc: PAL.sun, spokes: PAL.sky, flower: PAL.pink, star: PAL.sun, heart: PAL.coral, dots: PAL.mint };
/** A wheel about the x axis, both sides the same. `lugs` for soft ground. */
export function wheel(b: Builder, r: number, wide: number, hub: Hub, o: { lugs?: number; at?: V3; seg?: number } = {}): void {
  const at = o.at ?? [0, 0, 0], side: V3 = [0, 0, Q], c = HUB_COLOR[hub];
  const p = (x: number, y: number, z: number): V3 => [at[0] + x, at[1] + y, at[2] + z];
  b.ring(r * 0.72, r * 0.27, PAL.tyre, { at, rot: [0, Q, 0], scale: [1, 1, wide / (r * 0.54)], seg: o.seg ?? 22 });
  b.tube(r * 0.62, r * 0.62, wide * 0.8, hub === 'spokes' ? PAL.cream : c, { at, rot: side, seg: 20 });
  for (let i = 0; i < (o.lugs ?? 0); i++) {
    const a = (i / o.lugs!) * Math.PI * 2;
    b.box(wide * 1.02, r * 0.13, r * 0.13, r * 0.04, 0x6d6684, { at: p(0, Math.cos(a) * r * 0.965, Math.sin(a) * r * 0.965), rot: [a, 0, 0] });
  }
  for (const s of [-1, 1]) {
    const x = s * wide * 0.41, turn: V3 = [0, s * Q, 0];
    if (hub === 'flower' || hub === 'star' || hub === 'heart') b.add(shapeBadge(hub, r * 0.45, r * 0.1, 30), hub === 'star' ? PAL.coral : PAL.cream, { at: p(x, 0, 0), rot: turn });
    else if (hub === 'spokes') for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; b.box(r * 0.08, r * 0.46, r * 0.13, r * 0.04, c, { at: p(x, Math.cos(a) * r * 0.32, Math.sin(a) * r * 0.32), rot: [a, 0, 0] }); }
    else if (hub === 'dots') for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; b.ball(r * 0.1, PAL.cream, { at: p(x, Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.4), scale: [0.5, 1, 1], seg: 8 }); }
    b.ball(r * 0.17, hub === 'disc' || hub === 'star' ? PAL.cream : PAL.sun, { at: p(x * 1.08, 0, 0), scale: [0.5, 1, 1], seg: 10 });
  }
}

/** The knob that switches a machine on: big, green, and it goes down. */
export function goPost(b: Bench, at: V3): TestOpts['lever'] & { group: Group } {
  const group = new Group(), knob = new Builder().tube(0.2, 0.23, 0.13, PAL.leaf, { seg: 22 }).ball(0.19, PAL.leaf, { at: [0, 0.06, 0], scale: [1, 0.35, 1], seg: 18 })
    .add(prism(0.085, 0, 0.03, 3), PAL.cream, { at: [0, 0.14, 0], rot: [-Q, 0, 0] }).mesh();
  group.add(new Builder().tube(0.08, 0.12, 0.62, PAL.cream, { at: [0, 0.31, 0], seg: 12 }).tube(0.29, 0.31, 0.12, PAL.sun, { at: [0, 0.66, 0], seg: 22 })
    .tube(0.3, 0.32, 0.07, 0xb8adcf, { at: [0, 0.035, 0], seg: 18 }).mesh(), knob);
  group.position.set(at[0], at[1], at[2]);
  knob.position.y = 0.78;
  group.visible = false;
  b.table.add(group);
  return {
    group, on: group, at: [0, 0.85, 0], r: 0.32,
    show: (p, kick) => {
      group.visible = true;
      knob.position.y = 0.78 - p * 0.05 - Math.max(0, kick) * 0.06;
    },
  };
}

/** Things that roll by under a machine on the spot and may change as they pass it (`grown` 0..1). One draw call. */
export class Belt {
  readonly mesh: InstancedMesh;
  private readonly x: Float32Array;
  private readonly z: Float32Array;
  private readonly k: Float32Array;
  private readonly o = new Object3D();
  constructor(b: Bench, build: (b: Builder) => void, n: number, private readonly half: number, depth: number, private readonly size: (x: number) => number, private readonly turn = 1.7) {
    const k = new Builder();
    build(k);
    this.mesh = instances(k.build(), n);
    this.mesh.count = n;
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.x = new Float32Array(n);
    this.z = new Float32Array(n);
    this.k = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      this.x[i] = -half + ((i + b.rng.next() * 0.5) / n) * half * 2;
      this.z[i] = (((i * 7) % 3) - 1) * depth + (b.rng.next() - 0.5) * depth * 0.3;
      this.k[i] = 0.8 + b.rng.next() * 0.4;
    }
    this.mesh.visible = false;
    b.table.add(this.mesh);
    this.update(0);
  }
  /** Move by `way` to the right. */
  update(way: number): void {
    const { o, half } = this;
    for (let i = 0; i < this.x.length; i++) {
      this.x[i]! += way;
      if (this.x[i]! > half) this.x[i]! -= half * 2;
      if (this.x[i]! < -half) this.x[i]! += half * 2;
      const x = this.x[i]!, edge = clamp((half - Math.abs(x)) * 2.5, 0, 1), s = this.size(x) * this.k[i]! * edge;
      o.position.set(x, 0, this.z[i]!);
      o.rotation.y = i * this.turn;
      o.scale.setScalar(Math.max(0.0001, s));
      o.updateMatrix();
      this.mesh.setMatrixAt(i, o.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Pots and pattern tiles for painting whole parts; two children get the same number of each. */
export function paintItems(b: Bench, n = 4): { items: TraySpec[]; ink: number } {
  const two = b.players === 2, hues = b.varyHues('hue', HUES, two ? 4 : Math.min(6, n + (b.level > 2 ? 1 : 0))), pats = b.vary('pat', ['stripes', 'dots', 'checks', 'waves', 'stars'], 2) as PatternId[], ink = PAL.cream;
  return {
    ink,
    items: two
      ? [pot(hues[0]!, { half: 0 }), pot(hues[1]!, { half: 0 }), tile(pats[0]!, PAL.coral, ink, { half: 0 }), pot(hues[2]!, { half: 1 }), pot(hues[3]!, { half: 1 }), tile(pats[1]!, PAL.sky, ink, { half: 1 })]
      : [...hues.map((h) => pot(h)), tile(pats[0]!, PAL.coral, ink, { gap: true }), tile(pats[1]!, PAL.sky, ink)],
  };
}
/** `hue:mint` or `pat:dots` as what a Piece can wear. */
export const wearing = (item: string): { hue?: number; pat?: PatternId } => {
  const [kind, id] = item.split(':') as [string, string];
  return kind === 'hue' ? { hue: hexOf(id) } : { pat: id as PatternId };
};
/** The colours of all parts for the save: `{ hood: [0xffc94d, 'dots'] }`. */
export type Coat = Record<string, [number, PatternId]>;
export const coatOf = (x: unknown, part: string, d: number): { hue: number; pat: PatternId } => {
  const c = (x && typeof x === 'object' ? (x as Record<string, unknown>)[part] : null) as unknown;
  const ok = Array.isArray(c) && typeof c[0] === 'number' && c[0] >= 0 && c[0] <= 0xffffff;
  return { hue: ok ? (c as [number])[0] : d, pat: ok && ['stripes', 'dots', 'checks', 'waves', 'stars'].includes((c as unknown[])[1] as string) ? ((c as unknown[])[1] as PatternId) : 'plain' };
};

/** Something new pops into being: grows a little too big and settles. */
export function pop(b: Bench, o: Object3D, sec = 0.4, size = 1): void {
  o.visible = true;
  b.tween(sec, (k) => o.scale.setScalar(Math.max(0.001, easeOutBack(k)) * size));
}
/** Little white puffs from a chimney. */
export function puff(b: Bench, from: Object3D, at: V3, size = 0.1, color = 0xffffff): void {
  from.updateWorldMatrix(true, false);
  from.localToWorld(v.set(at[0], at[1], at[2]));
  b.fx.dot(v, { n: 2, color, size, out: 0.25, up: 0.9, fall: -0.03, life: 1, spread: 0.05 });
}
/** Take from `all` in this order what is drawn, with `must` always in. */
export function pickJobs<T extends string>(b: Bench, all: readonly T[], must: readonly T[], may: readonly T[], n: number, key = 'jobs'): T[] {
  const kept = b.store['~plan'] as T[] | undefined;
  if (Array.isArray(kept) && kept.length && kept.every((j) => all.includes(j))) return kept;
  const got = new Set<T>(must), drawn: T[] = [];
  for (const j of b.order(key, may)) if (drawn.length < n) { drawn.push(j); got.add(j); }
  b.used(key, drawn, may.length);
  const plan = all.filter((j) => got.has(j));
  b.store['~plan'] = plan;
  return plan;
}
/** A blinking pair of big eyes; give it time. */
export function blink(eyes: Object3D, t: number): void {
  const k = (t % 3.9) / 0.17;
  eyes.scale.y = k < 1 ? 1 - Math.sin(k * Math.PI) * 0.88 : 1;
}

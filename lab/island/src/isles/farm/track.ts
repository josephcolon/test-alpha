/**
 * The rails. Three pieces: EAST runs from the north points round by the mill, the jetty and the
 * river to the south points; from there WEST goes the long way round the field, the hay yard and
 * the houses, and SHORT goes straight up between barn and kitchen. East + west or east + short is
 * always a whole round, so a train can never come to an end.
 */
import { BoxGeometry, CatmullRomCurve3, Vector3 } from 'three';
import { clamp, turn } from '../../core/math.ts';
import { PAL } from '../../render/palette.ts';
import { Builder } from '../../render/toy.ts';

type Pt = readonly [number, number];
const NORTH: Pt = [-3.4, -16.2], SOUTH: Pt = [-1.6, 4.4];
const EAST: readonly Pt[] = [NORTH, [1.4, -16.7], [8, -16.6], [14, -15.6], [18.4, -13.4], [20, -9.6], [19.9, -4], [20.2, 1], [20.4, 5.4], [18.6, 9.8], [15, 13], [10, 14.6], [4, 14.6], [0, 12.6], [-1.6, 9], SOUTH];
const WEST: readonly Pt[] = [SOUTH, [-2.6, 1], [-6, -0.9], [-12, -1], [-20, -1.1], [-26, -2.2], [-28.6, -5.4], [-27.6, -10.4], [-23.6, -14.4], [-17, -16.2], [-9, -16.6], NORTH];
const SHORT: readonly Pt[] = [SOUTH, [-2, 0.6], [-3.2, -4], [-3.9, -9], [-3.8, -13], NORTH];
export const POINTS = { x: SOUTH[0], z: SOUTH[1] } as const;

/** Where trains stop: which piece, a point near it, and what lies there. */
export const STOPS = [
  { id: 'jetty', x: 20.4, z: 5.4 },
  { id: 'field', x: -1.6, z: 9 },
  { id: 'yard', x: -22.6, z: -1.3 },
  { id: 'mill', x: 18.9, z: -12.7 },
] as const;
export type StopId = (typeof STOPS)[number]['id'];

const GAP = 0.5;
export interface Place { x: number; y: number; z: number; yaw: number; pitch: number }

/** One piece of rail as points half a unit apart. */
export class Rail {
  readonly long: number;
  private readonly n: number;
  private readonly p: Float32Array;

  constructor(pts: readonly Pt[], ground: (x: number, z: number) => number, before: Pt, after: Pt) {
    // Neighbours on both ends make the joints smooth.
    const curve = new CatmullRomCurve3([before, ...pts, after].map((q) => new Vector3(q[0], 0, q[1])), false, 'centripetal'), all: Vector3[] = [];
    const first = 1 / (pts.length + 1), last = 1 - first, steps = pts.length * 60;
    for (let i = 0; i <= steps; i++) all.push(curve.getPoint(first + ((last - first) * i) / steps));
    let long = 0;
    for (let i = 1; i < all.length; i++) long += all[i]!.distanceTo(all[i - 1]!);
    this.n = Math.round(long / GAP) + 1;
    this.long = long;
    this.p = new Float32Array(this.n * 3);
    const step = long / (this.n - 1);
    let k = 0, walked = 0;
    for (let i = 0; i < this.n; i++) {
      const want = i * step;
      while (k < all.length - 2 && walked + all[k + 1]!.distanceTo(all[k]!) < want) { walked += all[k + 1]!.distanceTo(all[k]!); k++; }
      const a = all[k]!, b = all[k + 1]!, t = clamp((want - walked) / (b.distanceTo(a) || 1), 0, 1);
      this.p[i * 3] = a.x + (b.x - a.x) * t;
      this.p[i * 3 + 2] = a.z + (b.z - a.z) * t;
    }
    // Over the water a low bridge; elsewhere a soft line over the bumps.
    for (let i = 0; i < this.n; i++) this.p[i * 3 + 1] = Math.max(0.62, ground(this.p[i * 3]!, this.p[i * 3 + 2]!) + 0.06);
    for (let r = 0; r < 14; r++) for (let i = 1; i < this.n - 1; i++) this.p[i * 3 + 1] = Math.max(this.p[i * 3 + 1]!, (this.p[i * 3 - 2]! + this.p[i * 3 + 4]!) / 2);
  }

  at(d: number, o: Place): Place {
    const f = clamp((d / this.long) * (this.n - 1), 0, this.n - 1.001), i = f | 0, t = f - i, p = this.p, a = i * 3, b = a + 3;
    const x = p[b]! - p[a]!, z = p[b + 2]! - p[a + 2]!, y = p[b + 1]! - p[a + 1]!;
    o.x = p[a]! + x * t;
    o.y = p[a + 1]! + y * t;
    o.z = p[a + 2]! + z * t;
    o.yaw = Math.atan2(x, z);
    // A little of the next direction, so that nothing jerks from piece to piece.
    if (i < this.n - 2) o.yaw += turn(o.yaw, Math.atan2(p[b + 3]! - p[b]!, p[b + 5]! - p[b + 2]!)) * t;
    o.pitch = -Math.atan2(y, Math.hypot(x, z));
    return o;
  }

  /** How far along the point nearest to (x, z) is. */
  near(x: number, z: number): number {
    let best = 0, bd = 1e9;
    for (let i = 0; i < this.n; i++) { const d = (this.p[i * 3]! - x) ** 2 + (this.p[i * 3 + 2]! - z) ** 2; if (d < bd) { bd = d; best = i; } }
    return (best / (this.n - 1)) * this.long;
  }
}

export interface Rails { east: Rail; west: Rail; short: Rail }
export function layRails(ground: (x: number, z: number) => number): Rails {
  return { east: new Rail(EAST, ground, [-6, -16.4], [-2.2, 1.8]), west: new Rail(WEST, ground, [-1.6, 7], [0, -16.6]), short: new Rail(SHORT, ground, [-1.6, 7], [0, -16.6]) };
}

/** Is this spot on or beside the rails? For everything that is planted. */
export function onTrack(x: number, z: number, r: number): boolean {
  for (const line of [EAST, WEST, SHORT]) for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1]!, [bx, bz] = line[i]!, dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    if (Math.hypot(x - ax - dx * t, z - az - dz * t) < r) return true;
  }
  return false;
}

/** Rails and sleepers of one piece. `side` says which builder a spot belongs to, so that only what is in sight is drawn. */
export function railModels(r: Rail, ground: (x: number, z: number) => number, side: (x: number, z: number) => Builder): void {
  const q: Place = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  for (let k = 0, d = 0.45; d < r.long; d += 0.9, k++) {
    r.at(d, q);
    const b = side(q.x, q.z), low = ground(q.x, q.z);
    b.add(new BoxGeometry(1.7, 0.1, 0.34), k % 2 ? PAL.wood : 0xd6a676, { at: [q.x, q.y - 0.04, q.z], rot: [q.pitch, q.yaw, 0] });
    if (q.y - low > 0.45 && k % 2) for (const s of [-1, 1]) b.tube(0.1, 0.12, q.y - low + 0.3, PAL.woodDark, { at: [q.x + Math.cos(q.yaw) * s * 0.62, (q.y + low) / 2 - 0.15, q.z - Math.sin(q.yaw) * s * 0.62], seg: 5 });
  }
  const n = Math.ceil(r.long / 1.6), step = r.long / n;
  for (let i = 0; i < n; i++) {
    r.at((i + 0.5) * step, q);
    for (const s of [-1, 1]) side(q.x, q.z).add(plank(step + 0.05), 0xb9bfd2, { at: [q.x + Math.cos(q.yaw) * s * 0.52, q.y + 0.06, q.z - Math.sin(q.yaw) * s * 0.52], rot: [q.pitch, q.yaw, 0] });
  }
}
/** One rail, a plain bar. */
const plank = (long: number): BoxGeometry => new BoxGeometry(0.1, 0.12, long);

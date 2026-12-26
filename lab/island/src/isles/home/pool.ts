/**
 * One mesh for everything small at home that comes, goes and moves: plants, baskets, pets, made
 * things on the lawn, garlands on the house. Each has a slot of its own in the same buffers, so the
 * whole of it is one draw call and one more for its shadows. A slot gets any model that a Builder
 * can make, and is moved by writing its corners: only when it really moved.
 */
import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Euler, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import type { Island } from '../../island.ts';
import { toyMat, type Model } from '../../render/toy.ts';

/** Corners of a model by themselves, however it was put together. */
export interface Shape {
  pos: Float32Array;
  nor: Float32Array;
  col: Float32Array;
  pat: Float32Array;
  index: ArrayLike<number>;
  /** From here to there the colour of the slot counts instead of its own: the part called 'dye'. */
  dye: readonly [number, number];
}

export function shapeOf(m: Model): Shape {
  const g = m.geometry, take = (n: string): Float32Array => g.getAttribute(n).array as Float32Array, d = m.parts.dye;
  return { pos: take('position'), nor: take('normal'), col: take('color'), pat: take('pat'), index: g.getIndex()!.array, dye: d ? [d.start, d.start + d.count] : [0, 0] };
}

/** The same corners with fewer triangles: for pictures from far away, and for shadows, whose edges are soft anyway. */
interface Rough { far: Uint16Array; vast: Uint16Array; shadow: Uint16Array }
const roughs = new WeakMap<Shape, Rough>();
function roughOf(o: Shape): Rough {
  let k = roughs.get(o);
  if (k) return k;
  let r = 0;
  for (let i = 0; i < o.pos.length; i++) r = Math.max(r, Math.abs(o.pos[i]!));
  roughs.set(o, (k = { far: melted(o, r * 0.075, true), vast: melted(o, r * 0.16, true), shadow: melted(o, r * 0.2, false) }));
  return k;
}
/** Corners in the same cell of a grid become one. With `hue` only those of one colour, so that a face keeps its eyes. */
function melted(o: Shape, cell: number, hue: boolean): Uint16Array {
  const seen = new Map<string, number>(), { pos: P, col: C } = o, n = P.length / 3, to = new Uint16Array(n), out: number[] = [];
  for (let i = 0; i < n; i++) {
    const at = i * 3, key = `${Math.round(P[at]! / cell)},${Math.round(P[at + 1]! / cell)},${Math.round(P[at + 2]! / cell)}` + (hue ? `,${Math.round(C[at]! * 15)},${Math.round(C[at + 1]! * 15)},${Math.round(C[at + 2]! * 15)}` : '');
    const known = seen.get(key);
    if (known === undefined) seen.set(key, i);
    to[i] = known ?? i;
  }
  const had = new Set<number>();
  for (let i = 0; i + 2 < o.index.length; i += 3) {
    const a = to[o.index[i]!]!, b = to[o.index[i + 1]!]!, d = to[o.index[i + 2]!]!;
    if (a === b || b === d || a === d) continue;
    // The same three corners the same way round are one triangle.
    const lo = Math.min(a, b, d), [x, y] = lo === a ? [b, d] : lo === b ? [d, a] : [a, b], id = (lo * 1024 + x) * 1024 + y;
    if (had.has(id)) continue;
    had.add(id);
    out.push(a, b, d);
  }
  return new Uint16Array(out);
}

const m4 = new Matrix4(), q = new Quaternion(), e = new Euler(), v = new Vector3(), s = new Vector3(), c = new Color();

export class Slot {
  x = 0;
  y = -50;
  z = 0;
  yaw = 0;
  pitch = 0;
  roll = 0;
  size = 1;
  /** Taller or flatter than wide. */
  tall = 1;
  shape: Shape | null = null;
  /** @internal */ readonly from: number;
  /** @internal */ readonly room: number;
  /** @internal */ dirty = false;
  /** Has a shadow, however far away the picture is. */
  readonly big: boolean;
  private readonly pool: Pool;

  constructor(pool: Pool, from: number, room: number, big: boolean) {
    this.pool = pool;
    this.from = from;
    this.room = room;
    this.big = big;
  }

  /** What stands here; null for nothing. */
  wear(shape: Shape | null, tint = 0xffffff): void {
    if (shape && shape.pos.length / 3 > this.room) {
      // Loud for whoever builds a new model but no child is ever stopped by it.
      console.error(`home pool: ${shape.pos.length / 3} corners do not fit into ${this.room}`);
      shape = null;
    }
    this.shape = shape;
    this.pool.recut = true;
    if (!shape) return;
    const { col, pat } = this.pool, at = this.from;
    col.set(shape.col, at * 3);
    pat.set(shape.pat, at * 4);
    c.set(tint);
    for (let i = shape.dye[0]; i < shape.dye[1]; i++) {
      col[(at + i) * 3] = c.r;
      col[(at + i) * 3 + 1] = c.g;
      col[(at + i) * 3 + 2] = c.b;
    }
    this.pool.painted = true;
    this.dirty = true;
  }

  put(x: number, y: number, z: number, yaw = this.yaw, size = this.size, tall = this.tall, pitch = this.pitch, roll = this.roll): void {
    if (x === this.x && y === this.y && z === this.z && yaw === this.yaw && size === this.size && tall === this.tall && pitch === this.pitch && roll === this.roll) return;
    if (this.y < -20 !== y < -20) this.pool.recut = true;
    this.x = x;
    this.y = y;
    this.z = z;
    this.yaw = yaw;
    this.size = size;
    this.tall = tall;
    this.pitch = pitch;
    this.roll = roll;
    this.dirty = true;
  }

  /** @internal Write the corners. */
  write(pos: Float32Array, nor: Float32Array): void {
    this.dirty = false;
    const o = this.shape;
    if (!o) return;
    const n = o.pos.length, at = this.from * 3, wide = Math.max(0.001, this.size);
    m4.compose(v.set(this.x, this.y, this.z), q.setFromEuler(e.set(this.pitch, this.yaw, this.roll, 'YXZ')), s.set(wide, Math.max(0.001, this.size * this.tall), wide));
    const M = m4.elements, a = M[0]!, b = M[1]!, d = M[2]!, f = M[4]!, g = M[5]!, h = M[6]!, k = M[8]!, l = M[9]!, r = M[10]!, tx = M[12]!, ty = M[13]!, tz = M[14]!, P = o.pos, N = o.nor, w = 1 / wide;
    for (let i = 0; i < n; i += 3) {
      const x = P[i]!, y = P[i + 1]!, z = P[i + 2]!, u = N[i]!, t = N[i + 1]!, j = N[i + 2]!;
      pos[at + i] = a * x + f * y + k * z + tx;
      pos[at + i + 1] = b * x + g * y + l * z + ty;
      pos[at + i + 2] = d * x + h * y + r * z + tz;
      nor[at + i] = (a * u + f * t + k * j) * w;
      nor[at + i + 1] = (b * u + g * t + l * j) * w;
      nor[at + i + 2] = (d * u + h * t + r * j) * w;
    }
  }
}

export class Pool {
  readonly mesh: Mesh;
  readonly slots: Slot[] = [];
  readonly col: Float32Array;
  readonly pat: Float32Array;
  /** @internal */ painted = false;
  /** @internal */ recut = true;
  private readonly pos: BufferAttribute;
  private readonly nor: BufferAttribute;
  private readonly index: BufferAttribute;
  private used = 0;
  /** @internal */ seen = 0;
  /** @internal */ cast = 0;
  private wasFar = 0;
  private vx = 1e9;
  private vz = 0;
  private vr = 0;
  /** The same object every time, so that nothing is made while the game runs. */
  private readonly range = { start: 0, count: 0 };

  constructor(corners: number, triangles: number) {
    const g = new BufferGeometry(), a = (n: number): BufferAttribute => { const t = new BufferAttribute(new Float32Array(corners * n), n); t.setUsage(DynamicDrawUsage); return t; };
    this.pos = a(3);
    this.nor = a(3);
    const col = a(3), pat = a(4);
    this.col = col.array as Float32Array;
    this.pat = pat.array as Float32Array;
    this.index = new BufferAttribute(new Uint16Array(triangles * 3), 1);
    this.index.setUsage(DynamicDrawUsage);
    g.setAttribute('position', this.pos);
    g.setAttribute('normal', this.nor);
    g.setAttribute('color', col);
    g.setAttribute('pat', pat);
    g.setIndex(this.index);
    // Its own list of triangles changes all the time: a coarser one for far pictures would be wrong at once.
    g.setDrawRange(0, 0);
    this.mesh = new Mesh(g, toyMat);
    this.mesh.name = 'home pool';
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    // One list of triangles for the picture, and behind it a much shorter one for the shadows.
    this.mesh.onBeforeShadow = () => g.setDrawRange(this.seen, this.cast);
    this.mesh.onAfterShadow = () => g.setDrawRange(0, this.seen);
  }

  /** Room for models of up to `corners` corners. `big` things keep their shadow from any distance. */
  slot(corners: number, big = false): Slot {
    const o = new Slot(this, this.used, corners, big);
    this.used += corners;
    if (this.used * 3 > this.pos.array.length) throw new Error('home pool: full');
    this.slots.push(o);
    return o;
  }

  /** Once per picture: write what moved, and list what can be seen. */
  sync(x: number, z: number, r: number, far: number): void {
    let lo = 1e9, hi = -1;
    const P = this.pos.array as Float32Array, N = this.nor.array as Float32Array;
    for (let i = 0; i < this.slots.length; i++) {
      const o = this.slots[i]!;
      if (!o.dirty || !o.shape) continue;
      o.write(P, N);
      lo = Math.min(lo, o.from);
      hi = Math.max(hi, o.from + o.shape.pos.length / 3);
    }
    if (hi > lo) {
      this.range.start = lo * 3;
      this.range.count = (hi - lo) * 3;
      for (let k = 0; k < 2; k++) {
        const t = k ? this.nor : this.pos;
        // Not shown yet: what was written then still has to go along.
        if (t.updateRanges.length) t.updateRanges.length = 0;
        if (this.sent) t.updateRanges.push(this.range);
        t.needsUpdate = true;
      }
    }
    if (this.painted) {
      this.painted = false;
      this.mesh.geometry.getAttribute('color').needsUpdate = true;
      this.mesh.geometry.getAttribute('pat').needsUpdate = true;
    }
    // Something may have walked into the picture while the camera stood still.
    if (hi > lo && ++this.moves > 20) this.recut = true;
    if (this.recut || far !== this.wasFar || Math.abs(x - this.vx) + Math.abs(z - this.vz) > 1.5 || Math.abs(r - this.vr) > 1.5) this.cut(x, z, r, far);
    this.sent = this.mesh.visible;
  }
  /** Whether the last picture had it: only then the graphics card knows everything but the newest range. */
  private sent = false;
  private moves = 0;

  private cut(x: number, z: number, r: number, far: number): void {
    this.recut = false;
    this.moves = 0;
    this.vx = x;
    this.vz = z;
    this.vr = r;
    this.wasFar = far;
    this.seen = this.fill(0, x, z, r, far, false);
    this.cast = this.fill(this.seen, x, z, r, far, true);
    this.index.needsUpdate = true;
    this.mesh.geometry.setDrawRange(0, this.seen);
    this.mesh.visible = this.seen > 0;
  }

  /** Lists the triangles of everything near enough, from place `at` on. Returns how many corners that were. */
  private fill(at: number, x: number, z: number, r: number, far: number, shadow: boolean): number {
    const I = this.index.array as Uint16Array;
    let n = at;
    for (let i = 0; i < this.slots.length; i++) {
      const o = this.slots[i]!, g = o.shape;
      // With the whole isle in the picture the shadow of a tulip is a single dot.
      if (!g || o.y < -20 || (shadow && far > 1 && !o.big)) continue;
      const dz = o.z - z;
      if (Math.abs(o.x - x) > r + 2 || dz < -r - 2 || dz > r * 0.6 + 2) continue;
      const list = shadow ? roughOf(g).shadow : far > 1 ? roughOf(g).vast : far ? roughOf(g).far : g.index;
      if (n + list.length > I.length) break;
      for (let k = 0; k < list.length; k++) I[n + k] = list[k]! + o.from;
      n += list.length;
    }
    return n - at;
  }
}

const pools = new WeakMap<Island, Pool>();
/** The one pool of this home. */
export function poolOf(is: Island): Pool {
  let p = pools.get(is);
  if (!p) {
    pools.set(is, (p = new Pool(46000, 64000)));
    is.scene.add(p.mesh);
  }
  return p;
}
/** Draws the pool; install it last. */
export const installPool = (is: Island): { id: string; draw: () => void; state: () => unknown } => {
  const p = poolOf(is);
  return {
    id: 'pool',
    draw: () => {
      const { camera } = is, half = Math.tan((camera.cam.fov * Math.PI) / 360);
      p.sync(camera.focus.x, camera.focus.z, camera.dist * half * Math.max(1, camera.cam.aspect) * 1.25 + 2, camera.dist > 32 ? 2 : camera.dist > 21 ? 1 : 0);
    },
    state: () => ({ slots: p.slots.length, corners: p.slots.reduce((n, s) => Math.max(n, s.from + s.room), 0), drawn: p.seen / 3, shadows: p.cast / 3 }),
  };
};

/**
 * Small copies of big models. What is made in a workshop has ten or thirty thousand corners, because
 * there it fills the screen. On the lawn it is as big as a thumbnail and a dozen of them stand side
 * by side, so its corners are gathered in the cells of a grid until few enough are left.
 */
import { Color, Matrix4, Vector3, type InstancedMesh, type Material, type Mesh, type Object3D } from 'three';
import type { Shape } from './pool.ts';

interface Raw { p: number[]; c: number[]; t: number[]; index: number[] }

const v = new Vector3(), m4 = new Matrix4(), c = new Color();

/** All triangles of everything that can be seen, in one place. */
function gather(o: Object3D): Raw {
  const out: Raw = { p: [], c: [], t: [], index: [] };
  o.updateWorldMatrix(true, true);
  o.traverseVisible((k) => {
    const m = k as InstancedMesh;
    if (!m.isMesh) return;
    const mat = m.material as Material & { color?: Color };
    // Glass, glow and shadows say nothing in a small copy.
    if (Array.isArray(mat) || mat.transparent || mat.colorWrite === false || !mat.visible) return;
    const g = m.geometry, pos = g.getAttribute('position'), col = g.getAttribute('color'), pat = g.getAttribute('pat'), idx = g.getIndex();
    const { start } = g.drawRange, count = Math.min(g.drawRange.count, idx ? idx.count : pos.count);
    for (let i = 0, n = m.isInstancedMesh ? m.count : 1; i < n; i++) {
      m4.copy(m.matrixWorld);
      if (m.isInstancedMesh) { const own = new Matrix4(); m.getMatrixAt(i, own); m4.multiply(own); }
      const base = out.p.length / 3, tint = m.instanceColor ? c.fromBufferAttribute(m.instanceColor, i).clone() : new Color(1, 1, 1);
      if (mat.color) tint.multiply(mat.color);
      for (let k2 = 0; k2 < pos.count; k2++) {
        v.fromBufferAttribute(pos, k2).applyMatrix4(m4);
        out.p.push(v.x, v.y, v.z);
        out.c.push((col ? col.getX(k2) : 1) * tint.r, (col ? col.getY(k2) : 1) * tint.g, (col ? col.getZ(k2) : 1) * tint.b);
        out.t.push(pat ? pat.getX(k2) : 0, pat ? pat.getY(k2) : 0, pat ? pat.getZ(k2) : 0, pat ? pat.getW(k2) : 0);
      }
      for (let k2 = start; k2 < start + count; k2++) out.index.push(base + (idx ? idx.getX(k2) : k2));
    }
  });
  return out;
}

/** One corner for each colour in each cell. */
function cluster(r: Raw, cell: number): { n: number; p: number[]; from: number[]; index: number[] } {
  const seen = new Map<string, number>(), to = new Int32Array(r.p.length / 3).fill(-1), sum: number[] = [], many: number[] = [], from: number[] = [], index: number[] = [];
  const at = (i: number): number => {
    if (to[i]! >= 0) return to[i]!;
    const q = (k: number): number => Math.round(r.p[i * 3 + k]! / cell), h = (k: number): number => Math.round(r.c[i * 3 + k]! * 12);
    const key = `${q(0)},${q(1)},${q(2)},${h(0)},${h(1)},${h(2)},${r.t[i * 4]}`;
    let n = seen.get(key);
    if (n === undefined) { n = many.length; seen.set(key, n); many.push(0); sum.push(0, 0, 0); from.push(i); }
    for (let k = 0; k < 3; k++) sum[n * 3 + k]! += r.p[i * 3 + k]!;
    many[n]!++;
    return (to[i] = n);
  };
  const had = new Set<string>();
  for (let i = 0; i + 2 < r.index.length; i += 3) {
    const a = at(r.index[i]!), b = at(r.index[i + 1]!), d = at(r.index[i + 2]!);
    if (a === b || b === d || a === d) continue;
    const key = [a, b, d].sort((x, y) => x - y).join();
    if (had.has(key)) continue;
    had.add(key);
    index.push(a, b, d);
  }
  return { n: many.length, p: sum.map((s, i) => s / many[Math.floor(i / 3)]!), from, index };
}

/** A copy with at most `corners` corners, `wide` units wide (or high), standing on y = 0. */
export function simplify(o: Object3D, corners: number, wide: number): Shape | null {
  const r = gather(o);
  if (!r.index.length) return null;
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const i of r.index) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k]!, r.p[i * 3 + k]!); hi[k] = Math.max(hi[k]!, r.p[i * 3 + k]!); }
  const big = Math.max(hi[0]! - lo[0]!, hi[1]! - lo[1]!, hi[2]! - lo[2]!) || 1;
  let cell = big / 40, s = cluster(r, cell);
  for (let i = 0; i < 14 && s.n > corners; i++) s = cluster(r, (cell *= 1.17));
  if (s.n > corners) return null;
  const k = wide / big, pos = new Float32Array(s.n * 3), nor = new Float32Array(s.n * 3), col = new Float32Array(s.n * 3), pat = new Float32Array(s.n * 4);
  for (let i = 0; i < s.n; i++) {
    pos[i * 3] = (s.p[i * 3]! - (lo[0]! + hi[0]!) / 2) * k;
    pos[i * 3 + 1] = (s.p[i * 3 + 1]! - lo[1]!) * k;
    pos[i * 3 + 2] = (s.p[i * 3 + 2]! - (lo[2]! + hi[2]!) / 2) * k;
    for (let j = 0; j < 3; j++) col[i * 3 + j] = r.c[s.from[i]! * 3 + j]!;
    for (let j = 0; j < 4; j++) pat[i * 4 + j] = r.t[s.from[i]! * 4 + j]!;
  }
  smooth(pos, nor, s.index);
  return { pos, nor, col, pat, index: s.index, dye: [0, 0] };
}

/** Normals from the triangles round each corner, big ones counting more. */
function smooth(pos: Float32Array, nor: Float32Array, index: readonly number[]): void {
  const a = new Vector3(), b = new Vector3(), d = new Vector3();
  for (let i = 0; i < index.length; i += 3) {
    a.fromArray(pos, index[i]! * 3);
    b.fromArray(pos, index[i + 1]! * 3).sub(a);
    d.fromArray(pos, index[i + 2]! * 3).sub(a);
    b.cross(d);
    for (let k = 0; k < 3; k++) { const at = index[i + k]! * 3; nor[at]! += b.x; nor[at + 1]! += b.y; nor[at + 2]! += b.z; }
  }
  for (let i = 0; i < nor.length; i += 3) a.fromArray(nor, i).normalize().toArray(nor, i);
}

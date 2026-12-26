/**
 * Far pictures. When the camera steps back to hold two heroes that are far
 * apart, a corner of a crate is a pixel wide and most triangles are wasted.
 * Every model then draws with a second list of triangles, in which corners
 * closer together than GRID are one. The points themselves are shared, so paint
 * and patterns stay as they are, and nothing has to be drawn by hand twice.
 */
import { BufferAttribute, Mesh, type BufferGeometry, type Object3D } from 'three';

/** How close corners melt together, in units. A unit is about 24 px when the camera is that far away. */
const GRID = 0.1;
/** Heroes are always looked at: only what nobody can see at all. */
const FINE = 0.065;
/** Smaller models are not worth it. */
const LEAST = 240;

interface Pair { fine: BufferAttribute; rough: BufferAttribute }

/** The list of triangles with near corners melted, or null when that saves little. */
export function melt(g: BufferGeometry, grid = GRID): BufferAttribute | null {
  const index = g.getIndex();
  if (!index || index.count < LEAST * 3) return null;
  const P = g.getAttribute('position'), N = g.getAttribute('normal'), C = g.getAttribute('color'), T = g.getAttribute('pat');
  const first = new Map<string, number>(), to = new Uint32Array(P.count);
  const cell = (v: number): number => Math.round(v / grid);
  for (let i = 0; i < P.count; i++) {
    // Only corners that look the same way and have the same colour may become one, so edges and stripes stay crisp.
    const way = Math.round(N.getX(i)) * 9 + Math.round(N.getY(i)) * 3 + Math.round(N.getZ(i));
    const hue = Math.round(C.getX(i) * 31) * 1024 + Math.round(C.getY(i) * 31) * 32 + Math.round(C.getZ(i) * 31);
    const key = `${cell(P.getX(i))},${cell(P.getY(i))},${cell(P.getZ(i))},${way},${hue},${T.getW(i)}`;
    const known = first.get(key);
    if (known === undefined) first.set(key, i);
    to[i] = known ?? i;
  }
  const out: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = to[index.getX(i)]!, b = to[index.getX(i + 1)]!, c = to[index.getX(i + 2)]!;
    if (a !== b && b !== c && a !== c) out.push(a, b, c);
  }
  if (!out.length || out.length > index.count * 0.85) return null;
  return new BufferAttribute(P.count > 65535 ? new Uint32Array(out) : new Uint16Array(out), 1);
}

export class FarModels {
  private readonly known = new Map<BufferGeometry, Pair | null>();
  private far = false;
  private readonly root: Object3D;
  /** The heroes. */
  private readonly keep: readonly Object3D[];

  constructor(root: Object3D, keep: readonly Object3D[]) {
    this.root = root;
    this.keep = keep;
    this.learn(root);
  }

  private learn(o: Object3D, hero = false): void {
    hero ||= this.keep.includes(o);
    if (o instanceof Mesh) {
      const g = o.geometry as BufferGeometry;
      // Only finished models of the toy kind; anything that is drawn in part or grows looks after itself.
      if (!this.known.has(g) && g.getAttribute('pat') && g.getAttribute('normal') && g.getAttribute('color') && g.drawRange.count === Infinity) {
        const rough = melt(g, hero ? FINE : GRID);
        this.known.set(g, rough ? { fine: g.getIndex()!, rough } : null);
        if (rough) g.addEventListener('dispose', this.forget);
      }
    }
    for (const child of o.children) this.learn(child, hero);
  }

  private readonly forget = (e: { target: BufferGeometry }): void => {
    e.target.removeEventListener('dispose', this.forget);
    this.known.delete(e.target);
  };

  /** Called for every picture; does something only when the camera crosses over. */
  set(far: boolean): void {
    if (far === this.far) return;
    this.far = far;
    // Things that came since the isle was built (a bloom, something made).
    if (far) this.learn(this.root);
    for (const [g, pair] of this.known) if (pair) g.setIndex(far ? pair.rough : pair.fine);
  }

  /** Give both lists back; the renderer only forgets the one in use. */
  dispose(): void {
    for (const [g, pair] of this.known) {
      if (!pair) continue;
      g.removeEventListener('dispose', this.forget);
      g.setIndex(pair.rough);
      g.dispose();
      g.setIndex(pair.fine);
      g.dispose();
    }
    this.known.clear();
  }
}

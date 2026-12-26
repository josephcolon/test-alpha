/**
 * One picture call instead of ten. Things that never move, never change colour and are never thrown
 * away (a jetty, a porch, pots of paint, a row of flags) are marked with fixed(mesh) where they are
 * built. When the whole isle stands, bake() melts all of them that lie near each other into one mesh.
 * Do not mark anything that is painted, squashed, hidden or swayed, and keep no hand on the mesh:
 * it is gone afterwards.
 */
import { BufferAttribute, BufferGeometry, Mesh, Sphere, Vector3, type InstancedMesh, type Material, type Object3D, type Scene } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Edge of the squares that are melted together, in units: about half a picture wide. */
const SQUARE = 16;

export function fixed<T extends Mesh>(m: T): T {
  m.userData.fixed = true;
  return m;
}

/**
 * Many of one kind are normally always drawn, because nobody knows where they are. When all of them
 * stay within `r` units of one place, say so: out of sight they then cost nothing.
 */
export function stayPut(m: InstancedMesh, x: number, y: number, z: number, r: number): void {
  m.boundingSphere = new Sphere(new Vector3(x, y, z), r);
  m.frustumCulled = true;
}

const ball = new Sphere();

export function bake(scene: Scene): void {
  const heaps = new Map<string, Mesh[]>();
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!(o instanceof Mesh) || !o.userData.fixed) return;
    // Some pieces are built around the middle of the isle: what counts is where the thing itself is.
    const g = o.geometry as BufferGeometry;
    if (!g.boundingSphere) g.computeBoundingSphere();
    const at = ball.copy(g.boundingSphere!).applyMatrix4(o.matrixWorld).center, material = o.material as Material;
    // Stand-ins for shadows cost next to nothing: all of them in one.
    const where = o.castShadow ? '' : `${Math.round(at.x / SQUARE)},${Math.round(at.z / SQUARE)}`;
    const key = `${material.uuid} ${o.castShadow} ${o.receiveShadow} ${where}`, heap = heaps.get(key);
    if (heap) heap.push(o);
    else heaps.set(key, [o]);
  });
  for (const heap of heaps.values()) {
    if (heap.length < 2) continue;
    const first = heap[0]!, parts = heap.map((m) => plain(m));
    const g = mergeGeometries(parts);
    for (const p of parts) p.dispose();
    if (!g) continue;
    g.computeBoundingSphere();
    const all = new Mesh(g, first.material);
    all.castShadow = first.castShadow;
    all.receiveShadow = first.receiveShadow;
    all.name = first.castShadow ? 'shade' : 'fixed';
    for (const m of heap) lift(m);
    scene.add(all);
  }
}

/** A copy where the thing stands, with an index, so that all kinds of pieces fit together. */
function plain(m: Mesh): BufferGeometry {
  const g = (m.geometry as BufferGeometry).clone().applyMatrix4(m.matrixWorld);
  if (!g.getIndex()) {
    const n = g.getAttribute('position').count, list = new Uint32Array(n);
    for (let i = 0; i < n; i++) list[i] = i;
    g.setIndex(new BufferAttribute(list, 1));
  }
  return g;
}

/** Take a melted mesh out; whatever hangs on it (its shadow, if that sways) stays where it is. */
function lift(m: Mesh): void {
  const up: Object3D | null = m.parent;
  m.geometry.dispose();
  if (!up) return;
  for (const child of [...m.children]) up.attach(child);
  up.remove(m);
}

/**
 * What the friends of an isle wear: outfits from the fashion house and the knitting basket.
 * They are kept for the whole journey: a cat that was dressed is dressed wherever cats live.
 * Clothes are sewn into the friend's own two meshes, and what they cover is left out, so a dressed
 * friend costs no draw call and hardly any triangles more than a bare one.
 */
import { BufferAttribute, BufferGeometry } from 'three';
import { Builder } from '../render/toy.ts';
import { buildFriendHat, buildOutfit, covered, fitOf, readOutfit, type Outfit } from '../bench/looks/outfit.ts';
import type { Island } from '../island.ts';
import type { Friend } from './friends.ts';

const KEY = 'outfits';

export class Wardrobe {
  private readonly is: Island;
  /** The bare meshes, to change clothes. */
  private readonly bare = new Map<Friend, { body: BufferGeometry; head: BufferGeometry }>();
  /** The same clothes twice: with every button for near, and light ones for when the camera sees half the isle. */
  private readonly sets = new Map<Friend, { near: BufferGeometry[]; far: BufferGeometry[] }>();
  private far = false;
  constructor(is: Island) {
    this.is = is;
  }

  of(kind: string): Outfit | null {
    return readOutfit(this.is.global.record<unknown>(KEY)[kind]);
  }

  keep(kind: string, outfit: unknown): void {
    const all = this.is.global.record<unknown>(KEY);
    if (outfit) all[kind] = outfit; else delete all[kind];
    this.is.global.set(KEY, all);
  }

  /** Each frame, with the distance of the camera. Changes only now and then, and costs nothing in between. */
  update(dist: number): void {
    const far = dist > (this.far ? 20 : 22);
    if (far === this.far) return;
    this.far = far;
    for (const f of this.sets.keys()) this.change(f);
  }

  private change(f: Friend): void {
    const s = this.sets.get(f);
    if (!s) return;
    const [body, head] = this.far ? s.far : s.near;
    f.body.geometry = body!;
    f.head.geometry = head!;
  }

  /** Put on what is kept for this friend. An odd save must not cost the child the isle. */
  wear(f: Friend): void {
    try {
      const o = this.of(f.kind), was = this.bare.get(f);
      if (!o && !was) return;
      const bare = was ?? { body: f.body.geometry, head: f.head.geometry };
      this.bare.set(f, bare);
      const old = this.sets.get(f);
      if (old) for (const g of [...old.near, ...old.far]) if (g !== bare.body && g !== bare.head) g.dispose();
      this.sets.delete(f);
      f.body.geometry = bare.body;
      f.head.geometry = bare.head;
      if (!o) return;
      const fit = fitOf(bare.body, f.look.neck), under = o.cut ? covered(o, fit) : null;
      const [near, far] = [false, true].map((away) => {
        const cloth = new Builder(), hat = new Builder();
        buildOutfit({ cloth: null, toy: cloth, far: away }, o, !away, fit);
        if (o.hat) buildFriendHat(hat, o.hat, f.look.crown, away ? 5 : 9);
        return [away && !o.cut ? bare.body : joined(bare.body, cloth, under), o.hat ? joined(bare.head, hat, null) : bare.head];
      }) as [BufferGeometry[], BufferGeometry[]];
      this.sets.set(f, { near, far });
      this.change(f);
    } catch (e) {
      console.error('outfit of ' + f.kind, e);
    }
  }
}

/** One geometry of two; triangles of the first whose corners are all `hidden` are left out. */
function joined(a: BufferGeometry, add: Builder, hidden: ((x: number, y: number, z: number) => boolean) | null): BufferGeometry {
  const b = add.build().geometry, out = new BufferGeometry(), P = a.getAttribute('position'), n = P.count;
  for (const name of ['position', 'normal', 'color', 'pat']) {
    const p = a.getAttribute(name) as BufferAttribute, q = b.getAttribute(name) as BufferAttribute, all = new Float32Array(p.array.length + q.array.length);
    all.set(p.array);
    all.set(q.array, p.array.length);
    out.setAttribute(name, new BufferAttribute(all, p.itemSize));
  }
  const I = a.getIndex()!, J = b.getIndex()!, idx: number[] = [], under: boolean[] = [];
  if (hidden) for (let i = 0; i < n; i++) under[i] = hidden(P.getX(i), P.getY(i), P.getZ(i));
  for (let i = 0; i < I.count; i += 3) {
    const x = I.getX(i), y = I.getX(i + 1), z = I.getX(i + 2);
    if (!(under[x] && under[y] && under[z])) idx.push(x, y, z);
  }
  for (let i = 0; i < J.count; i++) idx.push(n + J.getX(i));
  out.setIndex(idx);
  out.computeBoundingSphere();
  b.dispose();
  return out;
}

/** What the unicorn wears after the dressing tower: plain JSON, and a function that dresses any unicorn model. */
import { InstancedMesh, type InstancedBufferGeometry, Matrix4, Mesh, Quaternion, Vector3, BufferAttribute } from 'three';
import { clamp, damp } from '../../core/math.ts';
import { Builder, toyMat } from '../../render/toy.ts';
import type { HeroRig } from '../types.ts';
import { ClothBuilder, FUR_SHELLS, FabricMats } from './fabric.ts';
import {
  COLLARS,
  addSewn,
  addTrim,
  buildCollar,
  buildGarment,
  buildWarmer,
  readExtra,
  readGarment,
  type CollarId,
  type Extra,
  type Garment,
} from './garments.ts';
import { Hair, STYLES, type HairLook } from './hair.ts';
import { gem, gemAt, hatOf } from './hats.ts';
import { buildCap, buildNeck, buildTiara, readCrafts, type Crafts } from './craft.ts';

export interface UnicornLook {
  v: 1;
  garment: Garment | null;
  collar: (Extra & { id: CollarId }) | null;
  legs: Extra | null;
  hair: HairLook | null;
  hat: string | null;
  gems: (number | null)[];
  /** Knitted and jewelled things (craft.ts). A cap or a tiara takes the place of the hat. */ craft?: Crafts | null;
}
export const plainUnicorn = (): UnicornLook => ({
  v: 1,
  garment: null,
  collar: null,
  legs: null,
  hair: null,
  hat: null,
  gems: [],
});
export function readUnicorn(d: unknown): UnicornLook {
  const o = plainUnicorn(),
    x = (d && typeof d === 'object' ? d : {}) as Partial<UnicornLook>;
  o.garment = readGarment(x.garment);
  o.legs = readExtra(x.legs);
  const c = readExtra(x.collar);
  if (c)
    o.collar = {
      ...c,
      id: COLLARS.includes((x.collar as { id: CollarId }).id) ? (x.collar as { id: CollarId }).id : 'ruff',
    };
  const h = x.hair;
  if (
    h &&
    typeof h === 'object' &&
    Array.isArray(h.hues) &&
    h.hues.length === 3 &&
    h.hues.every((q) => typeof q === 'number')
  )
    o.hair = {
      style: STYLES.includes(h.style) ? h.style : 'loose',
      hues: [h.hues[0], h.hues[1], h.hues[2]],
      tip: typeof h.tip === 'number' ? h.tip : null,
    };
  o.hat = hatOf(x.hat)?.id ?? null;
  const craft = readCrafts(x.craft);
  if (craft) o.craft = craft;
  if (Array.isArray(x.gems)) o.gems = x.gems.slice(0, 8).map((g) => (typeof g === 'number' ? g : null));
  return o;
}
const LEGS = ['legFL', 'legFR', 'legBL', 'legBR'],
  at = new Vector3(),
  was = new Vector3(),
  q = new Quaternion(),
  zero = new Matrix4().makeScale(0, 0, 0);

export class UnicornDress {
  readonly rig: HeroRig;
  readonly look: UnicornLook;
  readonly mats = new FabricMats();
  private cloth: Mesh | null = null;
  private fur: Mesh | null = null;
  private legs: InstancedMesh | null = null;
  private hat: Mesh | null = null;
  private readonly sync0: () => void;
  mane: Mesh | null = null;
  tail: Mesh | null = null;
  private readonly heads: { mesh: Mesh; index: BufferAttribute | null } | null = null;
  private bald: BufferAttribute | null = null;
  private readonly last = new Vector3();
  private fresh = true;
  private readonly ownTail: Mesh | null;
  /** The bench draws the trim by itself while it is sewn. */
  trim = true;
  /** Lifts loose cloth while she turns, 0..1. */
  flare = 0;
  private lift = 0;
  constructor(rig: HeroRig, look: UnicornLook) {
    this.rig = rig;
    this.look = look;
    this.sync0 = rig.sync.bind(rig);
    rig.sync = () => {
      this.sync0();
      this.sync();
    };
    const h = rig.skins.find((s) => s.id === 'head');
    this.ownTail = (rig.parts.tail as Mesh | undefined) ?? null;
    if (h) {
      // the same head without its mane, for when hair of our own goes on
      const g = h.model.geometry,
        I = g.getIndex()!,
        p = h.model.parts.mane;
      this.heads = { mesh: h.mesh, index: I };
      if (p) {
        const keep: number[] = [];
        for (let i = 0; i < I.count; i += 3) {
          const a = I.getX(i);
          if (a < p.start || a >= p.start + p.count) keep.push(a, I.getX(i + 1), I.getX(i + 2));
        }
        this.bald = new BufferAttribute(new Uint16Array(keep), 1);
      }
    }
    this.dress();
    this.hair();
    this.hats();
  }
  private drop(m: Mesh | null): null {
    if (m) {
      m.removeFromParent();
      m.geometry.dispose();
      if (m instanceof InstancedMesh) m.dispose();
    }
    return null;
  }
  private onlyBeads = false;
  /** Garment, collar and leg warmers again, after a change. */
  dress(): void {
    const l = this.look,
      flat = new ClothBuilder(),
      fur = new ClothBuilder(),
      into = (f: string): ClothBuilder => (f === 'fur' ? fur : flat);
    this.cloth = this.drop(this.cloth);
    this.fur = this.drop(this.fur);
    this.legs = this.drop(this.legs) as null;
    if (l.garment) {
      const g = l.garment;
      if (g.fabric === 'fur' && !g.own) {
        buildGarment(fur, { ...g, sewn: [] }, false);
        const top = { ...g };
        sewnOnly(flat, top, this.trim);
      } else buildGarment(flat, g, this.trim);
    }
    if (l.collar) buildCollar(into(l.collar.own ? l.collar.own.fabric : l.collar.fabric), l.collar.id, l.collar);
    this.onlyBeads = flat.empty && !fur.empty;
    if (l.craft?.neck) {
      const beads = new Builder();
      buildNeck(beads, 'unicorn', l.craft.neck);
      flat.model(beads.build().geometry);
    }
    if (!flat.empty) {
      const m = new Mesh(flat.build(), this.mats.flat);
      m.receiveShadow = true;
      m.name = 'cloth';
      m.frustumCulled = false;
      this.rig.body.add(m);
      this.cloth = m;
    }
    if (!fur.empty) {
      const m = new Mesh(fur.build(FUR_SHELLS), this.mats.fur);
      m.receiveShadow = true;
      m.name = 'cloth';
      m.frustumCulled = false;
      this.rig.body.add(m);
      this.fur = m;
    }
    if (l.legs) {
      const b = new ClothBuilder();
      buildWarmer(b, l.legs);
      const m = new InstancedMesh(b.build(), this.mats.legs, 4);
      m.frustumCulled = false;
      m.receiveShadow = true;
      this.rig.body.add(m);
      this.legs = m;
    }
    this.sync();
  }
  /** Far away the fur needs only its skin and its first layer, and nobody misses the shadow of a hat. */
  far(on: boolean): void {
    const g = this.fur?.geometry as InstancedBufferGeometry | undefined;
    if (g?.isInstancedBufferGeometry) g.instanceCount = on ? 2 : FUR_SHELLS;
    if (this.hat) this.hat.castShadow = !on;
    // Beads over fur are a mesh of their own: a few pixels from there, so they save their draw call.
    if (this.cloth && this.onlyBeads) this.cloth.visible = !on;
  }
  /** What stamps can be pressed on. */
  get sheets(): Mesh[] {
    return [this.cloth, this.fur].filter((m): m is Mesh => !!m);
  }
  hair(): void {
    this.mane = this.drop(this.mane);
    this.tail = this.drop(this.tail);
    const h = this.look.hair,
      H = this.heads;
    if (H && this.bald) H.mesh.geometry.setIndex(h ? this.bald : H.index);
    if (this.ownTail) {
      const g = this.ownTail.geometry;
      g.setDrawRange(0, h ? 0 : Infinity);
    }
    if (!h || !H) return;
    const a = new Hair('mane', h.style),
      b = new Hair('tail', h.style);
    a.color(h.hues, h.tip);
    b.color(h.hues, h.tip);
    this.mane = new Mesh(a.geometry, toyMat);
    this.tail = new Mesh(b.geometry, toyMat);
    for (const m of [this.mane, this.tail]) m.receiveShadow = true;
    H.mesh.add(this.mane);
    this.ownTail?.add(this.tail);
  }
  hats(): void {
    this.hat = this.drop(this.hat);
    const h = hatOf(this.look.hat),
      s = this.rig.slots.hat,
      made = this.look.craft,
      b = new Builder();
    if (!s || !(h || made?.cap || made?.tiara)) return;
    if (made?.cap) buildCap(b, made.cap, 0, 0, 1);
    else if (made?.tiara) buildTiara(b, made.tiara, 0, 0, 1);
    else h!.build(b);
    if (h && !made?.cap && !made?.tiara) h.gems.forEach((g, i) => {
      const c = this.look.gems[i];
      if (typeof c !== 'number') return;
      const p = gemAt(h, i);
      gem(b, c, p, g[0]);
      gem(b, c, [-p[0], p[1], p[2]], -g[0]);
    });
    const m = b.mesh(toyMat, true);
    m.rotation.x = -0.2;
    m.position.set(0, 0.0, -0.02);
    m.name = 'hat';
    s.add(m);
    this.hat = m;
  }
  get hatMesh(): Mesh | null {
    return this.hat;
  }
  private sync(): void {
    const m = this.legs;
    if (!m) return;
    for (let i = 0; i < 4; i++) {
      const o = this.rig.parts[LEGS[i]!];
      m.setMatrixAt(i, o ? o.matrix : zero);
    }
    m.instanceMatrix.needsUpdate = true;
  }
  /** Loose cloth trails behind the way she moves. Call once a step. */
  update(dt: number): void {
    const b = this.rig.body;
    b.updateWorldMatrix(true, false);
    at.setFromMatrixPosition(b.matrixWorld);
    if (this.fresh || dt <= 0) {
      this.fresh = false;
      this.last.copy(at);
      return;
    }
    was.copy(at).sub(this.last).divideScalar(Math.max(dt, 0.001));
    this.last.copy(at);
    if (was.lengthSq() > 900) was.set(0, 0, 0);
    b.getWorldQuaternion(q).invert();
    was.applyQuaternion(q);
    const L = this.mats.lag.value;
    L.x = damp(L.x, clamp(-was.x * 0.06, -0.3, 0.3), 5, dt);
    this.lift = damp(this.lift, this.flare * 0.3, 3, dt);
    L.y = damp(L.y, this.lift + clamp(-was.y * 0.05 + Math.abs(was.z) * 0.022, -0.2, 0.28), 5, dt);
    L.z = damp(L.z, clamp(-was.z * 0.06, -0.42, 0.25), 5, dt);
  }
  dispose(): void {
    this.look.hair = null;
    this.hair();
    this.cloth = this.drop(this.cloth);
    this.fur = this.drop(this.fur);
    this.legs = this.drop(this.legs) as null;
    this.hat = this.drop(this.hat);
    this.mats.dispose();
    this.rig.sync = this.sync0;
  }
}
/** Everything that sits on a fur garment is not fur itself. */
function sewnOnly(b: ClothBuilder, g: Garment, trim: boolean): void {
  for (const s of g.sewn) addSewn(b, g, s);
  if (trim) addTrim(b, g);
}

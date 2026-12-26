/** What a truck looks like after the garage: plain JSON, and a function that puts it on any truck model. */
import { InstancedMesh, Matrix4, Mesh, type Object3D } from 'three';
import { Builder, instances, toyMat, type PatternId } from '../../render/toy.ts';
import type { HeroRig } from '../types.ts';
import { Coat, type CoatPattern } from './coat.ts';
import { buildCap, buildFlag, buildNeck, buildTiara, readCrafts, type Crafts } from './craft.ts';
import { gadgetOf, wheelOf, type GadgetSlot } from './truckparts.ts';

export interface TruckLook {
  v: 1;
  /** Front and back pair. */
  wheels: [string, string];
  roof: string | null;
  nose: string | null;
  tail: string | null;
  /** The sprayed picture (see Coat.save) and a pattern for each big part. */
  spray: string | null;
  patterns: CoatPattern;
  /** What runs under the cab: only seen in the garage. */
  engine: string[];
  /** Knitted and jewelled things (craft.ts). */ craft?: Crafts | null;
}
export const plainTruck = (): TruckLook => ({
  v: 1,
  wheels: ['round', 'round'],
  roof: null,
  nose: null,
  tail: null,
  spray: null,
  patterns: {},
  engine: [],
});
/** Any old JSON made safe. */
export function readTruck(d: unknown): TruckLook {
  const o = plainTruck(),
    x = (d && typeof d === 'object' ? d : {}) as Partial<TruckLook>;
  if (Array.isArray(x.wheels)) o.wheels = [wheelOf(x.wheels[0]).id, wheelOf(x.wheels[1]).id];
  o.roof = gadgetOf('roof', x.roof)?.id ?? null;
  o.nose = gadgetOf('nose', x.nose)?.id ?? null;
  o.tail = gadgetOf('tail', x.tail)?.id ?? null;
  const craft = readCrafts(x.craft);
  if (craft) o.craft = craft;
  if (typeof x.spray === 'string') o.spray = x.spray;
  if (x.patterns && typeof x.patterns === 'object')
    for (const [k, p] of Object.entries(x.patterns))
      if (Array.isArray(p) && typeof p[0] === 'string' && typeof p[1] === 'number')
        o.patterns[k] = [p[0] as PatternId, p[1]];
  if (Array.isArray(x.engine)) o.engine = x.engine.filter((e): e is string => typeof e === 'string');
  return o;
}
const m4 = new Matrix4(),
  HOLD = ['wheelFL', 'wheelFR', 'wheelBL', 'wheelBR'],
  SLOTS: readonly GadgetSlot[] = ['roof', 'nose', 'tail'];

/** A truck that wears a look. The bench changes it piece by piece; the island only calls `applyTruckLook`. */
export class TruckDress {
  readonly rig: HeroRig;
  readonly coat: Coat;
  readonly look: TruckLook;
  private readonly split: boolean;
  /** For the bench: how far each axle's wheels are off (0 on, 1 gone) and how much air is in them (1 full). */
  readonly gone = [0, 0];
  readonly air = [1, 1];
  readonly bounce = [0, 0];
  private readonly stock: InstancedMesh | null = null;
  private readonly stockSync: () => void;
  private readonly wheels: (InstancedMesh | null)[] = [null, null];
  private readonly things: Partial<Record<GadgetSlot | 'all', Mesh>> = {};
  private roofOn: Object3D;
  constructor(rig: HeroRig, look: TruckLook, split = false) {
    this.rig = rig;
    this.look = look;
    this.split = split;
    this.roofOn = rig.body;
    let found: InstancedMesh | null = null;
    for (const c of rig.root.children) if (c instanceof InstancedMesh) found ??= c;
    this.stock = found;
    this.stockSync = rig.sync.bind(rig);
    if (found) found.visible = false;
    rig.sync = () => this.sync();
    this.coat = new Coat(rig);
    if (look.spray) this.coat.load(look.spray);
    for (const [p, d] of Object.entries(look.patterns)) if (d) this.coat.pattern(p, d[0], d[1]);
    this.rebuild();
    this.gadgets();
  }
  /** On the bench each axle is its own model; outside equal wheels share one draw call. */
  private rebuild(): void {
    for (const w of this.wheels)
      if (w) {
        w.removeFromParent();
        w.geometry.dispose();
        w.dispose();
      }
    this.wheels[0] = this.wheels[1] = null;
    const [f, r] = this.look.wheels,
      one = !this.split && f === r;
    for (const a of one ? [0] : [0, 1]) {
      const b = new Builder();
      wheelOf(this.look.wheels[a]).build(b);
      const m = instances(b.build(), one ? 4 : 2, toyMat, false);
      m.count = one ? 4 : 2;
      this.rig.root.add(m);
      this.wheels[a] = m;
    }
    this.sync();
  }
  wheel(axle: 0 | 1, id: string): void {
    this.look.wheels[axle] = wheelOf(id).id;
    this.rebuild();
  }
  private sync(): void {
    const one = !this.wheels[1];
    for (let i = 0; i < 4; i++) {
      const o = this.rig.parts[HOLD[i]!];
      if (!o) continue;
      const a = i < 2 ? 0 : 1,
        m = this.wheels[one ? 0 : a];
      if (!m) continue;
      o.updateMatrix();
      m4.copy(o.matrix);
      const e = m4.elements,
        r = wheelOf(this.look.wheels[a]).r,
        air = this.air[a]!,
        b = this.bounce[a]!,
        s = Math.max(0.0001, 1 - this.gone[a]!),
        y = (0.74 + 0.26 * air) * (1 + b * 0.12) * s,
        x = (1.16 - 0.16 * air) * (1 - b * 0.06) * s;
      // Squash across the world's axes, whatever way the wheel is turned; soft tyres stand lower.
      e[1]! *= y;
      e[5]! *= y;
      e[9]! *= y;
      e[0]! *= x;
      e[4]! *= x;
      e[8]! *= x;
      e[2]! *= s;
      e[6]! *= s;
      e[10]! *= s;
      e[13] = e[13]! + (r - 0.47) - r * (1 - (0.74 + 0.26 * air));
      m.setMatrixAt(one ? i : i & 1, m4);
    }
    for (const m of this.wheels) if (m) m.instanceMatrix.needsUpdate = true;
  }
  /** On the bench the roof hangs on the cab, which can tip forward. */
  roofParent(o: Object3D): void {
    this.roofOn = o;
    this.gadgets();
  }
  gadget(slot: GadgetSlot, id: string | null): void {
    this.look[slot] = gadgetOf(slot, id)?.id ?? null;
    this.gadgets();
  }
  private gadgets(): void {
    for (const m of Object.values(this.things))
      if (m) {
        m.removeFromParent();
        m.geometry.dispose();
      }
    for (const k of Object.keys(this.things)) delete this.things[k as GadgetSlot];
    const all = new Builder();
    let any = false;
    const made = this.look.craft;
    if (made) {
      if (made.cap) buildCap(all, made.cap, 2.12, 0.52, 1.35);
      else if (made.tiara) buildTiara(all, made.tiara, 2.14, 0.52, 1.5);
      if (made.neck) buildNeck(all, 'truck', made.neck);
      if (made.flag) buildFlag(all, made.flag);
      any = !!(made.cap || made.tiara || made.neck || made.flag);
    }
    for (const s of SLOTS) {
      // Whatever sits on the roof last is what everybody sees.
      const g = s === 'roof' && (made?.cap || made?.tiara) ? null : gadgetOf(s, this.look[s]);
      if (!g) continue;
      if (this.split) {
        const b = new Builder();
        g.build(b);
        const m = b.mesh(toyMat, true);
        (s === 'roof' ? this.roofOn : this.rig.body).add(m);
        this.things[s] = m;
      } else {
        g.build(all);
        any = true;
      }
    }
    if (any) {
      const m = all.mesh(toyMat, false);
      this.rig.body.add(m);
      this.things.all = m;
    }
  }
  thing(slot: GadgetSlot): Mesh | undefined {
    return this.things[slot];
  }
  /** A brush went over one part: what was sprayed there is gone. Null when there was nothing. */
  over(part: string): { spray: string | null; patterns: CoatPattern } | null {
    const { coat } = this;
    if (!coat.patterns[part] && coat.cover === 0) return null;
    coat.wipe(part);
    return { spray: coat.cover > 0 ? coat.save() : null, patterns: { ...coat.patterns } };
  }
  dispose(): void {
    for (const w of this.wheels)
      if (w) {
        w.removeFromParent();
        w.geometry.dispose();
        w.dispose();
      }
    for (const m of Object.values(this.things))
      if (m) {
        m.removeFromParent();
        m.geometry.dispose();
      }
    this.coat.dispose();
    if (this.stock) this.stock.visible = true;
    this.rig.sync = this.stockSync;
    this.rig.sync();
  }
}

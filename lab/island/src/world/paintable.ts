/**
 * Things that can be coloured. Sleeping things are pale and grey; one touch
 * wakes them and the colour runs over them from the point of the touch. Each
 * named part of the model can carry its own colour and pattern. Everything is
 * remembered.
 */
import { BufferAttribute, Color, DynamicDrawUsage, Matrix4, Mesh, Vector3, type Object3D } from 'three';
import type { Events } from '../core/events.ts';
import type { Save } from '../core/save.ts';
import type { Who } from '../core/types.ts';
import { PATTERN, type Model, type PatternId } from '../render/toy.ts';

export interface Coat { color: number; pattern?: PatternId; color2?: number }
interface Saved { awake: boolean; coats: Record<string, Coat> }
const c = new Color(), p = new Vector3(), m = new Matrix4();
export interface PaintableSpec {
  id: string; mesh: Mesh; model: Model;
  /** Parts a brush colours when no part is named, in turn: the first stroke takes the first, and so on. */
  parts: string[];
  /** Starts grey. */
  grey?: boolean;
  /** How near a hero has to be, from the middle of the thing. */
  reach?: number;
}
export class Paintable {
  readonly id: string; readonly mesh: Mesh; readonly model: Model; readonly parts: readonly string[]; readonly reach: number;
  awake: boolean; readonly coats: Record<string, Coat> = {};
  private readonly own: Float32Array; private readonly ownPat: Float32Array; private readonly toC: Float32Array; private readonly toP: Float32Array; private readonly far: Float32Array;
  private front = -1; private speed = 1; private end = 0; private turn = 0;
  constructor(s: PaintableSpec) {
    this.id = s.id; this.mesh = s.mesh; this.model = s.model; this.parts = s.parts; this.reach = s.reach ?? 3; this.awake = !s.grey;
    const col = s.model.geometry.getAttribute('color') as BufferAttribute, pat = s.model.geometry.getAttribute('pat') as BufferAttribute;
    col.setUsage(DynamicDrawUsage); pat.setUsage(DynamicDrawUsage);
    this.own = (col.array as Float32Array).slice(); this.ownPat = (pat.array as Float32Array).slice(); this.toC = this.own.slice(); this.toP = this.ownPat.slice(); this.far = new Float32Array(col.count);
    if (!this.awake) this.now();
  }
  where(out: Vector3): Vector3 { return this.mesh.getWorldPosition(out); }
  private aim(): void {
    this.toC.set(this.own); this.toP.set(this.ownPat);
    for (const [name, coat] of Object.entries(this.coats)) {
      const part = this.model.parts[name]; if (!part) continue;
      c.set(coat.color); const r = c.r, g = c.g, b = c.b; c.set(coat.color2 ?? 0xfff6e4); const id = PATTERN[coat.pattern ?? 'plain'];
      for (let i = part.start; i < part.start + part.count; i++) { if (this.ownPat[i * 4 + 3]! > 7.5) continue; this.toC[i * 3] = r; this.toC[i * 3 + 1] = g; this.toC[i * 3 + 2] = b; this.toP[i * 4] = c.r; this.toP[i * 4 + 1] = c.g; this.toP[i * 4 + 2] = c.b; this.toP[i * 4 + 3] = id; }
    }
    if (!this.awake) for (let i = 0; i < this.toC.length; i += 3) { const l = this.toC[i]! * 0.3 + this.toC[i + 1]! * 0.55 + this.toC[i + 2]! * 0.15, v = 0.32 + l * 0.42; this.toC[i] = v * 0.98; this.toC[i + 1] = v; this.toC[i + 2] = v * 1.07; }
    if (!this.awake) for (let i = 3; i < this.toP.length; i += 4) if (this.toP[i]! > 0.5 && this.toP[i]! < 6.5) this.toP[i] = 0;
  }
  /** Show the final colours at once. */
  now(): void {
    this.aim(); const g = this.model.geometry, C = g.getAttribute('color') as BufferAttribute, P = g.getAttribute('pat') as BufferAttribute;
    (C.array as Float32Array).set(this.toC); (P.array as Float32Array).set(this.toP); C.needsUpdate = P.needsUpdate = true; this.front = -1;
  }
  /** Let the new colours run over it, from a point in the world. */
  run(from: { x: number; y?: number; z: number } | null, sec = 0.9): void {
    this.aim(); this.mesh.updateWorldMatrix(true, false); m.copy(this.mesh.matrixWorld).invert();
    p.set(from ? from.x : this.mesh.matrixWorld.elements[12]!, from?.y ?? 0.3, from ? from.z : this.mesh.matrixWorld.elements[14]!).applyMatrix4(m);
    const P = this.model.geometry.getAttribute('position') as BufferAttribute, A = P.array as Float32Array; let near = 1e9, far = 0;
    for (let i = 0; i < P.count; i++) { const d = Math.hypot(A[i * 3]! - p.x, A[i * 3 + 1]! - p.y, A[i * 3 + 2]! - p.z); this.far[i] = d; if (d < near) near = d; if (d > far) far = d; }
    this.front = near; this.end = far + 1; this.speed = (this.end - near) / sec;
  }
  get running(): boolean { return this.front >= 0; }
  nextPart(): string { const n = this.parts[this.turn % this.parts.length]!; this.turn++; return n; }
  /** @internal */
  step(dt: number): void {
    if (this.front < 0) return;
    this.front += this.speed * dt; const g = this.model.geometry, C = g.getAttribute('color') as BufferAttribute, P = g.getAttribute('pat') as BufferAttribute, a = C.array as Float32Array, b = P.array as Float32Array, k = Math.min(1, dt * 14);
    for (let i = 0; i < this.far.length; i++) {
      if (this.far[i]! > this.front) continue;
      for (let e = 0; e < 3; e++) { const n = i * 3 + e; a[n] = a[n]! + (this.toC[n]! - a[n]!) * k; b[i * 4 + e] = this.toP[i * 4 + e]!; } b[i * 4 + 3] = this.toP[i * 4 + 3]!;
    }
    if (this.front > this.end) { a.set(this.toC); b.set(this.toP); this.front = -1; }
    C.needsUpdate = P.needsUpdate = true;
  }
}
const HERO = /^(truck|unicorn):/;
export class Paintables {
  readonly list: Paintable[] = [];
  private readonly events: Events; private readonly save: Save; private readonly global: Save;
  constructor(events: Events, save: Save, global: Save = save) { this.events = events; this.save = save; this.global = global; }
  /** The heroes keep their colours on every isle; everything else belongs to its place. */
  private drawer(id: string): Save { return HERO.test(id) ? this.global : this.save; }
  /** Register a thing. What the children did to it on an earlier visit comes back by itself. */
  add(s: PaintableSpec): Paintable {
    const o = new Paintable(s), was = this.drawer(s.id).record<Saved>('coats')[s.id];
    if (was && typeof was === 'object') { o.awake = was.awake === true || o.awake; Object.assign(o.coats, was.coats ?? {}); o.now(); }
    this.list.push(o); return o;
  }
  get(id: string): Paintable | null { for (const o of this.list) if (o.id === id) return o; return null; }
  /** Nearest thing whose reach covers the point. */
  near(x: number, z: number, extra = 0, filter: ((o: Paintable) => boolean) | null = null): Paintable | null {
    let best: Paintable | null = null, bd = 1e9;
    for (let i = 0; i < this.list.length; i++) { const o = this.list[i]!; if (filter && !filter(o)) continue; o.where(p); const d = Math.hypot(p.x - x, p.z - z) - o.reach - extra; if (d < 0 && d < bd) { bd = d; best = o; } }
    return best;
  }
  /** Bring a grey thing to life. False when it was awake already. */
  wake(o: Paintable, by: Who | null, from: { x: number; y?: number; z: number } | null = null): boolean {
    if (o.awake) return false;
    o.awake = true; o.run(from, 1.1); this.keep(o); this.events.emit('woke', { id: o.id }); this.events.emit('painted', { id: o.id, by }); return true;
  }
  /** Paint one part (or the next one in turn). Also wakes it. */
  paint(o: Paintable, coat: Coat, by: Who | null, part: string | null = null, from: { x: number; y?: number; z: number } | null = null): void {
    o.awake = true; o.coats[part ?? o.nextPart()] = coat; o.run(from, 0.9); this.keep(o); this.events.emit('painted', { id: o.id, by });
  }
  private keep(o: Paintable): void { const d = this.drawer(o.id), all = d.record<Saved>('coats'); all[o.id] = { awake: o.awake, coats: o.coats }; d.set('coats', all); }
  update(dt: number): void { for (let i = 0; i < this.list.length; i++) this.list[i]!.step(dt); }
}

/** A second model of a hero (in a workshop) with the colours the first one has on the isles. */
export function coatRig(rig: { skins: readonly { id: string; mesh: Mesh; model: Model }[] }, who: Who, global: Save): void {
  const all = global.record<Partial<Saved>>('coats');
  for (const s of rig.skins) {
    const coats = all[`${who}:${s.id}`]?.coats;
    if (!coats || typeof coats !== 'object') continue;
    const o = new Paintable({ id: s.id, mesh: s.mesh, model: s.model, parts: [] });
    Object.assign(o.coats, coats);
    o.now();
  }
}

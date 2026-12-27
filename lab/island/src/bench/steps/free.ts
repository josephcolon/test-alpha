/** Free making on a surface: spraying colour and pressing stamps. Every touch leaves something, nothing is wrong. */
import { type Mesh, Vector3, type Intersection } from 'three';
import { clamp } from '../../core/math.ts';
import type { Bench } from '../bench.ts';
import { TOOLS } from '../tools.ts';
import type { TrayItem, TraySpec } from '../tray.ts';
import type { Finger, Half, Hint, Holdable, Shot, Step, StepDef } from '../types.ts';

export interface Hit {
  u: number;
  v: number;
  pos: Vector3;
  out: Vector3;
  /** Which part of the thing, when it has several. */ part: string;
}
const hits: Intersection[] = [],
  c = new Vector3(),
  scr = { x: 0, y: 0 };
/** What a point of the picture touches on some meshes. A miss slides towards the middle of the thing until it hits: near is good enough. */
export function touchMesh(b: Bench, meshes: readonly Mesh[], x: number, y: number, middle: Vector3, out: Hit): boolean {
  b.toScreen(middle, scr);
  const mx = scr.x,
    my = scr.y;
  for (let k = 0; k <= 10; k++) {
    const t = k / 10;
    hits.length = 0;
    b.rayAt(x + (mx - x) * t, y + (my - y) * t).intersectObjects(meshes as Mesh[], false, hits);
    const h = hits.find((q) => (q.uv?.x ?? 0) >= 0);
    if (!h) continue; // collars and trims carry -1: look past them
    out.pos.copy(h.point);
    if (h.normal) out.out.copy(h.normal).transformDirection(h.object.matrixWorld);
    if (out.out.dot(b.rayAt(x, y).ray.direction) > 0) out.out.negate();
    out.u = h.uv?.x ?? 0;
    out.v = h.uv?.y ?? 0;
    out.part = h.object.name;
    hits.length = 0;
    return true;
  }
  return false;
}
export abstract class FreeStep implements Step {
  readonly end = 'tick' as const;
  readonly b: Bench;
  made = 0;
  /** Which child has already left something of its own. */
  protected readonly did = [false, false];
  protected readonly items: () => TraySpec[];
  protected readonly mine: (TrayItem | null)[] = [null, null];
  private wait = [0, 0];
  private readonly holds = new Map<number, Hold>();
  constructor(b: Bench, items: () => TraySpec[]) {
    this.b = b;
    this.items = items;
  }
  enter(): void {
    this.b.tray.show(this.items());
    for (const h of [0, 1] as Half[])
      this.choose(h, this.b.tray.items.find((i) => this.b.players === 1 || i.half === h) ?? null);
  }
  exit(): void {}
  complete(): boolean {
    return this.made > 0;
  }
  ready(): boolean {
    return this.made >= this.enough;
  }
  idle(half: Half): boolean {
    return !this.did[half];
  }
  touched(half: Half): void {
    this.did[half] = true;
  }
  abstract readonly enough: number;
  abstract surface(f: { x: number; y: number }, out: Hit, half: Half): boolean;
  abstract use(h: Hit, half: Half, strength: number, f: Finger | null): void;
  abstract middle(out: Vector3): Vector3;
  /** Where the hand shows and the friend works: another place each time. */
  next(out: Vector3, _half: Half = 0): Vector3 {
    return this.middle(out);
  }
  protected choose(h: Half, it: TrayItem | null): void {
    if (!it) return;
    if (this.b.players === 1) {
      this.mine[0] = this.mine[1] = it;
    } else this.mine[h] = it;
    for (const i of this.b.tray.items) i.picked = i === this.mine[0] || i === this.mine[1];
    this.chose(h, it.id);
  }
  protected chose(_h: Half, _id: string): void {}
  grab(f: Finger): Holdable | null {
    const it = this.b.tray.hit(f);
    if (it) {
      this.b.sfx('pick', 1, 1.1);
      it.wobble = 1;
      this.choose(f.half, it);
      let h = this.holds.get(f.id);
      if (!h) this.holds.set(f.id, (h = new Hold(this)));
      h.item = true;
      return h;
    }
    let h = this.holds.get(f.id);
    if (!h) {
      if (this.holds.size > 24) this.holds.clear();
      this.holds.set(f.id, (h = new Hold(this)));
    }
    h.item = false;
    return h;
  }
  update(_dt: number): void {}
  hint(half: Half, out: Hint): boolean {
    this.next(c, half);
    this.b.toScreen(c, scr);
    out.motion = 'rub';
    out.x =
      this.b.players === 2
        ? clamp(scr.x, half ? this.b.w / 2 + 50 : 60, half ? this.b.w - 60 : this.b.w / 2 - 50)
        : scr.x;
    out.y = scr.y;
    out.gx = c.x;
    out.gy = c.y;
    out.gz = c.z;
    out.size = 0.45;
    out.tray = false;
    return true;
  }
  help(half: Half, dt: number): void {
    this.wait[half]! += dt;
    if (this.wait[half]! < 0.35) return;
    this.wait[half] = 0;
    this.next(c, half);
    this.b.toScreen(c, scr);
    if (this.surface(scr, hit, half)) this.use(hit, half, 1, null);
  }
  abstract settle(): void;
}
const hit: Hit = { u: 0, v: 0, pos: new Vector3(), out: new Vector3(1, 0, 0), part: '' };
class Hold implements Holdable {
  item = false;
  private lx = 0;
  private ly = 0;
  private readonly s: FreeStep;
  constructor(s: FreeStep) {
    this.s = s;
  }
  down(f: Finger): void {
    this.lx = f.x;
    this.ly = f.y;
    if (this.item || !this.s.surface(f, hit, f.half)) return;
    this.s.touched(f.half);
    this.s.use(hit, f.half, 1.6, f);
  }
  move(f: Finger): void {
    if (this.item) {
      if (f.path > 30 && !this.s.b.tray.hit(f)) {
        this.item = false;
        this.down(f);
      }
      return;
    }
    const d = Math.hypot(f.x - this.lx, f.y - this.ly),
      n = Math.min(12, Math.floor(d / 13));
    if (!n) return;
    const x0 = this.lx,
      y0 = this.ly;
    for (let i = 1; i <= n; i++) {
      pt.x = x0 + ((f.x - x0) * i) / n;
      pt.y = y0 + ((f.y - y0) * i) / n;
      if (this.s.surface(pt, hit, f.half)) this.s.use(hit, f.half, 0.75, f);
    }
    this.lx = f.x;
    this.ly = f.y;
  }
  stay(f: Finger, dt: number): void {
    if (!this.item && f.still > 0.08 && this.s.surface(f, hit, f.half)) this.s.use(hit, f.half, dt * 5, f);
  }
}
const pt = { x: 0, y: 0 };

/** Something colour can be sprayed on. `u`, `v` run 0..1. */
export interface SprayTarget {
  hit(b: Bench, x: number, y: number, out: Hit): boolean;
  middle(out: Vector3): Vector3;
  /** A good place for the i-th puff. */ place?(i: number, out: Vector3): Vector3;
  spray(u: number, v: number, hex: number, strength: number): void;
  /** A pattern pressed onto one part. */ pattern?(part: string, id: string): void;
  save(): unknown;
  load(d: unknown): void;
}
export interface PaintOpts {
  id: string;
  icon: string;
  shot: Shot;
  target: SprayTarget;
  colors: readonly { id: string; hex: number }[];
  items(): TraySpec[];
  after?(): void;
}
class PaintStep extends FreeStep {
  readonly enough = 3;
  private readonly o: PaintOpts;
  private hiss = 0;
  private readonly last = [0, 0];
  private readonly pos = [new Vector3(), new Vector3()];
  private readonly out = [new Vector3(1, 0, 0), new Vector3(1, 0, 0)];
  private color = [0xffffff, 0xffffff];
  private pat = ['', ''];
  private readonly rolled = new Map<string, string>();
  /** Whose pattern is on a part: the other child's roller leaves it alone. */
  private readonly whose = new Map<string, Half>();
  constructor(b: Bench, o: PaintOpts) {
    super(b, o.items);
    this.o = o;
    if (b.store[o.id]) {
      o.target.load(b.store[o.id]);
      this.made = 9;
    }
  }
  override enter(): void {
    super.enter();
    this.o.target.middle(this.pos[0]!);
    this.pos[1]!.copy(this.pos[0]!);
  }
  protected override chose(h: Half, id: string): void {
    const [kind, v] = id.split(':') as [string, string];
    for (const k of this.b.players === 1 ? [0, 1] : [h]) {
      if (kind === 'hue') {
        this.pat[k] = '';
        this.color[k] = this.o.colors.find((q) => q.id === v)?.hex ?? 0xffffff;
      } else this.pat[k] = v;
    }
    this.rolled.clear();
    this.b.tools[h].put(kind === 'hue' ? TOOLS.can! : TOOLS.roller!);
  }
  surface(f: { x: number; y: number }, out: Hit): boolean {
    return this.o.target.hit(this.b, f.x, f.y, out);
  }
  middle(out: Vector3): Vector3 {
    return this.o.target.middle(out);
  }
  override next(out: Vector3): Vector3 {
    return this.o.target.place?.(Math.floor(this.made), out) ?? this.middle(out);
  }
  use(h: Hit, half: Half, k: number, f: Finger | null): void {
    const b = this.b;
    this.pos[half]!.copy(h.pos);
    this.out[half]!.copy(h.out);
    this.last[half] = 0.25;
    const pat = this.pat[half]!;
    if (pat) {
      const key = h.part;
      const other = b.players === 2 && (this.whose.get(key) ?? half) !== half;
      if (this.o.target.pattern && !other && this.rolled.get(key) !== pat) {
        this.rolled.set(key, pat);
        this.whose.set(key, half);
        this.o.target.pattern(key, pat);
        b.sfx('squish', 1, 1.1);
        b.fx.star(h.pos, { n: 6, size: 0.05, out: 0.9, up: 0.6 });
        this.made += 3;
      }
      if (!f) this.made += 0.1;
      return;
    }
    this.o.target.spray(h.u, h.v, this.color[half]!, clamp(k, 0, 2));
    this.made += k * 0.35;
    if (b.time - this.hiss > 0.13) {
      this.hiss = b.time;
      b.sfx('spray', 0.9, 0.95 + half * 0.12);
      b.fx.dot(h.pos, {
        n: 3,
        color: this.color[half]!,
        size: 0.035,
        out: 0.7,
        up: 0.35,
        fall: 0.06,
        life: 0.5,
        spread: 0.1,
      });
    }
  }
  override update(dt: number): void {
    for (let h = 0; h < this.b.halves; h++) {
      this.last[h]! -= dt;
      const t = this.b.tools[h as Half];
      if (!t.inHand) t.put(this.pat[h] ? TOOLS.roller! : TOOLS.can!);
      const a = t.aim;
      a.pos.copy(this.pos[h]!);
      a.out.copy(this.out[h]!);
      a.press = this.last[h]! > 0 ? 1 : 0;
      a.size = 1;
      a.roll = 0;
    }
  }
  override exit(): void {
    this.b.store[this.o.id] = this.o.target.save();
    this.o.after?.();
  }
  settle(): void {
    this.o.after?.();
  }
  pack(): unknown {
    if (this.made > 0) this.b.store[this.o.id] = this.o.target.save();
    return this.made;
  }
  unpack(d: unknown): void {
    this.made = Number(d) || 0;
  }
}
export const paint = (b: Bench, o: PaintOpts): StepDef => ({
  id: o.id,
  icon: o.icon,
  shot: o.shot,
  make: () => new PaintStep(b, o),
});

export interface Print {
  shape: string;
  hue: string;
  u: number;
  v: number;
  part: string;
  /** Which child pressed it, when there are two. */ by?: Half;
}
export interface StampOpts {
  id: string;
  icon: string;
  shot: Shot;
  items(): TraySpec[];
  surface(x: number, y: number, out: Hit): boolean;
  middle(out: Vector3): Vector3;
  /** A good place for the i-th print. */ place?(i: number, out: Vector3): Vector3;
  /** Show all prints; the last one is new unless `instant`. */ show(
    prints: readonly Print[],
    instant: boolean,
    at: Hit | null,
  ): void;
  max?: number;
  first: { shape: string; hue: string };
}
class StampStep extends FreeStep {
  readonly enough = 1;
  private readonly o: StampOpts;
  readonly prints: Print[];
  private readonly shape = ['', ''];
  private readonly hue = ['', ''];
  private since = [9, 9];
  private readonly far = [new Vector3(), new Vector3()];
  constructor(b: Bench, o: StampOpts) {
    super(b, o.items);
    this.o = o;
    const s = b.store[o.id];
    this.prints = Array.isArray(s)
      ? (s as unknown[]).filter(
          (p): p is Print => !!p && typeof (p as Print).u === 'number' && typeof (p as Print).shape === 'string',
        )
      : [];
    this.made = this.prints.length;
    this.shape.fill(o.first.shape);
    this.hue.fill(o.first.hue);
  }
  override enter(): void {
    super.enter();
    if (this.prints.length) this.o.show(this.prints, true, null);
    this.marks();
  }
  protected override chose(h: Half, id: string): void {
    const [kind, v] = id.split(':') as [string, string];
    for (const k of this.b.players === 1 ? [0, 1] : [h])
      if (kind === 'hue') this.hue[k] = v;
      else this.shape[k] = v;
    this.marks();
  }
  /** Both the shape and the colour in hand stay lifted. */
  private marks(): void {
    for (const i of this.b.tray.items) {
      const v = i.id.slice(i.id.indexOf(':') + 1),
        h = this.b.players === 1 ? 0 : i.half;
      i.picked = i.id.startsWith('hue') ? this.hue[h] === v : this.shape[h] === v;
    }
  }
  surface(f: { x: number; y: number }, out: Hit): boolean {
    return this.o.surface(f.x, f.y, out);
  }
  middle(out: Vector3): Vector3 {
    return this.o.middle(out);
  }
  override next(out: Vector3): Vector3 {
    return this.o.place?.(this.prints.length, out) ?? this.middle(out);
  }
  use(h: Hit, half: Half, _k: number, f: Finger | null): void {
    // One print for a touch, and a row of them along a drag: never a smear.
    const b = this.b;
    if (
      this.since[half]! < 0.09 ||
      (f && f.path > 8 && this.far[half]!.distanceTo(h.pos) < 0.17) ||
      (f && f.path <= 8 && f.t > 0.05)
    )
      return;
    this.since[half] = 0;
    this.far[half]!.copy(h.pos);
    const max = this.o.max ?? 28;
    if (b.players === 1) { if (this.prints.length >= max) this.prints.shift(); }
    else if (this.prints.filter((p) => p.by === half).length >= max / 2) this.prints.splice(this.prints.findIndex((p) => p.by === half), 1); // only one's own oldest print makes room
    this.prints.push({
      shape: this.shape[half]!,
      hue: this.hue[half]!,
      u: Math.round(h.u * 1000) / 1000,
      v: Math.round(h.v * 1000) / 1000,
      part: h.part,
      ...(b.players === 2 ? { by: half } : {}),
    });
    b.store[this.o.id] = this.prints;
    this.made++;
    this.o.show(this.prints, false, h);
    b.sfx('squish', 1, 0.95 + (this.made % 5) * 0.07);
    b.fx.dot(h.pos, { n: 5, color: 0xffffff, size: 0.025, out: 0.6, up: 0.4, fall: 0.1, life: 0.35 });
  }
  override update(dt: number): void {
    this.since[0]! += dt;
    this.since[1]! += dt;
  }
  override hint(half: Half, out: Hint): boolean {
    super.hint(half, out);
    out.motion = 'tap';
    return true;
  }
  settle(): void {
    if (this.prints.length) this.o.show(this.prints, true, null);
  }
}
export const stamp = (b: Bench, o: StampOpts): StepDef => ({
  id: o.id,
  icon: o.icon,
  shot: o.shot,
  make: () => new StampStep(b, o),
});

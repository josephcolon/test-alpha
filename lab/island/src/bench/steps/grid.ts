/**
 * Cloth that grows stitch by stitch. `loom`: throw the shuttle and a whole row appears; `knit`: the
 * stitches pop along the needles under the finger. Yarn and pattern may change in the middle of
 * everything, and that is what makes the pattern: what is made here is an Own cloth (looks/own.ts).
 */
import { Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, Object3D, Vector3, type BufferGeometry } from 'three';
import { clamp, damp, easeInOut } from '../../core/math.ts';
import { Builder, toyMat } from '../../render/toy.ts';
import type { Bench } from '../bench.ts';
import { hexOf } from '../items.ts';
import { OwnMaker, type Own } from '../looks/own.ts';
import type { TraySpec } from '../tray.ts';
import type { Finger, Half, Hint, Holdable, Shot, Step, StepDef } from '../types.ts';
import { mostWork } from './effort.ts';
import { Palette, nothingMore } from './palette.ts';

const m4 = new Matrix4(), v = new Vector3(), col = new Color(), scr = { x: 0, y: 0 }, zero = new Matrix4().makeScale(0, 0, 0);

/** Little stitches on a board of w x h, one draw call; each one pops up when it is made. */
export class StitchField {
  readonly mesh: InstancedMesh;
  readonly w: number;
  readonly h: number;
  private readonly k: Float32Array;
  private busy = 0;
  /** Middle of a stitch in the space of the mesh. */
  readonly at: (x: number, y: number, out: Vector3) => void;
  constructor(geometry: BufferGeometry, w: number, h: number, at: (x: number, y: number, out: Vector3) => void) {
    this.w = w;
    this.h = h;
    this.at = at;
    this.mesh = new InstancedMesh(geometry, toyMat, w * h);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(w * h * 3).fill(1), 3);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.k = new Float32Array(w * h).fill(-1);
    for (let i = 0; i < w * h; i++) this.mesh.setMatrixAt(i, zero);
  }
  put(x: number, y: number, hex: number, wait = 0, instant = false): void {
    const i = y * this.w + x;
    if (i < 0 || i >= this.k.length) return;
    this.mesh.setColorAt(i, col.setHex(hex));
    this.mesh.instanceColor!.needsUpdate = true;
    this.k[i] = instant ? 1 : -wait;
    if (instant) this.set(i, 1);
    else this.busy = 1.5;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  private set(i: number, k: number): void {
    this.at(i % this.w, Math.floor(i / this.w), v);
    const s = k <= 0 ? 0 : k + Math.sin(k * Math.PI) * 0.4;
    this.mesh.setMatrixAt(i, s <= 0 ? zero : m4.makeScale(s, s, s).setPosition(v));
  }
  /** `lay` true: the places themselves have moved. */
  update(dt: number, lay = false): void {
    if (this.busy <= 0 && !lay) return;
    this.busy -= dt;
    for (let i = 0; i < this.k.length; i++) {
      const was = this.k[i]!;
      if (was === -1 || (was >= 1 && !lay)) continue;
      this.k[i] = Math.min(1, was + dt * (was < 0 ? 1 : 5));
      if (this.k[i] === -1) this.k[i] = -0.99;
      this.set(i, this.k[i]!);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Patterns of the loom: is this stitch the thrown yarn (true) or the warp? */
export const WEAVES: Record<string, (x: number, y: number) => boolean> = {
  plain: () => true,
  checks: (x, y) => ((x >> 1) + (y >> 1)) % 2 === 0,
  dots: (x, y) => !(y % 4 === 1 && x % 4 === 1),
  zigzag: (x, y) => (x + Math.abs((y % 8) - 4)) % 4 < 2,
  bricks: (x, y) => y % 3 !== 2 && (x + (Math.floor(y / 3) % 2) * 2) % 4 !== 0,
  diamonds: (x, y) => (Math.abs((x % 8) - 3.5) + Math.abs((y % 8) - 3.5)) % 4 < 2,
};
export const WEAVE_IDS = Object.keys(WEAVES).filter((w) => w !== 'plain');

interface GridBase {
  id: string;
  icon: string;
  shot: Shot;
  w: number;
  h: number;
  on: Object3D;
  items(): TraySpec[];
  field(): StitchField;
  /** The cloth is ready, or shown again. */
  done(own: Own, instant: boolean): void;
  enter?(): void;
  update?(dt: number): void;
  name: string;
}
abstract class GridStep implements Step {
  readonly end = 'auto' as const;
  readonly b: Bench;
  protected readonly g: GridBase;
  protected readonly palette: Palette;
  protected field!: StitchField;
  protected maker: OwnMaker;
  private readonly kind: Own['fabric'];
  constructor(b: Bench, g: GridBase, kind: Own['fabric']) {
    this.b = b;
    this.g = g;
    this.kind = kind;
    this.maker = new OwnMaker(g.w);
    this.palette = new Palette(b, ['weave']);
    const s = b.store[g.id] as { px?: unknown; hues?: unknown } | undefined;
    if (s && typeof s === 'object' && typeof s.px === 'string' && Array.isArray(s.hues) && s.hues.every((h) => typeof h === 'number') && /^[a-z]*$/.test(s.px)) {
      this.maker.px = s.px.slice(0, g.w * g.h);
      this.maker.px = this.maker.px.slice(0, this.maker.rows * g.w);
      this.maker.hues.push(...(s.hues as number[]).slice(0, 26));
    }
  }
  enter(): void {
    this.field = this.g.field();
    this.g.enter?.();
    const items = this.g.items(), old = (this.b.store[this.g.id] as { hands?: unknown } | undefined)?.hands;
    // A pattern is in hand from the start: whoever only throws sees a picture grow, too.
    const first = (h: Half): Record<string, string> => { const w = items.find((i) => i.id.startsWith('weave:') && (i.half ?? h) === h); return w ? { weave: w.id.slice(6) } : {}; };
    this.palette.show(items, old ?? [first(0), first(this.b.players === 2 ? 1 : 0)]);
    this.redraw();
  }
  protected redraw(): void {
    const { w } = this.g, m = this.maker;
    for (let i = 0; i < m.px.length; i++) this.field.put(i % w, Math.floor(i / w), m.hues[m.px.charCodeAt(i) - 97] ?? 0xffffff, 0, true);
  }
  protected keep(): void {
    this.b.store[this.g.id] = { px: this.maker.px, hues: [...this.maker.hues], hands: this.palette.pack() };
  }
  get rows(): number {
    return this.maker.rows;
  }
  complete(): boolean {
    return this.rows >= this.g.h;
  }
  exit(): void {
    this.keep();
    this.g.done(this.maker.cloth(this.kind, this.g.name), false);
  }
  settle(): void {
    // Cloth that was never made (an odd save) is made now, in one colour.
    while (this.rows < this.g.h) this.maker.put(this.maker.hues[0] ?? 0xff9fc4);
    this.g.done(this.maker.cloth(this.kind, this.g.name), true);
  }
  pack(): unknown {
    this.keep();
    return this.rows;
  }
  abstract grab(f: Finger): Holdable | null;
  abstract hint(half: Half, out: Hint): boolean;
  abstract help(half: Half, dt: number): void;
  abstract update(dt: number): void;
}

// ---- The loom ----
export interface LoomOpts extends GridBase {
  /** Colour of the threads that are on the loom already. */
  warp: number;
  /** Where the next row comes, y in the space of `on`. */
  rowY(row: number): number;
  /** Half the way of the shuttle. */
  reach: number;
  /** The comb that beats the row home: 0 away, 1 at the cloth. */
  beat(k: number, y: number): void;
  /** Move the shuttle of this side: x from -1 to 1. */
  shuttle(half: Half, x: number, y: number, hex: number, lift: number): void;
}
class LoomStep extends GridStep {
  private readonly o: LoomOpts;
  /** Which end each shuttle rests at: -1 or 1. */
  private readonly side = [-1, 1];
  private readonly want = [0, 0];
  private fly: { half: Half; t: number; sec: number } | null = null;
  private comb = 0;
  private wait = 0;
  private notes = 0;
  private readonly throwIt: Holdable;
  /** Rows for one touch: the shuttle runs there and back by itself. */
  private readonly rowsEach: number;
  constructor(b: Bench, o: LoomOpts) {
    super(b, o, 'felt');
    this.o = o;
    this.rowsEach = Math.max(1, Math.ceil(o.h / b.halves / (mostWork(b) - 1)));
    this.throwIt = {
      down: (f) => { this.ask(f.half); },
      move: (f) => {
        // Every honest stroke across throws it again, without letting go.
        if (f.path > 120) { f.path = 0; this.ask(f.half); }
      },
      stay: (f, dt) => {
        if (f.still > 0.3 && f.t > 0.4 && !this.fly) { this.wait += dt; if (this.wait > 0.12) { this.wait = 0; this.ask(f.half); } }
      },
    };
  }
  private ask(half: Half): void {
    this.want[half] = Math.min(this.rowsEach * 2, this.want[half]! + this.rowsEach);
  }
  grab(f: Finger): Holdable | null {
    if (this.palette.take(f)) return nothingMore;
    return this.complete() ? null : this.throwIt;
  }
  private go(half: Half): void {
    this.want[half]!--;
    this.fly = { half, t: 0, sec: this.want[half]! > 0 ? 0.26 : 0.38 };
    this.b.host.sound.play('whoosh', { gain: 0.3, pitch: 1.5 + this.rows * 0.02 });
  }
  private weave(half: Half): void {
    const { b, o } = this, row = this.rows, hue = hexOf(this.palette.get(half, 'hue')), how = WEAVES[this.palette.get(half, 'weave')] ?? WEAVES.plain!, from = this.side[half]! < 0;
    for (let x = 0; x < o.w; x++) {
      const hex = how(x, row) ? hue : o.warp;
      this.maker.put(hex);
      this.field.put(x, row, hex, (from ? x : o.w - 1 - x) * 0.008);
    }
    this.side[half]! *= -1;
    this.keep();
    this.comb = 1;
    b.sfx('bonk', 0.5, 0.75 + (row % 4) * 0.05);
    b.noteUp(this.notes++, 0.45);
    v.set(0, o.rowY(row), 0.1);
    o.on.localToWorld(v);
    b.fx.dot(v, { n: 6, color: hue, size: 0.022, out: 0.9, up: 0.3, fall: 0.2, life: 0.5, spread: 0.6 });
  }
  update(dt: number): void {
    const { o } = this, y = o.rowY(Math.min(this.rows, o.h - 1));
    if (!this.fly && this.comb < 0.5 && !this.complete()) {
      const h: Half = this.want[0]! >= this.want[1]! ? 0 : 1;
      if (this.want[h]! > 0) this.go(h);
    }
    if (this.fly) {
      this.fly.t += dt;
      if (this.fly.t >= this.fly.sec) {
        const { half } = this.fly;
        this.fly = null;
        this.weave(half);
      }
    }
    this.comb = Math.max(0, this.comb - dt * 4.2);
    o.beat(Math.sin(clamp(this.comb, 0, 1) * Math.PI), y);
    for (let h = 0; h < this.b.halves; h++) {
      const f = this.fly?.half === h ? easeInOut(clamp(this.fly.t / this.fly.sec, 0, 1)) : 0, s = this.side[h]!;
      o.shuttle(h as Half, s * (1 - 2 * f), y, hexOf(this.palette.get(h as Half, 'hue')), Math.sin(f * Math.PI));
    }
    this.field.update(dt);
    o.update?.(dt);
  }
  hint(half: Half, out: Hint): boolean {
    if (this.complete()) return false;
    const { o, b } = this, s = this.side[half]!, y = o.rowY(this.rows);
    v.set(s * o.reach, y, 0.12);
    o.on.localToWorld(v);
    out.gx = v.x; out.gy = v.y; out.gz = v.z;
    b.toScreen(v, scr);
    const lo = b.players === 2 && half ? b.w / 2 + 40 : 50, hi = b.players === 2 && !half ? b.w / 2 - 40 : b.w - 50;
    out.x = clamp(scr.x, lo, hi);
    out.y = scr.y;
    out.tx = clamp(out.x - s * b.w * 0.3, lo, hi);
    out.ty = scr.y;
    out.motion = 'line';
    out.size = 0.24;
    out.tray = false;
    return true;
  }
  private slow = 0;
  help(half: Half, dt: number): void {
    this.slow += dt;
    if (this.slow > 0.9 && !this.fly) { this.slow = 0; this.ask(half); }
  }
}
export const loom = (b: Bench, o: LoomOpts): StepDef => ({ id: o.id, icon: o.icon, shot: o.shot, make: () => new LoomStep(b, o) });

// ---- The needles ----
/** Small pictures that turn up in the knitting by themselves. */
export const MOTIFS: Record<string, readonly string[]> = {
  heart: ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'],
  star: ['...#...', '..###..', '#######', '.#####.', '.##.##.', '.#...#.'],
  fish: ['..###..#', '.######.', '########', '.######.', '..###..#'],
  tree: ['...#...', '..###..', '.#####.', '..###..', '#######', '...#...'],
  flake: ['#..#..#', '.#.#.#.', '..###..', '#######', '..###..', '.#.#.#.', '#..#..#'],
  boat: ['...#...', '...##..', '...###.', '...#...', '#######', '.#####.'],
};
export const MOTIF_IDS = Object.keys(MOTIFS);
export interface KnitOpts extends GridBase {
  /** Rows from the bottom where a motif may begin, and which ones; colour in contrast to the yarn. */
  motif: string | null;
  motifHex: number;
  /** The needles: where the stitch is made (-1..1), and how lively. */
  needles(half: Half, x: number, busy: number, hex: number): void;
}
class KnitStep extends GridStep {
  private readonly o: KnitOpts;
  /** Stitches of the row in hand, from the left and from the right. */
  private row: number[] = [];
  private a = 0;
  private z = 0;
  private readonly owed = [0, 0];
  private readonly lively = [0, 0];
  private tick = 0;
  /** Stitches that one touch makes: a few touches knit it all. Px of way for one of them, and how fast they run off by themselves. */
  private readonly each: number;
  private readonly px: number;
  /** Rows made so far, softly: the cloth slides down from the needles. */
  slide = 0;
  constructor(b: Bench, o: KnitOpts) {
    super(b, o, 'knit');
    this.o = o;
    this.each = Math.ceil((o.w * o.h) / b.halves / (mostWork(b) - 0.5));
    this.px = Math.min(17, 130 / this.each);
    this.slide = this.rows;
  }
  /** Colour of a stitch: the yarn in hand, or the picture. */
  private hue(half: Half, x: number, y: number): number {
    const { o } = this, m = o.motif ? MOTIFS[o.motif] : null, yarn = hexOf(this.palette.get(half, 'hue'));
    if (!m) return yarn;
    const mw = m[0]!.length, step = o.w / 2, y0 = Math.floor((o.h - m.length) / 2), r = m[m.length - 1 - (y - y0)], c = (x % step) - Math.floor((step - mw) / 2);
    if (!r || r[c] !== '#') return yarn;
    return o.motifHex === yarn ? 0xfff6e4 : o.motifHex;
  }
  private stitch(half: Half): void {
    if (this.complete()) return;
    const { o, b } = this, y = this.rows, right = b.players === 2 ? half === 1 : y % 2 === 1, x = right ? o.w - 1 - this.z++ : this.a++;
    const hex = this.hue(half, x, y);
    this.row[x] = hex;
    this.field.put(x, y, hex);
    this.lively[half] = 1;
    if (this.tick++ % 3 === 0) b.sfx('ratchet', 0.55, 1.1 + (x / o.w) * 0.35);
    if (this.a + this.z < o.w) return;
    for (let i = 0; i < o.w; i++) this.maker.put(this.row[i] ?? hex);
    this.row = [];
    this.a = this.z = 0;
    this.keep();
    b.noteUp(this.rows - 1, 0.6);
    v.set(0, 0, 0);
  }
  private work(half: Half, n: number): void {
    this.owed[half]! += n;
    for (let i = 0; i < 40 && this.owed[half]! >= 1; i++) { this.owed[half]!--; this.stitch(half); }
  }
  private readonly hand: Holdable = {
    down: (f) => { this.auto[f.half]! = Math.min(this.each * 2, this.auto[f.half]! + this.each); },
    move: (f, dx, dy) => this.work(f.half, Math.min(80, Math.hypot(dx, dy)) / this.px),
    stay: (f, dt) => { if (f.still > 0.2 && f.t > 0.3) this.work(f.half, dt * this.each); },
  };
  /** Stitches a tap still owes: they run off the needle one after the other. */
  private readonly auto = [0, 0];
  grab(f: Finger): Holdable | null {
    if (this.palette.take(f)) return nothingMore;
    return this.complete() ? null : this.hand;
  }
  update(dt: number): void {
    for (const h of [0, 1] as const) {
      const n = Math.min(this.auto[h]!, dt * this.each * 2);
      if (n > 0) { this.auto[h]! -= n; this.work(h, n); }
      this.lively[h] = damp(this.lively[h]!, 0, 5, dt);
    }
    const was = this.slide;
    this.slide = damp(this.slide, this.rows, 7, dt);
    this.field.update(dt, Math.abs(was - this.slide) > 0.0005);
    for (let h = 0; h < 2; h++) {
      const half = h as Half, right = this.b.players === 2 ? h === 1 : this.rows % 2 === 1, x = right ? this.o.w - 1 - this.z : this.a;
      this.o.needles(half, ((x + 0.5) / this.o.w) * 2 - 1, this.lively[this.b.players === 2 ? h : 0]!, hexOf(this.palette.get(half, 'hue')));
    }
    this.o.update?.(dt);
  }
  override pack(): unknown {
    return super.pack();
  }
  hint(half: Half, out: Hint): boolean {
    if (this.complete()) return false;
    const { o, b } = this, right = b.players === 2 ? half === 1 : this.rows % 2 === 1, x = right ? o.w - 1 - this.z : this.a;
    this.field.at(clamp(x, 0, o.w - 1), this.rows, v);
    this.field.mesh.updateWorldMatrix(true, false);
    this.field.mesh.localToWorld(v);
    out.gx = v.x; out.gy = v.y; out.gz = v.z;
    b.toScreen(v, scr);
    out.x = clamp(scr.x, 50, b.w - 50);
    out.y = scr.y;
    out.tx = clamp(scr.x + (right ? -110 : 110), 50, b.w - 50);
    out.ty = scr.y;
    out.motion = 'rub';
    out.size = 0.2;
    out.tray = false;
    return true;
  }
  help(half: Half, dt: number): void {
    this.work(half, dt * 7);
  }
}
/** `slide` tells the field how far the cloth has come down. */
export const knit = (b: Bench, o: KnitOpts, made: (s: { slide: number }) => void): StepDef => ({
  id: o.id,
  icon: o.icon,
  shot: o.shot,
  make: () => {
    const s = new KnitStep(b, o);
    made(s);
    return s;
  },
});
/** A plump stitch for the loom: a small pillow that lies across. */
export const weftPillow = (w: number, h: number): BufferGeometry => new Builder().ball(0.5, 0xffffff, { scale: [w * 1.12, h * 1.08, 0.09], seg: 8, rings: 5 }).build().geometry;
/** A knitted stitch: two leaning loops, like a small v. */
export const knitLoop = (w: number, h: number): BufferGeometry => {
  const k = new Builder();
  for (const s of [-1, 1]) k.ball(0.5, 0xffffff, { at: [s * w * 0.25, 0, 0], rot: [0, 0, -s * 0.42], scale: [w * 0.56, h * 1.36, w * 0.5], seg: 6, rings: 4 });
  return k.build().geometry;
};

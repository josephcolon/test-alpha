/**
 * The step kinds. A project's file only names a kind and says where: the feel
 * of the hand, the sounds, the hints, two children at once and the draft come
 * with it.
 */
import { Party } from './party.ts';
import { Color, Mesh, Object3D, Quaternion, Vector3, type BufferGeometry, type Material } from 'three';
import { clamp, easeInOut } from '../../core/math.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, toyMat } from '../../render/toy.ts';
import type { Bench } from '../bench.ts';
import { prism } from '../shapes.ts';
import { TOOLS } from '../tools.ts';
import type { Finger, Half, Hint, Holdable, Shot, Step, StepDef, V3 } from '../types.ts';
import { fit, pick, type FitOpts, type PickOpts } from './choose.ts';
import { EffortStep, Seam, effort, line, type EffortOpts, type LineOpts, type SpotSpec } from './effort.ts';

export { fit, pick, meshItem, type FitOpts, type PickOpts, type PlaceSpec, type Chosen } from './choose.ts';
export { effort, line, Seam, EffortStep, type SpotSpec, type Spot, type EffortOpts, type LineOpts } from './effort.ts';
export { paint, stamp, touchMesh, type Hit, type Print, type SprayTarget } from './free.ts';

type Base = Pick<EffortOpts, 'id' | 'icon' | 'shot' | 'enter' | 'exit' | 'update' | 'need'>;
const v = new Vector3(),
  q = new Quaternion(),
  zAxis = new Vector3(0, 0, 1);

// ---- bolt, screw: turning ----
export interface NutSpec {
  mesh: Object3D;
  /** What it is screwed into, where, and which way it comes out. */ on: Object3D;
  at: V3;
  out: V3;
  half?: Half;
}
export interface TurnOpts extends Base {
  nuts: () => NutSpec[];
  dir: 'out' | 'in';
  /** World points for the loose ones to lie: one for each. */ dish: (i: number) => V3;
  last?(instant: boolean): void;
}
/** A nut as big as a thumb can love. */
export const nutMesh = (color: number = PAL.sun, r = 0.13): Mesh =>
  new Builder()
    .add(prism(r, r * 0.45, 0.11, 6), color)
    .add(prism(r * 1.12, r * 0.6, 0.035, 18), PAL.cream, { at: [0, 0, -0.05] })
    .ball(r * 0.5, PAL.cream, { at: [0, 0, 0.01], scale: [1, 1, 0.8], seg: 10 })
    .mesh();
export const screwMesh = (color: number = PAL.sky): Mesh =>
  new Builder()
    .ball(0.1, color, { scale: [1, 1, 0.55], seg: 16 })
    .box(0.13, 0.032, 0.03, 0.01, PAL.ink, { at: [0, 0, 0.052] })
    .box(0.032, 0.13, 0.03, 0.01, PAL.ink, { at: [0, 0, 0.052] })
    .tube(0.035, 0.02, 0.22, PAL.metal, { at: [0, 0, -0.12], rot: [Math.PI / 2, 0, 0], seg: 8 })
    .mesh();
function turning(
  b: Bench,
  o: TurnOpts,
  travel: number,
  turns: number,
  look: Pick<EffortOpts, 'tool' | 'sound' | 'fine'>,
): StepDef {
  let nuts: NutSpec[] = [];
  const flat = (n: NutSpec, away: number, spin: number): void => {
    n.mesh.position.set(n.at[0] + n.out[0] * away, n.at[1] + n.out[1] * away, n.at[2] + n.out[2] * away);
    n.mesh.quaternion
      .setFromUnitVectors(zAxis, v.set(n.out[0], n.out[1], n.out[2]).normalize())
      .multiply(q.setFromAxisAngle(zAxis, spin));
  };
  /** To the dish and back, in an arc, with a clink at the end. */
  const fly = (n: NutSpec, i: number, home: boolean, instant: boolean): void => {
    const d = o.dish(i),
      par = n.on,
      run = (n.mesh.userData.run = (Number(n.mesh.userData.run) || 0) + 1);
    n.mesh.userData.busy = !instant;
    const lie = (k: number): void => {
      if (n.mesh.userData.run !== run) return;
      par.updateWorldMatrix(true, false);
      v.set(d[0], d[1], d[2]);
      par.worldToLocal(v);
      const e = easeInOut(k),
        t = home ? 1 - e : e,
        a = travel;
      n.mesh.position.set(
        n.at[0] + n.out[0] * a + (v.x - n.at[0] - n.out[0] * a) * t,
        n.at[1] + n.out[1] * a + (v.y - n.at[1] - n.out[1] * a) * t + Math.sin(t * Math.PI) * 0.35,
        n.at[2] + n.out[2] * a + (v.z - n.at[2] - n.out[2] * a) * t,
      );
      n.mesh.rotation.set(t * 5.2, t * 3, t * 2);
    };
    if (instant) {
      lie(1);
      if (home) flat(n, travel, 0);
      return;
    }
    b.tween(0.5, lie, () => {
      if (n.mesh.userData.run !== run) return;
      n.mesh.userData.busy = false;
      if (home) flat(n, travel, 0);
      else {
        b.sfx('clink', 0.9, 0.95 + i * 0.06);
      }
    });
  };
  let left = 0;
  return effort(b, {
    ...o,
    motion: 'turn',
    ...look,
    sparks: (bb, s) =>
      bb.fx.dot(s.world, { n: 2, color: 0xfff3cf, size: 0.02, out: 0.9, up: 0.3, fall: 0.4, life: 0.35 }),
    handle: (a, s) => {
      a.roll = (o.dir === 'out' ? 1 : -1) * s.p * turns * 6.2832;
      a.pos.addScaledVector(s.out, (o.dir === 'out' ? s.p : 1 - s.p) * travel);
    },
    enter() {
      nuts = o.nuts();
      if (o.dir === 'in') nuts.forEach((n, i) => fly(n, i, true, false));
      o.enter?.();
    },
    spots: (): SpotSpec[] => {
      nuts = o.nuts();
      left = nuts.length;
      return nuts.map((n, i) => ({
        on: n.on,
        at: n.at,
        out: n.out,
        r: 0.24,
        half: n.half,
        show: (p, kick) => {
          if (n.mesh.userData.busy || (o.dir === 'out' && n.mesh.userData.off)) return;
          const away = (o.dir === 'out' ? p : 1 - p) * travel;
          flat(n, away, (o.dir === 'out' ? 1 : -1) * p * turns * 6.2832);
          n.mesh.scale.setScalar(1 + clamp(kick, -1, 1) * 0.12);
        },
        end: (instant) => {
          if (o.dir === 'out') {
            n.mesh.userData.off = true;
            fly(n, i, false, instant);
          } else {
            n.mesh.userData.off = false;
            n.mesh.userData.busy = false;
            n.mesh.userData.run = (Number(n.mesh.userData.run) || 0) + 1;
            flat(n, 0, -turns * 6.2832);
            if (!instant) b.sfx('seat', 0.7, 1.3);
          }
          if (--left === 0) o.last?.(instant);
        },
      }));
    },
  });
}
export const bolt = (b: Bench, o: TurnOpts): StepDef =>
  turning(b, o, 0.2, 1.5, { tool: TOOLS.wrench, sound: 'ratchet', fine: 3 });
export const screw = (b: Bench, o: TurnOpts): StepDef =>
  turning(b, o, 0.24, 3, { tool: TOOLS.driver, sound: 'whirr', fine: 2 });

// ---- hammer, pump, sand, comb: a spot that changes while it is worked ----
export interface SpotOpts extends Base {
  spots: () => SpotSpec[];
}
export const hammer = (b: Bench, o: SpotOpts): StepDef =>
  effort(b, {
    need: 3,
    ...o,
    motion: 'tap',
    tool: TOOLS.hammer,
    sound: 'bonk',
    sparks: (bb, s) => {
      bb.fx.star(s.world, { n: 5, size: 0.05, out: 1.5, up: 1, life: 0.45 });
      bb.fx.dot(s.world, { n: 3, size: 0.03, color: 0xfff6e4, out: 1, up: 0.5, life: 0.3 });
    },
  });
export const pump = (b: Bench, o: SpotOpts): StepDef =>
  effort(b, { need: 5, ...o, motion: 'pump', sound: 'pumpDown', fine: 1 });
export const sand = (b: Bench, o: SpotOpts & { wash?: boolean }): StepDef =>
  effort(b, {
    need: 5,
    ...o,
    motion: 'rub',
    tool: o.wash ? TOOLS.sponge : TOOLS.block,
    sound: 'scrub',
    sparks: (bb, s) =>
      bb.fx.dot(
        s.world,
        o.wash
          ? { n: 4, color: [0xffffff, 0xd8f4ff], size: 0.05, out: 0.5, up: 0.6, fall: -0.05, life: 0.8, spread: 0.2 }
          : { n: 4, color: [0xf4dcb4, 0xe9c794], size: 0.022, out: 0.7, up: 0.2, fall: 0.5, life: 0.6, spread: 0.16 },
      ),
  });
export const comb = (b: Bench, o: SpotOpts): StepDef =>
  effort(b, { need: 3, ...o, motion: 'rub', tool: TOOLS.comb, sound: 'combing' });

// ---- saw, weld, sew, snip, ice, curl: along a line ----
type L = Omit<LineOpts, 'tool' | 'sound'>;
/** Each spot is one cut; give it a `path` from the top of the wood to the bottom. */
export const saw = (b: Bench, o: SpotOpts): StepDef =>
  effort(b, {
    need: 5,
    ...o,
    motion: 'rub',
    tool: TOOLS.saw!,
    sound: 'sawing',
    handle: (a, s, t) => {
      a.pos.y += 0.03;
      if (s.hands || a.press) a.pos.z += Math.sin(t * 13) * 0.14;
    },
    sparks: (bb, s) =>
      bb.fx.dot(s.world, { n: 4, color: [0xf4dcb4, 0xe9c794], size: 0.025, out: 0.5, up: 0.3, fall: 0.7, life: 0.7 }),
  });
/** Soft sparkles that drift, never a flash. */
export const weld = (b: Bench, o: L): StepDef =>
  line(b, {
    need: 6,
    ...o,
    tool: TOOLS.torch!,
    sound: 'sizzle',
    sparks: (bb, s) =>
      bb.fx.dot(s.world, {
        n: 3,
        color: [0xffd98a, 0xffb870, 0xfff1c4],
        size: 0.022,
        out: 0.8,
        up: 0.8,
        fall: 0.45,
        life: 0.6,
      }),
  });
export const sew = (b: Bench, o: L): StepDef =>
  line(b, {
    need: 7,
    ...o,
    tool: TOOLS.needle!,
    sound: 'stitch',
    handle: (a, s) => {
      a.press *= 0.5 + 0.5 * Math.cos(s.p * s.need * 6.2832);
    },
  });
export const snip = (b: Bench, o: L): StepDef =>
  line(b, {
    need: 6,
    ...o,
    tool: TOOLS.scissors!,
    sound: 'snip',
    handle: (a, s) => {
      a.roll = Math.sin(s.p * s.need * 6.2832) * 0.16;
      a.press = 1;
    },
    sparks: (bb, s) =>
      bb.fx.dot(s.world, { n: 2, color: [0xffffff, 0xffd9e8], size: 0.03, out: 0.4, up: 0.2, fall: 0.5, life: 0.7 }),
  });
export const ice = (b: Bench, o: L): StepDef => line(b, { need: 7, ...o, tool: TOOLS.bag!, sound: 'squish' });
export const curl = (b: Bench, o: L): StepDef =>
  line(b, {
    need: 6,
    ...o,
    tool: TOOLS.curler!,
    sound: 'combing',
    handle: (a, s) => {
      a.roll = s.p * 14;
    },
  });
/** A row of equal pieces that grows behind the hand: stitches, rosettes, weld beads. */
export const row = (
  g: BufferGeometry,
  n: number,
  put: (t: number, i: number, o: Object3D) => void,
  color: (i: number) => number,
  mat: Material = toyMat,
): Seam => {
  const c = new Color();
  return new Seam(g, mat, n, put, (i) => c.setHex(color(i)));
};

// ---- cloth, dip, string: choosing with a flourish ----
export type ClothOpts = PickOpts;
/** Fabric, colour, pattern or cut from the tray onto the garment: change your mind as often as you like. */
export const cloth = (b: Bench, o: ClothOpts): StepDef => pick(b, { sound: 'cloth', ...o });
export interface DipOpts extends Omit<PickOpts, 'show'> {
  /** Colour creeps up: `front` runs 0..1. */ rise(item: string, front: number): void;
  sec?: number;
}
export const dip = (b: Bench, o: DipOpts): StepDef => {
  let run = 0;
  return pick(b, {
    sound: 'drip',
    ...o,
    show: (i, instant) => {
      if (instant) {
        o.rise(i, 1);
        return;
      }
      const me = ++run;
      b.tween(o.sec ?? 0.9, (k) => {
        if (me === run) o.rise(i, easeInOut(k));
      });
    },
  });
};
export interface StringOpts extends Omit<FitOpts, 'places' | 'put' | 'once'> {
  on: Object3D;
  slots: number;
  /** Where bead `i` hangs. */ slot(i: number): V3;
  /** Where the string is held: beads slide on from here. */ open?: (half: Half) => V3;
  bead(item: string): Object3D;
  r?: number;
}
/** Beads on a string. Two children thread from both ends. Ends by itself when the string is full, or with the tick. */
export function string(b: Bench, o: StringOpts): StepDef {
  const on = new Map<number, Object3D>(),
    n = o.slots,
    order = (i: number): number => i;
  const set = (i: number, item: string, instant: boolean): void => {
    const was = on.get(i);
    if (was) o.on.remove(was);
    const m = o.bead(item);
    m.userData.item = item;
    on.set(i, m);
    o.on.add(m);
    const to = o.slot(i),
      from = o.open?.(i < n / 2 ? 0 : 1) ?? to;
    if (instant) {
      m.position.set(to[0], to[1], to[2]);
      return;
    }
    b.tween(
      0.36,
      (k) => {
        const e = k * k * (3 - 2 * k),
          w = Math.sin(k * 9) * (1 - k) * 0.06;
        m.position.set(
          from[0] + (to[0] - from[0]) * e,
          from[1] + (to[1] - from[1]) * e + w,
          from[2] + (to[2] - from[2]) * e,
        );
        m.rotation.z = (1 - e) * 5;
      },
      () => {
        b.sfx('bead', 1, 1 + (i % 5) * 0.12);
      },
    );
  };
  return fit(b, {
    arrive: 1,
    ...o,
    end: o.end ?? 'tick',
    places: () =>
      Array.from({ length: n }, (_, i) => ({
        id: 's' + order(i),
        on: o.on,
        at: o.slot(i),
        r: o.r ?? 0.14,
        half: b.players === 2 ? ((i < n / 2 ? 0 : 1) as Half) : undefined,
      })),
    put: (p, item, instant) => set(Number(p.id.slice(1)), item, instant),
    exit: () => {
      b.store[o.id + ':beads'] = Array.from({ length: n }, (_, i) => on.get(i)?.userData.item ?? null);
      o.exit?.(false);
    },
  });
}

// ---- test: switch it on ----
export interface TestOpts {
  id: string;
  icon: string;
  shot: Shot;
  /** The big switch. */ lever: { on: Object3D; at: V3; r?: number; show(p: number, kick: number): void };
  start(): void;
  /** `t` seconds since it was switched on; `push` springs up with every further touch. */ run(
    t: number,
    dt: number,
    push: number,
  ): void;
  cheer?(f: Finger): void;
  /** Seconds before the tick shows. */ sec?: number;
  /** What hops for joy when it works, and what else happens at each of the three hops (a horn, a leap of its own). */ hop?(): Object3D | null;
  beat?(i: number): void;
}
class TestStep implements Step {
  readonly end = 'tick' as const;
  private readonly b: Bench;
  private readonly o: TestOpts;
  private readonly lever: EffortStep;
  private t = -1;
  private push = 0;
  private readonly any: Holdable;
  private readonly party: Party;
  constructor(b: Bench, o: TestOpts) {
    this.party = new Party(b, o.shot, o.hop && (() => o.hop!()), o.beat && ((i) => o.beat!(i)));
    this.b = b;
    this.o = o;
    this.any = {
      down: (f) => this.poke(f),
      move: () => {
        this.push = Math.min(1.5, this.push + 0.02);
      },
    };
    this.lever = new EffortStep(b, {
      id: o.id,
      icon: o.icon,
      shot: o.shot,
      motion: 'tap',
      sound: 'seat',
      need: 1,
      fine: 1,
      spots: () => [
        {
          on: o.lever.on,
          at: o.lever.at,
          r: o.lever.r ?? 0.25,
          show: o.lever.show,
          end: () => {
            this.t = 0;
            this.b.friend?.joy();
            o.start();
            this.party.start();
          },
        },
      ],
    });
  }
  private poke(f: Finger): void {
    this.push = Math.min(1.6, this.push + 0.8);
    this.b.rayAt(f.x, f.y).ray.at(3.2, v);
    this.b.fx.star(v, { n: 5, size: 0.04, out: 0.5, up: 0.7 });
    this.b.sfx('note', 0.6, 1 + this.push * 0.4);
    this.o.cheer?.(f);
  }
  enter(): void {
    this.lever.enter();
  }
  complete(): boolean {
    return this.t > (this.o.sec ?? 3.2);
  }
  ready(): boolean {
    return this.complete();
  }
  /** Anywhere in the picture switches it on: the lever is only the nicest place. */
  grab(f: Finger): Holdable | null {
    return this.t < 0 ? this.lever.nearest(f, 1e9) : this.any;
  }
  update(dt: number): void {
    this.lever.update(dt);
    if (this.t >= 0) {
      this.t += dt;
      this.push *= Math.exp(-1.3 * dt);
      this.o.run(this.t, dt, this.push);
      this.party.update(dt);
    }
  }
  hint(h: Half, out: Hint): boolean {
    if (this.t < 0) return this.lever.hint(h, out);
    if (this.complete()) return false;
    return false;
  }
  exit(): void {
    this.party.end();
  }
  help(h: Half, dt: number): void {
    this.lever.help(h, dt * 3);
  }
  settle(): void {}
  pack(): unknown {
    return null;
  }
}
export const test = (b: Bench, o: TestOpts): StepDef => ({
  id: o.id,
  icon: o.icon,
  shot: o.shot,
  make: () => new TestStep(b, o),
});
export { drive, type DriveSpec, type DriveOpts, type Drive } from './drive.ts';
export { cover, tint, type CoverOpts, type TintOpts, type TintPart } from './surface.ts';
export { pipes, pipeWay, wires, Cables, type PipeOpts, type WireOpts } from './links.ts';

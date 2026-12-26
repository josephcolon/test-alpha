/** The wooden tray at the bottom edge: real things to pick, always in reach. It hangs in front of the camera. */
import { Group, Mesh, Object3D, Quaternion, Vector3 } from 'three';
import { Spring, clamp, damp, easeOutBack } from '../core/math.ts';
import { PAL } from '../render/palette.ts';
import { Builder, toyMat } from '../render/toy.ts';
import type { Bench } from './bench.ts';
import type { Finger, Half } from './types.ts';

/** How far in front of the lens the tray hangs. */
const FAR = 1.6;
/** The board lies a little deeper than its things: enlarged by this it still lines up with them. */
const DEEP = (FAR + 0.05) / FAR;
export interface TraySpec {
  id: string;
  /** The thing itself, or how to build it (called when the tray is filled). */
  obj: Object3D | (() => Object3D);
  /** Radius of the thing in its own units, so that everything looks equally big. */
  size: number;
  /** Which child may use it when two play. Without it the items are dealt out in turn. */
  half?: Half;
  /** How it stands on the tray. */
  turn?: readonly [number, number, number];
  /** Little gap before it: starts a new group. */
  gap?: boolean;
}
export class TrayItem {
  readonly id: string;
  readonly obj: Object3D;
  readonly size: number;
  readonly half: Half;
  readonly gap: boolean;
  /** Turns about, leans with the hand, grows when picked. */
  readonly holder = new Group();
  hx = 0;
  hy = 0;
  x = 0;
  y = 0;
  vx = 0;
  pop = 0;
  out = false;
  picked = false;
  gone = false;
  held: Finger | null = null;
  readonly grow = new Spring(0, 260, 15);
  private readonly turn: Quaternion;
  wobble = 0;
  constructor(s: TraySpec, half: Half) {
    this.id = s.id;
    this.obj = typeof s.obj === 'function' ? s.obj() : s.obj;
    this.size = s.size;
    this.half = half;
    this.gap = !!s.gap;
    this.holder.add(this.obj);
    const t = s.turn ?? [0, 0, 0];
    this.obj.rotation.set(t[0], t[1], t[2]);
    this.turn = this.obj.quaternion.clone();
    this.obj.traverse((o) => {
      o.castShadow = false;
      o.receiveShadow = false;
      o.frustumCulled = false;
      o.renderOrder = 5;
    });
  }
  straight(out: Quaternion): Quaternion {
    return out.copy(this.turn);
  }
}
export class Tray {
  readonly group = new Group();
  items: TrayItem[] = [];
  /** Height of the tray in px, 0 when hidden, safe edge included. */
  px = 0;
  pitch = 88;
  private readonly b: Bench;
  private boards: Mesh[] = [];
  private up = 0;
  private want = 0;
  private scale = 1;
  private midY = 0;
  constructor(b: Bench) {
    this.b = b;
    b.cam.add(this.group);
  }
  /** Px per unit in the tray's plane. */
  get unit(): number {
    return this.scale;
  }
  /** `fair`: things to choose from. Two children then get the same number, or there is a quarrel. */
  show(list: readonly TraySpec[], fair = false): void {
    this.clear();
    const two = this.b.players === 2,
      cap = two ? (this.b.w < 760 ? 3 : 4) : Math.max(4, Math.floor((this.b.w - 20) / 88)),
      many = [0, 0];
    let turn = 0;
    for (const s of list) {
      const half: Half = two ? (s.half ?? ((turn++ % 2) as Half)) : 0;
      if (many[half]! >= cap) continue;
      many[half]!++; // never smaller than a thumb: what does not fit stays in the cupboard
      const it = new TrayItem(s, half);
      this.items.push(it);
      this.group.add(it.holder);
      it.pop = -0.08 * this.items.length;
    }
    const less = Math.min(many[0]!, many[1]!);
    if (two && fair && less > 0)
      for (const half of [0, 1] as const)
        for (; many[half]! > less; many[half]!--) {
          let i = this.items.length - 1;
          while (this.items[i]!.half !== half) i--;
          this.group.remove(this.items[i]!.holder);
          this.items.splice(i, 1);
        }
    this.want = list.length ? 1 : 0;
    this.layout(true);
  }
  hide(): void {
    this.want = 0;
  }
  private clear(): void {
    for (const it of this.items) {
      this.group.remove(it.holder);
      it.holder.traverse((o) => {
        if (o instanceof Mesh && !o.userData.shared) o.geometry.dispose();
      });
    }
    this.items = [];
    this.sweep();
  }
  private sweep(): void {
    for (const m of this.boards) {
      this.group.remove(m);
      m.geometry.dispose();
    }
    this.boards = [];
  }
  layout(fresh = false): void {
    const { w, h } = this.b,
      ins = this.b.insets,
      two = this.b.players === 2,
      bottom = Math.max(8, ins.b);
    const k = (2 * FAR * Math.tan((this.b.cam.fov * Math.PI) / 360)) / Math.max(1, h);
    this.scale = 1 / k;
    this.sweep();
    this.px = this.want ? 94 + bottom : 0;
    this.midY = h - bottom - 47;
    if (!this.items.length) return;
    for (const half of two ? ([0, 1] as const) : ([0] as const)) {
      const mine = this.items.filter((i) => i.half === half);
      if (!mine.length) continue;
      const gaps = mine.filter((i, n) => i.gap && n > 0).length,
        x0 = two && half ? w / 2 + 8 : Math.max(10, ins.l),
        x1 = two && !half ? w / 2 - 8 : w - Math.max(10, ins.r);
      const pitch = Math.min(100, (x1 - x0 - 12) / (mine.length + gaps * 0.3));
      this.pitch = pitch;
      const wide = pitch * (mine.length + gaps * 0.3);
      let x = (x0 + x1) / 2 - wide / 2;
      const board = new Builder(),
        rim = two ? (this.b.sides[half] === 'truck' ? PAL.sun : PAL.pink) : PAL.wood;
      board
        .box((wide + 26) * k, 92 * k, 0.05, 30 * k, rim, { at: [0, 0, -0.03], seg: 4 })
        .box((wide + 12) * k, 78 * k, 0.05, 24 * k, 0xf6dcb4, { at: [0, 0, -0.015], seg: 4 });
      const cx = (x0 + x1) / 2;
      for (const [n, it] of mine.entries()) {
        if (it.gap && n) x += pitch * 0.3;
        it.hx = x + pitch / 2;
        it.hy = this.midY;
        x += pitch;
        if (fresh) {
          it.x = it.hx;
          it.y = it.hy;
        }
        // A hollow darker than the board: white and cream things lie in it too.
        board.ball(1, 0xd6b18c, { at: [(it.hx - cx) * k, 0, 0.004], scale: [33 * k, 33 * k, 0.012], seg: 20 });
      }
      const m = new Mesh(board.build().geometry, toyMat);
      m.castShadow = m.receiveShadow = false;
      m.frustumCulled = false;
      m.position.set((cx - w / 2) * k, (h / 2 - this.midY) * k, -FAR - 0.05);
      m.position.x *= DEEP;
      m.position.y *= DEEP;
      m.scale.setScalar(DEEP);
      m.userData.y = m.position.y;
      this.group.add(m);
      this.boards.push(m);
    }
  }
  /** The item under a finger; anything in the tray band counts for its nearest item. */
  hit(f: Finger): TrayItem | null {
    if (!this.want || f.y < this.midY - 56) return null;
    let best: TrayItem | null = null,
      d = this.pitch * 0.75;
    for (const it of this.items) {
      if (it.gone || it.held || (this.b.players === 2 && it.half !== f.half)) continue;
      const e = Math.abs(it.hx - f.x);
      if (e < d) {
        d = e;
        best = it;
      }
    }
    return best;
  }
  update(dt: number): void {
    this.up = damp(this.up, this.want, 9, dt);
    this.group.visible = this.up > 0.01;
    if (!this.group.visible) {
      if (this.items.length && !this.want) this.clear();
      return;
    }
    const k = 1 / this.scale,
      { w, h } = this.b,
      sink = (1 - this.up) * 130 * k;
    for (const m of this.boards) m.position.y = m.userData.y - sink;
    for (const it of this.items) {
      const f = it.held;
      const tx = f ? f.x : it.hx,
        ty = f ? f.y - 34 : it.hy,
        x0 = it.x;
      it.x = damp(it.x, tx, f ? 26 : 12, dt);
      it.y = damp(it.y, ty, f ? 26 : 12, dt);
      it.vx = damp(it.vx, (it.x - x0) / Math.max(dt, 0.001), 10, dt);
      it.pop = Math.min(1, it.pop + dt * 3.2);
      it.wobble = Math.max(0, it.wobble - dt * 1.6);
      const g = it.grow.step(it.gone || it.out ? 0 : f ? 1.28 : it.picked ? 1.16 : 1, dt),
        born = it.pop < 0 ? 0 : easeOutBack(clamp(it.pop, 0, 1));
      const near = (FAR - (f ? 0.06 : 0.03)) / FAR,
        bob = it.picked && !f ? Math.sin(this.b.time * 3) * 2.5 : 0;
      it.holder.position.set(
        (it.x - w / 2) * k * near,
        (h / 2 - it.y + bob) * k * near - (f ? 0 : sink),
        -FAR + (f ? 0.06 : 0.03),
      );
      it.holder.rotation.set(
        0,
        clamp(it.vx * 0.0011, -0.7, 0.7) + (it.picked ? Math.sin(this.b.time * 1.6) * 0.25 : 0),
        clamp(-it.vx * 0.0009, -0.5, 0.5) + Math.sin(it.wobble * 22) * it.wobble * 0.25,
      );
      it.holder.scale.setScalar(Math.max(0.0001, (g * born * 31 * k) / it.size));
    }
  }
  /** Where an item is in the world now, for flying from there. */
  world(it: TrayItem, pos: Vector3, quat: Quaternion): number {
    it.holder.updateWorldMatrix(true, true);
    it.holder.getWorldPosition(pos);
    it.obj.getWorldQuaternion(quat);
    return it.holder.scale.x;
  }
  dispose(): void {
    this.clear();
    this.b.cam.remove(this.group);
  }
}

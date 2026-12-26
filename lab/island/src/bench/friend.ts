/** The other hero keeps a child company who plays alone: watches, hops for joy, and lends a hand when nothing happens for a while. */
import { Vector3, type Object3D } from 'three';
import { Spring, clamp, damp, turn } from '../core/math.ts';
import type { Who } from '../core/types.ts';
import { applyLook, type LookHandle } from './looks/index.ts';
import type { Bench } from './bench.ts';
import type { HeroRig, Hint } from './types.ts';

const p = new Vector3(),
  from = new Vector3(),
  s = { x: 0, y: 0 };
export class Friend {
  readonly rig: HeroRig;
  private readonly b: Bench;
  private readonly look: LookHandle | null;
  private hop = 0;
  /** 1: still aside, out of the way of whatever rolls in. 0: in its place. */
  private aside = 1;
  private readonly at: { x: number; z: number };
  private yaw: number;
  private readonly home: number;
  private readonly squash = new Spring(0, 170, 11);
  private helping = 0;
  private spark = 0;
  private readonly who: Who;
  /** Set by a project: hops onto this (a boat, a wagon) and rides along. */
  seat: Object3D | null = null;
  private sat = 0;
  constructor(b: Bench, who: Who, at: { x: number; z: number; yaw: number; scale: number }) {
    this.b = b;
    this.who = who;
    this.at = at;
    this.rig = b.host.rig(who);
    this.look = applyLook(who, this.rig, b.host.look(who));
    this.home = this.yaw = at.yaw;
    this.rig.root.position.set(at.x + b.room.aside[0], 0, at.z + b.room.aside[1]);
    this.rig.root.scale.multiplyScalar(at.scale);
    this.rig.root.rotation.y = at.yaw;
    b.scene.add(this.rig.root);
  }
  dispose(): void {
    this.look?.dispose();
  }
  joy(): void {
    if (this.hop <= 0) this.hop = 1;
  }
  rest(): void {
    this.helping = 0;
  }
  near(x: number, y: number): boolean {
    this.rig.root.getWorldPosition(p);
    p.y += 1;
    this.b.toScreen(p, s);
    return Math.hypot(s.x - x, s.y - y) < 80;
  }
  /** Looks at the next thing and sends little sparks over to it. */
  lend(h: Hint, dt: number): void {
    this.helping = 1;
    this.spark -= dt;
    if (this.spark > 0) return;
    this.spark = 0.16;
    from.copy(this.rig.root.position);
    from.y += 1.5;
    p.set(h.gx, h.gy, h.gz);
    const k = (this.b.time * 1.4) % 1;
    from.lerp(p, k);
    from.y += Math.sin(k * Math.PI) * 0.5;
    this.b.fx.star(from, { n: 2, size: 0.05, out: 0.15, up: 0.2, life: 0.5 });
    if (this.hop <= 0) this.hop = 0.6;
  }
  update(dt: number): void {
    const r = this.rig,
      t = this.b.time;
    if (this.hop > 0) {
      this.hop -= dt * 1.9;
      if (this.hop <= 0) this.squash.v = -3;
    }
    const up = this.hop > 0 ? Math.sin(clamp(this.hop, 0, 1) * Math.PI) * 0.34 * (this.b.reduced ? 0.4 : 1) : 0,
      q = this.squash.step(0, dt);
    if (this.aside > 0 && this.b.phase !== 'arrive') {
      // Comes to its place in two small hops.
      if (this.hop <= 0 && this.aside > 0.1) this.hop = 0.9;
      this.aside = Math.max(0, this.aside - dt * 1.1);
    }
    const k = this.aside * this.aside * (3 - 2 * this.aside);
    r.root.position.set(this.at.x + this.b.room.aside[0] * k, up, this.at.z + this.b.room.aside[1] * k);
    if (this.seat) {
      const was = this.sat;
      this.sat = Math.min(1, this.sat + dt * 1.3);
      this.seat.getWorldPosition(p);
      const e = this.sat * this.sat * (3 - 2 * this.sat);
      r.root.position.lerp(p, e);
      r.root.position.y += Math.sin(this.sat * Math.PI) * 0.8;
      if (was < 1 && this.sat >= 1) this.squash.v = -4;
    }
    r.body.scale.set(1 - q * 0.05, 1 + q * 0.06 + Math.sin(t * 1.7) * 0.008, 1 - q * 0.05);
    const want = this.home + (this.helping ? -0.25 : Math.sin(t * 0.35) * 0.18);
    this.yaw += turn(this.yaw, want) * (1 - Math.exp(-4 * dt));
    r.root.rotation.y = this.yaw;
    if (this.seat) {
      // Looks where the ride goes, and a little to the child.
      this.seat.getWorldDirection(p);
      r.root.rotation.y += turn(this.yaw, Math.atan2(p.x, p.z) * 0.8) * this.sat;
    }
    const head = r.parts.head;
    if (head && this.who === 'unicorn') {
      head.rotation.z = Math.sin(t * 0.8) * 0.06;
      head.rotation.x = damp(head.rotation.x, 0.08, 4, dt);
    }
    const eyes = r.parts.eyes;
    if (eyes) {
      const b = (t % 4.1) / 0.16;
      eyes.scale.y = b < 1 ? 1 - Math.sin(b * Math.PI) * 0.88 : 1;
    }
    const tail = r.parts.tail;
    if (tail) tail.rotation.y = Math.sin(t * 1.4) * 0.16;
    r.sync();
    this.look?.update(dt);
  }
}

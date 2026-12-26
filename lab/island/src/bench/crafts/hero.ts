/** A hero who tries on what was just made: comes onto the table, turns, hops, and wears it for real. */
import { Group } from 'three';
import { Spring, clamp, damp, turn } from '../../core/math.ts';
import type { Who } from '../../core/types.ts';
import type { Bench } from '../bench.ts';
import { applyLook, type LookHandle } from '../looks/index.ts';
import type { Crafts } from '../looks/craft.ts';
import type { HeroRig } from '../types.ts';

/** The look of a hero with something new added to it. */
export function withCraft(look: unknown, more: Crafts): Record<string, unknown> {
  const l = (look && typeof look === 'object' ? { ...(look as object) } : { v: 1 }) as Record<string, unknown>, was = l.craft && typeof l.craft === 'object' ? (l.craft as Crafts) : {};
  const craft: Crafts = { ...was, ...more };
  // One thing on the head at a time: what was made last.
  if (more.cap) craft.tiara = null;
  if (more.tiara) craft.cap = null;
  l.craft = craft;
  return l;
}

export class Hero {
  readonly root = new Group();
  readonly rig: HeroRig;
  readonly who: Who;
  private readonly b: Bench;
  private on: LookHandle | null;
  private readonly squash = new Spring(0, 170, 11);
  private hop = 0;
  private yaw: number;
  home: number;
  spin = 0;
  constructor(b: Bench, who: Who, yaw: number) {
    this.b = b;
    this.who = who;
    this.rig = b.host.rig(who);
    this.on = applyLook(who, this.rig, b.host.look(who));
    this.home = this.yaw = yaw;
    this.root.add(this.rig.root);
  }
  wear(look: unknown): void {
    this.on?.dispose();
    this.on = applyLook(this.who, this.rig, look);
    this.squash.v += 2.4;
  }
  joy(): void {
    if (this.hop <= 0) this.hop = 1;
  }
  update(dt: number): void {
    const t = this.b.time, r = this.rig, calm = this.b.reduced ? 0.3 : 1;
    if (this.hop > 0) {
      this.hop -= dt * 1.9;
      if (this.hop <= 0) this.squash.v = -3;
    }
    if (Math.abs(this.spin) > 0.3) this.yaw += this.spin * dt * calm;
    else this.yaw += turn(this.yaw, this.home + Math.sin(t * 0.5) * 0.12) * (1 - Math.exp(-4 * dt));
    this.spin = damp(this.spin, 0, 0.9, dt);
    r.root.rotation.y = this.yaw;
    r.root.position.y = this.hop > 0 ? Math.sin(clamp(this.hop, 0, 1) * Math.PI) * 0.3 * calm : 0;
    const q = clamp(this.squash.step(0, dt), -1, 1);
    r.body.scale.set(1 - q * 0.04, 1 + q * 0.05 + Math.sin(t * 1.7) * 0.006, 1 - q * 0.04);
    const { head, eyes, tail } = r.parts;
    if (head && this.who === 'unicorn') head.rotation.set(Math.sin(t * 0.9) * 0.04, Math.sin(t * 0.45) * 0.15, Math.sin(t * 0.7) * 0.04);
    if (tail && this.who === 'unicorn') tail.rotation.y = Math.sin(t * 1.3) * 0.14;
    if (eyes) {
      const k = (t % 4.3) / 0.17;
      eyes.scale.y = k < 1 ? 1 - Math.sin(k * Math.PI) * 0.88 : 1;
    }
    r.sync();
    this.on?.update(dt);
  }
  dispose(): void {
    this.on?.dispose();
  }
}

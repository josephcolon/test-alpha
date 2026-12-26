/**
 * Sitting in something that moves: the sled, the ice carousel. Both heroes keep all their own ways;
 * only while they sit somewhere do a child's wishes go to the seat instead of to the wheels.
 */
import { Vector3 } from 'three';
import { easeInOut } from '../../core/math.ts';
import { WHO, type Who } from '../../core/types.ts';
import type { InstallToy } from '../../island.ts';
import { aboard } from '../../toys/build/shared.ts';
import { hubOf } from './hub.ts';

export interface Seat {
  /** Where this hero sits just now. */
  place(w: Who, out: Vector3): void;
  heading: number;
  /** Nose down (positive) or up. */
  tilt?: number;
  /** Heroes are toys on a toy: how big they are while they sit. */
  size: number;
  /** A finger leads this hero. */
  steer(w: Who, x: number, z: number, mag: number): void;
  /** Somebody sends the hero elsewhere. True when it may get out now. */
  free(w: Who): boolean;
}

export interface Riders {
  sit(w: Who, seat: Seat): boolean;
  /** Out, in an arc, to an open place near (x, z). */
  off(w: Who, x: number, z: number, then?: (() => void) | null): void;
  /** The seat this hero has, or null. */
  on(w: Who): Seat | null;
  /** It has arrived in its seat. */
  settled(w: Who): boolean;
}

const HOP = 0.7;

export const installRiders: InstallToy = (is) => {
  const seats: Record<Who, Seat | null> = { truck: null, unicorn: null }, t: Record<Who, number> = { truck: 0, unicorn: 0 };
  const from: Record<Who, Vector3> = { truck: new Vector3(), unicorn: new Vector3() }, to = new Vector3(), spot = { x: 0, z: 0 };

  const riders: Riders = {
    on: (w) => seats[w],
    settled: (w) => seats[w] !== null && t[w] >= HOP,
    sit(w, seat) {
      const h = is.heroes[w];
      if (seats[w] || h.busy || h.mount || aboard[w]) return false;
      h.halt();
      seats[w] = seat;
      aboard[w] = true;
      t[w] = 0;
      from[w].copy(h.pos);
      is.sound.play('whoosh', { x: h.pos.x, z: h.pos.z });
      is.events.emit('boat:ride', { who: w, on: true });
      return true;
    },
    off(w, x, z, then = null) {
      const h = is.heroes[w];
      if (!seats[w]) return;
      seats[w] = null;
      aboard[w] = false;
      h.carried = true;
      is.ground.nearestOpen(x, z, 1, spot);
      const x0 = h.pos.x, y0 = h.pos.y, z0 = h.pos.z, x1 = spot.x, z1 = spot.z, y1 = is.ground.height(x1, z1), s0 = h.rig.root.scale.x;
      is.events.emit('boat:ride', { who: w, on: false });
      is.sound.play('whoosh', { x: x0, z: z0, pitch: 1.2 });
      is.tasks.tween(0.6, (k) => {
        h.pos.set(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * 1.5, z0 + (z1 - z0) * k);
        h.rig.root.scale.setScalar(s0 + (1 - s0) * k);
      }, () => {
        h.rig.root.scale.setScalar(1);
        h.carried = false;
        h.pusher.ghost = false;
        h.put(x1, z1);
        h.jolt(0, 0, 2.4);
        is.fx.burst('dot', x1, y1 + 0.15, z1, { n: 8, color: 0xffffff, size: 0.28, out: 2, up: 0.8, life: 0.5 });
        then?.();
      });
    },
  };
  hubOf(is).riders = riders;

  const sit = (w: Who, dt: number): void => {
    const h = is.heroes[w], s = seats[w]!;
    t[w] = Math.min(HOP, t[w] + dt);
    s.place(w, to);
    const k = easeInOut(t[w] / HOP), f = from[w];
    h.pos.set(f.x + (to.x - f.x) * k, f.y + (to.y - f.y) * k + Math.sin(k * Math.PI) * 1.8, f.z + (to.z - f.z) * k);
    h.rig.root.scale.setScalar(1 + (s.size - 1) * k);
    h.heading = s.heading;
    h.vx = h.vz = h.speed = 0;
  };

  for (const w of WHO) {
    const h = is.heroes[w], steer = h.steer.bind(h), go = h.goTo.bind(h), up = h.update.bind(h);
    h.steer = (x, z, m) => {
      const s = seats[w];
      if (s) s.steer(w, x, z, m);
      else steer(x, z, m);
    };
    h.goTo = (x, z, o = {}) => {
      const s = seats[w];
      if (!s) { go(x, z, o); return; }
      if (!s.free(w)) return;
      const l = Math.hypot(x - h.pos.x, z - h.pos.z) || 1;
      riders.off(w, h.pos.x + ((x - h.pos.x) / l) * 2.6, h.pos.z + ((z - h.pos.z) / l) * 2.6, () => go(x, z, o));
    };
    h.update = (dt) => {
      if (!seats[w]) { up(dt); return; }
      sit(w, dt);
      h.carried = true;
      up(dt);
      h.carried = false;
      h.rig.root.rotation.set(seats[w]!.tilt ?? 0, h.heading, 0, 'YXZ');
      h.pusher.ghost = true;
      h.surface = 'wood';
      h.depth = 0;
      h.air = false;
    };
  }
  return { id: 'riders', state: () => ({ truck: seats.truck !== null, unicorn: seats.unicorn !== null }) };
};

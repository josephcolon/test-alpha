/**
 * Sitting on the train. The heroes keep all their own ways; only while they ride do their fingers
 * talk to the engine instead (the same idea as the boats of the seaside).
 */
import { Vector3 } from 'three';
import { easeInOut, turn } from '../../core/math.ts';
import { other, type Who } from '../../core/types.ts';
import type { Island } from '../../island.ts';
import { aboard } from '../../toys/build/shared.ts';
import type { Train } from './train.ts';

export interface Seat {
  on(): void;
  off(x?: number, z?: number, then?: (() => void) | null): void;
  sits(): boolean;
  /** -1 against the rails .. 1 along them; 0 without a finger. */
  push(yaw: number): number;
}
const SMALL: Record<Who, number> = { truck: 0.6, unicorn: 0.68 };
const spot = { x: 0, z: 0 };

export function rider(is: Island, train: Train, w: Who): Seat {
  const h = is.heroes[w], from = new Vector3(), steer = h.steer.bind(h), go = h.goTo.bind(h), halt = h.halt.bind(h), up = h.update.bind(h);
  let on = false, fly = 0, sx = 0, sz = 0, mag = 0, fresh = 0;

  h.steer = (x, z, m) => { if (!on) { steer(x, z, m); return; } sx = x; sz = z; mag = m; fresh = 0.15; };
  h.goTo = (x, z, o = {}) => {
    if (!on) { go(x, z, o); return; }
    // Only a child's own tap counts, not the friend tagging along. Near by it means: out here, please.
    // A wish somewhere else does as well; one that is about the ride points at the rider itself.
    const far = Math.hypot(x - h.pos.x, z - h.pos.z), errand = is.folk.onErrand(w);
    if ((h.idle > 0.5 && !errand) || far < 3.2) return;
    if (errand) seat.off(x, z, () => go(x, z, o)); else if (far < 9 || o.then) seat.off(x, z, o.then ? () => go(x, z, o) : null); else train.toot();
  };
  h.halt = () => halt();
  h.update = (dt) => {
    if (!on) { up(dt); return; }
    h.carried = true;
    up(dt);
    h.carried = false;
    h.pusher.ghost = true;
    h.surface = 'wood';
    h.depth = 0;
    h.air = false;
    fresh = Math.max(0, fresh - dt);
    sit(dt);
  };

  /** The one who came first drives; the other one has the coach behind the engine. */
  const drives = (): boolean => (aboard[other(w)] && train.seats[other(w)].sits() ? w === lead(train) : true);
  function sit(dt: number): void {
    const front = drives(), at = front ? train.nose : train.cars[0]!, back = front ? -0.62 : -0.1, x = at.x + Math.sin(at.yaw) * back, z = at.z + Math.cos(at.yaw) * back, y = at.y + 0.86;
    if (fly < 1) {
      fly = Math.min(1, fly + dt / 0.75);
      const k = easeInOut(fly);
      h.pos.set(from.x + (x - from.x) * k, from.y + (y - from.y) * k + Math.sin(k * Math.PI) * 1.9, from.z + (z - from.z) * k);
      h.rig.root.scale.setScalar(1 + (SMALL[w] - 1) * k);
      if (fly >= 1) { h.jolt(0, 0, 2.2); is.sound.play('boop', { x, z }); }
    } else h.pos.set(x, y, z);
    h.heading += turn(h.heading, at.yaw) * Math.min(1, dt * 12);
    h.vx = Math.sin(at.yaw) * train.speed;
    h.vz = Math.cos(at.yaw) * train.speed;
    h.speed = 0;
  }

  const seat: Seat = {
    on() {
      if (on || h.busy) return;
      h.halt();
      on = aboard[w] = true;
      fly = 0;
      mag = fresh = 0;
      from.copy(h.pos);
      if (!aboard[other(w)]) first.set(train, w);
      is.sound.play('whoosh', { x: from.x, z: from.z });
    },
    off(tx, tz, then = null) {
      if (!on) return;
      const x0 = h.pos.x, y0 = h.pos.y, z0 = h.pos.z, side = w === 'truck' ? 1 : -1, yaw = train.nose.yaw, q0 = h.rig.root.scale.x;
      const wx = tx === undefined ? x0 + Math.cos(yaw) * 2.8 * side : x0 + (tx - x0) * Math.min(1, 3 / (Math.hypot(tx - x0, tz! - z0) || 1)), wz = tz === undefined ? z0 - Math.sin(yaw) * 2.8 * side : z0 + (tz - z0) * Math.min(1, 3 / (Math.hypot(tx! - x0, tz - z0) || 1));
      is.ground.nearestOpen(wx, wz, 0.95, spot);
      const x = spot.x, z = spot.z, y1 = is.ground.height(x, z), to = Math.atan2(x - x0, z - z0);
      on = aboard[w] = false;
      h.carried = true;
      if (aboard[other(w)]) first.set(train, other(w));
      is.sound.play('whoosh', { x: x0, z: z0, pitch: 1.2 });
      is.tasks.tween(0.65, (k) => {
        h.pos.set(x0 + (x - x0) * k, y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * 1.6, z0 + (z - z0) * k);
        h.heading += turn(h.heading, to) * 0.2;
        h.rig.root.scale.setScalar(q0 + (1 - q0) * k);
      }, () => {
        h.rig.root.scale.setScalar(1);
        h.carried = false;
        h.pusher.ghost = false;
        h.put(x, z);
        h.jolt(0, 0, 2.2);
        is.sound.play('boop', { x, z, pitch: 0.8 });
        if (then) then(); else if (tx !== undefined) go(tx, tz!);
        train.left();
      });
      // A lone child takes the friend along.
      if (is.party.count === 1 && aboard[other(w)] && w === is.party.lead) is.tasks.after(0.25, () => train.seats[other(w)].off());
    },
    sits: () => on && fly >= 1,
    push(yaw) {
      if (!on || fresh <= 0 || mag < 0.12) return 0;
      const l = Math.hypot(sx, sz) || 1;
      return ((sx / l) * Math.sin(yaw) + (sz / l) * Math.cos(yaw)) * mag;
    },
  };
  // One button: at rest it lets them off, on the way it is the whistle.
  is.interact.addVerb({ id: 'whistle', who: w, rank: 3, icon: () => (train.speed < 1.4 && !train.leaves ? 'hopoff' : 'whistle'), can: () => on && fly >= 1, run: () => { if (train.speed < 1.4 && !train.leaves) seat.off(); else train.toot(); } });
  return seat;
}
const first = new WeakMap<Train, Who>();
const lead = (t: Train): Who => first.get(t) ?? 'truck';

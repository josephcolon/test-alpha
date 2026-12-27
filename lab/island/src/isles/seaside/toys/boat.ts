/**
 * Riding a boat on the very waves you see. Hop in, point where to go, and it
 * sails; both can sit in it and steer together. Point at a beach (or tap the
 * land) and it lets you out. Bells on the water ring a tune when touched.
 */
import { Vector3 } from 'three';
import { clamp, damp, easeInOut, turn } from '../../../core/math.ts';
import { WHO, other, type Who } from '../../../core/types.ts';
import type { InstallToy } from '../../../island.ts';
import { Character } from '../../../play/character.ts';
import type { Body } from '../../../play/physics.ts';
import { aboard, ink } from '../../../toys/build/shared.ts';
import { Pilot } from './pilot.ts';
declare module '../../../core/events.ts' { interface IslandEvents { /** A bell on the water was touched. */ bell: { i: number } } }
/** Decks no boat sails through. */
const BARS = new Set(['pier', 'bridge', 'jetty', 'ferry']);
const BIG = 1.5, SMALL = 0.74, spot = { x: 0, z: 0 }, at0 = { x: 0, z: 0 }, v = new Vector3();
interface Wish { x: number; z: number; mag: number; fresh: boolean; goal: boolean; gx: number; gz: number; then: (() => void) | null; stop: number; /** Seconds a finger has led while the boat sails home by itself. */ led: number }
export const installBoat: InstallToy = (is) => {
  const things: import('../../../play/interact.ts').Thing[] = [], pilot = new Pilot((x, z) => room(x, z), (x, z) => beachAt(x, z, 5.5));
  const G = is.ground, H = is.heroes, wish: Record<Who, Wish> = { truck: blank(), unicorn: blank() };
  const seat: Record<Who, number> = { truck: -1, unicorn: -1 }, fly: Record<Who, number> = { truck: 0, unicorn: 0 }, from: Record<Who, Vector3> = { truck: new Vector3(), unicorn: new Vector3() };
  let speed = 0, blocked = 0, trail = 0, wake = 0, rides = 0, sailed = 0;
  // The heroes keep all their own ways; only while they sit in a boat do their wishes go to the boat.
  const proto = Object.getOwnPropertyDescriptor(Character.prototype, 'going')!.get!;
  for (const w of WHO) {
    const h = H[w], steer = h.steer.bind(h), go = h.goTo.bind(h), halt = h.halt.bind(h), up = h.update.bind(h);
    h.steer = (x, z, m) => { if (!aboard[w]) { steer(x, z, m); return; } const q = wish[w]; if (pilot.on) { /* A finger that rests on the glass does not turn the boat round; one that leads does. */ q.led = m > 0.3 ? q.led + 1 / 60 : 0; if (q.led < 0.5) return; pilot.drop(); } q.led = 0; q.x = x; q.z = z; q.mag = m; q.fresh = true; q.goal = false; q.then = null; };
    h.goTo = (x, z, o = {}) => { if (!aboard[w]) { go(x, z, o); return; } if (h.idle > 0.5 && !(o.then && is.folk.onErrand(w))) return; /* only a child's own tap, not the friend tagging along */ if (o.then && G.depth(x, z) < 0.5) { homeward(w, x, z); return; } pilot.drop(); const q = wish[w]; q.goal = true; q.gx = x; q.gz = z; q.then = o.then ?? null; q.stop = o.stop ?? 0.4; };
    h.halt = () => { halt(); wish[w].goal = false; };
    // Under way in the boat is under way: an errand (folk.ask) lasts until the boat is there.
    Object.defineProperty(h, 'going', { configurable: true, get: () => (aboard[w] ? wish[w].goal || pilot.on : proto.call(h)) });
    h.update = (dt) => { if (!aboard[w]) { up(dt); return; } h.carried = true; up(dt); h.carried = false; h.pusher.ghost = true; h.surface = 'wood'; h.depth = 0; h.air = false; };
  }
  const saved = is.save.get<unknown>('boats', null), boats = is.scenery.boats.map((b, i) => {
    b.root.scale.setScalar(BIG); b.body.r *= BIG; const s = Array.isArray(saved) ? (saved[i] as unknown) : null; if (Array.isArray(s) && s.length === 3 && s.every((n) => Number.isFinite(n)) && room(s[0] as number, s[1] as number) > 0) { b.body.x = s[0] as number; b.body.z = s[1] as number; b.body.yaw = s[2] as number; } home(b.body); return b.body;
  });
  /** How much free water there is round a point; above 0 a boat may be there. */
  function room(x: number, z: number): number {
    let r = Math.min(G.depth(x, z) - 0.42, 45.5 - Math.abs(x), 33.5 - Math.abs(z)); for (let i = 0; i < G.decks.length; i++) { const d = G.decks[i]!; if (!d.on || !BARS.has(d.id)) continue; const bx = d.id === 'bridge' ? 28.2 : d.bx, dx = bx - d.ax, dz = d.bz - d.az, t = clamp(((x - d.ax) * dx + (z - d.az) * dz) / (dx * dx + dz * dz || 1), 0, 1); r = Math.min(r, Math.hypot(x - d.ax - dx * t, z - d.az - dz * t) - d.half - 1.25); }
    for (let i = 0; i < G.colliders.length; i++) { const c = G.colliders[i]!; if (c.on) r = Math.min(r, Math.hypot(x - c.x, z - c.z) - c.r - 1.2); } return r;
  }
  function home(b: Body): void { const m = b as { hx: number; hz: number }; m.hx = b.x; m.hz = b.z; }
  const on = (n: number): number => (seat.truck === n ? 1 : 0) + (seat.unicorn === n ? 1 : 0);
  const board = (w: Who, n: number): void => {
    const h = H[w], b = boats[n]!; if (aboard[w] || h.busy) return; h.halt(); Object.assign(wish[w], blank()); aboard[w] = true; seat[w] = n; fly[w] = 0.0001; from[w].copy(h.pos); b.moored = false; if (on(n) === 1) { speed = 0; rides++; } blocked = 0; is.sound.play('whoosh', { x: b.x, z: b.z }); is.events.emit('boat:ride', { who: w, on: true });
  };
  /** Out of the boat, in an arc, to a spot on land; then on to wherever the child pointed. */
  const land = (w: Who, x: number, z: number, then: (() => void) | null = null): void => {
    const h = H[w], n = seat[w], b = boats[n]!; if (!aboard[w]) return; const x0 = h.pos.x, y0 = h.pos.y, z0 = h.pos.z, y1 = G.height(x, z), q0 = h.rig.root.scale.x; aboard[w] = false; seat[w] = -1; h.carried = true; is.events.emit('boat:ride', { who: w, on: false });
    if (!on(n)) { b.moored = true; b.vx = b.vz = 0; home(b); is.save.set('boats', boats.map((c) => [+c.x.toFixed(1), +c.z.toFixed(1), +c.yaw.toFixed(2)])); }
    b.vy -= 0.8; is.sound.play('whoosh', { x: x0, z: z0, pitch: 1.2 }); const to = Math.atan2(x - x0, z - z0);
    is.tasks.tween(0.75, (k) => { h.pos.set(x0 + (x - x0) * k, y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * 1.9, z0 + (z - z0) * k); h.heading += turn(h.heading, to) * 0.2; h.rig.root.scale.setScalar(q0 + (1 - q0) * k); }, () => { h.rig.root.scale.setScalar(1); h.carried = false; h.pusher.ghost = false; h.put(x, z); h.jolt(0, 0, 2.4); is.sound.play('boop', { x, z, pitch: 0.8 }); is.fx.burst('dot', x, y1 + 0.15, z, { n: 8, color: 0xf8e4bb, size: 0.26, out: 2.2, up: 0.8, life: 0.5 }); if (then) then(); });
  };
  /** The nearest place to step out, dry or nearly; with a direction, only on that side. The place is in `spot`. */
  const beachAt = (x: number, z: number, r: number): boolean => { at0.x = x; at0.z = z; return beach(at0, r); };
  const beach = (b: { x: number; z: number }, r: number, dx = 0, dz = 0): boolean => {
    const way = dx || dz ? Math.atan2(dx, dz) : 0, wide = dx || dz ? 7 : 16;
    for (let d = 2; d < r; d += 0.5) for (let i = 0; i < wide; i++) {
      const a = way + ((i + 1) >> 1) * (wide === 7 ? 0.35 : 0.4) * (i % 2 ? 1 : -1), x = b.x + Math.sin(a) * d, z = b.z + Math.cos(a) * d; if (G.depth(x, z) > 0.3) continue;
      G.nearestOpen(x, z, 0.95, spot); if (G.depth(spot.x, spot.z) < 0.4 && Math.hypot(spot.x - b.x, spot.z - b.z) < r + 1.2) return true;
    }
    return false;
  };
  /** They get out together, always: whoever stayed behind alone would have to find out how. */
  const ashore = (w: Who, dx = 0, dz = 0): void => { const b = boats[seat[w]]; if (!b || !beach(b, 6.5, dx, dz)) return; const x = spot.x, z = spot.z, o = other(w); const both = seat[o] === seat[w]; land(w, x, z); if (both) { const l = Math.hypot(x - b.x, z - b.z) || 1; G.nearestOpen(x + ((x - b.x) / l) * 1.6 - ((z - b.z) / l) * 1.7, z + ((z - b.z) / l) * 1.6 + ((x - b.x) / l) * 1.7, 0.95, spot); is.tasks.after(0.2, ((sx, sz) => () => land(o, sx, sz))(spot.x, spot.z)); } };
  /** They want to go to something on land: one press by either child, and the boat sails to the shore nearest to it and lets both out. */
  const homeward = (w: Who, x: number, z: number): void => {
    const b = boats[seat[w]]; if (!b) return;
    // Seen at once, every time: a hop on the water and a splash at the bow.
    b.vy += 1.5; is.ripples.poke(b.x, b.z, -0.08, 1.6); is.fx.burst('drop', b.x + Math.sin(b.yaw) * 1.8, 0.4, b.z + Math.cos(b.yaw) * 1.8, { n: 10, color: 0xffffff, size: 0.16, out: 2, up: 2.6, fall: 0.8, life: 0.7 }); is.sound.play('horn', { x: b.x, z: b.z, gain: 0.35, pitch: 1.3 });
    if (pilot.on) return;
    for (const v of WHO) Object.assign(wish[v], blank());
    if (!pilot.lay(b.x, b.z, x, z)) allOut(w, x, z);
  };
  /** Everybody in this boat hops ashore, side by side, on the side where they want to go. */
  const allOut = (w: Who, x: number, z: number): void => {
    const b = boats[seat[w]], o = other(w); pilot.drop(); if (!b) return;
    if (!beach(b, 6.5, x - b.x, z - b.z) && !beach(b, 9)) { G.nearestOpen(x, z, 0.95, spot); }
    const sx = spot.x, sz = spot.z, l = Math.hypot(sx - b.x, sz - b.z) || 1, both = seat[o] === seat[w]; land(w, sx, sz, () => is.folk.drop(w));
    if (both) { G.nearestOpen(sx - ((sz - b.z) / l) * 2.2, sz + ((sx - b.x) / l) * 2.2, 0.95, spot); is.tasks.after(0.15, ((ax, az) => () => land(o, ax, az))(spot.x, spot.z)); }
  };
  boats.forEach((b, n) => {
    const t = is.interact.add({ id: 'ride' + n, x: b.x, y: 0.8, z: b.z, size: 2.2, reach: 5.2, rank: 1.3, acts: {} }), act = { icon: 'boat', can: (w: Who): boolean => !aboard[w] && Math.abs(b.y) < 2, run: (w: Who): void => { board(w, n); if (is.party.count === 1) is.tasks.after(0.35, () => join(other(w), n)); } }; t.acts.truck = act; t.acts.unicorn = act; things.push(t);
  });
  const join = (w: Who, n: number): void => { if (on(n) > 0 && !aboard[w] && !H[w].busy) board(w, n); };
  for (const w of WHO) is.interact.addVerb({ id: 'shore', who: w, rank: 2, icon: 'shore', can: () => near[w], run: () => ashore(w) }); const near: Record<Who, boolean> = { truck: false, unicorn: false };

  // ---- Bells to sail through ----
  is.sound.define('bell', (k, t, g) => { k.bell(t, 659.25 * g.pitch, 0.13 * g.gain, 1.3); k.bell(t + 0.18, 659.25 * g.pitch, 0.05 * g.gain, 0.9); });
  // Every buoy has its own note and colour of ring.
  const NOTES = [1, 1.122, 1.26, 1.498, 1.682, 0.841, 2, 0.749], HUES = [0xff9fc4, 0xffc94d, 0x8fdcb4, 0x8fd2f5, 0xc0a5f5, 0xffa98f, 0xffe08a, 0xffffff]; let rang = 0;
  for (let i = 0; i < 8; i++) { const o = is.physics.find('buoy' + i); if (!o) continue; const was = o.onBump; let last = -9; o.onBump = (w, f) => { if (was) was(w, f); if (is.time - last < 0.5) return; last = is.time; rang++; is.events.emit('bell', { i }); is.sound.play('bell', { x: o.x, z: o.z, pitch: NOTES[i]! }); is.fx.burst('ring', o.x, 0.1, o.z, { n: 2, size: 1.7, life: 1.7, color: HUES[i]! }); is.fx.burst('star', o.x, o.y + 1.4, o.z, { n: 6, color: [HUES[i]!, 0xffffff], size: 0.18, out: 1.4, up: 2, life: 0.9 }); }; }
  const sit = (w: Who, b: Body, dt: number): void => {
    // Two seats, one on each side of the mast, a little apart.
    const h = H[w], both = on(seat[w]) === 2, sx = both ? (w === 'truck' ? 0.62 : -0.66) : w === 'truck' ? 0.5 : 0, sz = both ? (w === 'truck' ? -0.25 : -0.1) : -0.55; v.set(sx, 0.42, sz).applyQuaternion(q4(b)); const tx = b.x + v.x, ty = b.y + v.y, tz = b.z + v.z;
    if (fly[w] < 1) { const was = fly[w]; fly[w] = Math.min(1, fly[w] + dt / 0.8); const k = easeInOut(fly[w]), f = from[w]; h.pos.set(f.x + (tx - f.x) * k, f.y + (ty - f.y) * k + Math.sin(k * Math.PI) * 2.0, f.z + (tz - f.z) * k); h.rig.root.scale.setScalar(1 + (SMALL - 1) * k); if (was < 1 && fly[w] >= 1) { b.vy -= 1.6; is.ripples.poke(b.x, b.z, -0.08, 1.6); is.sound.play('splash', { x: b.x, z: b.z, gain: 0.7 }); is.fx.burst('ring', b.x, 0.1, b.z, { n: 1, size: 2.4, life: 1.2 }); h.jolt(0, 0, 2.5); } }
    else h.pos.set(tx, ty, tz);
    h.heading = b.yaw; h.vx = b.vx; h.vz = b.vz; h.speed = 0;
  };
  const drive = (n: number, dt: number): void => {
    const b = boats[n]!; let x = 0, z = 0, m = 0, c = 0, goal: Who | null = null;
    for (let i = 0; i < 2; i++) { const w = WHO[i]!, q = wish[w]; if (seat[w] !== n || fly[w] < 1) continue; if (q.fresh) { q.fresh = false; const l = Math.hypot(q.x, q.z) || 1; x += (q.x / l) * q.mag; z += (q.z / l) * q.mag; c++; } else if (q.goal) { const dx = q.gx - b.x, dz = q.gz - b.z, d = Math.hypot(dx, dz) || 1; goal = w; if (d < Math.max(1.2, q.stop)) { q.goal = false; const f = q.then; q.then = null; if (f) f(); continue; } x += dx / d; z += dz / d; c++; } }
    if (c) { m = Math.min(1, Math.hypot(x, z) / c); }
    if (pilot.on) {
      // Home by itself: from corner to corner, and out.
      const p = pilot.next(b.x, b.z), w: Who = seat.truck === n ? 'truck' : 'unicorn'; pilot.t += dt; blocked = 0;
      if (!p || pilot.t > 16) { allOut(w, pilot.to.x, pilot.to.z); return; }
      const d = Math.hypot(p.x - b.x, p.z - b.z) || 1; x = (p.x - b.x) / d; z = (p.z - b.z) / d; c = 1; m = pilot.way.length > 1 || d > 2.5 ? 1 : 0.55;
    }
    let dir = Math.atan2(x, z), free = 0; const here = room(b.x, b.z);
    if (m > 0.05) { // Bend round land, piers and rocks.
      for (let i = 0; i < 9; i++) { const o = ((i + 1) >> 1) * 0.3 * (i % 2 ? 1 : -1), a = dir + o, r = Math.min(room(b.x + Math.sin(a) * 1.4, b.z + Math.cos(a) * 1.4), room(b.x + Math.sin(a) * 2.6, b.z + Math.cos(a) * 2.6)); if (r > 0 || (here < 0.05 && r > here + 0.05)) { dir = a; free = Math.max(0.3, 1 - Math.abs(o) * 0.5); break; } }
      b.vyaw = 0; b.yaw += clamp(turn(b.yaw, dir), -2.1 * dt, 2.1 * dt);
    }
    const want = m * free * (pilot.on ? 8.6 : 6.4) * clamp(Math.cos(turn(b.yaw, dir)) * 0.9 + 0.3, 0.1, 1); speed = damp(speed, m > 0.05 ? want : 0, m > 0.05 ? 1.6 : 1.1, dt);
    const nx = b.x + Math.sin(b.yaw) * 1.1, nz = b.z + Math.cos(b.yaw) * 1.1; if (speed > 0.2 && room(nx, nz) < 0 && room(nx, nz) <= here) speed = damp(speed, 0, 9, dt);
    b.vx = damp(b.vx, Math.sin(b.yaw) * speed, 5, dt); b.vz = damp(b.vz, Math.cos(b.yaw) * speed, 5, dt); sailed += speed * dt;
    // Held against the land for a moment: that means "out here, please".
    if (m > 0.4 && (speed < 0.8 || (speed > 1.4 && (b.vx * x + b.vz * z) / (Math.hypot(x, z) || 1) < 0.9))) blocked += dt; else blocked = Math.max(0, blocked - dt * 2);
    if (blocked > 0.7 && beach(b, 6.2, x, z)) { blocked = 0; const w = goal ?? (seat.truck === n && (seat.unicorn !== n || H.truck.idle <= H.unicorn.idle) ? 'truck' : 'unicorn'), q = wish[w], g = q.goal, gx = q.gx, gz = q.gz, th = q.then, st = q.stop; ashore(w, x, z); if (g) is.tasks.after(0.85, () => { if (!aboard[w] && !H[w].busy) H[w].goTo(gx, gz, th ? { stop: st, then: th } : {}); }); }
    if (blocked > 3) { blocked = 0; wish.truck.goal = wish.unicorn.goal = false; }
    // Bow wave, wake, and colour in the water from whoever carries some.
    trail += speed * dt; wake += dt; if (trail > 0.45) { trail = 0; const sx = Math.sin(b.yaw), sz = Math.cos(b.yaw), k = Math.min(1, speed / 5); is.ripples.poke(b.x + sx * 2, b.z + sz * 2, 0.02 * k, 1); is.ripples.poke(b.x - sx * 2, b.z - sz * 2, -0.025 * k, 1.1); }
    if (wake > 0.16 && speed > 1.2) { wake = 0; const sx = Math.sin(b.yaw), sz = Math.cos(b.yaw), hue = ink.unicorn.left > 0 && seat.unicorn === n ? ink.unicorn.hex : ink.truck.left > 0 && seat.truck === n ? ink.truck.hex : 0xffffff; for (let e = -1; e <= 1; e += 2) { is.fx.burst('drop', b.x + sx * 2 + sz * e * 0.9, is.physics.water(b.x + sx * 2, b.z + sz * 2) + 0.1, b.z + sz * 2 - sx * e * 0.9, { n: 1, color: [0xffffff, hue], size: 0.13, out: 1.2, up: 1 + speed * 0.25, fall: 0.8, life: 0.55 }); } is.fx.burst('ring', b.x - sx * 2.2, is.physics.water(b.x - sx * 2.2, b.z - sz * 2.2) + 0.06, b.z - sz * 2.2, { n: 1, size: hue === 0xffffff ? 0.9 : 1.3, life: hue === 0xffffff ? 1.3 : 2.4, color: hue }); }
  };
  let look = 0;
  return {
    id: 'boat',
    update(dt) {
      for (let n = 0; n < boats.length; n++) { const b = boats[n]!; if (on(n)) drive(n, dt); things[n]!.x = b.x; things[n]!.z = b.z; things[n]!.y = b.y + 0.6; }
      look -= dt; const see = look <= 0; if (see) look = 0.25;
      for (let i = 0; i < 2; i++) {
        const w = WHO[i]!, o = other(w); if (!aboard[w]) { near[w] = false; continue; } const b = boats[seat[w]]!; sit(w, b, dt); if (see) near[w] = fly[w] >= 1 && beach(b, 5.6);
        // The friend never stays behind: too far away, and it comes flying to the free seat.
        if (!aboard[o] && !H[o].busy && (is.party.count === 1 ? see && fly[w] >= 1  : /* when they sail away: soon from a child that does nothing else, later from any, or the two would lose each other */ speed > 1.5 && !pilot.on && Math.hypot(H[o].pos.x - b.x, H[o].pos.z - b.z) > (H[o].idle > 1.5 && !is.folk.onErrand(o) ? 15 : 22))) join(o, seat[w]);
      }
    },
    state: () => ({ aboard: { ...aboard }, speed: +speed.toFixed(2), rides, rang, sailed: +sailed.toFixed(1), boats: boats.map((b) => ({ x: +b.x.toFixed(1), y: +b.y.toFixed(2), z: +b.z.toFixed(1) })) }),
  };
};
const q = { x: 0, y: 0, z: 0, w: 1 };
function q4(b: Body): import('three').Quaternion { q.x = b.qx; q.y = b.qy; q.z = b.qz; q.w = b.qw; return q as unknown as import('three').Quaternion; }
function blank(): Wish { return { x: 0, z: 0, mag: 0, fresh: false, goal: false, gx: 0, gz: 0, then: null, stop: 0.4, led: 0 }; }

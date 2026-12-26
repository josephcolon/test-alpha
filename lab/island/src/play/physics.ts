/**
 * Things that roll, wobble and float. Every body is a ball to its neighbours;
 * `shape` only changes how it turns. Characters push bodies and are never
 * stopped by them. Bodies in deep water drift gently home, so none is lost.
 */
import type { Events } from '../core/events.ts';
import { clamp } from '../core/math.ts';
import type { Who } from '../core/types.ts';
import { WADE, type Ground } from '../world/ground.ts';
import { baseH, sampleBase } from '../world/land.ts';
import type { Ripples } from '../world/ripples.ts';
import { waveHeight, waveStrength } from '../world/waves.ts';

export interface BodySpec {
  id: string; x: number; z: number; y?: number; r: number;
  /** ball: rolls any way. barrel: rolls about its long axis. wobble: a roly-poly that rights itself. float: stays upright (boats, ducks). */
  shape: 'ball' | 'barrel' | 'wobble' | 'float';
  /** Heavier things are pushed less. 1 is a beach ball. */
  mass?: number; bounce?: number;
  /** How much of it sits under water, 0..1. Above 1 sinks. */
  sink?: number;
  /** Stays where it is on the water (a moored boat). */
  moored?: boolean;
}
export class Body {
  readonly id: string; readonly shape: BodySpec['shape'];
  x: number; y: number; z: number; vx = 0; vy = 0; vz = 0;
  /** Orientation quaternion. */
  qx = 0; qy = 0; qz = 0; qw = 1;
  /** Heading for barrels, floats and wobblers. */
  yaw = 0; vyaw = 0;
  /** Turn about the long axis (barrels). */
  roll = 0;
  tx = 0; tz = 0; private vtx = 0; private vtz = 0;
  r: number; mass: number; bounce: number; sink: number; moored: boolean;
  readonly hx: number; readonly hz: number;
  /** While true the body is carried: physics leaves it alone. */
  held = false;
  /** While false it takes no part and is not drawn. */
  on = true;
  wet = false; grounded = false; moving = 0;
  /** Set by its owner: called when a character bumps it. */
  onBump: ((who: Who, force: number) => void) | null = null;
  cool = 0;
  /** Seconds it has been floating where nobody can wade to it. */
  sea = 0;
  constructor(s: BodySpec, y: number) {
    this.id = s.id; this.shape = s.shape; this.x = this.hx = s.x; this.z = this.hz = s.z; this.y = s.y ?? y + s.r; this.r = s.r;
    this.mass = s.mass ?? 1; this.bounce = s.bounce ?? 0.45; this.sink = s.sink ?? 0.35; this.moored = s.moored ?? false;
  }
  tilt(ax: number, az: number): void { this.vtx += ax; this.vtz += az; }
  /** @internal */
  spring(toX: number, toZ: number, k: number, c: number, dt: number): void {
    this.vtx += ((toX - this.tx) * k - this.vtx * c) * dt; this.vtz += ((toZ - this.tz) * k - this.vtz * c) * dt;
    this.tx = clamp(this.tx + this.vtx * dt, -0.9, 0.9); this.tz = clamp(this.tz + this.vtz * dt, -0.9, 0.9);
  }
}
/** A character as the physics sees it: two balls, front and back. */
export interface Pusher { who: Who; x: number; y: number; z: number; vx: number; vz: number; fx: number; fz: number; r: number; half: number; ghost: boolean }

const G = 15;
/** So long a ball may ride the waves out at sea. */
const FLOATS = 8;
const s2 = { x: 0, z: 0 };
export class Physics {
  /** How strongly things fall (units per second squared). */
  readonly pull = G;
  readonly bodies: Body[] = [];
  readonly pushers: Pusher[] = [];
  private readonly ground: Ground; private readonly ripples: Ripples; private readonly events: Events;
  /** Set by the game: small sounds and drops for splashes and knocks. */
  onSplash: (b: Body, force: number) => void = () => {};
  onKnock: (b: Body, force: number) => void = () => {};
  /** A ball has been out of everybody's reach at sea for a while: the game brings it home. */
  onLost: (b: Body) => void = () => {};
  time = 0;
  constructor(ground: Ground, ripples: Ripples, events: Events) { this.ground = ground; this.ripples = ripples; this.events = events; }
  add(s: BodySpec): Body { const b = new Body(s, this.ground.height(s.x, s.z)); this.bodies.push(b); return b; }
  find(id: string): Body | null { for (const b of this.bodies) if (b.id === id) return b; return null; }
  /** Height of the moving water surface. The same waves as on the screen. */
  water(x: number, z: number): number { return waveHeight(x, z, this.time, waveStrength(sampleBase(baseH, x, z))) + this.ripples.at(x, z); }

  step(dt: number): void {
    const B = this.bodies, n = B.length, C = this.ground.colliders;
    for (let i = 0; i < C.length; i++) if (C[i]!.cool > 0) C[i]!.cool -= dt;
    for (let i = 0; i < n; i++) { const b = B[i]!; if (b.on && !b.held) this.move(b, dt); }
    for (let i = 0; i < n; i++) {
      const a = B[i]!;
      if (!a.on || a.held) continue;
      for (let j = i + 1; j < n; j++) { const b = B[j]!; if (b.on && !b.held) this.pair(a, b); }
      for (let j = 0; j < this.pushers.length; j++) { const p = this.pushers[j]!; if (!p.ghost) this.shove(a, p); }
    }
  }
  private move(b: Body, dt: number): void {
    if (b.cool > 0) b.cool -= dt;
    const g = this.ground, floor = g.height(b.x, b.z, b.y), depth = g.depth(b.x, b.z, b.y);
    b.vy -= G * dt;
    let wet = false;
    if (depth > 0.02 && b.sink <= 1) {
      const top = this.water(b.x, b.z), under = clamp((top - (b.y - b.r)) / (2 * b.r), 0, 1);
      if (under > 0) {
        wet = true;
        if (!b.wet && b.vy < -1.6) { this.onSplash(b, -b.vy); this.ripples.poke(b.x, b.z, -0.04 * -b.vy, b.r * 1.4); }
        b.vy += G * (under / b.sink) * dt;
        const d = Math.exp(-(b.shape === 'float' ? 5 : 3.2) * under * dt); b.vy *= d;
        const dh = Math.exp(-(b.moored ? 2.4 : 0.9) * dt); b.vx *= dh; b.vz *= dh;
        const e = 0.45, sx = (this.water(b.x + e, b.z) - this.water(b.x - e, b.z)) / (2 * e), sz = (this.water(b.x, b.z + e) - this.water(b.x, b.z - e)) / (2 * e);
        b.vx -= sx * 2.2 * dt; b.vz -= sz * 2.2 * dt;
        if (b.moored) { b.vx += (b.hx - b.x) * 1.6 * dt; b.vz += (b.hz - b.z) * 1.6 * dt; }
        else if (depth > (b.shape === 'ball' ? 0.3 : 1.1)) { // a kind current brings it back, balls right to the beach
          const h = 1.5, gx = sampleBase(baseH, b.x + h, b.z) - sampleBase(baseH, b.x - h, b.z), gz = sampleBase(baseH, b.x, b.z + h) - sampleBase(baseH, b.x, b.z - h), l = Math.hypot(gx, gz);
          if (l > 0.02) { b.vx += (gx / l) * 0.32 * dt; b.vz += (gz / l) * 0.32 * dt; } else { const q = Math.hypot(b.x + 6, b.z) || 1; b.vx -= ((b.x + 6) / q) * 0.4 * dt; b.vz -= (b.z / q) * 0.4 * dt; }
        }
        if (b.shape !== 'ball') b.spring(clamp(sz * 1.3, -0.4, 0.4), clamp(-sx * 1.3, -0.4, 0.4), 34, 4.5, dt);
      }
    }
    b.wet = wet;
    if (b.shape === 'ball' && !b.moored && depth > WADE) {
      if ((b.sea += dt) > FLOATS) { b.sea = 0; this.onLost(b); }
    } else b.sea = 0;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    b.grounded = false;
    if (b.y - b.r < floor) {
      const hit = -b.vy;
      b.y = floor + b.r; b.grounded = true;
      if (b.vy < 0) { b.vy = hit > 1.4 ? hit * b.bounce : 0; if (hit > 2.2) this.onKnock(b, hit); }
      g.slope(b.x, b.z, b.y, s2);
      if (!wet || b.sink > 1) {
        if (b.shape === 'ball') {
          b.vx -= s2.x * G * 0.62 * dt; b.vz -= s2.z * G * 0.62 * dt;
          const f = Math.exp(-0.75 * dt); b.vx *= f; b.vz *= f;
          if (b.vx * b.vx + b.vz * b.vz < 0.02 && s2.x * s2.x + s2.z * s2.z < 0.012) { b.vx *= 0.9; b.vz *= 0.9; }
        } else if (b.shape === 'barrel') {
          // Rolls easily across its axis, hardly along it.
          const ax = Math.cos(b.yaw), az = -Math.sin(b.yaw), along = b.vx * ax + b.vz * az, across = b.vx * -az + b.vz * ax;
          const ga = (s2.x * -az + s2.z * ax) * G * 0.5, k = across - (Math.abs(ga) > 0.7 ? ga * dt : 0);
          const fa = Math.exp(-7 * dt), fb = Math.exp(-0.9 * dt);
          b.vx = ax * along * fa - az * k * fb; b.vz = az * along * fa + ax * k * fb;
        } else { const f = Math.exp(-5.5 * dt); b.vx *= f; b.vz *= f; }
      }
    }
    if (b.shape === 'wobble' && !wet) b.spring(0, 0, 70, 3.4, dt);
    else if (b.shape !== 'ball' && !wet) b.spring(0, 0, 60, 7, dt);
    // Obstacles.
    for (let i = 0; i < g.colliders.length; i++) {
      const c = g.colliders[i]!, dx = b.x - c.x, dz = b.z - c.z, rr = c.r + b.r;
      if (!c.on || dx * dx + dz * dz >= rr * rr || b.y - b.r > this.ground.land(c.x, c.z) + c.top) continue;
      const d = Math.hypot(dx, dz) || 0.001, nx = dx / d, nz = dz / d, vn = b.vx * nx + b.vz * nz;
      b.x = c.x + nx * rr; b.z = c.z + nz * rr;
      if (vn < 0) { b.vx -= nx * vn * 1.55; b.vz -= nz * vn * 1.55; if (vn < -1.5) { this.onKnock(b, -vn); if (c.onBump && c.cool <= 0) { c.cool = 0.4; c.onBump(b.id, -nx, -nz, -vn); } } }
    }
    this.spin(b, dt);
    b.moving = Math.hypot(b.vx, b.vz);
  }
  private spin(b: Body, dt: number): void {
    if (b.shape === 'ball') {
      const k = (b.grounded ? 1 : b.wet ? 0.35 : 0.8) / b.r, wx = b.vz * k * dt * 0.5, wz = -b.vx * k * dt * 0.5;
      const { qx, qy, qz, qw } = b;
      b.qx = qx + wx * qw + -wz * qy; b.qy = qy + wz * qx - wx * qz; b.qz = qz + wz * qw + wx * qy; b.qw = qw - wx * qx - wz * qz;
      const l = 1 / Math.hypot(b.qx, b.qy, b.qz, b.qw); b.qx *= l; b.qy *= l; b.qz *= l; b.qw *= l;
      return;
    }
    if (b.shape === 'barrel') { const ax = Math.cos(b.yaw), az = -Math.sin(b.yaw); b.tx = 0; b.roll += ((b.vx * -az + b.vz * ax) / b.r) * dt * (b.wet ? 0.4 : 1); }
    b.vyaw *= Math.exp(-1.6 * dt); b.yaw += b.vyaw * dt;
    // yaw, then tilt in the world frame, then (barrels) the roll about the long axis.
    const cy = Math.cos(b.yaw / 2), sy = Math.sin(b.yaw / 2), ex = b.tx * 0.5, ez = b.tz * 0.5, el = 1 / Math.sqrt(1 + ex * ex + ez * ez);
    let x = ex * el * cy - ez * el * sy, y = el * sy, z = ez * el * cy + ex * el * sy, w = el * cy;
    if (b.shape === 'barrel') { const c = Math.cos(b.roll / 2), s = Math.sin(b.roll / 2), X = x, Y = y, Z = z, W = w; x = X * c + W * s; y = Y * c + Z * s; z = Z * c - Y * s; w = W * c - X * s; }
    b.qx = x; b.qy = y; b.qz = z; b.qw = w;
  }
  private pair(a: Body, b: Body): void {
    const dx = b.x - a.x, dz = b.z - a.z, dy = b.y - a.y, rr = a.r + b.r, d2 = dx * dx + dy * dy + dz * dz;
    if (d2 >= rr * rr || d2 < 1e-6) return;
    const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, nz = dz / d, over = rr - d, ma = a.moored ? 40 : a.mass, mb = b.moored ? 40 : b.mass, t = ma + mb;
    a.x -= nx * over * (mb / t); a.z -= nz * over * (mb / t); a.y -= ny * over * (mb / t);
    b.x += nx * over * (ma / t); b.z += nz * over * (ma / t); b.y += ny * over * (ma / t);
    const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz;
    if (v >= 0) return;
    const j = (-(1 + Math.min(a.bounce, b.bounce) + 0.15) * v) / (1 / ma + 1 / mb);
    a.vx -= (j / ma) * nx; a.vy -= (j / ma) * ny; a.vz -= (j / ma) * nz; b.vx += (j / mb) * nx; b.vy += (j / mb) * ny; b.vz += (j / mb) * nz;
    if (a.shape !== 'ball') a.tilt(-nz * v * 0.5, nx * v * 0.5);
    if (b.shape !== 'ball') b.tilt(nz * v * 0.5, -nx * v * 0.5);
    if (v < -1.3) { this.onKnock(a, -v); }
  }
  private shove(b: Body, p: Pusher): void {
    for (let e = -1; e <= 1; e += 2) {
      const px = p.x + p.fx * p.half * e, pz = p.z + p.fz * p.half * e;
      const dx = b.x - px, dz = b.z - pz, rr = b.r + p.r, d2 = dx * dx + dz * dz;
      if (d2 >= rr * rr || b.y - b.r > p.y + 1.7 || b.y + b.r < p.y - 0.2) continue;
      const d = Math.sqrt(d2) || 0.001, nx = dx / d, nz = dz / d, over = rr - d, give = b.moored ? 0.25 : 1;
      b.x += nx * over * give; b.z += nz * over * give;
      const rel = (p.vx - b.vx) * nx + (p.vz - b.vz) * nz;
      if (rel <= 0) continue;
      const k = 1.25 / Math.sqrt(b.mass);
      b.vx += nx * rel * k * give; b.vz += nz * rel * k * give;
      if (b.shape === 'ball' && rel > 2.5) b.vy += Math.min(3.4, rel * 0.36) / b.mass;
      if (b.shape !== 'ball') { b.tilt(nz * rel * 0.75, -nx * rel * 0.75); b.vyaw += (nx * p.fz - nz * p.fx) * rel * 0.35; }
      if (rel > 1 && b.cool <= 0) { b.cool = 0.35; this.onKnock(b, rel); this.events.emit('bump', { who: p.who, id: b.id, force: rel }); if (b.onBump) b.onBump(p.who, rel); }
    }
  }
}

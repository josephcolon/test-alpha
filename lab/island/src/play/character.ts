/** One hero: goes where it is told, over hills, sand, bridges and shallows, with weight and springs. */
import { Vector3 } from 'three';
import { TAU, Spring, clamp, damp, turn } from '../core/math.ts';
import type { Rng } from '../core/rng.ts';
import type { Who } from '../core/types.ts';
import { WADE, type Ground, type Surface } from '../world/ground.ts';
import type { Rig } from './models.ts';
import type { Physics, Pusher } from './physics.ts';

export interface Feel { max: number; accel: number; turn: number; r: number; half: number }
const FEEL: Record<Who, Feel> = { truck: { max: 7.4, accel: 10, turn: 3.4, r: 0.92, half: 0.72 }, unicorn: { max: 8.2, accel: 15, turn: 6.5, r: 0.72, half: 0.5 } };
/** What the world does in answer: filled in by the game (sounds, splashes, tracks). */
export interface Echo {
  step(c: Character, x: number, z: number, side: number): void;
  wade(c: Character, dt: number): void;
  splash(c: Character, force: number): void;
  land(c: Character, force: number): void;
  bump(c: Character, id: string, force: number): void;
  /** The truck breathes out: pulling away, and now and then while it waits. */
  puff(c: Character, big: boolean): void;
  /** The unicorn takes off over something small. */
  leap(c: Character): void;
  /** Held straight out to sea: a small wave rolls in and sets the hero back. */
  wave(c: Character, dx: number, dz: number): void;
}
/** Ways to try round an obstacle: both sides in turn, or, once a side is chosen, that side first. */
const PROBE = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4, 1.75, -1.75], KEEP = [0, 0.35, 0.7, 1.05, 1.4, 1.75, -0.35, -0.7, -1.05, -1.4, -1.75];
/** Lower than this and a galloping unicorn jumps over it. */
const LOW = 0.95;
/** When each leg swings, as a share of one stride: walk, trot, gallop. Order FL, FR, BL, BR. */
const GAIT = [[0, 0.5, 0.75, 0.25], [0, 0.5, 0.5, 0], [0, 0.14, 0.5, 0.64]] as const, LEGS = ['legFL', 'legFR', 'legBL', 'legBR'] as const;
const sl = { x: 0, z: 0 }, spot = { x: 0, z: 0 }, seat = new Vector3();
const ROUTE = 220;

/** How far to look for a way, next to how far the finger points: other distances when the first did not help. */
const LOOK = [1, 0.6, 1.4, 0.4, 1.8, 0.8, 1.2] as const;
export class Character {
  readonly who: Who; readonly rig: Rig; readonly feel: Feel;
  /** Ground contact point. Read it freely; move the hero with put() or goTo(). */
  readonly pos = new Vector3();
  /** Facing: 0 is towards the camera (+z), a quarter turn is east (+x). */
  heading = 0; speed = 0; vx = 0; vz = 0; vy = 0;
  air = false; wading = false; depth = 0; surface: Surface = 'grass';
  /** Above 0 while an action plays: steering is ignored. Use hold() and release(). */
  private locks = 0;
  /** 0..1: how much of its speed the soft band to the friend leaves it. */
  limit = 1;
  /** True while something else moves it (the bubble). */
  carried = false;
  /** Seconds since a child last steered or tapped for it. */
  idle = 99;
  readonly pusher: Pusher;
  // What it wants.
  private sx = 0; private sz = 0; private smag = 0; private steered = false; private side = 0;
  private readonly route = new Float32Array(ROUTE); private routeN = 0; private routeI = 0; private stop = 0.4; private then: (() => void) | null = null; private routeT = 0; private stuckT = 0; private nearT = 0;
  goalX = 0; goalZ = 0;
  // How it moves.
  private readonly pitch = new Spring(0, 130, 13); private readonly roll = new Spring(0, 130, 12); private readonly heave = new Spring(0, 190, 13); private readonly lean = new Spring(0, 90, 10); private readonly headS = new Spring(0, 60, 7); private readonly tailS = new Spring(0, 40, 4);
  private gait = 0; private wheel = 0; private steerA = 0; private walked = 0; private stepSide = 0; private t = 0; private blink = 2; private yaw0 = 0; private happyT = 0; private lookYaw = 0; private lookGoal = 0; private lookT = 1;
  /** The friend, to look at and to ride on. Set once by the game. */
  mate: Character | null = null;
  /** Who it is riding on just now. Then the carrier moves it. */
  mount: Character | null = null;
  /** The child pulls at it while it rides: it wants to get off. */
  pushed = false;
  private seatT = 0; private sit = 0;
  /** True from take-off to touch-down of a jump over something small. */
  private over = false; private overV = 0;
  /** What it does while nobody asks anything of it. */
  private act: 'look' | 'mate' | 'graze' | 'shake' | 'paw' | 'stretch' = 'look'; private actT = 0; private still = 0; private gx = 0; private gz = 0; private gazeT = 0; private lookUp = 0; private puffT = 0;
  private readonly fall = [0, 0, 0, 0];
  private readonly ground: Ground; private readonly phys: Physics; private readonly rng: Rng; private readonly echo: Echo;
  constructor(who: Who, rig: Rig, ground: Ground, phys: Physics, rng: Rng, echo: Echo) {
    this.who = who; this.rig = rig; this.ground = ground; this.phys = phys; this.rng = rng; this.echo = echo; this.feel = FEEL[who];
    this.pusher = { who, x: 0, y: 0, z: 0, vx: 0, vz: 0, fx: 0, fz: 1, r: this.feel.r, half: this.feel.half, ghost: false };
    phys.pushers.push(this.pusher);
  }
  get part(): Record<string, import('three').Object3D> { return this.rig.parts; }
  get slot(): Record<string, import('three').Object3D> { return this.rig.slots; }
  get busy(): boolean { return this.locks > 0 || this.carried; }
  get going(): boolean { return this.routeN > 0; }
  get fx(): number { return Math.sin(this.heading); }
  get fz(): number { return Math.cos(this.heading); }
  /** Point in front of the hero. */
  ahead(d: number, out: { x: number; z: number }): { x: number; z: number } { out.x = this.pos.x + this.fx * d; out.z = this.pos.z + this.fz * d; return out; }
  /** Lock steering during an action. Always pair with release(). */
  hold(): void { this.locks++; this.halt(); }
  release(): void { this.locks = Math.max(0, this.locks - 1); }
  /** Stand somewhere at once (start, bubble). */
  put(x: number, z: number, heading = this.heading): void { this.pos.set(x, this.ground.height(x, z), z); this.heading = heading; this.speed = this.vy = this.vx = this.vz = 0; this.air = false; this.halt(); }
  /** What a finger asked for last, before anything bends it: how far to where it points, how long ago, and whether it was a little stick (then only the direction means something). */
  readonly wish = { x: 0, z: 0, age: 9, stick: false };
  /** The way in, set by a door that a finger means (world/doors.ts): steering goes there and not straight at the wall. */
  readonly berth = { on: false, x: 0, z: 0 };
  /** The next bit of the trail that a finger follows (guide/guide.ts): it leads round corners, so that nobody hangs on a fence beside the arrows. */
  readonly lane = { on: false, x: 0, z: 0, /** Slower near the end, so that a truck does not circle round it. */ ease: 1 };
  /** Direct steering for this frame: a direction in the world and how strongly, 0..1. */
  steer(dx: number, dz: number, mag: number): void { this.wish.x = dx; this.wish.z = dz; this.wish.age = 0; this.far = Math.hypot(dx, dz); this.sx = dx; this.sz = dz; this.smag = clamp(mag, 0, 1); if (this.mount) { if (mag > 0.25) this.pushed = true; return; } this.steered = true; if (this.routeN) this.halt(); }
  /** Go somewhere by itself, round obstacles. `then` runs on arrival (also when only the nearest reachable spot was possible). */
  goTo(x: number, z: number, o: { stop?: number; then?: () => void } = {}): void {
    this.goalX = x; this.goalZ = z; this.stop = o.stop ?? 0.4; this.then = o.then ?? null; this.routeT = 0; this.stuckT = this.stay = this.nearT = 0;
    if (Math.hypot(x - this.pos.x, z - this.pos.z) <= this.stop + 0.05) { this.routeN = 0; const f = this.then; this.then = null; if (f) f(); return; }
    this.routeN = this.ground.path(this.pos.x, this.pos.z, x, z, this.route); this.routeI = Math.min(1, this.routeN - 1);
  }
  /** Forget where it was going. */
  halt(): void { this.routeN = 0; this.then = null; }
  /** A push from outside that fades by itself (a wave, a spring). */
  shove(vx: number, vz: number): void { this.ex += vx; this.ez += vz; }
  /** A steady pull for this step only (the ribbon to the friend). */
  pull(vx: number, vz: number): void { this.qx = vx; this.qz = vz; }
  private ex = 0; private ez = 0; private qx = 0; private qz = 0; private seaT = 0;
  private pushed2(dt: number): void {
    const vx = this.ex + this.qx, vz = this.ez + this.qz; this.qx = this.qz = 0; const f = Math.exp(-3.2 * dt); this.ex *= f; this.ez *= f; if (vx * vx + vz * vz < 0.01) { this.ex = this.ez = 0; return; }
    const p = this.pos, x = p.x + vx * dt, z = p.z + vz * dt, r = this.feel.r * 0.82, g = this.ground; if (g.open(x, z, p.y, r)) { p.x = x; p.z = z; } else if (g.open(x, p.z, p.y, r)) p.x = x; else if (g.open(p.x, z, p.y, r)) p.z = z;
  }
  /** Turn on the spot to look at a point, over a moment. */
  face(x: number, z: number, dt: number, rate = 8): void { this.heading += turn(this.heading, Math.atan2(x - this.pos.x, z - this.pos.z)) * (1 - Math.exp(-rate * dt)); }
  /** Look at a place for a while (somebody waving, something happening). */
  gaze(x: number, z: number, sec = 1.6): void { this.gx = x; this.gz = z; this.gazeT = sec; }
  /** Climb onto the friend's back or bed. */
  board(on: Character): void { if (this.mount || this.busy || on.mount) return; this.halt(); this.mount = on; this.carried = true; this.over = false; this.seatT = 0; this.fromX = this.pos.x; this.fromY = this.pos.y; this.fromZ = this.pos.z; }
  /** Jump down beside the carrier. */
  alight(): void {
    const m = this.mount; if (!m) return; this.mount = null; this.carried = false;
    // Off the tail or a side, wherever there is room.
    for (let i = 0; i < 4; i++) { const a = m.heading + (i === 0 ? Math.PI * 0.72 : i === 1 ? -Math.PI * 0.72 : i === 2 ? Math.PI : Math.PI / 2), x = m.pos.x + Math.sin(a) * 2.5, z = m.pos.z + Math.cos(a) * 2.5; if (this.ground.open(x, z, this.ground.height(x, z, m.pos.y + 0.5), this.feel.r)) { this.offX = x; this.offZ = z; break; } if (i === 3) { this.ground.nearestOpen(m.pos.x - m.fx * 2.6, m.pos.z - m.fz * 2.6, this.feel.r, spot); this.offX = spot.x; this.offZ = spot.z; } }
    this.offT = 0.42; this.fromX = this.pos.x; this.fromY = this.pos.y; this.fromZ = this.pos.z; this.carried = true; this.idle = Math.min(this.idle, 1);
  }
  private fromX = 0; private fromY = 0; private fromZ = 0; private offX = 0; private offZ = 0; private offT = 0;
  /** Riding, or just getting off. Moves pos itself; everything else rests. */
  private ride(dt: number): boolean {
    if (this.offT > 0) {
      this.offT -= dt; const k = clamp(1 - this.offT / 0.42, 0, 1), y = this.ground.height(this.offX, this.offZ, this.fromY); this.pos.set(this.fromX + (this.offX - this.fromX) * k, this.fromY + (y - this.fromY) * k + Math.sin(k * Math.PI) * 0.9, this.fromZ + (this.offZ - this.fromZ) * k); this.sit = damp(this.sit, 0, 12, dt); this.pose(dt, 0, 0);
      if (this.offT <= 0) { this.carried = false; this.put(this.offX, this.offZ); this.jolt(0, 0, 2.4); this.echo.land(this, 3); } return true;
    }
    const m = this.mount; if (!m) return false;
    this.seatT += dt; const k = clamp(this.seatT / 0.5, 0, 1), e = k * k * (3 - 2 * k); m.rig.root.updateWorldMatrix(false, true); (m.slot.bed ?? m.slot.back!).getWorldPosition(seat); seat.y += m.part.load?.visible ? 0.42 : 0;
    this.pos.set(this.fromX + (seat.x - this.fromX) * e, this.fromY + (seat.y - this.fromY) * e + Math.sin(e * Math.PI) * 1.5, this.fromZ + (seat.z - this.fromZ) * e); this.heading += turn(this.heading, m.heading) * Math.min(1, dt * 9);
    if (this.seatT - dt < 0.5 && this.seatT >= 0.5) { m.jolt(-1.2, 0, 3); this.jolt(0, 0, 2); this.echo.land(this, 2.5); }
    this.vx = m.vx; this.vz = m.vz; this.depth = 0; this.surface = 'wood'; this.sit = damp(this.sit, k >= 1 ? 1 : 0, 9, dt); this.pose(dt, 0, 0); return true;
  }
  /** Something small ahead of a gallop: jump it. Picks the take-off so that it lands on the far side. */
  private leapOver(): void {
    const v = this.speed; if (this.who !== 'unicorn' || this.air || v < 3.6 || this.depth > 0.3) return; const C = this.ground.colliders, p = this.pos, r = this.feel.r;
    for (let i = 0; i < C.length; i++) {
      const c = C[i]!; if (!c.on || c.top > LOW) continue; const dx = c.x - p.x, dz = c.z - p.z, al = dx * this.fx + dz * this.fz; if (al < 0 || al > c.r + r + 0.35 + v * 0.12 || Math.abs(dx * this.fz - dz * this.fx) > c.r + 0.55) continue;
      const need = al + c.r + r + 0.35, vy = clamp((7.5 * need) / v, 4, 7); this.ahead(Math.max(need, (vy * v) / 7.5), spot); if (vy * v < need * 7.2 || !this.ground.open(spot.x, spot.z, p.y, r)) continue;
      this.vy = vy; this.air = this.over = true; this.overV = v; this.pitch.v -= 1.6; this.echo.leap(this); return;
    }
  }
  /** Bridges and piers draw a wobbly finger onto their middle, so nobody scrapes along the rails or misses the way on. */
  private rail(): void {
    const D = this.ground.decks, p = this.pos;
    for (let i = 0; i < D.length; i++) {
      const d = D[i]!; if (!d.on) continue; const lx = d.bx - d.ax, lz = d.bz - d.az, len = Math.hypot(lx, lz) || 1, ux = lx / len, uz = lz / len, a = (p.x - d.ax) * ux + (p.z - d.az) * uz, off = (p.x - d.ax) * uz - (p.z - d.az) * ux, go = this.sx * ux + this.sz * uz;
      if (Math.abs(off) > 3.4 || Math.abs(go) < 0.55 || a < -4 || a > len + 4) continue; if ((a < 0 && go < 0) || (a > len && go > 0)) continue;
      const on = a > 0 && a < len, k = clamp(off * (on ? 0.5 : 0.32), -0.6, 0.6); this.sx = ux * Math.sign(go) * (on ? 0.6 : 0.35) + this.sx * (on ? 0.4 : 0.65) - uz * k; this.sz = uz * Math.sign(go) * (on ? 0.6 : 0.35) + this.sz * (on ? 0.4 : 0.65) + ux * k; return;
    }
  }
  /** A hop upwards. */
  hop(v = 4.2): void { if (this.carried) { this.heave.v += 2; return; } if (!this.air) { this.vy = v; this.air = true; this.heave.v += 2; } }
  /** A happy wiggle, and a hop. */
  cheer(): void { this.happyT = 1.1; this.hop(3.6); }
  /** Push the body springs: nod forward, tip to a side, press down. */
  jolt(pitch: number, roll = 0, down = 0): void { this.pitch.v += pitch; this.roll.v += roll; this.heave.v -= down; }

  private want(dt: number): void {
    if (this.busy) { this.smag = 0; this.steered = false; return; }
    if (this.steered) {
      const { berth, lane, pos } = this;
      if (berth.on) { this.sx = berth.x - pos.x; this.sz = berth.z - pos.z; this.far = Math.hypot(this.sx, this.sz); this.smag = clamp(this.far / 2.4, 0.45, 1); }
      else if (lane.on) { const l = Math.hypot(lane.x - pos.x, lane.z - pos.z) || 1; this.sx = (lane.x - pos.x) / l * this.far; this.sz = (lane.z - pos.z) / l * this.far; this.smag *= lane.ease; }
      this.steered = false; this.routeT = 0; if (!this.around(dt)) this.rail(); return;
    }
    this.smag = 0; this.wayN = 0; this.slowT = 0; this.gain = 9;
    if (!this.routeN) return;
    // Walk the route, always aiming at the farthest corner in plain sight.
    const p = this.pos, R = this.route; this.routeT += dt;
    let i = this.routeI;
    if (((this.routeT * 60) | 0) % 5 === 0) { let j = Math.min(this.routeN - 1, i + 9); while (j > i && !this.ground.clear(p.x, p.z, R[j * 2]!, R[j * 2 + 1]!, p.y, this.feel.r)) j--; i = Math.max(i, j); }
    const last = i === this.routeN - 1; let dx = R[i * 2]! - p.x, dz = R[i * 2 + 1]! - p.z; const d = Math.hypot(dx, dz), gd = Math.hypot(this.goalX - p.x, this.goalZ - p.z);
    if (!last && d < 0.9) i++;
    this.routeI = i;
    // Caught on a corner? Wriggle to one side and look for the way again. What counts is ground covered, not wheels turning.
    const far = Math.hypot(p.x - this.wx, p.z - this.wz); if (far > 0.25) { this.wx = p.x; this.wz = p.z; this.stay = 0; if (far < 2) this.stuckT = Math.max(0, this.stuckT - 0.12); } else { this.stay += dt; this.stuckT += dt * 0.35; }
    if (this.stay > 0.45) { this.stay = 0; this.wriggle = -this.wriggle; const l = Math.hypot(dx, dz) || 1; this.shove((-dz / l) * 5 * this.wriggle - (dx / l) * 2.5, (dx / l) * 5 * this.wriggle - (dz / l) * 2.5); this.routeN = this.ground.path(p.x, p.z, this.goalX, this.goalZ, this.route); this.routeI = Math.min(1, this.routeN - 1); return; }
    // Circling round the last bit, because it is nearer than the wheels can turn: that is near enough.
    if (gd < this.stop + 1.5) this.nearT += dt;
    if (gd <= this.stop || this.nearT > 1.6 || (last && d < Math.max(0.35, this.stop * 0.5)) || this.stuckT > 1.4 || this.routeT > 25) { this.routeN = 0; const f = this.then; this.then = null; if (f) f(); return; }
    const q = d || 1; dx /= q; dz /= q; this.sx = dx; this.sz = dz; this.smag = last ? clamp((Math.min(d, gd - this.stop * 0.7) + 0.5) / 2.6, 0.25, 1) : 1;
  }
  /** How far away the finger points; the way round being followed; how fast it really gets nearer to where it is led. */
  private far = 12; private readonly way = new Float32Array(ROUTE); private wayN = 0; private wayI = 0; private wayT = 0; private wayA = 0; private endX = 0; private endZ = 0; private slowT = 0; private gain = 9; private lastX = 0; private lastZ = 0; private wayStuck = 0;
  /**
   * A finger leads somewhere and nothing much happens: water, a wall, a corner.
   * Then look for a real way to where it points and follow that, until it is
   * there or the finger points elsewhere. So a held finger always gets on, as
   * long as there is any way at all.
   */
  private around(dt: number): boolean {
    const p = this.pos, l = Math.hypot(this.sx, this.sz) || 1, ux = this.sx / l, uz = this.sz / l, mx = p.x - this.lastX, mz = p.z - this.lastZ; this.lastX = p.x; this.lastZ = p.z;
    if (this.smag < 0.3 || this.air || Math.abs(mx) + Math.abs(mz) > 1) return this.wayN > 0;
    const a = Math.atan2(ux, uz);
    // Led on and on, and still in the same corner? Look further and allow longer ways round, each time a little more.
    if (Math.hypot(p.x - this.pinX, p.z - this.pinZ) > 2) { this.pinX = p.x; this.pinZ = p.z; this.pinT = 0; } else this.pinT += dt;
    const tries = Math.min(6, (this.pinT / 1.6) | 0);
    if (!this.wayN) {
      this.gain = damp(this.gain, (mx * ux + mz * uz) / dt, 5, dt); this.slowT = this.gain < 0.9 ? this.slowT + dt : Math.min(0, this.slowT + dt); if (this.slowT < 0.3) return false;
      const d = clamp(this.far, 2, 14) * LOOK[tries % LOOK.length]!, gx = clamp(p.x + ux * d, -46, 46), gz = clamp(p.z + uz * d, -34, 34), n = this.ground.path(p.x, p.z, gx, gz, this.way); this.slowT = -0.7; if (n < 2) return false;
      const ex = this.way[n * 2 - 2]!, ez = this.way[n * 2 - 1]!, won = Math.hypot(gx - p.x, gz - p.z) - Math.hypot(gx - ex, gz - ez); if (won < 1.2 - tries * 0.15 || n > won * 3 + 8 + tries * 10) return false;
      this.wayN = n; this.wayI = 1; this.wayT = this.wayStuck = 0; this.wayA = a; this.endX = ex; this.endZ = ez;
    }
    this.wayT += dt; const R = this.way, tx = p.x + ux * this.far - this.endX, tz = p.z + uz * this.far - this.endZ;
    let i = this.wayI; if (((this.wayT * 60) | 0) % 5 === 0) { let j = Math.min(this.wayN - 1, i + 9); while (j > i && !this.ground.clear(p.x, p.z, R[j * 2]!, R[j * 2 + 1]!, p.y, this.feel.r)) j--; i = Math.max(i, j); }
    let dx = R[i * 2]! - p.x, dz = R[i * 2 + 1]! - p.z; const d = Math.hypot(dx, dz), last = i === this.wayN - 1; if (!last && d < 0.9) i++; this.wayI = i;
    if (Math.hypot(mx, mz) / dt < 0.4) this.wayStuck += dt; else this.wayStuck = 0;
    if ((last && d < 0.7) || this.wayT > 12 || (Math.abs(turn(this.wayA, a)) > 1.1 && Math.hypot(tx, tz) > 4)) { this.wayN = 0; this.slowT = 0; this.gain = 9; return false; }
    if (this.wayStuck > 0.6) { this.wayN = 0; this.slowT = 0.2; this.gain = 0; this.wriggle = -this.wriggle; this.shove((-dz / (d || 1)) * 5 * this.wriggle - (dx / (d || 1)) * 2.5, (dx / (d || 1)) * 5 * this.wriggle - (dz / (d || 1)) * 2.5); return false; }
    if (d > 0.01) { dx /= d; dz /= d; } this.sx = dx; this.sz = dz; this.smag = Math.max(this.smag, 0.7); return true;
  }
  private pinX = 0; private pinZ = 0; private pinT = 0;
  private wx = 0; private wz = 0; private stay = 0; private wriggle = 1;
  /** Bend the wish round water and obstacles. Returns 0 when there is no way. */
  private bend(dir: number): number {
    const p = this.pos, r = this.feel.r * 0.9, g = this.ground, near = 0.95, far = 1.5 + Math.abs(this.speed) * 0.16, low = this.who === 'unicorn' && !this.routeN && !this.wayN && this.speed > 3.6 ? LOW : 0;
    const slim = this.feel.r * 0.83;
    // On a way that was looked for and still in the same corner: trust the way, not the comfortable distances,
    // or she turns to and fro in front of a gap that is wide enough.
    if (this.wayN > 0 && this.pinT > 1.2) {
      const s = Math.sin(dir), c = Math.cos(dir);
      if (g.open(p.x + s * 0.3, p.z + c * 0.3, p.y, slim, low) && g.open(p.x + s * 0.7, p.z + c * 0.7, p.y, slim, low)) { this.bent = dir; return 0.55; }
    }
    const list = this.side === 0 ? PROBE : KEEP, sea = g.depth(p.x + Math.sin(dir) * near, p.z + Math.cos(dir) * near, p.y) > WADE; this.atSea = sea;
    for (let i = 0; i < list.length; i++) {
      let o = list[i]!; if (this.side < 0) o = -o;
      // Held straight out to sea: stop and look at the water instead of pacing the shore.
      if (sea && Math.abs(o) > 1.1) continue;
      const a = dir + o, s = Math.sin(a), c = Math.cos(a);
      if (!g.open(p.x + s * near, p.z + c * near, p.y, r, low)) continue;
      if (Math.abs(o) < 1.2 && !g.open(p.x + s * far, p.z + c * far, p.y, r, low)) continue;
      if (o !== 0) { this.side = o > 0 ? 1 : -1; this.sideT = 0.45; } else if (this.sideT <= 0) this.side = 0;
      this.bent = a; return Math.abs(o) > 1.2 ? 0.55 : 1;
    }
    // Squeezed in between things: any gap the wheels really fit through will do.
    if (!sea && this.pinT > 0.5) for (let i = 0; i < PROBE.length; i++) {
      const a = dir + PROBE[i]!, s = Math.sin(a), c = Math.cos(a);
      if (g.open(p.x + s * 0.3, p.z + c * 0.3, p.y, slim, low) && g.open(p.x + s * 0.7, p.z + c * 0.7, p.y, slim, low)) { this.bent = a; return 0.5; }
    }
    this.bent = dir; return 0;
  }
  private atSea = false; private bent = 0; private sideT = 0;

  update(dt: number): void {
    this.t += dt; this.idle += dt; this.wish.age += dt; this.sideT -= dt;
    const p = this.pos, F = this.feel, g = this.ground;
    if ((this.mount || this.offT > 0) && this.ride(dt)) { this.speed = 0; this.ghost(); return; }
    if (this.carried) { this.speed = 0; this.vx = this.vz = 0; this.pose(dt, 0, 0); return; }
    this.want(dt);
    let mag = this.smag, target = this.heading;
    if (mag > 0.02) {
      const go = this.bend(Math.atan2(this.sx, this.sz)); mag *= go; target = this.bent;
      // The sea plays along: hold on towards it and every other second a wave gives a soft push back.
      if (go === 0 && this.atSea) { this.seaT += dt; if (this.seaT > 0.45) { this.seaT = -1.1; const l = Math.hypot(this.sx, this.sz) || 1, dx = this.sx / l, dz = this.sz / l; this.shove(-dx * 5.2, -dz * 5.2); this.hop(2.4); this.pitch.v += -1.6; this.echo.wave(this, dx, dz); } }
    } else if (this.seaT > 0) this.seaT = 0;
    this.depth = g.depth(p.x, p.z, p.y); const wet = this.depth > 0.12 && !this.air;
    const sp0 = Math.abs(this.speed), diff = turn(this.heading, target), slow = wet ? 0.68 : 1;
    if (mag > 0.02) { const rate = F.turn * (1.25 - 0.4 * Math.min(1, Math.abs(this.speed) / F.max)); this.heading += clamp(diff, -rate * dt * Math.min(1, Math.abs(diff) * 3 + 0.2), rate * dt * Math.min(1, Math.abs(diff) * 3 + 0.2)); }
    const goal = mag * F.max * this.limit * slow * clamp(Math.cos(diff) * 0.9 + 0.35, 0.12, 1);
    if (mag > 0.02) this.leapOver();
    const was = this.speed, a = goal > this.speed ? F.accel : F.accel * (this.limit < 1 ? 3 : 1.5);
    this.speed += clamp(goal - this.speed, -a * dt, a * dt); if (this.over) this.speed = Math.max(this.speed, this.overV);
    this.vx = this.fx * this.speed; this.vz = this.fz * this.speed;
    // Move, sliding along whatever is in the way.
    const nx = p.x + this.vx * dt, nz = p.z + this.vz * dt, r = F.r * 0.82, low = this.over ? LOW : 0;
    if (g.open(nx, nz, p.y, r, low)) { p.x = nx; p.z = nz; }
    else if (g.open(nx, p.z, p.y, r, low)) { p.x = nx; this.speed *= 0.96; this.knock(nx, nz); }
    else if (g.open(p.x, nz, p.y, r, low)) { p.z = nz; this.speed *= 0.96; this.knock(nx, nz); }
    else { this.knock(nx, nz); this.speed *= 0.6; if (this.over) { this.over = false; this.speed = 0; } if (!g.open(p.x, p.z, p.y, r)) { g.nearestOpen(p.x, p.z, F.r, spot); p.x = damp(p.x, spot.x, 4, dt); p.z = damp(p.z, spot.z, 4, dt); } }
    this.pushed2(dt);
    // Up and down: real weight, so a sand ramp throws you into the air.
    const floor = g.height(p.x, p.z, p.y + 0.35), before = p.y;
    this.vy -= 15 * dt; p.y += this.vy * dt;
    if (p.y <= floor) {
      const hit = -this.vy; p.y = floor - before > 0.35 ? Math.min(floor, before + 8 * dt) : floor; /* a high step is climbed, not jumped */
      if (this.air && hit > 1.2) { this.heave.v -= Math.min(5, hit * 0.9); this.echo.land(this, hit); if (this.depth > 0.12) this.echo.splash(this, hit); }
      const inside = this.over && !g.open(p.x, p.z, p.y, r); this.over = false;
      // Came down on the thing itself: it is soft, so bounce off it.
      if (inside) { this.vy = 3.6; this.over = true; this.overV = Math.max(4, this.overV); p.y += 0.02; this.air = true; }
      else { this.air = false; this.vy = clamp((floor - before) / dt, -4, Math.min(5.2, Math.abs(this.speed) * 0.62));
      if (this.vy < 0) this.vy = Math.max(this.vy, -1); }
    } else if (p.y > floor + 0.16) this.air = true;
    else if (!this.air && this.vy < 0.5) { p.y = Math.max(floor, p.y - 0.12); }
    const wade = this.depth > 0.12 && !this.air; if (wade && !this.wading && Math.abs(this.speed) > 1.5) this.echo.splash(this, Math.abs(this.speed) * 0.5); this.wading = wade; if (wade) this.echo.wade(this, dt);
    this.surface = g.surface(p.x, p.z, p.y);
    if (!this.air) { this.walked += Math.abs(this.speed) * dt; const every = this.who === 'truck' ? 0.36 : 0.42; if (this.walked > every) { this.walked = 0; this.stepSide ^= 1; const s = this.stepSide ? 1 : -1, w = this.who === 'truck' ? 0.72 : 0.27; if (this.who === 'truck') { for (let k = -1; k <= 1; k += 2) this.echo.step(this, p.x + this.fz * w * k - this.fx * 0.86, p.z - this.fx * w * k - this.fz * 0.86, k); } else this.echo.step(this, p.x + this.fz * w * s - this.fx * 0.3, p.z - this.fx * w * s - this.fz * 0.3, s); } }
    this.pose(dt, (this.speed - was) / dt, diff * Math.min(1, mag * 2));
    if (this.who === 'truck') { this.puffT -= dt; if (this.puffT < 0 && (sp0 < 1.2 && mag > 0.5)) { this.puffT = 0.9; this.echo.puff(this, true); } else if (this.puffT < -2.6) { this.puffT = 0; this.echo.puff(this, false); } }
    this.ghost();
  }
  private ghost(): void {
    const p = this.pos, u = this.pusher; u.x = p.x; u.y = p.y; u.z = p.z; u.vx = this.vx; u.vz = this.vz; u.fx = this.fx; u.fz = this.fz; u.ghost = this.carried || this.over;
  }
  private knock(x: number, z: number): void {
    const C = this.ground.colliders, v = Math.abs(this.speed);
    if (v < 1.6) return;
    for (let i = 0; i < C.length; i++) {
      const c = C[i]!, dx = c.x - x, dz = c.z - z, rr = c.r + this.feel.r;
      if (!c.on || c.cool > 0 || dx * dx + dz * dz > rr * rr) continue;
      const d = Math.hypot(dx, dz) || 1; c.cool = 0.6; this.pitch.v += v * 0.12; this.heave.v += 0.6;
      if (c.onBump) c.onBump(this.who, dx / d, dz / d, v); this.echo.bump(this, c.id, v); return;
    }
  }
  /** How far the water lifts it. */
  private float = 0;
  private pose(dt: number, accel: number, steer: number): void {
    const p = this.pos, P = this.rig.parts, body = this.rig.body, root = this.rig.root, sp = Math.abs(this.speed), k = Math.min(1, sp / this.feel.max), horse = this.who === 'unicorn';
    // Deep water carries them: the back stays dry, and one always sees who it is.
    const deep = this.air || this.carried ? 0 : clamp(this.depth - 0.5, 0, 2);
    this.float = damp(this.float, deep, 5, dt);
    root.position.copy(p); root.position.y += this.float + (this.float > 0.1 ? Math.sin(this.t * 2.2) * 0.04 : 0); root.rotation.set(0, this.heading, 0);
    let gp = 0, gr = 0;
    if (!this.air && !this.carried) { this.ground.slope(p.x, p.z, p.y + 0.5, sl); gp = -Math.atan(sl.x * this.fx + sl.z * this.fz); gr = Math.atan(sl.x * this.fz - sl.z * this.fx); }
    else if (this.air) gp = clamp(-this.vy * (this.over ? 0.075 : 0.045), -0.42, 0.36);
    const spin = turn(this.yaw0, this.heading) / dt; this.yaw0 = this.heading;
    this.pitch.step(gp + clamp(-accel * (horse ? 0.0075 : 0.011), -0.16, 0.16), dt); this.roll.step(gr, dt); this.lean.step(clamp(spin * k * (horse ? -0.05 : 0.055), -0.2, 0.2), dt);
    if (!horse && sp > 1 && !this.air) this.heave.v += Math.sin(this.t * 23) * k * 0.35 * dt * 14;
    const wob = this.happyT > 0 ? Math.sin(this.happyT * 17) * 0.13 * Math.min(1, this.happyT * 2) : 0; if (this.happyT > 0) this.happyT -= dt;
    const h = clamp(this.heave.step(0, dt), -0.22, 0.2); this.idling(dt, sp);
    let bob = 0;
    if (horse) bob = this.trot(dt, sp, k, accel, steer, spin, wob);
    else {
      this.wheel += (this.speed / 0.47) * dt; if (this.wheel > TAU * 50) this.wheel -= TAU * 50; this.steerA = damp(this.steerA, clamp(steer, -0.55, 0.55), 9, dt);
      // Each wheel finds its own ground; the body rides over them on springs. In water they stay under it, for nobody sees the axles there.
      const lim = this.depth > 0.08 ? 0.1 : 0.3;
      for (let i = 0; i < 4; i++) {
        const n = WHEELS[i]!, w = P[n]!, wx = w.position.x, wz = w.position.z; let y = -0.12;
        if (!this.air && !this.carried) y = clamp(this.ground.height(p.x + this.fz * wx + this.fx * wz, p.z - this.fx * wx + this.fz * wz, p.y + 0.5) - p.y, -lim, lim);
        this.fall[i] = damp(this.fall[i]!, y, 22, dt); w.position.y = 0.47 + this.fall[i]!; w.rotation.x = this.wheel; if (i < 2) w.rotation.y = this.steerA;
      }
      bob = Math.sin(this.t * 31) * 0.006 * (0.4 + k) + Math.sin(this.t * 1.7) * 0.008;
      const E = P.eyes!; E.position.x = damp(E.position.x, sp < 0.4 ? this.lookYaw * 0.13 : clamp(steer * 0.13, -0.1, 0.1), 7, dt); E.position.y = damp(E.position.y, 1.77 + (sp < 0.4 ? this.lookUp * 0.09 : 0), 7, dt);
    }
    body.position.y = bob + h; body.scale.set(1 - h * 0.35, 1 + h * 0.7, 1 - h * 0.35);
    body.rotation.set(this.pitch.x * (horse ? 0.65 : 1) + (horse ? this.rock - this.sit * 0.34 : sp < 0.4 ? -this.lookUp * 0.05 : 0), 0, this.roll.x * (horse ? 0.4 : 1) + this.lean.x + wob + (!horse && sp < 0.4 ? -this.lookYaw * 0.05 : 0));
    this.blink -= dt; if (this.blink < -0.13) this.blink = this.rng.next() < 0.2 ? 0.16 : this.rng.range(1.8, 5); const lid = this.blink < 0 ? 0.12 : this.happyT > 0.2 ? 0.5 : this.act === 'graze' && this.actT > 0 ? 0.7 : 1; P.eyes!.scale.y = damp(P.eyes!.scale.y, lid, 40, dt);
    this.rig.sync();
  }
  /** What to do and where to look while standing about. */
  private idling(dt: number, sp: number): void {
    this.still = sp < 0.3 && !this.air ? this.still + dt : 0; this.gazeT -= dt; this.lookT -= dt; if (this.actT > 0) this.actT -= dt; const p = this.pos, m = this.mate;
    if (sp > 0.6) this.actT = 0;
    if (this.lookT < 0) {
      this.lookT = this.rng.range(1.3, 3.6); const n = this.rng.next(); this.act = n < 0.42 && m ? 'mate' : 'look'; this.lookGoal = n > 0.75 ? 0 : this.rng.range(-0.7, 0.7); this.upGoal = this.rng.next() < 0.3 ? 0.8 : 0;
      if (this.still > 3 && !this.busy && this.happyT <= 0) { const q = this.rng.next(); if (q < 0.24) { this.act = 'graze'; this.actT = 2.3; } else if (q < 0.4) { this.act = 'shake'; this.actT = 0.9; } else if (q < 0.55) { this.act = 'paw'; this.actT = 1.3; } else if (q < 0.64) { this.act = 'stretch'; this.actT = 0.5; this.heave.v += 1.6; } }
    }
    let goal = this.lookGoal, up = this.upGoal; const to = this.gazeT > 0 ? 1 : this.act === 'mate' && m ? 2 : 0;
    if (to) { const x = to === 1 ? this.gx : m!.pos.x, z = to === 1 ? this.gz : m!.pos.z, d = Math.hypot(x - p.x, z - p.z), a = turn(this.heading, Math.atan2(x - p.x, z - p.z)); if (d < 14 && Math.abs(a) < 2.3) { goal = clamp(a, -1.05, 1.05); up = to === 2 && m!.air ? 0.8 : 0.15; } }
    this.lookYaw = damp(this.lookYaw, goal, 5, dt); this.lookUp = damp(this.lookUp, up, 4, dt);
  }
  private upGoal = 0; private rock = 0; private neck = 0;
  /** Walk, trot, gallop: the legs change their order with the speed. Returns how high the body bobs. */
  private trot(dt: number, sp: number, k: number, accel: number, steer: number, spin: number, wob: number): number {
    const P = this.rig.parts, sit = this.sit; this.gait += (sp > 0.12 ? 0.55 + sp * 0.23 : 0) * dt; if (this.gait > 1000) this.gait -= 1000;
    const amp = clamp(sp / 4.5, 0, 1) * 0.78, run = clamp((sp - 5.2) / 1.8, 0, 1), jog = clamp((sp - 1.8) / 1.4, 0, 1), act = this.actT > 0 ? this.act : 'look';
    for (let i = 0; i < 4; i++) {
      const L = P[LEGS[i]!]!, front = i < 2, w = GAIT[0][i]!, j = GAIT[1][i]!, g = GAIT[2][i]!, ph = (w + (j - w - Math.round(j - w)) * jog) * (1 - run) + g * run, a = (this.gait + ph) * TAU;
      let x = Math.sin(a) * amp * (1 + run * 0.18), lift = Math.max(0, Math.cos(a)) * 0.15 * Math.min(1, sp / 3);
      if (this.air) { const up = clamp(this.vy * 0.12, -1, 1); x = front ? -0.95 - up * 0.25 : 0.85 + up * 0.35; lift = 0.12; }
      if (act === 'paw' && i === 0) { x = -0.35 + Math.sin(this.actT * 13) * 0.35; lift = 0.09; }
      if (sit > 0.01) { x = x * (1 - sit) + (front ? -0.15 : -1.35) * sit; lift = lift * (1 - sit) + (front ? 0.06 : -0.3) * sit; }
      L.rotation.x = damp(L.rotation.x, x, this.air || sp < 0.3 ? 14 : 40, dt); L.position.y = 0.68 + lift;
    }
    const s = this.gait * TAU; this.rock = damp(this.rock, Math.sin(s + 0.6) * 0.1 * run, 20, dt);
    this.headS.step(clamp(accel * 0.012, -0.25, 0.25) + Math.sin(s * (2 - run) + 0.7) * (0.05 + 0.05 * run) * Math.min(1, k * 1.6), dt); this.tailS.step(clamp(-spin * 0.16, -0.7, 0.7), dt);
    const still = sp < 0.4, eat = act === 'graze' ? Math.min(1, this.actT * 3, (2.3 - this.actT) * 3) : 0; this.neck = damp(this.neck, eat, 8, dt); const shake = act === 'shake' ? Math.sin(this.actT * 24) * 0.3 * Math.min(1, this.actT * 3) : 0;
    const H = P.head!, n = this.neck; H.position.set(0, 1.72 - n * 0.62, 0.7 + n * 0.34);
    H.rotation.set(this.headS.x - this.pitch.x * 0.4 - this.rock * 0.7 + n * (0.75 + Math.sin(this.t * 9) * 0.06) - (still ? this.lookUp * 0.22 : 0) + this.sit * 0.25, damp(H.rotation.y, clamp(steer * 0.35, -0.45, 0.45) + (still || this.carried ? this.lookYaw : 0), 7, dt), wob * 0.8 + shake + (still ? this.lookYaw * 0.12 : 0));
    P.tail!.rotation.set(-0.45 * k - (this.air ? 0.5 : 0) + Math.sin(s * 2) * 0.08 * k, this.tailS.x + Math.sin(this.t * 2.3) * (0.16 + k * 0.12) + shake * 1.2, 0);
    return Math.abs(Math.sin(s)) * 0.11 * Math.min(1, sp / 3) * (1 - run) + (Math.sin(s) * 0.5 + 0.5) * 0.17 * run + Math.sin(this.t * 1.9) * 0.014 - this.sit * 0.2;
  }
}
const WHEELS = ['wheelFL', 'wheelFR', 'wheelBL', 'wheelBR'] as const;

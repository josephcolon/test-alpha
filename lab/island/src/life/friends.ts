/** Animal friends: how they look, stand, hop about, ride along and rejoice. What they wish for is in each isle's own folder; new animals are in animals.ts. */
import { Color, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, Object3D, Vector3 } from 'three';
import { clamp, damp, turn } from '../core/math.ts';
import type { Who } from '../core/types.ts';
import type { Island } from '../island.ts';
import { Builder, instances, toyMat } from '../render/toy.ts';
import type { Character } from '../play/character.ts';
import type { Collider } from '../world/ground.ts';

/** The name of an animal; its look has to be known (below, or by defineFriend). */
export type Kind = string;
export interface Look { body: Builder; head: Builder; /** Where the head sits, how far apart and how big the eyes are, and where they look out. */ neck: number; eyes: readonly [number, number, number, number]; tall: number; voice: number; crown: number }
const LOOK: Record<string, () => Look> = {
  rabbit: () => {
    const c = 0xf6cfae, w = 0xfff3e4, b = new Builder(), h = new Builder();
    b.ball(0.56, c, { at: [0, 0.62, 0], scale: [1, 1.06, 0.92], seg: 14 }).ball(0.4, w, { at: [0, 0.56, 0.24], scale: [0.98, 1.1, 0.78], seg: 12 }).ball(0.17, w, { at: [0, 0.42, -0.54], seg: 8 }).ring(0.33, 0.085, 0x7cc8ee, { at: [0, 1.05, 0.03], rot: [Math.PI / 2, 0, 0], seg: 14 }).ball(0.13, 0x7cc8ee, { at: [0.17, 0.94, 0.35], scale: [0.8, 1.3, 0.6], rot: [0, 0, 0.4], seg: 7 });
    for (const s of [-1, 1]) b.ball(0.2, c, { at: [s * 0.27, 0.12, 0.18], scale: [0.85, 0.6, 1.45], seg: 9 }).pill(0.11, 0.2, c, { at: [s * 0.52, 0.72, 0.16], rot: [-0.7, 0, s * 0.5], seg: 7 });
    h.ball(0.5, c, { at: [0, 0.34, 0.02], scale: [1.06, 0.95, 0.98], seg: 16 }).ball(0.21, w, { at: [0, 0.22, 0.42], scale: [1.3, 0.85, 0.8], seg: 10 }).ball(0.062, 0xe88ba4, { at: [0, 0.32, 0.585], scale: [1.2, 0.8, 0.8], seg: 7 });
    for (const s of [-1, 1]) h.pill(0.135, 0.5, c, { at: [s * 0.21, 1.02, -0.06], rot: [-0.1, 0, -s * 0.2], seg: 9 }).pill(0.075, 0.42, 0xffb8c8, { at: [s * 0.212, 1.02, 0.045], rot: [-0.1, 0, -s * 0.2], seg: 7 }).ball(0.095, 0xffb3b8, { at: [s * 0.38, 0.22, 0.33], scale: [0.8, 0.6, 0.6], seg: 7 });
    return { body: b, head: h, neck: 0.98, eyes: [0.24, 0.4, 0.43, 0.105], tall: 2.55, voice: 1.5, crown: 0.72 };
  },
  otter: () => {
    const c = 0xb98a6c, w = 0xf7e2c8, b = new Builder(), h = new Builder();
    b.lathe([[0, 0.02], [0.42, 0.06], [0.53, 0.38], [0.46, 0.8], [0.32, 1.12], [0, 1.24]], c, { seg: 14 }).ball(0.4, w, { at: [0, 0.6, 0.22], scale: [0.9, 1.3, 0.75], seg: 12 }).pill(0.17, 0.5, c, { at: [0, 0.16, -0.62], rot: [1.25, 0, 0], seg: 8 }).ball(0.17, 0x9f7459, { at: [0, 0.1, -0.98], scale: [1.1, 0.5, 1.3], seg: 7 });
    for (const s of [-1, 1]) b.ball(0.2, 0x9f7459, { at: [s * 0.26, 0.08, 0.3], scale: [1, 0.42, 1.3], seg: 8 }).pill(0.115, 0.26, c, { at: [s * 0.44, 0.78, 0.18], rot: [-0.8, 0, s * 0.4], seg: 7 });
    b.ring(0.4, 0.11, 0xff8a7a, { at: [0, 0.98, 0.03], rot: [Math.PI / 2 - 0.12, 0, 0], seg: 14 });
    h.ball(0.47, c, { at: [0, 0.3, 0.02], scale: [1.12, 0.88, 0.98], seg: 16 }).ball(0.26, w, { at: [0, 0.17, 0.36], scale: [1.32, 0.8, 0.8], seg: 12 }).ball(0.095, 0x6b5160, { at: [0, 0.29, 0.56], scale: [1.35, 0.85, 0.7], seg: 8 });
    for (const s of [-1, 1]) { h.ball(0.12, c, { at: [s * 0.4, 0.62, -0.05], seg: 8 }).ball(0.07, 0xf0bfa4, { at: [s * 0.4, 0.62, 0.04], seg: 6 }); for (let i = 0; i < 2; i++) h.pill(0.011, 0.2, 0xfff3e4, { at: [s * 0.42, 0.2 - i * 0.075, 0.44], rot: [0, 0, s * (1.45 + i * 0.28)], seg: 4 }); }
    return { body: b, head: h, neck: 1.02, eyes: [0.25, 0.4, 0.405, 0.1], tall: 2.05, voice: 1.15, crown: 0.66 };
  },
  hedgehog: () => {
    const c = 0xf4d7b4, k = 0xa98573, b = new Builder(), h = new Builder();
    b.ball(0.58, c, { at: [0, 0.56, 0.02], scale: [1, 1, 0.94], seg: 14 }); const spike = (B: Builder, x: number, y: number, z: number, r: number, cx: number, cy: number, cz: number, n: number): void => { const dx = x - cx, dy = y - cy, dz = z - cz, l = Math.hypot(dx, dy, dz); B.cone(r, r * 2.1, n % 2 ? 0xc09a86 : 0x94705f, { at: [x + (dx / l) * r * 0.7, y + (dy / l) * r * 0.7, z + (dz / l) * r * 0.7], rot: [Math.acos(clamp(dy / l, -1, 1)), Math.atan2(dx, dz), 0], seg: 5 }); };
    b.ball(0.6, k, { at: [0, 0.62, -0.1], scale: [1.04, 1, 0.94], seg: 14 }).ball(0.44, c, { at: [0, 0.52, 0.27], scale: [1, 1.08, 0.75], seg: 12 });
    let n = 0; for (const [y, r, m] of [[0.42, 0.56, 7], [0.72, 0.58, 7], [1.0, 0.44, 5]] as const) for (let i = 0; i < m; i++) { const a = Math.PI * (0.62 + (0.76 * (i + (n % 2) * 0.3)) / (m - 1)) + (n++ % 2) * 0.05; spike(b, Math.sin(a) * r, y, Math.cos(a) * r - 0.08, 0.15, 0, 0.6, -0.05, n); }
    for (const s of [-1, 1]) b.ball(0.17, 0xe9bf98, { at: [s * 0.25, 0.1, 0.26], scale: [1, 0.55, 1.3], seg: 8 }).pill(0.09, 0.16, c, { at: [s * 0.44, 0.66, 0.32], rot: [-1, 0, s * 0.4], seg: 7 });
    h.ball(0.47, k, { at: [0, 0.32, -0.1], scale: [1.08, 0.98, 0.9], seg: 14 }).ball(0.43, c, { at: [0, 0.25, 0.1], scale: [1.06, 0.92, 0.92], seg: 14 }).cone(0.2, 0.36, c, { at: [0, 0.2, 0.52], rot: [Math.PI / 2 - 0.12, 0, 0], seg: 10 }).ball(0.09, 0x6b5160, { at: [0, 0.23, 0.7], seg: 8 });
    for (const [y, r, m] of [[0.36, 0.45, 5], [0.62, 0.34, 5]] as const) for (let i = 0; i < m; i++) { const a = Math.PI * (0.52 + (0.96 * i) / (m - 1)); spike(h, Math.sin(a) * r, y, Math.cos(a) * r - 0.1, 0.13, 0, 0.3, -0.05, n++); }
    for (const s of [-1, 1]) h.ball(0.12, 0xe9bf98, { at: [s * 0.4, 0.56, 0.1], scale: [1, 1, 0.55], seg: 8 }).ball(0.09, 0xffb09e, { at: [s * 0.33, 0.15, 0.36], scale: [0.8, 0.6, 0.6], seg: 7 });
    return { body: b, head: h, neck: 0.88, eyes: [0.21, 0.35, 0.445, 0.095], tall: 1.95, voice: 1.8, crown: 0.7 };
  },
  puffin: () => {
    const c = 0x5d5a86, w = 0xffffff, b = new Builder(), h = new Builder();
    b.lathe([[0, 0.1], [0.34, 0.14], [0.53, 0.42], [0.47, 0.82], [0.3, 1.1], [0, 1.2]], c, { seg: 14 }).ball(0.46, w, { at: [0, 0.58, 0.14], scale: [0.92, 1.05, 0.95], seg: 14 }).ball(0.2, c, { at: [0, 0.28, -0.5], scale: [0.9, 0.45, 1.3], rot: [0.4, 0, 0], seg: 8 });
    for (const s of [-1, 1]) b.ball(0.3, 0x4d4a74, { at: [s * 0.5, 0.64, 0], scale: [0.36, 1.15, 0.8], rot: [0, 0, s * 0.22], seg: 9 }).ball(0.17, 0xffa24f, { at: [s * 0.2, 0.07, 0.24], scale: [1, 0.4, 1.45], seg: 8 }).tube(0.05, 0.05, 0.18, 0xffa24f, { at: [s * 0.2, 0.15, 0.1], seg: 6 });
    b.ring(0.36, 0.08, 0xff8a7a, { at: [0, 1.0, 0.02], rot: [Math.PI / 2, 0, 0], seg: 14 }).cone(0.17, 0.3, 0xff8a7a, { at: [0, 0.86, 0.36], rot: [Math.PI - 0.3, 0, 0], scale: [1, 1, 0.5], seg: 6 });
    h.ball(0.47, c, { at: [0, 0.32, 0], scale: [1.02, 0.96, 1], seg: 16 }); for (const s of [-1, 1]) h.ball(0.31, w, { at: [s * 0.21, 0.32, 0.21], scale: [0.86, 1, 0.85], seg: 12 }).ball(0.085, 0xffb0a0, { at: [s * 0.37, 0.17, 0.36], scale: [0.8, 0.6, 0.6], seg: 7 });
    h.ball(0.2, 0xffa24f, { at: [0, 0.23, 0.52], scale: [0.62, 1.05, 1.2], seg: 10 }).ball(0.2, 0xff7f5e, { at: [0, 0.21, 0.63], scale: [0.55, 0.85, 0.95], seg: 9 }).ball(0.165, 0x6f7fc4, { at: [0, 0.25, 0.43], scale: [0.9, 1.15, 0.6], seg: 8 });
    return { body: b, head: h, neck: 0.94, eyes: [0.24, 0.38, 0.43, 0.095], tall: 2.05, voice: 1.0, crown: 0.72 };
  },
};
/** Make a new kind of animal known, once per page, from any module. */
export function defineFriend(kind: Kind, look: () => Look): void { LOOK[kind] = look; }
/** A fresh model of an animal, for the workshop; null when nobody knows this kind. */
export function lookOf(kind: Kind): Look | null { return LOOK[kind]?.() ?? null; }
const m4 = new Matrix4(), e4 = new Matrix4(), v = new Vector3(), spot = { x: 0, z: 0 };
export class Friend {
  readonly root = new Group(); readonly body: Mesh; readonly head: Mesh; readonly look: Look; readonly kind: Kind; private readonly is: Island; readonly spot: Collider;
  x: number; z: number; y: number; heading = 0; homeX: number; homeZ: number;
  /** 0 or more hops left; each hop takes about half a second. */
  private hops = 0; private hopT = 0; private squash = 0; private joyT = 0; private blink = 1; private yaw = 0; private nod = 0; private wait = 3; private near = 99; private said = 0; readonly t0: number;
  private readonly route = new Float32Array(160); private n = 0; private i = 0; private then: (() => void) | null = null;
  /** Stays where it is (in a pool, at a party) instead of strolling. */
  stay = false; /** Floats on its back at this height. */ swim: number | null = null; private lie = 0;
  /** Carried by a hero. */
  on: Character | null = null; private onT = 0; private ox = 0; private oy = 0; private oz = 0;
  constructor(is: Island, kind: Kind, x: number, z: number, heading = 0) {
    this.is = is; this.kind = kind; const make = LOOK[kind]; if (!make) throw new Error('no such friend: ' + kind); this.look = make(); is.ground.nearestOpen(x, z, 0.8, spot); this.x = this.homeX = spot.x; this.z = this.homeZ = spot.z; this.y = is.ground.height(spot.x, spot.z); this.heading = heading; this.t0 = x * 3.1 + z;
    this.body = new Mesh(this.look.body.build().geometry, toyMat); this.head = new Mesh(this.look.head.build().geometry, toyMat); this.head.position.y = this.look.neck; this.body.receiveShadow = this.head.receiveShadow = true;
    this.root.add(this.body, this.head); is.props.stand(this.root, [0, 0.85, 0], [0.56, 0.85, 0.54]); is.scene.add(this.root);
    this.spot = is.ground.addCollider({ id: kind, x: this.x, z: this.z, r: 0.55, top: 1.9, onBump: (_w, dx, dz) => { this.hop(1); this.squash = 1; this.say(); is.fx.burst('heart', this.x, this.y + this.look.tall, this.z, { n: 3, color: 0xff9fc4, size: 0.18, up: 1.6, out: 0.7, fall: 0.1, life: 1 }); this.yaw = clamp(turn(this.heading, Math.atan2(-dx, -dz)), -0.9, 0.9); } });
  }
  say(pitch = 1): void { if (this.said > 0) return; this.said = 0.5; this.is.sound.play('hum', { x: this.x, z: this.z, pitch: this.look.voice * pitch }); }
  hop(n: number): void { this.hops = Math.max(this.hops, n); }
  joy(sec = 2.4): void { this.joyT = sec; this.hop(Math.round(sec * 2)); this.say(1.2); }
  /** Walk there; `then` runs on arrival, or at the nearest place it could reach. */
  goTo(x: number, z: number, then: (() => void) | null = null): void { if (this.on) return; this.spot.on = false; this.is.ground.collidersChanged(); this.n = this.is.ground.path(this.x, this.z, x, z, this.route); this.i = Math.min(1, this.n - 1); this.then = then; }
  get going(): boolean { return this.n > 0; }
  home(x: number, z: number): void { this.homeX = x; this.homeZ = z; }
  put(x: number, z: number, heading = this.heading): void { this.x = x; this.z = z; this.heading = heading; this.y = this.is.ground.height(x, z); this.n = 0; this.settle(); }
  private settle(): void { this.spot.x = this.x; this.spot.z = this.z; this.spot.on = !this.on && this.swim === null; this.is.ground.collidersChanged(); }
  /** Hop onto a hero. It sits in the bed, or on the unicorn's back when she has the bed. */
  board(h: Character): void { this.on = h; this.onT = 0; this.ox = this.x; this.oy = this.y; this.oz = this.z; this.n = 0; this.settle(); this.say(1.3); }
  /** Hop down to a place. */
  leave(x: number, z: number): void { const h = this.on; if (!h) return; this.on = null; this.is.ground.nearestOpen(x, z, 0.8, spot); this.put(spot.x, spot.z); this.hop(1); h.jolt(0, 0, 1.5); }
  /** Heroes are big and friends are soft: whoever comes close makes them hop aside, giggling. */
  private aside(dt: number): void {
    const is = this.is; let moved = false;
    for (let k = 0; k < 2; k++) {
      const h = k ? is.heroes.unicorn : is.heroes.truck; if (h.carried || Math.abs(h.pos.y - this.y) > 1.8) continue; let dx = this.x - h.pos.x, dz = this.z - h.pos.z, d = Math.hypot(dx, dz); const room = k ? 1.75 : 2.25; if (d >= room) continue; if (d < 0.05) { dx = h.fz; dz = -h.fx; d = 1; }
      // Straight away from the hero, or a little to one side of that when something stands there.
      const step = Math.min(8.5 * dt, room - d), a = Math.atan2(dx, dz); for (let i = 0; i < 7; i++) { const b = a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.5, x = this.x + Math.sin(b) * step, z = this.z + Math.cos(b) * step; this.spot.on = false; const ok = is.ground.open(x, z, this.y, 0.45); this.spot.on = true; if (ok) { this.x = this.spot.x = x; this.z = this.spot.z = z; moved = true; break; } }
    }
    if (moved) { if (this.shy <= 0) { this.hop(1); this.say(1.25); is.fx.burst('heart', this.x, this.y + this.look.tall, this.z, { n: 2, color: 0xff9fc4, size: 0.17, up: 1.6, out: 0.7, fall: 0.1, life: 1 }); } this.shy = 0.5; } else if (this.shy > 0) { this.shy -= dt; if (this.shy <= 0) is.ground.collidersChanged(); }
  }
  private shy = 0;
  update(dt: number): void {
    const is = this.is, T = is.heroes.truck.pos, U = is.heroes.unicorn.pos; this.said -= dt; this.joyT = Math.max(0, this.joyT - dt); this.squash = Math.max(0, this.squash - dt * 2.4);
    const dT = Math.hypot(T.x - this.x, T.z - this.z), dU = Math.hypot(U.x - this.x, U.z - this.z), who: Who = dT < dU ? 'truck' : 'unicorn', d = Math.min(dT, dU), p = who === 'truck' ? T : U;
    let walk = 0;
    if (this.on) {
      this.onT = Math.min(1, this.onT + dt * 2); const h = this.on.who === 'truck' && this.on.mate?.mount === this.on ? this.on.mate! : this.on, s = h.who === 'truck' ? h.slot.bed! : h.slot.back!; h.rig.root.updateWorldMatrix(false, true); s.getWorldPosition(v); if (h.part.load?.visible) v.y += 0.4; const k = this.onT * this.onT * (3 - 2 * this.onT);
      this.x = this.ox + (v.x - this.ox) * k; this.z = this.oz + (v.z - this.oz) * k; this.y = this.oy + (v.y - this.oy) * k + Math.sin(k * Math.PI) * 1.2; this.heading = h.heading; this.yaw = damp(this.yaw, Math.sin(is.time * 0.8) * 0.7, 3, dt);
    } else if (this.n > 0) {
      const R = this.route, dx = R[this.i * 2]! - this.x, dz = R[this.i * 2 + 1]! - this.z, l = Math.hypot(dx, dz); this.heading += turn(this.heading, Math.atan2(dx, dz)) * Math.min(1, dt * 8); walk = 1; const v2 = Math.min(l, 2.7 * dt); if (l > 0.01) { this.x += (dx / l) * v2; this.z += (dz / l) * v2; }
      if (l < 0.3 && ++this.i >= this.n) { this.n = 0; this.settle(); const f = this.then; this.then = null; if (f) f(); } this.yaw = damp(this.yaw, 0, 5, dt); this.y = is.ground.height(this.x, this.z, this.y + 0.6);
    } else {
      if (this.swim === null) this.aside(dt); this.wait -= dt; if (d < 9 && this.swim === null) { const a = turn(this.heading, Math.atan2(p.x - this.x, p.z - this.z)); if (Math.abs(a) > 0.7) this.heading += a * Math.min(1, dt * 2.2); this.yaw = damp(this.yaw, clamp(a, -0.9, 0.9), 5, dt); this.wait = Math.max(this.wait, 2.5); }
      else this.yaw = damp(this.yaw, Math.sin(is.time * 0.7 + this.t0) * 0.5, 2, dt);
      if (d < 6 && this.near > 9) { this.hop(2); this.say(); } this.near = d < 6 ? 0 : d > 9 ? 10 : this.near;
      if (this.wait < 0 && !this.stay) { this.wait = is.rng.range(5, 11); const a = is.rng.range(0, 6.28), r = is.rng.range(0.8, 2.6); is.ground.nearestOpen(this.homeX + Math.cos(a) * r, this.homeZ + Math.sin(a) * r, 0.9, spot); if (Math.hypot(spot.x - this.homeX, spot.z - this.homeZ) < 4 && Math.hypot(spot.x - T.x, spot.z - T.z) > 2.6 && Math.hypot(spot.x - U.x, spot.z - U.z) > 2.2) this.goTo(spot.x, spot.z); }
      this.y = this.swim !== null ? damp(this.y, is.physics.water(this.x, this.z) + this.swim, 6, dt) : is.ground.height(this.x, this.z, this.y + 0.6);
    }
    // Hops: for walking, for joy, for hello.
    let up = 0; if (walk) { this.hopT += dt * 3.1; up = Math.abs(Math.sin(this.hopT * Math.PI)) * 0.2; } else if (this.hops > 0) { this.hopT += dt * 2.1; if (this.hopT >= 1) { this.hopT = 0; this.hops--; this.squash = 0.6; } up = Math.sin(this.hopT * Math.PI) * 0.62; } else this.hopT = 0;
    const calm = is.reduced ? 0.4 : 1, br = Math.sin(is.time * 2.2 + this.t0) * 0.018, q = Math.sin(this.squash * 9) * this.squash * 0.14 - br - (up > 0.02 && !walk ? 0.05 : 0); this.lie = damp(this.lie, this.swim !== null ? 1 : 0, 4, dt);
    this.root.position.set(this.x, this.y + up * calm, this.z); this.root.rotation.set(-this.lie * 1.25, this.heading + (this.joyT > 0 ? Math.sin(this.joyT * 5) * 0.5 * calm : 0), Math.sin(this.hopT * Math.PI * (walk ? 1 : 0)) * 0.1 + this.lie * Math.sin(is.time * 1.1) * 0.08); this.root.scale.set(1 + q * 0.6, 1 - q, 1 + q * 0.6);
    this.nod = damp(this.nod, this.joyT > 0 ? -0.25 : d < 7 && !walk ? -0.12 : 0, 5, dt); this.head.rotation.set(this.nod + this.lie * 0.75, this.yaw * 0.8, Math.sin(is.time * 1.4 + this.t0) * 0.05 + this.yaw * 0.14);
    this.blink -= dt; if (this.blink < -0.13) this.blink = is.rng.range(1.6, 5);
  }
  /** 0 shut .. 1 open. */
  get lid(): number { return this.blink < 0 ? 0.12 : this.joyT > 0.3 ? 0.42 : 1; }
}
/** Friends that fit on one isle, those who move in later included. */
export const MAX_FRIENDS = 14;
const eye = new Object3D();
/** Every friend's eyes in one draw call. The list may grow later. */
export class Eyes {
  private readonly mesh: InstancedMesh;
  private readonly list: readonly Friend[];

  constructor(is: Island, list: readonly Friend[]) {
    this.list = list;
    const b = new Builder(), n = MAX_FRIENDS * 2, white = new Color(0xffffff);
    b.eye(1, [0, 0, 0]).ball(0.16, 0xffffff, { at: [-0.3, -0.42, 0.33], seg: 5 });
    this.mesh = instances(b.build(), n, toyMat, false);
    this.mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(n * 3), 3);
    for (let i = 0; i < n; i++) this.mesh.setColorAt(i, white);
    is.scene.add(this.mesh);
  }

  draw(): void {
    let n = 0;
    for (let i = 0; i < this.list.length; i++) {
      const f = this.list[i]!, [x, y, z, r] = f.look.eyes;
      f.root.updateWorldMatrix(false, true);
      for (let s = -1; s <= 1; s += 2) {
        eye.position.set(x * s, y, z);
        eye.rotation.set(-0.08, s * 0.42, 0);
        eye.scale.set(r, r * f.lid, r);
        eye.updateMatrix();
        this.mesh.setMatrixAt(n++, m4.multiplyMatrices(f.head.matrixWorld, e4.copy(eye.matrix)));
      }
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

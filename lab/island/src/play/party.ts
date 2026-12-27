/** The two of them together: who is steered, how the friend tags along, and the soft bubble that fetches somebody left far behind. */
import { Mesh, MeshStandardMaterial, SphereGeometry, type Scene } from 'three';
import type { Events } from '../core/events.ts';
import { easeInOut, lerp } from '../core/math.ts';
import { other, type Who } from '../core/types.ts';
import type { Ground } from '../world/ground.ts';
import type { Character } from './character.ts';
/** Beyond FAR two pulling children feel a soft band; beyond LOST the bubble comes. */
export const FAR = 19, LOST = 25;
/** While one of two children works at a machine (a crane, a train, a boat) the other may go this much further: nobody is called away from its work. */
const ROAM = 13;
const spot = { x: 0, z: 0 };
export class Party {
  count: 1 | 2 = 1; lead: Who = 'truck';
  /** Who sits in or stands at something that takes its finger. The isle's own record, read only here. */
  atWork: Readonly<Record<Who, boolean>> = { truck: false, unicorn: false };
  /** Off during title and staged moments. */
  on = false;
  readonly bubble: Mesh; private ride: { h: Character; t: number; x: number; y: number; z: number } | null = null; private think = 0; private cut = 0;
  private readonly heroes: Record<Who, Character>; private readonly ground: Ground; private readonly events: Events;
  onBubble: (who: Who, on: boolean) => void = () => {};
  constructor(scene: Scene, heroes: Record<Who, Character>, ground: Ground, events: Events) {
    this.heroes = heroes; this.ground = ground; this.events = events;
const skin = new MeshStandardMaterial({ color: 0xe4f7ff, transparent: true, roughness: 0.08, emissive: 0x9fd8f0, emissiveIntensity: 0.3, depthWrite: false });
    skin.onBeforeCompile = (x) => { x.fragmentShader = x.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a = mix(0.1, 0.8, pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 1.8));\n#include <opaque_fragment>'); };
    this.bubble = new Mesh(new SphereGeometry(2.05, 24, 16), skin); this.bubble.visible = false; this.bubble.renderOrder = 6; scene.add(this.bubble);
  }
  set(count: 1 | 2, lead: Who): void { this.count = count; this.lead = lead; this.heroes.truck.halt(); this.heroes.unicorn.halt(); this.heroes[lead].idle = 0; this.events.emit('players', { count, lead }); }
  swap(): void { this.set(this.count, other(this.lead)); }
  /** True when a child is behind this hero just now. */
  steered(who: Who): boolean { return this.count === 1 ? who === this.lead : this.heroes[who].idle < 7; }
  get riding(): Who | null { return this.ride ? this.ride.h.who : null; }
  /** A new ride may begin (seconds until the friend thinks of it again), how long the truck has been under way, how long it has stood. */
  private again = 6; private under = 0; private stood = 0; private push = 0; private readonly boarding = { on: false, t: 0 };
  /** May the unicorn climb onto the truck just now? */
  get canBoard(): boolean { const T = this.heroes.truck, U = this.heroes.unicorn; return !U.mount && !U.busy && !T.carried && Math.abs(T.part.bed!.rotation.x) < 0.1; }
  /** Walk up and hop on. */
  climb(): void { const T = this.heroes.truck, U = this.heroes.unicorn; if (!this.canBoard) return; if (Math.hypot(T.pos.x - U.pos.x, T.pos.z - U.pos.z) < 4.2) { U.board(T); return; } this.boarding.on = true; this.boarding.t = 0; }
  hopOff(): void { this.heroes.unicorn.alight(); this.again = 14; }
  /** Riding together: she hops on by herself on a long drive, and off again when the truck stops or tips. */
  private together(dt: number): void {
    const T = this.heroes.truck, U = this.heroes.unicorn, b = this.boarding, led = this.steered('unicorn'); this.again -= dt;
    if (U.mount) {
      this.stood = T.speed < 0.3 ? this.stood + dt : 0; this.push = this.count === 2 && U.pushed ? this.push + dt : 0; U.pushed = false;
      if (T.part.bed!.rotation.x < -0.2 || T.carried || this.push > 0.22 || (!led && this.stood > 2.4)) { this.push = 0; this.hopOff(); } return;
    }
    U.pushed = false; const d = Math.hypot(T.pos.x - U.pos.x, T.pos.z - U.pos.z);
    if (b.on) { b.t += dt; if (b.t > 7 || !this.canBoard) b.on = false; else if (d < 3.4) { b.on = false; U.halt(); U.board(T); } else if (this.think <= 0) { this.think = 0.4; U.goTo(T.pos.x - T.fx * 2, T.pos.z - T.fz * 2, { stop: 0.6 }); } return; }
    this.under = T.speed > 3.5 ? this.under + dt : Math.max(0, this.under - dt * 2); if (!led && this.steered('truck') && this.under > 5 && this.again <= 0 && d < 4 && this.canBoard) { this.under = 0; this.stood = 0; U.board(T); }
  }
  /** The band: called after input, before the heroes move. */
  update(dt: number): void {
    if (this.ride) { this.taut = 0; this.carry(dt); return; }
    if (!this.on) return;
    const T = this.heroes.truck, U = this.heroes.unicorn, d = Math.hypot(T.pos.x - U.pos.x, T.pos.z - U.pos.z);
    this.taut = this.count === 2 && !T.carried && !U.carried && !U.mount ? Math.max(0, Math.min(1.2, (d - FAR - this.more + 2) / 5)) : 0; this.think -= dt; this.errand -= dt; if (this.errand <= 0 || U.mount) this.together(dt); if (U.mount || this.boarding.on) { T.limit = U.limit = 1; return; }
    if (this.count === 2) {
      const w = d > FAR - 3 ? 3 : 7, at = this.atWork; if (T.idle > w && U.idle < w && !at.truck && !this.sent(T)) this.tag(T, U, d, 9, dt); else if (U.idle > w && T.idle < w && !at.unicorn && !this.sent(U)) this.tag(U, T, d, 9, dt);
      // Both steer and pull apart: the ribbon between them stretches, and when it is tight it springs them back together.
      this.stretch(T, U, d, dt);
      // Fetched is whoever has nothing to do; two at work stay where they are, however far apart.
      if (d > LOST + this.more && !(at.truck && at.unicorn)) this.fetch(at.truck ? U : at.unicorn ? T : T.idle > U.idle ? T : U);
    } else { T.limit = U.limit = 1; const f = this.heroes[other(this.lead)], l = this.heroes[this.lead]; this.tag(f, l, d, 4.6, dt); if (d > LOST && this.errand <= 0) this.fetch(f); }
  }
  /** How tight the ribbon is, 0..1.2, for the picture; and seconds left of springing back. */
  taut = 0; private spring = 0; private hum = 0;
  onStretch: (taut: number) => void = () => {}; onSpring: (x: number, y: number, z: number) => void = () => {};
  private get more(): number { return this.atWork.truck || this.atWork.unicorn ? ROAM : 0; }
  private stretch(T: Character, U: Character, d: number, dt: number): void {
    this.spring -= dt; this.hum -= dt; const ux = (U.pos.x - T.pos.x) / (d || 1), uz = (U.pos.z - T.pos.z) / (d || 1), at = this.atWork, far = FAR + this.more, k = at.truck && at.unicorn ? 0 : Math.max(0, d - far);
    T.limit = k > 0 && T.fx * ux + T.fz * uz < -0.1 ? Math.max(0.35, 1 - k * 0.13) : 1; U.limit = k > 0 && U.fx * ux + U.fz * uz > 0.1 ? Math.max(0.35, 1 - k * 0.13) : 1;
    if (this.spring > 0) { T.limit = U.limit = 0.1; return; } if (k <= 0) return;
    const f = k * 0.55; if (!at.truck) T.pull(ux * f, uz * f); if (!at.unicorn) U.pull(-ux * f, -uz * f); if (this.hum <= 0) { this.hum = 0.5; this.onStretch(k / 3); T.gaze(U.pos.x, U.pos.z, 0.8); U.gaze(T.pos.x, T.pos.z, 0.8); }
    if (k > 3) { this.spring = 0.75; if (!at.truck) { T.shove(ux * 8.5, uz * 8.5); T.hop(3); } if (!at.unicorn) { U.shove(-ux * 8.5, -uz * 8.5); U.hop(3.6); } T.gaze(U.pos.x, U.pos.z, 2); U.gaze(T.pos.x, T.pos.z, 2); this.onSpring((T.pos.x + U.pos.x) / 2, Math.max(T.pos.y, U.pos.y) + 1.6, (T.pos.z + U.pos.z) / 2); }
  }
  /** Stands at a door or on the ferry until the other child has answered (play/together.ts): does not follow meanwhile. */
  waits: Who | null = null;
  /** Where tag() last sent somebody: anywhere else is the wish of a child. */
  private tagX = NaN; private tagZ = NaN;
  /** On the way to something a child has touched. A long way takes longer than a finger rests, and nobody is called back from it. */
  private sent(h: Character): boolean { return h.who === this.waits || h.going && (h.goalX !== this.tagX || h.goalZ !== this.tagZ); }
  /** Seconds the friend is away on an errand it was sent on: it does not follow meanwhile. */
  errand = 0;
  private tag(f: Character, l: Character, d: number, near: number, dt: number): void {
    if (f.busy || this.errand > 0) return;
    if (d < near) { this.cut = 0; if (f.going && d < near * 0.72 && this.count === 1) f.halt(); if (!f.going && l.speed < 0.4 && f.speed < 0.4) f.face(l.pos.x, l.pos.z, dt, 1.2); return; }
    if (this.think > 0) return; this.think = 0.45;
    const back = 2.7, side = f.who === 'truck' ? 1 : -1, x = l.pos.x - l.fx * back + l.fz * 1.5 * side, z = l.pos.z - l.fz * back - l.fx * 1.5 * side;
    this.tagX = x; this.tagZ = z; f.goTo(x, z, { stop: 0.8 }); if (!this.ground.reached) { this.cut += 0.45; if (this.cut > 2.2 && d > 10) this.fetch(f); } else this.cut = 0;
  }
  /** Fetch somebody in the bubble, over land and sea, to the friend's side. */
  fetch(f: Character): void {
    if (this.ride || f.busy) return; f.halt(); f.carried = true; this.ride = { h: f, t: 0, x: f.pos.x, y: f.pos.y, z: f.pos.z }; this.cut = 0; this.bubble.visible = true; this.bubble.scale.setScalar(0.01); this.onBubble(f.who, true);
  }
  private carry(dt: number): void {
    const r = this.ride!, f = r.h, l = this.heroes[other(f.who)]; r.t += dt;
    const blow = Math.min(1, r.t / 0.5), go = easeInOut(Math.max(0, Math.min(1, (r.t - 0.5) / 2.6)));
    this.ground.nearestOpen(l.pos.x - l.fx * 2.6, l.pos.z - l.fz * 2.6, f.feel.r + 0.2, spot);
    const y = lerp(r.y, this.ground.height(spot.x, spot.z), go) + Math.sin(go * Math.PI) * 3.6 + blow * 0.4 * (1 - go);
    f.pos.set(lerp(r.x, spot.x, go), y, lerp(r.z, spot.z, go)); f.face(spot.x, spot.z, dt, 2);
    const s = easeInOut(blow) * (1 + Math.sin(r.t * 5) * 0.025); this.bubble.scale.set(s, s * (2 - s / Math.max(0.01, easeInOut(blow))), s); this.bubble.position.set(f.pos.x, f.pos.y + 1.15, f.pos.z);
    if (r.t >= 3.15) { this.bubble.visible = false; f.carried = false; f.put(spot.x, spot.z); this.ride = null; f.jolt(0, 0, 2); this.onBubble(f.who, false); }
  }
}

/**
 * Drive-in doors. A door is a small porch with a shutter that anybody can put in front of any
 * building: is.door({ id, x, z, facing, icon, open }).
 *
 * Roll in (or tap it): the shutter closes softly behind and `open(who)` is called. When something is
 * attached BOTH heroes go in, because a workshop always has room for two: the friend hurries over,
 * from far away in a bubble. Whoever attached something calls door.leave() when it is finished, and
 * they come out side by side, looking away from the door. While nothing is attached one hero just
 * has a look inside and comes out by itself, so a door is never a trap.
 *
 * What lies behind a door is usually one line: is.bench.at(door, 'truck-garage').
 */
import { fixed } from '../render/bake.ts';
import { CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { damp, turn } from '../core/math.ts';
import { WHO, other, type Who } from '../core/types.ts';
import type { Island } from '../island.ts';
import type { Character } from '../play/character.ts';
import type { Thing } from '../play/interact.ts';
import { PAL } from '../render/palette.ts';
import { Builder, shadeMesh, toyMat } from '../render/toy.ts';
import { aboard } from '../toys/build/shared.ts';
import { icon as iconSvg } from '../ui/icons.ts';
import type { Collider } from './ground.ts';

declare module '../core/events.ts' {
  interface IslandEvents {
    /** A hero is inside a building (or came out of it). */
    door: { id: string; who: Who; inside: boolean };
  }
}

export interface DoorSpec {
  id: string;
  /** Middle of the doorway on the wall of the building. The porch reaches 2.2 units out from here. */
  x: number;
  z: number;
  /** Where it looks: 0 towards the camera (+z), PI / 2 east. Keep it between -1.2 and 1.2, or nobody sees it. */
  facing: number;
  /** Picture on the sign, a name from ui/icons.ts. */
  icon: string;
  /** Colour of the shutter. */
  color?: number;
  /** Called when a hero is inside. Null (or left out): only a visit. It may be set later: is.doors.get(id)!.open = ... */
  open?: ((who: Who) => void) | null;
}

export interface Door {
  readonly id: string;
  /** Colour of its shutter. */
  readonly color: number;
  open: ((who: Who) => void) | null;
  /** Who opened it and is inside now. */
  readonly inside: Who | null;
  /** A spot next to the porch, free for something to look at. */
  readonly beside: { x: number; z: number };
  /** They come out again. Does nothing when nobody is in. */
  leave(): void;
  /** One hero goes in alone, to sleep; the door stays shut until wake(). See life/bedtime.ts. */
  tuck(who: Who, then: () => void): void;
  wake(): void;
}

/** Inner half width, depth and height of the porch. */
const HALF = 1.45;
const DEEP = 2.2;
const HIGH = 2.75;
const SIGN = 128;
const HOUSE = { x: 0, z: 0 };

/** From this near a finger that points at the door is led in, round the posts and lamps. */
const LEAD = 9;

/** Farther away than this the friend comes flying in a bubble. */
const WALK = 7;

/** The picture on the sign. Drawn once from the icon's own SVG; nothing is loaded from anywhere. */
function signTexture(name: string): CanvasTexture {
  const c = document.createElement('canvas'), t = new CanvasTexture(c), img = new Image();
  c.width = c.height = SIGN;
  t.colorSpace = SRGBColorSpace;
  const x = c.getContext('2d')!;
  x.fillStyle = '#fffaf0';
  x.fillRect(0, 0, SIGN, SIGN);
  img.onload = () => { x.drawImage(img, 14, 14, SIGN - 28, SIGN - 28); t.needsUpdate = true; };
  let svg = iconSvg(name);
  if (!svg.includes('xmlns')) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  if (!/<svg[^>]* width=/.test(svg)) svg = svg.replace('<svg', '<svg width="128" height="128"');
  img.src = 'data:image/svg+xml,' + encodeURIComponent(svg);
  return t;
}

function porch(color: number): { frame: Builder; shutter: Builder; shade: Builder } {
  const frame = new Builder(), shutter = new Builder(), shade = new Builder(), w = HALF * 2;
  for (const s of [-1, 1]) {
    frame.box(0.36, HIGH, DEEP, 0.12, PAL.cream, { at: [s * (HALF + 0.18), HIGH / 2, DEEP / 2] });
    frame.tube(0.24, 0.3, 0.24, PAL.stone, { at: [s * (HALF + 0.18), 0.1, DEEP + 0.02], seg: 10 });
  }
  // The roof of the porch, the dark warm room behind, and a mat to roll in on.
  frame.box(w + 0.9, 0.34, DEEP + 0.34, 0.14, color, { at: [0, HIGH + 0.1, DEEP / 2 + 0.05] });
  frame.box(1.4, 1.4, 0.16, 0.24, PAL.cream, { at: [0, HIGH + 0.98, DEEP + 0.06] });
  frame.box(w, HIGH, 0.1, 0.02, 0x8d6f86, { at: [0, HIGH / 2, 0.06] });
  frame.box(1.5, 1.0, 0.1, 0.2, 0xffe3b0, { at: [0, 1.5, 0.1], pat: 'glow', color2: 0xffcf74 });
  frame.box(w, 0.08, DEEP + 0.5, 0.03, 0xd9b48c, { at: [0, 0.03, DEEP / 2 + 0.2] });
  for (let i = 0; i < 4; i++) frame.box(w * 0.8, 0.05, 0.16, 0.02, PAL.cream, { at: [0, 0.075, DEEP + 0.1 - i * 0.42] });
  // Slats of the shutter hang from its top edge, so that squeezing it rolls it up.
  for (let i = 0; i < 5; i++) shutter.box(w, 0.5, 0.12, 0.05, i % 2 ? PAL.cream : color, { at: [0, -0.26 - i * 0.52, 0] });
  shade.crate(w + 0.8, 0.4, DEEP + 0.3, { at: [0, HIGH + 0.1, DEEP / 2] });
  for (const s of [-1, 1]) shade.crate(0.36, HIGH, DEEP, { at: [s * (HALF + 0.18), HIGH / 2, DEEP / 2] });
  return { frame, shutter, shade };
}

class DriveIn implements Door {
  readonly id: string;
  private readonly icon: string;
  open: ((who: Who) => void) | null;
  inside: Who | null = null;
  readonly x: number;
  readonly z: number;
  private readonly is: Island;
  readonly color: number;
  private readonly sx: number;
  private readonly cx: number;
  private readonly facing: number;
  private readonly shutter: Mesh;
  private readonly plug: Collider;
  private readonly thing: Thing;
  /** 0 shut .. 1 rolled up. */
  private up = 0;
  busy = false;
  /** Everybody who went in, the opener first. */
  private readonly guests: Character[] = [];
  /** How many are still on their way in or out. */
  private moving = 0;
  private wait = 0;
  /** Seconds since they came out. */
  private rested = 0;
  /** Whoever just came out has to go away first before the door takes that one in again. */
  private readonly armed: Record<Who, boolean> = { truck: true, unicorn: true };

  constructor(is: Island, s: DoorSpec) {
    this.is = is;
    this.id = s.id;
    this.icon = s.icon;
    this.color = s.color ?? PAL.sky;
    this.open = s.open ?? null;
    this.facing = s.facing;
    this.sx = Math.sin(s.facing);
    this.cx = Math.cos(s.facing);
    this.x = s.x;
    this.z = s.z;
    const out = this.at(0, DEEP + 1.2), y = Math.max(is.ground.land(s.x, s.z), is.ground.land(out.x, out.z)), m = porch(this.color);
    const root = new Group();
    root.position.set(s.x, y - 0.02, s.z);
    root.rotation.y = s.facing;
    root.add(fixed(m.frame.mesh(toyMat, false)), fixed(shadeMesh(m.shade)));
    this.shutter = m.shutter.mesh(toyMat, false);
    this.shutter.position.set(0, HIGH - 0.05, DEEP - 0.25);
    const sign = new Mesh(new PlaneGeometry(1.15, 1.15), new MeshBasicMaterial({ map: signTexture(s.icon) }));
    sign.position.set(0, HIGH + 0.98, DEEP + 0.16);
    root.add(this.shutter, sign);
    is.scene.add(root);
    for (const e of [-1, 1]) for (const d of [0.4, 1.1, 1.8]) {
      const p = this.at(e * (HALF + 0.3), d);
      is.ground.addCollider({ id: 'door', x: p.x, z: p.z, r: 0.3, top: 3 });
    }
    is.ground.addPorch(s.x, s.z, s.facing, DEEP + 0.5);
    const q = this.at(0, DEEP - 0.9);
    this.plug = is.ground.addCollider({ id: 'door', x: q.x, z: q.z, r: 1.15, top: 3, onBump: () => is.sound.play('knock', { x: q.x, z: q.z, gain: 0.5 }) });
    const act = { icon: s.icon, can: (w: Who): boolean => !this.busy && this.armed[w] && !is.heroes[w].carried, run: (w: Who): void => this.knock(w) }, f = this.at(0, DEEP);
    this.thing = is.interact.add({ id: 'door:' + s.id, x: f.x, y: y + 1.4, z: f.z, size: 1.5, reach: 3.2, rank: 1.2, acts: { truck: act, unicorn: act } });
    is.fx.addLight(f.x, y + 0.14, f.z, 2.4, 0xff9440, true, 0.6);
  }

  /** A point `side` to the right and `out` in front of the wall. */
  private at(side: number, out: number): { x: number; z: number } {
    return { x: this.x + this.sx * out + this.cx * side, z: this.z + this.cx * out - this.sx * side };
  }

  /** Is (x, z) the place before this door? Then `o` is a point inside its house. */
  behind(x: number, z: number, o: { x: number; z: number }): boolean {
    if (Math.hypot(this.x + this.sx * DEEP - x, this.z + this.cx * DEEP - z) > 3) return false;
    o.x = this.x - this.sx * 0.8;
    o.z = this.z - this.cx * 0.8;
    return true;
  }

  /** Seconds a finger has meant this door, for each hero. */
  private readonly meant: Record<Who, number> = { truck: 0, unicorn: 0 };

  /**
   * Does the finger of this child mean the door? Alone it lies on the house or its porch; two children
   * have little sticks, there it is the direction that has to hit the doorway.
   */
  private means(h: Character, side: number, out: number): boolean {
    const w = h.wish;
    if (w.age > 0.05 || h.busy || Math.hypot(side, out - DEEP) > LEAD || out < -1) return false;
    // The wish in the coordinates of the door: sideways and outwards.
    const ws = w.x * this.cx - w.z * this.sx, wo = w.x * this.sx + w.z * this.cx;
    if (!w.stick) return Math.abs(side + ws) < HALF + 1.3 && out + wo < DEEP + 0.9 && out + wo > -5;
    const l = Math.hypot(ws, wo) || 1, along = (-side * ws + (0.8 - out) * wo) / l;
    return along > 0 && wo < 0 && Math.abs((-side * wo - (0.8 - out) * ws) / l) < 2.1;
  }

  /** Lead a hero to the middle of the mat, round the posts, and then straight in. */
  private lead(h: Character, side: number, out: number): void {
    const s = Math.abs(side), k = Math.sign(side) || 1, b = h.berth;
    let to = 0, d = DEEP + 1.7;
    if (s < 0.8 || (s < HALF && out < DEEP + 0.9)) d = Math.min(out - 1.2, DEEP - 0.6);
    else if (out < DEEP + 1.1) { to = k * Math.max(s, HALF + 1.7); d = DEEP + 2.6; }
    b.x = this.x + this.sx * d + this.cx * to;
    b.z = this.z + this.cx * d - this.sx * to;
    b.on = true;
  }

  private table: { x: number; z: number } | null = null;

  /** Right of the porch, or left of it when a tree or water is in the way. */
  get beside(): { x: number; z: number } {
    if (!this.table) {
      const right = this.at(HALF + 1.75, DEEP + 0.8), left = this.at(-HALF - 1.75, DEEP + 0.8), y = this.is.ground.land(right.x, right.z);
      this.table = this.is.ground.open(right.x, right.z, y, 1.7) ? right : left;
    }
    return this.table;
  }

  /** Work is for both, so a child who is busy elsewhere is asked first. */
  private knock(who: Who): void {
    const { is } = this, f = this.at(0, DEEP);
    if (!this.open) this.enter(who);
    else if (!this.busy) is.together.ask({ who, icon: this.icon, x: f.x, z: f.z, go: () => this.enter(who) });
  }

  private enter(who: Who): void {
    const { is } = this, h = is.heroes[who].mount ?? is.heroes[who];
    if (this.busy || h.carried || aboard[h.who]) return;
    this.busy = true;
    this.guests.length = 0;
    this.wait = 0;
    is.sound.play('whoosh', { x: this.x, z: this.z, gain: 0.5 });
    if (!this.open) {
      this.goIn(h, 0.95, () => {
        this.inside = h.who;
        is.sound.play('knock', { x: this.x, z: this.z, pitch: 0.7, gain: 0.5 });
        is.tasks.after(0.5, () => this.visit());
      });
      return;
    }
    // Work for both: the buttons go, the camera comes closer, and the picture belongs to the door.
    is.ui.sailing(true);
    is.input.on = false;
    is.input.clear();
    const f = this.at(0, 1.4);
    is.camera.shot = { x: f.x, y: is.ground.land(f.x, f.z) + 1.5, z: f.z, dist: 15, pitch: 0.42, yaw: this.facing * 0.7 };
    this.moving = 2;
    // The first one rolls right through into the house and makes room in the porch.
    this.goIn(h, -1.7, () => this.arrived(who));
    this.bring(is.heroes[other(h.who)], () => this.arrived(who));
  }

  /** The friend comes too, unless it sits in a boat or something else will not let go of it. */
  private bring(m: Character, then: () => void, deep = 0.75): void {
    const { is } = this;
    if (m.carried || aboard[m.who]) {
      this.wait += 0.1;
      if (this.wait > 1.4 || aboard[m.who]) then();
      else is.tasks.after(0.1, () => this.bring(m, then, deep));
      return;
    }
    const a = this.at(0, DEEP + 1.9), far = Math.hypot(a.x - m.pos.x, a.z - m.pos.z), x0 = m.pos.x, y0 = m.pos.y, z0 = m.pos.z;
    if (far < WALK) {
      m.halt();
      m.carried = true;
      is.tasks.after(0.4, () => this.goIn(m, deep, then));
      return;
    }
    const { bubble } = is.party, y1 = is.ground.height(a.x, a.z);
    m.halt();
    m.carried = true;
    bubble.visible = true;
    is.party.onBubble(m.who, true);
    is.tasks.tween(1.5, (k) => {
      const e = k * k * (3 - 2 * k), size = Math.min(1, k * 5);
      m.pos.set(x0 + (a.x - x0) * e, y0 + (y1 - y0) * e + Math.sin(k * Math.PI) * 3.4, z0 + (a.z - z0) * e);
      m.heading += turn(m.heading, this.facing + Math.PI) * 0.1;
      bubble.scale.setScalar(Math.max(0.01, size));
      bubble.position.set(m.pos.x, m.pos.y + 1.15, m.pos.z);
    }, () => {
      bubble.visible = false;
      is.party.onBubble(m.who, false);
      m.jolt(0, 0, 1.6);
      this.goIn(m, deep, then);
    });
  }

  /** First straight in front of it, then in, as deep as `deep`. */
  private goIn(h: Character, deep: number, then: () => void): void {
    const { is } = this;
    h.halt();
    h.carried = true;
    this.guests.push(h);
    const x0 = h.pos.x, z0 = h.pos.z, y0 = h.pos.y, a = this.at(0, DEEP + 1.9), b = this.at(0, deep), into = this.facing + Math.PI, y1 = this.floor;
    const near = Math.hypot(a.x - x0, a.z - z0) < 1.3 ? 0.15 : 0.55;
    is.tasks.tween(near, (k) => {
      h.pos.set(x0 + (a.x - x0) * k, y0, z0 + (a.z - z0) * k);
      h.pos.y = is.ground.height(h.pos.x, h.pos.z, y0 + 0.5);
      h.heading += turn(h.heading, into) * 0.2;
    }, () => is.tasks.tween(0.6 + (0.95 - deep) * 0.12, (k) => {
      h.pos.set(a.x + (b.x - a.x) * k, 0, a.z + (b.z - a.z) * k);
      h.pos.y = Math.max(y1, is.ground.land(h.pos.x, h.pos.z));
      h.heading += turn(h.heading, into) * 0.3;
    }, () => {
      // Deep in a small house a big truck would look out at the back.
      if (deep < 0) h.rig.root.visible = false;
      is.events.emit('door', { id: this.id, who: h.who, inside: true });
      then();
    }));
  }

  private get floor(): number {
    const b = this.at(0, 0.95);
    return this.is.ground.land(b.x, b.z) + 0.05;
  }

  private arrived(who: Who): void {
    if (--this.moving > 0) return;
    this.inside = this.guests[0]!.who;
    this.is.sound.play('knock', { x: this.x, z: this.z, pitch: 0.7, gain: 0.5 });
    // The shutter is half way down when the sheet begins to close.
    this.is.tasks.after(0.16, () => { if (this.open) this.open(who); else this.leave(); });
  }

  /** One hero goes in alone, to sleep. The door shuts and stays shut until wake(). */
  tuck(who: Who, then: () => void): void {
    const h = this.is.heroes[who].mount ?? this.is.heroes[who];
    this.busy = true;
    this.guests.length = 0;
    this.wait = 0;
    this.bring(h, () => {
      this.inside = h.who;
      this.is.sound.play('knock', { x: this.x, z: this.z, pitch: 0.7, gain: 0.4 });
      then();
    }, -1.7);
  }

  /** Good morning: whoever sleeps here comes out. */
  wake(): void {
    this.leave();
  }

  /** Nobody at work here yet: hello, and out again. */
  private visit(): void {
    const { is } = this, b = this.at(0, 0.95);
    is.sound.play('sparkle', { x: this.x, z: this.z });
    is.fx.burst('star', b.x, this.floor + 2.2, b.z, { n: 10, color: [0xffe28a, 0xffb9d6, 0xb9e4ff], size: 0.2, out: 2, up: 2.4, fall: 0.3, life: 1.1 });
    is.tasks.after(0.7, () => this.leave());
  }

  leave(): void {
    const { is, guests } = this;
    if (!this.inside) return;
    this.inside = null;
    for (const g of guests) this.armed[g.who] = false;
    this.rested = 0;
    const n = guests.length, f = this.at(0, DEEP + 2.6);
    if (n > 1) {
      // Seen from near by, the two of them; a finger on the glass gives the view back at once.
      is.camera.snap(f.x, is.ground.land(f.x, f.z) + 1.2, f.z, 15, 0.56, this.facing * 0.7);
      is.camera.cinema({ x: f.x, y: is.ground.land(f.x, f.z) + 1.2, z: f.z, dist: 16, pitch: 0.56, yaw: this.facing * 0.7 }, 3.6);
    }
    this.moving = n;
    guests.forEach((h, i) => is.tasks.after(i * 0.4 + 0.01, () => this.goOut(h, n > 1 ? (h.who === 'unicorn' ? -1.5 : 1.5) : 0)));
  }

  /** Out through the middle, then a little to one side, looking away from the door. */
  private goOut(h: Character, side: number): void {
    const { is } = this, b = this.at(0, 0.75), m = this.at(0, DEEP + 0.9), c = this.at(side, DEEP + 2.9), spot = { x: 0, z: 0 };
    is.ground.nearestOpen(c.x, c.z, h.feel.r, spot);
    h.rig.root.visible = true;
    h.heading = this.facing;
    is.tasks.tween(0.95, (k) => {
      const p = (1 - k) * (1 - k), q = 2 * k * (1 - k), r = k * k;
      h.pos.set(b.x * p + m.x * q + spot.x * r, 0, b.z * p + m.z * q + spot.z * r);
      h.pos.y = Math.max(is.ground.height(h.pos.x, h.pos.z), k < 0.4 ? this.floor : -9);
    }, () => {
      h.carried = false;
      h.put(spot.x, spot.z, this.facing);
      h.idle = 0;
      h.cheer();
      is.events.emit('door', { id: this.id, who: h.who, inside: false });
      if (--this.moving > 0) return;
      this.busy = false;
      // Work hid the buttons, also when only one went in because the friend sat in a train.
      if (this.open) { is.ui.sailing(false); is.input.on = !is.ui.paused; }
      this.guests.length = 0;
    });
  }

  update(dt: number): void {
    const { is, armed } = this;
    // How near somebody is who may come in.
    let near = 99;
    this.rested += dt;
    for (let i = 0; i < 2; i++) {
      const h = is.heroes[WHO[i]!], dx = h.pos.x - this.x, dz = h.pos.z - this.z;
      const out = dx * this.sx + dz * this.cx, off = dx * this.cx - dz * this.sx, side = Math.abs(off), d = Math.hypot(side, Math.max(0, out - DEEP));
      if (this.busy || h.carried) continue;
      // The button behind them must not lead straight in again, nor a finger that still points at the door:
      // it waits until they went away and let go, or for a while.
      if ((d > 3.4 && h.idle > 0.3) || d > 6 || this.rested > 9) armed[h.who] = true;
      if (!armed[h.who]) continue;
      near = Math.min(near, d);
      // A child who rides on the friend steers the friend.
      const led = is.party.steered(h.who) || (h.mate?.mount === h && is.party.steered(other(h.who)));
      const open = led && !is.together.asking && !aboard[h.who] && !h.mount;
      this.meant[h.who] = open && this.means(h, off, out) ? this.meant[h.who] + dt : 0;
      if (this.meant[h.who] > 0.15) {
        this.lead(h, off, out);
        if (side < 1 && out < DEEP + 1.2) { this.knock(h.who); continue; }
      }
      if (aboard[h.who] || side > HALF || out < -0.2 || out > DEEP + 0.7 || !led) continue;
      // Really led in, with a finger and not by a tap: in the doorway, or on the mat and pointing straight in.
      const into = -(h.fx * this.sx + h.fz * this.cx);
      if (out < DEEP - 0.35 || (into > 0.75 && h.idle < 0.3)) this.knock(h.who);
    }
    const want = this.busy ? (this.inside ? 0 : 1) : near < 4.2 ? 1 : 0;
    this.up = damp(this.up, want, 7, dt);
    // Rolled up: the slats are squeezed under the roof.
    this.shutter.scale.y = 1 - this.up * 0.9;
    const shut = this.up < 0.7 && !this.busy;
    if (shut !== this.plug.on) { this.plug.on = shut; is.ground.collidersChanged(); }
    this.thing.on = armed.truck || armed.unicorn;
  }

  get state(): unknown {
    return { inside: this.inside, busy: this.busy, up: +this.up.toFixed(2), armed: { ...this.armed }, x: this.x, z: this.z, facing: this.facing };
  }
}

/** All doors of the isle that is open. */
export class Doors {
  private readonly list: DriveIn[] = [];
  private readonly is: Island;

  constructor(is: Island) {
    this.is = is;
  }

  add(s: DoorSpec): Door {
    const d = new DriveIn(this.is, s);
    this.list.push(d);
    return d;
  }

  get(id: string): Door | null {
    for (const d of this.list) if (d.id === id) return d;
    return null;
  }

  get ids(): string[] {
    return this.list.map((d) => d.id);
  }

  /** The hero who waits outside while the other is in, for a workshop with two halves. */
  mate(who: Who): Who {
    return other(who);
  }

  /** 0..1: how much a child who stands at (x, z) should see the sign of a door that lies further up in the picture. */
  ahead(x: number, z: number): number {
    let best = 0;
    for (let i = 0; i < this.list.length; i++) {
      const d = this.list[i]!, up = z - d.z, side = Math.abs(x - d.x);
      if (up < 0 || up > 14 || side > 16) continue;
      best = Math.max(best, Math.min(1, (14 - up) / 3, (16 - side) / 4));
    }
    return best;
  }

  /** The middle of the house behind the door that stands at (x, z), or null when there is none. Valid until the next call. */
  house(x: number, z: number): { x: number; z: number } | null {
    for (let i = 0; i < this.list.length; i++) if (this.list[i]!.behind(x, z, HOUSE)) return HOUSE;
    return null;
  }

  /** The door nearest to (x, z), or null on an isle without any. */
  nearest(x: number, z: number): { x: number; z: number } | null {
    let best: DriveIn | null = null, bd = 1e9;
    for (const d of this.list) {
      const far = Math.hypot(d.x - x, d.z - z);
      if (far < bd) { bd = far; best = d; }
    }
    return best;
  }

  /** Somebody is on the way in, at work, or on the way out. */
  get busy(): boolean {
    for (let i = 0; i < this.list.length; i++) if (this.list[i]!.busy) return true;
    return false;
  }

  update(dt: number): void {
    // Each door says anew whether it leads somebody in.
    this.is.heroes.truck.berth.on = this.is.heroes.unicorn.berth.on = false;
    for (let i = 0; i < this.list.length; i++) this.list[i]!.update(dt);
  }

  state(): unknown {
    return Object.fromEntries(this.list.map((d) => [d.id, d.state]));
  }
}

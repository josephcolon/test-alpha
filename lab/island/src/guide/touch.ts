/**
 * Pressing the thing itself. Small children do not press a button in the corner, they press what the
 * arrow points at: the thing, its ring, the beam, the arrow, any part of its house, or the trail that
 * leads there. All of it means the same: go there and do it. A finger that stays down on it, or leads
 * towards it, arrives and stops there. Whoever slides away afterwards is obeyed.
 */
import type { Who } from '../core/types.ts';
import type { Island } from '../island.ts';
import type { Side, Tagged } from './side.ts';
import type { StepSpec, Touch } from './types.ts';

/** So near (px) to the thing, its ring or its arrow a tap means it; a finger that stays down has to lie a little closer. */
const TAP = 90, HELD = 66;
/** Around the beam above the arrow, around the trail, and round the hero itself, where it says hello. */
const BEAM = 40, TRAIL = 46, SELF = 44;
/** How far (px) a finger slides, or how far (radians) a little stick turns, until it means something else. */
const SLIDE = 46, TURN = 0.75;
/** Seconds a finger must have led along the way for it to be meant when the hero arrives. */
const LED = 0.25;
/** Seconds a finger that only passed the place, or a little stick, is held there: whoever goes on for longer means something behind it. */
const PATIENT = 4;
/** The same for a finger that rests on the thing itself or on its trail. */
const LONG = 10;
/** Up to so far (px) it has not slid; up to so many seconds after it came down it is seen to have come down on the thing. */
const RESTS = 24, EARLY = 0.6;
/** So many seconds after a step has changed a finger may still have been on its way to the old place. */
const LATE = 0.9;

/** So far (units) from the middle of a house one looks at it to paint or to wash it. */
const WALL = 4.2;
/** So near (px) nothing else can be meant. */
const CLOSE = 40;

const s = { x: 0, y: 0, z: 0 }, t = { x: 0, y: 0, z: 0 }, p = { x: 0, z: 0, dx: 0, dz: 1 };

/** Distance from (x, y) to the line between s and t. */
function toLine(x: number, y: number): number {
  const dx = t.x - s.x, dy = t.y - s.y, l = dx * dx + dy * dy, k = l > 0 ? Math.max(0, Math.min(1, ((x - s.x) * dx + (y - s.y) * dy) / l)) : 0;
  return Math.hypot(s.x + dx * k - x, s.y + dy * k - y);
}

/** The sign or the doorway of another house lies right under the finger: that is what it means, not the arrows that pass by. */
function otherDoor(is: Island, a: Side, x: number, y: number): boolean {
  const { things } = is.interact;
  for (let i = 0; i < things.length; i++) {
    const o = things[i]!;
    if (o.on && o.id.startsWith('door:') && Math.hypot(o.x - a.x, o.z - a.z) > 3.5 && is.interact.miss(x, y, o.x, o.y - 0.5, o.z, o.size) < 1) return true;
  }
  return false;
}

/** On the big arrow where it stands on the way, because the thing itself is not in the picture. */
function onArrow(is: Island, a: Side, x: number, y: number, near: number): boolean {
  const { point: q } = a, { camera } = is, h = is.heroes[a.who].pos;
  if (!q.way || a.at) return false;
  camera.toScreen(h.x, h.y + 1.1, h.z, s);
  if (Math.hypot(s.x - x, s.y - y) < SELF) return false;
  camera.toScreen(q.x, q.y - 1.2, q.z, s);
  camera.toScreen(q.x, q.y + 1.8, q.z, t);
  // Only for a finger that comes down on it: one that leads somewhere and passes it is not caught by it.
  return near === TAP && s.z > 1 && toLine(x, y) < TAP;
}

/** Px from the finger to the arrow and the thing under it: of two that are touched, the nearer one is meant. */
function off(is: Island, a: Side, x: number, y: number): number {
  const { point: q } = a, { camera } = is;
  camera.toScreen(q.x, q.y - (q.way ? 1.2 : 0), q.z, s);
  if (!q.way) camera.toScreen(a.x, Math.max(0, is.ground.height(a.x, a.z)), a.z, s);
  camera.toScreen(q.x, q.y + 1.8, q.z, t);
  return s.z > 1 && t.z > 1 ? toLine(x, y) : 1e9;
}

/** Does this point of the screen lie on the thing, its ring, its arrow, its beam or its house? */
export function onThing(is: Island, a: Side, x: number, y: number, near = TAP): boolean {
  const { camera, ground } = is, low = Math.max(0, ground.height(a.x, a.z));
  camera.toScreen(a.x, low, a.z, s);
  camera.toScreen(a.x, a.tip + 1.1, a.z, t);
  if (s.z < 1 || t.z < 1) return onArrow(is, a, x, y, near);
  const d = toLine(x, y);
  if (d < near && d < CLOSE) return true;
  if (onArrow(is, a, x, y, near)) return true;
  if (otherDoor(is, a, x, y)) return false;
  if (d < near) return true;
  s.x = t.x;
  s.y = t.y;
  camera.toScreen(a.x, low + 12, a.z, t);
  if (toLine(x, y) < BEAM) return true;
  // The whole house behind the door, and the body of whatever big thing stands there.
  const wide = camera.height / (2 * Math.tan((camera.cam.fov * Math.PI) / 360)), house = is.doors.house(a.x, a.z);
  if (house) {
    camera.toScreen(house.x, low + 1.5, house.z, s);
    camera.toScreen(house.x, low + 5, house.z, t);
    return s.z > 1 && toLine(x, y) < (3.1 * wide) / s.z;
  }
  // Something to be painted or washed is touched where it stands, not where one stands to do it.
  const { houses } = is.scenery, verb = (a.goal.then as Tagged | null)?.verb;
  if (a.goal.look || verb === 'brush' || verb === 'magic') for (let i = 0; i < houses.length; i++) {
    const o = houses[i]!.mesh.position;
    if (!(Math.hypot(o.x - a.x, o.z - a.z) < WALL)) continue;
    camera.toScreen(o.x, o.y + 1.4, o.z, s);
    camera.toScreen(o.x, o.y + 4, o.z, t);
    if (s.z > 1 && toLine(x, y) < (2.3 * wide) / s.z) return true;
  }
  const { things } = is.interact;
  for (let i = 0; i < things.length; i++) {
    const o = things[i]!;
    if (!o.on || !o.acts[a.who] || Math.hypot(o.x - a.x, o.z - a.z) > 2.2) continue;
    if (is.interact.miss(x, y, o.x, o.y, o.z, o.size * 1.25) < 1) return true;
  }
  return false;
}

/** On the arrows of the trail, or on the end of it. */
export function onTrail(is: Island, a: Side, x: number, y: number): boolean {
  if (a.at || a.show < 0.1 || otherDoor(is, a, x, y)) return false;
  const h = is.heroes[a.who].pos;
  is.camera.toScreen(h.x, h.y + 1.1, h.z, s);
  if (Math.hypot(s.x - x, s.y - y) < SELF) return false;
  for (let d = 1.6; d < 24; d += 1.2) {
    const more = a.way.ahead(h.x, h.z, d, p);
    is.camera.toScreen(p.x, Math.max(0, is.ground.height(p.x, p.z)), p.z, s);
    if (s.z > 1 && Math.hypot(s.x - x, s.y - y) < TRAIL) return true;
    if (!more) return false;
  }
  return false;
}

/** Lies the thing, or the way to it, behind a button of the page at this point? Then that is what a child means who presses there: exactly where the world would take the touch for the step, or both would happen at once. */
export const behind = (is: Island, a: Side, x: number, y: number): boolean => a.show > 0.1 && !a.finished && (onThing(is, a, x, y) || onTrail(is, a, x, y));

const g = { x: 0, z: 0 };
let isle: Island, px = 0, py = 0;
const touch = { x: 0, z: 0, on: (x: number, y: number, z: number, r: number): boolean => isle.interact.miss(px, py, x, y, z, r) < 1 } satisfies Touch;

/** Something else that this step may be about was touched (types.ts, also). A Choice is kept: the arrow follows. */
export function serves(is: Island, a: Side, step: StepSpec, x: number, y: number): boolean {
  if (!step.also || a.finished) return false;
  isle = is;
  px = x;
  py = y;
  if (is.camera.toGround(x, y, 0.5, g)) for (let i = 0; i < 4; i++) is.camera.toGround(x, y, Math.max(0, is.ground.height(g.x, g.z)), g);
  touch.x = g.x;
  touch.z = g.z;
  const q = step.also(a.who, touch);
  if (typeof q === 'function') a.pick = q;
  return q !== false;
}

/** A finger as play/input.ts knows it. */
export interface Lead { readonly x: number; readonly y: number; readonly sx: number; readonly sy: number; readonly far: number; readonly quiet: number; readonly t: number; readonly stick: boolean }

/** The finger of one child that has been understood: it means the step, until it slides away. */
export class Grip {
  private f: Lead | null = null;
  /** It meant the step before this one. */
  private old = false;
  private x = 0;
  private y = 0;
  private ux = 0;
  private uz = 0;
  private since = 0;
  /** So many seconds it is held at the place. */
  private hold = 0;
  /** This finger has been held long enough: from now on it only steers. */
  private past: Lead | null = null;
  /** This finger has slid away from the step: it is not caught again on its way out. */
  private let: Lead | null = null;
  /** This finger came down on the step while the hero was still busy (getting off the tram): it counts as soon as the hero is free. */
  private came: Lead | null = null;
  /** This finger came down on something that serves as well. */
  private also: Lead | null = null;
  /** Seconds it has led along the way so far. */
  led = 0;

  /** A finger that has only just come down and rests: may what lies under it be meant? Asked once for each. */
  asks(f: Lead): boolean { return f !== this.asked && f !== this.f && !f.stick && f.far < RESTS && f.t < EARLY; }
  serves(f: Lead, yes: boolean): void { this.asked = f; if (yes) this.also = f; }
  private asked: Lead | null = null;

  /**
   * The step has just changed under a finger that lay on the old place, or had come down for it a moment ago: it
   * rests until it slides away or comes down anew. It is not taken for steering, only because the arrow is elsewhere now.
   */
  spent(is: Island, a: Side, f: Lead | null): void {
    this.wasX = a.x;
    this.wasZ = a.z;
    this.wasY = a.tip;
    this.until = a.show < 0.1 ? 0 : is.time + LATE;
    if (f && !f.stick && (f === this.f || (f.t < EARLY + 0.4 && f.far < RESTS && this.stale(is, f.x, f.y)))) this.lay(is, f);
  }

  /** The place of the step before this one, for as long as somebody may still have been looking at it. */
  private wasX = 0;
  private wasY = 0;
  private wasZ = 0;
  private until = 0;
  stale(is: Island, x: number, y: number): boolean {
    if (is.time > this.until) return false;
    is.camera.toScreen(this.wasX, Math.max(0, is.ground.height(this.wasX, this.wasZ)), this.wasZ, s);
    is.camera.toScreen(this.wasX, this.wasY + 1.1, this.wasZ, t);
    return s.z > 1 && t.z > 1 && toLine(x, y) < TAP;
  }

  /** Let this finger lie, whatever it lies on. */
  lay(is: Island, f: Lead): void {
    this.f = f;
    this.past = this.let = this.came = this.also = null;
    this.x = f.x;
    this.y = f.y;
    this.old = true;
    this.since = is.time;
    this.hold = LONG;
    this.led = 0;
  }

  /** Still the same finger at the same place? What it meant is done or on its way, and nobody runs off under it. */
  keeps(is: Island, f: Lead): boolean { return f === this.f && !f.stick && is.time - this.since <= this.hold && Math.hypot(f.x - this.x, f.y - this.y) < SLIDE; }

  /** The hero cannot go just now. A finger on the step is remembered, and rests meanwhile. */
  waits(is: Island, a: Side, f: Lead): boolean {
    if (this.keeps(is, f)) return true;
    if (f.stick || f.far >= RESTS) { if (this.came === f) this.came = null; return false; }
    if (this.came !== f && f.t < EARLY && (onThing(is, a, f.x, f.y) || onTrail(is, a, f.x, f.y))) this.came = f;
    // A short one is still a tap (play/input.ts).
    return this.came === f && f.t > 0.5;
  }

  /**
   * Asked for every finger that leads, before it steers (play/input.ts). True: it belongs to the step, and `go` has sent the hero there.
   * What only slides across the thing on its way elsewhere is not meant.
   */
  takes(is: Island, a: Side, f: Lead, go: (onIt: boolean) => void): boolean {
    const { x, y, stick } = f, l = Math.hypot(x - f.sx, y - f.sy) || 1, ux = (x - f.sx) / l, uz = (y - f.sy) / l;
    if (f === this.past) return false;
    const rests = !stick && f.far < RESTS, early = rests && (f.t < EARLY || f === this.came);
    const thing = !stick && (f.far < 14 || f.quiet > 0.15 || f === this.f) && (f === this.also || onThing(is, a, x, y, early ? TAP : HELD)), on = thing || (early && f !== this.f && (f === this.came || onTrail(is, a, x, y)));
    if (f === this.f) {
      if (!this.old && !a.at && (is.heroes[a.who].mount ?? is.heroes[a.who]).going) this.since = is.time;
      if (is.time - this.since > this.hold) { this.past = f; this.f = null; this.led = 0; return false; }
      const off = stick ? this.ux * ux + this.uz * uz < Math.cos(TURN) : Math.hypot(x - this.x, y - this.y) > SLIDE;
      if (!off) return true;
      if (!on || this.old) { this.f = null; this.let = f; this.led = 0; return false; }
      this.x = x;
      this.y = y;
      return true;
    }
    // It has arrived where it was led to.
    if (!on && !(a.at && this.led > LED && f !== this.let)) return false;
    this.f = f;
    this.old = false;
    this.let = this.came = null;
    this.led = 0;
    this.x = x;
    this.y = y;
    this.ux = ux;
    this.uz = uz;
    this.since = is.time;
    this.hold = on && rests ? LONG : PATIENT;
    go(thing && early);
    return true;
  }
}

/** Whose thing has been touched: the child on whose half it lies, or the other one when that one is done, busy, on its way there already or not meant. Two trails often lie on one another, and the nearer end of both in one half. */
export function whose(is: Island, owner: Side, mate: Side | null, x: number, y: number): { side: Side; thing: boolean } | null {
  const mine = hit(is, owner, x, y), late = owner.finished || is.folk.onErrand(owner.who) || (owner.walks && is.heroes[owner.who].going);
  const theirs = mate && !mate.finished && !is.input.active(mate.who) && !is.folk.onErrand(mate.who) ? hit(is, mate, x, y) : 0;
  // Each has a thing of its own, side by side: the colour of the arrow says whose it is, not the half of the picture.
  if (mine === 2 && theirs === 2 && !late && off(is, mate!, x, y) < off(is, owner, x, y) - 8) return { side: mate!, thing: true };
  if (mine && !late) return { side: owner, thing: mine === 2 };
  if (theirs && (!mine || is.heroes[mate!.who].idle > 1.5)) return { side: mate!, thing: theirs === 2 };
  return mine ? { side: owner, thing: mine === 2 } : null;
}

/** 2: the thing itself. 1: the trail. 0: neither. */
const hit = (is: Island, a: Side, x: number, y: number): number => (onThing(is, a, x, y) ? 2 : onTrail(is, a, x, y) ? 1 : 0);

/** The points around a hero's way that the other one should not stand on. */
const CLEAR = 1.9, SPOT = 2.7;
const free = { x: 0, z: 0 };

/** The friend who only comes along never stands in the way or on the place: it takes a few steps aside. */
export function stepAside(is: Island, a: Side, who: Who, mate: Who): void {
  const h = is.heroes[who], m = is.heroes[mate], { party } = is;
  if (m.busy || m.mount || h.mount || party.atWork[mate] || is.folk.onErrand(mate) || is.input.touching(mate) && party.count === 2 || (party.count === 2 && m.idle < 2)) return;
  // On its way out of here already.
  if (m.going && party.errand > 0.2) return;
  const q = m.pos;
  let dx = a.x - h.pos.x, dz = a.z - h.pos.z, bad = Math.hypot(q.x - a.tx, q.z - a.tz) < SPOT || Math.hypot(q.x - a.x, q.z - a.z) < SPOT;
  if (Math.hypot(h.pos.x - a.x, h.pos.z - a.z) > 13) bad = false;
  if (!a.at) for (let d = 1.2; d < 5.5; d += 1.2) {
    const more = a.way.ahead(h.pos.x, h.pos.z, d, p);
    if (Math.hypot(q.x - p.x, q.z - p.z) < CLEAR) { bad = true; dx = p.dx; dz = p.dz; break; }
    if (!more) break;
  }
  if (!bad) return;
  const l = Math.hypot(dx, dz) || 1, side = (q.x - h.pos.x) * -dz + (q.z - h.pos.z) * dx >= 0 ? 1 : -1;
  // To the side it is on already, or the other one; never towards the camera, where it would hide the thing.
  for (let i = 0; i < 8; i++) {
    const k = (i % 2 ? -side : side) * (3 + (i >> 2) * 1.2), back = i & 2 ? 2.2 : 0, x = q.x + (-dz / l) * k - (dx / l) * back, z = q.z + (dx / l) * k - (dz / l) * back;
    if (Math.hypot(x - a.x, z - a.z) < SPOT + 0.4 || Math.hypot(x - a.tx, z - a.tz) < SPOT || !is.ground.open(x, z, is.ground.height(x, z), m.feel.r + 0.1) || is.ground.depth(x, z) > 0.4) continue;
    if (!is.ground.clear(q.x, q.z, x, z, q.y, m.feel.r * 0.9)) continue;
    free.x = x;
    free.z = z;
    party.errand = Math.max(party.errand, 2);
    m.goTo(free.x, free.z, { stop: 0.5 });
    return;
  }
}

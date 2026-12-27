/**
 * How a finger is led, and where one stands best: small helpers of guide.ts, each for one hero and its
 * way (side.ts). Nothing here decides what the step is.
 */
import { clamp } from '../core/math.ts';
import { other } from '../core/types.ts';
import type { Island } from '../island.ts';
import type { Goal } from '../life/wishes.ts';
import type { Side } from './side.ts';

/** Cosine of the angle within which a finger means the trail. */
const ALONG = 0.8;
/** A finger so far from the place means something else. */
const PAST = 6.5;
/** So near (px) to the top the card covers everything, over so much of the width on each side of the middle. */
const ROOF = 150, WIDE = 165;
/** Beside the card there are only the small buttons in the corners. */
const EAVES = 112;
/** So near (px) to the picture in the corner the arrow or the thing is what a finger there means. */
const CORNER = 130;
/** The same for the arrows on the ground. */
const NOOK = 92;

const ahead = { x: 0, z: 0, dx: 0, dz: 1 }, s = { x: 0, y: 0, z: 0 }, t = { x: 0, y: 0, z: 0 };

/** A finger that points along the arrows, near or far ones, is led along them. Any other direction is its own. */
export function lane(is: Island, a: Side): void {
  const own = is.heroes[a.who], h = own.mount ?? own, { lane, wish, pos: p } = h, l = Math.hypot(wish.x, wish.z);
  lane.on = false;
  // Just arrived: the hero stays for a moment, so that nobody shoots past what they were looking for. A finger that lies on
  // a place well beyond it (a little stick cannot say so) only passes by, and must not be held up in front of a workshop.
  if (a.caught > 0 && !wish.stick && Math.hypot(p.x + wish.x - a.tx, p.z + wish.z - a.tz) > PAST) a.caught = 0;
  if (a.caught > 0 && wish.age < 0.1) {
    lane.on = true;
    lane.x = a.tx;
    lane.z = a.tz;
    lane.ease = Math.hypot(a.tx - p.x, a.tz - p.z) < 0.8 ? 0 : 0.35;
    return;
  }
  if (a.at || wish.age > 0.1 || l < 0.01 || a.way.off > 2) return;
  for (let d = 2.5; d < 13; d += 2.5) {
    const more = a.way.ahead(p.x, p.z, d, ahead), dx = ahead.x - p.x, dz = ahead.z - p.z, k = Math.hypot(dx, dz) || 1;
    if ((dx * wish.x + dz * wish.z) / (k * l) > ALONG) { lane.on = true; break; }
    if (!more) return;
  }
  if (!lane.on) return;
  // Past every other door, unless the finger means the door more than the arrows.
  if (h.berth.on) {
    a.way.ahead(p.x, p.z, 2.5, ahead);
    const { berth: b } = h, dx = b.x - p.x, dz = b.z - p.z, ax = ahead.x - p.x, az = ahead.z - p.z;
    if ((dx * wish.x + dz * wish.z) / (Math.hypot(dx, dz) || 1) > (ax * wish.x + az * wish.z) / (Math.hypot(ax, az) || 1)) { lane.on = false; return; }
    b.on = false;
  }
  a.way.ahead(p.x, p.z, 2.4, ahead);
  lane.x = ahead.x;
  lane.z = ahead.z;
  lane.ease = clamp(a.way.left / 5, 0.4, 1);
}

/** The hand beside the hero slides along the first bit of the way. */
export function draws(is: Island, a: Side): void {
  const p = (is.heroes[a.who].mount ?? is.heroes[a.who]).pos, f = is.ui.faceAt[a.who === 'truck' ? 0 : 1]!, g = is.ui.guideTo[a.who];
  a.way.ahead(p.x, p.z, 4, ahead);
  is.camera.toScreen(ahead.x, p.y + 1.7, ahead.z, s);
  const dx = s.x - f.x, dy = s.y - f.y, l = Math.hypot(dx, dy);
  if (l < 8) return;
  const r = clamp(l, 80, 130);
  g.x = Math.round((dx / l) * r);
  g.y = Math.round((dy / l) * r);
}

/**
 * Where something is looked at (a friend, an egg, a plant), one stands beside it, left or right: in front
 * of it a truck would hide the very thing the step is about. The side stays the same once it is chosen.
 */
export function beside(is: Island, a: Side, g: Goal): void {
  // In a boat or a machine near is near: it cannot be steered to a certain side of a thing.
  if (!g.look || g.via || g.stop < 1.5 || is.party.atWork[a.who]) return;
  const p = (is.heroes[a.who].mount ?? is.heroes[a.who]).pos, q = is.heroes[other(a.who)].pos, r = g.stop * 0.92;
  if (!(Math.hypot(g.lx - a.fromLX, g.lz - a.fromLZ) < 1.5)) {
    a.fromLX = g.lx;
    a.fromLZ = g.lz;
    a.close = false;
    a.turned = 0;
    a.flank = p.x < g.lx ? -1 : 1;
    // Two children: one on each side.
    if (is.party.count === 2 && Math.hypot(q.x - g.lx, q.z - g.lz) < 4) a.flank = q.x < g.lx ? 1 : -1;
  }
  // Near enough already, and only a long way round (a railing, a wall) leads to the better place: here is good.
  const d = Math.hypot(g.lx - p.x, g.lz - p.z);
  if (d > g.stop + 2.4) a.close = false;
  else if (d < g.stop + 0.8 && a.way.left > 8) a.close = true;
  if (a.close) { g.x = g.lx; g.z = g.lz; g.stop += 0.8; return; }
  const y = is.ground.height(g.lx, g.lz);
  for (let k = 0; k < 2; k++) {
    const x = g.lx + (k ? -a.flank : a.flank) * r, z = g.lz + 0.25, h = is.ground.height(x, z);
    if (Math.abs(h - y) > 0.7 || !is.ground.open(x, z, h, is.heroes[a.who].feel.r)) continue;
    g.x = x;
    g.z = z;
    g.stop = 0.6;
    return;
  }
}

/** The better side of a thing lies behind a tree or a fence, and the arrows would lead a long way round it, past the thing itself: then the other side. */
export function around(a: Side, d: number): void {
  if (!a.goal.look || a.turned < 0 || a.close || !a.way.reached || !a.way.n) return;
  if (a.turned > 0) { if (a.way.left > a.turned) a.flank *= -1; a.turned = -1; a.renew(); return; }
  if (d > 9 || a.way.left < d * 1.4 + 3) return;
  a.turned = a.way.left;
  a.flank *= -1;
  a.renew();
}

/** Neighbours who happen to stand on the place make room: what the step is about must be seen. */
export function clearing(is: Island, a: Side, keep: unknown): void {
  const { friends } = is.folk;
  for (let i = 0; i < friends.length; i++) {
    const f = friends[i]!;
    if (f === keep || f.on || f.going || f.stay || f.swim !== null) continue;
    const dx = f.x - a.x, dz = f.z - a.z, d = Math.hypot(dx, dz);
    // Whoever stands right on it is the one it is about.
    if (d < 0.5 || d > 2.6) continue;
    f.goTo(a.x + (dx / d) * 4.4, a.z + (dz / d) * 4.4 - 1);
  }
}

/** The height of the big arrow: over the thing, and never behind the card. False when even the ground there is behind it. */
export function arrowHeight(is: Island, a: Side): boolean {
  const { camera } = is, low = is.ground.height(a.x, a.z) + 0.5, high = a.y + 0.2;
  a.tip = high;
  camera.toScreen(a.x, high + 1.2, a.z, s);
  const roof = Math.abs(s.x - camera.width / 2) > WIDE ? EAVES : ROOF;
  if (s.z < 1 || s.y > roof - 44) return true;
  camera.toScreen(a.x, low, a.z, t);
  if (t.y < roof - 30) return false;
  // Straight up on the screen is nearly straight up in the world: a share of the way is near enough.
  camera.toScreen(a.x, high, a.z, s);
  a.tip = low + (high - low) * clamp((t.y - roof) / Math.max(1, t.y - s.y), 0, 1);
  return true;
}

/** Does the arrow, the thing or the way lie under one of the small buttons in the upper corners? Then those make room (ui.ts, room), and a press there means what lies behind them (touch.ts, behind). 1: the left one, 2: the right one. */
export function cornered(is: Island, a: Side): number {
  if (a.show < 0.1) return 0;
  const { camera } = is, p = (is.heroes[a.who].mount ?? is.heroes[a.who]).pos;
  camera.toScreen(a.x, a.tip + 1, a.z, s);
  camera.toScreen(a.x, Math.max(0, is.ground.height(a.x, a.z)) + 1, a.z, t);
  let k = nook(s, CORNER) | nook(t, CORNER);
  if (!a.at) for (let d = 2; d < 22; d += 1.5) {
    const more = a.way.ahead(p.x, p.z, d, ahead);
    camera.toScreen(ahead.x, Math.max(0, is.ground.height(ahead.x, ahead.z)), ahead.z, s);
    k |= nook(s, NOOK);
    if (!more) break;
  }
  return k;
  function nook(q: typeof s, r: number): number { return q.z < 1 || q.y < -40 || q.x < -40 || q.x > camera.width + 40 ? 0 : Math.hypot(q.x, q.y) < r ? 1 : Math.hypot(camera.width - q.x, q.y) < r ? 2 : 0; }
}

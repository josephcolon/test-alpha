/**
 * Where a hero can really stand to do something at a point: open, near enough, and reachable from
 * where the hero is now. "Two and a half units in front of it" is not enough: porches, trees, water
 * and the edge of the soft field get in the way, and then a wish could never come true.
 */
import type { Who } from '../core/types.ts';
import type { Island } from '../island.ts';

const DIRECTIONS = 20;
/** Looking for a way costs a little, so only the most promising spots are tried. */
const TRIES = 9;
const route = new Float32Array(440);

export interface StandOptions {
  /** Nearest and farthest distance from the point, tried in steps of 0.6. */
  near: number;
  far: number;
  /** Anything else the spot has to fulfil, looking from there to the point. */
  ok?: (x: number, z: number) => boolean;
}

/** Writes the best spot to `out`. False when there is none; then `out` is left alone. */
export function standBy(is: Island, who: Who, x: number, z: number, o: StandOptions, out: { x: number; z: number }): boolean {
  const { ground, heroes } = is, h = heroes[who].mount ?? heroes[who], found: { x: number; z: number; d: number }[] = [];
  for (let r = o.near; r <= o.far + 0.01; r += 0.6) {
    for (let k = 0; k < DIRECTIONS; k++) {
      const a = (k / DIRECTIONS) * Math.PI * 2, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
      if (!ground.open(px, pz, ground.height(px, pz), h.feel.r + 0.1) || ground.depth(px, pz) > 0.5) continue;
      if (o.ok && !o.ok(px, pz)) continue;
      // The near side first, but rather before a thing than behind it, where nobody sees the hero.
      found.push({ x: px, z: pz, d: Math.hypot(px - h.pos.x, pz - h.pos.z) + (pz < z ? (z - pz) * 1.2 : 0) });
    }
  }
  found.sort((a, b) => a.d - b.d);
  // Neighbours on the ring are reached the same way: skip close ones when a spot did not work.
  const failed: { x: number; z: number }[] = [];
  let tries = 0;
  for (const f of found) {
    if (failed.some((q) => Math.hypot(q.x - f.x, q.z - f.z) < 1.5)) continue;
    if (Math.hypot(f.x - h.pos.x, f.z - h.pos.z) > 1 && !leads(is, h.pos.x, h.pos.z, f.x, f.z)) {
      failed.push(f);
      if (++tries >= TRIES) return false;
      continue;
    }
    out.x = f.x;
    out.z = f.z;
    return true;
  }
  return false;
}

/** Is there a way from one point to the other? */
export function leads(is: Island, x0: number, z0: number, x1: number, z1: number): boolean {
  is.ground.path(x0, z0, x1, z1, route);
  return is.ground.reached;
}

/** Truck: the shovel bites 2.1 ahead of it. Unicorn: her hooves dig 1.3 ahead. */
const BITE: Record<Who, number> = { truck: 2.1, unicorn: 1.3 };

/** Where to stand to dig a hole at (x, z), looking at it. */
export function standToDig(is: Island, who: Who, x: number, z: number, out: { x: number; z: number }): boolean {
  // They stop a little short of the spot, so it lies a little too near.
  const near = who === 'truck' ? 2.4 : 1;
  return standBy(is, who, x, z, {
    near, far: who === 'truck' ? near + 0.6 : near,
    ok: (px, pz) => {
      const d = Math.hypot(x - px, z - pz), k = BITE[who] / d;
      return is.sand.diggable(px + (x - px) * k, pz + (z - pz) * k);
    },
  }, out);
}

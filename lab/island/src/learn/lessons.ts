/**
 * The learning wishes on every isle, through this one call when a world is built. They mix with the
 * isle's own endless wishes; how often they come is the grown-up's choice (Learn.turn). One job at a
 * time, and never where there is no room for it.
 */
import type { InstallToy, Island } from '../island.ts';
import { idleFriend, type Ask } from '../life/asks.ts';
import type { Friend } from '../life/friends.ts';
import { bunting, haul, matching, sameSound, twoLoads } from './asks.ts';
import { hasPlate, namePlate, wearPlate } from './plate.ts';

const ALL: Record<string, (is: Island, f: Friend) => Ask | null> = { haul, sameSound, twoLoads, bunting, matching, namePlate };

export const installLessons: InstallToy = (is) => {
  const { learn, grow } = is;
  for (const [name, make] of Object.entries(ALL)) grow.endless({
    id: 'learn-' + name,
    make: () => {
      if (learn.busy || !learn.turn || (name === 'namePlate' && hasPlate(is) && is.rng.next() < 0.7)) return null;
      const f = idleFriend(is);
      return f && make(is, f);
    },
  });
  wearPlate(is);
  return {
    id: 'lessons',
    update(dt) {
      for (let i = learn.jobs.length - 1; i >= 0; i--) {
        const j = learn.jobs[i]!;
        j.update(dt);
        if (j.gone) learn.jobs.splice(i, 1);
      }
    },
    draw() {
      for (let i = 0; i < learn.jobs.length; i++) learn.jobs[i]!.pieces.sync();
    },
    state: () => ({ jobs: learn.jobs.map((j) => ({ done: j.done, clean: j.clean, cargo: j.cargo.map((c) => [c.tag, c.state, +c.x.toFixed(1), +c.z.toFixed(1)]), posts: j.posts.map((p) => [+p.x.toFixed(1), +p.z.toFixed(1)]) })), marks: learn.state() }),
  };
};
/** For tests and tools: one kind of learning wish by name, now. */
export const lesson = (is: Island, name: string, f: Friend): Ask | null => ALL[name]?.(is, f) ?? null;

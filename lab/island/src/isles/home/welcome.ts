/**
 * The first ten seconds of the whole game. Nobody explains anything: a row of stars hangs in the air
 * from each hero to the puppy with the ball, a small hand draws the way to the next one, and every
 * star that is reached sings a little higher. Whoever has followed the row knows how to steer.
 */
import { WHO, type Who } from '../../core/types.ts';
import type { InstallToy } from '../../island.ts';
import { Builder } from '../../render/toy.ts';
import { poolOf, shapeOf, type Slot } from './pool.ts';

/** A soft arc for each, so that one has to turn a little: past the puppy's ball, and round by the house. */
const WAY: Record<'right' | 'left', readonly (readonly [number, number])[]> = {
  right: [[4.4, 1.6], [6.8, 0.6], [9.2, 0.9], [10.6, 2.6], [9.4, 4.3], [7, 4.9]],
  left: [[-3.6, 0.8], [-3.4, -1.5], [-1.2, -2.7], [1.2, -2.1], [2.4, 0.2], [3.4, 2.4]],
};
/** Whoever does something else instead has found out alone: then the rest goes quietly. */
const LONG = 90;

interface Star { slot: Slot; who: Who; x: number; y: number; z: number; t: number; got: boolean }

export const installWelcome: InstallToy = (is) => {
  if (is.global.get('begun', false)) return { id: 'welcome', state: () => ({ on: false }) };
  const pool = poolOf(is), stars: Star[] = [], next = { truck: 0, unicorn: 0 }, p = { x: 0, y: 0, z: 0 };
  let on = false, over = false, time = 0;

  const b = new Builder();
  b.ball(0.2, 0xffd86e, { at: [0, 0, 0], scale: [1, 1, 0.6], seg: 8, rings: 5 });
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; b.cone(0.16, 0.36, 0xffd86e, { at: [Math.sin(a) * 0.26, Math.cos(a) * 0.26, 0], rot: [0, 0, -a], scale: [1, 1, 0.6], seg: 6 }); }
  const shape = shapeOf(b.build());
  for (const w of WHO) for (let i = 0; i < WAY.left.length; i++) stars.push({ slot: pool.slot(260), who: w, x: 0, y: 0, z: 0, t: 0, got: false });

  const begin = (): void => {
    on = true;
    let i = 0;
    // Whoever stands on the right gets the way on the right. A child alone gets the one towards the puppy.
    const { truck, unicorn } = is.heroes, first: Who = is.party.count === 1 ? is.party.lead : truck.pos.x >= unicorn.pos.x ? 'truck' : 'unicorn';
    for (const w of WHO) for (const [x, z] of WAY[w === first ? 'right' : 'left']) {
      const s = stars[i++]!;
      // Only for hands that are there.
      if (is.party.count === 1 && w !== is.party.lead) { s.got = true; continue; }
      s.x = x;
      s.z = z;
      s.y = is.ground.height(x, z) + 1.1;
      s.t = -(i % 6) * 0.14;
      s.slot.wear(shape);
    }
  };
  const end = (): void => {
    if (over) return;
    over = true;
    on = false;
    is.global.set('begun', true);
    for (const s of stars) { s.slot.wear(null); s.slot.put(0, -50, 0); }
  };
  const take = (s: Star, w: Who): void => {
    s.got = true;
    s.slot.wear(null);
    const n = next[w]++, last = !stars.some((o) => o.who === s.who && !o.got);
    is.sound.play('sparkle', { x: s.x, z: s.z, pitch: 0.8 + n * 0.12 });
    is.fx.burst('star', s.x, s.y, s.z, { n: last ? 18 : 8, color: [0xffe28a, 0xffffff, 0xffb9d6], size: 0.22, out: last ? 2.6 : 1.5, up: 2.2, fall: 0.2, life: 1 });
    if (!last) return;
    is.heroes[w].cheer();
    is.sound.play('chime', { gain: 0.6 });
    const dog = is.folk.by('dog'), wish = is.folk.openWish(dog);
    dog.joy(2.4);
    if (wish?.bubble) is.ui.bounce(wish.bubble);
    if (stars.every((o) => o.got)) is.tasks.after(1.5, end);
  };

  return {
    id: 'welcome',
    update(dt) {
      if (over || !is.party.on || is.ui.choosing) return;
      if (!on) { begin(); return; }
      time += dt;
      if (time > LONG) { end(); return; }
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i]!;
        if (s.got) continue;
        s.t += dt;
        const k = Math.max(0, Math.min(1, s.t * 1.8));
        s.slot.put(s.x, s.y + Math.sin(is.time * 2 + i) * 0.12, s.z, Math.sin(is.time * 1.2 + i) * 0.5, k * 1.25, 1, -0.4, 0);
        for (let j = 0; j < 2; j++) {
          const w = WHO[j]!, h = is.heroes[w];
          if (s.t > 0.4 && is.party.steered(w) && Math.hypot(h.pos.x - s.x, h.pos.z - s.z) < 1.7) { take(s, w); break; }
        }
      }
      // The hand draws from the hero's head to the first star that is left.
      for (let j = 0; j < 2; j++) {
        const w = WHO[j]!, s = stars.find((o) => o.who === w && !o.got), f = is.ui.faceAt[j]!, g = is.ui.guideTo[w];
        if (!s) { g.x = 84; g.y = 16; continue; }
        is.camera.toScreen(s.x, s.y, s.z, p);
        const dx = p.x - f.x, dy = p.y - f.y, l = Math.hypot(dx, dy) || 1, r = Math.min(120, l);
        g.x = Math.round((dx / l) * r);
        g.y = Math.round((dy / l) * r);
      }
    },
    state: () => ({ on, left: stars.filter((s) => !s.got).length, over, truck: stars.filter((s) => !s.got && s.who === 'truck').length, unicorn: stars.filter((s) => !s.got && s.who === 'unicorn').length }),
  };
};

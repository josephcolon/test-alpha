/**
 * What the neighbours do when nobody asks for anything. The fox listens, jumps high and dives head
 * first into the snow; the bear cub turns somersaults and sits down dizzy; the mouse turns pirouettes;
 * the penguin slides a little on its belly. Runs after folk.ts has placed them, and only bends that.
 */
import { easeInOut } from '../../core/math.ts';
import { WHO } from '../../core/types.ts';
import type { InstallToy } from '../../island.ts';
import type { Friend } from '../../life/friends.ts';

type Move = (f: Friend, k: number, dt: number) => void;

export const installHabits: InstallToy = (is) => {
  const puff = (f: Friend, dx = 0, dz = 0): void => { is.sound.play('crunch', { x: f.x, z: f.z, gain: 0.7 }); is.fx.burst('dot', f.x + dx, f.y + 0.2, f.z + dz, { n: 12, color: [0xffffff, 0xe2edff], size: 0.28, out: 2, up: 2, fall: 0.7, life: 0.7 }); };
  /** True once, when k passes at. */
  const at = (k: number, step: number, when: number): boolean => k >= when && k - step < when;
  const MOVES: Record<string, { sec: number; move: Move }> = {
    fox: { sec: 4.6, move: (f, t, dt) => {
      const r = f.root, sx = Math.sin(f.heading), sz = Math.cos(f.heading);
      if (t < 1.1) { f.head.rotation.z = Math.sin(t * 5) * 0.35; r.scale.y = 1 - easeInOut(t / 1.1) * 0.14; return; }
      if (t < 1.8) { const k = (t - 1.1) / 0.7; r.position.set(f.x + sx * k * 1.1, f.y + Math.sin(k * Math.PI) * 1.9, f.z + sz * k * 1.1); r.rotation.x = -0.5 + k * 3.1; return; }
      if (at(t, dt, 1.8)) puff(f, sx * 1.2, sz * 1.2);
      // Only hind legs and tail are to be seen, paddling.
      if (t < 3.7) { r.position.set(f.x + sx * 1.1, f.y + 1.5, f.z + sz * 1.1); r.rotation.set(2.75, r.rotation.y, Math.sin(t * 13) * 0.13); return; }
      if (at(t, dt, 3.7)) { puff(f, sx, sz); f.say(1.3); }
      const k = easeInOut((t - 3.7) / 0.9);
      r.position.set(f.x + sx * 1.1 * (1 - k), f.y + Math.sin(k * Math.PI) * 0.9 + 1.2 * (1 - k), f.z + sz * 1.1 * (1 - k));
      r.rotation.x = 2.75 + k * (Math.PI * 2 - 2.75);
    } },
    bearcub: { sec: 3.6, move: (f, t, dt) => {
      const r = f.root, k = Math.min(1, t / 2.1), a = easeInOut(k) * Math.PI * 4, s = Math.sin(f.heading), c = Math.cos(f.heading), go = Math.sin(k * Math.PI) * 1.3;
      if (t < 2.1) { r.rotation.x = a; r.position.set(f.x + s * go, f.y + 0.75 - Math.cos(a) * 0.75, f.z + c * go); if (at(t, dt, 0.7) || at(t, dt, 1.4)) puff(f, s * go, c * go); return; }
      // Dizzy.
      if (at(t, dt, 2.1)) { f.say(0.9); is.fx.burst('star', f.x, f.y + 2.4, f.z, { n: 4, color: 0xffe28a, size: 0.18, out: 0.9, up: 0.6, fall: 0, life: 1.4 }); }
      const d = (3.6 - t) / 1.5;
      f.head.rotation.z = Math.sin(t * 6) * 0.4 * d;
      r.rotation.z = Math.sin(t * 6 + 1) * 0.16 * d;
    } },
    mouse: { sec: 2.4, move: (f, t, dt) => {
      const k = t / 2.4, r = f.root;
      r.rotation.y = f.heading + easeInOut(k) * Math.PI * 6;
      r.position.y = f.y + Math.sin(k * Math.PI) * 0.5;
      if (((t * 6) | 0) !== (((t - dt) * 6) | 0)) is.fx.burst('dot', f.x, f.y + 0.2, f.z, { n: 2, color: 0xffffff, size: 0.18, out: 1.3, up: 0.7, life: 0.5 });
    } },
    penguin: { sec: 3.4, move: (f, t, dt) => {
      const r = f.root, s = Math.sin(f.heading), c = Math.cos(f.heading), down = easeInOut(Math.min(1, t / 0.45)) * (1 - easeInOut(Math.max(0, Math.min(1, (t - 2.8) / 0.6)))), go = Math.sin(Math.min(1, t / 3) * Math.PI) * 2.4;
      r.rotation.x = down * 1.5;
      r.position.set(f.x + s * go, f.y + down * 0.42 + Math.sin(Math.min(1, t / 0.45) * Math.PI) * 0.4, f.z + c * go);
      if (t > 0.4 && t < 2.7 && ((t * 8) | 0) !== (((t - dt) * 8) | 0)) is.fx.burst('dot', r.position.x, f.y + 0.1, r.position.z, { n: 1, color: 0xffffff, size: 0.2, out: 0.9, up: 0.8, life: 0.5 });
    } },
  };
  const state = new Map<Friend, { t: number; wait: number }>();
  let done = 0;
  const alone = (f: Friend): boolean => {
    for (let i = 0; i < 2; i++) { const p = is.heroes[WHO[i]!].pos; if (Math.hypot(p.x - f.x, p.z - f.z) < 3.6) return false; }
    return true;
  };
  return {
    id: 'habits',
    update(dt) {
      for (let i = 0; i < is.folk.friends.length; i++) {
        const f = is.folk.friends[i]!, h = MOVES[f.kind];
        if (!h) continue;
        let s = state.get(f);
        if (!s) { state.set(f, (s = { t: -1, wait: 5 + i * 3 })); f.root.rotation.order = 'YXZ'; }
        if (s.t >= 0) {
          // Picked up or walking off in the middle of it: then it is over.
          if (f.on || f.going) { s.t = -1; continue; }
          s.t += dt;
          if (s.t < h.sec) { h.move(f, s.t, dt); continue; }
          s.t = -1;
          s.wait = is.rng.range(9, 17);
          done++;
        } else if ((s.wait -= dt) < 0 && !is.reduced && !f.on && !f.going && !f.stay && is.day.night < 0.5 && alone(f)) s.t = 0;
      }
    },
    state: () => ({ done }),
  };
};

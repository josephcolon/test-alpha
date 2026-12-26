/**
 * Three round stones on the ice. Nudge them, or send one gliding with the big button: they knock
 * each other about, bounce softly off the snowy rim, and ring when they come to rest in the rings.
 * When all three lie there the little penguins cheer, and push them back for the next game.
 */
import { clamp } from '../../core/math.ts';
import { WHO, type Who } from '../../core/types.ts';
import type { InstallToy } from '../../island.ts';
import type { Body } from '../../play/physics.ts';
import type { Thing } from '../../play/interact.ts';
import { PAL } from '../../render/palette.ts';
import { Builder } from '../../render/toy.ts';
import { addIcon } from '../../ui/icons.ts';
import { note } from '../../sound/sound.ts';
import { cheerNear, hubOf } from './hub.ts';
import { TARGET } from './lake.ts';
import { LAKE } from './land.ts';

addIcon('curling', '<ellipse cx="32" cy="48" rx="28" ry="12" fill="#ffa9b8"/><ellipse cx="32" cy="48" rx="19" ry="8" fill="#f4fbff"/><ellipse cx="32" cy="48" rx="10" ry="4" fill="#93cdf6"/><path d="M18 26h28c5 0 7 4 7 9s-3 9-7 9H18c-4 0-7-4-7-9s2-9 7-9z" fill="#b9b3cc"/><path d="M17 28h30l2 5H15z" fill="#ffc94d"/><path d="M26 26v-8h16" stroke="#ff8a7a" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>');

const HOME = [[15.4, -2.7], [17.3, -2.3], [13.5, -2.4]] as const, HUES = [PAL.coral, PAL.sun, PAL.mint] as const;
export interface Stones {
  /** How many lie in the rings now, and the most that ever did at once since the isle was opened. */
  inside: number;
  games: number;
  /** Send the best one towards the rings. */
  push(w: Who, i?: number): void;
  /** The stone a hero should play next. */
  next(): { x: number; z: number; i: number } | null;
  /** All of them into the rings, for a friend who helps. */
  helpIn(): void;
  slid: number;
}

export const installStones: InstallToy = (is) => {
  const hub = hubOf(is), b = new Builder();
  b.lathe([[0, -0.3], [0.5, -0.3], [0.62, -0.16], [0.62, 0.02], [0.5, 0.15], [0, 0.17]], 0xb4aec8, { seg: 18 }).tube(0.44, 0.52, 0.09, 0xffffff, { at: [0, 0.18, 0], seg: 16 }).pill(0.07, 0.34, 0xffffff, { at: [0.06, 0.42, 0], rot: [0, 0, Math.PI / 2], seg: 7 }).tube(0.06, 0.06, 0.22, 0xffffff, { at: [-0.14, 0.32, 0], seg: 7 });
  is.props.define('stone', b.build(), { r: 0.62, shape: 'float', mass: 1.6, bounce: 0.6, sink: 2 }, 3);
  const bodies: Body[] = HOME.map(([x, z], i) => is.props.spawn('stone', { id: 'stone' + i, x, z, tint: HUES[i]! })), inn = [false, false, false], things: Thing[] = [], rest = [0, 0, 0];
  let over = 0;
  /** Whoever has just sent one off never stands in its way, wherever they pressed from. */
  const through: Record<Who, number> = { truck: 0, unicorn: 0 };
  is.sound.define('stone', (k, t, o) => { k.bell(t, 523.25 * o.pitch, 0.1 * o.gain, 1.1); k.hiss(t, 0.1, 0.03 * o.gain, 900); });

  const api: Stones = {
    inside: 0, games: 0, slid: 0,
    next() {
      let best = -1, bd = 1e9;
      for (let i = 0; i < 3; i++) { const q = bodies[i]!, d = Math.hypot(q.x - TARGET.x, q.z - TARGET.z); if (inn[i] || q.held || q.moving > 0.3) continue; if (d < bd) { bd = d; best = i; } }
      return best < 0 ? null : { x: bodies[best]!.x, z: bodies[best]!.z, i: best };
    },
    push(w, i = -1) {
      const n = i >= 0 ? i : (api.next()?.i ?? 0), q = bodies[n]!, h = is.heroes[w];
      if (q.held) return;
      // Each has its own corner of the rings, so that they do not knock each other out again. Never quite the same.
      const a = n * 2.1 + is.rng.range(-0.4, 0.4), tx = TARGET.x + Math.sin(a) * 0.85, tz = TARGET.z + Math.cos(a) * 0.85, d = Math.hypot(tx - q.x, tz - q.z) || 1, v = d * 0.62 * is.rng.range(0.93, 1.06);
      q.vx = ((tx - q.x) / d) * v;
      q.vz = ((tz - q.z) / d) * v;
      q.vyaw = is.rng.range(-3, 3);
      api.slid++;
      through[w] = 1.2;
      h.face(q.x, q.z, 1);
      h.jolt(1.6);
      is.folk.stay(w, 5);
      is.sound.play('knock', { x: q.x, z: q.z, pitch: 0.8 });
      is.sound.play('skate', { x: q.x, z: q.z });
      is.fx.burst('dot', q.x, q.y, q.z, { n: 6, color: 0xffffff, size: 0.22, out: 1.6, up: 1, life: 0.5 });
    },
    helpIn() { bodies.forEach((q, i) => { if (!inn[i]) glideTo(i, TARGET.x + Math.sin(i * 2.1) * 0.85, TARGET.z + Math.cos(i * 2.1) * 0.85, 1.4); }); },
  };
  hub.stones = api;
  const glideTo = (i: number, x: number, z: number, sec: number): void => {
    const q = bodies[i]!, x0 = q.x, z0 = q.z, y = q.y;
    if (q.held) return;
    q.held = true;
    is.tasks.tween(sec, (k) => { q.x = x0 + (x - x0) * k; q.z = z0 + (z - z0) * k; q.y = y; hub.lake?.trace(6, q.x, q.z, 0xffffff); }, () => { q.held = false; q.vx = q.vz = 0; hub.lake?.lift(6); });
  };
  bodies.forEach((q, i) => {
    const t = is.interact.add({ id: 'stone' + i, x: q.x, y: q.y, z: q.z, size: 0.9, reach: 2.6, rank: 1.32, acts: {} });
    t.acts.truck = t.acts.unicorn = { icon: 'curling', can: () => !q.held && q.moving < 0.6 && !inn[i] && over <= 0, run: (w) => api.push(w, i) };
    things.push(t);
  });

  const slide = (q: Body, i: number, dt: number): void => {
    if (q.held) return;
    const e = Math.hypot((q.x - LAKE.x) / LAKE.rx, (q.z - LAKE.z) / LAKE.rz);
    if (q.grounded) {
      // The world brakes things that stand upright; on ice almost nothing does.
      const k = Math.exp((5.5 - 0.62) * dt), v = Math.hypot(q.vx, q.vz) * k, m = v > 6.5 ? 6.5 / v : 1;
      q.vx *= k * m;
      q.vz *= k * m;
    }
    if (e > 0.9) {
      const nx = (q.x - LAKE.x) / LAKE.rx ** 2, nz = (q.z - LAKE.z) / LAKE.rz ** 2, l = Math.hypot(nx, nz) || 1, out = (q.vx * nx + q.vz * nz) / l;
      if (out > 0) {
        q.vx -= (nx / l) * out * 1.6;
        q.vz -= (nz / l) * out * 1.6;
        if (out > 0.6) { is.sound.play('crunch', { x: q.x, z: q.z, gain: 0.5 }); is.fx.burst('dot', q.x, q.y, q.z, { n: 6, color: 0xffffff, size: 0.24, out: 1.5, up: 1.2, life: 0.5 }); }
      }
      if (e > 0.93) { q.x = LAKE.x + (q.x - LAKE.x) * (0.93 / e); q.z = LAKE.z + (q.z - LAKE.z) * (0.93 / e); }
    }
    if (q.moving > 0.5) { rest[i] = 0; if (i === 0 || q.moving > 1) hub.lake?.trace(6, q.x, q.z, 0xffffff); } else rest[i] = rest[i]! + dt;
    const now = q.moving < 0.35 && Math.hypot(q.x - TARGET.x, q.z - TARGET.z) < TARGET.r + 0.15;
    if (now !== inn[i]) {
      inn[i] = now;
      api.inside = (inn[0] ? 1 : 0) + (inn[1] ? 1 : 0) + (inn[2] ? 1 : 0);
      if (now) {
        is.sound.play('stone', { x: q.x, z: q.z, pitch: note(api.inside * 2 - 2) / 523.25 });
        is.fx.burst('ring', TARGET.x, LAKE.y + 0.08, TARGET.z, { n: 1, size: 1.3, life: 1.2, color: HUES[i]! });
        is.fx.burst('star', q.x, q.y + 0.6, q.z, { n: 7, color: [HUES[i]!, 0xffffff], size: 0.2, out: 1.6, up: 2.2, fall: 0.3, life: 0.9 });
        if (api.inside === 3 && over <= 0) win();
      }
    }
  };
  const win = (): void => {
    api.games++;
    over = 6;
    is.sound.play('chime', { x: TARGET.x, z: TARGET.z });
    hub.chicks?.cheer();
    cheerNear(is, TARGET.x, TARGET.z);
    for (let k = 0; k < 4; k++) is.tasks.after(k * 0.4, () => is.fx.burst(k % 2 ? 'star' : 'heart', TARGET.x, LAKE.y + 1, TARGET.z, { n: 9, color: HUES, size: 0.24, out: 3, up: 3, fall: 0.3, life: 1.3 }));
  };
  const back = (): void => { bodies.forEach((_, i) => { is.tasks.after(i * 0.5, () => glideTo(i, HOME[i]![0], HOME[i]![1], 2.2)); }); };

  return {
    id: 'stones',
    update(dt) {
      for (let k = 0; k < 2; k++) { const w = WHO[k]!; if (through[w] > 0) { through[w] -= dt; is.heroes[w].pusher.ghost = through[w] > 0; } }
      for (let i = 0; i < 3; i++) {
        const q = bodies[i]!, t = things[i]!;
        slide(q, i, dt);
        t.x = q.x;
        t.y = q.y;
        t.z = q.z;
      }
      if (over > 0 && (over -= dt) <= 0) back();
    },
    state: () => ({ inside: api.inside, games: api.games, slid: api.slid, stones: bodies.map((q) => [+q.x.toFixed(1), +q.z.toFixed(1), +clamp(q.moving, 0, 99).toFixed(2)]) }),
  };
};

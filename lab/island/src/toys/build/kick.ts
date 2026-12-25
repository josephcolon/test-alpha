/**
 * Balls ask to be kicked. The big button sends the nearest one flying: to the
 * rabbit who wishes for it, to the friend, or simply on ahead.
 */
import { WHO, other, type Who } from '../../core/types.ts';
import type { InstallToy } from '../../island.ts';
import type { Body } from '../../play/physics.ts';
import { friends } from '../../life/residents.ts';
import { addIcon } from '../../ui/icons.ts';
import { aboard } from './shared.ts';
addIcon('kick', '<path d="M4 52c10-2 17-7 22-15" stroke="#ffd86e" stroke-width="6" stroke-linecap="round" stroke-dasharray="1 10" fill="none"/><circle cx="41" cy="24" r="19" fill="#fff6e4"/><path d="M41 5c-10 7-10 31 0 38-21-1-24-32 0-38z" fill="#ff8a7a"/><path d="M41 5c10 7 10 31 0 38 21-1 24-32 0-38z" fill="#7cc8ee"/><ellipse cx="40" cy="58" rx="14" ry="3" fill="#8fdcb4"/>');
const NEAR = 2.7;
export const installKick: InstallToy = (is) => {
  const balls: Body[] = []; for (const id of ['ball0', 'ball1', 'ball2', 'sawball']) { const b = is.physics.find(id); if (b) balls.push(b); } let kicks = 0; let fly: Body | null = null, flyT = 0, fx = 0, fz = 0;
  /** The nearest ball in front: one behind or beside must not get between a child and the sand. */
  const find = (w: Who): Body | null => { const c = is.heroes[w], h = c.pos; let best: Body | null = null, bd = NEAR; for (let i = 0; i < balls.length; i++) { const b = balls[i]!; if (!b.on || b.held || b.y - h.y > 1.6) continue; const d = Math.hypot(b.x - h.x, b.z - h.z); if (d < bd && ((b.x - h.x) * c.fx + (b.z - h.z) * c.fz) > d * 0.35) { bd = d; best = b; } } return best; };
  const run = (w: Who): void => {
    const b = find(w), h = is.heroes[w]; if (!b) return; kicks++; const wish = is.wishes.list.find((k) => k.id === 'ball' && !k.granted), rabbit = friends[0], f = is.heroes[other(w)].pos; let tx = b.x + h.fx * 6, tz = b.z + h.fz * 6;
    if (wish && rabbit && Math.hypot(rabbit.x - b.x, rabbit.z - b.z) < 26) { tx = rabbit.x; tz = rabbit.z; } else { const d = Math.hypot(f.x - b.x, f.z - b.z); if (d > 3.5 && d < 13) { tx = f.x; tz = f.z; } }
    const dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz) || 1, sure = wish !== undefined && tx === rabbit?.x, reach = Math.min(d, 26), air = 0.75 + Math.min(reach, 15) * 0.045 + Math.max(0, reach - 15) * 0.02, go = sure ? Math.max(0.5, reach - 1.1) : Math.min(d, 15) * 0.86; h.heading = Math.atan2(dx, dz); h.jolt(w === 'truck' ? 2.4 : -2.2, 0, 1); if (w === 'unicorn') h.hop(2.6);
    b.vx = ((dx / d) * go) / air; b.vz = ((dz / d) * go) / air; b.vy = (is.physics.pull * air) / 2; b.y += 0.12; fly = sure ? b : null; flyT = air; fx = b.x + (dx / d) * go; fz = b.z + (dz / d) * go; is.sound.play('boop', { x: b.x, z: b.z, pitch: 1.2 }); is.sound.play('whoosh', { x: b.x, z: b.z, gain: 0.5, pitch: 1.3 }); is.fx.burst('star', b.x, b.y, b.z, { n: 9, color: [0xffe28a, 0xffffff, 0xff9fc4], size: 0.18, out: 2.2, up: 2.4, fall: 0.3, life: 0.8 }); is.fx.burst('ring', b.x, b.y - b.r + 0.1, b.z, { n: 1, size: 1, life: 0.7 });
  };
  for (const w of WHO) is.interact.addVerb({ id: 'kick', who: w, rank: 1.04, icon: 'kick', can: () => !aboard[w] && !is.heroes[w].air && find(w) !== null, run });
  return { id: 'kick',
    // A ball meant for the rabbit finds its way there, over bushes and past heroes, and lands softly.
    update(dt) { if (!fly) return; const b = fly; if (b.held || !b.on) { fly = null; return; } flyT -= dt; if (flyT > 0.05) { b.vx = (fx - b.x) / flyT; b.vz = (fz - b.z) / flyT; } else { b.vx *= 0.25; b.vz *= 0.25; fly = null; } }, state: () => ({ kicks }) };
};

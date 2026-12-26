/** What the world answers when the heroes roll, trot, wade, jump and bump: dust, prints, rings, splashes, sounds. */
import { Vector3 } from 'three';
import { clamp } from '../core/math.ts';
import type { Who } from '../core/types.ts';
import type { Island } from '../island.ts';
import type { Echo } from '../play/character.ts';
import type { Rig } from '../play/models.ts';
import { STUFF } from '../world/land.ts';
import { SandField } from '../world/sand.ts';

const FOAM = [0xffffff, 0xcdf3fa] as const;
/** Deep stuff gives way again after this many units. */
const FURROW = 0.42;

/** `is` is asked late: the heroes are made before the island object is complete. */
export function makeEcho(is: () => Island, rigs: Record<Who, Rig>): Echo {
  const wadeT: Record<Who, number> = { truck: 0, unicorn: 0 }, slope = { x: 0, z: 0 }, pipe = new Vector3();
  const lastX: Record<Who, number> = { truck: 0, unicorn: 0 }, lastZ: Record<Who, number> = { truck: 0, unicorn: 0 };

  /** Dust has the colour of what lies there. */
  const dust = (x: number, z: number, surface: string): number =>
    surface === 'grass' ? is().look.dust : SandField.inside(x, z) ? STUFF.dust : is().look.shore.flat;

  /** Snow and other deep stuff is pushed aside, so whoever drives leaves a path. */
  const furrow = (who: Who, x: number, z: number, fx: number, fz: number): void => {
    const s = is().sand, deep = STUFF.plough ?? 0;
    if (!deep || Math.hypot(x - lastX[who], z - lastZ[who]) < FURROW || !s.diggable(x, z)) return;
    lastX[who] = x;
    lastZ[who] = z;
    const wide = who === 'truck' ? 1.15 : 0.7, v = s.dig(x, z, wide, 0.17 * deep);
    for (let e = -1; e <= 1; e += 2) s.pour(x + fz * wide * 1.35 * e, z - fx * wide * 1.35 * e, 0.7, v * 0.42);
    is().save.touch();
  };

  return {
    step(c, x, z, side) {
      const { ground, tracks, fx, sound } = is(), y = ground.height(x, z, c.pos.y + 0.3);
      if (c.depth > 0.05) return;
      if (c.surface === 'sand' || c.surface === 'path') {
        ground.slope(x, z, y + 0.3, slope);
        const l = 1 / Math.hypot(slope.x, 1, slope.z);
        tracks.stamp(c.who === 'truck' ? 'tyre' : 'hoof', x, y + 0.02, z, c.heading, -slope.x * l, l, -slope.z * l);
      }
      if (c.surface === 'sand' && SandField.inside(x, z)) furrow(c.who, c.pos.x + c.fx * 0.6, c.pos.z + c.fz * 0.6, c.fx, c.fz);
      if (side > 0 && c.speed > 4 && c.surface !== 'wood') fx.burst('dot', x, y + 0.12, z, { n: 1, color: dust(x, z, c.surface), size: 0.2, out: 0.5, up: 0.8, fall: 0.1, life: 0.5 });
      if (c.who === 'unicorn') sound.play(c.surface === 'wood' ? 'hoof' : 'pad', { gain: clamp(c.speed / 6, 0.2, 1), pitch: side > 0 ? 1 : 1.12, x, z });
      else if (c.surface === 'wood' && side > 0) sound.play('hoof', { gain: 0.5, pitch: 0.7, x, z });
    },
    wade(c, dt) {
      const { ripples, physics, fx } = is(), s = c.speed, k = wadeT[c.who] + dt * (0.4 + s);
      wadeT[c.who] = k;
      if (s > 0.6) {
        const push = Math.min(1, s / 4);
        ripples.poke(c.pos.x + c.fx * 1.2, c.pos.z + c.fz * 1.2, 0.03 * push, 1.0);
        ripples.poke(c.pos.x - c.fx * 0.9, c.pos.z - c.fz * 0.9, -0.028 * push, 1.0);
      }
      if (k <= 0.75) return;
      wadeT[c.who] = 0;
      const y = physics.water(c.pos.x, c.pos.z) + 0.05;
      if (s <= 1.2) return;
      for (const e of [-1, 1]) fx.burst('drop', c.pos.x + c.fx * 0.9 + c.fz * e * 0.85, y, c.pos.z + c.fz * 0.9 - c.fx * e * 0.85, { n: 2, color: [0xffffff, 0xd6f6fb], size: 0.1, out: 1.2, up: 1.3 + s * 0.28, fall: 0.8, life: 0.55 });
      fx.burst('ring', c.pos.x - c.fx * 0.8, y, c.pos.z - c.fz * 0.8, { n: 1, size: 0.75, life: 1.1 });
    },
    splash(c, f) {
      const { ripples, physics, fx, sound, events } = is(), y = physics.water(c.pos.x, c.pos.z) + 0.05;
      fx.burst('drop', c.pos.x + c.fx, y, c.pos.z + c.fz, { n: 14, color: FOAM, size: 0.15, out: 2 + f * 0.25, up: 3 + f * 0.3, fall: 0.9, life: 0.8, spread: 0.8 });
      fx.burst('ring', c.pos.x, y, c.pos.z, { n: 1, size: 1.3, life: 1.2 });
      ripples.poke(c.pos.x, c.pos.z, -0.16, 1.5);
      sound.play('splash', { x: c.pos.x, z: c.pos.z, gain: clamp(f / 4, 0.4, 1) });
      events.emit('splash', { x: c.pos.x, z: c.pos.z, force: f });
    },
    land(c, f) {
      if (c.depth >= 0.1) return;
      const { fx, sound } = is();
      fx.burst('dot', c.pos.x, c.pos.y + 0.15, c.pos.z, { n: Math.round(4 + f), color: dust(c.pos.x, c.pos.z, c.surface), size: 0.26, out: 2.4, up: 0.8, fall: 0.1, life: 0.55, spread: 0.8 });
      sound.play('boop', { pitch: 0.75, gain: clamp(f / 6, 0.2, 0.8), x: c.pos.x, z: c.pos.z });
    },
    puff(c, big) {
      const a = rigs.truck.slots.pipe!.getWorldPosition(pipe);
      is().fx.burst('dot', a.x, a.y, a.z, { n: big ? 3 : 1, color: 0xffffff, size: big ? 0.3 : 0.2, out: 0.5, up: 1.3, fall: -0.02, life: 1.1, spread: 0.1 });
      if (big) c.jolt(-0.5);
    },
    leap(c) {
      const { fx, sound } = is();
      sound.play('whoosh', { x: c.pos.x, z: c.pos.z, gain: 0.5, pitch: 1.5 });
      fx.burst('star', c.pos.x, c.pos.y + 0.4, c.pos.z, { n: 5, color: [0xffe28a, 0xffb9d6, 0xb9e4ff], size: 0.14, out: 1.2, up: 1.6, fall: 0.3, life: 0.8 });
    },
    wave(c, dx, dz) {
      const { ripples, physics, fx, sound, scenery } = is(), x = c.pos.x + dx * 1.7, z = c.pos.z + dz * 1.7, y = physics.water(x, z) + 0.1;
      ripples.poke(x + dx, z + dz, 0.3, 2.2);
      for (let k = -1; k <= 1; k++) fx.burst('drop', x - dz * k * 0.9, y, z + dx * k * 0.9, { n: 5, color: [0xffffff, 0xcdf3fa, 0xa9e6f2], size: 0.17, out: 1.3, up: 3.8, fall: 0.8, life: 0.9, spread: 0.6 });
      fx.burst('ring', x, y, z, { n: 1, size: 1.8, life: 1.2 });
      sound.play('splash', { x, z, gain: 0.7, pitch: 0.9 });
      scenery.greet(x + dx * 4, z + dz * 4);
    },
    bump(c, id, f) {
      is().events.emit('bump', { who: c.who, id, force: f });
    },
  };
}

/**
 * The warm spring. Drive in and splash: steam rises, colour comes off wheels and hooves and stays in
 * the water, so that the pool can be mixed like paint. A snowball that rolls in fizzes, and a big one
 * wakes the geyser, which lifts whoever sits in the pool.
 */
import { CircleGeometry, Color, Mesh, MeshStandardMaterial } from 'three';
import { clamp01, damp } from '../../core/math.ts';
import { WHO, type Who } from '../../core/types.ts';
import type { InstallToy } from '../../island.ts';
import { fixed } from '../../render/bake.ts';
import { toyMat } from '../../render/toy.ts';
import { aboard, ink, inView } from '../../toys/build/shared.ts';
import { addIcon } from '../../ui/icons.ts';
import { hubOf, whole } from './hub.ts';
import { SPRING } from './land.ts';
import { springStones } from './models.ts';

addIcon('bath', '<path d="M6 34h52c0 14-10 22-26 22S6 48 6 34z" fill="#8fe0dc"/><ellipse cx="32" cy="34" rx="26" ry="8" fill="#c5f4ef"/><path d="M20 24c-5-5 5-8 0-14M32 22c-5-5 5-8 0-14M44 24c-5-5 5-8 0-14" stroke="#ffb9d6" stroke-width="5" fill="none" stroke-linecap="round"/>');

export interface Spring {
  /** Seconds each hero has sat in the warm water. */
  bathed: Record<Who, number>;
  /** Colours washed into the pool, geysers woken. */
  washed: number;
  geysers: number;
  hex: number;
  in(w: Who): boolean;
  /** A snowball melts in the pool. */
  fizz(x: number, z: number, r: number, hex: number): void;
  splash(w: Who): void;
}

const CLEAR = 0x8fe3de;

export const installSpring: InstallToy = (is) => {
  const hub = hubOf(is), { x: X, z: Z, r: R, y: Y } = SPRING, mat = new MeshStandardMaterial({ color: CLEAR, roughness: 0.25, transparent: true, opacity: 0.78, emissive: CLEAR, emissiveIntensity: 0.12 }), water = new Mesh(new CircleGeometry(R + 0.35, 36), mat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(X, Y, Z);
  water.name = 'spring';
  is.scene.add(water, fixed(springStones((x, z) => is.ground.land(x, z)).mesh(toyMat, false)));
  // Stones all round, but for the way in at the front.
  for (let i = 0; i < 11; i++) { const a = 0.95 + (i / 10) * (Math.PI * 2 - 1.9); is.ground.addCollider({ id: 'springstone', x: X + Math.sin(a) * 3.05, z: Z + Math.cos(a) * 3.05, r: 0.5, top: 1.2 }); }
  const glow = is.fx.addLight(X, Y + 0.12, Z, 4.4, CLEAR, true, 0.75);

  const target = new Color(), now = new Color(), white = new Color(CLEAR), other = new Color();
  let steam = 0, geyser = 0, slosh: Record<Who, number> = { truck: 0, unicorn: 0 }, was: Record<Who, boolean> = { truck: false, unicorn: false };
  const api: Spring = {
    bathed: { truck: 0, unicorn: 0 }, washed: 0, geysers: 0, hex: whole(is.save.get('pool', CLEAR), 0, 0xffffff) || CLEAR,
    in(w) { const h = is.heroes[w]; return !aboard[w] && Math.hypot(h.pos.x - X, h.pos.z - Z) < R - 0.1; },
    fizz(x, z, r, hex) {
      is.fx.burst('dot', x, Y + 0.2, z, { n: 24, color: [0xffffff, 0xe8fbfa], size: 0.3, out: 1.8, up: 2.2, fall: 0.1, life: 1.4 });
      if (hex) tint(hex);
      if (r > 0.7) { geyser = 1.7; api.geysers++; is.sound.play('whoosh', { x: X, z: Z, pitch: 0.8 }); is.folk.friends.forEach((f) => { if (Math.hypot(f.x - X, f.z - Z) < 10) f.joy(2); }); }
    },
    splash(w) {
      const h = is.heroes[w];
      h.hop(4.4);
      is.sound.play('splash', { x: h.pos.x, z: h.pos.z });
      is.fx.burst('drop', h.pos.x, Y + 0.2, h.pos.z, { n: 26, color: [now.getHex(), 0xffffff], size: 0.2, out: 3.4, up: 4.2, fall: 1, life: 1 });
      is.fx.burst('ring', h.pos.x, Y + 0.05, h.pos.z, { n: 1, size: 1.6, life: 1, color: 0xffffff });
    },
  };
  hub.spring = api;
  now.set(api.hex);

  /** Two colours in the water make a third, as in a paint pot. */
  function tint(hex: number): void {
    target.set(api.hex);
    if (api.hex === CLEAR) target.set(hex); else target.lerp(other.set(hex), 0.5);
    target.lerp(white, 0.12);
    api.hex = target.getHex();
    api.washed++;
    is.save.set('pool', api.hex);
    is.sound.play('squelch', { x: X, z: Z, pitch: 1.3 });
    is.fx.burst('drop', X, Y + 0.3, Z, { n: 18, color: hex, size: 0.2, out: 3, up: 2.6, fall: 0.8, life: 1 });
  }
  for (const w of WHO) is.interact.addVerb({ id: 'splash', who: w, rank: 1.3, icon: 'bath', can: () => api.in(w) && !is.heroes[w].air, run: () => api.splash(w) });

  const bathe = (w: Who, dt: number): void => {
    const h = is.heroes[w], wet = api.in(w);
    if (wet !== was[w]) {
      was[w] = wet;
      is.sound.play('splash', { x: h.pos.x, z: h.pos.z, gain: 0.6 });
      is.fx.burst('drop', h.pos.x, Y + 0.15, h.pos.z, { n: 12, color: [0xffffff, 0xc5f4ef], size: 0.16, out: 2, up: 2.4, fall: 0.9, life: 0.8 });
    }
    if (!wet) return;
    api.bathed[w] += dt;
    if (ink[w].left > 0) { tint(ink[w].hex); ink[w].left = 0; }
    if ((slosh[w] += h.speed * dt) > 1.1) { slosh[w] = 0; is.fx.burst('ring', h.pos.x, Y + 0.04, h.pos.z, { n: 1, size: 1, life: 0.9, color: 0xffffff }); is.sound.play('plip', { x: h.pos.x, z: h.pos.z, gain: 0.6 }); }
    if (api.bathed[w] % 2.4 < dt) is.fx.burst('heart', h.pos.x, h.pos.y + 2.4, h.pos.z, { n: 2, color: 0xffb9d6, size: 0.18, out: 0.6, up: 1.4, fall: 0.05, life: 1.2 });
  };
  const PUFF = { n: 1, color: 0xffffff, size: 0.42, out: 0.25, up: 0.85, fall: -0.02, life: 2.4 }, JET = { n: 5, color: [0xffffff, 0xd2f5f3], size: 0.36, out: 1.2, up: 8, fall: 1, life: 1.3 };
  return {
    id: 'spring',
    update(dt) {
      bathe('truck', dt);
      bathe('unicorn', dt);
      if (geyser > 0) {
        const old = geyser;
        geyser -= dt;
        is.fx.burst('drop', X, Y + 0.2, Z, JET);
        if (old > 1.5 && geyser <= 1.5) for (const w of WHO) if (api.in(w)) { is.heroes[w].hop(8.5); is.heroes[w].cheer(); }
        if (geyser <= 0) { is.sound.play('splash', { x: X, z: Z }); is.sound.play('sparkle', { x: X, z: Z }); }
      }
      if ((steam -= dt) < 0) { steam = is.reduced ? 1.2 : 0.42; if (inView(is, X, Z, 4)) is.fx.burst('dot', X + is.rng.range(-2, 2), Y + 0.2, Z + is.rng.range(-2, 2), PUFF); }
    },
    draw() {
      target.set(api.hex);
      now.r = damp(now.r, target.r, 2, 0.016);
      now.g = damp(now.g, target.g, 2, 0.016);
      now.b = damp(now.b, target.b, 2, 0.016);
      mat.color.copy(now);
      mat.emissive.copy(now);
      mat.emissiveIntensity = 0.1 + is.day.night * 0.5;
      water.position.y = Y + Math.sin(is.time * 1.3) * 0.02 + clamp01(geyser) * 0.05;
      is.fx.light(glow, X, Y + 0.15, Z, 4.6, now.getHex(), true, 0.75);
    },
    state: () => ({ bathed: { truck: +api.bathed.truck.toFixed(1), unicorn: +api.bathed.unicorn.toFixed(1) }, washed: api.washed, geysers: api.geysers, hex: api.hex.toString(16) }),
  };
};

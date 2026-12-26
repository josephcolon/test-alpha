/**
 * Any heap of sand turns into a castle under the unicorn's horn. She can also
 * paw up a heap herself. Dig it away and it slides softly back into sand.
 */
import { Color, Object3D } from 'three';
import { easeOutBack } from '../../core/math.ts';
import type { InstallToy } from '../../island.ts';
import { DYES, PAL } from '../../render/palette.ts';
import { Builder, instances, type Model } from '../../render/toy.ts';
import { SAND, STUFF, baseH, sampleBase } from '../../world/land.ts';
import { aboard, ink } from './shared.ts';
const MAX = 10, p = { x: 0, z: 0 }, o = new Object3D(), c = new Color();
function castle(): Model {
  const b = new Builder(), S = STUFF.kind === 'sand' ? 0xf4d596 : STUFF.color, D = STUFF.kind === 'sand' ? 0xe6bf7c : STUFF.deep, F = 'fixed' as const;
  b.tube(1.0, 1.25, 0.5, D, { at: [0, 0.05, 0], seg: 16, pat: F }).box(1.3, 0.6, 1.1, 0.1, S, { at: [0, 0.5, 0], pat: F });
  for (const [x, z, h] of [[-0.68, 0.5, 0.85], [0.68, 0.5, 0.85], [-0.68, -0.5, 0.85], [0.68, -0.5, 0.85], [0, -0.05, 1.35]] as const) {
    const r = h > 1 ? 0.36 : 0.27; b.tube(r * 0.9, r * 1.12, h, S, { at: [x, 0.2 + h / 2, z], seg: 10, pat: F }).tube(r * 1.08, r * 1.0, 0.13, D, { at: [x, 0.24 + h, z], seg: 10, pat: F });
    if (h > 1) b.tube(0.03, 0.03, 0.62, PAL.woodDark, { at: [x, 0.5 + h, z], seg: 5, pat: F }).box(0.4, 0.26, 0.05, 0.02, 0xffffff, { at: [x + 0.21, 0.67 + h, z] });
    else b.cone(r * 1.06, 0.34, 0xffffff, { at: [x, 0.46 + h, z], seg: 10 });
  }
  b.box(0.36, 0.5, 0.1, 0.05, 0xb98a52, { at: [0, 0.42, 0.56], pat: F }).ball(0.07, 0xffc7d9, { at: [-0.34, 0.62, 0.57], seg: 6, pat: F }).ball(0.07, 0xd6f1ff, { at: [0.34, 0.62, 0.57], seg: 6, pat: F });
  return b.build();
}
interface Fort { x: number; z: number; y: number; yaw: number; hex: number; t: number; shake: number; going: number }
export const installCastles: InstallToy = (is) => {
  const U = is.heroes.unicorn, S = is.sand, mesh = instances(castle(), MAX), list: Fort[] = []; mesh.castShadow = true; is.scene.add(mesh);
  const heap = (x: number, z: number): number => S.sample(S.h, x, z) - sampleBase(baseH, x, z);
  const near = (x: number, z: number, r: number): Fort | null => { for (const f of list) if (f.going <= 0 && Math.hypot(f.x - x, f.z - z) < r) return f; return null; };
  const inside = (x: number, z: number): boolean => x > SAND.x0 + 1 && x < SAND.x1 - 1 && z > SAND.z0 + 1 && z < SAND.z1 - 1 && S.sample(S.loose, x, z) > 0.6;
  const keep = (): void => is.save.set('castles', list.filter((f) => f.going <= 0).map((f) => [+f.x.toFixed(2), +f.z.toFixed(2), +f.yaw.toFixed(2), f.hex]));
  const put = (x: number, z: number, yaw: number, hex: number, t: number): void => { if (list.length >= MAX) list.shift(); list.push({ x, z, y: S.sample(S.h, x, z), yaw, hex, t, shake: 0, going: 0 }); };
  const old = is.save.get<unknown>('castles', []); if (Array.isArray(old)) for (const f of old.slice(0, MAX) as unknown[]) if (Array.isArray(f) && f.length === 4 && f.every((v) => Number.isFinite(v)) && inside(f[0] as number, f[1] as number)) put(f[0] as number, f[1] as number, f[2] as number, f[3] as number, 9);
  let made = 0;
  /** The highest heap just ahead of her, in `p`. */
  const seek = (): boolean => { let h = 0.12, x = 0, z = 0, ok = false; for (let d = 1.9; d < 3.6; d += 0.4) { U.ahead(d, p); const v = S.sample(S.h, p.x, p.z); if (v > h && inside(p.x, p.z) && heap(p.x, p.z) > 0.24) { h = v; x = p.x; z = p.z; ok = true; } } p.x = x; p.z = z; return ok; };
  is.interact.addVerb({
    id: 'castle', who: 'unicorn', rank: 1.05, icon: 'castle', can: () => !aboard.unicorn && seek() && near(p.x, p.z, 2.1) === null,
    run: () => {
      if (!seek()) return; let x = p.x, z = p.z, h = -9; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const a = p.x + i * 0.3, b = p.z + j * 0.3; if (inside(a, b) && S.sample(S.h, a, b) > h) { h = S.sample(S.h, a, b); x = a; z = b; } }
      put(x, z, Math.sin(U.heading) * 0.5, ink.unicorn.left > 0 ? ink.unicorn.hex : DYES[made++ % 6]!.hex, 0); U.hop(2.8); U.jolt(-2); keep();
      is.sound.play('sparkle', { x, z }); is.fx.burst('star', x, h + 0.8, z, { n: 14, color: [0xffe28a, 0xffffff, 0xff9fc4], size: 0.18, out: 2.2, up: 3, fall: 0.35, life: 1 }); is.fx.burst('dot', x, h + 0.2, z, { n: 10, color: STUFF.dust, size: 0.28, out: 2.2, up: 1, life: 0.6 }); is.events.emit('castle', { x, z, on: true });
    },
  });
  is.interact.addVerb({
    id: 'paw', who: 'unicorn', rank: 0.6, icon: 'paw', can: () => !aboard.unicorn && !U.air && (U.ahead(1.5, p), S.diggable(p.x, p.z) && inside(p.x, p.z)) && near(p.x, p.z, 2.2) === null,
    run: () => {
      U.hold(); let n = 0;
      const kick = (): void => { U.jolt(1.8, n % 2 ? 0.8 : -0.8, 0.6); U.ahead(1.3, p); const v = S.dig(p.x, p.z, 1.05, 0.26); is.sound.play('sand', { x: p.x, z: p.z, pitch: 1.2 }); is.fx.burst('dot', p.x, U.pos.y + 0.4, p.z, { n: 7, color: STUFF.dust, size: 0.2, out: 1.6, up: 2.6, life: 0.6 }); U.ahead(2.7, p); S.pour(p.x, p.z, 1.0, v); is.events.emit('sand', { x: p.x, z: p.z, volume: v }); if (++n < 3) is.tasks.after(0.2, kick); else is.tasks.after(0.15, () => U.release()); };
      kick();
    },
  });
  const bump = (h: typeof U): void => { for (const f of list) if (f.going <= 0 && f.shake <= 0 && Math.abs(h.speed) > 1 && Math.hypot(f.x - h.pos.x, f.z - h.pos.z) < 1.7) { f.shake = 1; is.sound.play('boop', { x: f.x, z: f.z, pitch: 1.3, gain: 0.5 }); } };
  return {
    id: 'castles',
    update(dt) {
      bump(is.heroes.truck); bump(U);
      for (let i = list.length - 1; i >= 0; i--) {
        const f = list[i]!; f.t += dt; if (f.shake > 0) f.shake = Math.max(0, f.shake - dt * 1.4); const g = S.sample(S.h, f.x, f.z);
        // The ground went from under it: back to sand, with a soft slide.
        if (f.going <= 0 && f.t > 1.2 && g < f.y - 0.42) { f.going = 0.001; is.sound.play('sand', { x: f.x, z: f.z, pitch: 0.8 }); is.fx.burst('dot', f.x, f.y + 0.4, f.z, { n: 14, color: STUFF.dust, size: 0.32, out: 1.6, up: 1.4, life: 0.8 }); is.events.emit('castle', { x: f.x, z: f.z, on: false }); keep(); }
        if (f.going > 0) { f.going += dt * 1.6; if (f.going >= 1) { list.splice(i, 1); S.pour(f.x, f.z, 1.1, 0.25); is.events.emit('sand', { x: f.x, z: f.z, volume: 0.25 }); } } else if (g > f.y) f.y = g;
      }
    },
    draw() {
      for (let i = 0; i < list.length; i++) { const f = list[i]!, up = easeOutBack(Math.min(1, f.t / 0.7)), w = Math.sin(f.shake * 18) * f.shake * 0.09, s = 1 - f.going; o.position.set(f.x, f.y - 0.16 - f.going * 0.4, f.z); o.rotation.set(w, f.yaw, w * 0.7); o.scale.set((2 - up) * 0.95, Math.max(0.02, up * s) * 0.95, (2 - up) * 0.95); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, c.setHex(f.hex)); }
      mesh.count = list.length; mesh.visible = list.length > 0; if (list.length) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true; }
    },
    state: () => ({ count: list.length }),
  };
};

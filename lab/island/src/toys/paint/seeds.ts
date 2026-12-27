/** A sack of seeds: touch it, and flowers come up wherever you ride, in the colour you carry. They stay. */
import type { Spot } from '../../isles/types.ts';
import type { InstallToy } from '../../island.ts';
import { DYES, PAL } from '../../render/palette.ts';
import { Builder, leafMat, toyMat, type Model } from '../../render/toy.ts';
import { WHO } from '../../core/types.ts';
import { Scatter } from '../../world/scatter.ts';
import { aboard, ink } from '../build/shared.ts';
const MAX = 84, HANDFUL = 14;
function tulip(): Model {
  const b = new Builder(), F = 'fixed' as const; b.tube(0.035, 0.045, 0.52, 0x62b86c, { at: [0, 0.26, 0], seg: 5, pat: F });
  for (const s of [-1, 1]) b.ball(0.2, 0x7fcf7a, { at: [s * 0.13, 0.2, 0], rot: [0, 0, -s * 0.7], scale: [0.32, 1, 0.55], seg: 5, rings: 3, pat: F });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; b.ball(0.17, 0xffffff, { at: [Math.cos(a) * 0.085, 0.66, Math.sin(a) * 0.085], rot: [Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22], scale: [0.72, 1.25, 0.72], seg: 6, rings: 3 }); } b.ball(0.09, 0xffe58a, { at: [0, 0.8, 0], seg: 6, rings: 3, pat: F }); return b.build();
}
/** A sack of tulip bulbs at `at`: whoever passes takes a handful and plants them on the way. */
export const installSeeds = (at: Spot): InstallToy => (is) => {
  const X = at.x, Z = at.z;
  const bed = new Scatter(tulip(), MAX, leafMat, false), list: [number, number, number][] = [], have = { truck: 0, unicorn: 0 }, gone = { truck: 0, unicorn: 0 }, touching = { truck: false, unicorn: false }; let side = 1; is.scene.add(bed.mesh); is.scenery.batches.push(bed); /* From far away fewer of them, like all small plants. */ is.scenery.small.push(bed);
  const grow = (x: number, z: number, hex: number, now: boolean): void => { if (bed.count >= MAX) return; const i = bed.add(x, is.ground.land(x, z) - 0.03, z, is.rng.range(0, 6), is.rng.range(0.95, 1.25), hex, now); if (!now) bed.wake(i); };
  const old = is.save.get<unknown>('seeds', []); if (Array.isArray(old)) for (const s of old.slice(0, MAX) as unknown[]) if (Array.isArray(s) && s.length === 3 && s.every((v) => Number.isFinite(v))) { list.push(s as [number, number, number]); grow(s[0] as number, s[1] as number, s[2] as number, true); }
  const y = is.ground.land(X, Z), sack = new Builder().lathe([[0, 0], [0.42, 0.02], [0.52, 0.22], [0.46, 0.55], [0.3, 0.72], [0.4, 0.86], [0.3, 0.86], [0.24, 0.74], [0, 0.72]], 0xe2bd8a, { seg: 14 }).ring(0.31, 0.045, PAL.coral, { at: [0, 0.71, 0], rot: [Math.PI / 2, 0, 0], seg: 14 }); [[0, 0.92, 0, 0xff8dbd], [0.2, 0.86, 0.08, 0xffc83d], [-0.18, 0.87, 0.06, 0x8fd2f5]].forEach((f) => { sack.ball(0.13, f[3]!, { at: [f[0]!, f[1]! + 0.1, f[2]!], scale: [1, 1.2, 1], seg: 7 }).tube(0.03, 0.03, 0.2, 0x62b86c, { at: [f[0]!, f[1]! - 0.06, f[2]!], seg: 5 }); }); sack.ball(0.12, 0xfff6e4, { at: [0, 0.36, 0.49], scale: [1, 1, 0.3], seg: 8 }).ball(0.07, 0xff8dbd, { at: [0, 0.36, 0.53], scale: [1, 1, 0.3], seg: 6 });
  const m = sack.mesh(toyMat, false); m.position.set(X, y, Z); is.scene.add(m); let wob = 0;
  const take = (w: 'truck' | 'unicorn'): void => { have[w] = HANDFUL; wob = 1; is.sound.play('rustle', { x: X, z: Z }); is.sound.play('pop', { x: X, z: Z, pitch: 1.3 }); is.fx.burst('petal', X, y + 1, Z, { n: 14, color: DYES.map((d) => d.hex), size: 0.15, out: 1.8, up: 3.2, fall: 0.3, life: 1.2 }); };
  const act = { icon: 'seeds', run: take }; is.interact.add({ id: 'seeds', x: X, y: y + 0.5, z: Z, size: 0.9, reach: 2.2, acts: { truck: act, unicorn: act } });
  is.ground.addCollider({ id: 'seeds', x: X, z: Z, r: 0.35, top: 0.9 });
  let look = 0; const free = (x: number, z: number): boolean => { for (let i = 0; i < bed.count; i++) if (Math.abs(bed.x[i]! - x) < 0.8 && Math.abs(bed.z[i]! - z) < 0.8) return false; return true; };
  return {
    id: 'seeds',
    update(dt) {
      bed.update(dt); if (wob > 0) { wob = Math.max(0, wob - dt * 1.5); const k = Math.sin(wob * 16) * wob * 0.14; m.scale.set(1 + k, 1 - k, 1 + k); } look += dt;
      for (let k = 0; k < 2; k++) {
        const w = WHO[k]!, h = is.heroes[w]; if (aboard[w] || h.carried) continue; const near = Math.hypot(h.pos.x - X, h.pos.z - Z) < 1.75; if (near && !touching[w] && have[w] < 5) take(w); touching[w] = near;
        if (have[w] <= 0 || h.air) continue; gone[w] += Math.abs(h.speed) * dt; if (gone[w] < 1.25 || h.surface !== 'grass') continue;
        side = -side; const x = h.pos.x - h.fx * 1.5 + h.fz * side * 0.55, z = h.pos.z - h.fz * 1.5 - h.fx * side * 0.55; if (is.ground.surface(x, z) !== 'grass' || !is.ground.open(x, z, h.pos.y, 0.1) || !free(x, z)) continue; gone[w] = 0; have[w]--;
        const hex = ink[w].left > 0 ? ink[w].hex : DYES[(list.length * 5 + 1) % 6]!.hex, gy = is.ground.land(x, z); is.fx.burst('dot', x, gy + 0.2, z, { n: 3, color: 0xc99a6b, size: 0.12, out: 0.6, up: 1.4, life: 0.5 });
        if (list.length < MAX) { list.push([+x.toFixed(2), +z.toFixed(2), hex]); is.save.set('seeds', list); is.tasks.after(0.55, () => { grow(x, z, hex, false); is.sound.play('pop', { x, z, pitch: 1.2 + (list.length % 5) * 0.12, gain: 0.45 }); is.fx.burst('petal', x, gy + 0.7, z, { n: 3, color: hex, size: 0.1, out: 0.8, up: 1.3, fall: 0.2, life: 0.9 }); is.events.emit('planted', { x, z }); }); }
        else is.fx.burst('petal', x, gy + 0.4, z, { n: 5, color: hex, size: 0.13, out: 0.9, up: 2, fall: 0.2, life: 1.1 });
      }
    },
    state: () => ({ planted: list.length, have: { ...have } }),
  };
};

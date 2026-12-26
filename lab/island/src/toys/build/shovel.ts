/**
 * The truck's shovel. Press: one scoop goes into the bed. Keep pressing: the
 * truck rolls on by itself and ploughs a trench with a ridge on both sides (a
 * finger still steers). Then tip it out behind, on sand, in the sea, anywhere.
 */
import { Color, type Mesh } from 'three';
import type { InstallToy } from '../../island.ts';
import { STUFF, baseH, sampleBase } from '../../world/land.ts';
import { SandField } from '../../world/sand.ts';
import { aboard } from './shared.ts';
const p = { x: 0, z: 0 };
const FULL = 2.1;
/** What lies in the bed has the colour of this isle's ground. */
function tintLoad(m: Mesh | undefined): void {
  const a = m?.geometry?.getAttribute('color'), c = new Color(STUFF.kind === 'sand' ? 0xf6dca8 : STUFF.color);
  if (a && STUFF.kind !== 'sand') { for (let i = 0; i < a.count; i++) a.setXYZ(i, c.r, c.g, c.b); a.needsUpdate = true; }
}
export const installShovel: InstallToy = (is) => {
  const T = is.heroes.truck, S = is.sand, crumb = STUFF.dust;
  tintLoad(T.part.load as Mesh);
  let load = 0, mode: 'rest' | 'bite' | 'plough' | 'lift' = 'rest', down = false, gone = 0, ploughed = 0;
  const show = (): void => { const m = T.part.load!; m.visible = load > 0.02; m.scale.setScalar(Math.min(1.12, 0.42 + load * 0.4)); };
  const dust = (x: number, z: number, n: number, up: number): void => is.fx.burst('dot', x, is.ground.height(x, z) + 0.3, z, { n, color: crumb, size: 0.24, out: 1.8, up, life: 0.6 });
  const sandy = (x: number, z: number): boolean => S.diggable(x, z) || (SandField.inside(x, z) && S.sample(S.loose, x, z) > 0.5);
  /** Bring the scoop up over the cab and let the sand slide into the bed. */
  const lift = (): void => {
    mode = 'lift'; T.hold(); const s = T.part.scoop!, from = s.rotation.x;
    is.tasks.tween(0.42, (k) => { s.rotation.x = from + (-1.8 - from) * k; }, () => { show(); T.jolt(0, 0, 1.6); is.sound.play('boop', { x: T.pos.x, z: T.pos.z, pitch: 0.8, gain: 0.5 }); is.tasks.tween(0.32, (k) => { s.rotation.x = -1.8 * (1 - k); }, () => { mode = 'rest'; T.release(); }); });
  };
  is.interact.addVerb({
    id: 'scoop', who: 'truck', rank: 1, icon: 'scoop', can: () => !aboard.truck && load <= 0 && (T.ahead(2.1, p), S.diggable(p.x, p.z)),
    run: () => {
      if (mode !== 'rest') return; mode = 'bite'; down = true; T.hold(); T.jolt(2.2); const s = T.part.scoop!;
      is.tasks.tween(0.24, (k) => { s.rotation.x = 0.55 * k; }, () => {
        T.ahead(2.1, p); const v = S.dig(p.x, p.z, 1.45, 0.62); load = Math.min(FULL, v); is.events.emit('sand', { x: p.x, z: p.z, volume: -v }); is.sound.play('sand', { x: p.x, z: p.z }); dust(p.x, p.z, 12, 2.4);
        // Still pressed? Then on we roll.
        is.tasks.after(0.22, () => { T.release(); if (down) { mode = 'plough'; gone = 0; } else lift(); });
      });
    },
    held: (_w, dt) => {
      if (mode !== 'plough') return;
      if (!is.input.touching('truck')) T.steer(T.fx, T.fz, 0.5);
      T.limit = Math.min(T.limit, 0.4); gone += Math.abs(T.speed) * dt; if (gone < 0.32) return; gone = 0; T.ahead(1.95, p); if (!S.diggable(p.x, p.z)) return;
      // Deep enough for the sea to follow, wherever the beach is not too high.
      const v = S.dig(p.x, p.z, 1.12, Math.max(0.34, Math.min(0.8, S.sample(S.h, p.x, p.z) + 0.42))); ploughed += v; const keep = Math.min(v * 0.25, FULL - load); load += keep;
      for (let e = -1; e <= 1; e += 2) S.pour(p.x + T.fz * 1.5 * e, p.z - T.fx * 1.5 * e, 0.8, (v - keep) / 2);
      show(); is.events.emit('sand', { x: p.x, z: p.z, volume: -v }); is.sound.play('sand', { x: p.x, z: p.z, gain: 0.55, pitch: 0.9 }); dust(p.x + T.fz * 0.9, p.z - T.fx * 0.9, 2, 1.4); dust(p.x - T.fz * 0.9, p.z + T.fx * 0.9, 2, 1.4); T.jolt(0.25);
    },
    end: () => { down = false; if (mode === 'plough') lift(); },
  });
  /** Where a load lands: behind, or behind and to one side when a hole or a channel is there. Nobody fills in their own digging by accident. */
  const behind = (): boolean => { for (let i = 0; i < 5; i++) { const a = T.heading + Math.PI + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.55; p.x = T.pos.x + Math.sin(a) * 2.6; p.z = T.pos.z + Math.cos(a) * 2.6; if (!sandy(p.x, p.z)) continue; if (S.sample(S.h, p.x, p.z) > sampleBase(baseH, p.x, p.z) - 0.18) return true; } T.ahead(-2.6, p); return sandy(p.x, p.z); };
  const tip = (): void => {
    if (mode !== 'rest') return; mode = 'lift'; T.hold(); const b = T.part.bed!;
    is.tasks.tween(0.55, (k) => { b.rotation.x = -0.95 * k; }, () => {
      behind(); const v = load, x = p.x, z = p.z, on = sandy(x, z), wet = is.ground.depth(x, z, T.pos.y) > 0.1; load = 0; show();
      is.sound.play(wet ? 'splash' : 'sand', { x, z }); dust(x, z, 14, 1.4);
      if (wet) { is.ripples.poke(x, z, -0.16, 1.4); is.fx.burst('drop', x, 0.2, z, { n: 12, color: [0xffffff, 0xcdf3fa], size: 0.14, out: 2, up: 3.4, fall: 0.9, life: 0.8 }); is.fx.burst('ring', x, 0.1, z, { n: 1, size: 1.4, life: 1.2 }); }
      let done = 0;
      is.tasks.tween(0.5, (k) => { if (on) S.pour(x, z, 1.35, v * (k - done)); else if (!wet) is.dye.dab(x, z, 1.3, crumb, 0.2); done = k; }, () => {
        if (on) is.events.emit('sand', { x, z, volume: v }); is.tasks.tween(0.45, (k) => { b.rotation.x = -0.95 * (1 - k); }, () => { mode = 'rest'; T.release(); });
      });
    });
  };
  is.interact.addVerb({ id: 'tip', who: 'truck', rank: 1, icon: 'tip', can: () => !aboard.truck && load > 0 && mode === 'rest' && behind(), run: tip });
  is.interact.addVerb({ id: 'tipAway', who: 'truck', rank: 0.4, icon: 'tip', can: () => !aboard.truck && load > 0 && mode === 'rest' && !T.air, run: tip });

  // A jump off a ramp of sand (or anything else) leaves stars behind.
  let jumps = 0; const flown = { truck: 0, unicorn: 0 }, top = { truck: 0, unicorn: 0 };
  return {
    id: 'shovel',
    update(dt) {
      for (let i = 0; i < 2; i++) {
        const w = i ? 'unicorn' : 'truck', h = is.heroes[w]; if (aboard[w] || h.carried) { flown[w] = 0; continue; }
        if (h.air) { const was = flown[w]; flown[w] += dt; top[w] = Math.max(top[w], h.pos.y); if (h.speed > 3.5 && ((flown[w] * 14) | 0) !== ((was * 14) | 0) && flown[w] > 0.12) is.fx.burst('star', h.pos.x, h.pos.y + 0.5, h.pos.z, { n: 1, color: w === 'truck' ? 0xffd86e : 0xff9fc4, size: 0.18, out: 0.4, up: 0.4, fall: 0.1, life: 0.7 }); }
        else { if (flown[w] > 0.34 && h.speed > 3.5 && top[w] > h.pos.y + 0.3) { jumps++; is.fx.burst('star', h.pos.x, h.pos.y + 0.6, h.pos.z, { n: 9, color: [0xffd86e, 0xffffff, 0xff9fc4], size: 0.2, out: 2.8, up: 2, fall: 0.4, life: 0.9 }); is.sound.play('chime', { x: h.pos.x, z: h.pos.z, gain: 0.5, pitch: 1.2 }); } flown[w] = 0; top[w] = h.pos.y; }
      }
    },
    state: () => ({ load, mode, ploughed, jumps }),
  };
};

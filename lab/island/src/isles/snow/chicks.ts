/**
 * Five penguin chicks. At home they stand about in a huddle on the shore; now and then they throw
 * themselves on their bellies and shoot across the ice, one after the other. When somebody skates
 * past they waddle after them in a line, and they never tell anybody that they will.
 */
import { InstancedMesh, Object3D } from 'three';
import { damp, easeInOut, turn } from '../../core/math.ts';
import { WHO } from '../../core/types.ts';
import type { InstallToy } from '../../island.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, instances, toyMat } from '../../render/toy.ts';
import { aboard, inView } from '../../toys/build/shared.ts';
import { hubOf } from './hub.ts';
import { LAKE } from './land.ts';

export interface Chicks {
  cheer(): void;
  slide(): void;
  /** Seconds they have walked behind a skater. */
  parade: number;
}
const N = 5, HOME = [[12.6, -5.6], [13.7, -5.2], [14.7, -5.7], [13.1, -6.6], [14.3, -6.8]] as const;
const TRAIL = 160, GAP = 0.2;

export const installChicks: InstallToy = (is) => {
  const hub = hubOf(is), b = new Builder(), dark = 0x7c86a8, light = 0xffffff;
  b.lathe([[0, 0.02], [0.3, 0.05], [0.42, 0.34], [0.36, 0.7], [0, 0.86]], dark, { seg: 11 }).ball(0.34, light, { at: [0, 0.4, 0.12], scale: [0.95, 1.1, 0.9], seg: 10, rings: 7 });
  b.ball(0.35, dark, { at: [0, 0.98, 0], scale: [1.05, 0.95, 1], seg: 12, rings: 8 });
  for (const s of [-1, 1]) b.ball(0.2, light, { at: [s * 0.13, 0.98, 0.18], scale: [0.9, 1, 0.8], seg: 9, rings: 6 }).eye(0.075, [s * 0.15, 1.03, 0.33], { rot: [0, s * 0.3, 0] }).ball(0.2, dark, { at: [s * 0.4, 0.46, 0], scale: [0.35, 1.2, 0.75], rot: [0, 0, s * 0.3], seg: 7, rings: 5 }).ball(0.12, PAL.orange, { at: [s * 0.14, 0.04, 0.16], scale: [1, 0.4, 1.4], seg: 7, rings: 4 });
  b.cone(0.09, 0.2, PAL.orange, { at: [0, 0.93, 0.42], rot: [Math.PI / 2, 0, 0], seg: 6 });
  const mesh: InstancedMesh = instances(b.build(), N, toyMat, false), o = new Object3D();
  mesh.name = 'chicks';
  is.scene.add(mesh);
  o.rotation.order = 'YXZ';
  const stands: Object3D[] = [], C = HOME.map((at, i) => ({ x: at[0] as number, z: at[1] as number, y: 0, yaw: 0, lie: 0, hop: 0, spin: 0, step: i }));
  for (let i = 0; i < N; i++) { const s = new Object3D(); is.props.stand(s, [0, 0.5, 0], [0.38, 0.5, 0.38]); stands.push(s); }

  // Where the skater was, a point every GAP units.
  const tx = new Float32Array(TRAIL), tz = new Float32Array(TRAIL);
  let head = 0, len = 0, mode: 'home' | 'slide' | 'follow' | 'walk' = 'home', t = 0, wait = 9, leader = 0, lost = 0;
  const api: Chicks = {
    parade: 0,
    cheer() { for (const c of C) c.hop = 3; is.sound.play('peep', { x: C[0]!.x, z: C[0]!.z }); },
    slide() { if (mode === 'home') { mode = 'slide'; t = 0; is.sound.play('peep', { x: C[0]!.x, z: C[0]!.z }); } },
  };
  hub.chicks = api;
  is.sound.define('peep', (k, when, g) => { for (let i = 0; i < 3; i++) k.tone(when + i * 0.11, (1250 + i * 120) * g.pitch, 0.08, 0.045 * g.gain, 'triangle', (1500 + i * 120) * g.pitch); });
  is.events.on('hello', (e) => { if (Math.hypot(e.x - C[0]!.x, e.z - C[0]!.z) < 14) is.tasks.after(0.6, api.cheer); });
  // The first thing one sees on this isle, just after the title.
  let greeted = false;
  // Somebody has just come off the ferry: look what we can do.
  is.events.on('landing', (e) => { if (!e.on) { wait = 14; mode = 'home'; api.slide(); } });

  /** The slide: a big bow over the ice and back to the shore, on their bellies. */
  const PATH = [[13.6, -5], [10.4, -1.6], [11.6, 2.6], [16.4, 4.4], [19.2, 2.4], [18.6, -2], [14.4, -4.4]] as const, LONG = 7;
  const pathAt = (k: number, axis: 0 | 1): number => {
    const f = Math.max(0, Math.min(0.9999, k)) * (PATH.length - 1), i = f | 0, u = f - i, p = (n: number): number => PATH[Math.max(0, Math.min(PATH.length - 1, n))]![axis];
    return 0.5 * (2 * p(i) + (p(i + 1) - p(i - 1)) * u + (2 * p(i - 1) - 5 * p(i) + 4 * p(i + 1) - p(i + 2)) * u * u + (3 * p(i) - p(i - 1) - 3 * p(i + 1) + p(i + 2)) * u * u * u);
  };
  const move = (i: number, x: number, z: number, rate: number, dt: number): number => {
    const c = C[i]!, x0 = c.x, z0 = c.z;
    c.x = damp(c.x, x, rate, dt);
    c.z = damp(c.z, z, rate, dt);
    const d = Math.hypot(c.x - x0, c.z - z0);
    if (d > 0.004) c.yaw += turn(c.yaw, Math.atan2(c.x - x0, c.z - z0)) * Math.min(1, dt * 9);
    c.step += d * 7;
    return d / dt;
  };

  const watch = (dt: number): void => {
    // Whoever skates and is led by a finger leads the line.
    for (let k = 0; k < 2; k++) {
      const w = WHO[k]!, h = is.heroes[w];
      if (aboard[w] || h.idle > 2 || h.speed < 2 || !hub.lake?.on(h.pos.x, h.pos.z)) continue;
      if (mode === 'follow' && k !== leader) continue;
      const last = (head - 1 + TRAIL) % TRAIL;
      if (len && Math.hypot(tx[last]! - h.pos.x, tz[last]! - h.pos.z) < GAP) { lost = 0; return; }
      tx[head] = h.pos.x;
      tz[head] = h.pos.z;
      head = (head + 1) % TRAIL;
      len = Math.min(TRAIL, len + 1);
      lost = 0;
      leader = k;
      if (mode === 'home' && len > 34) { mode = 'follow'; is.sound.play('peep', { x: C[0]!.x, z: C[0]!.z }); }
      return;
    }
    lost += dt;
    if (lost > 2.5) { len = 0; if (mode === 'follow') { mode = 'walk'; t = 0; } }
  };

  return {
    id: 'chicks',
    update(dt) {
      watch(dt);
      if (!greeted && is.party.on) { greeted = true; mode = 'home'; is.tasks.after(1.6, api.slide); }
      if (mode === 'home') {
        wait -= dt;
        if (wait < 0 && !is.reduced && is.day.night < 0.5) { wait = is.rng.range(16, 26); api.slide(); }
      } else t += dt;
      if (mode === 'follow') api.parade += dt;
      for (let i = 0; i < N; i++) {
        const c = C[i]!, home = HOME[i]!;
        let lie = 0;
        if (mode === 'slide') {
          const k = (t - i * 0.42) / LONG;
          if (k > 0 && k < 1) { move(i, pathAt(easeInOut(k), 0), pathAt(easeInOut(k), 1), 14, dt); lie = 1; if (((t * 9) | 0) % 5 === i) is.fx.burst('dot', c.x, c.y + 0.1, c.z, { n: 1, color: 0xffffff, size: 0.16, out: 0.7, up: 0.7, life: 0.4 }); } else move(i, home[0], home[1], 2.2, dt);
        } else if (mode === 'follow') {
          const back = Math.min(len - 1, Math.round((2 + i * 1.05) / GAP)), n = (head - 1 - back + TRAIL * 2) % TRAIL;
          move(i, tx[n]!, tz[n]!, 5, dt);
        } else {
          const v = move(i, home[0], home[1], 1.4, dt);
          if (v < 0.15) { const p = is.heroes[is.party.lead].pos, d = Math.hypot(p.x - c.x, p.z - c.z); if (d < 9) c.yaw += turn(c.yaw, Math.atan2(p.x - c.x, p.z - c.z)) * Math.min(1, dt * 2); }
        }
        c.lie = damp(c.lie, lie, 6, dt);
        c.y = is.ground.height(c.x, c.z);
        // Big wheels: hop aside.
        for (let k = 0; k < 2; k++) { const h = is.heroes[WHO[k]!].pos, dx = c.x - h.x, dz = c.z - h.z, d = Math.hypot(dx, dz); if (d < 1.7 && d > 0.01 && Math.abs(h.y - c.y) < 1.5) { c.x += (dx / d) * (1.7 - d); c.z += (dz / d) * (1.7 - d); if (c.hop <= 0) c.hop = 1; } }
        if (c.hop > 0) { c.spin += dt * 2.6; if (c.spin >= 1) { c.spin = 0; c.hop--; } }
      }
      if (mode === 'slide' && t > LONG + N * 0.42 + 0.6) mode = 'home';
      if (mode === 'walk' && t > 5) mode = 'home';
    },
    draw() {
      const see = inView(is, C[0]!.x, C[0]!.z, 6) || inView(is, LAKE.x, LAKE.z, 8);
      mesh.visible = see;
      for (let i = 0; i < N; i++) {
        const c = C[i]!, s = stands[i]!;
        s.visible = see;
        s.position.set(c.x, c.y, c.z);
        if (!see) continue;
        o.position.set(c.x, c.y + c.lie * 0.34 + Math.sin(c.spin * Math.PI) * 0.5, c.z);
        o.rotation.set(c.lie * 1.45, c.yaw, Math.sin(c.step) * 0.16 * (1 - c.lie));
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
      }
      mesh.count = N;
      mesh.instanceMatrix.needsUpdate = true;
    },
    state: () => ({ mode, parade: +api.parade.toFixed(1), at: C.map((c) => [+c.x.toFixed(1), +c.z.toFixed(1)]) }),
  };
};

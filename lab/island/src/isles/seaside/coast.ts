/**
 * Something to find on the far shores: five singing shells on the north beach,
 * and a small whale off the west coast that answers whoever calls.
 */
import { stayPut } from '../../render/bake.ts';
import { Color, Mesh, Object3D } from 'three';
import { WHO } from '../../core/types.ts';
import type { InstallToy } from '../../island.ts';
import type { Act } from '../../play/interact.ts';
import { Builder, instances, toyMat } from '../../render/toy.ts';
import { aboard, inView } from '../../toys/build/shared.ts';
import { addIcon } from '../../ui/icons.ts';
declare module '../../core/events.ts' {
  interface IslandEvents {
    /** A shell sang because somebody touched it; the whale answers a call. */
    shell: { i: number };
    whale: { on: boolean };
  }
}
export const SHELLS = [[-15.4, -19.6], [-11.9, -20.5], [-8.3, -21.0], [-4.7, -21.0], [-1.9, -20.75]] as const, TINTS = [0xffa9a0, 0xffcf8a, 0xa9e3b8, 0xa6d8f7, 0xcdb6fa] as const, PITCH = [1, 1.122, 1.26, 1.498, 1.682] as const;
/** Where the whale swims its slow round. */
export const WX = -38.9, WZ = 12.6;
const HEAR = 24, o = new Object3D(), c = new Color(), SPRAY = [0xffffff, 0xcdf3fa, 0xffc3da, 0xffe59a, 0xc9f0c0] as const;
addIcon('song', '<path d="M8 44c0-20 12-34 28-34 13 0 20 9 20 19 0 14-12 25-28 25-9 0-20-2-20-10z" fill="#ffc9b8"/><path d="M36 10c-9 6-12 16-8 28M36 10c2 10 0 19-8 28M36 10c10 8 9 20-8 28" stroke="#ff9f8a" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M47 53V38l11-3v14" stroke="#8a6fd0" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="44" cy="54" r="5" fill="#8a6fd0"/><circle cx="55" cy="50" r="5" fill="#8a6fd0"/>');
addIcon('whale', '<path d="M6 40c0-14 12-20 26-20 12 0 18 7 20 14 2-4 1-9-2-12 4-1 7 1 8 4 2-3 4-4 6-3 0 10-5 28-22 32-16 4-36 0-36-15z" fill="#8fb8ee"/><path d="M10 46c10 6 22 6 32 1-4 6-9 8-16 8s-13-3-16-9z" fill="#f3f8ff"/><circle cx="18" cy="37" r="3.200" fill="#4a4060"/><path d="M26 17c0-7-4-9-9-9M26 17c0-7 4-9 9-9" stroke="#7cd0f0" stroke-width="4" fill="none" stroke-linecap="round"/>');
export const installCoast: InstallToy = (is) => {
  // ---- Five shells, five notes ----
  const b = new Builder(); b.ball(0.5, 0xffffff, { at: [0, 0.4, 0], scale: [1.05, 0.9, 1], seg: 9, rings: 5 }).ball(0.38, 0xffeee6, { at: [0.3, 0.68, 0], scale: [1, 0.95, 0.95], seg: 8, rings: 5 }).ball(0.27, 0xffffff, { at: [0.55, 0.92, 0], seg: 7, rings: 4 }).ball(0.17, 0xffeee6, { at: [0.74, 1.12, 0], seg: 6, rings: 4 }).cone(0.1, 0.28, 0xffffff, { at: [0.87, 1.27, 0], rot: [0, 0, -0.8], seg: 7 }).ring(0.33, 0.1, 0xffffff, { at: [-0.28, 0.38, 0.28], rot: [0, -0.6, 0], seg: 10 }).ball(0.3, 0xd8879a, { at: [-0.25, 0.38, 0.26], scale: [0.95, 1, 0.3], rot: [0, -0.6, 0], seg: 8, rings: 5 });
  const mesh = instances(b.build(), 5, undefined, false); mesh.name = 'shells'; mesh.count = 5; stayPut(mesh, -8.5, 0.8, -20.4, 9); is.scene.add(mesh);
  const ys = SHELLS.map(([x, z]) => is.ground.height(x, z)), ring = [0, 0, 0, 0, 0], last = [-99, -99, -99, -99, -99], was = [false, false, false, false, false]; let rung = 0, songs = 0, cool = 0;
  is.sound.define('shell', (k, t, g) => { k.bell(t, 523.25 * g.pitch, 0.11 * g.gain, 1.7); k.bell(t + 0.09, 1046.5 * g.pitch, 0.04 * g.gain, 1.5); });
  const sing = (i: number, soft = false): void => {
    const [x, z] = SHELLS[i]!, y = ys[i]!; ring[i] = 1; if (!soft) is.events.emit('shell', { i }); is.sound.play('shell', { x, z, pitch: PITCH[i]!, gain: soft ? 0.6 : 1 }); is.fx.burst('ring', x, y + 0.15, z, { n: 1, size: 1.6, life: 1.1, color: TINTS[i]! }); is.fx.burst('star', x + 0.4, y + 1.4, z, { n: soft ? 3 : 7, color: [TINTS[i]!, 0xffffff], size: 0.2, out: 1.2, up: 2.6, fall: 0.2, life: 1.2 }); if (soft) return; rung++; last[i] = is.time;
    // All five within a while, in any order: they sing it together.
    for (let k = 0; k < 5; k++) if (is.time - last[k]! > 40) return; if (cool > 0) return; cool = 14; songs++; for (let k = 0; k < 5; k++) last[k] = -99;
    [0, 2, 1, 3, 2, 4, 3, 4].forEach((n, k) => is.tasks.after(0.9 + k * 0.28, () => sing(n, true))); is.tasks.after(1.2, () => { for (const w of WHO) if (Math.hypot(is.heroes[w].pos.x + 8, is.heroes[w].pos.z + 20) < 12) is.heroes[w].cheer(); is.scenery.greet(-8, -21); });
  };
  SHELLS.forEach(([x, z], i) => { mesh.setColorAt(i, c.set(TINTS[i]!)); is.ground.addCollider({ id: 'shell' + i, x, z, r: 0.5, top: 0.8, onBump: () => sing(i) }); const act: Act = { icon: 'song', run: (w) => { is.heroes[w].jolt(1.2); sing(i); } }; is.interact.add({ id: 'shell' + i, x, y: ys[i]! + 0.7, z, size: 0.9, reach: 2.7, rank: 0.8, acts: { truck: act, unicorn: act } }); });

  // ---- The whale ----
  const B = 0x8fb8ee, W = 0xf6faff, wb = new Builder(); wb.ball(1.5, B, { at: [0, 0, 0], scale: [0.92, 0.74, 1.25], seg: 22, rings: 14 }).ball(1.36, W, { at: [0, -0.3, 0.16], scale: [0.94, 0.62, 1.24], seg: 18, rings: 10 }).cone(0.62, 1.7, B, { at: [0, 0.1, -2.05], rot: [-1.3, 0, 0], seg: 12 }).tube(0.13, 0.17, 0.1, 0x7aa3dc, { at: [0, 1.09, 0.1], seg: 9 });
  for (const s of [-1, 1]) wb.ball(0.17, 0x4a4060, { at: [s * 1.08, 0.24, 1.04], scale: [0.6, 1, 0.9], seg: 10 }).ball(0.055, 0xffffff, { at: [s * 1.16, 0.32, 1.12], seg: 6 }).ball(0.2, 0xffb3b8, { at: [s * 0.98, -0.1, 1.24], scale: [0.6, 0.6, 0.8], seg: 8 }).ball(0.5, 0x7ea9e4, { at: [s * 1.42, -0.32, 0.1], scale: [1.2, 0.28, 0.7], rot: [0, s * 0.5, -s * 0.5], seg: 10 }).ball(0.5, B, { at: [s * 0.42, 0.62, -2.95], scale: [1.15, 0.26, 0.72], rot: [0.3, s * 0.45, s * 0.25], seg: 10 });
  const whale = new Mesh(wb.build().geometry, toyMat); whale.name = 'whale'; whale.receiveShadow = true; whale.visible = false; is.scene.add(whale);
  let up = 0, call = 0, spout = 0, wild = 0, turn = 0, shy = 6, wx = WX, wz = WZ;
  is.sound.define('whale', (k, t, g) => { k.tone(t, 294 * g.pitch, 0.7, 0.09 * g.gain, 'sine', 440 * g.pitch); k.tone(t + 0.6, 440 * g.pitch, 0.8, 0.08 * g.gain, 'sine', 330 * g.pitch); k.tone(t + 0.1, 588 * g.pitch, 0.6, 0.025 * g.gain, 'triangle', 880 * g.pitch); });
  const answer = (): void => { is.events.emit('whale', { on: true }); if (call > 0) return; call = 4.2; wild++; is.tasks.after(0.5, () => { is.sound.play('whale', { x: wx, z: wz }); spout = 1.5; is.ripples.poke(wx, wz, -0.16, 2.2); }); };
  is.events.on('hello', (e) => { if (Math.hypot(e.x - WX, e.z - WZ) < HEAR) answer(); });
  const wave: Act = { icon: 'whale', can: (w) => !aboard[w] && call <= 0, run: (w) => { const h = is.heroes[w]; h.gaze(wx, wz, 3); h.hop(3); is.sound.play(w === 'truck' ? 'honk' : 'whinny', { x: h.pos.x, z: h.pos.z }); if (Math.hypot(h.pos.x - wx, h.pos.z - wz) > 5) is.camera.glance((wx + h.pos.x) / 2, (wz + h.pos.z) / 2, 2.4); answer(); } }, seen = is.interact.add({ id: 'whale', x: WX, y: 0.6, z: WZ, size: 2, reach: 15, rank: 0.75, acts: { truck: wave, unicorn: wave } });
  // From a boat it is a hello like any other.
  return {
    id: 'coast',
    update(dt) {
      if (cool > 0) cool -= dt;
      for (let i = 0; i < 5; i++) {
        if (ring[i]! > 0) ring[i] = Math.max(0, ring[i]! - dt * 0.8); const [x, z] = SHELLS[i]!; let n = false;
        for (let k = 0; k < 2; k++) { const h = is.heroes[WHO[k]!]; if (!h.carried && Math.hypot(h.pos.x - x, h.pos.z - z) < 1.95) n = true; } if (n && !was[i]) sing(i); was[i] = n;
      }
      const calm = is.reduced ? 0.5 : 1; turn += dt * 0.13 * calm; if (call > 0) call -= dt; shy -= dt;
      wx = WX + Math.cos(turn) * 1.3; wz = WZ + Math.sin(turn) * 2.2; const near = Math.min(Math.hypot(is.heroes.truck.pos.x - wx, is.heroes.truck.pos.z - wz), Math.hypot(is.heroes.unicorn.pos.x - wx, is.heroes.unicorn.pos.z - wz));
      // Mostly just a back in the water; it comes up for company, and high when somebody calls.
      const goal = call > 0 ? 0.75 : near < 15 ? 0.12 : -0.5; up += (goal - up) * Math.min(1, dt * 2.2); seen.x = wx; seen.z = wz;
      if (near < 13 && shy < 0 && call <= 0) { shy = 16; spout = 0.5; is.sound.play('splash', { x: wx, z: wz, gain: 0.4 }); }
      if (spout > 0) { spout -= dt; const e = up + 1.15; if (((spout * 22) | 0) !== (((spout + dt) * 22) | 0)) is.fx.burst('drop', wx + Math.sin(whale.rotation.y) * 0.1, is.physics.water(wx, wz) + e, wz + Math.cos(whale.rotation.y) * 0.1, { n: 3, color: SPRAY, size: 0.17, out: 1.5, up: 6.4, fall: 0.95, life: 1.3, spread: 0.1 }); }
    },
    draw() {
      if (inView(is, -8.3, -20.5, 9)) { mesh.visible = true; for (let i = 0; i < 5; i++) { const [x, z] = SHELLS[i]!, r = ring[i]!, w = Math.sin(r * 22) * r * 0.16; o.position.set(x, ys[i]! - 0.06, z); o.rotation.set(w * 0.5, 0.35 - i * 0.18, w); const q = 1.05 + Math.sin(r * 14) * r * 0.09; o.scale.set(q, 2.1 - q, q); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); } mesh.instanceMatrix.needsUpdate = true; } else mesh.visible = false;
      whale.visible = inView(is, WX, WZ, 4); if (whale.visible) { const y = is.physics.water(wx, wz); whale.position.set(wx, y + up, wz); const h = is.heroes[is.party.lead].pos, a = Math.atan2(h.x - wx, h.z - wz); let d = a - whale.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); whale.rotation.y += d * 0.02; whale.rotation.x = -0.12 - Math.max(0, up) * 0.35 + Math.sin(is.time * 1.1) * 0.05; whale.rotation.z = Math.sin(is.time * 0.8) * 0.05; }
    },
    state: () => ({ rung, songs, wild }),
  };
};

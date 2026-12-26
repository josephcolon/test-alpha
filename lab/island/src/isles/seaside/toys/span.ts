/**
 * The hop-up bridge. Its missing boards bob in the water beside it, and leap
 * into place just ahead of whoever comes along. The floor itself is whole from
 * the first second, so nobody can ever be stopped here, whatever is on show.
 * The eight big bolts are a treat: wheels and hooves give them a turn in
 * passing, the big button spins them home. Nothing here holds a hero still.
 */
import { stayPut } from '../../../render/bake.ts';
import { BoxGeometry, Group, InstancedMesh, Object3D } from 'three';
import { easeInOut } from '../../../core/math.ts';
import type { Who } from '../../../core/types.ts';
import type { InstallToy } from '../../../island.ts';
import type { Thing } from '../../../play/interact.ts';
import { PAL } from '../../../render/palette.ts';
import { Builder, instances } from '../../../render/toy.ts';
import { PLACES } from '../land.ts';
import { aboard, inView } from '../../../toys/build/shared.ts';
/** Boards that are missing at first, how far ahead one hears somebody coming, and how long its leap takes (s). */
const N = 17, FIRST = 3, LAST = 13, HEAR = 6.2, LEAP = 0.42, o = new Object3D(), at = { x: 0, y: 0, z: 0, yaw: 0, roll: 0 };
interface Bolt { side: number; turn: number; goal: number; done: boolean; thing: Thing; near: boolean }
export const installSpan: InstallToy = (is) => {
  const a = PLACES.bridgeWest, b = PLACES.bridgeEast, ya = is.ground.land(a.x, a.z) + 0.04, yb = is.ground.land(b.x, b.z) + 0.04, wide = b.x - a.x;
  is.ground.addDeck({ id: 'bridge', ax: a.x, az: a.z, bx: b.x, bz: b.z, ya, yb, half: 1.4, step: 1.5, on: true }); const root = new Group(); is.scene.add(root);
  const posts = new Builder(); for (let i = 0; i <= 4; i++) for (const s of [-1, 1]) { const k = 0.06 + (i / 4) * 0.88, x = a.x + wide * k; posts.tube(0.16, 0.19, 3.8, PAL.woodDark, { at: [x, ya - 1.25, a.z + s * 1.42], seg: 7 }).ball(0.2, PAL.cream, { at: [x, ya + 0.66, a.z + s * 1.42], seg: 8 }); } root.add(posts.mesh(undefined, false));
  const boards: InstancedMesh = instances(new Builder().add(new BoxGeometry(0.53, 0.17, 2.7), PAL.wood).build(), N); boards.castShadow = false; is.scene.add(boards); boards.count = N; stayPut(boards, (a.x + b.x) / 2, ya, a.z, wide / 2 + 3);
  const nuts = instances(new Builder().tube(0.25, 0.29, 0.2, 0xd8d3ea, { at: [0, 0, 0], seg: 6 }).ball(0.17, 0xffc94d, { at: [0, 0.1, 0], scale: [1, 0.6, 1], seg: 8 }).tube(0.09, 0.09, 0.5, 0xb9b3cc, { at: [0, -0.3, 0], seg: 6 }).build(), 8, undefined, false); is.scene.add(nuts); nuts.count = 0; stayPut(nuts, (a.x + b.x) / 2, ya, a.z, wide / 2 + 3);
  const xOf = (i: number): number => a.x + (wide * (i + 0.5)) / N, yOf = (x: number): number => ya + ((yb - ya) * (x - a.x)) / wide;
  const num = (k: string, top: number): number => { const v = is.save.get<unknown>(k, 0); return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= top ? v : 0; };
  /** 0 floating, up to 1 in the air, 1 in place. */
  const up = new Float32Array(N), go = new Uint8Array(N), dip = new Float32Array(N), sag = new Float32Array(N), was = num('boards', 2 ** N - 1); let laid = 0;
  for (let i = 0; i < N; i++) if (i < FIRST || i > LAST || was & (1 << i)) { up[i] = 1; go[i] = 1; laid++; }
  is.sound.define('ratchet', (k, t, g) => { for (let i = 0; i < 3; i++) k.tone(t + i * 0.035, (900 + i * 90) * g.pitch, 0.03, 0.05 * g.gain, 'triangle', 700 * g.pitch); });
  /** Where a loose board floats: a few on each side, clear of the posts. */
  const lie = (i: number): void => { const s = i % 2 ? 1 : -1, w = is.time * 1.3 + i * 1.7; at.x = xOf(i) + Math.sin(i * 2.3) * 0.5; at.z = a.z + s * (3.1 + ((i * 7) % 5) * 0.42); at.y = is.physics.water(at.x, at.z) + 0.02 + Math.sin(w) * 0.03; at.yaw = i * 1.1 + Math.sin(w * 0.4) * 0.2; at.roll = Math.sin(w) * 0.08; };
  const leap = (i: number): void => { go[i] = 1; up[i] = 0.0001; lie(i); is.sound.play('whoosh', { x: at.x, z: at.z, gain: 0.35, pitch: 1.2 + i * 0.03 }); is.ripples.poke(at.x, at.z, -0.1, 1.2); is.fx.burst('drop', at.x, 0.2, at.z, { n: 6, color: [0xffffff, 0xcdf3fa], size: 0.13, out: 1.6, up: 2.8, fall: 0.9, life: 0.6 }); };
  const landed = (i: number): void => {
    up[i] = 1; dip[i] = 1.6; laid++; const x = xOf(i); is.sound.play('knock', { x, z: a.z, pitch: 0.7 + (i - FIRST) * 0.05 }); is.fx.burst('star', x, yOf(x) + 0.3, a.z, { n: 3, color: [0xffe28a, 0xffffff], size: 0.16, out: 1.6, up: 1.8, life: 0.6 });
    let m = 0; for (let k = 0; k < N; k++) if (up[k]! >= 1) m |= 1 << k; is.save.set('boards', m); is.events.emit('bridge:piece', { n: laid - (N - (LAST - FIRST + 1)) }); if (laid === N) is.sound.play('chime', { x: a.x + wide / 2, z: a.z });
  };

  // ---- Bolts: only ever a treat ----
  const bolts: Bolt[] = [], tight = num('bolts', 255); let party = tight === 255;
  const act = (q: () => Bolt) => ({ icon: 'bolt', can: (w: Who): boolean => !q().done && q().goal < 1 && !aboard[w], run: (w: Who): void => { const u = q(), h = is.heroes[w]; u.goal = 1; h.jolt(0.9, u.side * 0.35, 0.5); is.sound.play('ratchet', { x: u.thing.x, z: u.thing.z }); } });
  for (let n = 0; n < 4; n++) for (const side of [-1, 1]) {
    const i = bolts.length, x = a.x + wide * (0.17 + n * 0.22), done = (tight & (1 << i)) !== 0, u: Bolt = { side, turn: done ? 1 : 0, goal: done ? 1 : 0, done, near: false, thing: is.interact.add({ id: 'bolt' + i, x, y: yOf(x) + 0.2, z: a.z + side * 0.95, size: 0.8, reach: 2, rank: 1.6, on: !done, acts: {} }) }; bolts.push(u); const f = act(() => u); u.thing.acts.truck = f; u.thing.acts.unicorn = f;
  }
  const home = (u: Bolt): void => {
    u.done = true; u.turn = 1; u.thing.on = false; is.sound.play('knock', { x: u.thing.x, z: u.thing.z, pitch: 1.3 }); is.fx.burst('star', u.thing.x, u.thing.y + 0.4, u.thing.z, { n: 9, color: [0xffe28a, 0xffffff], size: 0.18, out: 2.2, up: 2.4, life: 0.8 }); const c = Math.round(((u.thing.x - a.x) / wide) * N - 0.5); dip[c] = 1.4;
    let m = 0; bolts.forEach((q, k) => { if (q.done) m |= 1 << k; }); is.save.set('bolts', m); if (m !== 255 || party) return; party = true;
    is.heroes.truck.cheer(); is.heroes.unicorn.cheer(); is.sound.play('chime', { x: u.thing.x, z: a.z, pitch: 1.2 }); for (let i = 0; i < 6; i++) is.tasks.after(i * 0.16, () => is.fx.burst(i % 2 ? 'heart' : 'star', a.x + (wide * (i + 0.5)) / 6, ya + 1, a.z, { n: 6, color: [0xffd86e, 0xff9fc4, 0x8fd2f5], size: 0.22, out: 1.6, up: 3.4, fall: 0.3, life: 1.2 })); is.events.emit('bridge:mended', { again: false });
  };
  return {
    id: 'span',
    update(dt) {
      const U = is.heroes.unicorn, T = is.heroes.truck;
      if (laid < N) for (let k = 0; k < 2; k++) { const h = k ? U : T; if (aboard[h.who] || Math.abs(h.pos.z - a.z) > 4.5 || h.pos.x < a.x - HEAR || h.pos.x > b.x + HEAR) continue; for (let i = FIRST; i <= LAST; i++) if (!go[i] && Math.abs(xOf(i) - h.pos.x) < HEAR) leap(i); }
      for (let i = FIRST; i <= LAST; i++) if (go[i] && up[i]! < 1) { up[i] = up[i]! + dt / LEAP; if (up[i]! >= 1) landed(i); }
      for (let n = 0; n < 8; n++) {
        const u = bolts[n]!; if (u.done) continue; let near = false; for (let k = 0; k < 2; k++) { const h = k ? U : T; if (!h.air && Math.abs(h.pos.x - u.thing.x) < 0.9 && Math.abs(h.pos.z - a.z) < 1.5 && Math.abs(h.pos.y - u.thing.y) < 0.8) near = true; }
        // Rolling past gives it a turn.
        if (near && !u.near && u.goal < 1) { u.goal = Math.min(1, u.goal + 0.34); is.sound.play('ratchet', { x: u.thing.x, z: u.thing.z, pitch: 0.8 + u.goal * 0.5, gain: 0.7 }); is.fx.burst('star', u.thing.x, u.thing.y + 0.5, u.thing.z, { n: 2, color: 0xffe28a, size: 0.13, out: 1.4, up: 1.8, life: 0.5 }); } u.near = near;
        if (u.turn < u.goal) { u.turn = Math.min(u.goal, u.turn + dt * 1.7); if (u.turn >= 0.999) home(u); }
      }
      // Boards give a little under feet and wheels.
      for (let i = 0; i < N; i++) {
        let g = 0; if (up[i]! >= 1) for (let k = 0; k < 2; k++) { const h = k ? U : T; if (!h.air && Math.abs(h.pos.z - a.z) < 1.4 && Math.abs(h.pos.y - ya) < 0.8) { const d = Math.abs(h.pos.x - xOf(i)); if (d < 1.5) g = Math.max(g, (1 - d / 1.5) * 0.06 * (k ? 0.7 : 1)); } }
        if (dip[i]! > 0) dip[i] = Math.max(0, dip[i]! - dt * 1.7); sag[i] = sag[i]! + (-g + Math.sin(dip[i]! * 14) * dip[i]! * 0.07 - sag[i]!) * Math.min(1, dt * 16);
      }
    },
    draw() {
      const see = inView(is, (a.x + b.x) / 2, a.z, wide / 2); root.visible = boards.visible = see; if (!see) { nuts.visible = false; return; }
      for (let i = 0; i < N; i++) {
        const x = xOf(i), y = yOf(x) - 0.08 + sag[i]!, q = i % 2 ? 0.03 : -0.02; if (up[i]! >= 1) { o.position.set(x, y, a.z); o.rotation.set(0, q, 0); }
        else { lie(i); const k = easeInOut(up[i]!); o.position.set(at.x + (x - at.x) * k, at.y + (y - at.y) * k + Math.sin(k * Math.PI) * 1.9, at.z + (a.z - at.z) * k); o.rotation.set(at.roll * (1 - k) + Math.sin(k * Math.PI) * 0.7, at.yaw % Math.PI * (1 - k) + q * k, 0); }
        o.scale.setScalar(1); o.updateMatrix(); boards.setMatrixAt(i, o.matrix);
      } boards.instanceMatrix.needsUpdate = true;
      let w = 0; for (let i = 0; i < 8; i++) { const u = bolts[i]!; if (up[Math.min(N - 1, Math.floor(((u.thing.x - a.x) / wide) * N))]! < 1) continue; o.position.set(u.thing.x, yOf(u.thing.x) + 0.1 + (1 - u.turn) * 0.42, a.z + u.side * 0.95); o.rotation.set(0, u.turn * 14, 0); o.scale.setScalar(u.done ? 0.9 : 1.15 + Math.sin(is.time * 4) * 0.05); o.updateMatrix(); nuts.setMatrixAt(w++, o.matrix); } nuts.count = w; nuts.visible = w > 0; if (w) nuts.instanceMatrix.needsUpdate = true;
    },
    state: () => ({ whole: laid === N, laid, mended: bolts.every((u) => u.done), bolts: bolts.map((u) => +u.turn.toFixed(2)) }),
  };
};

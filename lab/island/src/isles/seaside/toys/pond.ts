/**
 * Three ducklings paddle in a small pond on the beach; their mother calls from
 * the sea. Dig a channel and the water, and the ducklings, really go through.
 */
import type { InstallToy } from '../../../island.ts';
import { wishesIn } from '../../../life/wishes.ts';
import { SAND, SX, SZ } from '../../../world/land.ts';
/** Middle of the pond. The sea begins about three steps further south. */
export const POND = { x: -11.4, z: 11.6 } as const;
/** Shared with the residents: how many ducklings have reached the open sea. */
export const ducks = { open: false, free: 0, all: 3, x: -10.4, y: 0, z: 18.6, hop: 0, /** Seconds they still hurry, because a child has called them. */ called: 0, /** A child calls: they all quack and hop; and where the way is open, one of them leaps out to sea. */ call: (): void => {} };
const N = SX * SZ, WET = 0.07;
export const installPond: InstallToy = (is) => {
  const S = is.sand, way = new Int16Array(N).fill(-1), queue = new Int32Array(N), R = SX * Math.round((21 - SAND.z0) / SAND.cell);
  if (is.save.get<unknown>('sand', null) === null) {
    for (let k = 0; k < 3; k++) { S.dig(POND.x - 0.5, POND.z, 1.9, 0.36); S.dig(POND.x + 0.6, POND.z + 0.1, 1.9, 0.36); }
    for (let i = 0; i < 90; i++) S.update(1 / 60);
    for (let n = 0; n < N; n++) S.w[n] = Math.max(S.w[n]!, -S.h[n]!); S.waterDirty = true;
  }
  /** Steps through water from every cell to the open sea; -1 where there is no way. */
  const flood = (): void => {
    way.fill(-1); let a = 0, b = 0; for (let i = 0; i < SX; i++) { way[R + i] = 0; queue[b++] = R + i; }
    while (a < b) { const n = queue[a++]!, i = n % SX, d = way[n]! + 1; for (let k = 0; k < 4; k++) { if ((k === 0 && i === 0) || (k === 1 && i === SX - 1)) continue; const m = k === 0 ? n - 1 : k === 1 ? n + 1 : k === 2 ? n - SX : n + SX; if (m < 0 || m >= N || way[m] !== -1 || S.w[m]! < WET) continue; way[m] = d; queue[b++] = m; } }
  };
  const cell = (x: number, z: number): number => { const i = Math.round((x - SAND.x0) / SAND.cell), j = Math.round((z - SAND.z0) / SAND.cell); return i < 0 || j < 0 || i >= SX || j >= SZ ? -1 : j * SX + i; };
  // A new visit begins as if nobody had ever been here.
  Object.assign(ducks, { open: false, free: 0, x: -10.4, y: 0, z: 18.6, hop: 0, called: 0 });
  const mother = is.physics.find('duck0')!, home = wishesIn(is.save).includes('ducks');
  const kids = [0, 1, 2].map((i) => is.props.spawn('duck', { id: 'duckling' + i, x: home ? ducks.x + i : POND.x - 0.7 + i * 0.7, z: home ? ducks.z + 1 : POND.z + (i % 2) * 0.5, y: 0, scale: 0.62, bounce: 0.2 }));
  const slow = [0, 0, 0], tries = [0, 0, 0], out = kids.map(() => home); let look = 0, busy = 14, t = 0; is.events.on('sand', () => { busy = 14; });
  for (const b of [mother, ...kids]) { b.onBump = () => is.sound.play('quack', { x: b.x, z: b.z, pitch: b === mother ? 0.8 : 1.5 }); }
  is.sound.define('quack', (k, at, g) => { for (let i = 0; i < 2; i++) k.tone(at + i * 0.13, 520 * g.pitch, 0.09, 0.06 * g.gain, 'triangle', 380 * g.pitch); });
  ducks.call = () => {
    let leaps = was; ducks.called = 7; is.sound.play('quack', { x: POND.x, z: POND.z, pitch: 1.5 });
    kids.forEach((b, i) => {
      is.fx.burst('heart', b.x, b.y + 0.6, b.z, { n: 3, color: 0xff9fc4, size: 0.24, up: 1.8, out: 0.7, fall: 0.1, life: 1 }); is.ripples.poke(b.x, b.z, -0.08, 1);
      if (out[i] || !leaps) { b.vy = 3.4; return; }
      leaps = false; b.vy = 7.5; b.vx = (ducks.x - b.x) * 0.6; b.vz = 18.4 - b.z; flying[i] = 1;
    });
  };
  const flying = [0, 0, 0];
  const open = (): boolean => { const n = cell(POND.x, POND.z); return n >= 0 && way[n]! >= 0; }; let was = false; flood(); was = open();
  return {
    id: 'pond',
    update(dt) {
      t += dt; look -= dt; busy -= dt; ducks.called -= dt; if (look <= 0 && busy > 0) { look = 0.4; flood(); const now = open(); if (now && !was) { is.sound.play('chime', { x: POND.x, z: POND.z }); is.fx.burst('drop', POND.x, 0.3, POND.z + 1, { n: 16, color: [0xffffff, 0xcdf3fa], size: 0.15, out: 2, up: 3.2, fall: 0.8, life: 0.9 }); is.ripples.poke(POND.x, POND.z, -0.15, 1.6); mother.vy += 2.4; is.sound.play('quack', { x: mother.x, z: mother.z, pitch: 0.8 }); } was = ducks.open = now; }
      // The mother swims a slow round in the bay.
      const a = t * 0.16, mx = -10.6 + Math.cos(a) * 2.6, mz = 18.7 + Math.sin(a) * 1.0; push(mother, mx, mz, 0.9, dt); ducks.x = mother.x; ducks.y = mother.y + 0.9; ducks.z = mother.z;
      let free = 0;
      for (let i = 0; i < 3; i++) {
        const b = kids[i]!; if (flying[i]! > 0) { flying[i] = flying[i]! - dt; continue; } if (out[i]) { free++; const bx = mother.x - Math.sin(mother.yaw + (i - 1) * 0.55) * (1.5 + (i % 2) * 0.7), bz = mother.z - Math.cos(mother.yaw + (i - 1) * 0.55) * (1.5 + (i % 2) * 0.7); if (Math.hypot(b.x - bx, b.z - bz) > 0.4) push(b, bx, Math.max(bz, b.z < 17 ? 18 : 0), 1.7, dt); continue; }
        const n = cell(b.x, b.z), d = n < 0 ? 0 : way[n]!;
        if (d === 0 || b.z > 17.2) { out[i] = true; is.sound.play('quack', { x: b.x, z: b.z, pitch: 1.6 }); is.fx.burst('heart', b.x, b.y + 0.6, b.z, { n: 3, color: 0xff9fc4, size: 0.18, up: 1.6, out: 0.6, fall: 0.1, life: 1 }); continue; }
        if (!b.wet) { // Out on the sand: waddle back into the water.
          if (b.grounded) { push(b, POND.x, b.z > 14.2 ? 18.5 : POND.z, 1.5, dt); if (((t * 3 + i) | 0) !== (((t - dt) * 3 + i) | 0)) b.vy = 1.5; } continue;
        }
        if (d > 0 && n > SX && n < N - SX) { let best = d, m = n; for (let step = 0; step < 5 && m > SX && m < N - SX; step++) { const c = m; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const q = way[c + y * SX + x]!; if (q >= 0 && q < best) { best = q; m = c + y * SX + x; } } } push(b, SAND.x0 + (m % SX) * SAND.cell, SAND.z0 + ((m / SX) | 0) * SAND.cell, ducks.called > 0 ? 4.6 : 2.1, dt); /* A shallow bit: hop over it. */ if (Math.hypot(b.vx, b.vz) < 0.5) { slow[i] = slow[i]! + dt; if (slow[i]! > 0.8) { slow[i] = 0; tries[i] = Math.min(4, tries[i]! + 1); b.vy = 2.4 + tries[i]! * 0.5; b.vz += 1.2 + tries[i]! * 0.7; is.ripples.poke(b.x, b.z, -0.05, 0.6); } } else slow[i] = 0; }
        else push(b, POND.x + Math.cos(t * 0.5 + i * 2.1) * 0.8, POND.z + Math.sin(t * 0.5 + i * 2.1) * 0.5, 0.4, dt);
      }
      ducks.free = free;
    },
    state: () => ({ open: was, free: ducks.free }),
  };
};
function push(b: import('../../../play/physics.ts').Body, x: number, z: number, v: number, dt: number): void {
  const dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz) || 1, k = Math.min(1, d) * v, f = 1 - Math.exp(-3 * dt); b.vx += ((dx / d) * k - b.vx) * f; b.vz += ((dz / d) * k - b.vz) * f;
  let turn = Math.atan2(b.vx, b.vz) - b.yaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); if (Math.hypot(b.vx, b.vz) > 0.12) b.yaw += turn * (1 - Math.exp(-3.5 * dt));
}

/** Dressing for the island: a windmill on the hill, parasols, bunting, stepping stones, buoys, shells. All of it answers or moves. */
import { Mesh, SphereGeometry, type Group } from 'three';
import type { Rng } from '../core/rng.ts';
import type { Physics } from '../play/physics.ts';
import type { Props } from '../play/props.ts';
import type { Fx } from '../render/fx.ts';
import { PAL } from '../render/palette.ts';
import { Builder, bigMat, shared, toyMat, type Model } from '../render/toy.ts';
import type { Ground } from './ground.ts';
import { SAND, WORLD, baseGrass, basePath, sampleBase } from './land.ts';
import type { Paintable, Paintables } from './paintable.ts';
import { shell, starfish } from './plants.ts';
import { Scatter } from './scatter.ts';

type Shake = (kind: string, x: number, y: number, z: number, force: number) => void;
export interface Decor { mill: Paintable; parasols: Paintable[]; batches: Scatter[]; update(dt: number): void }

function millTower(): Model {
  const b = new Builder(), w = 0xfff1dc;
  b.part('foot').tube(1.5, 1.62, 0.46, PAL.stone, { at: [0, 0.16, 0], seg: 18 });
  b.part('tower').lathe([[1.36, 0.3], [1.16, 1.5], [1.02, 2.5], [0.92, 3.6], [0, 3.7]], w, { seg: 18 });
  b.part('belt').tube(1.2, 1.24, 0.26, 0xffb95e, { at: [0, 1.62, 0], seg: 18 });
  b.part('cap').lathe([[1.16, 3.48], [1.12, 3.66], [0.96, 4.1], [0.55, 4.55], [0, 4.72]], 0x7cc3ea, { seg: 18 }).ball(0.14, PAL.sun, { at: [0, 4.8, 0], seg: 8 });
  b.part('door').box(0.86, 1.3, 0.3, 0.3, PAL.cream, { at: [0, 0.98, 1.2], rot: [-0.13, 0, 0] }).box(0.62, 1.08, 0.36, 0.24, 0xff9fc4, { at: [0, 0.94, 1.22], rot: [-0.13, 0, 0] });
  for (const [a, y, r] of [[0, 2.55, 1.0], [0.95, 2.2, 1.05], [-0.95, 2.2, 1.05]] as const) b.ball(0.27, PAL.cream, { at: [Math.sin(a) * r, y, Math.cos(a) * r], rot: [0, a, 0], scale: [1, 1.15, 0.4], seg: 12, rings: 6 }).ball(0.2, 0xbfe6f7, { at: [Math.sin(a) * (r + 0.05), y, Math.cos(a) * (r + 0.05)], rot: [0, a, 0], scale: [1, 1.15, 0.4], seg: 12, rings: 6, pat: 'glow', color2: 0xffcf74 });
  b.part('axle').tube(0.13, 0.13, 0.9, PAL.woodDark, { at: [0, 3.72, 1.05], rot: [Math.PI / 2, 0, 0], seg: 8 });
  return b.build();
}
function millSails(): Model {
  const b = new Builder(), cols = [0xff8d7c, 0xffd05e, 0x7fd6a8, 0xc3a6f5];
  b.part('hub').ball(0.24, PAL.sun, { seg: 10, rings: 7 });
  for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2, s = Math.sin(a), c = Math.cos(a); b.part('spar' + i).box(0.1, 2.3, 0.1, 0.04, PAL.woodDark, { at: [-s * 1.15, c * 1.15, 0], rot: [0, 0, a] }); b.part('sail' + i).box(0.66, 1.62, 0.09, 0.05, cols[i]!, { at: [-s * 1.46 + c * 0.3, c * 1.46 + s * 0.3, 0.02], rot: [0, -0.16, a] }); }
  return b.build();
}
function parasol(a: number, c: number, towel: number, yaw: number): Model {
  const b = new Builder(); b.part('pole').tube(0.06, 0.07, 2.5, PAL.cream, { at: [0, 1.15, 0], seg: 7 });
  const tilt: [number, number, number] = [0.2, 0, -0.14], wedge = (i: number): SphereGeometry => new SphereGeometry(1.5, 3, 5, (i / 8) * Math.PI * 2, Math.PI / 4, 0, 1.2);
  b.part('canopy'); for (let i = 0; i < 8; i += 2) b.add(wedge(i), a, { at: [0, 1.0, 0], rot: tilt }); b.part('panels'); for (let i = 1; i < 8; i += 2) b.add(wedge(i), c, { at: [0, 1.0, 0], rot: tilt });
  // The inside, seen from low down.
  b.part('inside').lathe([[1.36, 0.5], [1.05, 1.0], [0.6, 1.3], [0, 1.42]].map((p) => [p[0]!, p[1]!] as const).reverse(), PAL.cream, { at: [0, 1.0, 0], rot: tilt, seg: 16 });
  b.part('knob').ball(0.11, a, { at: [0.21, 2.5, 0.3], seg: 7 });
  b.part('towel').box(1.1, 0.07, 2, 0.03, towel, { at: [Math.cos(yaw) * 1.35, 0.05, Math.sin(yaw) * 1.35 + 0.35], rot: [0, 0.18, 0], pat: 'stripes', color2: PAL.cream }); b.box(0.72, 0.16, 0.4, 0.07, c, { at: [Math.cos(yaw) * 1.35 - 0.1, 0.15, Math.sin(yaw) * 1.35 - 0.3], rot: [0, 0.18, 0] });
  return b.build();
}
const buoy = (): Model => { const b = new Builder(); b.lathe([[0, -0.5], [0.3, -0.46], [0.56, -0.12], [0.56, 0.06], [0.46, 0.14]], 0xfff6e4, { seg: 14 }).lathe([[0.47, 0.12], [0.36, 0.5], [0.2, 0.84], [0, 0.86]], 0xff8a7a, { seg: 14 }).tube(0.31, 0.38, 0.17, 0xfff6e4, { at: [0, 0.5, 0], seg: 14 }).ball(0.15, 0xfff1cf, { at: [0, 0.98, 0], seg: 9, rings: 6, pat: 'glow', color2: 0xffcf6b }).ring(0.52, 0.07, 0x7cc8ee, { at: [0, 0, 0], rot: [Math.PI / 2, 0, 0], seg: 14 }); return b.build(); };

/** A line of flags and small lights that sags between two points. */
function bunting(b: Builder, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, n: number): void {
  const cols = [0xff8d7c, 0xffd05e, 0x7fd6a8, 0x79c6f0, 0xc3a6f5, 0xff9fc4], yaw = -Math.atan2(z1 - z0, x1 - x0), len = Math.hypot(x1 - x0, z1 - z0), sag = len * 0.09;
  const at = (t: number): [number, number, number] => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - Math.sin(Math.PI * t) * sag, z0 + (z1 - z0) * t];
  for (let i = 0; i < n; i++) {
    const p = at((i + 0.5) / n), a = at(i / n), c = at((i + 1) / n), slope = Math.atan2(c[1] - a[1], len / n);
    b.tube(0.022, 0.022, Math.hypot(len / n, c[1] - a[1]) + 0.03, PAL.cream, { at: p, rot: [0, yaw, Math.PI / 2 + slope, ], seg: 3 }).cone(0.2, 0.36, cols[i % 6]!, { at: [p[0], p[1] - 0.2, p[2]], rot: [Math.PI, yaw, 0], scale: [1, 1, 0.16], seg: 4 }).ball(0.075, 0xfff3d8, { at: [a[0], a[1] - 0.05, a[2]], seg: 6, rings: 4, pat: 'glow', color2: 0xffcf6b });
  }
}

export function buildDecor(still: Group, ground: Ground, paint: Paintables, props: Props, phys: Physics, fx: Fx, rng: Rng, onShake: Shake, squash: (m: Mesh, f: number) => void, houses: readonly { x: number; z: number; yaw: number }[], shade: Builder): Decor {
  // The windmill sleeps on the hill. Its sails wake with it and begin to turn.
  const mx = -22.4, mz = -12.3, my = ground.height(mx, mz) - 0.12, tm = millTower(), tower = new Mesh(tm.geometry, bigMat), sm = millSails(), sails = new Mesh(sm.geometry, bigMat);
  tower.position.set(mx, my, mz); tower.rotation.y = 0.22; sails.position.set(0, 3.72, 1.5); tower.add(sails); tower.receiveShadow = true; shade.tube(0.95, 1.45, 3.7, 0, { at: [mx, my + 1.85, mz], seg: 10 }).ball(1.1, 0, { at: [mx, my + 3.8, mz], seg: 9, rings: 5 }); for (const a of [0.4, 0.4 + Math.PI / 2]) shade.crate(0.6, 6, 0.1, { at: [mx + 0.33, my + 3.72, mz + 1.47], rot: [0, 0.22, a] }); still.add(tower);
  ground.addCollider({ id: 'windmill', x: mx, z: mz, r: 1.6, top: 4, onBump: (_w, _x, _z, f) => { squash(tower, f * 0.6); push = Math.min(3, push + f * 0.4); onShake('house', mx, my + 4, mz, f); } });
  const mill = paint.add({ id: 'windmill', mesh: tower, model: tm, parts: ['tower', 'cap', 'belt', 'door'], grey: true, reach: 4.4 }), blades = paint.add({ id: 'windmill:sails', mesh: sails, model: sm, parts: ['sail0', 'sail1', 'sail2', 'sail3'], grey: true, reach: 0 });
  fx.addLight(mx + 0.4, ground.height(mx + 0.4, mz + 2) + 0.14, mz + 2, 2.8, 0xff9440, true, 0.5); let spin = 0, push = 0;

  // Two parasols where the beach is not dug.
  const parasols = ([[10.9, 9.0, 0xff8d7c, 0xfff6e4, 0x79c6f0, 0.2, false], [-23.6, 9.2, 0x79c6f0, 0xffe08a, 0xff9fc4, 2.9, true]] as const).map(([x, z, a, c, t, yaw, grey], i) => {
    const model = parasol(a, c, t, yaw), m = new Mesh(model.geometry, bigMat); m.position.set(x, ground.height(x, z), z); m.receiveShadow = true; still.add(m); shade.cone(1.45, 0.9, 0, { at: [x + 0.2, m.position.y + 2.05, z + 0.3], rot: [0.2, 0, -0.14], seg: 9 }).tube(0.06, 0.06, 2.4, 0, { at: [x, m.position.y + 1.1, z], seg: 4 });
    ground.addCollider({ id: 'parasol' + i, x, z, r: 0.22, top: 2.6, onBump: (_w, _x, _z, f) => { squash(m, f * 1.6); onShake('palm', x, m.position.y + 2.2, z, f * 0.5); } });
    return paint.add({ id: 'parasol' + i, mesh: m, model, parts: ['canopy', 'towel', 'panels'], grey, reach: 2.9 });
  });

  // Bunting from roof to roof and stones to the doors, one mesh.
  const b = new Builder(), eave = (i: number, side: number): [number, number, number] => { const h = houses[i]!, lx = side * 1.62, lz = 1.55; return [h.x + Math.cos(h.yaw) * lx + Math.sin(h.yaw) * lz, ground.height(h.x, h.z) + 2.02, h.z - Math.sin(h.yaw) * lx + Math.cos(h.yaw) * lz]; };
  bunting(b, ...eave(0, 1), ...eave(1, -1), 9); bunting(b, ...eave(2, 1), ...eave(0, -1), 7);
  houses.forEach((h, k) => { const door = k === 1 ? -0.75 : 0; for (let i = 0; i < 4; i++) { const lz = 2.0 + i * 0.62, lx = door + (i % 2 ? 0.13 : -0.12), x = h.x + Math.cos(h.yaw) * lx + Math.sin(h.yaw) * lz, z = h.z - Math.sin(h.yaw) * lx + Math.cos(h.yaw) * lz; if (sampleBase(basePath, x, z) > 0.4) continue; b.ball(0.31, i % 2 ? 0xe9dfe6 : 0xddd2df, { at: [x, ground.height(x, z), z], scale: [1.15, 0.2, 0.9], rot: [0, i * 1.3, 0], seg: 9, rings: 4 }); } });
  const line = b.mesh(toyMat, false); still.add(line);

  // Buoys ride the waves and can be bumped by a wading hero.
  props.define('buoy', buoy(), { r: 0.56, shape: 'float', mass: 5, bounce: 0.3, sink: 0.46, moored: true }, 8);
  ([[-15.6, 20.4], [5.4, 19.4], [19.6, 9.4], [-43.4, 8.4], [27.6, 5.2], [22.8, -13.4], [-36, -9.5]] as const).forEach((p, i) => props.spawn('buoy', { id: 'buoy' + i, x: p[0], z: p[1], y: 0, tint: [0xffffff, 0xfff0c0, 0xd8f0ff][i % 3]! }));

  // Shells and starfish on every beach. Dug or buried sand carries them along.
  const shells = new Scatter(shell(), 54, toyMat, false), stars = new Scatter(starfish(), 26, toyMat, false); let guard = 0;
  while ((shells.count < 54 || stars.count < 26) && guard++ < 6000) {
    const x = rng.range(WORLD.x0 + 6, WORLD.x1 - 3), z = rng.range(-22, 17), h = ground.land(x, z); if (h < 0.1 || h > 0.75 || sampleBase(baseGrass, x, z) > 0.25) continue;
    if (stars.count < 26 && rng.next() < 0.3) stars.add(x, h, z, rng.range(0, 6), rng.range(0.85, 1.35), rng.pick([0xff9a7d, 0xffb765, 0xf58fb0, 0xc9a2ee])); else if (shells.count < 54) shells.add(x, h, z, rng.range(0, 6), rng.range(0.7, 1.2), rng.pick([0xffffff, 0xffe0c4, 0xffc9d3, 0xe6d6ff]));
  }
  let look = 0, smoke = 0, turn = 0; const batches = [shells, stars];
  return {
    mill, parasols, batches,
    update(dt) {
      if (mill.awake && !blades.awake) paint.wake(blades, null, tower.position);
      const calm = (shared.uWind.value as number) < 0.5; push *= Math.exp(-dt * 0.7); spin += ((blades.awake ? (calm ? 0.25 : 0.75) : 0) + push - spin) * Math.min(1, dt * 1.2); if (spin > 0.002) sails.rotation.z -= spin * dt;
      // One shell a step is plenty to keep them on the sand.
      const s = batches[look & 1]!, i = (look >> 1) % s.count; look = (look + 1) % 4096; if (s.x[i]! > SAND.x0 && s.x[i]! < SAND.x1 && s.z[i]! > SAND.z0) { const h = ground.land(s.x[i]!, s.z[i]!); if (Math.abs(h - s.y[i]!) > 0.03) s.settle(i, h); }
      // Smoke from the chimneys of the houses that are awake.
      smoke += dt; if (smoke > 0.42) { smoke = 0; turn = (turn + 1) % houses.length; const h = houses[turn]!, p = paint.get(HOUSE[turn]!); if (p?.awake && Math.abs((shared.uPushA.value as { x: number }).x - h.x) < 30) fx.burst('dot', h.x - 0.85 * Math.cos(h.yaw) - 0.5 * Math.sin(h.yaw), p.mesh.position.y + 3.5, h.z + 0.85 * Math.sin(h.yaw) - 0.5 * Math.cos(h.yaw), SMOKE); }
    },
  };
}
const HOUSE = ['house0', 'house1', 'house2'], SMOKE = { n: 1, color: 0xfffaf2, size: 0.3, out: 0.35, up: 2.2, fall: -0.05, life: 2.6, spread: 0.1 };

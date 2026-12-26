/** The farm: barn and farmhouse, a river to splash through, a watermill, a windmill, ploughland. */
import { Mesh } from 'three';
import '../../life/animals.ts';
import { bring, carry, commonEndless } from '../../life/asks.ts';
import { installBedtime } from '../../life/bedtime.ts';
import { installEvening } from '../../life/evening.ts';
import { installPulls } from '../../life/pulls.ts';
import type { InstallToy } from '../../island.ts';
import { PAL } from '../../render/palette.ts';
import { toyMat } from '../../render/toy.ts';
import { installCastles } from '../../toys/build/castle.ts';
import { installKick } from '../../toys/build/kick.ts';
import { together } from '../../toys/build/shared.ts';
import { installShovel } from '../../toys/build/shovel.ts';
import { installDress } from '../../toys/dress/wardrobe.ts';
import { installBrush } from '../../toys/paint/brush.ts';
import { installSeeds } from '../../toys/paint/seeds.ts';
import { barn, hall, stall } from '../../world/buildings.ts';
import { Kit } from '../../world/kit.ts';
import { millSails, millTower } from '../../world/models.ts';
import { SUMMER } from '../looks.ts';
import { miniHouse } from '../mini.ts';
import type { BuildSite, IsleDef } from '../types.ts';
import { RISES, installStages } from './stages.ts';
import { PLACES, ROADS, land, riverX } from './land.ts';
import { bale, crop, millWheel } from './models.ts';

function build(is: BuildSite): ReturnType<Kit['finish']> {
  const kit = new Kit(is, { round: 26, pine: 8, palm: 1, flowers: 200, tufts: 260, bushes: 34 });
  const { barn: B, farmhouse: F, kitchen: K, watermill: W, windmill: M } = PLACES;

  const big = kit.building('barn', barn(0xff9d8c, 0xb7a3dc), { x: B.x, z: B.z, yaw: 0.06 });
  is.bench.at(is.door({ id: 'barn', ...big.front, icon: 'hammer', color: PAL.sun }), 'truck-garage');
  kit.house('farmhouse', { x: F.x, z: F.z, yaw: 0.12, wall: 0xfff0d6, roof: 0x8fc7ea, door: 0xffc94d });
  const cook = kit.building('kitchen', hall(0xffe9c4, 0x9ed68c, PAL.pink), { x: K.x, z: K.z, yaw: -0.05 });
  is.bench.at(is.door({ id: 'kitchen', ...cook.front, icon: 'cake', color: PAL.pink }), 'cake');
  kit.building('stall', stall(0xd9efc4, PAL.coral, 'flower'), { x: 4.9, z: 3.9, yaw: -0.2, grey: true });

  // The watermill stands on the bank; its wheel hangs in the river.
  kit.house('watermill', { x: W.x + 1.2, z: W.z, yaw: -0.08, wall: 0xe6dcfa, roof: 0xffb95e, door: 0x8fdcb4, grey: true });
  const wheel = new Mesh(millWheel().geometry, toyMat), wx = W.x - 1.3;
  wheel.position.set(wx, 1.15, W.z);
  wheel.receiveShadow = true;
  is.scene.add(wheel);
  is.ground.addCollider({ id: 'wheel', x: wx, z: W.z, r: 1.2, top: 3 });

  const mill = kit.block({ id: 'windmill', model: millTower(), x: M.x, z: M.z, yaw: -0.3, w: 2.8, d: 2.8, h: 4.6, parts: ['tower', 'cap', 'belt', 'door'] });
  const sails = new Mesh(millSails().geometry, toyMat);
  sails.position.set(0, 3.72, 1.5);
  sails.receiveShadow = true;
  mill.mesh.add(sails);

  // Sunflowers and corn in rows; meadows with an open fence.
  const rows: readonly (readonly [number, number, number, boolean])[] = [[-29, -0.4, 7, true], [-10.4, 16.9, 7, false], [13.4, 13.6, 7, true], [-14, -15.6, 6, true]];
  for (const [x, z, n, sun] of rows) {
    const m = crop(n, sun).mesh(toyMat, false);
    m.position.set(x, is.ground.height(x + n / 2, z) - 0.05, z);
    kit.still.add(m);
    for (let i = 0; i < n; i++) is.ground.addCollider({ id: 'crop', x: x + i * 1.05, z, r: 0.2, top: 1.6, onBump: (_w, _x, _z, f) => { kit.shake('bush', x + i * 1.05, m.position.y + 1.5, z, f); } });
  }
  kit.fence(18, -2.6, 24.6, -1.2);
  kit.fence(28, 0.4, 29.6, 5.4);
  kit.fence(-22, 0.6, -15.4, 0.6);
  kit.fence(-10.4, 0.6, -4.4, 0.6);

  for (const [x, z, s] of [[-15, -8, 1.1], [-26, -7.6, 1.2], [4.8, -13.8, 1.05], [-3.8, -15.4, 1.15], [20, -13, 1.1], [30.4, -4, 1.05], [19.6, 6.6, 1.2], [3.8, 13.2, 1.1], [-1.6, 13.6, 1], [31, 2.6, 0.95], [-30.4, -4.6, 1], [4.4, -5.6, 0.95]] as const) kit.tree(0, x, z, s);
  for (const [x, z, s] of [[-24, -15, 1.1], [-20.4, -16.2, 1], [12, -17.4, 1.05], [15.4, -16.4, 0.95]] as const) kit.tree(1, x, z, s);
  for (const [x, z] of [[-6.2, -4.4], [3.6, -3.4], [-16.6, -4.8], [22.6, 5.4], [14.4, 0], [1, 6]] as const) kit.lamp(x, z);
  kit.meadow(22, 1.6, 3.4, 26, true, [0xffffff, 0xffe066]);
  kit.meadow(-1, 3.6, 2.6, 18, true, [0xff9fc4, 0xffffff]);
  kit.meadow(-25, -4.8, 2.6, 18, false, [0xffb35e, 0xffe066]);
  kit.meadow(18.6, -8.4, 2.8, 22, false, [0x9fd6ff, 0xc9a8ff]);
  kit.meadow(2.2, 10.8, 2.6, 18, true, [0xffe066, 0xff9fc4]);
  kit.meadow(28, 8, 2.2, 14, true, [0xffb35e, 0xff9fc4]);
  // Reeds and stones along the water.
  for (const z of [-14, -6, 5, 10.6]) for (const s of [-1, 1]) if (kit.free(riverX(z) + s * 3.6, z, 1.2)) kit.rock(riverX(z) + s * 3.6, z + s * 0.7, 0.62);
  kit.scatterBushes(20, -34, -20, 34, 18);
  kit.scatterRocks(12, -38, -23, 38, 22);
  kit.scatterTufts(-35, -21, 35, 19);

  is.props.define('bale', bale(), { r: 0.74, shape: 'barrel', mass: 1.3, bounce: 0.25, sink: 0.4 }, 8);
  kit.loose('bale', [[-14.6, -7.4], [-13.2, -6.2], [-4.6, -7], [17.2, 4.6], [24.6, 4.2]]);
  kit.loose('beachball', [[-2.6, 1.2], [20.4, 0]], { name: 'ball' });
  kit.loose('duck', [[9.4, 5.4], [8.4, -5.6], [10.2, 8.2]]);
  kit.boat('rowboat', 31.6, 19.4, 0.4, 0x8fdcb4, null);

  return kit.finish({
    update: (dt) => {
      wheel.rotation.x += dt * 0.7;
      sails.rotation.z -= dt * 0.35;
    },
  });
}

/** A sheep with two wishes, a goose and a second sheep for company. */
const installNeighbours: InstallToy = (is) => {
  const { folk } = is, sheep = folk.add('sheep', 2.4, -4.4, -0.3), goose = folk.add('goose', 5.6, 6.6, 0.4);
  folk.add('sheep', 23.6, 0.4, -0.6);
  folk.wish(sheep, { id: 'meadowtrip', ...carry(is, sheep, PLACES.meadow, 'ride|flower') });
  folk.wish(goose, { id: 'gooseball', ...bring(is, goose, ['ball0', 'ball1'], 'ball') });
  commonEndless(is);
  return { id: 'neighbours', state: () => is.grow.state() };
};

export const farm: IsleDef = {
  id: 'farm',
  land,
  places: PLACES,
  roads: ROADS,
  field: {
    x0: -31,
    z0: 0,
    stuff: { kind: 'soil', color: 0xcf9c76, deep: 0xad7758, dust: 0xddb08c, track: 0x8f6450, slope: 0.8, wet: false, depth: 1.2, relief: (_x, z) => Math.sin(z * 3.5) * 0.13 },
  },
  look: {
    ...SUMMER,
    shore: { flat: 0xf3e3b6, deep: 0xe4cb95, wet: 0xcdb488, sea: 0xe6dcae },
    turf: { base: 0xa9d86c, high: 0xd9ea84, low: 0x7fc468, path: 0xefd3a2 },
    light: [{ ...SUMMER.light[0], fog: 0xd8f0ea, zenith: 0x74bdf0 }, SUMMER.light[1], SUMMER.light[2]],
    leaves: { round: [0x62b45c, 0x86c868, 0xaedb7a], pine: [0x5fae78, 0x72bf82, 0x92d194], bush: [0x74bf66, 0x8ecf72, 0xaadd84], tuft: [0x93cb5e, 0xaad970, 0xc8e688] },
  },
  build,
  mini(b, high, stage) {
    const { barn: B, windmill: M, farmhouse: F } = PLACES, my = high(M.x, M.z);
    miniHouse(b, B.x, high(B.x, B.z), B.z, 0xff9d8c, 0xb7a3dc, 2.2);
    miniHouse(b, F.x, high(F.x, F.z), F.z, 0xfff0d6, 0x8fc7ea, 1.5);
    b.tube(1.7, 2.6, 7, 0xfff1dc, { at: [M.x, my + 3.4, M.z], seg: 14 }).ball(2.1, 0x7cc3ea, { at: [M.x, my + 7, M.z], seg: 12 });
    for (let i = 0; i < 4; i++) b.box(1.5, 5.6, 0.3, 0.1, [0xff8d7c, 0xffd05e, 0x7fd6a8, 0xc3a6f5][i]!, { at: [M.x - Math.sin(i * 1.571 + 0.4) * 3.4, my + 7 + Math.cos(i * 1.571 + 0.4) * 3.4, M.z + 2.6], rot: [0, 0, i * 1.571 + 0.4] });
    // Furrows, and sheep like little clouds.
    for (let i = 0; i < 4; i++) b.box(20, 0.6, 1.4, 0.2, i % 2 ? 0xb98468 : 0xe2bd6e, { at: [-17, high(-17, 9) + 0.5, 4.4 + i * 3] });
    for (const [x, z] of [[20, 1], [24, 3.4], [17.6, 5]] as const) { const y = high(x, z); b.ball(1.3, 0xfffaf0, { at: [x, y + 1.3, z], scale: [1.2, 0.95, 1], seg: 10 }).ball(0.65, 0x8a7a86, { at: [x + 1.3, y + 1.6, z + 0.4], seg: 8 }); }
    miniHouse(b, 1, high(1, -11), -11, 0xffe9c4, 0x9ed68c, 1.4);
    if (stage > 0) miniHouse(b, RISES.stand.x, high(RISES.stand.x, RISES.stand.z), RISES.stand.z, 0xcfe8fb, PAL.sky, 1.3);
    if (stage > 1) { const p = RISES.silo, y = high(p.x, p.z); b.tube(1.6, 1.8, 6, 0xf2e6d2, { at: [p.x, y + 3, p.z], seg: 12 }).cone(2.3, 3, PAL.coral, { at: [p.x, y + 7.4, p.z], seg: 12 }); }
    if (stage > 2) { const p = RISES.feast, y = high(p.x, p.z); b.tube(3.2, 3.4, 0.6, 0xfffaf0, { at: [p.x, y + 0.4, p.z], seg: 14 }).tube(0.5, 0.5, 3.4, 0xfffaf0, { at: [p.x, y + 2, p.z], seg: 8 }).cone(4, 2.6, PAL.sun, { at: [p.x, y + 4.8, p.z], seg: 14 }).ball(0.6, PAL.coral, { at: [p.x, y + 6.3, p.z], seg: 8 }); }
  },
  toys: [
    ['dig', together('dig', ['shovel', installShovel], ['castles', installCastles], ['kick', installKick])],
    ['paint', together('paint', ['brush', installBrush({ x: -4.4, z: -4.6 })], ['seeds', installSeeds({ x: 5.4, z: -0.6 })])],
    ['dress', installDress({ hats: { x: -13.6, z: -5.4 }, capes: { x: -17, z: -5.6 } })],
    ['neighbours', installNeighbours],
    ['stages', installStages],
    ['pulls', installPulls],
    ['ending', installEvening],
    ['bedtime', installBedtime],
  ],
  wishes: [['meadowtrip', 'gooseball'], ['milkstand', 'gooseride', 'furrow'], ['silo', 'sheepball', 'windmill']],
  dock: { x: 26.5, z: 11, yaw: 0.9, length: 5.5 },
  title: { x: -4.4, y: 1.8, z: -3.4, dist: 21, pitch: 0.2, yaw: 0.02 },
  lantern: PLACES.lantern,
};

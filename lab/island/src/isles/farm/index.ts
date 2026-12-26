/** The farm: barn and farmhouse, a river to splash through, a watermill, a windmill, ploughland. */
import { installBedtime } from '../../life/bedtime.ts';
import { installEvening } from '../../life/evening.ts';
import { installTractor } from '../../toys/machines/index.ts';
import { installPulls } from '../../life/pulls.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, bigMat } from '../../render/toy.ts';
import { installCastles } from '../../toys/build/castle.ts';
import { installKick } from '../../toys/build/kick.ts';
import { together } from '../../toys/build/shared.ts';
import { installShovel } from '../../toys/build/shovel.ts';
import { installDress } from '../../toys/dress/wardrobe.ts';
import { installBrush } from '../../toys/paint/brush.ts';
import { installSeeds } from '../../toys/paint/seeds.ts';
import { barn, hall } from '../../world/buildings.ts';
import { Kit } from '../../world/kit.ts';
import { millTower } from '../../world/models.ts';
import { SUMMER } from '../looks.ts';
import { miniHouse } from '../mini.ts';
import type { BuildSite, IsleDef } from '../types.ts';
import { installCrops } from './crops.ts';
import { furniture, installDecor } from './decor.ts';
import { installDucks } from './ducks.ts';
import { installFlock } from './flock.ts';
import { installGoods } from './goods.ts';
import { installHay } from './hay.ts';
import { HURDLE, PLACES, ROADS, land, riverX } from './land.ts';
import { installLate } from './line.ts';
import { installMills } from './mill.ts';
import { installPlough } from './plough.ts';
import { installResidents } from './residents.ts';
import { RISES, installFirst, installStages } from './stages.ts';
import { STOPS, layRails, onTrack, railModels } from './track.ts';
import { installTrain } from './train.ts';
import { installWater } from './water.ts';

function build(is: BuildSite): ReturnType<Kit['finish']> {
  const kit = new Kit(is, { round: 18, pine: 6, palm: 1, flowers: 170, tufts: 210, bushes: 22 });
  const { barn: B, farmhouse: F, kitchen: K, watermill: W, windmill: M, gate: G } = PLACES;

  const big = kit.building('barn', barn(0xff9d8c, 0xb7a3dc), { x: B.x, z: B.z, yaw: 0.06 });
  is.bench.at(is.door({ id: 'barn', ...big.front, icon: 'hammer', color: PAL.sun }), ['tractor-shop']);
  kit.house('farmhouse', { x: F.x, z: F.z, yaw: 0.12, wall: 0xfff0d6, roof: 0x8fc7ea, door: 0xffc94d });
  const cook = kit.building('kitchen', hall(0xffe9c4, 0x9ed68c, PAL.pink), { x: K.x, z: K.z, yaw: -0.05 });
  is.bench.at(is.door({ id: 'kitchen', ...cook.front, icon: 'cake', color: PAL.pink }), ['weaving', 'cake']);

  // The watermill stands on the bank; its wheel hangs in the river (mill.ts turns it).
  kit.house('watermill', { x: W.x + 1.2, z: W.z, yaw: -0.08, wall: 0xe6dcfa, roof: 0xffb95e, door: 0x8fdcb4, grey: true });
  is.ground.addCollider({ id: 'wheel', x: W.x - 1.3, z: W.z, r: 1.2, top: 3 });
  kit.block({ id: 'windmill', model: millTower(), x: M.x, z: M.z, yaw: -0.3, w: 2.8, d: 2.8, h: 4.6, parts: ['tower', 'cap', 'belt', 'door'] });

  // The rails first: nothing is planted on them.
  const y = (x: number, z: number): number => is.ground.height(x, z), rails = layRails(y);
  const west = new Builder(), east = new Builder();
  for (const r of [rails.east, rails.west, rails.short]) railModels(r, y, (x) => (x > 5 ? east : west));
  furniture(west, east, y, (id) => { const s = STOPS.find((v) => v.id === id)!, r = id === 'yard' ? rails.west : rails.east; return r.at(r.near(s.x, s.z), { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }); });
  for (const b of [west, east]) kit.still.add(b.mesh(bigMat, false));
  const clear = [[PLACES.hay.x, PLACES.hay.z, 4], [PLACES.wool.x, PLACES.wool.z, 3.4], [PLACES.wool.x - 1.4, PLACES.wool.z + 4.4, 4], [PLACES.orchard.x, PLACES.orchard.z, 4], [PLACES.feast.x, PLACES.feast.z, 4], [HURDLE.x, HURDLE.z + 2, 4.2], [PLACES.paint.x, PLACES.paint.z, 2.8], [W.x + 4.6, W.z + 0.2, 2.4], [M.x - 3, M.z + 3.4, 3]] as const;
  const keep = clear.map(([x, z, r]) => is.ground.addCollider({ id: 'keep', x, z, r, top: 0.1 }));
  for (const r of [rails.east, rails.west, rails.short]) for (let d = 0; d < r.long; d += 1.4) { const p = r.at(d, { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }); keep.push(is.ground.addCollider({ id: 'keep', x: p.x, z: p.z, r: 1.25, top: 0.1 })); }

  kit.fence(28.6, 5.8, 31.4, 3.4);
  kit.fence(G.x + 4.6, 1.4, G.x + 8.4, 1.4);
  const trees = [[-32, -8.6, 1.1], [30.6, -7.4, 1.05], [31.6, 1.4, 0.95], [-32, -3.4, 1], [6.6, 3.4, 0.9], [-5.2, -13.8, 1], [11.6, -13.4, 0.95], [24.4, -15, 1], [6.8, 17.2, 0.95], [-14.6, -19, 1]] as const;
  for (const [x, z, s] of trees) if (!onTrack(x, z, 2)) kit.tree(0, x, z, s);
  for (const [x, z, s] of [[-24.4, -18, 1.05], [4.8, -19.6, 1], [15.6, -18.4, 0.95], [29, -13.4, 0.95]] as const) if (!onTrack(x, z, 2)) kit.tree(1, x, z, s);
  for (const [x, z] of [[-9, -4.8], [4.2, 1.2], [-16.6, -5], [23, 4.4], [13.4, -0.4], [-4.4, 3]] as const) kit.lamp(x, z);
  kit.meadow(25, -0.6, 3.6, 24, true, [0xffffff, 0xffe066]);
  kit.meadow(0.6, 2.6, 2.6, 18, true, [0xff9fc4, 0xffffff]);
  kit.meadow(-22, -4.8, 2.4, 14, false, [0xffb35e, 0xffe066]);
  kit.meadow(12.6, -5.4, 2, 14, false, [0x9fd6ff, 0xc9a8ff]);
  kit.meadow(-6.8, -5, 1.6, 10, false, [0x9fd6ff, 0xc9a8ff]);
  kit.meadow(2.2, 9.6, 2.6, 16, true, [0xffe066, 0xff9fc4]);
  kit.meadow(27.4, 8.2, 2.2, 14, true, [0xffb35e, 0xff9fc4]);
  // Stones along the water.
  for (const z of [-14, -6, 5, 10.6]) for (const s of [-1, 1]) if (kit.free(riverX(z) + s * 3.6, z, 1.2)) kit.rock(riverX(z) + s * 3.6, z + s * 0.7, 0.62);
  kit.scatterBushes(13, -34, -20, 34, 18);
  kit.scatterRocks(9, -38, -23, 38, 22);
  kit.scatterTufts(-35, -21, 35, 19);
  const { colliders } = is.ground;
  colliders.splice(0, colliders.length, ...colliders.filter((c) => !keep.includes(c)));
  kit.loose('beachball', [[-0.4, 1.6], [22.4, -1.6]], { name: 'ball' });
  return kit.finish({});
}

export const farm: IsleDef = {
  id: 'farm',
  land,
  places: PLACES,
  roads: ROADS,
  field: {
    x0: -31,
    z0: 0,
    stuff: { kind: 'soil', color: 0xcf9c76, deep: 0xad7758, dust: 0xddb08c, track: 0x8f6450, slope: 0.8, wet: true, depth: 1.2, relief: (x, z) => Math.sin(x * 0.7) * Math.sin(z * 0.6) * 0.05 },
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
    if (stage > 0) miniHouse(b, RISES.wool.x, high(RISES.wool.x, RISES.wool.z), RISES.wool.z, 0xffd9e4, PAL.lilac, 1.3);
    if (stage > 1) for (const [dx, dz] of [[-2, -1.6], [1.8, -1], [0, 2]] as const) { const p = RISES.orchard, y = high(p.x + dx, p.z + dz); b.tube(0.3, 0.4, 1.6, PAL.woodDark, { at: [p.x + dx, y + 0.8, p.z + dz], seg: 7 }).ball(1.7, 0x86c868, { at: [p.x + dx, y + 2.6, p.z + dz], seg: 10 }).ball(0.4, 0xff7a6b, { at: [p.x + dx + 0.6, y + 2.4, p.z + dz + 1.4], seg: 6 }); }
    if (stage > 2) { const p = RISES.feast, y = high(p.x, p.z); b.tube(3.2, 3.4, 0.6, 0xfffaf0, { at: [p.x, y + 0.4, p.z], seg: 14 }).tube(0.5, 0.5, 3.4, 0xfffaf0, { at: [p.x, y + 2, p.z], seg: 8 }).cone(4, 2.6, PAL.sun, { at: [p.x, y + 4.8, p.z], seg: 14 }).ball(0.6, PAL.coral, { at: [p.x, y + 6.3, p.z], seg: 8 }); }
  },
  toys: [
    ['dig', together('dig', ['shovel', installShovel], ['castles', installCastles], ['kick', installKick])],
    ['paint', together('paint', ['brush', installBrush(PLACES.paint)], ['seeds', installSeeds({ x: 3.6, z: -0.2 })])],
    ['dress', installDress({ hats: { x: -13.2, z: -5.4 }, capes: { x: -16.6, z: -5.8 } })],
    // Goods come first: everything else makes them or takes them.
    ['goods', installGoods],
    ['crops', installCrops],
    ['mills', installMills],
    ['flock', installFlock],
    ['ducks', installDucks],
    ['water', installWater],
    ['train', installTrain],
    ['hay', installHay],
    ['plough', installPlough],
    ['tractor', installTractor],
    ['decor', installDecor],
    ['residents', installResidents],
    ['first', installFirst],
    ['stages', installStages],
    ['late', installLate],
    ['pulls', installPulls],
    ['ending', installEvening],
    ['bedtime', installBedtime],
  ],
  wishes: [['sheepwash', 'firstcrop', 'trainride'], ['yarnflag', 'flour', 'haystack'], ['applepie', 'sheeptrain', 'mudbath']],
  dock: { x: 26.5, z: 11, yaw: 0.9, length: 5.5 },
  title: { x: -4.4, y: 1.8, z: -3.4, dist: 21, pitch: 0.2, yaw: 0.02 },
  lantern: PLACES.lantern,
};

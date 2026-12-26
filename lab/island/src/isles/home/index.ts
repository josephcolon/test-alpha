/** Home: one house with a truck garage on one side and a dressing tower on the other, a garden, a treehouse. */
import { Mesh } from 'three';
import '../../life/animals.ts';
import { bring, carry, commonEndless, dig } from '../../life/asks.ts';
import { installBedtime } from '../../life/bedtime.ts';
import { installEvening } from '../../life/evening.ts';
import { installPulls } from '../../life/pulls.ts';
import type { InstallToy } from '../../island.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, toyMat } from '../../render/toy.ts';
import { installCastles } from '../../toys/build/castle.ts';
import { installKick } from '../../toys/build/kick.ts';
import { together } from '../../toys/build/shared.ts';
import { installShovel } from '../../toys/build/shovel.ts';
import { installDress } from '../../toys/dress/wardrobe.ts';
import { installBrush } from '../../toys/paint/brush.ts';
import { installSeeds } from '../../toys/paint/seeds.ts';
import { hall, tower, townhouse } from '../../world/buildings.ts';
import { Kit } from '../../world/kit.ts';
import { GOLDEN, SUMMER } from '../looks.ts';
import { miniHouse } from '../mini.ts';
import type { BuildSite, IsleDef } from '../types.ts';
import { RISES, installStages } from './stages.ts';
import { PLACES, ROADS, land } from './land.ts';
import { shelf, treehouse, vegetables } from './models.ts';

function build(is: BuildSite): ReturnType<Kit['finish']> {
  const kit = new Kit(is, { round: 18, pine: 16, palm: 1, flowers: 190, tufts: 200, bushes: 30 });
  const { house, garage, tower: T, tree, lawn } = PLACES;

  // The house in the middle, its two workshops left and right, all three of one family.
  kit.building('home', townhouse(0xfff0d6, 0xff9a86, 2, 0), { x: house.x, z: house.z });
  const shed = kit.building('garage', hall(0xcfe8fb, 0xffc94d, PAL.coral), { x: garage.x, z: garage.z, yaw: 0.1 });
  is.bench.at(is.door({ id: 'garage', ...shed.front, icon: 'hammer', color: PAL.coral }), 'truck-garage');
  const high = kit.building('tower', tower(0xffe0ec, 0xb99aee, PAL.sun), { x: T.x, z: T.z, yaw: -0.1 });
  is.bench.at(is.door({ id: 'tower', ...high.front, icon: 'cape', color: PAL.lilac }), 'dressing-tower');

  // The treehouse is only scenery for now: solid trunk, room all round it.
  const ty = is.ground.height(tree.x, tree.z) - 0.1, crown = treehouse().mesh(toyMat, false);
  crown.position.set(tree.x, ty, tree.z);
  kit.still.add(crown);
  kit.shade.tube(0.8, 1.2, 3, 0, { at: [tree.x, ty + 1.5, tree.z], seg: 8 }).ball(2.6, 0, { at: [tree.x, ty + 5, tree.z - 0.6], seg: 10 });
  is.ground.addCollider({ id: 'treehouse', x: tree.x, z: tree.z, r: 1.35, top: 5, onBump: (_w, _x, _z, f) => { kit.shake('tree', tree.x, ty + 5, tree.z, f); } });

  const rack = shelf().mesh(toyMat, false);
  rack.position.set(lawn.x + 3.2, is.ground.height(lawn.x + 3.2, lawn.z - 2.6), lawn.z - 2.6);
  kit.still.add(rack);
  kit.wall('shelf', lawn.x + 3.2, lawn.z - 2.6, 0, 4.3, 1.1, 2.2);
  const veg = vegetables().mesh(toyMat, false);
  veg.position.set(-20.4, is.ground.height(-19, 0.6), 0.4);
  kit.still.add(veg);

  for (const [x, z, s] of [[-13.6, -8.2, 1.2], [12.6, -11.6, 1.15], [-3.8, -12.4, 1.1], [4.4, -12.6, 1.2], [20.6, 0.6, 1.05], [-19.6, -4.6, 1.1], [12.8, 11.4, 1.05], [2.6, 13.4, 1.0]] as const) kit.tree(0, x, z, s);
  for (const [x, z, s] of [[-17.6, -9.8, 1.1], [-15.4, -12, 1], [-9.6, -13.6, 1.1], [-0.6, -15.2, 1.05], [8.6, -14.4, 1.1], [-20.8, -7.4, 0.95], [21.8, -7.6, 1]] as const) kit.tree(1, x, z, s);
  for (const [x, z] of [[-3, -3], [3, -3], [11.4, 4.4], [-14.4, 2.9], [19, 6.4], [-9.8, 0]] as const) kit.lamp(x, z);
  kit.meadow(4.6, -0.4, 1.8, 12, true, [0xff9fc4, 0xffe066]);
  kit.meadow(-3.6, 3.8, 2.4, 16, true, [0xffb35e, 0xffffff]);
  kit.meadow(12.4, -5.2, 2.8, 24, false, [0xc9a8ff, 0xff9fc4]);
  kit.meadow(16, 8.6, 2.6, 20, true, [0x9fd6ff, 0xffffff]);
  kit.meadow(-17.4, -3.4, 2.4, 18, false, [0xffe066, 0xff9fc4]);
  kit.meadow(4.4, 9.8, 2.6, 18, true, [0xffe066, 0xffb35e]);
  kit.fence(-21.6, 2.4, -17.2, 2.4);
  kit.fence(-13.4, 2.4, -6, 2.4);
  kit.scatterBushes(16, -26, -17, 26, 15);
  kit.scatterRocks(12, -30, -20, 30, 20);
  kit.scatterTufts(-27, -19, 27, 17);
  kit.loose('beachball', [[7.2, 1.2], [13.6, 1.2]], { name: 'ball' });
  kit.loose('barrel', [[-12.2, -4.4], [-13.4, -5.2]]);
  kit.loose('wobbler', [[5.4, 6.2], [6.4, 7.2], [4.6, 7.4]], { tints: [0xff9fc4, 0xffc94d, 0x8fd2f5] });
  kit.boat('rowboat', 17.2, 17.2, 1, 0xff9a86, null);

  // A letter box by the garden path, because this is where one lives.
  const post = new Builder();
  post.tube(0.09, 0.11, 1, PAL.woodDark, { at: [0, 0.5, 0], seg: 7 }).box(0.6, 0.46, 0.9, 0.2, PAL.coral, { at: [0, 1.15, 0] }).box(0.08, 0.36, 0.2, 0.03, PAL.sun, { at: [0.34, 1.4, 0.2] });
  const box = new Mesh(post.build().geometry, toyMat);
  box.position.set(2.6, is.ground.height(2.6, -0.8), -0.8);
  kit.still.add(box);
  is.ground.addCollider({ id: 'post', x: 2.6, z: -0.8, r: 0.35, top: 1.4 });
  return kit.finish();
}

/** The puppy of the house, and the sheep who would like to see the treehouse. */
const installNeighbours: InstallToy = (is) => {
  const { folk } = is, dog = folk.add('dog', 5.2, 3.6, 0.2);
  folk.wish(dog, { id: 'fetch', ...bring(is, dog, ['ball0', 'ball1'], 'ball') });
  folk.wish(dog, { id: 'bone', ...dig(is, dog, { x: -9, z: 7.4 }, 'scoop') });
  const sheep = folk.add('sheep', 12.6, 1.8, -0.4);
  folk.wish(sheep, { id: 'treetrip', ...carry(is, sheep, { x: 16, z: -5.6 }, 'ride|heart') });
  commonEndless(is);
  return { id: 'neighbours', state: () => is.grow.state() };
};

export const home: IsleDef = {
  id: 'home',
  land,
  places: PLACES,
  roads: ROADS,
  field: {
    x0: -25.5,
    z0: -1.5,
    stuff: { kind: 'soil', color: 0xd9a884, deep: 0xba8468, dust: 0xe2b896, track: 0x9d705c, slope: 0.78, wet: false, depth: 1.1, relief: (_x, z) => Math.sin(z * 4.2) * 0.07 },
  },
  // An afternoon that is a little nearer to golden than anywhere else.
  look: {
    ...SUMMER,
    light: [{ ...SUMMER.light[0], sun: 0xffe6b8, sunI: 3, sky: 0xe0e6ff, low: 0xf9d3b0, fog: 0xffead2, zenith: 0x86c4f0, dir: [-0.62, 0.72, 0.6] }, GOLDEN, SUMMER.light[2]],
    turf: { base: 0xaedd80, high: 0xd6ee92, low: 0x86c97c, path: 0xf8dfb8 },
    leaves: { ...SUMMER.leaves, round: [0x74bb68, 0x97cf74, 0xbfe084] },
  },
  build,
  mini(b, high, stage) {
    const { house: h, garage: g, tower: t, tree } = PLACES;
    miniHouse(b, h.x, high(h.x, h.z), h.z, 0xfff0d6, 0xff9a86, 2);
    miniHouse(b, g.x - 1, high(g.x, g.z), g.z, 0xcfe8fb, 0xffc94d, 1.5);
    const ty = high(t.x, t.z);
    b.tube(1.9, 2.1, 7.4, 0xffe0ec, { at: [t.x + 1, ty + 3.6, t.z], seg: 14 }).cone(2.7, 3.8, 0xb99aee, { at: [t.x + 1, ty + 9.1, t.z], seg: 14 });
    const ry = high(tree.x, tree.z);
    b.tube(0.8, 1.1, 4, 0xb98a68, { at: [tree.x, ry + 2, tree.z], seg: 8 }).ball(3.2, 0x8fd07a, { at: [tree.x, ry + 5.6, tree.z], seg: 12 }).box(2.4, 2, 2, 0.2, PAL.coral, { at: [tree.x, ry + 4.6, tree.z + 2.6] });
    for (let i = 0; i < 3; i++) b.box(13, 0.5, 1.2, 0.2, 0xb98468, { at: [-11.5, high(-11, 7) + 0.5, 4.6 + i * 2.7] });
    if (stage > 0) miniHouse(b, RISES.flowers.x, high(RISES.flowers.x, RISES.flowers.z), RISES.flowers.z, 0xe0f4d2, PAL.pink, 1.3);
    if (stage > 1) miniHouse(b, RISES.cottage.x, high(RISES.cottage.x, RISES.cottage.z), RISES.cottage.z, 0xffe0ec, 0x7cc3ea, 1.4);
    if (stage > 2) { const p = RISES.pavilion, y = high(p.x, p.z); b.tube(3.2, 3.4, 0.6, 0xfffaf0, { at: [p.x, y + 0.4, p.z], seg: 14 }).tube(0.5, 0.5, 3.4, 0xfffaf0, { at: [p.x, y + 2, p.z], seg: 8 }).cone(4, 2.6, PAL.lilac, { at: [p.x, y + 4.8, p.z], seg: 14 }).ball(0.6, PAL.sun, { at: [p.x, y + 6.3, p.z], seg: 8 }); }
  },
  toys: [
    ['dig', together('dig', ['shovel', installShovel], ['castles', installCastles], ['kick', installKick])],
    ['paint', together('paint', ['brush', installBrush({ x: -12.6, z: -2.2 })], ['seeds', installSeeds({ x: 9.6, z: -1.6 })])],
    ['dress', installDress({ hats: { x: 11.4, z: -4.2 }, capes: { x: 4.4, z: -2.8 } })],
    ['neighbours', installNeighbours],
    ['stages', installStages],
    ['pulls', installPulls],
    ['ending', installEvening],
    ['bedtime', installBedtime],
  ],
  wishes: [['fetch', 'bone', 'treetrip'], ['flowerhouse', 'sniff', 'carrots'], ['cottage', 'rabbitball', 'cathop']],
  dock: { x: 23, z: 6.5, yaw: 0.9, length: 5.5 },
  title: { x: 0.4, y: 1.9, z: -1, dist: 19, pitch: 0.2, yaw: 0.05 },
  lantern: PLACES.lantern,
};

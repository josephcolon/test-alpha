/** The city: two streets of small bright houses, a square with a fountain, a tram, a park, a building ground. */
import '../../life/animals.ts';
import { carry, commonEndless, paint } from '../../life/asks.ts';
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
import { bandstand, hall, stall, townhouse } from '../../world/buildings.ts';
import { Kit } from '../../world/kit.ts';
import { SUMMER } from '../looks.ts';
import { miniHouse } from '../mini.ts';
import type { BuildSite, IsleDef } from '../types.ts';
import { RISES, installStages } from './stages.ts';
import { PLACES, ROADS, land } from './land.ts';
import { bench, cone, crane, fountain, tram } from './models.ts';

/** The row behind the high street, with three alleys (x -20, -11, 14) wide enough to drive through: x, z, wall, roof, floors, top, shop colour, still grey. */
const ROW: readonly (readonly [number, number, number, number, number, number, number | null, boolean])[] = [
  [-27.6, -8.6, 0xffd9b8, 0xff8a7a, 2, 0, null, false],
  [-23.4, -9.2, 0xcfe8fb, 0xb99aee, 3, 1, 0xffc94d, false],
  [-7.8, -9.6, 0xffd3dc, 0x7cc3ea, 3, 0, null, false],
  [-3.7, -9.8, 0xfff0c9, 0x8fdcb4, 2, 2, 0x8fdcb4, true],
  [6.8, -9.8, 0xd4f0dc, 0xff9fc4, 4, 3, null, false],
  [10.6, -9.6, 0xe6dcfa, 0xffb95e, 3, 1, 0xff9fc4, false],
  [24.2, -9.0, 0xffe3c2, 0x7cc3ea, 3, 3, null, true],
  [28.4, -8.2, 0xffd3dc, 0x8fdcb4, 2, 0, 0x7cc8ee, false],
];

function build(is: BuildSite): ReturnType<Kit['finish']> {
  const kit = new Kit(is, { round: 24, pine: 8, palm: 1, flowers: 150, tufts: 140, bushes: 34, lamps: 16 });
  const { garage: G, bakery: B, station: S, site, park, square } = PLACES;
  ROW.forEach(([x, z, wall, roof, floors, top, shop, grey], i) => kit.building('house' + i, townhouse(wall, roof, floors, top, shop), { x, z, grey }));

  const fix = kit.building('garage', hall(0xbfe3f7, 0xff9a86, PAL.sun), { x: G.x, z: G.z });
  is.bench.at(is.door({ id: 'garage', ...fix.front, icon: 'hammer', color: PAL.sun }), 'truck-garage');
  const bake = kit.building('bakery', hall(0xffe9c4, 0xff9fc4, PAL.mint), { x: B.x, z: B.z });
  is.bench.at(is.door({ id: 'bakery', ...bake.front, icon: 'cake', color: PAL.pink }), 'cake');
  const stop = kit.building('station', hall(0xe6dcfa, 0x8fdcb4, PAL.coral), { x: S.x, z: S.z });
  is.bench.at(is.door({ id: 'station', ...stop.front, icon: 'cape', color: PAL.mint }), 'dressing-tower');

  // The tram waits at its stop at the east end of the high street, out of everybody's way.
  kit.block({ id: 'tram', model: tram(), x: 21.8, z: -0.9, yaw: 1.5, w: 2.2, d: 10, h: 2.7, parts: ['body', 'belt', 'roof'] });
  kit.block({ id: 'crane', model: crane(), x: site.x + 11.4, z: site.z + 1.4, yaw: 0.5, w: 2.4, d: 2.4, h: 9, glow: false, shade: (b, at, yaw) => { b.crate(1, 9, 1, { at: at(0, 4.5, 0), rot: [0, yaw, 0] }); } });

  // The square: fountain, benches, a flower stall.
  const fy = is.ground.height(-6, 1), wet = fountain().mesh(toyMat, false), seats = new Builder();
  wet.position.set(-6.2, fy, 0.2);
  kit.still.add(wet);
  kit.shade.tube(1.7, 1.8, 0.6, 0, { at: [-6.2, fy + 0.3, 0.2], seg: 12 }).ball(0.7, 0, { at: [-6.2, fy + 1.8, 0.2], seg: 8 });
  is.ground.addCollider({ id: 'fountain', x: -6.2, z: 0.2, r: 1.85, top: 2, onBump: () => { is.fx.burst('drop', -6.2, fy + 2.2, 0.2, { n: 10, color: [0xffffff, 0xb8f0f6], size: 0.12, out: 1.6, up: 2.6, fall: 0.9, life: 0.9 }); is.sound.play('plip', { x: -6.2, z: 0.2 }); } });
  kit.building('flowers', stall(0xffe3c2, PAL.pink, 'flower'), { x: 4.9, z: 0.2, yaw: -0.2 });

  // The park: a bandstand, benches, big trees.
  const music = bandstand(0xffb95e, PAL.coral);
  kit.block({ id: 'bandstand', model: music.model, x: park.x - 2.4, z: park.z - 0.4, w: 0.1, d: 0.1, h: 0.1, parts: music.parts, glow: true, shade: (b, at) => { b.tube(3.3, 3.5, 1, 0, { at: at(0, 3.9, 0), seg: 14 }); } });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; is.ground.addCollider({ id: 'post', x: park.x - 2.4 + Math.cos(a) * 2.95, z: park.z - 0.4 + Math.sin(a) * 2.95, r: 0.12, top: 3 }); }
  for (const [x, z, yaw] of [[-13.4, 6.4, 0.2], [-10.6, 5.6, -0.1], [square.x + 3.8, 5.8, 0], [-13, 11.6, 0.4]] as const) {
    bench(seats, x, is.ground.height(x, z), z, yaw);
    is.ground.addCollider({ id: 'bench', x, z, r: 0.75, top: 0.9 });
  }
  kit.still.add(seats.mesh(toyMat, false));

  for (const [x, z, s] of [[-27.4, 5.4, 1.2], [-24.6, 12.2, 1.15], [-17.4, 11.6, 1.2], [-12.4, 8.8, 1.05], [-28.6, 9.6, 1], [-19.8, -13.4, 0.95], [4.6, -6.8, 0.85], [-0.4, 9.4, 1.05], [1.6, 13.2, 1.1], [31.4, -6.6, 1]] as const) kit.tree(0, x, z, s);
  for (const [x, z, s] of [[-20, -15, 1.1], [-12, -15.6, 1], [-2, -16.2, 1.1], [6, -16, 1.05], [14, -15.4, 1.1], [22, -14.4, 1]] as const) kit.tree(1, x, z, s);
  for (const [x, z] of [[-25, -1.9], [-17.4, -1.8], [-10.4, -2], [2.6, -2], [10.4, -1.9], [22.2, -6.2], [27.4, 4.4], [-9.4, 5], [1, 5], [-19.8, 3.4], [-4.6, 12.4]] as const) kit.lamp(x, z);
  kit.meadow(-22, 4.4, 2.4, 18, true, [0xff9fc4, 0xffffff]);
  kit.meadow(-15.6, 9, 2.4, 18, false, [0xffe066, 0xc9a8ff]);
  kit.meadow(-1, 12, 2.4, 16, true, [0xffb35e, 0xffe066]);
  kit.meadow(9, -0.6, 2.2, 16, true, [0x9fd6ff, 0xffffff]);
  kit.meadow(-21, -1.2, 1.8, 12, true, [0xffb35e, 0xff9fc4]);
  kit.scatterBushes(20, -34, -18, 34, 17);
  kit.scatterRocks(10, -38, -22, 38, 21);
  kit.scatterTufts(-35, -20, 35, 18);

  is.props.define('cone', cone(), { r: 0.46, shape: 'wobble', mass: 1.1, bounce: 0.2, sink: 0.4 }, 8);
  kit.loose('cone', [[5.4, 3.6], [8.4, 3.5], [11.4, 3.5], [20.4, 3.4]]);
  kit.loose('beachball', [[-9.6, 7.4], [2.4, 7.6]], { name: 'ball' });
  kit.loose('barrel', [[-19.4, -5.9], [18.8, 12.4]]);
  kit.boat('sail', 8.4, 20.6, 1.1, 0xffffff, 0x7cc8ee);
  return kit.finish();
}

/** The cat who lives over the grey shop, and the dog of the square. */
const installNeighbours: InstallToy = (is) => {
  const { folk } = is, cat = folk.add('cat', -3.2, -6.6, 0.2), dog = folk.add('dog', 1.8, 4.4, -0.3);
  folk.wish(cat, { id: 'shopfront', ...paint(is, cat, is.paint.get('house3')!, 'greyhouse|house') });
  folk.wish(dog, { id: 'parktrip', ...carry(is, dog, PLACES.park, 'ride|flower', 5) });
  commonEndless(is);
  return { id: 'neighbours', state: () => is.grow.state() };
};

export const city: IsleDef = {
  id: 'city',
  land,
  places: PLACES,
  roads: ROADS,
  field: {
    x0: 2.5,
    z0: 1,
    stuff: { kind: 'ground', color: 0xf0c9a0, deep: 0xd9a478, dust: 0xf3d6b4, track: 0xb48a70, slope: 0.74, wet: false, depth: 1.2 },
  },
  look: {
    ...SUMMER,
    shore: { flat: 0xf6e6d0, deep: 0xe8cfb2, wet: 0xd3b79c, sea: 0xe8dcc4 },
    turf: { base: 0x9cdb94, high: 0xc2eda4, low: 0x78c890, path: 0xece2f2 },
    light: [{ ...SUMMER.light[0], fog: 0xd6e8fb, zenith: 0x6db6f2 }, SUMMER.light[1], SUMMER.light[2]],
  },
  build,
  mini(b, high, stage) {
    const tall = [[-26, 0xffd9b8, 0xff8a7a, 1.4], [-18, 0xcfe8fb, 0xb99aee, 2], [-10, 0xffd3dc, 0x7cc3ea, 1.6], [-2, 0xfff0c9, 0x8fdcb4, 1.3], [6, 0xd4f0dc, 0xff9fc4, 2.3], [14, 0xe6dcfa, 0xffb95e, 1.8], [22, 0xffe3c2, 0x7cc3ea, 1.5]] as const;
    for (const [x, wall, roof, floors] of tall) {
      const y = high(x, -9.4);
      b.box(5.6, 5 * floors, 5, 0.4, wall, { at: [x, y + 2.4 * floors, -9.4] }).box(6.2, 1.1, 5.6, 0.4, roof, { at: [x, y + 5 * floors, -9.4] });
      for (let i = 0; i < Math.round(floors * 2); i++) for (const s of [-1, 1]) b.box(1.3, 1.3, 0.3, 0.2, 0x8fc9ee, { at: [x + s * 1.35, y + 1.8 + i * 2.4, -6.85] });
    }
    // The tram and the crane, larger than life.
    b.box(10, 3, 3, 0.8, PAL.coral, { at: [-6, high(-6, 1) + 1.7, 1.4] }).box(10.1, 0.9, 3.1, 0.3, PAL.cream, { at: [-6, high(-6, 1) + 2.2, 1.4] });
    const cy = high(24, 8);
    b.box(1.3, 13, 1.3, 0.2, PAL.sun, { at: [24, cy + 6.4, 8] }).box(12, 1.1, 1.1, 0.2, PAL.sun, { at: [20.4, cy + 12.6, 8] }).box(2, 2, 2, 0.4, PAL.coral, { at: [24, cy + 11, 8.4] });
    miniHouse(b, -22, high(-22, 7), 7, 0xfffaf0, 0xffb95e, 1.3);
    if (stage > 0) miniHouse(b, RISES.ices.x, high(RISES.ices.x, RISES.ices.z), RISES.ices.z, 0xfff0c9, PAL.mint, 1.3);
    if (stage > 1) { const p = RISES.library, y = high(p.x, p.z); b.tube(1.6, 1.8, 6, 0xffe3c2, { at: [p.x, y + 3, p.z], seg: 12 }).cone(2.3, 3, PAL.sky, { at: [p.x, y + 7.4, p.z], seg: 12 }); }
    if (stage > 2) { const p = RISES.carousel, y = high(p.x, p.z); b.tube(3.2, 3.4, 0.6, 0xfffaf0, { at: [p.x, y + 0.4, p.z], seg: 14 }).tube(0.5, 0.5, 3.4, 0xfffaf0, { at: [p.x, y + 2, p.z], seg: 8 }).cone(4, 2.6, PAL.coral, { at: [p.x, y + 4.8, p.z], seg: 14 }).ball(0.6, PAL.sun, { at: [p.x, y + 6.3, p.z], seg: 8 }); }
  },
  toys: [
    ['dig', together('dig', ['shovel', installShovel], ['castles', installCastles], ['kick', installKick])],
    ['paint', together('paint', ['brush', installBrush({ x: -11.6, z: -1.2 })], ['seeds', installSeeds({ x: -16.4, z: 6 })])],
    ['dress', installDress({ hats: { x: 8.2, z: -6.4 }, capes: { x: -8.6, z: 5.8 } })],
    ['neighbours', installNeighbours],
    ['stages', installStages],
    ['pulls', installPulls],
    ['ending', installEvening],
    ['bedtime', installBedtime],
  ],
  wishes: [['shopfront', 'parktrip'], ['ices', 'icetrip', 'cellar'], ['library', 'dogball', 'otterhop']],
  dock: { x: 32.5, z: 4.6, yaw: 0.9, length: 5.5 },
  title: { x: -2.4, y: 2.4, z: -3.4, dist: 21, pitch: 0.18, yaw: 0.04 },
  lantern: PLACES.lantern,
};

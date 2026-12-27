/** The snow isle: warm windows, a frozen lake, a sledging hill, deep snow, northern lights at night. */
import './kinds.ts';
import { installBedtime } from '../../life/bedtime.ts';
import { installEvening } from '../../life/evening.ts';
import { installPulls } from '../../life/pulls.ts';
import type { InstallToy } from '../../island.ts';
import { PAL } from '../../render/palette.ts';
import { installKick } from '../../toys/build/kick.ts';
import { together } from '../../toys/build/shared.ts';
import { installShovel } from '../../toys/build/shovel.ts';
import { installDress } from '../../toys/dress/wardrobe.ts';
import { installBrush } from '../../toys/paint/brush.ts';
import { cabin, stall } from '../../world/buildings.ts';
import { Kit } from '../../world/kit.ts';
import { AFTERNOON, DUSK, GOLDEN } from '../looks.ts';
import { miniHouse } from '../mini.ts';
import type { BuildSite, IsleDef } from '../types.ts';
import { installAdventures } from './adventures.ts';
import { installAurora } from './aurora.ts';
import { PUDDLES, installBalls } from './balls.ts';
import { FAIR, installCarousel } from './carousel.ts';
import { installChicks } from './chicks.ts';
import { installCrystals } from './crystals.ts';
import { installFigures } from './figures.ts';
import { installHabits } from './habits.ts';
import { installSnowcat } from '../../toys/machines/index.ts';
import { installHole } from './hole.ts';
import { HOUSE, installIceWorks } from './iceworks.ts';
import { installLake } from './lake.ts';
import { LAKE, PLACES, ROADS, SPRING, land } from './land.ts';
import { LAMPS, installLanterns } from './lanterns.ts';
import { installRiders } from './riders.ts';
import { installSled } from './sled.ts';
import { installSpring } from './spring.ts';
import { WISHES, installNeighbours } from './stages.ts';
import { installStones } from './stones.ts';
import { offTrack } from './track.ts';

const SNOWY = 0xf6f8ff;

function build(is: BuildSite): ReturnType<Kit['finish']> {
  const kit = new Kit(is, { round: 1, pine: 44, palm: 1, flowers: 40, tufts: 90, bushes: 30 });
  const { shop, cabin: C, hut } = PLACES;

  const works = kit.building('shop', cabin(0xf2b48c, PAL.sky), { x: shop.x, z: shop.z, yaw: 0.08 });
  is.bench.at(is.door({ id: 'shop', ...works.front, icon: 'hammer', color: PAL.sky }), ['snow-machine', 'truck-garage']);
  const knit = kit.building('cabin', cabin(0xf0a6a0, PAL.sun), { x: C.x, z: C.z, yaw: -0.06 });
  is.bench.at(is.door({ id: 'cabin', ...knit.front, icon: 'cape', color: PAL.pink }), ['knitting']);
  kit.building('hut', cabin(0xc9b6ea, PAL.coral), { x: hut.x, z: hut.z, yaw: -0.25, grey: true });
  kit.building('cocoa', stall(0xffe3c2, PAL.coral, 'cup'), { x: 6.8, z: -3, yaw: -0.2 });

  const PINES = [[-28.4, -6.6, 1.1], [-20, -16.4, 1.15], [-10.4, -15.4, 1.1], [-3.4, -13.6, 1.1], [-5, -16.6, 0.95], [6.2, -14.8, 1.15], [9.4, -12.6, 0.95], [10.6, -16, 1.1], [20.6, -15.4, 1.2], [23.6, -12, 1.1], [26, -10, 0.95], [29.6, -2, 1.05], [0.4, 13.8, 1.05], [-1.6, 15.8, 0.95], [6.6, 14.4, 1.05], [10.4, 16, 1.1], [-28.6, -1.4, 1], [8.4, -4.8, 0.85], [27, 8.6, 1]] as const;
  for (const [x, z, s] of PINES) kit.tree(1, x, z, s);
  for (const [x, z] of [[-4.4, -3.2], [4.6, 2.8], [10.2, 13], [18, 10]] as const) kit.lamp(x, z);
  // Winter roses, few and dear.
  kit.meadow(-0.6, -4.4, 1.4, 8, true, [0xff9fc4, 0xffc2d8]);
  kit.meadow(9, -10.2, 1.4, 8, false, [0x9fc6ff, 0xc9a8ff]);
  kit.meadow(1.6, 8.6, 1.8, 12, true, [0xffd76e, 0xff9fc4]);
  kit.scatterBushes(10, -30, -18, 30, 17);
  kit.scatterRocks(9, -36, -22, 36, 22);
  kit.scatterTufts(-31, -20, 31, 18);

  kit.loose('barrel', [[-3.2, -9.6]]);
  kit.boat('rowboat', 13.4, 21.4, 0.6, 0xc0a5f5, null);
  return kit.finish();
}

/** Soft slow flakes round the camera. Decoration only: fewer when motion is reduced. */
const installFlakes: InstallToy = (is) => {
  const flake = { n: 1, color: [0xffffff, 0xeaf2ff], size: 0.11, out: 0.5, up: -1.1, fall: 0.05, life: 5.2, spread: 0.1 };
  let wait = 0;
  return {
    id: 'flakes',
    update(dt) {
      wait -= dt;
      if (wait > 0) return;
      wait = 0.13;
      const f = is.camera.focus;
      is.fx.burst('dot', f.x + is.rng.range(-15, 15), f.y + is.rng.range(4.5, 7), f.z + is.rng.range(-10, 9), flake);
    },
  };
};

export const snow: IsleDef = {
  id: 'snow',
  land,
  places: PLACES,
  roads: ROADS,
  field: {
    x0: -30,
    z0: 0,
    stuff: { kind: 'snow', color: 0xfbfcff, deep: 0xdce6fa, dust: 0xffffff, track: 0xa9bce0, slope: 0.95, wet: false, depth: 1.5, plough: 0.7, relief: (x, z) => 0.42 + 0.1 * Math.sin(x * 0.7) * Math.sin(z * 0.8 + 1) },
  },
  look: {
    shore: { flat: 0xeef3ff, deep: 0xd4e0f6, wet: 0xc2d0ea, sea: 0xcfe2f2 },
    turf: { base: 0xf8faff, high: 0xffffff, low: 0xe4ecfc, path: 0xd3d6ee },
    water: { shallow: 0xb9ecf0, mid: 0x74c7e6, deep: 0x4a8fd0 },
    light: [
      { ...AFTERNOON, sun: 0xfff0e2, sunI: 2.5, sky: 0xe6f0ff, low: 0xf4e6ee, hemiI: 1.62, fog: 0xf3dfee, zenith: 0x8fbdf0, dir: [-0.62, 0.66, 0.6] },
      { ...GOLDEN, sun: 0xffc9ae, sunI: 2.5, hemiI: 1.25, fog: 0xffcfd2, zenith: 0x9c9cec },
      { ...DUSK, sun: 0xd2ccf6, sunI: 1.1, sky: 0xb4bcea, low: 0xa596cc, hemiI: 1.2, fog: 0x9d97dc, zenith: 0x2c3a94 },
    ],
    aurora: 1,
    dust: 0xffffff,
    leaves: { round: [0xb9d6e8, 0xdcebf8, 0xffffff], pine: [0x6fb2ac, 0xa9d3d2, SNOWY], bush: [0xbcd2ec, 0xe2ebfa, 0xffffff], tuft: [0xb6d3d6, 0xc9e0e2, 0xe6f2f4] },
  },
  build,
  mini(b, high, stage) {
    const { shop: s, cabin: c, hut: h, slope } = PLACES;
    for (const [p, wall] of [[s, 0xf2b48c], [c, 0xf0a6a0], [h, 0xc9b6ea]] as const) miniHouse(b, p.x, high(p.x, p.z), p.z, wall, SNOWY, 1.8);
    b.tube(1, 1, 0.5, 0x8fd2f2, { at: [LAKE.x, high(LAKE.x, LAKE.z) + 0.25, LAKE.z], scale: [LAKE.rx, 1, LAKE.rz], seg: 26 });
    b.tube(1, 1, 0.5, 0x8fe3de, { at: [SPRING.x, high(SPRING.x, SPRING.z) + 0.3, SPRING.z], scale: [2.6, 1, 2.6], seg: 18 });
    // A snow figure as tall as a house, or nobody would see it.
    const y = high(-4, 6);
    b.ball(2.3, 0xffffff, { at: [-4, y + 1.8, 6], seg: 14 }).ball(1.6, 0xffffff, { at: [-4, y + 4.8, 6], seg: 12 }).ring(1.25, 0.4, PAL.coral, { at: [-4, y + 3.6, 6], rot: [Math.PI / 2, 0, 0], seg: 14 }).tube(0.8, 1, 1.4, PAL.sky, { at: [-4, y + 6.7, 6], seg: 12 }).cone(0.35, 1.1, PAL.orange, { at: [-4, y + 4.8, 8], rot: [Math.PI / 2, 0, 0], seg: 8 });
    // The sled on its hill.
    b.box(3, 0.7, 4.4, 0.3, PAL.coral, { at: [slope.x + 2, high(slope.x + 2, slope.z + 5) + 1, slope.z + 5], rot: [0.35, 0.8, 0] });
    if (stage > 0) b.ball(3.2, 0xbfe4fa, { at: [HOUSE.x, high(HOUSE.x, HOUSE.z), HOUSE.z], scale: [1, 0.95, 1], seg: 14 }).ball(1.1, PAL.sun, { at: [HOUSE.x, high(HOUSE.x, HOUSE.z) + 0.8, HOUSE.z + 2.7], seg: 9 });
    if (stage > 1) miniHouse(b, LAMPS.x, high(LAMPS.x, LAMPS.z), LAMPS.z, 0xffe9c9, 0x8fc7ee, 1.2);
    if (stage > 2) { const p = FAIR, y = high(p.x, p.z); b.tube(3.2, 3.4, 0.6, 0xd4ecfb, { at: [p.x, y + 0.4, p.z], seg: 14 }).tube(0.5, 0.5, 3.4, PAL.cream, { at: [p.x, y + 2, p.z], seg: 8 }).cone(4, 2.6, PAL.pink, { at: [p.x, y + 4.8, p.z], seg: 14 }).ball(0.6, PAL.sun, { at: [p.x, y + 6.3, p.z], seg: 8 }); }
  },
  toys: [
    ['riders', installRiders],
    ['dig', together('dig', ['shovel', installShovel], ['kick', installKick])],
    ['paint', together('paint', ['brush', installBrush(PUDDLES)])],
    ['dress', installDress({ hats: { x: 10.4, z: -4.6 }, capes: { x: -3, z: -6 } })],
    ['flakes', installFlakes],
    ['lake', installLake],
    ['figures', installFigures],
    ['balls', installBalls],
    ['spring', installSpring],
    ['lanterns', installLanterns],
    ['chicks', installChicks],
    ['stones', installStones],
    ['hole', installHole],
    ['sled', installSled],
    ['snowcat', installSnowcat],
    ['works', installIceWorks],
    ['aurora', installAurora],
    ['carousel', installCarousel],
    ['crystals', installCrystals],
    ['neighbours', installNeighbours],
    ['adventures', installAdventures],
    ['habits', installHabits],
    ['pulls', installPulls],
    ['ending', installEvening],
    ['bedtime', installBedtime],
  ],
  wishes: WISHES,
  dock: { x: 21.5, z: 12.9, yaw: 0.9, length: 5.5 },
  title: { x: -1.4, y: 1.9, z: -1.6, dist: 20, pitch: 0.19, yaw: 0 },
  lantern: PLACES.lantern,
};


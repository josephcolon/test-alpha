/** The snow isle: warm windows, a frozen lake, a sledging hill, deep snow, northern lights at night. */
import '../../life/animals.ts';
import { carry, commonEndless, paint, visit } from '../../life/asks.ts';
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
import { cabin, stall } from '../../world/buildings.ts';
import { Kit } from '../../world/kit.ts';
import { AFTERNOON, DUSK, GOLDEN } from '../looks.ts';
import { miniHouse } from '../mini.ts';
import type { BuildSite, IsleDef } from '../types.ts';
import { RISES, installStages } from './stages.ts';
import { LAKE, PLACES, ROADS, land } from './land.ts';
import { ice, snowFriend, snowball, spring } from './models.ts';

const SNOWY = 0xf6f8ff;

function build(is: BuildSite): ReturnType<Kit['finish']> {
  const kit = new Kit(is, { round: 1, pine: 44, palm: 1, flowers: 40, tufts: 90, bushes: 30 });
  const { shop, cabin: C, hut, spring: S } = PLACES;

  const works = kit.building('shop', cabin(0xf2b48c, PAL.sky), { x: shop.x, z: shop.z, yaw: 0.08 });
  is.bench.at(is.door({ id: 'shop', ...works.front, icon: 'hammer', color: PAL.sky }), 'truck-garage');
  const knit = kit.building('cabin', cabin(0xf0a6a0, PAL.sun), { x: C.x, z: C.z, yaw: -0.06 });
  is.bench.at(is.door({ id: 'cabin', ...knit.front, icon: 'cape', color: PAL.pink }), 'dressing-tower');
  kit.building('hut', cabin(0xc9b6ea, PAL.coral), { x: hut.x, z: hut.z, yaw: -0.25, grey: true });
  kit.building('cocoa', stall(0xffe3c2, PAL.coral, 'cup'), { x: 5.6, z: 1.4, yaw: -0.2 });

  const lake = ice(LAKE.rx, LAKE.rz).mesh(toyMat, false);
  lake.position.set(LAKE.x, LAKE.y + 0.02, LAKE.z);
  kit.still.add(lake);
  const warm = spring().mesh(toyMat, false), sy = is.ground.height(S.x + 2.4, S.z - 1.6);
  warm.position.set(S.x + 2.4, sy - 0.1, S.z - 1.6);
  kit.still.add(warm);
  is.ground.addCollider({ id: 'spring', x: S.x + 2.4, z: S.z - 1.6, r: 2.3, top: 0.8 });
  is.fx.addLight(S.x + 2.4, sy + 0.5, S.z - 1.6, 2.6, 0x7fe6e0, true, 0.6);
  for (const [x, z, yaw] of [[-3.4, 4.4, 0.4], [22.6, 5, -0.5]] as const) {
    const m = snowFriend().mesh(toyMat, false), y = is.ground.height(x, z);
    m.position.set(x, y - 0.05, z);
    m.rotation.y = yaw;
    kit.still.add(m);
    kit.shade.ball(0.85, 0, { at: [x, y + 0.7, z], seg: 8 }).ball(0.6, 0, { at: [x, y + 2, z], seg: 8 });
    is.ground.addCollider({ id: 'snowfriend', x, z, r: 0.85, top: 3, onBump: (_w, _x, _z, f) => { kit.shake('house', x, y + 2.6, z, f); } });
  }

  const PINES = [[-28, -7.4, 1.1], [-26.4, -15, 1.2], [-18, -15.6, 1.15], [-15.4, -13, 1], [-12.8, -10.6, 1.05], [-13.6, -16.2, 1.2], [-3.4, -13.6, 1.1], [-5, -16.4, 0.95], [6.2, -14.8, 1.15], [7.4, -11.8, 0.95], [10, -16, 1.1], [22, -15, 1.2], [25.4, -12.4, 1.1], [27.4, -9.6, 0.95], [20, -9.4, 1], [29.4, -1, 1.05], [27, 3, 0.95], [10, 7.6, 0.9], [0.4, 13.6, 1.05], [-1.6, 15.6, 0.95], [9.6, 14.6, 1.05], [12.4, 16, 1.1], [-13.8, -4.6, 0.9], [-28.6, -1.4, 1], [6.8, -3.4, 0.85]] as const;
  for (const [x, z, s] of PINES) kit.tree(1, x, z, s);
  for (const [x, z] of [[-4.6, -4], [3.4, -2.2], [-11, -2.8], [7.4, 3.2], [17.6, 8.2], [9.6, 11.6], [21.6, -3.4], [-17.6, -1.6]] as const) kit.lamp(x, z);
  // Winter roses, few and dear.
  kit.meadow(-0.6, -2.4, 1.8, 10, true, [0xff9fc4, 0xffc2d8]);
  kit.meadow(9, -5.8, 2, 12, false, [0x9fc6ff, 0xc9a8ff]);
  kit.meadow(4.6, 8.4, 2.2, 14, true, [0xffd76e, 0xff9fc4]);
  kit.scatterBushes(18, -30, -18, 30, 17);
  kit.scatterRocks(16, -36, -22, 36, 22);
  kit.scatterTufts(-31, -20, 31, 18);

  is.props.define('snowball', snowball(), { r: 0.7, shape: 'ball', mass: 1.1, bounce: 0.2, sink: 0.3 }, 6);
  kit.loose('snowball', [[2.8, 6.4], [-5.6, 2.4], [-18.6, -7]], { name: 'ball' });
  kit.loose('barrel', [[-12.2, -7], [6.8, -8.4]]);
  kit.loose('wobbler', [[12.6, 0.4], [14.4, 2], [16.6, 0]], { tints: [0xff9fc4, 0x8fd2f5, 0xffc94d] });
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

/** The fox, whose hut is still grey, and who has never been to the warm spring. */
const installNeighbours: InstallToy = (is) => {
  const { folk } = is, fox = folk.add('fox', 5.2, 4.8, 0.2), mouse = folk.add('mouse', 20.8, -1.6, -0.4);
  folk.wish(fox, { id: 'springtrip', ...carry(is, fox, PLACES.spring, 'ride|heart') });
  folk.wish(mouse, { id: 'hut', ...paint(is, mouse, is.paint.get('hut')!, 'greyhouse|house') });
  is.grow.endless({ id: 'hill', make: () => (fox.on || folk.openWish(fox) ? null : visit(is, fox, PLACES.slope, 'jump|heart')) });
  commonEndless(is);
  return { id: 'neighbours', state: () => is.grow.state() };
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
    const { shop: s, cabin: c, hut: h } = PLACES;
    for (const [p, wall] of [[s, 0xf2b48c], [c, 0xf0a6a0], [h, 0xc9b6ea]] as const) miniHouse(b, p.x, high(p.x, p.z), p.z, wall, SNOWY, 1.8);
    b.tube(1, 1, 0.5, 0x8fd2f2, { at: [LAKE.x, high(LAKE.x, LAKE.z) + 0.25, LAKE.z], scale: [LAKE.rx, 1, LAKE.rz], seg: 26 });
    // A snow figure as tall as a house, or nobody would see it.
    const y = high(-4, 6);
    b.ball(2.3, 0xffffff, { at: [-4, y + 1.8, 6], seg: 14 }).ball(1.6, 0xffffff, { at: [-4, y + 4.8, 6], seg: 12 }).ring(1.25, 0.4, PAL.coral, { at: [-4, y + 3.6, 6], rot: [Math.PI / 2, 0, 0], seg: 14 }).tube(0.8, 1, 1.4, PAL.sky, { at: [-4, y + 6.7, 6], seg: 12 }).cone(0.35, 1.1, PAL.orange, { at: [-4, y + 4.8, 8], rot: [Math.PI / 2, 0, 0], seg: 8 });
    if (stage > 0) miniHouse(b, RISES.skates.x, high(RISES.skates.x, RISES.skates.z), RISES.skates.z, 0xffd9e4, PAL.sky, 1.3);
    if (stage > 1) { const p = RISES.lookout, y = high(p.x, p.z); b.tube(1.6, 1.8, 6, 0xd9e6fb, { at: [p.x, y + 3, p.z], seg: 12 }).cone(2.3, 3, PAL.lilac, { at: [p.x, y + 7.4, p.z], seg: 12 }); }
    if (stage > 2) { const p = RISES.feast, y = high(p.x, p.z); b.tube(3.2, 3.4, 0.6, 0xfffaf0, { at: [p.x, y + 0.4, p.z], seg: 14 }).tube(0.5, 0.5, 3.4, 0xfffaf0, { at: [p.x, y + 2, p.z], seg: 8 }).cone(4, 2.6, PAL.sky, { at: [p.x, y + 4.8, p.z], seg: 14 }).ball(0.6, PAL.pink, { at: [p.x, y + 6.3, p.z], seg: 8 }); }
  },
  toys: [
    ['dig', together('dig', ['shovel', installShovel], ['castles', installCastles], ['kick', installKick])],
    ['paint', together('paint', ['brush', installBrush({ x: 6.6, z: 5 })])],
    ['dress', installDress({ hats: { x: 8.4, z: -1 }, capes: { x: -3, z: -4.6 } })],
    ['flakes', installFlakes],
    ['neighbours', installNeighbours],
    ['stages', installStages],
    ['pulls', installPulls],
    ['ending', installEvening],
    ['bedtime', installBedtime],
  ],
  wishes: [['springtrip', 'hut'], ['skates', 'skating', 'snowball'], ['lookout', 'mouseride', 'path']],
  dock: { x: 21.5, z: 12.9, yaw: 0.9, length: 5.5 },
  title: { x: -1.4, y: 1.9, z: -1.6, dist: 20, pitch: 0.19, yaw: 0 },
  lantern: PLACES.lantern,
};


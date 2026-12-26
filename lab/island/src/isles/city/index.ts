/**
 * The city: small, pastel and full of machines one works oneself. A crane and seven plots for houses,
 * a tram on its round, water to spray and mud to wash off; later a park with a painting wall and a
 * band, a car wash, a big wheel and a parade. City.ts says what the parts know about each other.
 */
import { installCrane } from '../../toys/machines/index.ts';
import '../../life/animals.ts';
import { installBedtime } from '../../life/bedtime.ts';
import { installEvening } from '../../life/evening.ts';
import { installPulls } from '../../life/pulls.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, toyMat, type V3 } from '../../render/toy.ts';
import { installCastles } from '../../toys/build/castle.ts';
import { installKick } from '../../toys/build/kick.ts';
import { together } from '../../toys/build/shared.ts';
import { installShovel } from '../../toys/build/shovel.ts';
import { installDress } from '../../toys/dress/wardrobe.ts';
import { installBrush } from '../../toys/paint/brush.ts';
import { installSeeds } from '../../toys/paint/seeds.ts';
import { hall, townhouse } from '../../world/buildings.ts';
import { Kit } from '../../world/kit.ts';
import { SUMMER } from '../looks.ts';
import { miniHouse } from '../mini.ts';
import type { BuildSite, IsleDef } from '../types.ts';
import './animals.ts';
import './icons.ts';
import { MAST, PAD, PALLET_SPOTS } from './crane.ts';
import { BINS } from './habits.ts';
import { LOT, PLACES, ROADS, land } from './land.ts';
import { bench, bin, cone, flatSides, fountainBowl, hydrant, mast, slab, stop } from './models.ts';
import { STOPS } from './pegs.ts';
import { rails } from './rails.ts';
import { RISES, installStages } from './stages.ts';
import { installMachines } from './toys.ts';
import { FOUNTAIN, HYDRANTS } from './water.ts';

/** The row behind the high street, with wide alleys to drive through: x, z, wall, roof, floors, top, shop colour. */
const ROW: readonly (readonly [number, number, number, number, number, number, number | null])[] = [
  [-27.4, -9, 0xffd9b8, 0xff8a7a, 2, 0, null],
  [-22.8, -9.6, 0xcfe8fb, 0xb99aee, 2, 1, 0xffc94d],
  [-6.8, -10, 0xffd3dc, 0x7cc3ea, 3, 0, null],
  [8.8, -10.2, 0xd4f0dc, 0xff9fc4, 3, 3, 0x8fdcb4],
  [24.2, -9.4, 0xffe3c2, 0x7cc3ea, 2, 3, null],
  [28.4, -8.8, 0xffd3dc, 0x8fdcb4, 2, 0, 0x7cc8ee],
];

function build(is: BuildSite): ReturnType<Kit['finish']> {
  const kit = new Kit(is, { round: 24, pine: 1, palm: 1, flowers: 130, tufts: 110, bushes: 26, lamps: 14 });
  const { garage: G, bakery: B, station: S } = PLACES;
  ROW.forEach(([x, z, wall, roof, floors, top, shop], i) => kit.building('house' + i, flatSides(townhouse(wall, roof, floors, top, shop)), { x, z }));

  const fix = kit.building('garage', hall(0xbfe3f7, 0xff9a86, PAL.sun), { x: G.x, z: G.z });
  is.bench.at(is.door({ id: 'garage', ...fix.front, icon: 'hammer', color: PAL.sun }), ['fashion-house', 'truck-garage']);
  const bake = kit.building('bakery', hall(0xffe9c4, 0xff9fc4, PAL.mint), { x: B.x, z: B.z });
  is.bench.at(is.door({ id: 'bakery', ...bake.front, icon: 'cake', color: PAL.pink }), ['cake']);
  const hold = kit.building('station', hall(0xe6dcfa, 0x8fdcb4, PAL.coral), { x: S.x, z: S.z });
  is.bench.at(is.door({ id: 'station', ...hold.front, icon: 'crane', color: PAL.mint }), STATION);

  // The mast stands behind the plots; its boom, magnet and pallets belong to crane.ts.
  const y = is.ground.height(MAST.x, MAST.z), still = new Builder();
  mast(still, [MAST.x, y, MAST.z]);
  kit.shade.crate(1, 11, 1, { at: [MAST.x, y + 5.5, MAST.z] });
  is.ground.addCollider({ id: 'mast', x: MAST.x, z: MAST.z, r: 1.05, top: 9, onBump: () => is.sound.play('knock', { x: MAST.x, z: MAST.z }) });
  for (const p of PALLET_SPOTS) {
    const h = is.ground.height(p.x, p.z);
    for (const k of [-0.7, 0, 0.7]) slab(still, 2.1, 0.12, 0.5, PAL.wood, { at: [p.x, h + 0.14, p.z + k] });
    for (const k of [-0.8, 0.8]) slab(still, 0.2, 0.14, 2, PAL.woodDark, { at: [p.x + k, h + 0.05, p.z] });
  }
  // Seven plots: pale squares with coloured corners, so that one sees where houses go.
  for (let i = 0; i < LOT.plots; i++) {
    const x = LOT.x + (i - (LOT.plots - 1) / 2) * LOT.step;
    slab(still, 1.66, 0.08, 1.72, i % 2 ? 0xfff3df : 0xf3ebff, { at: [x, y + 0.02, LOT.z] });
    still.ball(0.1, [PAL.coral, PAL.sun, PAL.mint, PAL.sky, PAL.lilac, PAL.pink, PAL.orange][i]!, { at: [x, y + 0.1, LOT.z + 0.98], seg: 7 });
  }
  const ph = is.ground.height(PAD.x, PAD.z);
  still.tube(1.75, 1.85, 0.16, PAL.sun, { at: [PAD.x, ph + 0.03, PAD.z], seg: 24 }).tube(1.45, 1.45, 0.06, PAL.cream, { at: [PAD.x, ph + 0.11, PAD.z], seg: 24 });
  still.box(0.5, 0.9, 0.4, 0.14, PAL.coral, { at: [PAD.x - 1.5, ph + 0.5, PAD.z - 0.9], rot: [0, 0.7, 0] }).pill(0.05, 0.4, PAL.cream, { at: [PAD.x - 1.6, ph + 1.15, PAD.z - 0.9], rot: [0, 0, 0.3], seg: 6 }).ball(0.14, PAL.sky, { at: [PAD.x - 1.68, ph + 1.4, PAD.z - 0.9], seg: 8 }).pill(0.05, 0.4, PAL.cream, { at: [PAD.x - 1.35, ph + 1.15, PAD.z - 0.8], rot: [0, 0, -0.3], seg: 6 }).ball(0.14, PAL.mint, { at: [PAD.x - 1.26, ph + 1.4, PAD.z - 0.8], seg: 8 });
  rails(still, ['west', 'high', 'east', 'harb'], is.ground);
  const on = (o: { x: number; z: number }): V3 => [o.x, is.ground.height(o.x, o.z), o.z];
  for (const o of STOPS) stop(still, o.shape, o.color, on(o));
  for (const o of BINS) bin(still, on(o));
  for (const o of HYDRANTS) hydrant(still, on(o));
  fountainBowl(still, on(FOUNTAIN));
  for (const [x, z, yaw] of [[-16.8, 7.8, 0.3], [1.2, 5.6, -0.1], [-1.4, 16.4, 0.2]] as const) {
    bench(still, x, is.ground.height(x, z), z, yaw);
    is.ground.addCollider({ id: 'bench', x, z, r: 0.75, top: 0.9 });
  }
  // All of the street is one mesh: it is in the picture nearly always, and then costs one call.
  is.scene.add(still.mesh(toyMat, false));

  for (const [x, z, s] of [[-28.4, 9.4, 1.15], [-26.6, 13.6, 1.1], [-20.6, 16.4, 1.1], [-17.6, -14.4, 0.95], [31.8, -7, 1], [7.6, 17, 1.05], [28.4, 14, 0.95]] as const) kit.tree(0, x, z, s);
  for (const [x, z, s] of [[-20, -15.4, 1.1], [-12, -16, 1], [-2, -16.6, 1.1], [6, -16.4, 1.05], [14, -15.8, 1.1], [22, -14.8, 1]] as const) kit.tree(0, x, z, s);
  for (const [x, z] of [[-25, -1.2], [-15.8, -1.6], [-9.4, 4.4], [1.4, 4.6], [6.2, -0.8], [15.8, -6.6], [22.2, -1], [26.2, 4.6], [-20.2, 4], [-6, 12.6], [-12.2, -6.4]] as const) kit.lamp(x, z);
  kit.meadow(-22, -1.2, 1.7, 12, true, [0xff9fc4, 0xffffff]);
  kit.meadow(-25.8, 7.6, 2.2, 14, false, [0xffe066, 0xc9a8ff]);
  kit.meadow(-10.6, 7.8, 2.2, 16, false, [0xffb35e, 0xffe066]);
  kit.meadow(6.6, 14.4, 2.2, 14, true, [0x9fd6ff, 0xffffff]);
  kit.meadow(-7.4, -7.4, 1.3, 9, false, [0xffb35e, 0xff9fc4]);
  kit.meadow(-3, -7.5, 1.2, 8, false, [0xffe066, 0xffffff]);
  kit.scatterBushes(14, -34, -19, 34, 18);
  kit.scatterTufts(-35, -21, 35, 20);

  is.props.define('cone', cone(), { r: 0.46, shape: 'wobble', mass: 1.1, bounce: 0.2, sink: 0.4 }, 8);
  kit.loose('cone', [[13, 12.2], [16.4, 12.6], [22.6, 12.4], [25, 5]]);
  kit.loose('beachball', [[-6.6, 8.6], [3.2, 9.8]], { name: 'ball' });
  kit.boat('sail', 12.4, 22, 1.1, 0xffffff, 0x7cc8ee);
  return kit.finish();
}
/** The big machine hall, and a bench for smaller things. */
const STATION = ['tall-machine', 'workbench'];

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
    // The tram and the crane, larger than life, and two houses under it.
    b.box(9, 3.4, 3, 0.8, PAL.coral, { at: [-8, high(-8, 1) + 1.9, 1.4] }).box(9.1, 0.9, 3.1, 0.3, PAL.cream, { at: [-8, high(-8, 1) + 2.4, 1.4] }).box(6, 1.4, 3, 0.5, PAL.sun, { at: [-16.4, high(-16, 1) + 1.2, 1.4] });
    const cy = high(22, 7);
    b.box(1.3, 14, 1.3, 0.2, PAL.sun, { at: [22, cy + 6.9, 5] }).box(13, 1.1, 1.1, 0.2, PAL.sun, { at: [18.4, cy + 13.6, 5] }).box(2.2, 2.2, 2.2, 0.4, PAL.coral, { at: [22, cy + 12, 5.4] }).box(0.3, 4, 0.3, 0.1, PAL.stoneDark, { at: [13.4, cy + 11.4, 5] }).box(3, 2.4, 3, 0.4, PAL.mint, { at: [13.4, cy + 8.4, 5] });
    miniHouse(b, 14, high(14, 10), 10, 0xffd3dc, 0x7cc3ea, 1.2);
    miniHouse(b, 21, high(21, 10.5), 10.5, 0xfff0c9, 0xff8a7a, 1.3);
    if (stage > 0) { const p = RISES.park, y = high(p.x, p.z); b.tube(3.4, 3.4, 0.7, 0xeac596, { at: [p.x, y + 0.4, p.z], seg: 12 }).tube(0.6, 0.6, 3.4, PAL.cream, { at: [p.x, y + 2, p.z], seg: 8 }).cone(4.4, 2.6, 0xffb95e, { at: [p.x, y + 4.8, p.z], seg: 12 }); }
    if (stage > 1) { const p = RISES.wash, y = high(p.x, p.z); for (const k of [-2.4, 2.4]) b.ring(2, 0.5, k < 0 ? PAL.pink : PAL.sky, { at: [p.x + k, y + 1.6, p.z], rot: [0, Math.PI / 2, 0], arc: Math.PI, seg: 12 }); }
    if (stage > 2) { const p = RISES.wheel, y = high(p.x, p.z); b.ring(4.4, 0.5, PAL.cream, { at: [p.x, y + 6, p.z], seg: 20 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; b.ball(1.1, [PAL.coral, PAL.sun, PAL.mint, PAL.sky, PAL.lilac, PAL.pink][i]!, { at: [p.x + Math.sin(a) * 4.4, y + 6 + Math.cos(a) * 4.4, p.z], seg: 8 }); } }
  },
  toys: [
    ['machines', installMachines],
    ['dig', together('dig', ['shovel', installShovel], ['castles', installCastles], ['kick', installKick])],
    ['paint', together('paint', ['brush', installBrush({ x: -12.4, z: -1 })], ['seeds', installSeeds({ x: -21.6, z: 13.4 })])],
    ['dress', installDress({ hats: { x: 5, z: -7.2 }, capes: { x: -20.2, z: -7 } })],
    ['tallcrane', installCrane],
    ['stages', installStages],
    ['pulls', installPulls],
    ['ending', installEvening],
    ['bedtime', installBedtime],
  ],
  wishes: [['firsthome', 'tramride', 'elebath', 'mudhouse'], ['bigpicture', 'bandplays', 'skybridge'], ['mudbath', 'shortcut', 'treasure', 'fishjet']],
  dock: { x: 32.5, z: 4.6, yaw: 0.9, length: 5.5 },
  title: { x: 3, y: 3, z: -2, dist: 25, pitch: 0.3, yaw: 0.04 },
  lantern: PLACES.lantern,
};

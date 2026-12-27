/** The seaside: a village on the green, a broken bridge, a big beach, a harbour and a lighthouse. */
import { installAdventures } from './adventures.ts';
import { installBedtime } from '../../life/bedtime.ts';
import { installEvening } from '../../life/evening.ts';
import { installPulls } from '../../life/pulls.ts';
import { installCastles } from '../../toys/build/castle.ts';
import { installKick } from '../../toys/build/kick.ts';
import { together } from '../../toys/build/shared.ts';
import { installShovel } from '../../toys/build/shovel.ts';
import { addArch } from '../../toys/dress/arch.ts';
import { installDress } from '../../toys/dress/wardrobe.ts';
import { installBrush } from '../../toys/paint/brush.ts';
import { installSeeds } from '../../toys/paint/seeds.ts';
import { SUMMER } from '../looks.ts';
import type { IsleDef } from '../types.ts';
import { installCoast } from './coast.ts';
import { miniHouse } from '../mini.ts';
import { PLACES, ROADS, land } from './land.ts';
import { installResidents } from './residents.ts';
import { buildSeaside } from './scenery.ts';
import { installStages } from './stages.ts';
import { installOwnBoat } from '../../toys/machines/sail.ts';
import { installBoat } from './toys/boat.ts';
import { installPond } from './toys/pond.ts';
import { installSeesaw } from './toys/seesaw.ts';
import { installSpan } from './toys/span.ts';

declare module '../../core/events.ts' {
  interface IslandEvents {
    'bridge:mended': { again: boolean };
    /** One more piece holds. */
    'bridge:piece': { n: number };
  }
}

export const seaside: IsleDef = {
  id: 'seaside',
  land,
  places: PLACES,
  roads: ROADS,
  field: {
    x0: -20,
    z0: 6,
    stuff: { kind: 'sand', color: 0xfbe3b4, deep: 0xf0cd93, dust: 0xf8e4bb, track: 0xad8e7b, slope: 0.68, wet: true, depth: 9 },
  },
  look: SUMMER,
  build: buildSeaside,
  mini(b, high, stage) {
    // The lighthouse on its own little isle, houses round the square, the mill on the hill.
    const L = PLACES.lighthouse, ly = high(L.x, L.z);
    for (let i = 0; i < 4; i++) b.tube(2.5 - i * 0.35, 2.85 - i * 0.35, 3.4, i % 2 ? 0xff8a7a : 0xfffaf0, { at: [L.x, ly + 1.5 + i * 3.4, L.z], seg: 14 });
    b.ball(1.9, 0xffd86e, { at: [L.x, ly + 14.4, L.z], seg: 12 }).cone(2.4, 2.2, 0xff8a7a, { at: [L.x, ly + 16.4, L.z], seg: 14 });
    for (const [x, z, roof] of [[-2, -4, 0xff8d7c], [7, -5.6, 0xffb95e], [-10, -5, 0x7cc3ea]] as const) miniHouse(b, x, high(x, z), z, 0xfff1dc, roof, 1.5);
    const mx = -22, mz = -12, my = high(mx, mz);
    b.tube(1.6, 2.4, 6.4, 0xfff1dc, { at: [mx, my + 3, mz], seg: 14 }).ball(2, 0x7cc3ea, { at: [mx, my + 6.4, mz], seg: 12 });
    for (let i = 0; i < 4; i++) b.box(1.3, 4.8, 0.3, 0.1, [0xff8d7c, 0xffd05e, 0x7fd6a8, 0xc3a6f5][i]!, { at: [mx - Math.sin(i * 1.571 + 0.4) * 3, my + 6.4 + Math.cos(i * 1.571 + 0.4) * 3, mz + 2.4], rot: [0, 0, i * 1.571 + 0.4] });
    for (const [i, c] of [0xff8a7a, 0xffc94d, 0x7cc8ee].entries()) b.cone(2.4, 1.5, c, { at: [-14 + i * 8, high(-14 + i * 8, 11) + 3.4, 11], seg: 10 }).tube(0.2, 0.2, 3.4, 0xfffaf0, { at: [-14 + i * 8, high(-14 + i * 8, 11) + 1.6, 11], seg: 5 });
    if (stage > 0) miniHouse(b, 11, high(10, 4), 4.6, 0xffe3c2, 0xff9fc4, 1.2);
    if (stage > 1) for (const [x, c] of [[-27, 0xff8d7c], [-31, 0x7cc3ea]] as const) miniHouse(b, x, high(x, 1), 1, 0xffd3dc, c, 1.2);
    if (stage > 2) b.tube(3, 3, 3, 0xfffaf0, { at: [8, high(8, -13) + 1.5, -13], seg: 10 }).cone(4.4, 3, 0xffb95e, { at: [8, high(8, -13) + 4.4, -13], seg: 14 });
  },
  toys: [
    ['bridge', together('bridge', ['span', installSpan], ['boat', installBoat], ['own', installOwnBoat(0)])],
    ['dig', together('dig', ['shovel', installShovel], ['pond', installPond], ['castles', installCastles], ['seesaw', installSeesaw], ['kick', installKick])],
    ['paint', together('paint', ['brush', installBrush({ x: -2.4, z: 0 })], ['seeds', installSeeds({ x: 3.2, z: 4.9 })])],
    ['dress', installDress({ hats: { x: -10.2, z: 0 }, capes: { x: -6.4, z: 0.5 }, arch: { x: 2.15, z: -7.4 } })],
    ['residents', installResidents],
    ['coast', installCoast],
    ['stages', installStages],
    ['pulls', installPulls],
    ['ending', installEvening],
    ['bedtime', installBedtime],
    ['adventures', installAdventures],
  ],
  wishes: [
    ['house', 'ball', 'pool', 'castle', 'meadow', 'hoghat', 'puffin', 'shine', 'ducks'],
    ['stand', 'treat', 'dune'],
    ['hut', 'mouseball', 'bounce'],
    ['dance', 'song', 'nosegay'],
  ],
  dock: { x: 13.7, z: 5.6, yaw: 1.15, length: 5.5 },
  title: { x: -4.4, y: 1.7, z: 3.8, dist: 19, pitch: 0.2, yaw: 0.1 },
  lantern: { x: -5.6, z: 7.3 },
};

/**
 * How the farm grows, three times: a milk stand under the windmill, a silo in the west, and a
 * harvest pavilion by the field. First versions with ready-made wishes from life/asks.ts.
 */
import type { InstallToy } from '../../island.ts';
import '../../life/animals.ts';
import { bring, carry, dig, hop, paint, visit } from '../../life/asks.ts';
import { PAL } from '../../render/palette.ts';
import { bandstand, stall, tower } from '../../world/buildings.ts';
import { raiseBuilding, raisePavilion } from '../../world/late.ts';

export const RISES = {
  stand: { x: 19.2, z: -6.9 },
  silo: { x: -23.6, z: -5.8 },
  feast: { x: -4.6, z: 9.2 },
} as const;

export const installStages: InstallToy = (is) => {
  const { folk, grow } = is;

  // ---- 1: a milk stand, and the hedgehog who keeps it ----
  grow.at(1, { ...RISES.stand, build: () => {
    const at = RISES.stand;
    const stand = raiseBuilding(is, 'milkstand', stall(0xcfe8fb, PAL.sky, 'cup'), at.x, at.z, 0.2, { grey: true });
    const hog = folk.add('hedgehog', at.x - 2.6, at.z + 2.6, -0.3), goose = folk.by('goose');
    folk.wish(hog, { id: 'milkstand', ...paint(is, hog, stand.paint, 'greyhouse|house') });
    folk.wish(goose, { id: 'gooseride', ...carry(is, goose, { x: at.x, z: at.z + 2.8 }, 'ride|heart', 4) });
    folk.wish(hog, { id: 'furrow', ...dig(is, hog, { x: -13, z: 8.5 }, 'scoop') });
    return stand.mesh;
  } });

  // ---- 2: a round silo, and a rabbit ----
  grow.at(2, { ...RISES.silo, build: () => {
    const at = RISES.silo;
    const silo = raiseBuilding(is, 'silo', tower(0xf2e6d2, PAL.coral, PAL.sun, 5), at.x, at.z, 0, { grey: true });
    const rabbit = folk.add('rabbit', at.x + 3.4, at.z + 1.8, 0.5), sheep = folk.by('sheep');
    folk.wish(rabbit, { id: 'silo', ...paint(is, rabbit, silo.paint, 'greyhouse|house') });
    folk.wish(sheep, { id: 'sheepball', ...bring(is, sheep, ['ball0', 'ball1'], 'ball') });
    folk.wish(rabbit, { id: 'windmill', ...visit(is, rabbit, { x: 23.4, z: -6 }, 'mill|heart', 3.4) });
    return silo.mesh;
  } });

  // ---- 3: a pavilion for the harvest ----
  grow.at(3, { ...RISES.feast, dist: 28, build: () => {
    const at = RISES.feast, hall = raisePavilion(is, 'feast', bandstand(PAL.sun, PAL.coral), at.x, at.z);
    const rabbit = folk.by('rabbit'), goose = folk.by('goose'), hog = folk.by('hedgehog');
    folk.wish(rabbit, { id: 'rabbitfeast', ...carry(is, rabbit, at, 'ride|heart', 3.8) });
    folk.wish(hog, { id: 'hogfeast', ...carry(is, hog, at, 'ride|heart', 3.8) });
    folk.wish(goose, { id: 'feasthop', ...hop(is, goose) });
    return hall.mesh;
  } });
  return { id: 'stages', state: () => grow.state() };
};

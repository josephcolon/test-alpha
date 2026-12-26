/**
 * How the snow isle grows, three times: a skating stand by the lake, a look-out tower over the deep
 * snow, and a winter pavilion. First versions with ready-made wishes from life/asks.ts.
 */
import type { InstallToy } from '../../island.ts';
import '../../life/animals.ts';
import { bring, carry, dig, hop, paint, visit } from '../../life/asks.ts';
import { PAL } from '../../render/palette.ts';
import { bandstand, stall, tower } from '../../world/buildings.ts';
import { raiseBuilding, raisePavilion } from '../../world/late.ts';

export const RISES = {
  skates: { x: 7.4, z: -5.2 },
  lookout: { x: -11.6, z: 1.7 },
  feast: { x: -3, z: 9.8 },
} as const;

export const installStages: InstallToy = (is) => {
  const { folk, grow } = is, balls = ['ball0', 'ball1', 'ball2'];

  // ---- 1: a skating stand, and a rabbit ----
  grow.at(1, { ...RISES.skates, build: () => {
    const at = RISES.skates;
    const stand = raiseBuilding(is, 'skates', stall(0xffd9e4, PAL.sky, 'cone'), at.x, at.z, 0.15, { grey: true });
    const rabbit = folk.add('rabbit', at.x + 2.8, at.z + 2.2, 0.4), fox = folk.by('fox');
    folk.wish(rabbit, { id: 'skates', ...paint(is, rabbit, stand.paint, 'greyhouse|house') });
    folk.wish(fox, { id: 'skating', ...visit(is, fox, { x: 14.5, z: 1.4 }, 'jump|heart', 3) });
    folk.wish(rabbit, { id: 'snowball', ...bring(is, rabbit, balls, 'ball') });
    return stand.mesh;
  } });

  // ---- 2: a tower to look out from, and a goose ----
  grow.at(2, { ...RISES.lookout, build: () => {
    const at = RISES.lookout;
    const high = raiseBuilding(is, 'lookout', tower(0xd9e6fb, PAL.lilac, PAL.pink, 5), at.x, at.z, 0, { grey: true });
    const goose = folk.add('goose', at.x + 3.2, at.z + 1.6, 0.4), mouse = folk.by('mouse');
    folk.wish(goose, { id: 'lookout', ...paint(is, goose, high.paint, 'greyhouse|house') });
    folk.wish(mouse, { id: 'mouseride', ...carry(is, mouse, { x: at.x + 2.4, z: at.z + 2.8 }, 'ride|heart', 4) });
    folk.wish(goose, { id: 'path', ...dig(is, goose, { x: -14, z: 8 }, 'scoop') });
    return high.mesh;
  } });

  // ---- 3: a pavilion with lamps in the snow ----
  grow.at(3, { ...RISES.feast, dist: 28, build: () => {
    const at = RISES.feast, hall = raisePavilion(is, 'feast', bandstand(PAL.sky, PAL.pink), at.x, at.z);
    const rabbit = folk.by('rabbit'), goose = folk.by('goose'), mouse = folk.by('mouse');
    folk.wish(rabbit, { id: 'rabbitfeast', ...carry(is, rabbit, at, 'ride|heart', 3.8) });
    folk.wish(goose, { id: 'goosefeast', ...carry(is, goose, at, 'ride|heart', 3.8) });
    folk.wish(mouse, { id: 'feasthop', ...hop(is, mouse) });
    return hall.mesh;
  } });
  return { id: 'stages', state: () => grow.state() };
};

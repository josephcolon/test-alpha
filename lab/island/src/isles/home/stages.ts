/**
 * How home grows, three times: a flower house by the garden, a cottage in the west, and a pavilion
 * for feasts by the south shore. First versions with ready-made wishes from life/asks.ts.
 */
import type { InstallToy } from '../../island.ts';
import '../../life/animals.ts';
import { bring, carry, dig, hop, paint } from '../../life/asks.ts';
import { PAL } from '../../render/palette.ts';
import { bandstand, stall, townhouse } from '../../world/buildings.ts';
import { raiseBuilding, raisePavilion } from '../../world/late.ts';

export const RISES = {
  flowers: { x: -15.2, z: -4 },
  cottage: { x: -23.4, z: -2.2 },
  pavilion: { x: -4, z: 11.9 },
} as const;

export const installStages: InstallToy = (is) => {
  const { folk, grow } = is;

  // ---- 1: a flower house, and the rabbit who keeps it ----
  grow.at(1, { ...RISES.flowers, build: () => {
    const at = RISES.flowers;
    const shop = raiseBuilding(is, 'flowerhouse', stall(0xe0f4d2, PAL.pink, 'flower'), at.x, at.z, 0.15, { grey: true });
    const rabbit = folk.add('rabbit', at.x + 2.6, at.z + 2.4, 0.4), dog = folk.by('dog');
    folk.wish(rabbit, { id: 'flowerhouse', ...paint(is, rabbit, shop.paint, 'greyhouse|house') });
    folk.wish(dog, { id: 'sniff', ...carry(is, dog, { x: at.x, z: at.z + 2.8 }, 'ride|flower', 4) });
    folk.wish(rabbit, { id: 'carrots', ...dig(is, rabbit, { x: -14.5, z: 7 }, 'tip', -0.35) });
    return shop.mesh;
  } });

  // ---- 2: a cottage for a cat ----
  grow.at(2, { ...RISES.cottage, build: () => {
    const at = RISES.cottage;
    const house = raiseBuilding(is, 'cottage', townhouse(0xffe0ec, 0x7cc3ea, 1, 0), at.x, at.z, 0.3, { grey: true });
    const cat = folk.add('cat', at.x + 3, at.z + 2.4, 0.5), rabbit = folk.by('rabbit');
    folk.wish(cat, { id: 'cottage', ...paint(is, cat, house.paint, 'greyhouse|house') });
    folk.wish(rabbit, { id: 'rabbitball', ...bring(is, rabbit, ['ball0', 'ball1'], 'ball') });
    folk.wish(cat, { id: 'cathop', ...hop(is, cat) });
    return house.mesh;
  } });

  // ---- 3: a pavilion where everybody meets ----
  grow.at(3, { ...RISES.pavilion, dist: 28, build: () => {
    const at = RISES.pavilion, hall = raisePavilion(is, 'pavilion', bandstand(PAL.lilac, PAL.sun), at.x, at.z);
    const cat = folk.by('cat'), dog = folk.by('dog'), rabbit = folk.by('rabbit');
    folk.wish(cat, { id: 'catfeast', ...carry(is, cat, at, 'ride|heart', 3.8) });
    folk.wish(rabbit, { id: 'rabbitfeast', ...carry(is, rabbit, at, 'ride|heart', 3.8) });
    folk.wish(dog, { id: 'feasthop', ...hop(is, dog) });
    return hall.mesh;
  } });
  return { id: 'stages', state: () => grow.state() };
};

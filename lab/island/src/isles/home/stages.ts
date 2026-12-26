/**
 * How home grows, three times: a flower house by the garden, a cottage in the west, and a pavilion
 * with a table for feasts by the south shore. What the friends wish for is in wants.ts.
 */
import type { InstallToy } from '../../island.ts';
import '../../life/animals.ts';
import { bring, commonEndless, dig, hop, idleFriend, paint, toss, type Ask } from '../../life/asks.ts';
import type { Friend } from '../../life/friends.ts';
import { PAL } from '../../render/palette.ts';
import { Builder } from '../../render/toy.ts';
import { bandstand, stall, townhouse } from '../../world/buildings.ts';
import { raiseBuilding, raisePavilion } from '../../world/late.ts';
import { giftsOf } from './gifts.ts';
import type { PlantId } from './plants.ts';
import { cosy, decks, feast, giant, hatching, petMeal, showMe, treeTrip, wantsFrom } from './wants.ts';

export const RISES = {
  flowers: { x: -15.2, z: -4 },
  cottage: { x: -23.4, z: -2.2 },
  pavilion: { x: -4, z: 11.9 },
} as const;

/** A bone, as big as a dog dreams of it. */
function bone(): Builder {
  const b = new Builder();
  b.pill(0.16, 0.7, 0xfff6e4, { at: [0, 0, 0], rot: [0, 0, Math.PI / 2], seg: 8 });
  for (const s of [-1, 1]) for (const t of [-1, 1]) b.ball(0.21, 0xfff6e4, { at: [s * 0.52, t * 0.15, 0], seg: 9 });
  return b;
}

/** The puppy of the house, and the sheep who would like to see the treehouse. */
export const installNeighbours: InstallToy = (is) => {
  const { folk, grow, wishes } = is, dog = folk.add('dog', 5.2, 3.6, 0.2), sheep = folk.add('sheep', 12.6, 1.8, -0.4);

  folk.wish(dog, { id: 'snack', ...wantsFrom(is, dog, 'strawberry') });
  folk.wish(dog, { id: 'fetch', ...bring(is, dog, ['ball0', 'ball1'], 'ball') });
  // Something lies in the soil, and it is his.
  const at = { x: -9, z: 7.4 }, dug = dig(is, dog, at, 'scoop');
  is.props.define('bone', bone().build(), { r: 0.36, shape: 'ball', mass: 0.6, bounce: 0.3 }, 1);
  const show = (again: boolean): void => {
    const b = is.props.spawn('bone', { id: 'bone', x: again ? dog.homeX + 1.4 : at.x, z: again ? dog.homeZ + 0.8 : at.z });
    if (again) return;
    b.y = is.ground.height(at.x, at.z) + 0.6;
    is.sound.play('boing', { x: at.x, z: at.z });
    toss(is, b, dog.x + 1.2, dog.z + 0.8, 1.4, () => dog.joy(3));
  };
  folk.wish(dog, { id: 'bone', ...dug, grant: (again) => { show(again); dug.grant(again); } });
  folk.wish(sheep, { id: 'treetrip', ...treeTrip(is, sheep) });
  wishes.add({ id: 'egg', ...hatching(is) });

  // ---- For ever ----
  const somebody = (make: (f: Friend) => Ask | null) => (): Ask | null => { const f = idleFriend(is); return f && make(f); };
  const kinds: PlantId[] = ['strawberry', 'tulip', 'carrot', 'sunflower', 'corn', 'pumpkin'];
  let n = is.rng.int(0, 5);
  const next = (): PlantId => kinds[n++ % kinds.length]!;
  grow.endless({ id: 'garden', make: somebody((f) => wantsFrom(is, f, next())) });
  grow.endless({ id: 'cosy', make: somebody((f) => cosy(is, f)) });
  grow.endless({ id: 'showme', make: somebody((f) => showMe(is, f)) });
  grow.endless({ id: 'windows', make: somebody((f) => decks(is, f, 'window')) });
  grow.endless({ id: 'petmeal', make: () => petMeal(is, is.rng.pick(['strawberry', 'carrot', 'corn'] as const)) });
  grow.endless({ id: 'feasts', make: somebody((f) => (grow.stage === 3 ? feast(is, f, RISES.pavilion) : null)) });
  commonEndless(is);
  return { id: 'neighbours', state: () => is.grow.state() };
};

export const installStages: InstallToy = (is) => {
  const { folk, grow } = is;

  // ---- 1: a flower house, and the rabbit who keeps it ----
  grow.at(1, { ...RISES.flowers, build: () => {
    const at = RISES.flowers;
    const shop = raiseBuilding(is, 'flowerhouse', stall(0xe0f4d2, PAL.pink, 'flower'), at.x, at.z, 0.15, { grey: true });
    const rabbit = folk.add('rabbit', at.x + 2.6, at.z + 2.4, 0.4), dog = folk.by('dog'), sheep = folk.by('sheep');
    folk.wish(rabbit, { id: 'flowerhouse', ...paint(is, rabbit, shop.paint, 'greyhouse|house') });
    folk.wish(rabbit, { id: 'bouquet', ...wantsFrom(is, rabbit, 'tulip', 3) });
    folk.wish(dog, { id: 'windows', ...decks(is, dog, 'window') });
    folk.wish(sheep, { id: 'cosy', ...cosy(is, sheep) });
    return shop.mesh;
  } });

  // ---- 2: a cottage for a cat ----
  grow.at(2, { ...RISES.cottage, build: () => {
    const at = RISES.cottage;
    const house = raiseBuilding(is, 'cottage', townhouse(0xffe0ec, 0x7cc3ea, 1, 0), at.x, at.z, 0.3, { grey: true });
    const cat = folk.add('cat', at.x + 3, at.z + 2.4, 0.5), rabbit = folk.by('rabbit'), dog = folk.by('dog');
    folk.wish(cat, { id: 'cottage', ...paint(is, cat, house.paint, 'greyhouse|house') });
    folk.wish(rabbit, { id: 'giant', ...giant(is, rabbit) });
    folk.wish(cat, { id: 'lanterns', ...decks(is, cat, 'pumpkin') });
    folk.wish(dog, { id: 'sunny', ...wantsFrom(is, dog, 'sunflower') });
    return house.mesh;
  } });

  // ---- 3: a pavilion where everybody meets ----
  grow.at(3, { ...RISES.pavilion, dist: 28, build: () => {
    const at = RISES.pavilion, hall = raisePavilion(is, 'pavilion', bandstand(PAL.lilac, PAL.sun), at.x, at.z);
    const cat = folk.by('cat'), dog = folk.by('dog');
    giftsOf(is).table(at.x, at.z);
    folk.wish(cat, { id: 'feast', ...feast(is, cat, at) });
    folk.wish(dog, { id: 'feasthop', ...hop(is, dog) });
    return hall.mesh;
  } });
  return { id: 'stages', state: () => grow.state() };
};

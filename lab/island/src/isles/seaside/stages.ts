/**
 * How the seaside grows, three times: a treat stand on the beach road, beach huts behind the dunes,
 * and a pavilion to dance in. First versions; every wish here is a ready-made one from life/asks.ts.
 */
import type { InstallToy } from '../../island.ts';
import '../../life/animals.ts';
import { bring, carry, commonEndless, dig, hop, paint, thanks } from '../../life/asks.ts';
import { PAL } from '../../render/palette.ts';
import { Builder } from '../../render/toy.ts';
import { bandstand, stall, townhouse } from '../../world/buildings.ts';
import { raiseBuilding, raisePavilion } from '../../world/late.ts';

const STAND = { x: 9.6, z: 4.6 };
const HUTS = [{ x: -27.6, z: 5.6, wall: 0xffd3dc, roof: 0xff8d7c }, { x: -31, z: -3.6, wall: 0xcfeadf, roof: 0x7cc3ea }] as const;
const STAGE = { x: 7.4, z: -11.6 };

export const installStages: InstallToy = (is) => {
  const { folk, grow } = is, by = (kind: string) => folk.friends.find((f) => f.kind === kind)!;

  // ---- 1: a treat stand, and the mouse who keeps it ----
  grow.at(1, { ...STAND, build: () => {
    const stand = raiseBuilding(is, 'stand', stall(0xffe3c2, PAL.coral, 'cone'), STAND.x, STAND.z, 0.1, { grey: true });
    const mouse = folk.add('mouse', STAND.x - 2.4, STAND.z + 1.6, 0.4);
    folk.wish(mouse, { id: 'stand', ...paint(is, mouse, stand.paint, 'greyhouse|house') });
    folk.wish(by('otter'), { id: 'treat', ...carry(is, by('otter'), { x: STAND.x, z: STAND.z + 2.6 }, 'ride|heart', 4) });
    folk.wish(by('rabbit'), { id: 'dune', ...dig(is, by('rabbit'), { x: -2.5, z: 14.5 }, 'tip', -0.35) });
    return stand.mesh;
  } });

  // ---- 2: beach huts at the west shore ----
  grow.at(2, { x: HUTS[0].x, z: HUTS[0].z, dist: 30, build: () => {
    const [a, b] = HUTS.map((h, i) => raiseBuilding(is, 'hut' + i, townhouse(h.wall, h.roof, 1, i ? 3 : 0), h.x, h.z, i ? 0.4 : 0.1, { grey: i === 0 }));
    const cat = folk.add('cat', HUTS[0].x + 2.6, HUTS[0].z + 1.4, 0.6), balls = ['ball0', 'ball1', 'ball2'];
    folk.wish(cat, { id: 'hut', ...paint(is, cat, a!.paint, 'greyhouse|house') });
    folk.wish(by('mouse'), { id: 'mouseball', ...bring(is, by('mouse'), balls, 'ball') });
    folk.wish(by('hedgehog'), { id: 'bounce', ...hop(is, by('hedgehog')) });
    return [a!.mesh, b!.mesh];
  } });

  // ---- 3: a pavilion with lamps and a floor ----
  grow.at(3, { ...STAGE, dist: 30, build: () => {
    const hall = raisePavilion(is, 'pavilion', bandstand(0xffb95e, PAL.pink), STAGE.x, STAGE.z);
    const cat = by('cat'), hog = by('hedgehog');
    folk.wish(cat, { id: 'dance', ...carry(is, cat, STAGE, 'ride|heart', 3.6) });
    folk.wish(by('mouse'), { id: 'song', ...hop(is, by('mouse')) });
    const flowers = new Builder();
    for (let i = 0; i < 9; i++) flowers.ball(0.2, [PAL.pink, PAL.sun, PAL.white][i % 3]!, { at: [Math.cos(i * 0.7) * 0.55, 0.5 + (i % 2) * 0.12, Math.sin(i * 0.7) * 0.55], seg: 7 });
    flowers.tube(0.62, 0.5, 0.5, PAL.sky, { at: [0, 0.25, 0], seg: 14 });
    folk.wish(hog, { id: 'nosegay', ...carry(is, hog, { x: STAGE.x - 1, z: STAGE.z + 4.4 }, 'ride|flower', 4), grant: (again) => {
      hog.home(STAGE.x - 1, STAGE.z + 4.4);
      if (again) hog.put(STAGE.x - 1, STAGE.z + 4.4);
      else if (hog.on) hog.leave(hog.x, hog.z);
      folk.rise(flowers, STAGE.x + 3.9, STAGE.z + 2.2, again);
      thanks(is, hog)(again);
    } });
    return hall.mesh;
  } });

  commonEndless(is);
  return { id: 'stages', state: () => grow.state() };
};

/**
 * How the city grows, three times: an ice cream stand by the building ground, a library tower in the
 * south, and a carousel. First versions with ready-made wishes from life/asks.ts.
 */
import type { InstallToy } from '../../island.ts';
import '../../life/animals.ts';
import { bring, carry, dig, hop, paint } from '../../life/asks.ts';
import { PAL } from '../../render/palette.ts';
import { stall, tower } from '../../world/buildings.ts';
import { raiseBuilding } from '../../world/late.ts';
import { Mesh } from 'three';
import { bigMat } from '../../render/toy.ts';
import { carouselFloor, carouselTop } from './models.ts';

export const RISES = {
  ices: { x: 17, z: 3.6 },
  library: { x: -8.6, z: 13 },
  carousel: { x: 9, z: 4.7 },
} as const;

export const installStages: InstallToy = (is) => {
  const { folk, grow } = is, balls = ['ball0', 'ball1'];
  let turning: Mesh | null = null;

  // ---- 1: an ice cream stand, and the mouse who keeps it ----
  grow.at(1, { ...RISES.ices, build: () => {
    const at = RISES.ices;
    const stand = raiseBuilding(is, 'ices', stall(0xfff0c9, PAL.mint, 'cone'), at.x, at.z, -0.1, { grey: true });
    const mouse = folk.add('mouse', at.x - 2.8, at.z + 1.4, -0.3), cat = folk.by('cat');
    folk.wish(mouse, { id: 'ices', ...paint(is, mouse, stand.paint, 'greyhouse|house') });
    folk.wish(cat, { id: 'icetrip', ...carry(is, cat, { x: at.x, z: at.z + 2.6 }, 'ride|heart', 4) });
    folk.wish(mouse, { id: 'cellar', ...dig(is, mouse, { x: 15, z: 9 }, 'scoop') });
    return stand.mesh;
  } });

  // ---- 2: a round library, and an otter who reads ----
  grow.at(2, { ...RISES.library, build: () => {
    const at = RISES.library;
    const house = raiseBuilding(is, 'library', tower(0xffe3c2, PAL.sky, PAL.coral, 5), at.x, at.z, 0, { grey: true });
    const otter = folk.add('otter', at.x + 3.2, at.z - 1, 0.4), dog = folk.by('dog');
    folk.wish(otter, { id: 'library', ...paint(is, otter, house.paint, 'greyhouse|house') });
    folk.wish(dog, { id: 'dogball', ...bring(is, dog, balls, 'ball') });
    folk.wish(otter, { id: 'otterhop', ...hop(is, otter) });
    return house.mesh;
  } });

  // ---- 3: a carousel that turns by itself ----
  grow.at(3, { ...RISES.carousel, build: () => {
    const at = RISES.carousel, y = is.ground.height(at.x, at.z);
    const floor = new Mesh(carouselFloor().geometry, bigMat), top = new Mesh(carouselTop().geometry, bigMat);
    floor.position.set(at.x, y, at.z);
    floor.receiveShadow = true;
    floor.add(top);
    is.scene.add(floor);
    is.ground.addCollider({ id: 'carousel', x: at.x, z: at.z, r: 2.5, top: 4, onBump: () => is.sound.play('chime', { x: at.x, z: at.z, gain: 0.5 }) });
    is.fx.addLight(at.x, y + 0.12, at.z + 2.9, 2.8, 0xffb95e, true, 0.5);
    turning = top;
    const near = { x: at.x - 0.6, z: at.z + 3.8 }, mouse = folk.by('mouse'), otter = folk.by('otter'), cat = folk.by('cat');
    folk.wish(mouse, { id: 'mousefair', ...carry(is, mouse, near, 'ride|heart', 4) });
    folk.wish(otter, { id: 'otterfair', ...carry(is, otter, near, 'ride|heart', 4) });
    folk.wish(cat, { id: 'fairhop', ...hop(is, cat) });
    return floor;
  } });
  return {
    id: 'stages',
    update: (dt) => { if (turning) turning.rotation.y += dt * (is.reduced ? 0.12 : 0.4); },
    state: () => grow.state(),
  };
};

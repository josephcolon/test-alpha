/**
 * Who asks for what on the snow isle, and how it grows. First: snow friends, the sled, the ice, a
 * grey hut. Then the ice works open by the lake; then the lantern stall by the warm spring; then the
 * ice carousel under the hill. After that the wishes never end, and are drawn from the same toys.
 */
import type { InstallToy } from '../../island.ts';
import { commonEndless, idleFriend, paint, type Ask } from '../../life/asks.ts';
import type { Friend } from '../../life/friends.ts';
import * as ask from './asks.ts';
import { FAIR } from './carousel.ts';
import { hubOf } from './hub.ts';
import { HOUSE } from './iceworks.ts';
import { SPRING } from './land.ts';

/** The wishes that count towards each bloom. */
export const WISHES = [['snowpal', 'sledride', 'icedraw', 'hut'], ['icehouse', 'brightpal', 'curling', 'fishing'], ['bath', 'icelamps', 'bigjump', 'aurora']] as const;

export const installNeighbours: InstallToy = (is) => {
  const { folk, grow } = is, hub = hubOf(is);
  const fox = folk.add('fox', -1.6, 6.6, 0.2), penguin = folk.add('penguin', 17.4, 7.6, 0.6), mouse = folk.add('mouse', 11.4, 7.6, 0.3), bear = folk.add('bearcub', 23.6, -4, -0.4);

  folk.wish(fox, { id: 'snowpal', ...ask.wholePal(is, fox) });
  folk.wish(penguin, { id: 'sledride', ...ask.sledRide(is, penguin) });
  folk.wish(mouse, { id: 'icedraw', ...ask.draw(is, mouse, 2) });
  folk.wish(bear, { id: 'hut', ...paint(is, bear, is.paint.get('hut')!, 'greyhouse|house') });

  // ---- 1: blue ice to build with ----
  grow.at(1, { x: HOUSE.x + 5, z: HOUSE.z - 3, dist: 32, build: () => {
    const rises = hub.works!.found();
    folk.wish(bear, { id: 'icehouse', ...ask.iceBlocks(is, bear, 18) });
    folk.wish(fox, { id: 'brightpal', ...ask.dyed(is, fox, 3) });
    folk.wish(penguin, { id: 'curling', ...ask.curl(is, penguin) });
    folk.wish(hub.hole!.seal, { id: 'fishing', ...ask.fishFor(is, hub.hole!.seal, 3) });
    return rises;
  } });

  // ---- 2: warm water, lanterns of ice, and what the evening is good for ----
  grow.at(2, { x: SPRING.x + 2, z: SPRING.z + 1, build: () => {
    const rises = hub.lanterns!.found();
    folk.wish(mouse, { id: 'bath', ...ask.bathe(is, mouse) });
    folk.wish(penguin, { id: 'icelamps', ...ask.light(is, penguin) });
    folk.wish(bear, { id: 'bigjump', ...ask.sledRide(is, bear, true) });
    folk.wish(fox, { id: 'aurora', ...ask.lights(is, fox) });
    return rises;
  } });

  // ---- 3: the carousel ----
  grow.at(3, { ...FAIR, dist: 24, build: () => {
    const rises = hub.carousel!.found();
    folk.wish(mouse, { id: 'carousel', ...ask.ride(is, mouse) });
    folk.wish(hub.hole!.seal, { id: 'juggle', ...ask.juggle(is) });
    folk.wish(fox, { id: 'choir', ...ask.choir(is, fox) });
    folk.wish(bear, { id: 'icearch', ...ask.iceBlocks(is, bear, 10, 'icecut|sled') });
    return rises;
  } });

  // ---- And then for ever ----  Never something that has not come to the isle yet.
  const somebody = (make: (f: Friend) => Ask | null) => (): Ask | null => { const f = idleFriend(is); return f && make(f); }, { rng } = is;
  grow.endless({ id: 'pal', make: somebody((f) => ask.pal(is, f, rng.int(1, 3))) });
  grow.endless({ id: 'dressup', make: somebody((f) => ask.dressUp(is, f, rng.int(2, 4))) });
  grow.endless({ id: 'dyed', make: somebody((f) => ask.dyed(is, f, rng.int(1, 3))) });
  grow.endless({ id: 'sledagain', make: somebody((f) => ask.sledRide(is, f, rng.next() < 0.5)) });
  grow.endless({ id: 'drawing', make: somebody((f) => ask.draw(is, f, rng.int(1, 2))) });
  grow.endless({ id: 'curlagain', make: somebody((f) => (hub.stones!.inside < 2 ? ask.curl(is, f, rng.int(2, 3)) : null)) });
  grow.endless({ id: 'fishagain', make: somebody((f) => ask.fishFor(is, f, rng.int(1, 2))) });
  grow.endless({ id: 'poolmix', make: somebody((f) => ask.mixPool(is, f)) });
  grow.endless({ id: 'bathagain', make: somebody((f) => ask.bathe(is, f, 4)) });
  grow.endless({ id: 'lampagain', make: somebody((f) => (hub.lanterns!.open ? ask.light(is, f, rng.int(1, 3)) : null)) });
  // Only when it is evening anyway: nobody turns the day round for this one.
  grow.endless({ id: 'ribbon', make: somebody((f) => (is.day.night > 0.6 ? ask.lights(is, f) : null)) });
  grow.endless({ id: 'whirl', make: somebody((f) => (hub.carousel!.open ? ask.ride(is, f) : null)) });
  grow.endless({ id: 'sealball', make: () => { const s = hub.hole!.seal; return folk.openWish(s) || s.on ? null : ask.juggle(is); } });
  commonEndless(is);
  return { id: 'neighbours', state: () => grow.state() };
};

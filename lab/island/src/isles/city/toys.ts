/** Puts the city's machines together: one toy for the game, its parts stepped in this order. */
import type { InstallToy, Island } from '../../island.ts';
import { batches } from './batches.ts';
import type { City, Part } from './city.ts';
import { Crane } from './crane.ts';
import { Habits } from './habits.ts';
import { Mud } from './mud.ts';
import { Posts } from './posts.ts';
import { Site } from './site.ts';
import { Tiles } from './tiles.ts';
import { Traffic } from './traffic.ts';
import { Treasure } from './treasure.ts';
import type { Parade } from './parade.ts';
import type { Wash } from './wash.ts';
import { Water } from './water.ts';
import type { Wheel } from './wheel.ts';

export interface Whole extends City {
  habits: Habits;
  treasure: Treasure;
  /** These come with the blooms. */
  parade: Parade | null;
  wash: Wash | null;
  wheel: Wheel | null;
  /** What came with a bloom. Names are for state(). */
  parts: [string, Part][];
}

/** The city of the isle that is open now. */
const cities = new WeakMap<Island, Whole>();
export const cityOf = (is: Island): Whole => {
  const c = cities.get(is);
  if (!c) throw new Error('the machines of the city did not install');
  return c;
};

export const installMachines: InstallToy = (is) => {
  // The parts know each other through this one object, which is complete after the last line.
  const city = { is, onWet: [], mural: null, band: null, parade: null, wash: null, wheel: null, parts: [], ...batches(is.scene) } as unknown as Whole;
  city.posts = new Posts(is);
  city.water = new Water(city);
  city.mud = new Mud(city);
  city.site = new Site(city);
  city.crane = new Crane(city);
  city.treasure = new Treasure(city);
  city.traffic = new Traffic(city);
  city.tiles = new Tiles(city);
  city.habits = new Habits(city);
  cities.set(is, city);
  is.onLeave(() => { city.posts.leave('truck'); city.posts.leave('unicorn'); });
  const first: [string, Part][] = [['water', city.water], ['mud', city.mud], ['site', city.site], ['crane', city.crane], ['treasure', city.treasure], ['traffic', city.traffic], ['tiles', city.tiles], ['habits', city.habits]];
  return {
    id: 'machines',
    update(dt) {
      city.posts.update(dt);
      for (let i = 0; i < first.length; i++) first[i]![1].update?.(dt);
      for (let i = 0; i < city.parts.length; i++) city.parts[i]![1].update?.(dt);
    },
    draw() {
      // Houses, pallets, hook, treasures and the float all draw pieces of houses into the same batches.
      city.boxes.begin();
      city.balls.begin();
      city.casters.begin();
      city.site.begin();
      for (let i = 0; i < first.length; i++) first[i]![1].draw?.();
      for (let i = 0; i < city.parts.length; i++) city.parts[i]![1].draw?.();
      city.site.finish();
      city.boxes.finish();
      city.balls.finish();
      city.casters.finish();
    },
    state: () => ({ at: { truck: city.posts.at.truck?.id ?? null, unicorn: city.posts.at.unicorn?.id ?? null }, ...Object.fromEntries([...first, ...city.parts].map(([n, p]) => [n, p.state?.() ?? null])) }),
  };
};

/**
 * Who lives in the city, what they wish for, and how it grows:
 *   0  crane and plots, the tram, water and mud
 *   1  the park: a painting wall, a bandstand and a drum for parades
 *   2  the car wash, and a short cut for the tram with two switches
 *   3  the big wheel by the sea
 */
import type { InstallToy } from '../../island.ts';
import { bring, idleFriend, paint, seek, type Ask } from '../../life/asks.ts';
import type { Friend } from '../../life/friends.ts';
import { wishesIn } from '../../life/wishes.ts';
import { damp } from '../../core/math.ts';
import { PAL } from '../../render/palette.ts';
import { bandstand } from '../../world/buildings.ts';
import { raisePavilion } from '../../world/late.ts';
import { Asks } from './asks.ts';
import { Band, STAND } from './band.ts';
import type { Part } from './city.ts';
import { PAD } from './crane.ts';
import { LOT } from './land.ts';
import { Mural, WALL } from './mural.ts';
import { Parade } from './parade.ts';
import { cityOf, type Whole } from './toys.ts';
import { HOARD } from './treasure.ts';
import { AIMS } from './water.ts';
import { WASH, Wash } from './wash.ts';
import { WHEEL, Wheel } from './wheel.ts';

/** For the picture map: where the later parts stand. */
export const RISES = { park: STAND, wall: WALL, wash: WASH, wheel: WHEEL } as const;

/** The two levers of the short cut. */
class Levers implements Part {
  private readonly city: Whole;
  private readonly at = [{ x: 4.9, z: -2.1, west: true }, { x: 13.2, z: 0.2, west: false }] as const;
  private readonly lean = [0, 0];

  constructor(city: Whole) {
    this.city = city;
    const { is, traffic } = city;
    for (const o of this.at) {
      const act = { icon: 'switch', run: (): void => traffic.point(o.west, !(o.west ? traffic.cut.west : traffic.cut.east)) };
      is.interact.add({ id: 'switch', x: o.x, y: is.ground.height(o.x, o.z) + 1, z: o.z, size: 0.9, reach: 2.6, rank: 1.6, acts: { truck: act, unicorn: act } });
      is.ground.addCollider({ id: 'lever', x: o.x, z: o.z, r: 0.25, top: 1.6, onBump: act.run });
    }
  }

  update(dt: number): void {
    const { cut } = this.city.traffic;
    this.lean[0] = damp(this.lean[0]!, cut.west ? -0.6 : 0.6, 9, dt);
    this.lean[1] = damp(this.lean[1]!, cut.east ? 0.6 : -0.6, 9, dt);
  }

  draw(): void {
    const { is, boxes, balls } = this.city;
    for (let i = 0; i < 2; i++) {
      const o = this.at[i]!, a = this.lean[i]!, y = is.ground.height(o.x, o.z), sx = Math.sin(a), cy = Math.cos(a);
      boxes.put(0xc9bfe6, o.x, y + 0.12, o.z, 0.8, 0.24, 0.5);
      boxes.put(0xfff6e4, o.x + sx * 0.65, y + 0.1 + cy * 0.65, o.z, 0.14, 1.3, 0.14, 0, -a);
      balls.put(0xff8a7a, o.x + sx * 1.36, y + 0.1 + cy * 1.36, o.z, 0.28, 0.28, 0.28);
    }
  }
}

export const installStages: InstallToy = (is) => {
  const { folk, grow } = is, city = cityOf(is), { habits, site, crane, mud } = city, asks = new Asks(city);
  const { elephant, raccoon, cat } = habits;
  const mouse = folk.add('mouse', 9.4, 5.6, 0.4);

  // ---- 0 ----
  folk.wish(mouse, { id: 'firsthome', ...asks.home(mouse) });
  folk.wish(cat, { id: 'tramride', ...asks.tram(cat) });
  {
    const a = asks.shower(elephant, 'spray|wetelephant');
    folk.wish(elephant, { id: 'elebath', ...a, grant: (again) => {
      a.grant(again);
      // And now it is the elephant's turn.
      if (!again) is.tasks.after(1.6, () => { const w = is.party.lead, h = is.heroes[w].pos; habits.shower(h.x, h.z, w); });
    } });
  }
  if (!wishesIn(is.save).includes('mudhouse') && !mud.stained('house2')) mud.soil('house2');
  folk.wish(raccoon, { id: 'mudhouse', ...asks.clean(raccoon, 'house2') });

  // ---- 1: the park ----
  let pigeon: Friend | null = null, dog: Friend | null = null, parade: Parade | null = null;
  grow.at(1, { x: -18, z: 8.4, dist: 32, build: () => {
    const wall = (city.mural = new Mural(city)), band = (city.band = new Band(city)), p = (parade = city.parade = new Parade(city));
    const stand = raisePavilion(is, 'bandstand', bandstand(0xffb95e, PAL.coral), STAND.x, STAND.z);
    city.parts.push(['mural', wall], ['band', band], ['parade', p]);
    is.ground.collidersChanged();
    pigeon = folk.add('pigeon', WALL.x + 5.6, WALL.z + 2, -0.4);
    dog = habits.dog = folk.add('dog', STAND.x + 5.6, STAND.z - 1.6, -0.5);
    folk.wish(pigeon, { id: 'bigpicture', ...asks.mural(pigeon, 0.1, 2) });
    folk.wish(dog, { id: 'bandplays', ...asks.band(dog, 3) });
    folk.wish(mouse, { id: 'skybridge', ...asks.bridge(mouse) });
    return [stand.mesh, wall.root];
  } });

  // ---- 2: the wash and the short cut ----
  let wash: Wash | null = null;
  grow.at(2, { x: 7.4, z: 3.4, dist: 30, build: () => {
    const w = (wash = city.wash = new Wash(city));
    city.traffic.middle = true;
    city.traffic.pegs.addStop(11.6, -1.9, 0, 0x7fd0a2, 'up', -1);
    city.traffic.pegs.more(2);
    city.parts.push(['wash', w], ['levers', new Levers(city)]);
    folk.wish(dog!, { id: 'mudbath', ...asks.bath(dog!, w) });
    folk.wish(cat, { id: 'shortcut', ...asks.cut(cat) });
    folk.wish(raccoon, { id: 'treasure', ...treasure(raccoon) });
    folk.wish(elephant, { id: 'fishjet', ...asks.jet(elephant, 1, { x: AIMS[1].x - 0.6, z: AIMS[1].z + 0.4 }) });
    return w.root;
  } });

  // ---- 3: the wheel and the parade ----
  grow.at(3, { x: -1.6, z: 11.6, dist: 34, build: () => {
    const w = (city.wheel = new Wheel(city)), p = parade!;
    city.parts.push(['wheel', w]);
    folk.wish(dog!, { id: 'bigwheel', ...asks.wheel(dog!, w) });
    folk.wish(pigeon!, { id: 'firstparade', ...asks.parade(pigeon!, p) });
    folk.wish(mouse, { id: 'skytower', ...asks.tower(mouse) });
    grow.endless({ id: 'parade', make: some((f) => (p.on ? null : asks.parade(f, p))) });
    grow.endless({ id: 'wheel', make: some((f) => asks.wheel(f, w)) });
    return w.root;
  } });

  /** Dig up one of the three special pieces and put it on a house. */
  function treasure(f: Friend): Ask {
    const { treasure: T } = city, up = (): boolean => site.pieces.some((o) => o.kind > 4);
    return {
      icon: 'scoop|belltower', by: f, at: folk.over(f), done: up,
      goal: (w, o) => {
        const h = is.heroes[w].pos, at = T.next(h.x, h.z);
        if (at && !crane.treasures) {
          folk.digAt(w, o, at.x - 2.7, at.z + 0.2, at.x, at.z, 1.6);
          const dig = o.then!;
          const on = (left: number) => (v: 'truck' | 'unicorn'): void => { dig(v); if (left > 0) folk.whenFree(v, () => { if (!crane.treasures && T.next(at.x, at.z) === at) on(left - 1)(v); }); };
          o.then = on(3);
          return;
        }
        folk.to(o, PAD.x, PAD.z, 1.6, 1);
        o.then = (v) => {
          if (!crane.enter(v)) return;
          folk.stay(v, 20);
          let plot = 5;
          for (let i = LOT.plots - 1; i >= 0; i--) if (site.top(i) > 0 && site.top(i) < 5) plot = i;
          crane.buildSpecial(plot);
        };
      },
      help: () => {
        const h = is.heroes[is.party.lead].pos, at = T.next(h.x, h.z), i = HOARD.findIndex((o) => o === at);
        if (i >= 0 && !crane.treasures) T.up(i); else crane.buildSpecial(5);
      },
      grant: (again) => { if (!again) { f.joy(3); is.sound.play('tram', { x: LOT.x, z: LOT.z, pitch: 0.75 }); } },
    };
  }

  // ---- Afterwards: more of everything ----
  function some(make: (f: Friend) => Ask | null): () => Ask | null {
    return () => { const f = idleFriend(is); return f && !f.stay ? make(f) : null; };
  }
  grow.endless({ id: 'home', make: some((f) => (site.homes < LOT.plots && site.pieces.length < 38 ? asks.home(f) : null)) });
  grow.endless({ id: 'fronts', make: some((f) => asks.front(f)) });
  grow.endless({ id: 'lift', make: some((f) => (crane.busyHook ? null : asks.lift(f))) });
  grow.endless({ id: 'tram', make: some((f) => asks.tram(f, is.rng.int(1, 3))) });
  grow.endless({ id: 'shower', make: some((f) => asks.shower(f, f === elephant ? 'spray|wetelephant' : 'spray|heart')) });
  grow.endless({ id: 'splash', make: some((f) => {
    const list = is.scenery.houses.filter((h) => /^house\d$/.test(h.id) && h.awake && mud.stained(h.id) <= 0);
    if (!list.length) return null;
    const h = is.rng.pick(list);
    return mud.soil(h.id) ? asks.clean(f, h.id) : null;
  }) });
  grow.endless({ id: 'bath', make: some((f) => (wash ? asks.bath(f, wash) : null)) });
  grow.endless({ id: 'picture', make: some((f) => { const M = city.mural; if (!M) return null; const l = M.look(); return l.full > 0.7 ? null : asks.mural(f, 0.08, Math.min(6, l.colours + 1)); }) });
  grow.endless({ id: 'music', make: some((f) => { const B = city.band; return B && B.playing < 4 ? asks.band(f, B.playing + 1) : null; }) });
  grow.endless({ id: 'repaint', make: some((f) => { const list = is.scenery.houses.filter((h) => h.awake); return list.length ? paint(is, f, is.rng.pick(list), 'brush|house') : null; }) });
  grow.endless({ id: 'ball', make: some((f) => { const a = bring(is, f, ['ball0', 'ball1'], 'ball'); return a.done() ? null : a; }) });
  grow.endless({ id: 'seek', make: some((f) => seek(is, f, is.rng.pick([{ x: -9, z: 8 }, { x: 14, z: -1.2 }, { x: -20, z: -6.4 }, { x: 8, z: 15 }]))) });
  return { id: 'stages', state: () => grow.state() };
};

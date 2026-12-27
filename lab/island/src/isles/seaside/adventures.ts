/**
 * The adventures of the seaside. First the rabbit's house and a ball; then a boat of one's own, out to
 * the bell and the whale, and singing shells and a jewel; a pool and a castle for the otter, the
 * ducklings, the hedgehog's meadow; and last the light of the lighthouse, which wins the lantern.
 * What grows later (stages.ts) has adventures too, and after those come small stories for ever.
 */
import { WHO, type Who } from '../../core/types.ts';
import '../../guide/faces.ts';
import { each } from '../../guide/steps.ts';
import { faceOf } from '../../guide/faces.ts';
import { commonTales, fetchPaint, hopWith, showTo } from '../../guide/tales.ts';
import type { StepSpec } from '../../guide/types.ts';
import type { InstallToy } from '../../island.ts';
import { carry, idleFriend, paint } from '../../life/asks.ts';
import type { Friend } from '../../life/friends.ts';
import type { Goal } from '../../life/wishes.ts';
import { aboard } from '../../toys/build/shared.ts';
import { SHELLS, WX, WZ } from './coast.ts';
import { PLACES } from './land.ts';
import type { SeasideScenery } from './scenery.ts';
import { POND, ducks } from './toys/pond.ts';

const BOAT = { door: 'garage', project: 'boat-yard', picture: 'boat', caption: 'build a boat' } as const;
const JEWEL = { door: 'garage', project: 'jeweller', picture: 'hat:crown', action: 'sparkle', caption: 'make a jewel' } as const;
/** Pavilion, stand and beach: places to hide at, or to be driven to. */
const HIDES = [PLACES.square, PLACES.beach, PLACES.hill, { x: 1.5, z: -9.5 }, { x: -26, z: 2.4 }, { x: 13, z: -2.4 }];
const DANCE = { x: 7.4, z: -11.6 };

export const installAdventures: InstallToy = (is) => {
  const A = is.adventures, { step } = A, { folk } = is;
  const rabbit = (): Friend => folk.by('rabbit'), otter = (): Friend => folk.by('otter'), hog = (): Friend => folk.by('hedgehog'), puffin = (): Friend => folk.by('puffin');

  // ---- Both, and the first: a house gets its colours, and a ball to play with ----
  A.add({
    id: 'rabbit', order: 0, friend: rabbit,
    steps: [
      // First of all the wonder: a grey house, and colour. Hello is what the rabbit says by itself.
      fetchPaint(is),
      step.wish('house', { picture: 'house', caption: 'paint the house' }),
      step.wish('ball', { picture: 'ball', action: 'kick', caption: 'kick the ball' }),
      hopWith(is, rabbit()),
    ],
    payoff: () => rabbit().hop(5),
  });

  // ---- On the water: a boat, a bell, a whale ----
  const { boats } = is.scenery, spot = { x: 0, z: 0 };
  /** The boat they sit in, or else the one that is nearest to the children: it may lie anywhere after a trip. */
  const boat = (): number => {
    const p = is.heroes[is.party.lead].pos;
    let best = 0, bd = 1e9;
    for (let i = 0; i < boats.length; i++) { const b = boats[i]!.body, d = Math.hypot(b.x - p.x, b.z - p.z); if (d < bd) { bd = d; best = i; } }
    return best;
  };
  let mine = 0, bell = 0, rung = false, sang = false;
  is.events.on('bell', (e) => { if (e.i === bell) rung = true; });
  is.events.on('whale', () => { sang = true; });
  const getIn = (which: () => number): StepSpec => ({
    picture: 'boat', action: 'boat', caption: 'hop on board',
    begin: () => { mine = which(); },
    done: each(is, (w) => aboard[w]),
    target: (_w, o) => {
      // Beside it on the land or the pier. From there it is one jump, whatever the waves do.
      const b = boats[mine]!.body, t = is.interact.things.find((k) => k.id === 'ride' + mine);
      if (mine === 0 && Math.hypot(b.x + 37.5, b.z - 6.4) < 3) { spot.x = b.x; spot.z = 3.9; } else is.ground.nearestOpen(b.x, b.z, 1, spot);
      folk.to(o, spot.x, spot.z, 1.4, 1.6);
      folk.face(o, b.x, b.z);
      o.then = (v) => { t?.acts[v]?.run(v); };
    },
    help: (w) => { is.interact.things.find((k) => k.id === 'ride' + mine)?.acts[w]?.run(w); },
    // One sits in it: the other one comes along, and nobody swims after the boat.
    end: () => {
      if (!aboard.truck && !aboard.unicorn) return;
      for (const w of WHO) { const act = is.interact.things.find((k) => k.id === 'ride' + mine)?.acts[w]; if (!aboard[w] && !is.heroes[w].busy && act && (!act.can || act.can(w))) act.run(w); }
    },
  });
  const buoy = (i: number): ReturnType<typeof is.physics.find> => is.physics.find('buoy' + i);
  /** The bell that is nearest to the boat, and never the same twice while there is another one. */
  const nextBell = (): void => {
    const b = boats[mine]!.body, last = bell;
    let bd = 1e9;
    for (let i = 0; i < 7; i++) {
      const o = buoy(i), d = o ? Math.hypot(o.x - b.x, o.z - b.z) + (i === last && rung ? 40 : 0) : 1e9;
      if (d < bd) { bd = d; bell = i; }
    }
    rung = false;
  };
  const ringBell = (): StepSpec => ({
    picture: 'bell', action: 'bell', caption: 'ring the bell', near: 4.6, aboard: true,
    begin: nextBell,
    can: () => aboard.truck || aboard.unicorn,
    // They all have a bell: whichever one the child sees.
    also: (_w, at) => { for (let i = 0; i < 7; i++) { const b = buoy(i); if (b && at.on(b.x, b.y + 0.6, b.z, 1.3)) { bell = i; return true; } } return false; },
    done: () => rung,
    target: (_w, o) => {
      const b = buoy(bell);
      if (!b) return;
      folk.to(o, b.x, b.z, 2.4, 2);
      folk.face(o, b.x, b.z);
      o.then = (v) => { b.onBump?.(v, 2); };
    },
    help: (w) => { buoy(bell)?.onBump?.(w, 2); },
  });
  const callWhale = (): StepSpec => ({
    picture: 'whale', action: 'hello', caption: 'call the whale', near: 7.5, aboard: true,
    begin: () => { sang = false; },
    done: () => sang,
    target: (_w, o) => {
      // Where it is just now: it swims a slow round.
      const at = is.interact.things.find((k) => k.id === 'whale'), x = at?.x ?? WX, z = at?.z ?? WZ;
      folk.to(o, x, z, 5, 2.4);
      folk.face(o, x, z);
      o.then = (v) => is.interact.onHello(v);
    },
    help: (w) => is.interact.onHello(w),
  });
  /** Back to the land, both with one press by either: nobody has to find out how a boat is left. */
  const back = (): StepSpec => {
    const bring = (): void => { for (const v of WHO) if (aboard[v]) { is.heroes[v].idle = 0; is.heroes[v].goTo(p.x, p.z, { then: () => {} }); return; } };
    const p: { x: number; z: number } = { x: PLACES.pierLand.x, z: PLACES.pierLand.z };
    return {
      picture: 'shore', action: 'shore', caption: 'back to shore', aboard: true, /* From the land one press calls the boat, wherever one stands. */ near: (w) => (aboard[w] ? 0.1 : 99),
      can: () => aboard.truck || aboard.unicorn,
      begin: () => {
        // The pier, or the jetty of the ferry: whichever is nearer.
        const b = boats[mine]!.body, d = is.def.dock, near = Math.hypot(b.x - d.x, b.z - d.z) < Math.hypot(b.x - PLACES.pierLand.x, b.z - PLACES.pierLand.z);
        p.x = near ? d.x : PLACES.pierLand.x;
        p.z = near ? d.z : PLACES.pierLand.z;
      },
      done: () => !WHO.some((w) => aboard[w] || is.heroes[w].carried),
      target: (w, o) => { folk.to(o, p.x, p.z, 2, 1.6); /* Aboard the boat itself hears it; from the land one calls it. */ o.then = folk.sign('shore', bring); },
      help: bring,
    };
  };
  /** The whale's thanks: a rainbow of drops, seen from the boat and from the shore. */
  const fountain = (): void => { for (let i = 0; i < 6; i++) is.tasks.after(0.6 + i * 0.35, () => is.fx.burst('drop', WX, 2.2, WZ, { n: 14, color: [0xffffff, 0xcdf3fa, 0xffc3da, 0xffe59a, 0xc9f0c0], size: 0.2, out: 2.4, up: 6, fall: 0.8, life: 1.5 })); };
  const thanked = (): StepSpec => { const s = callWhale(); return { ...s, end: () => { if (sang) fountain(); } }; };
  A.add({ id: 'boat', order: 1, suits: 'truck', steps: [step.workshop(BOAT.door, BOAT.project, BOAT), getIn(() => 0), ringBell(), thanked(), back()] });

  // ---- Shells that sing, and a jewel to show ----
  const heard = [false, false, false, false, false];
  let from = 0, turn = 1;
  is.events.on('shell', (e) => { heard[e.i] = true; });
  const toShell = (o: Goal, i: number): void => {
    const [x, z] = SHELLS[i]!;
    folk.to(o, x, z, 1.4, 1.2);
    folk.face(o, x, z);
    o.then = (v) => { is.interact.things.find((t) => Math.hypot(t.x - x, t.z - z) < 0.5)?.acts[v]?.run(v); };
  };
  const shells = (): StepSpec => ({
    picture: 'song', action: 'song', caption: 'ring the shells', near: 2.2,
    begin: () => {
      heard.fill(false);
      // Along the row from the end where the children come.
      const p = is.heroes[is.party.lead].pos;
      turn = Math.abs(p.x - SHELLS[0]![0]) < Math.abs(p.x - SHELLS[4]![0]) ? 1 : -1;
      from = turn > 0 ? 0 : 4;
    },
    done: () => { for (let i = 0; i < 5; i++) if (!heard[i]) return false; return true; },
    progress: () => { let n = 0; for (let i = 0; i < 5; i++) if (heard[i]) n++; return n / 5; },
    target: (_w, o) => {
      let i = from;
      for (let k = 0; k < 4 && heard[i]; k++) i += turn;
      toShell(o, i);
    },
    // In any order: the one that was touched, as long as it has not sung yet.
    also: (_w, at) => { for (let i = 0; i < 5; i++) { const [x, z] = SHELLS[i]!; if (!heard[i] && at.on(x, is.ground.height(x, z) + 0.6, z, 1)) return (o) => { toShell(o, i); return !heard[i]; }; } return false; },
    help: (w) => { for (let i = 0; i < 5; i++) if (!heard[i]) { const [x, z] = SHELLS[i]!; is.interact.things.find((t) => Math.hypot(t.x - x, t.z - z) < 0.5)?.acts[w]?.run(w); return; } },
  });
  A.add({
    id: 'jewels', order: 1, suits: 'unicorn', friend: hog,
    steps: [shells(), step.workshop(JEWEL.door, JEWEL.project, JEWEL), showTo(is, hog())],
    payoff: () => hog().hop(4),
  });

  // ---- The otter: a pool, a castle, a splash ----
  const splash = (): void => {
    const f = otter();
    is.sound.play('splash', { x: f.x, z: f.z });
    is.ripples.poke(f.x, f.z, -0.14, 1.4);
    is.fx.burst('drop', f.x, f.y + 0.6, f.z, { n: 18, color: [0xffffff, 0xcdf3fa, 0x8fd2f5], size: 0.17, out: 2.4, up: 4, fall: 0.9, life: 1 });
  };
  A.add({
    id: 'otter', order: 2, suits: 'truck', friend: otter,
    steps: [step.wish('pool', { picture: 'pool' }), step.wish('castle', { picture: 'castle' }), step.hello(otter, { picture: 'face:otter', caption: 'splash together' }, splash)],
    payoff: splash,
  });

  // ---- The hedgehog: a meadow, a wreath, and the mill on the hill ----
  const wearsHat = (w: Who): boolean => { const c = is.heroes[w].slot.hat!.children; for (let i = 0; i < c.length; i++) if (c[i]!.visible) return true; return false; };
  const mill = is.paint.get('windmill');
  A.add({
    id: 'meadow', order: 2, suits: 'unicorn', friend: hog,
    steps: [
      fetchPaint(is),
      step.wish('meadow', { picture: 'flower' }),
      step.wish('hoghat', { picture: 'hat:wreath', action: (w) => (wearsHat(w) ? 'gift' : 'hat') }),
      step.ask({ picture: 'mill', caption: 'wake the windmill' }, () => {
        if (!mill || mill.awake) return null;
        // From the open side of the hill: in front of it the roof of the garage would hide them.
        return { ...paint(is, hog(), mill, 'mill'), goal: (w, o) => { folk.paintAt(w, o, -18.7, -11.4, 3, mill); folk.face(o, -22.4, -12.3); } };
      }),
    ],
    payoff: () => { if (mill) is.camera.glance(-22.4, -10, 2.4, 28); },
  });

  // ---- The ducklings: find them, dig, call ----
  const wish = step.wish('ducks');
  let found = false;
  const hello = (w: Who): void => { is.interact.onHello(w); is.heroes[w].jolt(0.6); ducks.call(); found = true; };
  const channel = (w: Who, o: Goal): void => wish.target(w, o);
  A.add({
    id: 'ducks', order: 3,
    steps: [
      { picture: 'ducklings', action: 'hello', caption: 'find the ducklings', /* In a later round they have long gone to sea. */ can: wish.can!, wish: wish.wish!, begin: () => { found = false; }, done: () => found || ducks.open || !wish.wish!(), help: hello, target: (_w, o) => { folk.to(o, POND.x + 2, POND.z - 3.6, 1.4, 1); folk.face(o, POND.x, POND.z); o.then = folk.sign('hello', hello); } },
      { picture: 'water', action: '', caption: 'make a river', can: wish.can!, wish: wish.wish!, done: () => ducks.open || !wish.wish!(), target: channel, help: wish.help! },
      { picture: 'ducklings', action: 'hello', caption: 'call the ducklings', can: wish.can!, wish: wish.wish!, done: wish.done, target: (w, o) => { channel(w, o); o.then = folk.sign('hello', hello); }, help: hello },
    ],
  });

  // ---- The last one: the puffin flies home, and the light goes round ----
  const L = PLACES.lighthouse, { beam } = is.scenery as SeasideScenery, flight = step.wish('puffin');
  let lit = false;
  A.add({
    id: 'light', order: 4, friend: puffin, lantern: true,
    steps: [
      { picture: 'face:puffin', action: 'puffinride', caption: 'fetch the puffin', can: flight.can!, wish: flight.wish!, done: () => !!puffin().on || flight.done(), target: flight.target, help: (w) => { if (!puffin().on) puffin().board(is.heroes[w]); } },
      { picture: 'lighthouse', action: 'lighthouse', caption: 'over the bridge', can: flight.can!, wish: flight.wish!, done: flight.done, target: flight.target },
      step.wish('shine', { picture: 'wakelight' }),
      {
        picture: 'lantern', action: 'lantern', caption: 'light the lamp', begin: () => { lit = false; }, done: () => lit,
        target: (_w, o) => {
          folk.to(o, L.x - 1, L.z + 4.6, 1.2, 2);
          folk.face(o, L.x, L.z);
          o.then = () => { lit = true; };
        },
        help: () => { lit = true; },
      },
    ],
    payoff: () => {
      // Golden light first, so that the beam can be seen going round.
      beam.show = 60;
      is.day.to(Math.max(is.day.t, 0.55), is.reduced ? 2 : 4);
      is.camera.cinema({ x: L.x, y: 4.4, z: L.z, dist: 24, pitch: 0.3, yaw: -0.2 }, 5);
      for (let i = 0; i < 5; i++) is.tasks.after(0.8 + i * 0.5, () => is.fx.burst('star', L.x, 8, L.z, { n: 12, color: [0xffd267, 0xfff0b8, 0xffffff], size: 0.3, out: 4, up: 2.6, fall: 0.25, life: 1.6 }));
    },
  });

  // ---- What has grown meanwhile ----
  /** Its wish is there, and so are the friends it needs: the stage alone is reached a second before they have moved in. */
  const grown = (wish: string) => (): boolean => is.wishes.list.some((w) => w.id === wish);
  A.add({ id: 'treats', order: 6, friend: () => folk.by('mouse'), when: grown('stand'), steps: [step.wish('stand', { picture: 'house' }), step.wish('treat', { picture: 'face:otter' }), step.wish('dune', { picture: 'tip' })] });
  A.add({ id: 'huts', order: 7, friend: () => folk.by('cat'), when: grown('hut'), steps: [step.wish('hut', { picture: 'house' }), step.wish('mouseball', { picture: 'ball', caption: 'kick the ball' }), step.wish('bounce', { picture: 'face:hedgehog' })] });
  A.add({ id: 'dance', order: 8, friend: () => folk.by('cat'), when: grown('dance'), steps: [step.wish('dance', { picture: 'face:cat' }), step.wish('nosegay', { picture: 'face:hedgehog' }), step.wish('song', { picture: 'face:mouse' })] });

  // ---- For ever ----
  A.endless('voyage', () => (is.day.night > 0.6 ? null : { id: 'voyage', steps: [getIn(boat), ringBell(), ringBell(), back()] }));
  A.endless('shells', () => { const f = idleFriend(is) ?? hog(); return { id: 'shells', friend: () => f, steps: [shells(), hopWith(is, f)] }; });
  A.endless('whale', () => ({ id: 'whale', steps: [getIn(() => 0), thanked(), back()] }));
  // A ride across the isle: to the stage once it stands, else to the beach or up the hill.
  let rides = 0;
  A.endless('ride', () => {
    const near = folk.friends.filter((x) => !x.on && !x.going && x.swim === null), f = idleFriend(is) ?? near[rides % Math.max(1, near.length)];
    if (!f || f.swim !== null) return null;
    const to = [...(grown('dance')() ? [DANCE] : []), PLACES.beach, PLACES.hill].filter((q) => Math.hypot(f.x - q.x, f.z - q.z) > 9), at = to[rides++ % Math.max(1, to.length)];
    return at ? { id: 'ride', friend: () => f, steps: [step.ask({ picture: faceOf(f.kind), action: 'ride', caption: 'give a ride' }, () => carry(is, f, at, 'ride|heart', 3.6)), hopWith(is, f)] } : null;
  });
  commonTales(is, [BOAT, JEWEL], HIDES);

  return { id: 'adventures', state: () => ({ lit, bell, heard: heard.filter(Boolean).length, afloat: WHO.filter((w) => aboard[w]).length }) };
};

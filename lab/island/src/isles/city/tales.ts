/** The little stories of the city that never run out: two to four steps, another friend and another place every time. */
import type { Island } from '../../island.ts';
import { idleFriend } from '../../life/asks.ts';
import type { Friend } from '../../life/friends.ts';
import type { StepSpec } from '../../guide/types.ts';
import { LOT } from './land.ts';
import { plotX } from './site.ts';
import { FOUNTAIN, HYDRANTS } from './water.ts';
import type { Ways } from './ways.ts';

/** Faces that are drawn as pictures (icons.ts). Whoever has none is a heart. */
const FACES = new Set(['cat', 'mouse', 'raccoon', 'pigeon', 'dog']);
const face = (f: Friend): string => (f.kind === 'elephant' ? 'elephant' : FACES.has(f.kind) ? 'face:' + f.kind : 'heart');

export function installTales(is: Island, W: Ways): void {
  const A = is.adventures, { step } = A, { city, asks } = W, { site, crane, water, mud } = city, { rng } = is;
  const thank = (f: Friend): StepSpec => step.hello(() => f, { picture: face(f), caption: 'tell the ' + f.kind });
  const tale = (id: string, make: (f: Friend) => readonly StepSpec[] | null): void => A.endless(id, () => {
    const f = idleFriend(is), steps = f && make(f);
    return f && steps ? { id, friend: () => f, steps } : null;
  });
  const room = (): boolean => site.pieces.length < 36;

  tale('wheel', (f) => (city.wheel ? [W.wheel(), petals(), thank(f)] : null));
  /** Up in the wheel: the button lets flowers fall over the whole town. */
  function petals(): StepSpec {
    let n = 0;
    return {
      picture: 'flower', caption: 'let flowers fall', button: 'post', action: (w) => (W.turning(w) ? 'flower' : 'wheel'), target: W.toWheel, also: W.turning,
      begin: () => { n = city.wheel!.thrown; }, done: () => city.wheel!.thrown > n + 2, help: (w) => { if (W.turning(w)) city.wheel!.press(w); }, end: W.offWheel,
    };
  }
  tale('bridge', (f) => (room() && !site.pieces.some((o) => o.kind === 3 && o.y > 1) ? [W.intoCrane(), W.lift('highbridge', 'build a bridge', () => (site.pieces.some((o) => o.kind === 3 && o.y > 1) ? null : asks.span()[0] ?? null)), thank(f)] : null));
  tale('shortcut', (f) => (city.traffic.middle ? [W.board(), W.shortcut(), thank(f)] : null));
  tale('splash', (f) => {
    const list = is.scenery.houses.filter((h) => /^house[1-4]$/.test(h.id) && h.awake && mud.stained(h.id) <= 0);
    if (!list.length) return null;
    const { id } = rng.pick(list), x = is.paint.get(id)!.mesh.position.x;
    return [W.fetch(HYDRANTS[x < -9 ? 1 : 0]), W.washHouse(() => id), thank(f)];
  });
  tale('tower', (f) => {
    if (!room() || site.highest > 6.4) return null;
    let p = 3;
    for (let i = 0; i < LOT.plots; i++) if (site.top(i) > site.top(p)) p = i;
    const to = Math.min(7.2, site.top(p) + 2.4);
    return [W.intoCrane(), W.lift('tower', 'build a tower', () => (site.top(p) >= to ? null : { kind: 0, plot: p })), { ...W.front(() => p, { picture: 'window', caption: 'add a window' }), done: () => !site.wants('truck', p) }, thank(f)];
  });
  tale('music', (f) => (city.band && city.band.playing < 4 ? [W.music(() => 4), W.drum(), W.lead(), thank(f)] : null));
  tale('fountain', (f) => {
    // The fish on the fountain looks at another place with every press.
    let from = 0, n = 0;
    const turn: StepSpec = {
      picture: 'jetturn', action: 'jetturn', caption: 'turn the fountain', begin: () => { from = water.aim; n = 0; }, done: () => n > 2 || (from + 3) % 6 === water.aim,
      target: (_w, o) => { is.folk.to(o, FOUNTAIN.x, FOUNTAIN.z, 3, 2.4); o.then = () => { n++; water.turnOn(); }; }, help: () => { n = 3; water.turnOn(); },
    };
    return [turn, thank(f)];
  });
  tale('home', (f) => {
    if (site.homes >= LOT.plots || !room()) return null;
    const p = asks.lot();
    return [W.intoCrane(), W.lift('house', 'build a house', () => asks.needs(p)[0] ?? null), W.front(() => p, { picture: 'window', caption: 'add a window' }), thank(f)];
  });
  tale('cake', (f) => [step.workshop('bakery', 'cake', { picture: 'cake', action: 'cake', caption: 'bake a cake' }), thank(f)]);
  tale('shower', (f) => [W.fetch(HYDRANTS[f.x < -8 ? 1 : f.z > 6 ? 2 : 0]), W.shower(() => f, { picture: face(f), caption: 'wash the ' + f.kind }), step.hello(() => f, { picture: face(f), caption: 'all clean' })]);
  tale('wall', (f) => (city.mural && city.mural.look().full < 0.8 ? [W.paintWall({ picture: 'mural', caption: 'paint the wall' }, 0.1), thank(f)] : null));
  tale('lift', (f) => {
    if (crane.busyHook || !f || f.stay) return null;
    const x = plotX(0) - 1;
    /** It hangs on the hook and looks at the whole town. */
    const up: StepSpec = {
      picture: face(f), caption: 'lift me up', action: (w) => (city.posts.on(crane) === w ? crane.icon() : 'crane'), button: 'post', near: W.atLever, target: W.crew(() => 0),
      begin: () => { if (!f.on) f.goTo(x, 13, () => { f.home(x, 13); f.stay = true; }); crane.guest = f; },
      end: () => { crane.guest = null; f.stay = false; W.offCrane(); },
      done: () => crane.friend === f && crane.y > 4, help: () => { if (!f.on) { f.put(x, 13); crane.lift(f); } },
    };
    return [W.intoCrane(), up];
  });
}

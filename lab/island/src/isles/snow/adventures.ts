/**
 * The adventures of the snow isle: up with the balloon and down with the sled; a snowman; a machine of
 * one's own and a house of ice for the bear; something warm for the mouse; an afternoon on the ice with
 * the seal; the warm spring with its lamps; and the carousel, the evening and ribbons in the sky, which
 * win the lantern. The ice works, the lamps and the carousel each rise at the end of a story. After
 * that small ones for ever (tales.ts).
 */
import type { InstallToy } from '../../island.ts';
import { answer, nightfall, someone } from '../../guide/parts.ts';
import type { Friend } from '../../life/friends.ts';
import { hubOf } from './hub.ts';
import { PLACES } from './land.ts';
import { partsOf } from './parts.ts';
import { tales } from './tales.ts';

/** Beside the field with the balls: the new snowman stands here, well apart from the old one. */
const PAL = { x: -11, z: 4.4 };

export const installAdventures: InstallToy = (is) => {
  const A = is.adventures, { step } = A, { folk, grow } = is, hub = hubOf(is), P = partsOf(is);
  const friend = (kind: string) => (): Friend | null => (kind === 'seal' ? hub.hole!.seal : someone(is, kind));
  const joy = (...kinds: string[]): void => { for (const k of kinds) friend(k)()?.hop(4); };

  // ---- Both, and the first: up over the whole isle, and down again ----
  A.add({ id: 'sled', order: 0, friend: friend('penguin'), steps: [P.hopOn, P.flyUp, P.slideDown], payoff: () => { joy('penguin', 'mouse'); answer(is, 'sledride'); } });

  // ---- Both: a snowman ----
  A.add({
    id: 'snowman', order: 1, friend: friend('fox'),
    steps: [P.ball('roll a snowball', () => PAL), P.ball('one more ball', () => PAL), P.dress('dress the snowman', () => PAL), step.hello(() => friend('fox')()!, { picture: 'face:fox', caption: 'show the fox' })],
    payoff: () => { joy('fox'); answer(is, 'snowpal'); grow.to(1); },
  });

  // ---- The truck's: a machine, and a house of ice for the bear ----
  A.add({
    id: 'ice', suits: 'truck', order: 2, friend: friend('bearcub'), when: () => grow.stage >= 1,
    steps: [step.workshop('shop', 'snow-machine', { picture: 'snowcat', caption: 'build a machine' }), P.climbOn, P.driveTo(friend('bearcub'), 'drive to bear'), P.cut, P.build],
    payoff: () => {
      hub.works!.finish();
      is.tasks.after(4.6, () => { joy('bearcub', 'penguin'); answer(is, 'icehouse'); grow.to(2); });
    },
  });

  // ---- The unicorn's: something warm for the mouse, and a picture on the ice ----
  const mouse = (): Friend => folk.by('mouse');
  A.add({
    id: 'knit', suits: 'unicorn', order: 2, friend: mouse,
    steps: [
      step.workshop('cabin', 'knitting', { picture: 'bn:knitcap', action: 'bn:needles', caption: 'knit something warm' }),
      step.hello(mouse, { picture: 'face:mouse', caption: 'show the mouse' }),
      P.draw,
    ],
    payoff: () => { joy('mouse'); answer(is, 'icedraw'); },
  });

  // ---- Both: on the ice with the seal ----
  A.add({
    id: 'seal', order: 3, friend: friend('seal'),
    steps: [P.fish, P.stone, P.seal],
    payoff: () => { joy('seal', 'penguin'); answer(is, 'fishing', 'curling'); },
  });

  // ---- Both: warm water, and lamps around it ----
  A.add({
    id: 'bath', order: 4, friend: mouse, when: () => grow.stage >= 2,
    steps: [P.bath, P.takeLamps, P.setLamps(mouse)],
    payoff: () => { joy('mouse', 'penguin'); answer(is, 'bath', 'icelamps'); grow.to(3); },
  });

  // ---- Both, and the last: round and round, then evening, then ribbons in the sky ----
  const L = PLACES.lantern;
  let lit = false;
  A.add({
    id: 'sky', order: 5, friend: friend('fox'), lantern: true, when: () => grow.stage >= 3,
    steps: [
      P.whirl,
      {
        picture: 'lantern', action: 'moon', caption: 'light the lantern', begin: () => { lit = false; }, done: () => lit && P.night(),
        target: (_w, o) => { folk.to(o, L.x, L.z, 2.2, 2); folk.face(o, L.x, L.z); if (!lit) o.then = () => { lit = true; is.sound.play('chime', { x: L.x, z: L.z }); nightfall(is, 3.5); }; },
      },
      P.ribbon,
    ],
    payoff: () => { 
      for (const f of folk.friends) f.joy(3);
      answer(is, 'aurora', 'carousel');
      // Down low for a moment, to see it hang over the isle.
      const h = is.heroes[is.party.lead].pos;
      is.tasks.after(0.6, () => is.camera.cinema({ x: h.x, y: 5.4, z: h.z - 3, dist: 25, pitch: 0.13, yaw: 0 }, 5.5));
    },
  });

  tales(is, P);
  return { id: 'adventures', state: () => ({ lit }) };
};

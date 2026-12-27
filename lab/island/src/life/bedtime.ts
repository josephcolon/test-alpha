/**
 * The end of the day. When the lanterns are up, a bed appears over the house at home (on the other
 * isles: over the ferry, which leads there). Nobody has to go: everybody may stay up as long as they
 * like. Whoever touches it brings both to bed: he rolls into his garage, she goes into her tower, the
 * windows stay warm, a few stars want to be touched (lullaby.ts), and the picture rests. A big calm sun waits for the morning and never presses
 * itself, so this is also a good moment to put the phone away.
 */
import type { Who } from '../core/types.ts';
import type { InstallToy } from '../island.ts';
import { Lullaby } from './lullaby.ts';
import { addIcon } from '../ui/icons.ts';

declare module '../core/events.ts' {
  interface IslandEvents {
    /** Both have gone to bed (true) or got up again (false). */
    bed: { on: boolean };
  }
}

addIcon(
  'bed',
  '<path d="M46 4a13 13 0 1 0 14 17A11 11 0 0 1 46 4z" fill="#ffd86e"/><path d="M5 20h8v18h46v18h-8v-6H13v6H5z" fill="#c98f63"/><path d="M13 32c0-6 12-6 13 0v6H13z" fill="#fffaf0"/><path d="M26 38c0-9 33-9 33 0v6H26z" fill="#b99aee"/>',
);

/** Seconds of evening before the bed is offered: first come the lanterns. */
const LATER = 50;
/** Where each of them sleeps: ids of doors. */
const BEDS: Readonly<Record<Who, string>> = { truck: 'garage', unicorn: 'tower' };

export const installBedtime: InstallToy = (is) => {
  const home = is.id === 'home';
  let evening = 0, offered = false, asleep = false, dream = 0;
  let sun: (() => void) | null = null, song: Lullaby | null = null;

  const garage = is.doors.get(BEDS.truck), tower = is.doors.get(BEDS.unicorn);

  const morning = (): void => {
    sun = null;
    asleep = false;
    song?.close();
    song = null;
    is.sound.play('chime');
    is.day.to(0, is.reduced ? 3 : 6);
    is.session.play = 0;
    is.events.emit('bed', { on: false });
    is.tasks.after(2.2, () => {
      garage!.wake();
      tower!.wake();
    });
    is.tasks.after(3.8, () => {
      is.camera.shot = null;
      is.party.on = true;
      is.ui.sailing(false);
      is.input.on = !is.ui.paused;
    });
  };

  const wake = (): void => { if (asleep && !sun) sun = is.ui.offer('sun', 'good morning', morning); };

  const goToBed = (): void => {
    if (asleep || is.doors.busy || !garage || !tower) return;
    const { house } = is.def.places;
    is.together.drop();
    is.ui.sailing(true);
    is.input.on = false;
    is.input.clear();
    // Nobody follows anybody now, and nothing else begins.
    is.party.on = false;
    is.camera.shot = { x: house!.x, y: 2.7, z: house!.z + 2.5, dist: 24, pitch: 0.26, yaw: 0 };
    for (const f of is.folk.friends) if (f.swim === null && !f.on) { f.stay = false; f.goTo(f.homeX, f.homeZ); }
    garage.tuck('truck', () => tower.tuck('unicorn', () => {
      asleep = true;
      dream = 1.4;
      is.sound.play('chime', { gain: 0.6, pitch: 0.75 });
      is.events.emit('bed', { on: true });
      // Higher up now, so that there is a sky for the stars.
      is.camera.shot = { x: house!.x, y: 5.6, z: house!.z + 2.5, dist: 25, pitch: 0.1, yaw: 0 };
      is.tasks.after(2.4, () => { song = new Lullaby(is, wake); });
      // Whoever does not care for stars can get up all the same.
      is.tasks.after(12, wake);
    }));
  };

  /** The wish itself: a tap brings the hero to the door, and there both go in. */
  const offer = (): void => {
    offered = true;
    const door = home ? tower : null, dock = is.def.dock;
    const x = door ? is.def.places.house!.x : dock.x, z = door ? is.def.places.house!.z + 2.4 : dock.z, y = is.ground.height(x, z) + (door ? 4.6 : 2.6);
    is.wishes.drop('bed');
    is.wishes.add({
      id: 'bed', icon: home ? 'bed' : 'bed|ferry', passing: true, call: true,
      at: (o) => { o.x = x; o.y = y; o.z = z; },
      done: () => asleep,
      goal: (_w, o) => {
        is.folk.to(o, x, z + (home ? 1.8 : 0), 2, y - 2);
        // One picture for both children, wherever they are.
        o.then = is.folk.sign('bed', (v) => {
          if (home) is.together.ask({ who: v, icon: 'bed', x, z, go: goToBed });
          else is.interact.things.find((t) => t.id === 'ferry')?.acts[v]?.run(v);
        });
      },
      grant: () => {},
    });
  };

  is.events.on('dusk', (e) => {
    // It was evening already where they came from: then the lanterns have been.
    evening = e.on && is.time < 3 ? LATER + 1 : 0;
    if (!e.on && offered && !asleep) is.wishes.drop('bed');
    offered = false;
  });
  is.onLeave(() => { sun?.(); song?.close(); });

  return {
    id: 'bedtime',
    update(dt) {
      if (is.day.night > 0.6 && !asleep) evening += dt;
      if (!offered && evening > LATER && (!is.camera.staged || is.time < 6) && (!home || (garage && tower))) offer();
      if (!asleep) return;
      song?.update(dt);
      // Somebody dreams: now and then a little star over a roof.
      dream -= dt;
      if (dream > 0) return;
      dream = 2.6;
      const p = is.rng.next() < 0.5 ? is.def.places.garage! : is.def.places.tower!;
      is.fx.burst('star', p.x, is.ground.height(p.x, p.z) + 5.6, p.z, { n: 2, color: [0xffe9b0, 0xc9b6ff], size: 0.24, out: 0.4, up: 0.9, fall: -0.03, life: 2.6 });
    },
    state: () => ({ evening: +evening.toFixed(1), offered, asleep, sun: sun !== null, song: song?.state() ?? null }),
  };
};

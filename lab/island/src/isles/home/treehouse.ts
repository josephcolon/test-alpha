/**
 * Up into the tree. The big button lifts a hero onto the first deck; up there it puts something new
 * on the deck (a lamp, a teddy, a drum), then it goes one storey higher, and from the top it looks
 * over the sea and slides all the way down. A finger may also lead: up is up, down is the slide.
 * A tap anywhere else slides down and goes there, so nobody is ever stuck in a tree.
 */
import { Mesh } from 'three';
import { easeInOut } from '../../core/math.ts';
import type { StepSpec } from '../../guide/types.ts';
import { newGoal } from '../../life/wishes.ts';
import { WHO, other, type Who } from '../../core/types.ts';
import type { InstallToy, Island } from '../../island.ts';
import { toyMat } from '../../render/toy.ts';
import { aboard } from '../../toys/build/shared.ts';
import { addIcon } from '../../ui/icons.ts';
import { ISLES, type IsleId } from '../types.ts';
import { PLACES } from './land.ts';
import { poolOf, type Slot } from './pool.ts';
import { deckAt, furniture, treeModel } from './treemodel.ts';

addIcon('climb', '<path d="M18 60V10M46 60V10" stroke="#a9785a" stroke-width="7" stroke-linecap="round"/><path d="M18 50h28M18 36h28" stroke="#e0b583" stroke-width="7" stroke-linecap="round"/><path d="M32 34V8M21 18 32 6l11 12" stroke="#6fcb70" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>');
addIcon('slide', '<path d="M12 8c0 26 14 40 42 42" stroke="#ff8dbd" stroke-width="12" stroke-linecap="round" fill="none"/><path d="M12 10c0 25 14 38 42 40" stroke="#ffc3d8" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M12 10v48" stroke="#a9785a" stroke-width="6" stroke-linecap="round"/>');
addIcon('teddy', '<circle cx="17" cy="15" r="9" fill="#d9a878"/><circle cx="47" cy="15" r="9" fill="#d9a878"/><circle cx="32" cy="29" r="21" fill="#d9a878"/><ellipse cx="32" cy="37" rx="11" ry="8" fill="#fff1dc"/><circle cx="24" cy="25" r="3.400" fill="#4a4060"/><circle cx="40" cy="25" r="3.400" fill="#4a4060"/><ellipse cx="32" cy="34" rx="4" ry="3" fill="#4a4060"/><path d="M12 60c2-10 38-10 40 0z" fill="#ffb9d6"/>');
addIcon('treehouse', '<path d="M27 60V36h10v24z" fill="#b98a68"/><circle cx="16" cy="26" r="13" fill="#63bd76"/><circle cx="48" cy="26" r="13" fill="#7bcf80"/><circle cx="32" cy="15" r="13" fill="#9ce08f"/><path d="M20 26h24v16H20z" fill="#ffe3c2"/><path d="m16 27 16-12 16 12z" fill="#ff8a7a"/><rect x="28" y="30" width="8" height="12" rx="3" fill="#8d6f86"/>');

declare module '../../core/events.ts' {
  interface IslandEvents {
    /** A hero reached a deck of the treehouse (0 is the lowest), put something there, or slid down (-1). */
    tree: { who: Who; deck: number; what: 'up' | 'furnished' | 'down' };
  }
}

interface Climber { deck: number; t: number; x: number; y: number; z: number; made: boolean; looked: boolean; lead: number }

export const installTreehouse: InstallToy = (is) => {
  const { tree } = PLACES, { sound, fx } = is, ty = is.ground.height(tree.x, tree.z) - 0.1, pool = poolOf(is), shapes = furniture();
  const kinds: IsleId[] = ['home', ...ISLES.filter((id) => id !== 'home' && is.grow.of(id) > 0)];
  const kept = is.save.record<unknown>('treehouse'), had = Math.max(1, Math.min(5, Number(kept.storeys) || 1));
  const mesh = new Mesh(treeModel(kinds).build().geometry, toyMat);
  mesh.position.set(tree.x, ty, tree.z);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = 'treehouse';
  is.scene.add(mesh);
  let sway = 0, climbs = 0, slides = 0, rise = kinds.length > had ? 2.5 : -1;
  is.ground.addCollider({ id: 'treehouse', x: tree.x, z: tree.z, r: 1.35, top: 5, onBump: (_w, _x, _z, f) => { sway = Math.min(1, f * 0.2); is.scenery.greet(tree.x, tree.z); } });

  // ---- Furniture ----
  const pieces = Array.isArray(kept.pieces) ? (kept.pieces as unknown[]) : [], own = kinds.map((_, i) => { const v = pieces[i]; return typeof v === 'number' && v >= 0 && v < shapes.length ? Math.floor(v) : -1; });
  const slots: Slot[] = kinds.map((_, i) => {
    const s = pool.slot(520, true), d = deckAt(i);
    s.put(tree.x + d.x + 1.35, ty + d.y + 0.11, tree.z + 1.5, -0.3, 0.9);
    if (own[i]! >= 0) s.wear(shapes[own[i]!]!);
    return s;
  });
  const keep = (): void => { kept.storeys = kinds.length; kept.pieces = own; is.save.set('treehouse', kept); };

  // ---- Climbing ----
  const up: Record<Who, Climber | null> = { truck: null, unicorn: null };
  const deckSpot = (w: Who, i: number, o: { x: number; y: number; z: number }): void => {
    const d = deckAt(i), both = up[other(w)]?.deck === i;
    o.x = tree.x + d.x - 0.5 - (both ? (w === 'truck' ? 0.75 : -0.35) : 0);
    o.y = ty + d.y + 0.11;
    o.z = tree.z + 1.9 + (both && w === 'unicorn' ? 0.25 : 0);
  };
  const goal = { x: 0, y: 0, z: 0 }, spot = { x: 0, z: 0 };
  const climb = (w: Who): void => {
    const h = is.heroes[w];
    let c = up[w];
    if (c && (c.t < 1 || c.deck >= kinds.length - 1)) return;
    if (!c) {
      if (h.busy || h.mount || aboard[w]) return;
      if (h.mate?.mount === h) is.party.hopOff();
      h.halt();
      aboard[w] = true;
      up[w] = c = { deck: -1, t: 0, x: 0, y: 0, z: 0, made: false, looked: false, lead: 0 };
    }
    c.deck++;
    c.t = 0;
    c.x = h.pos.x;
    c.y = h.pos.y;
    c.z = h.pos.z;
    c.made = false;
    sound.play('whoosh', { x: tree.x, z: tree.z, pitch: 1.1 + c.deck * 0.12, gain: 0.7 });
  };
  /** Down the slide, round the trunk, and on to (x, z) if somebody wants to go there. */
  const slide = (w: Who, then: (() => void) | null = null): void => {
    const c = up[w], h = is.heroes[w];
    if (!c || c.t < 1) return;
    up[w] = null;
    slides++;
    h.carried = true;
    const y0 = h.pos.y, x0 = h.pos.x - tree.x, z0 = h.pos.z - tree.z, turns = 0.5 + c.deck * 0.5, r0 = Math.hypot(x0, z0), a0 = Math.atan2(x0, z0), side = w === 'truck' ? 1 : -1;
    is.ground.nearestOpen(tree.x + side * 1.6, tree.z + 4.2, 1.1, spot);
    const a1 = Math.atan2(spot.x - tree.x, spot.z - tree.z) + side * Math.PI * 2 * Math.ceil(turns), r1 = Math.hypot(spot.x - tree.x, spot.z - tree.z), y1 = is.ground.height(spot.x, spot.z), { x, z } = spot;
    sound.play('whoosh', { x: tree.x, z: tree.z, pitch: 0.9 });
    let puff = 0;
    is.tasks.tween(is.reduced ? 0.8 : 1 + c.deck * 0.35, (k) => {
      const a = a0 + (a1 - a0) * k, r = r0 + (r1 - r0) * k + Math.sin(k * Math.PI) * 1.1;
      h.pos.set(tree.x + Math.sin(a) * r, y0 + (y1 - y0) * k, tree.z + Math.cos(a) * r);
      h.heading = a + (side * Math.PI) / 2;
      if ((puff += 1) % 5 === 0) fx.burst('star', h.pos.x, h.pos.y + 0.5, h.pos.z, { n: 2, color: [0xffe28a, 0xffb9d6], size: 0.2, out: 0.5, up: 0.8, fall: 0.1, life: 0.9 });
    }, () => {
      h.carried = false;
      h.pusher.ghost = false;
      aboard[w] = false;
      h.put(x, z);
      h.jolt(0, 0, 2.6);
      h.cheer();
      sound.play('boop', { x, z });
      is.events.emit('tree', { who: w, deck: -1, what: 'down' });
      then?.();
    });
  };
  const furnish = (w: Who): void => {
    const c = up[w];
    if (!c || c.t < 1) return;
    const i = c.deck, s = slots[i]!, { x, y, z } = s;
    own[i] = (own[i]! + 1) % shapes.length;
    c.made = true;
    s.wear(shapes[own[i]!]!);
    is.tasks.tween(0.5, (k) => s.put(x, y + (1 - k) * 1.2, z, -0.3 + (1 - k) * 3, 0.9 * (0.3 + 0.7 * k), 1 + Math.sin(k * Math.PI * 2) * 0.2 * (1 - k)), () => s.put(x, y, z, -0.3, 0.9, 1));
    sound.play('pop', { x, z, pitch: 0.9 + own[i]! * 0.12 });
    fx.burst('star', x, y + 1, z, { n: 9, color: [0xffe28a, 0xffffff, 0xffb9d6], size: 0.18, out: 1.4, up: 2, fall: 0.2, life: 1 });
    keep();
    is.events.emit('tree', { who: w, deck: i, what: 'furnished' });
  };
  /** From the top one sees everything. */
  const lookOut = (w: Who): void => {
    up[w]!.looked = true;
    sound.play('chime', { gain: 0.5 });
    is.camera.cinema({ x: 2, y: 1, z: 0, dist: is.reduced ? 50 : 66, pitch: 0.5, yaw: 0.5 }, 4);
  };
  const top = (c: Climber): boolean => c.deck === kinds.length - 1;
  const foot = { x: tree.x - 0.4, z: tree.z + 3 };
  const act = { icon: 'climb', can: (w: Who): boolean => !up[w] && !aboard[w] && !is.heroes[w].mount, run: climb };
  is.interact.add({ id: 'treehouse', x: foot.x, y: ty + 2.6, z: foot.z, size: 1.8, reach: 2.6, rank: 1.25, acts: { truck: act, unicorn: act } });

  for (const w of WHO) {
    const h = is.heroes[w], steer = h.steer.bind(h), go = h.goTo.bind(h), step = h.update.bind(h);
    h.steer = (x, z, m) => {
      const c = up[w];
      if (!c) { steer(x, z, m); return; }
      if (m < 0.3 || c.t < 1) return;
      // Held for a moment, so that a finger on its way to the button does not count.
      c.lead += 1 / 60;
      if (c.lead < 0.45) return;
      c.lead = -0.6;
      if (z < -Math.abs(x) && !top(c)) climb(w); else slide(w);
    };
    h.goTo = (x, z, o = {}) => {
      const c = up[w];
      if (!c) { go(x, z, o); return; }
      // Only a child calls somebody out of a tree, not the friend who tags along.
      if (!o.then && h.idle > 0.5) return;
      slide(w, () => go(x, z, o));
    };
    h.update = (dt) => {
      const c = up[w];
      if (!c) { step(dt); return; }
      h.carried = true;
      if (c.t < 1) {
        c.t = Math.min(1, c.t + dt / 0.95);
        deckSpot(w, c.deck, goal);
        const k = easeInOut(c.t);
        h.pos.set(c.x + (goal.x - c.x) * k, c.y + (goal.y - c.y) * k + Math.sin(k * Math.PI) * 1.2, c.z + (goal.z - c.z) * k + Math.sin(k * Math.PI) * 1.1);
        h.heading += (0.12 - Math.atan2(Math.sin(h.heading), Math.cos(h.heading))) * Math.min(1, dt * 6);
        if (c.t >= 1) {
          climbs++;
          h.jolt(0, 0, 2);
          sway = 0.7;
          sound.play('boop', { x: tree.x, z: tree.z, pitch: 1 + c.deck * 0.15 });
          is.events.emit('tree', { who: w, deck: c.deck, what: 'up' });
        }
      } else { deckSpot(w, c.deck, goal); h.pos.set(goal.x, goal.y, goal.z); }
      step(dt);
      h.carried = false;
      h.pusher.ghost = true;
      h.air = false;
      h.depth = 0;
    };
    is.interact.addVerb({
      id: 'tree', who: w, rank: 3,
      icon: () => { const c = up[w]!; return !c.made ? 'teddy' : !top(c) ? 'climb' : !c.looked ? 'seek' : 'slide'; },
      can: () => up[w] !== null && up[w]!.t >= 1,
      run: () => { const c = up[w]!; if (!c.made) furnish(w); else if (!top(c)) climb(w); else if (!c.looked) lookOut(w); else slide(w); },
    });
  }

  trees.set(is, { foot, up: (w) => up[w]?.deck ?? -1, climb, furnish, get storeys() { return kinds.length; }, get climbs() { return climbs; } });

  /** Closer, and high enough: whoever is up there is in the picture, and so is a friend at the foot. */
  const view = { x: 0, y: 0, z: 0, dist: 0, pitch: 0, yaw: 0 };
  const frame = (): void => {
    const T = is.heroes.truck.pos, U = is.heroes.unicorn.pos, c = up[is.party.lead] ?? up[other(is.party.lead)], both = is.party.count === 2, a = up.truck ? T : U, b = up.truck ? U : T;
    const on = c !== null && is.party.on && (both ? Math.hypot(T.x - U.x, T.z - U.z) < 13 : up[is.party.lead] !== null);
    if (is.camera.staged) return;
    if (!on) { if (is.camera.shot === view) is.camera.shot = null; return; }
    const low = both ? Math.min(a.y, b.y) : a.y - 1, high = Math.max(a.y, b.y);
    view.x = both ? (a.x + b.x) / 2 : a.x;
    view.z = both ? (a.z + b.z) / 2 : a.z;
    view.y = (low + high) / 2 + 1.2;
    view.dist = (both ? 21 + Math.hypot(a.x - b.x, a.z - b.z) * 0.6 : 18) + (high - low) * 1.1;
    view.pitch = 0.5;
    is.camera.shot = view;
  };

  /**
   * The next step is somewhere else: then the tree lets them go, down the slide, a moment after it has begun. From
   * up there one sees neither the way nor the place, and a child who is told to go to the ferry sees only the sea.
   */
  let step: StepSpec | null = null, wait = 0;
  const elsewhere = newGoal();
  const letGo = (dt: number): void => {
    const now = is.adventures.guiding ? is.adventures.current : null;
    if (now !== step) { step = now; wait = 1; }
    if (!now || wait <= 0 || (wait -= dt) > 0) return;
    for (const w of WHO) {
      if (!up[w]) continue;
      if (up[w]!.t < 1) { wait = 0.2; continue; }
      now.target(w, elsewhere);
      if (Math.hypot(elsewhere.x - foot.x, elsewhere.z - foot.z) > 5) slide(w);
    }
  };

  return {
    id: 'treehouse',
    update(dt) {
      frame();
      letGo(dt);
      // It has grown while they were away: show it once.
      if (rise > 0 && is.party.on && !is.camera.staged && (rise -= dt) <= 0) {
        rise = -1;
        is.camera.cinema({ x: tree.x, y: ty + 4 + kinds.length, z: tree.z, dist: 26 + kinds.length * 2, pitch: 0.4, yaw: -0.1 }, 5);
        const from = (had + 1) / (kinds.length + 1);
        mesh.scale.y = from;
        is.tasks.after(1.3, () => {
          sound.play('chime');
          sound.play('whoosh', { pitch: 0.8 });
          is.tasks.tween(1.8, (k) => { mesh.scale.y = from + (1 - from) * k + Math.sin(k * Math.PI) * 0.06; });
          for (let i = 0; i < 6; i++) is.tasks.after(0.2 + i * 0.28, () => fx.burst(i % 2 ? 'petal' : 'star', tree.x, ty + 3 + i * 1.6, tree.z + 1.5, { n: 10, color: [0x9ce08f, 0xffe28a, 0xffb9d6], size: 0.24, out: 2.8, up: 2, fall: 0.2, life: 1.5, spread: 1.4 }));
          for (const w of WHO) is.heroes[w].cheer();
        });
        keep();
      }
      sway = Math.max(0, sway - dt * 0.9);
      mesh.rotation.z = Math.sin(is.time * 0.8) * 0.004 + Math.sin(sway * 14) * sway * 0.012;
    },
    state: () => ({ storeys: kinds.length, truck: up.truck?.deck ?? -1, unicorn: up.unicorn?.deck ?? -1, pieces: [...own], climbs, slides }),
  };
};

export interface TreeApi {
  readonly foot: { x: number; z: number };
  /** Which deck a hero is on; -1 for the ground. */
  up(w: Who): number;
  climb(w: Who): void;
  furnish(w: Who): void;
  readonly storeys: number;
  readonly climbs: number;
}
const trees = new WeakMap<Island, TreeApi>();
export const treeOf = (is: Island): TreeApi => trees.get(is)!;

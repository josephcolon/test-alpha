/**
 * The jetty and the ferry, the same on every isle. Drive on or tap it, and the picture map opens
 * (app/trip.ts). The ferry's deck joins the jetty in one level floor, so nobody has to aim.
 */
import { fixed } from '../render/bake.ts';
import { Group, Mesh, SphereGeometry, type BufferGeometry } from 'three';
import { clamp01, easeOut } from '../core/math.ts';
import { WHO, type Who } from '../core/types.ts';
import type { Island, Toy } from '../island.ts';
import { PAL } from '../render/palette.ts';
import { Builder, shadeMesh, toyMat } from '../render/toy.ts';
import { addIcon } from '../ui/icons.ts';
import type { Deck } from './ground.ts';

addIcon('ferry', '<path d="M6 50c5-4 9-4 13 0s8 4 13 0 8-4 13 0 8 4 13 0v8H6z" fill="#7cc8ee"/><path d="M8 34h48l-7 15H15z" fill="#ff8a7a"/><path d="M8 34h48l-2 5H10z" fill="#fff6e4"/><rect x="18" y="20" width="26" height="14" rx="4" fill="#fffaf0"/><circle cx="25" cy="27" r="3.500" fill="#7cc8ee"/><circle cx="36" cy="27" r="3.500" fill="#7cc8ee"/><rect x="30" y="7" width="9" height="14" rx="3" fill="#ffc94d"/><circle cx="46" cy="8" r="4" fill="#fff"/>');

/** Half width of the jetty and of the ferry's deck; length of that deck. */
const HALF = 1.6;
const DECK_HALF = 2.05;
const DECK = 6.6;
/** How far out the ferry is when it comes into the picture. */
const AWAY = 17;

function ferryModel(): Builder {
  const b = new Builder(), half: BufferGeometry = new SphereGeometry(1, 18, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  // Hull, a cream belt, and the deck. Its middle is the root, y 0 the deck, +z the bow.
  b.add(half, PAL.coral, { at: [0, -0.12, 0], scale: [2.75, 1.75, 4.5] });
  b.ring(1, 0.075, PAL.cream, { at: [0, -0.1, 0], rot: [Math.PI / 2, 0, 0], scale: [2.75, 4.5, 2.6], seg: 26 });
  b.tube(1, 1, 0.14, 0xeac596, { at: [0, -0.08, 0], scale: [2.6, 1, 4.35], seg: 28 });
  for (let i = -3; i <= 2; i++) b.box(3.9, 0.03, 0.07, 0.01, PAL.wood, { at: [0, 0.005, i * 1.0 + 0.2] });
  // The little house with round windows, a wheelhouse on top, a funnel with a star.
  b.box(2.7, 1.5, 1.5, 0.3, 0xfffaf0, { at: [0, 0.75, 2.75] }).box(3.0, 0.24, 1.8, 0.11, PAL.sky, { at: [0, 1.58, 2.75] });
  b.box(1.5, 0.95, 1.1, 0.22, 0xfffaf0, { at: [0, 2.1, 2.85] }).box(1.8, 0.22, 1.4, 0.1, PAL.coral, { at: [0, 2.66, 2.85] });
  b.box(1.1, 0.42, 0.12, 0.08, 0xbfe6f7, { at: [0, 2.16, 2.3], pat: 'glow', color2: 0xffcf74 });
  for (const s of [-1, 0, 1]) b.tube(0.27, 0.27, 0.1, 0xbfe6f7, { at: [s * 0.82, 0.86, 1.98], rot: [Math.PI / 2, 0, 0], seg: 14, pat: 'glow', color2: 0xffcf74 }).ring(0.28, 0.05, PAL.sun, { at: [s * 0.82, 0.86, 1.96], seg: 10 });
  b.tube(0.24, 0.27, 0.8, PAL.sun, { at: [0.75, 2.1, 3.35], seg: 12 }).tube(0.26, 0.26, 0.16, PAL.cream, { at: [0.75, 2.42, 3.35], seg: 12 });
  // Rails with life rings, bunting from the wheelhouse to a post at the stern.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) b.tube(0.06, 0.07, 0.62, PAL.cream, { at: [s * (2.42 - Math.abs(i - 1.6) * 0.1), 0.28, -2.4 + i * 1.35], seg: 6 });
    b.pill(0.055, 4.0, PAL.cream, { at: [s * 2.4, 0.6, -0.35], rot: [Math.PI / 2, 0, 0], seg: 6 });
    b.ring(0.3, 0.1, 0xffffff, { at: [s * 2.62, -0.15, 0.2], rot: [0, Math.PI / 2, 0], seg: 12 });
    for (let i = 0; i < 4; i++) b.ring(0.3, 0.105, PAL.coral, { at: [s * 2.62, -0.15, 0.2], rot: [i * 1.571, Math.PI / 2, 0], seg: 4, arc: 0.6 });
    b.tube(0.05, 0.06, 2.1, PAL.woodDark, { at: [s * 2.2, 1.0, -2.6], seg: 6 }).ball(0.12, PAL.sun, { at: [s * 2.2, 2.1, -2.6], seg: 7 });
    const flags = [PAL.coral, PAL.sun, PAL.mint, PAL.pink, PAL.sky, PAL.lilac];
    for (let i = 0; i < 6; i++) {
      const t = (i + 0.5) / 6, x = s * (2.2 - t * 1.4), y = 2.05 + t * 0.55 - Math.sin(t * Math.PI) * 0.3, z = -2.6 + t * 4.9;
      b.cone(0.15, 0.32, flags[i]!, { at: [x, y - 0.12, z], rot: [Math.PI, 0.4 * s, 0], scale: [1, 1, 0.3], seg: 5 });
    }
  }
  // A friendly face at the bow.
  b.eye(0.3, [-0.95, -0.35, 4.02], { rot: [0.1, -0.35, 0] }).eye(0.3, [0.95, -0.35, 4.02], { rot: [0.1, 0.35, 0] });
  return b;
}

/** Only the ferry itself, for the picture map. */
export const ferryMesh = (): Mesh => ferryModel().mesh(toyMat, false);

export interface Ferry extends Toy {
  /** Somebody asks for the map. Set by the trip. */
  onBoard: () => void;
  /** Both heroes on deck and out to sea, for the last look before the map. */
  depart(sec: number): void;
  /** Come in from the sea with both heroes on deck, then roll ashore. */
  arrive(done: (() => void) | null): void;
  /** Stay here after all: everybody goes ashore. */
  stay(): void;
  /** Whether it lies at the jetty. */
  readonly docked: boolean;
}

export function installFerry(is: Island): Ferry {
  const { x, z, yaw, length } = is.def.dock, dx = Math.sin(yaw), dz = Math.cos(yaw), y = Math.max(0.75, is.ground.land(x, z) + 0.05);
  /** A point `out` units along the jetty and `side` to its right. */
  const px = (out: number, side = 0): number => x + dx * out + dz * side, pz = (out: number, side = 0): number => z + dz * out - dx * side;

  // ---- The jetty ----
  const b = new Builder(), sh = new Builder(), n = Math.round(length / 0.62);
  for (let i = 0; i < n; i++) b.box(HALF * 2, 0.16, 0.54, 0.06, i % 3 ? PAL.wood : 0xeac596, { at: [i % 2 ? 0.05 : -0.04, -0.08, (length * (i + 0.5)) / n] });
  for (let i = 0; i <= 3; i++) for (const s of [-1, 1]) b.tube(0.15, 0.17, 3.4, PAL.woodDark, { at: [s * HALF, -1.2, (length * i) / 3], seg: 8 }).ball(0.19, PAL.cream, { at: [s * HALF, 0.52, (length * i) / 3], seg: 8 });
  // Two lantern posts say from far away: here you can go.
  for (const s of [-1, 1]) {
    b.tube(0.07, 0.1, 2.5, PAL.woodDark, { at: [s * (HALF + 0.25), 1.2, 0.2], seg: 7 });
    b.ball(0.3, 0xfff1cf, { at: [s * (HALF + 0.25), 2.65, 0.2], seg: 10, pat: 'glow', color2: 0xffc060 }).cone(0.34, 0.24, PAL.coral, { at: [s * (HALF + 0.25), 2.98, 0.2], seg: 10 });
    is.fx.addLight(px(0.2, s * (HALF + 0.25)), y + 2.65, pz(0.2, s * (HALF + 0.25)), 1.4, 0xffb050, false, 0.7);
    is.ground.addCollider({ id: 'lamp', x: px(0.2, s * (HALF + 0.25)), z: pz(0.2, s * (HALF + 0.25)), r: 0.14, top: 2.4 });
  }
  sh.crate(HALF * 2, 0.16, length, { at: [0, -0.08, length / 2] });
  const jetty = new Group();
  jetty.position.set(x, y, z);
  jetty.rotation.y = yaw;
  jetty.add(fixed(b.mesh(toyMat, false)), fixed(shadeMesh(sh)));
  is.scene.add(jetty);
  // Whoever paddles beside it climbs up: a jetty must never be a wall between the beach and the way on.
  is.ground.addDeck({ id: 'jetty', ax: px(-0.4), az: pz(-0.4), bx: px(length + 0.3), bz: pz(length + 0.3), ya: y, yb: y, half: HALF, step: 1.75, on: true });

  // ---- The ferry ----
  const mid = length + DECK / 2 + 0.2, root = new Group(), boat = ferryModel().mesh(toyMat, false);
  boat.add(shadeMesh(new Builder().tube(1, 0.8, 0.9, 0, { at: [0, -0.4, 0], scale: [2.7, 1, 4.4], seg: 14 }).crate(2.7, 1.7, 1.5, { at: [0, 0.8, 2.75] }).crate(1.5, 1.3, 1.1, { at: [0, 2.1, 2.85] })));
  root.add(boat);
  root.rotation.y = yaw;
  is.scene.add(root);
  const deck: Deck = is.ground.addDeck({ id: 'ferry', ax: px(length), az: pz(length), bx: px(length + DECK - 1.4), bz: pz(length + DECK - 1.4), ya: y, yb: y, half: DECK_HALF, step: 1.75, on: true });
  is.ground.addCollider({ id: 'ferry', x: px(mid + 2.75), z: pz(mid + 2.75), r: 1.6, top: 3 });

  /** How far it is away from the jetty, 0 docked. */
  let out = 0, armed = false, stood = 0, sailing = false, puff = 0, wake = 0;
  const riders: Who[] = [];
  const places: Record<Who, readonly [number, number]> = { truck: [0.95, -0.6], unicorn: [-1.05, -0.4] };

  const seat = (w: Who): void => {
    const h = is.heroes[w], [side, along] = places[w];
    h.pos.set(px(mid + out + along, side), y + boat.position.y + 0.02, pz(mid + out + along, side));
    h.heading = yaw + Math.PI * (sailing ? 0 : 1);
    h.surface = 'wood';
  };
  const board = (): void => {
    riders.length = 0;
    is.party.hopOff();
    for (const w of WHO) {
      const h = is.heroes[w];
      h.halt();
      h.carried = true;
      riders.push(w);
      seat(w);
    }
  };
  /** Everybody back on their own wheels, and off the boat. */
  const ashore = (): void => {
    for (const w of riders) {
      const h = is.heroes[w], side = w === 'truck' ? 1.7 : -1.7;
      h.carried = false;
      h.put(h.pos.x, h.pos.z, yaw + Math.PI);
      is.tasks.after(w === is.party.lead ? 0.1 : 0.5, () => { if (!h.busy && !h.going) h.goTo(px(-3.4, side), pz(-3.4, side), { stop: 0.6 }); });
    }
    riders.length = 0;
  };

  /** Does this finger lie on the ferry, or just behind it? One far out leads along the shore to something else (a lighthouse), and the crossing only happens to lie on its way. A little stick has to point there. */
  const means = ({ wish: w, pos: p }: { wish: { x: number; z: number; stick: boolean }; pos: { x: number; z: number } }): boolean => {
    const on = w.x * dx + w.z * dz, side = w.x * dz - w.z * dx;
    if (w.stick) return on > 0 && Math.abs(side) < on;
    const ex = p.x + w.x - x, ez = p.z + w.z - z;
    return ex * dx + ez * dz > length - 0.5 && ex * dx + ez * dz < length + DECK + 6 && Math.abs(ex * dz - ez * dx) < 4.2;
  };

  /** The ferry takes both, so a child who is busy elsewhere is asked first. */
  const leave = (who: Who): void => is.together.ask({ who, icon: 'ferry', x: px(mid - 1.2), z: pz(mid - 1.2), go: () => { armed = false; toy.onBoard(); } });

  const act = { icon: 'ferry', can: (w: Who): boolean => !is.heroes[w].carried && out === 0, run: (w: Who): void => {
    const h = is.heroes[w].mount ?? is.heroes[w];
    is.sound.play('horn', { x: px(mid), z: pz(mid), gain: 0.6 });
    h.goTo(px(mid - 1.2), pz(mid - 1.2), { stop: 0.9, then: () => { if (armed) leave(w); } });
  } };
  is.interact.add({ id: 'ferry', x: px(mid), y: y + 0.9, z: pz(mid), size: 2.1, reach: 4.4, rank: 0.8, acts: { truck: act, unicorn: act } });
  is.sound.define('horn', (k, t, o) => {
    k.tone(t, 311, 0.5, 0.1 * o.gain, 'triangle', 311);
    k.tone(t + 0.02, 392, 0.55, 0.08 * o.gain, 'triangle', 392);
  });

  const toy: Ferry = {
    id: 'ferry',
    onBoard: () => {},
    get docked() { return out === 0; },
    depart(sec) {
      sailing = true;
      board();
      deck.on = false;
      is.sound.play('horn', { x: px(mid), z: pz(mid) });
      is.tasks.tween(sec, (k) => { out = k * k * AWAY; });
    },
    arrive(done) {
      out = AWAY;
      sailing = false;
      armed = false;
      deck.on = false;
      board();
      is.tasks.tween(is.reduced ? 1.2 : 3, (k) => { out = (1 - k) * AWAY; }, () => {
        out = 0;
        deck.on = true;
        is.ground.collidersChanged();
        is.sound.play('boop', { x: px(length), z: pz(length), pitch: 0.7 });
        is.ripples.poke(px(length + 1), pz(length + 1), -0.12, 1.6);
        ashore();
        done?.();
      }, easeOut);
    },
    stay() {
      armed = false;
      if (out !== 0) { toy.arrive(null); return; }
      for (const w of WHO) { const h = is.heroes[w]; if (!h.carried && is.ground.deckAt(h.pos.x, h.pos.z, h.pos.y) === deck) riders.push(w); }
      ashore();
    },
    update(dt) {
      const t = is.time, calm = is.reduced ? 0.4 : 1, moving = clamp01(out / 3);
      // At the jetty it hardly moves, so that wheels stay on the floor; at sea it dances.
      boat.position.y = Math.sin(t * 1.3) * (0.02 + 0.07 * moving) * calm;
      boat.rotation.x = Math.sin(t * 1.1) * (0.004 + 0.03 * moving) * calm;
      boat.rotation.z = Math.sin(t * 0.9 + 1) * (0.006 + 0.03 * moving) * calm;
      root.position.set(px(mid + out), y, pz(mid + out));
      for (let i = 0; i < riders.length; i++) seat(riders[i]!);
      puff -= dt;
      if (puff <= 0) {
        puff = out > 0 ? 0.4 : 2.6;
        is.fx.burst('dot', px(mid + out + 3.35, 0.75), y + 2.8, pz(mid + out + 3.35, 0.75), { n: 1, color: 0xffffff, size: 0.42, out: 0.2, up: 0.9, fall: -0.02, life: 2, spread: 0.1 });
      }
      if (out > 0.4 && (wake -= dt) <= 0) {
        wake = 0.16;
        for (const s of [-1, 1]) is.ripples.poke(px(mid + out - 3 * (sailing ? 1 : -1), s * 1.6), pz(mid + out - 3 * (sailing ? 1 : -1), s * 1.6), 0.09, 1.4);
        is.fx.burst('ring', px(mid + out, 0), 0.08, pz(mid + out, 0), { n: 1, size: 2.4, life: 1.4 });
      }
      if (out > 0) return;
      // On deck with a finger or by a tap: a short moment, then the map.
      let on: Who | null = null, any = false;
      for (let i = 0; i < 2; i++) {
        const h = is.heroes[WHO[i]!];
        if (h.carried || is.ground.deckAt(h.pos.x, h.pos.z, h.pos.y) !== deck) continue;
        any = true;
        // Led there just now with a finger: not put down there by the crossing, and not a hero whose way to
        // something else (a ball in the sea, a friend) leads over the deck. A tap on the ferry has its own way.
        // A finger that points somewhere else (back at the land, along the shore) only leads round this way: that is no wish to sail.
        if (h.idle < 0.6 && means(h) && !h.going && !is.folk.onErrand(h.who) && (h.pos.x - x) * dx + (h.pos.z - z) * dz > length + 1.1) on = h.who;
      }
      if (!any) armed = true;
      stood = on && armed && is.party.on && !is.ui.choosing ? stood + dt : 0;
      if (stood > 0.35 && on) { stood = 0; leave(on); }
    },
    state: () => ({ out: +out.toFixed(2), armed, x: px(mid), z: pz(mid), land: { x: px(-2), z: pz(-2) }, deck: { x: px(mid - 1), z: pz(mid - 1) } }),
  };
  return toy;
}

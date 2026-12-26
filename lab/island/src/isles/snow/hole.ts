/**
 * The fishing hole and the seal who lives by it. Let the line down, something tugs, up it comes: a
 * hat that flies to a snow friend, a lantern fish, a bell, a snowball. What was found once stands on
 * the little shelf by the shore. The seal dives in and out as it likes, and whoever throws it a
 * snowball sees what a nose is for.
 */
import { Group, Mesh, Vector3, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { easeInOut } from '../../core/math.ts';
import { WHO, type Who } from '../../core/types.ts';
import type { InstallToy } from '../../island.ts';
import type { Friend } from '../../life/friends.ts';
import { fixed } from '../../render/bake.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, toyMat } from '../../render/toy.ts';
import { aboard, inView } from '../../toys/build/shared.ts';
import { addIcon } from '../../ui/icons.ts';
import { note } from '../../sound/sound.ts';
import { SOFT, cheerNear, hubOf, whole } from './hub.ts';
import { LAKE } from './land.ts';

addIcon('fishing', '<ellipse cx="34" cy="50" rx="26" ry="10" fill="#cfe9fb"/><ellipse cx="34" cy="50" rx="17" ry="6" fill="#4f93cf"/><path d="M4 26C16 8 26 6 34 8" stroke="#c4925f" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M34 8v34" stroke="#fff" stroke-width="3"/><circle cx="34" cy="43" r="7" fill="#ff8a7a"/><path d="M27 42a7 7 0 0 1 14 0z" fill="#fff"/>');
addIcon('catch', '<path d="M8 34c8-14 28-16 38-3l10-8v22l-10-8C36 50 16 48 8 34z" fill="#ffb84d"/><circle cx="20" cy="31" r="4" fill="#4a4060"/><path d="M30 24c4 6 4 14 0 20" stroke="#ff8a7a" stroke-width="4" fill="none"/><path d="M32 4v12M18 8l4 8M46 8l-4 8" stroke="#8fd2f5" stroke-width="5" stroke-linecap="round"/>');

export const HOLE = { x: 21, z: -0.4 } as const;
const SHELF = { x: 24.2, z: -1.4, yaw: -0.9 } as const;

type Find = 'fish' | 'hat' | 'ball' | 'bell' | 'glow' | 'star' | 'duck';
const FINDS: readonly Find[] = ['fish', 'hat', 'ball', 'bell', 'glow', 'star', 'duck'];

export interface Hole {
  /** Things fished out since the isle was opened. */
  caught: number;
  /** Times the seal has played with a ball. */
  juggled: number;
  /** A thrown snowball arrived at this friend. True when the seal keeps it going. */
  bounce(f: Friend, w: Who): boolean;
  fish(w: Who): void;
  readonly busy: boolean;
  seal: Friend;
}

function model(f: Find, n: number): Builder {
  const b = new Builder(), hue = SOFT[n % 6]!;
  if (f === 'fish') b.ball(0.34, hue, { scale: [0.55, 0.8, 1.2], seg: 12 }).cone(0.26, 0.36, hue, { at: [0, 0, -0.5], rot: [Math.PI / 2, 0, 0], scale: [0.4, 1, 1], seg: 7 }).eye(0.07, [0.16, 0.08, 0.24], { rot: [0, 1.1, 0] }).eye(0.07, [-0.16, 0.08, 0.24], { rot: [0, -1.1, 0] }).ring(0.2, 0.035, 0xffffff, { at: [0, 0, -0.02], scale: [0.95, 1.35, 1], seg: 10 });
  else if (f === 'hat') b.ball(0.4, hue, { scale: [1, 0.8, 1], seg: 12 }).ring(0.36, 0.09, 0xffffff, { rot: [Math.PI / 2, 0, 0], seg: 12 }).ball(0.14, 0xffffff, { at: [0, 0.38, 0], seg: 8 });
  else if (f === 'ball') b.ball(0.42, 0xffffff, { seg: 12 });
  else if (f === 'bell') b.lathe([[0.3, -0.17], [0.4, -0.2], [0.24, 0.1], [0.16, 0.4], [0, 0.45]], PAL.sun, { seg: 12 }).ball(0.1, PAL.woodDark, { at: [0, -0.24, 0], seg: 7 });
  else if (f === 'glow') b.ball(0.32, hue, { scale: [1, 1.1, 1], pat: 'paper', seg: 12 }).tube(0.14, 0.18, 0.1, PAL.cream, { at: [0, 0.36, 0], seg: 8 }).cone(0.18, 0.28, hue, { at: [0, 0, -0.44], rot: [Math.PI / 2, 0, 0], scale: [0.5, 1, 1], pat: 'paper', seg: 6 });
  else if (f === 'star') for (let i = 0; i < 5; i++) b.cone(0.18, 0.44, PAL.sun, { at: [Math.sin(i * 1.2566) * 0.22, Math.cos(i * 1.2566) * 0.22, 0], rot: [0, 0, -i * 1.2566], scale: [1, 1, 0.6], seg: 6 });
  else b.ball(0.32, PAL.sun, { scale: [0.9, 0.7, 1.2], seg: 12 }).ball(0.21, PAL.sun, { at: [0, 0.3, 0.2], seg: 10 }).cone(0.08, 0.18, PAL.orange, { at: [0, 0.28, 0.45], rot: [Math.PI / 2, 0, 0], seg: 6 }).eye(0.045, [0.1, 0.36, 0.36]).eye(0.045, [-0.1, 0.36, 0.36]);
  return b;
}

export const installHole: InstallToy = (is) => {
  const hub = hubOf(is), Y = LAKE.y + 0.03, { x: X, z: Z } = HOLE;
  const rim = new Builder().tube(0.98, 1.02, 0.05, 0x3f86c6, { at: [X, Y, Z], seg: 22 }).ring(1.02, 0.17, 0xffffff, { at: [X, Y + 0.04, Z], rot: [Math.PI / 2, 0, 0], seg: 22 });
  for (let i = 0; i < 7; i++) rim.ball(0.24, i % 2 ? 0xffffff : 0xdcebfb, { at: [X + Math.sin(i * 0.95 + 0.5) * 1.12, Y + 0.05, Z + Math.cos(i * 0.95 + 0.5) * 1.12], scale: [1.2, 0.6, 1], seg: 7, rings: 5 });
  is.scene.add(fixed(rim.mesh(toyMat, false)));
  is.ground.addCollider({ id: 'hole', x: X, z: Z, r: 0.85, top: 0.6, onBump: () => { is.sound.play('plip', { x: X, z: Z }); is.fx.burst('drop', X, Y + 0.1, Z, { n: 5, color: 0xcdeffa, size: 0.13, out: 1, up: 2, fall: 0.8, life: 0.7 }); } });

  // ---- The shelf with everything that was ever found ----
  const shelf = new Group(), sy = is.ground.height(SHELF.x, SHELF.z), bits = { now: whole(is.save.get('finds', 0), 0, 127) };
  shelf.position.set(SHELF.x, sy, SHELF.z);
  shelf.rotation.y = SHELF.yaw;
  const wares = new Mesh(new Builder().ball(0.01, 0, { seg: 4 }).build().geometry, toyMat);
  shelf.add(wares);
  is.scene.add(shelf);
  is.ground.addCollider({ id: 'shelf', x: SHELF.x, z: SHELF.z, r: 0.8, top: 2 });
  is.props.stand(shelf, [0, 0.9, 0], [1.2, 0.9, 0.3]);
  const fill = (): void => {
    const b = new Builder();
    for (const s of [-1, 1]) b.box(0.12, 1.8, 0.5, 0.05, PAL.wood, { at: [s * 1.2, 0.85, 0] });
    for (const y of [0.55, 1.35]) b.box(2.5, 0.1, 0.62, 0.04, 0xf0cfa0, { at: [0, y, 0] });
    b.box(2.8, 0.12, 0.8, 0.05, PAL.coral, { at: [0, 1.95, 0] }).ball(1.25, 0xffffff, { at: [0, 2, 0], scale: [1.05, 0.16, 0.34], seg: 12, rings: 5 });
    const all: BufferGeometry[] = [b.build().geometry];
    FINDS.forEach((f, i) => { if (bits.now & (1 << i)) all.push(model(f, i).build().geometry.scale(0.6, 0.6, 0.6).translate(i < 4 ? -0.84 + i * 0.56 : -0.62 + (i - 4) * 0.62, i < 4 ? 0.88 : 1.66, 0.04)); });
    wares.geometry.dispose();
    wares.geometry = mergeGeometries(all);
    for (const g of all) g.dispose();
  };
  fill();

  // ---- Line, float, and what hangs on it ----
  const float = new Builder().ball(0.17, PAL.coral, { seg: 10 }).ball(0.172, 0xffffff, { at: [0, 0.035, 0], scale: [1, 0.85, 1], seg: 10 }).tube(0.012, 0.012, 3.1, 0xffffff, { at: [0, 1.6, 0], seg: 4 }).mesh(toyMat, false), thing = new Mesh(new Builder().ball(0.01, 0, { seg: 4 }).build().geometry, toyMat), v = new Vector3();
  float.visible = thing.visible = false;
  is.scene.add(float, thing);
  let mode: 'idle' | 'wait' | 'tug' | 'up' = 'idle', t = 0, need = 2, who: Who = 'truck', bag: Find[] = [], last: Find | null = null;

  is.sound.define('reel', (k, when, g) => { for (let i = 0; i < 5; i++) k.tone(when + i * 0.06, (700 + i * 90) * g.pitch, 0.04, 0.05 * g.gain, 'triangle'); });
  const draw = (): Find => {
    if (!bag.length) {
      bag = [...FINDS];
      for (let i = bag.length - 1; i > 0; i--) { const j = is.rng.int(0, i), a = bag[i]!; bag[i] = bag[j]!; bag[j] = a; }
      if (bag[bag.length - 1] === last) bag.unshift(bag.pop()!);
    }
    return (last = bag.pop()!);
  };
  const pull = (w: Who): void => {
    mode = 'up';
    t = 0;
    const f = draw(), h = is.heroes[w], n = is.rng.int(0, 5);
    float.visible = false;
    thing.geometry.dispose();
    thing.geometry = model(f, n).build().geometry;
    thing.visible = true;
    h.jolt(-2.2);
    is.sound.play('reel', { x: X, z: Z });
    is.sound.play('splash', { x: X, z: Z, gain: 0.7 });
    is.fx.burst('drop', X, Y + 0.2, Z, { n: 20, color: [0xffffff, 0xbfe9fa], size: 0.17, out: 2.2, up: 4.4, fall: 1, life: 0.9 });
    api.caught++;
    bits.now |= 1 << FINDS.indexOf(f);
    is.save.set('finds', bits.now);
    // Up it goes, turns once so that everybody sees it, then to where it belongs.
    is.tasks.tween(1.3, (k) => { thing.position.set(X, Y + 0.2 + Math.sin(Math.min(1, k * 1.5) * Math.PI * 0.5) * 2.4, Z); thing.rotation.y = k * Math.PI * 4; thing.scale.setScalar(0.5 + Math.min(1, k * 2) * 0.9); }, () => { deliver(f, n, w); });
    is.fx.burst('star', X, Y + 2.4, Z, { n: 9, color: [0xffe28a, 0xffffff], size: 0.2, out: 2, up: 2, fall: 0.3, life: 1 });
    cheerNear(is, X, Z, 6);
  };
  /** Each find does something of its own on the way out. */
  const deliver = (f: Find, n: number, w: Who): void => {
    const figure = f === 'hat' ? nearestFigure() : null;
    let to = v.set(SHELF.x, sy + 1.6, SHELF.z), then = (): void => { fill(); is.sound.play('pop', { x: SHELF.x, z: SHELF.z }); is.fx.burst('star', SHELF.x, sy + 1.8, SHELF.z, { n: 7, color: SOFT, size: 0.18, out: 1.6, up: 1.8, fall: 0.3, life: 0.8 }); };
    if (figure) { to = v.set(figure.x, figure.y + figure.tall, figure.z); then = () => { hub.figures?.dress(figure, w, 'hat'); fill(); }; }
    if (f === 'fish') { const p = seal; to = v.set(p.x, p.y + 1.6, p.z); then = () => { p.joy(2); hub.chicks?.cheer(); fill(); }; }
    if (f === 'bell') for (let i = 0; i < 5; i++) is.tasks.after(i * 0.22, () => is.sound.play('bellring', { x: X, z: Z, pitch: note(i * 2) / 1046.5 }));
    if (f === 'ball') then = () => { const b = hub.balls?.nearest(X, Z); if (b) { b.body.r = Math.min(1, b.body.r + 0.2); hub.balls!.toss(b, 18.4, 7.4); } fill(); };
    if (f === 'glow') then = () => { hub.lanterns?.setAt(SHELF.x - 2.4, SHELF.z + 1.6, SOFT[n]!); fill(); };
    if (f === 'star') hub.lake?.spin(w);
    const x0 = thing.position.x, y0 = thing.position.y, z0 = thing.position.z, x1 = to.x, y1 = to.y, z1 = to.z;
    is.sound.play('whoosh', { x: x0, z: z0, pitch: 1.3 });
    is.tasks.tween(1, (k) => { thing.position.set(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * 1.8, z0 + (z1 - z0) * k); thing.scale.setScalar(1.4 - 0.8 * k); thing.rotation.y = k * 6; }, () => { thing.visible = false; mode = 'idle'; then(); });
  };
  const nearestFigure = () => {
    let best = null, bd = 1e9;
    for (const f of hub.figures?.list ?? []) { const d = Math.hypot(f.x - X, f.z - Z); if (f.balls.length > 1 && d < bd) { bd = d; best = f; } }
    return best;
  };

  // ---- The seal ----
  const seal = is.folk.add('seal', X + 1.4, Z - 2, -0.5);
  seal.home(X + 1.4, Z - 2);
  seal.stay = true;
  seal.root.rotation.order = 'YXZ';
  let dive = -1, rest = 7, game = -1, bounces = 0, mate: Who = 'unicorn';
  const api: Hole = {
    caught: 0, juggled: 0, seal,
    get busy() { return mode !== 'idle'; },
    bounce(f, w) {
      if (f !== seal || dive >= 0) return false;
      if (game < 0) { game = 0; bounces = 0; api.juggled++; mate = w; }
      return true;
    },
    fish(w) {
      if (mode === 'tug') { pull(w); return; }
      if (mode !== 'idle') return;
      mode = 'wait';
      t = 0;
      need = is.rng.range(1.2, 2.2);
      who = w;
      float.visible = true;
      const h = is.heroes[w];
      h.face(X, Z, 1);
      h.jolt(1.4);
      is.folk.stay(w, 7);
      is.sound.play('plip', { x: X, z: Z });
      is.fx.burst('ring', X, Y + 0.08, Z, { n: 1, size: 0.8, life: 0.9, color: 0xffffff });
    },
  };
  hub.hole = api;
  const act = { icon: () => (mode === 'tug' ? 'catch' : 'fishing'), can: (w: Who) => !aboard[w] && (mode === 'idle' || mode === 'tug'), run: (w: Who) => api.fish(w) };
  is.interact.add({ id: 'fishing', x: X, y: Y, z: Z, size: 1.2, reach: 3.3, rank: 1.3, acts: { truck: act, unicorn: act } });

  const fishing = (dt: number): void => {
    t += dt;
    const tug = mode === 'tug', bob = tug ? -0.16 + Math.sin(t * 9) * 0.12 : Math.sin(is.time * 2.4) * 0.03;
    float.position.set(X, Y + 0.12 + bob, Z);
    float.rotation.z = tug ? Math.sin(t * 7) * 0.2 : 0;
    if (mode === 'wait' && t > need) { mode = 'tug'; t = 0; is.sound.play('plip', { x: X, z: Z, pitch: 0.8 }); }
    if (tug) {
      if (((t * 3) | 0) !== (((t - dt) * 3) | 0)) { is.fx.burst('ring', X, Y + 0.08, Z, { n: 1, size: 0.7, life: 0.7, color: 0xffffff }); is.sound.play('plip', { x: X, z: Z, gain: 0.6 }); }
      // Nobody has to be quick: after a while the seal pushes it up from below.
      if (t > 4) pull(who);
    }
  };
  /** Into the hole head first, a turn under the ice, and out again on the other side of it. */
  const diving = (dt: number): void => {
    dive += dt;
    const k = dive, r = seal.root;
    if (k < 0.8) { const u = easeInOut(k / 0.8); r.position.set(seal.x + (X - seal.x) * u, Y + Math.sin(u * Math.PI) * 1.3 - u * 1.2, seal.z + (Z - seal.z) * u); r.rotation.set(u * 1.7, Math.atan2(X - seal.x, Z - seal.z), 0); }
    else if (k < 2.6) r.position.set(X, Y - 4, Z);
    else if (k < 5) { const u = Math.min(1, (k - 2.6) / 0.5), d = Math.min(1, (5 - k) / 0.4); r.position.set(X, Y - 1.6 + 1.1 * easeInOut(Math.min(u, d)), Z); r.rotation.set(0, Math.sin(k * 1.8) * 0.9, 0); }
    else if (k < 5.9) { const u = easeInOut((k - 5) / 0.9); r.position.set(X + (seal.x - X) * u, Y - 0.6 * (1 - u) + Math.sin(u * Math.PI) * 1.5, Z + (seal.z - Z) * u); r.rotation.set(-0.7 * (1 - u), Math.atan2(seal.x - X, seal.z - Z), 0); }
    for (const at of [0.7, 2.6, 5]) if (k >= at && k - dt < at) { is.sound.play('splash', { x: X, z: Z, gain: 0.45 }); is.fx.burst('drop', X, Y + 0.1, Z, { n: 12, color: [0xffffff, 0xbfe9fa], size: 0.15, out: 1.6, up: 3, fall: 0.9, life: 0.8 }); }
    if (k >= 2.6 && k - dt < 2.6) seal.say(1.2);
    if (k > 5.9) { dive = -1; rest = is.rng.range(11, 19); }
  };
  /** Five times up and down on the nose, then back to whoever threw it. */
  const juggling = (dt: number): void => {
    const e = hub.balls?.extra, r = seal.root, was = game;
    if (!e) { game = -1; return; }
    game += dt * 1.25;
    r.rotation.x = -0.3;
    r.position.y += Math.max(0, 0.12 - Math.abs((game % 1) - 0.05)) * 1.4;
    if ((game | 0) !== (was | 0)) { bounces++; is.sound.play('boop', { x: seal.x, z: seal.z, pitch: 1 + bounces * 0.12 }); is.fx.burst('dot', seal.x, seal.y + 2, seal.z, { n: 3, color: 0xffffff, size: 0.16, out: 1, up: 1, life: 0.5 }); }
    if (bounces < 5) { const u = game % 1; e.r = 0.3; e.x = seal.x + Math.sin(seal.heading) * 0.5; e.z = seal.z + Math.cos(seal.heading) * 0.5; e.y = seal.y + 2.05 + Math.sin(u * Math.PI) * (0.9 + bounces * 0.35); return; }
    game = -1;
    e.r = 0;
    const h = is.heroes[mate];
    is.fx.burst('dot', e.x, e.y, e.z, { n: 14, color: [0xffffff, 0xe2edff], size: 0.24, out: 2, up: 1.8, fall: 0.5, life: 0.8 });
    is.fx.burst('heart', seal.x, seal.y + 2.2, seal.z, { n: 5, color: 0xff9fc4, size: 0.22, out: 1, up: 1.8, fall: 0.1, life: 1.2 });
    seal.joy(2);
    if (Math.hypot(h.pos.x - seal.x, h.pos.z - seal.z) < 12) h.cheer();
  };

  return {
    id: 'hole',
    update(dt) {
      if (mode === 'wait' || mode === 'tug') fishing(dt);
      if (game >= 0) { juggling(dt); return; }
      if (dive >= 0) { diving(dt); return; }
      rest -= dt;
      let near = false;
      for (let k = 0; k < 2; k++) { const p = is.heroes[WHO[k]!].pos; if (Math.hypot(p.x - seal.x, p.z - seal.z) < 3.2) near = true; }
      if (rest < 0 && !near && !seal.on && !seal.going && mode === 'idle' && is.day.night < 0.5 && Math.hypot(seal.x - X, seal.z - Z) < 5) { dive = 0; seal.say(1.3); }
    },
    draw() { shelf.visible = inView(is, SHELF.x, SHELF.z, 2); },
    state: () => ({ mode, caught: api.caught, juggled: api.juggled, finds: bits.now, dive: +dive.toFixed(1) }),
  };
};

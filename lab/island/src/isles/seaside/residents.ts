/**
 * Who lives at the seaside and what they wish for. Any order, never timed, never wrong.
 * Each wish that comes true changes the island for good; some friends then
 * think of one more thing.
 */
import { Group, Mesh } from 'three';
import { WHO, type Who } from '../../core/types.ts';
import type { InstallToy } from '../../island.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, toyMat } from '../../render/toy.ts';
import { POND, ducks } from './toys/pond.ts';
import { addIcon } from '../../ui/icons.ts';
import { SAND, SX, baseH, sampleBase } from '../../world/land.ts';
import { PLACES } from './land.ts';
import { ink } from '../../toys/build/shared.ts';
import { bring, toss } from '../../life/asks.ts';
import type { Friend } from '../../life/friends.ts';
import { wishesIn, type Goal } from '../../life/wishes.ts';
import type { SeasideScenery } from './scenery.ts';
addIcon('pool', '<path d="M4 24h14c2 20 26 20 28 0h14v30a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" fill="#f3cf8c"/><path d="M19 30c4 15 22 15 26 0-4-4-8 3-13 0s-9 4-13 0z" fill="#7cc8ee"/><path d="M32 4c5 7 7 10 7 13a7 7 0 0 1-14 0c0-3 2-6 7-13z" fill="#7cc8ee"/>');
addIcon('tolight', '<path d="M40 54 43 22h11l3 32z" fill="#fff6e4"/><path d="M42 32h14l.8 8H41zM40.500 48h17l.5 6H40z" fill="#ff8a7a"/><path d="M41 21c2-9 13-9 15 0z" fill="#ff8a7a"/><rect x="44" y="14" width="9" height="8" rx="2" fill="#ffd86e"/><path d="M4 34h20v13H4z" fill="#ff8a7a"/><path d="M24 30h7l6 7v10H24z" fill="#ffc94d"/><circle cx="11" cy="49" r="6" fill="#5b5470"/><circle cx="29" cy="49" r="6" fill="#5b5470"/><circle cx="13" cy="25" r="9" fill="#5d5a86"/><circle cx="15" cy="26" r="6" fill="#fff"/><path d="m20 23 9 3-9 4z" fill="#ffa24f"/><circle cx="16" cy="25" r="2" fill="#4a4060"/>');
addIcon('wakelight', '<path d="M22 58 26 24h12l4 34z" fill="#c9c6d6"/><path d="M24 34h16l1 8H23z" fill="#a9a5bc"/><path d="M24 23c2-11 14-11 16 0z" fill="#a9a5bc"/><path d="M50 4c2 9 4 11 12 13-8 3-10 5-12 13-2-8-4-10-12-13 8-2 10-4 12-13z" fill="#ffc94d"/><path d="M12 30c1 6 3 8 9 9-6 2-8 4-9 10-1-6-3-8-9-10 6-1 8-3 9-9z" fill="#ff8dbd"/>');
addIcon('greyflower', '<path d="M32 36v22" stroke="#a9b8ac" stroke-width="6" stroke-linecap="round"/><g fill="#cfcdd9"><circle cx="32" cy="15" r="9"/><circle cx="20" cy="24" r="9"/><circle cx="44" cy="24" r="9"/><circle cx="25" cy="37" r="9"/><circle cx="39" cy="37" r="9"/></g><circle cx="32" cy="27" r="8" fill="#b3b0c2"/><path d="M53 2c1 6 3 8 9 9-6 2-8 4-9 10-1-6-3-8-9-10 6-1 8-3 9-9z" fill="#ffc94d"/>');
addIcon('puffinride', '<path d="M4 34h27v16H4z" fill="#ff8a7a"/><path d="M31 27h13l11 11v12H31z" fill="#ffc94d"/><path d="M36 31h7l6 7H36z" fill="#e4f6ff"/><circle cx="16" cy="53" r="7.500" fill="#5b5470"/><circle cx="44" cy="53" r="7.500" fill="#5b5470"/><circle cx="16" cy="53" r="3" fill="#fff"/><circle cx="44" cy="53" r="3" fill="#fff"/><path d="M6 34c0-24 22-24 22 0z" fill="#5d5a86"/><circle cx="20" cy="22" r="7" fill="#fff"/><path d="m25 18 12 4-12 5z" fill="#ffa24f"/><circle cx="21" cy="21" r="2.300" fill="#4a4060"/>');
export const installResidents: InstallToy = (is) => {
  const folk = is.folk, { to, face } = folk, over = (f: Friend) => folk.over(f), L = PLACES.lighthouse;
  const pop = folk.rise.bind(folk), doing = folk.doing.bind(folk), digAt = folk.digAt.bind(folk), paintAt = folk.paintAt.bind(folk);
  const rabbit = folk.add('rabbit', 3.6, -1.2), otter = folk.add('otter', 4.6, 12.6, 0.3), hog = folk.add('hedgehog', -14.2, -4.2, 0.2), puffin = folk.add('puffin', 14.4, -7.0, 0.5);
  let kite: Group | null = null, play = false, castle = false, hatM: Mesh | null = null, pool: { x: number; z: number } | null = null;

  // ---- The rabbit's house, and then a ball to play with ----
  is.wishes.add({ id: 'house', by: rabbit, icon: 'greyhouse|house', at: over(rabbit), goal: (w, o) => { const m = is.paint.get('house1')!.mesh.position; paintAt(w, o, m.x - 0.5, m.z + 2.9, 2.2); face(o, m.x, m.z); }, /* Two are grey, and either one counts. */ done: () => is.paint.get('house1')?.awake === true || is.paint.get('house2')?.awake === true, grant: (again) => {
    const b = new Builder(), col = [PAL.coral, PAL.sun, PAL.sky, PAL.pink]; b.box(0.5, 0.36, 0.5, 0.1, PAL.wood, { at: [0, 0.18, 0] }); col.forEach((c, i) => { const x = Math.sin(i * 1.7) * 0.42, z = Math.cos(i * 1.7) * 0.3, y = 2.1 + i * 0.32; b.ball(0.33, c, { at: [x, y, z], scale: [0.92, 1.12, 0.92], seg: 9 }).tube(0.012, 0.012, y - 0.5, PAL.cream, { at: [x / 2, y / 2 + 0.14, z / 2], rot: [z / y, 0, -x / y], seg: 3 }); });
    folk.sway(pop(b, 8.7, -2.2, again), 0.05); if (!again) rabbit.joy(3); ball();
  } });
  function ball(): void {
    // One ball, and it comes to the houses by itself: the beach is too far away for the first game.
    const game = bring(is, rabbit, ['ball0'], 'ball', 2.6), b = is.physics.find('ball0');
    if (b && !wishesIn(is.save).includes('ball')) toss(is, b, 0.4, 4.2, 1.3);
    is.wishes.add({ ...game, id: 'ball', grant: (again) => {
    play = true; if (again) { const b = is.physics.find('ball0'); if (b) { b.x = rabbit.x + 1.4; b.z = rabbit.z + 1; b.y = is.ground.height(b.x, b.z) + b.r; } } else rabbit.joy(3);
    const g = new Builder(); for (const s of [-1, 1]) g.tube(0.08, 0.08, 1.3, PAL.white, { at: [s * 1.1, 0.65, 0], seg: 7 }); g.pill(0.08, 2.1, PAL.white, { at: [0, 1.32, 0], rot: [0, 0, Math.PI / 2], seg: 7 }); for (let i = 0; i < 5; i++) g.tube(0.02, 0.02, 1.3, 0xbfe4f5, { at: [-0.75 + i * 0.375, 0.66, -0.25], rot: [0.35, 0, 0], seg: 4 }); for (let i = 0; i < 3; i++) g.tube(0.02, 0.02, 2.1, 0xbfe4f5, { at: [0, 0.3 + i * 0.36, -0.4 + i * 0.14], rot: [0, 0, Math.PI / 2], seg: 4 }); pop(g, 6.6, 1.2, again, -0.7);
  } }); }

  // ---- The otter's pool, and then a castle beside it ----
  /** Is there dug water near the otter that is not the ducklings' pond or the sea? Looks along a few rays. */
  const at = { x: 0, z: 0, d: 0 }; const findPool = (): boolean => { at.d = 0; for (let j = -10; j <= 10; j++) for (let i = -10; i <= 10; i++) { const x = otter.x + i * 0.4, z = otter.z + j * 0.4; if (x < SAND.x0 + 1 || x > SAND.x1 - 0.5 || z < SAND.z0 + 1 || Math.hypot(x - POND.x, z - POND.z) < 4) continue; const n = Math.round((z - SAND.z0) / SAND.cell) * SX + Math.round((x - SAND.x0) / SAND.cell); if (sampleBase(baseH, x, z) < 0.2) continue; const w = is.sand.w[n]! ; if (w > at.d) { at.d = w; at.x = x; at.z = z; } } return at.d > 0.14; };
  is.events.on('castle', (e) => { if (e.on) castle = true; });
  const dive = (x: number, z: number): void => { pool = { x, z }; is.save.set('pool', pool); otter.stay = true; otter.home(x, z); otter.goTo(x, z, () => { otter.swim = -0.12; otter.put(x, z, otter.heading); is.fx.burst('drop', x, 0.2, z, { n: 16, color: [0xffffff, 0xcdf3fa], size: 0.15, out: 2.2, up: 3.4, fall: 0.9, life: 0.9 }); is.sound.play('splash', { x, z }); is.ripples.poke(x, z, -0.14, 1.3); }); };
  is.wishes.add({ id: 'pool', by: otter, icon: 'pool', at: over(otter), goal: (w, o) => { const x = otter.homeX, z = Math.min(otter.homeZ, 12.8); digAt(w, o, x - (w === 'truck' ? 4.1 : 3.3), z, x, z, 0.1); }, done: findPool, grant: (again) => {
    if (again) { const s = is.save.get<{ x?: unknown; z?: unknown } | null>('pool', null); if (s && typeof s.x === 'number' && typeof s.z === 'number') { pool = { x: s.x, z: s.z }; otter.stay = true; otter.home(s.x, s.z); otter.swim = -0.12; otter.put(s.x, s.z); } } else { otter.joy(1.4); is.tasks.after(1.5, () => dive(at.x, at.z)); }
    const b = new Builder(); b.ring(0.62, 0.2, PAL.white, { at: [0, 0.55, 0], rot: [0.25, 0, 0], seg: 20 }); for (let i = 0; i < 4; i++) b.ring(0.62, 0.215, PAL.coral, { at: [0, 0.55, 0], rot: [0.25, 0, i * 1.571], seg: 5, arc: 0.7 }); pop(b, 6.6, 10.6, again, -0.4); is.wishes.add({ id: 'castle', by: otter, icon: 'castle', at: over(otter), goal: (_w, o) => { const x = -0.4, z = 11.2; to(o, x, z, 0.35, 0.6); face(o, x + 3, z); o.friend = _w === 'truck'; o.then = (v) => { if (!doing('castle', 0.1)(v)) { doing('paw', 0.1)(v); is.tasks.after(1.3, () => { if (Math.hypot(is.heroes[v].pos.x - x, is.heroes[v].pos.z - z) < 1.5) doing('castle', 0.1)(v); }); } }; }, done: () => castle, grant: (a2) => { if (!a2) otter.joy(3); const c = new Builder(); for (let i = 0; i < 3; i++) c.tube(0.05, 0.06, 1.9 + i * 0.3, PAL.wood, { at: [i * 0.8 - 0.8, 0.9 + i * 0.15, 0], seg: 6 }).cone(0.3, 0.62, [PAL.pink, PAL.sun, PAL.sky][i]!, { at: [i * 0.8 - 0.5, 1.65 + i * 0.3, 0], rot: [0, 0, -Math.PI / 2], scale: [1, 1, 0.2], seg: 8 }); folk.sway(pop(c, 0.4, 8.0, a2), 0.04); } });
  } });

  // ---- The hedgehog's meadow, and then a hat ----
  const M = is.scenery.flowers, mine: number[] = []; M.each(-17, -0.9, 3.2, (i) => mine.push(i)); // beside the road, where no roof hides them
  /** Trot on from one sleeping flower to the next; wherever she goes they open. A finger ends it at once. */
  const stroll = (left: number, been: number[] = []) => (v: Who): void => {
    const h = is.heroes[v];
    let next = -1, best = 1e9;
    for (const f of mine) {
      // One that stayed asleep although she stood on it waits for the next round.
      if (M.awake[f] || been.includes(f)) continue;
      const d = Math.hypot(M.x[f]! - h.pos.x, M.z[f]! - h.pos.z);
      if (d < best) { best = d; next = f; }
    }
    if (next < 0 || left <= 0 || (v === 'truck' && ink.truck.left <= 0)) return;
    h.goTo(M.x[next]!, M.z[next]!, { stop: 0.3, then: () => stroll(left - 1, [...been, next])(v) });
  };
  is.wishes.add({ id: 'meadow', by: hog, icon: 'greyflower|flower', at: over(hog), goal: (w, o) => { const h = is.heroes[w].pos; let bd = 1e9; to(o, hog.x, hog.z, 2.6); for (let i = 0; i < mine.length; i++) { const f = mine[i]!; if (M.awake[f]) continue; const d = Math.hypot(M.x[f]! - h.x, M.z[f]! - h.z); if (d < bd) { bd = d; paintAt(w, o, M.x[f]!, M.z[f]!, M.y[f]! + 0.5); o.stop = 0.3; o.then = stroll(12); } } }, done: () => { let n = 0; for (let i = 0; i < mine.length; i++) if (M.awake[mine[i]!]) n++; const sown = is.save.get<unknown>('seeds', []); if (Array.isArray(sown)) for (const q of sown) if (Array.isArray(q) && Math.hypot(q[0] - hog.homeX, q[1] - hog.homeZ) < 6) n++; return n >= Math.min(9, mine.length); }, grant: (again) => {
    if (!again) hog.joy(3); const b = new Builder(); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) b.box(0.5, 0.05, 0.5, 0.02, (i + j) % 2 ? PAL.white : PAL.coral, { at: [i * 0.5 - 0.75, 0.05, j * 0.5 - 0.75] }); b.tube(0.4, 0.36, 0.26, PAL.wood, { at: [-0.35, 0.2, -0.3], seg: 12 }).tube(0.3, 0.3, 0.2, 0xffe3c2, { at: [0.4, 0.18, 0.2], seg: 14 }).tube(0.31, 0.31, 0.08, PAL.pink, { at: [0.4, 0.31, 0.2], seg: 14 }).ball(0.08, PAL.coral, { at: [0.4, 0.4, 0.2], seg: 7 }).ball(0.12, PAL.leaf, { at: [-0.45, 0.38, -0.3], seg: 7 }).ball(0.12, PAL.coral, { at: [-0.25, 0.38, -0.25], seg: 7 }); pop(b, -18.6, -2.6, again, 0.5);
    const k = new Builder(); k.cone(0.7, 1.1, PAL.sky, { at: [0, 0.55, 0], scale: [1, 1, 0.12], seg: 4 }).cone(0.7, 0.7, PAL.sun, { at: [0, -0.34, 0], rot: [Math.PI, 0, 0], scale: [1, 1, 0.12], seg: 4 }); for (let i = 0; i < 4; i++) k.ball(0.13, [PAL.pink, PAL.mint, PAL.coral, PAL.lilac][i]!, { at: [Math.sin(i * 1.4) * 0.16, -0.95 - i * 0.36, 0], scale: [1.5, 0.7, 0.5], seg: 6 }); kite = pop(k, -22.2, -4.4, again); hat();
  } });
  function hat(): void { is.wishes.add({ id: 'hoghat', by: hog, icon: 'hat:wreath', at: over(hog), goal: (w, o) => { const c = is.heroes[w].slot.hat!.children; for (let j = 0; j < c.length; j++) if (c[j]!.visible) { to(o, hog.x, hog.z, 3); return; } const t = is.interact.things.find((k) => k.id === 'hatstand'); if (t) { to(o, t.x, t.z, t.reach - 0.2, t.y); o.then = (v) => { t.acts[v]?.run(v); const h = is.heroes[v]; is.tasks.after(1.3, () => { if (!h.going && !h.busy && h.idle > 1) h.goTo(hog.x, hog.z, { stop: 3 }); }); }; } }, done: () => { for (let i = 0; i < 2; i++) { const h = is.heroes[WHO[i]!]; if (Math.hypot(h.pos.x - hog.x, h.pos.z - hog.z) > 5) continue; const c = h.slot.hat!.children; for (let j = 0; j < c.length; j++) if (c[j]!.visible) return true; } return false; }, grant: (again) => {
    const b = new Builder(); b.ring(0.36, 0.07, PAL.leaf, { at: [0, 0, 0], rot: [Math.PI / 2, 0, 0], seg: 14 }); for (let i = 0; i < 6; i++) b.ball(0.12, [PAL.pink, PAL.sun, PAL.white][i % 3]!, { at: [Math.sin(i * 1.047) * 0.36, 0.06, Math.cos(i * 1.047) * 0.36], scale: [1, 0.7, 1], seg: 7 }); hatM = new Mesh(b.build().geometry, toyMat); hatM.position.set(0, hog.look.crown + 0.02, 0); hog.head.add(hatM); if (!again) { hog.joy(3); is.sound.play('pop'); }
  } }); }

  // ---- The puffin wants to go home to the lighthouse, and see it shine ----
  const lift = { icon: 'paw', can: (w: Who): boolean => !puffin.on && !is.heroes[w].mount, run: (w: Who): void => { puffin.board(is.heroes[w]); is.heroes[w].jolt(0, 0, 1.2); is.sound.play('pop'); } };
  /** The way to the little island: over the bridge, which is always open. */
  const home = (_w: Who, o: Goal): void => to(o, L.x - 1, L.z + 4.6, 0.8, 2);
  const pick = is.interact.add({ id: 'puffin', x: puffin.x, y: puffin.y + 1, z: puffin.z, size: 1.1, reach: 2.6, rank: 1.1, acts: { truck: lift, unicorn: lift } });
  folk.leaveTap(puffin, () => pick.on);
  is.wishes.add({ id: 'puffin', by: puffin, icon: 'puffinride|lighthouse', at: over(puffin), goal: (w, o) => { if (!puffin.on) { to(o, puffin.x, puffin.z, 2.6, puffin.y + 1); o.then = (v) => { if (!puffin.on && !is.heroes[v].mount) lift.run(v); }; return; } home(w, o); }, done: () => Math.hypot(puffin.x - L.x, puffin.z - L.z) < 8, grant: (again) => {
    pick.on = false; if (again) puffin.put(L.x - 1.6, L.z + 4.2, 0); else { const h = puffin.on; if (h) puffin.leave(h.pos.x + h.fz * 2, h.pos.z - h.fx * 2); puffin.joy(3); } puffin.home(L.x - 1.6, L.z + 4.2);
    const b = new Builder(); b.tube(0.07, 0.09, 3.6, PAL.white, { at: [0, 1.8, 0], seg: 8 }).ball(0.14, PAL.sun, { at: [0, 3.65, 0], seg: 8 }); for (let i = 0; i < 5; i++) b.box(0.32, 0.72, 0.06, 0.02, i % 2 ? PAL.white : PAL.sky, { at: [0.2 + i * 0.29, 3.1 + Math.sin(i * 1.3) * 0.06, Math.sin(i * 1.5) * 0.08] }); b.ball(0.35, PAL.stone, { at: [0, 0.05, 0], scale: [1.3, 0.6, 1.1], seg: 8 }); folk.sway(pop(b, L.x - 4.6, L.z + 2.4, again), 0.02);
    is.wishes.add({ id: 'shine', by: puffin, icon: 'wakelight', at: over(puffin), goal: (w, o) => { home(w, o); paintAt(w, o, L.x - 0.6, L.z + 4, 3, (is.scenery as SeasideScenery).lighthouse); face(o, L.x, L.z);
      // The paint is back over the bridge. Nobody has to turn round for it: the truck wakes the light with its hooter.
      if (o.via) { o.via = false; o.then = folk.sign('sparkle', (v) => { is.heroes[v].jolt(1.2, 0, 1.4); is.paint.wake((is.scenery as SeasideScenery).lighthouse, null, is.heroes[v].pos); }); } }, done: () => (is.scenery as SeasideScenery).lighthouse.awake, grant: (a2) => {
      // Bunting along the bridge.
      const w = PLACES.bridgeWest, len = PLACES.bridgeEast.x - w.x, g = new Builder(), cols = [PAL.coral, PAL.sun, PAL.sky, PAL.pink, PAL.mint, PAL.lilac]; for (const q of [-1, 1]) { for (let i = 0; i <= 4; i++) g.tube(0.06, 0.07, 0.95, PAL.cream, { at: [len * (0.06 + i * 0.22), -0.35, q * 1.42], seg: 6 }); for (let i = 0; i < 20; i++) { const n = ((i % 5) + 0.5) / 5; g.cone(0.17, 0.36, cols[(i + (q > 0 ? 3 : 0)) % 6]!, { at: [len * (0.06 + (Math.floor(i / 5) + n) * 0.22), -0.18 - Math.sin(n * Math.PI) * 0.34, q * 1.42], rot: [Math.PI, 0, 0], scale: [1, 1, 0.25], seg: 6 }); } } pop(g, w.x, w.z, a2).position.y = is.ground.land(w.x, w.z) + 1.5;
      if (!a2) { puffin.joy(3); is.camera.glance(L.x, L.z, 2.6, 30); } } });
  } });

  // ---- The duck mother calls for her little ones (the pond and the ducks live in toys/build/pond.ts) ----
  const lily = new Builder().ball(0.42, 0x7fcf9a, { at: [0, -0.02, 0], scale: [1, 0.12, 0.9], seg: 12, rings: 4 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; lily.ball(0.13, 0xffffff, { at: [Math.cos(a) * 0.15, 0.12, Math.sin(a) * 0.15], rot: [Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6], scale: [0.7, 1.2, 0.7], seg: 6, rings: 4 }); } lily.ball(0.08, 0xffd65c, { at: [0, 0.18, 0], seg: 6, pat: 'fixed' });
  is.props.define('lily', lily.build(), { r: 0.32, shape: 'float', mass: 0.6, bounce: 0.1, sink: 0.5, moored: true }, 5);
  /** Where the channel to the sea ends so far. */
  const channelEnd = (): number => {
    let z = POND.z + 1.4;
    while (z < 17.5 && is.sand.sample(is.sand.h, POND.x, z) < -0.16) z += 0.2;
    return z;
  };
  const channel = (w: Who, o: Goal): void => {
    if (ducks.open) {
      to(o, POND.x + 4.6, 14.6, 0.6, 0.4);
      face(o, POND.x, 14.6);
      // Nobody only waits for them: called, they swim faster.
      o.then = folk.sign('hello', (v) => { is.interact.onHello(v); ducks.call(); });
      return;
    }
    // Her hooves reach less far ahead than his shovel.
    const z = channelEnd(), back = w === 'truck' ? 1.9 : 1.1;
    digAt(w, o, POND.x, Math.max(POND.z + 0.1, z - back), POND.x, 26, Math.max(1.6, (17.6 - z) / 1.35 + 1.1));
    const dig = o.then!;
    /** She paws a little further each time, until the sea is reached. */
    const paws = (left: number) => (v: Who): void => {
      dig(v);
      if (left > 0) folk.whenFree(v, () => {
        if (!ducks.open) is.heroes[v].goTo(POND.x, Math.min(17, channelEnd() - 0.9), { stop: 0.35, then: () => { is.heroes[v].face(POND.x, 26, 1, 9); paws(left - 1)(v); } });
      });
    };
    o.then = w === 'unicorn' ? paws(5) : (v) => {
      dig(v);
      const h = is.heroes[v];
      is.tasks.after(6, () => { if (!h.busy && !h.going && h.idle > 4) h.goTo(POND.x + 5, 14.6, { stop: 0.5 }); });
    };
    o.friend = w === 'unicorn';
  };
  /** The sand gives way by itself, bit by bit, down to the sea. */
  const giveWay = (): void => {
    for (let i = 0; i < 9; i++) is.tasks.after(i * 0.25, () => {
      const z = POND.z + 1 + i;
      if (z > 18.4) return;
      is.sand.dig(POND.x, z, 1.25, 0.75);
      is.fx.burst('drop', POND.x, 0.3, z, { n: 5, color: [0xffffff, 0xcdf3fa], size: 0.13, out: 1.2, up: 2, fall: 0.8, life: 0.6 });
      is.sound.play('sand', { x: POND.x, z });
      is.events.emit('sand', { x: POND.x, z, volume: 0 });
    });
  };
  is.wishes.add({ id: 'ducks', icon: 'ducklings', goal: channel, help: giveWay, at: (o) => { o.x = ducks.x; o.y = ducks.y; o.z = ducks.z; }, done: () => ducks.free >= ducks.all, grant: (again) => { ([[-12.6, 11.2, 0xffc3da], [-11.2, 12.4, 0xffffff], [-10.1, 11.1, 0xffe08a], [-13, 16.6, 0xffc3da], [-8.6, 16.9, 0xffffff]] as const).forEach((l, i) => { const f = (): void => { is.props.spawn('lily', { id: 'lily' + i, x: l[0], z: l[1], y: 0, tint: l[2] }); if (!again) { is.sound.play('plip', { x: l[0], z: l[1], pitch: 1 + i * 0.12 }); is.fx.burst('ring', l[0], 0.1, l[1], { n: 1, size: 0.9, life: 1, color: l[2] }); } }; if (again) f(); else is.tasks.after(0.6 + i * 0.25, f); }); } });

  let kick = 0;
  return {
    id: 'residents',
    update(dt) {
      pick.x = puffin.x; pick.y = puffin.y + 1; pick.z = puffin.z;
      if (kite) { const t = is.time * (is.reduced ? 0.4 : 1); kite.position.x = -22.2 + Math.sin(t * 0.5) * 1.6; kite.position.y = is.ground.height(-22.2, -4.4) + 5 + Math.sin(t * 0.9) * 0.5; kite.rotation.set(-0.5 + Math.sin(t * 0.7) * 0.12, Math.sin(t * 0.4) * 0.3, Math.sin(t * 0.5 + 0.8) * 0.35); }
      // The otter floats while there is water, and stands up when somebody fills the pool.
      if (pool && !otter.going && !otter.on) { const deep = is.ground.depth(otter.x, otter.z) > 0.1; if (deep && otter.swim === null) otter.swim = -0.12; else if (!deep && otter.swim !== null) { otter.swim = null; otter.put(otter.x, otter.z); } if (deep && ((is.time * 2) | 0) !== (((is.time - dt) * 2) | 0)) is.ripples.poke(otter.x, otter.z, 0.02, 0.8); }
      // The rabbit kicks the ball back, softly, to whoever is near.
      kick -= dt; if (play && kick < 0) { kick = 0.25; for (let i = 0; i < 3; i++) { const b = is.physics.find('ball' + i); if (!b || !b.on || b.held || !b.grounded || Math.hypot(b.x - rabbit.x, b.z - rabbit.z) > 1.8 || Math.hypot(b.vx, b.vz) > 2.4) continue; const a = is.heroes.truck.pos, c = is.heroes.unicorn.pos, p = Math.hypot(a.x - b.x, a.z - b.z) < Math.hypot(c.x - b.x, c.z - b.z) ? a : c, d = Math.hypot(p.x - b.x, p.z - b.z); if (d > 11 || d < 1.6) continue; b.vx = ((p.x - b.x) / d) * 4.2; b.vz = ((p.z - b.z) / d) * 4.2; b.vy = 3.4; rabbit.hop(1); is.sound.play('boop', { x: b.x, z: b.z }); kick = 1.6; break; } }
    },
    state: () => ({ granted: is.wishes.granted, friends: folk.friends.map((f) => [f.kind, +f.x.toFixed(1), +f.z.toFixed(1), !!f.on, f.swim !== null]) }),
  };
};

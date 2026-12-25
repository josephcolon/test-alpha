/**
 * Mending the bridge. Four big planks lie about the island. Either hero takes
 * one along, it flies into the next gap, and its two bolts are driven home
 * with any gesture: tap, swipe, twist or hold. Every piece can be driven on at
 * once, so the bridge grows under the wheels. Two children can take a bolt each.
 */
import { Group, InstancedMesh, Object3D } from 'three';
import { clamp, easeInOut } from '../../core/math.ts';
import type { Who } from '../../core/types.ts';
import type { InstallToy } from '../../island.ts';
import type { Thing } from '../../play/interact.ts';
import type { Body } from '../../play/physics.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, instances } from '../../render/toy.ts';
import { PLACES } from '../../world/land.ts';
import { aboard, inView } from './shared.ts';
/** Boards of each piece: first and one past the last. The first and last three boards never broke. */
const PIECES = [[3, 6], [6, 9], [9, 12], [12, 14]] as const, N = 17, o = new Object3D();
const LIE: readonly (readonly [number, number, number])[] = [[14.6, -6.6, 0.5], [6.2, 10.6, 1.2], [12.0, 4.2, 0.2], [6.6, -9.2, 0.9]];
interface Bolt { piece: number; side: number; turn: number; done: boolean; thing: Thing; by: Who | null }
export const installSpan: InstallToy = (is) => {
  const a = PLACES.bridgeWest, b = PLACES.bridgeEast, ya = is.ground.land(a.x, a.z) + 0.04, yb = is.ground.land(b.x, b.z) + 0.04, wide = b.x - a.x;
  const deck = is.ground.addDeck({ id: 'bridge', ax: a.x, az: a.z, bx: b.x, bz: b.z, ya, yb, half: 1.4, on: false }), root = new Group(); is.scene.add(root);
  const posts = new Builder(); for (let i = 0; i <= 4; i++) for (const s of [-1, 1]) { const k = 0.06 + (i / 4) * 0.88, x = a.x + wide * k; posts.tube(0.16, 0.19, 3.8, PAL.woodDark, { at: [x, ya - 1.25, a.z + s * 1.42], seg: 7 }).ball(0.2, PAL.cream, { at: [x, ya + 0.66, a.z + s * 1.42], seg: 8 }); } root.add(posts.mesh(undefined, false));
  const boards: InstancedMesh = instances(new Builder().box(0.55, 0.17, 2.7, 0.07, PAL.wood).build(), N); boards.castShadow = false; is.scene.add(boards); boards.count = N;
  const nuts = instances(new Builder().tube(0.25, 0.29, 0.2, 0xd8d3ea, { at: [0, 0, 0], seg: 6 }).ball(0.17, 0xffc94d, { at: [0, 0.1, 0], scale: [1, 0.6, 1], seg: 8 }).tube(0.09, 0.09, 0.5, 0xb9b3cc, { at: [0, -0.3, 0], seg: 6 }).build(), 8, undefined, false); is.scene.add(nuts); nuts.count = 0;
  const xOf = (i: number): number => a.x + (wide * (i + 0.5)) / N, yOf = (x: number): number => ya + ((yb - ya) * (x - a.x)) / wide;
  const dip = new Float32Array(N), sag = new Float32Array(N), shown = new Float32Array(N); let dirty = true;
  const old = is.save.get<unknown>('bridge', 0); let held = old === true ? 4 : typeof old === 'number' && Number.isFinite(old) ? clamp(Math.floor(old), 0, 4) : 0, laid = held;
  const has = (i: number): boolean => i < 3 || i >= 14 || PIECES.some((p, n) => n < laid && i >= p[0] && i < p[1]);
  for (let i = 0; i < N; i++) shown[i] = has(i) ? 1 : 0;
  /** As far as it can be driven now. The whole way at the end. */
  const reachTo = (n: number): number => (n >= 4 ? b.x : a.x + (wide * (n === 0 ? 3 : PIECES[n - 1]![1])) / N);
  const span = (): void => { deck.bx = reachTo(held); deck.yb = yOf(deck.bx); deck.on = true; is.ground.collidersChanged(); }; span();

  // ---- Planks to find ----
  const pm = new Builder(); for (let i = -1; i <= 1; i++) pm.box(0.52, 0.15, 2.3, 0.06, i ? PAL.wood : 0xeac596, { at: [i * 0.57, -0.42, 0] }); for (const s of [-0.75, 0.75]) pm.box(1.66, 0.1, 0.3, 0.05, PAL.woodDark, { at: [0, -0.31, s] });
  is.props.define('plank', pm.build(), { r: 0.55, shape: 'float', mass: 2.4, bounce: 0.1, sink: 0.2 }, 4);
  const planks: Body[] = [], carry: Record<Who, Body | null> = { truck: null, unicorn: null }, things: Thing[] = [];
  is.sound.define('ratchet', (k, t, g) => { for (let i = 0; i < 3; i++) k.tone(t + i * 0.035, (900 + i * 90) * g.pitch, 0.03, 0.05 * g.gain, 'triangle', 700 * g.pitch); });
  const take = (w: Who, pl: Body, t: Thing): void => {
    const h = is.heroes[w]; carry[w] = pl; pl.held = true; t.on = false; h.jolt(-2, 0, 1.5); is.sound.play('pop', { x: pl.x, z: pl.z, pitch: 0.8 }); is.fx.burst('star', pl.x, pl.y + 0.6, pl.z, { n: 7, color: [0xffe28a, 0xffffff], size: 0.16, out: 1.6, up: 2.2, life: 0.8 }); lift[w] = 0; lx[w] = pl.x; ly[w] = pl.y; lz[w] = pl.z;
    // Show where it goes, the first time.
    if (laid === held && !told) { told = true; is.camera.glance((a.x + reachTo(held)) / 2 + 2, a.z, 2.2, 26); }
  };
  const lift: Record<Who, number> = { truck: 0, unicorn: 0 }, lx = { truck: 0, unicorn: 0 }, ly = { truck: 0, unicorn: 0 }, lz = { truck: 0, unicorn: 0 }; let told = held > 0;
  LIE.forEach((s, i) => {
    const pl = is.props.spawn('plank', { id: 'plank' + i, x: s[0], z: s[1] }); pl.yaw = s[2]; planks.push(pl); if (i < held) { pl.on = false; }
    const t = is.interact.add({ id: 'plank' + i, x: s[0], y: 0.5, z: s[1], size: 1.2, reach: 2.7, rank: 1.2, on: i >= held, acts: {} }); things.push(t);
    const act = { icon: 'plank', can: (w: Who): boolean => carry[w] === null && !aboard[w], run: (w: Who): void => { if (t.on && carry[w] === null) take(w, pl, t); } }; t.acts.truck = act; t.acts.unicorn = act;
  });

  // ---- Bolts ----
  const bolts: Bolt[] = [];
  const addBolts = (n: number): void => {
    const p = PIECES[n]!, x = a.x + (wide * (p[0] + p[1]) * 0.5) / N; for (const side of [-1, 1]) {
      const bolt: Bolt = { piece: n, side, turn: n < held ? 1 : 0, done: n < held, by: null, thing: is.interact.add({ id: `bolt${n}${side < 0 ? 'a' : 'b'}`, x, y: yOf(x) + 0.2, z: a.z + side * 0.85, size: 0.8, reach: 3.3, rank: 1.6, on: n >= held, acts: {} }) }; bolts.push(bolt);
      const act = { icon: 'bolt', can: (w: Who): boolean => !bolt.done && bolt.by === null && !aboard[w], run: (w: Who): void => drive(w, bolt) }; bolt.thing.acts.truck = act; bolt.thing.acts.unicorn = act;
    }
  };
  for (let i = 0; i < held; i++) addBolts(i);
  const drive = (w: Who, bolt: Bolt): void => {
    if (bolt.done || bolt.by !== null) return; const h = is.heroes[w]; bolt.by = w; h.hold(); let quiet = 0, tick = 0, over = false;
    const stop = is.input.startWork(w, (amount) => { quiet = 0; add(amount); });
    const add = (v: number): void => {
      if (over) return; bolt.turn = Math.min(1, bolt.turn + v * 0.62); tick += v;
      if (tick > 0.3) { tick = 0; h.jolt(0.9, bolt.side * 0.35, 0.5); is.sound.play('ratchet', { x: bolt.thing.x, z: bolt.thing.z, pitch: 0.8 + bolt.turn * 0.5 }); is.fx.burst('star', bolt.thing.x, bolt.thing.y + 0.5, bolt.thing.z, { n: 2, color: 0xffe28a, size: 0.13, out: 1.4, up: 1.8, life: 0.5 }); }
      if (bolt.turn >= 1) { over = true; stop(); bolt.done = true; bolt.by = null; bolt.thing.on = false; is.sound.play('knock', { x: bolt.thing.x, z: bolt.thing.z, pitch: 1.3 }); is.fx.burst('star', bolt.thing.x, bolt.thing.y + 0.4, bolt.thing.z, { n: 9, color: [0xffe28a, 0xffffff], size: 0.18, out: 2.2, up: 2.4, life: 0.8 }); for (let i = PIECES[bolt.piece]![0]; i < PIECES[bolt.piece]![1]; i++) dip[i] = 1.4; is.tasks.after(0.25, () => h.release()); if (bolts.every((q) => q.piece !== bolt.piece || q.done)) fixed(); }
    };
    // Nobody is kept waiting: after a moment it turns by itself. One press alone is enough.
    const run = (): void => { if (over) return; quiet += 0.05; h.face(bolt.thing.x, bolt.thing.z, 0.05); if (quiet > 1.6) add(0.03); is.tasks.after(0.05, run); }; run(); add(0.2);
  };
  const fixed = (): void => {
    held = Math.max(held, laid); is.save.set('bridge', held); span();
    // Somebody was wading right where the boards came down: up you go, on top.
    for (let i = 0; i < 2; i++) { const h = i ? is.heroes.unicorn : is.heroes.truck, y = yOf(h.pos.x); if (!aboard[h.who] && h.pos.x > a.x && h.pos.x < deck.bx + 0.6 && Math.abs(h.pos.z - a.z) < 1.9 && h.pos.y < y - 0.3) { h.pos.y = y + 0.1; h.pos.x = Math.min(h.pos.x, deck.bx - 0.3); h.pos.z = a.z; h.hop(4); } } is.events.emit('bridge:piece', { n: held }); is.sound.play('chime', { x: deck.bx, z: a.z, pitch: 0.9 + held * 0.08 }); for (let i = 0; i < N; i++) if (has(i)) dip[i] = 1;
    if (held >= 4) { is.heroes.truck.cheer(); is.heroes.unicorn.cheer(); is.camera.glance((a.x + b.x) / 2 + 3, a.z - 1, 2.8, 30); for (let i = 0; i < 6; i++) is.tasks.after(i * 0.16, () => is.fx.burst(i % 2 ? 'heart' : 'star', a.x + (wide * (i + 0.5)) / 6, ya + 1, a.z, { n: 6, color: [0xffd86e, 0xff9fc4, 0x8fd2f5], size: 0.22, out: 1.6, up: 3.4, fall: 0.3, life: 1.2 })); is.events.emit('bridge:mended', { again: false }); }
  };
  // ---- Where the next plank goes ----
  const gap = is.interact.add({ id: 'bridge', x: a.x, y: ya + 0.4, z: a.z, size: 2, reach: 3.6, rank: 1.8, on: held < 4, acts: {} });
  const settle = (w: Who): void => {
    const pl = carry[w]; if (!pl || laid > held || laid >= 4) return; const n = laid, p = PIECES[n]!, tx = a.x + (wide * (p[0] + p[1]) * 0.5) / N, ty = yOf(tx) + 0.35, h = is.heroes[w], x0 = pl.x, y0 = pl.y, z0 = pl.z, r0 = pl.yaw;
    carry[w] = null; laid++; h.jolt(2, 0, -1); h.hop(2.4); is.sound.play('whoosh', { x: x0, z: z0 });
    is.tasks.tween(0.85, (k) => { pl.x = x0 + (tx - x0) * k; pl.y = y0 + (ty - y0) * k + Math.sin(k * Math.PI) * 2.4; pl.z = z0 + (a.z - z0) * k; turned(pl, r0 * (1 - k), k * Math.PI * 2); }, () => {
      pl.on = false; pl.held = false; for (let i = p[0]; i < p[1]; i++) { shown[i] = 1; dip[i] = 2.2; } dirty = true; is.sound.play('knock', { x: tx, z: a.z, pitch: 0.7 }); is.ripples.poke(tx, a.z, -0.14, 1.6); is.fx.burst('drop', tx, 0.2, a.z, { n: 10, color: [0xffffff, 0xcdf3fa], size: 0.13, out: 2.2, up: 3, fall: 0.9, life: 0.7 }); addBolts(n);
    });
  };
  const seek = (w: Who): void => { // No plank with you: look at the nearest one, it twinkles.
    let best: Body | null = null, bd = 1e9; const h = is.heroes[w]; for (let i = 0; i < 4; i++) { const pl = planks[i]!; if (!pl.on || pl.held) continue; const d = Math.hypot(pl.x - h.pos.x, pl.z - h.pos.z); if (d < bd) { bd = d; best = pl; } }
    if (best) { is.camera.glance(best.x, best.z, 2.4, 24); twinkle(best, 14); is.sound.play('sparkle'); h.jolt(-1.5); h.goTo(best.x, best.z, { stop: 2.5 }); }
  };
  const act = { icon: 'plank', can: (w: Who): boolean => !aboard[w] && held < 4 && laid === held && (carry[w] !== null || planks.some(loose)), run: (w: Who): void => { if (carry[w]) settle(w); else seek(w); } }; gap.acts.truck = act; gap.acts.unicorn = act;
  const loose = (p: Body): boolean => p.on && !p.held;
  const twinkle = (p: Body, n: number): void => is.fx.burst('star', p.x, p.y + 0.4, p.z, { n, color: [0xffe28a, 0xffffff], size: 0.17, out: 1.1, up: 2.4, fall: 0.25, life: 1.2, spread: 1 });
  function turned(p: Body, yaw: number, roll: number): void { p.yaw = yaw; const c = Math.cos(yaw / 2), s = Math.sin(yaw / 2), e = Math.cos(roll / 2), f = Math.sin(roll / 2); p.qx = c * f; p.qy = s * e; p.qz = -s * f; p.qw = c * e; }
  const hint = is.ui.addBubble('plank', a.x + 3.4, ya + 0.9, a.z); hint.on = false;

  const bow = (w: Who, dt: number): void => {
    const pl = carry[w]; if (!pl) return; const h = is.heroes[w], tr = w === 'truck'; lift[w] = Math.min(1, lift[w] + dt / 0.55); const k = easeInOut(lift[w]), back = tr ? 0.62 : 2.0, up = tr ? 2.06 : 1.5 + Math.sin(is.time * 2.4) * 0.12;
    const tx = h.pos.x - h.fx * back, ty = h.pos.y + up, tz = h.pos.z - h.fz * back; if (k >= 1) { const f = tr ? 1 : 1 - Math.exp(-9 * dt); lx[w] += (tx - lx[w]) * f; ly[w] += (ty - ly[w]) * f; lz[w] += (tz - lz[w]) * f; pl.x = lx[w]; pl.y = ly[w]; pl.z = lz[w]; } else { pl.x = lx[w] + (tx - lx[w]) * k; pl.y = ly[w] + (ty - ly[w]) * k + Math.sin(k * Math.PI) * 0.9; pl.z = lz[w] + (tz - lz[w]) * k; if (lift[w] >= 1) { lx[w] = tx; ly[w] = ty; lz[w] = tz; } }
    turned(pl, h.heading, tr ? 0 : Math.sin(is.time * 1.7) * 0.08); if (!tr && Math.floor(is.time * 5) !== Math.floor((is.time - dt) * 5)) is.fx.burst('star', pl.x, pl.y - 0.6, pl.z, { n: 1, color: 0xd9c4ff, size: 0.13, out: 0.6, up: 0.3, fall: 0.2, life: 0.8, spread: 0.8 });
  };
  let blink = 3;
  return {
    id: 'span',
    update(dt) {
      bow('truck', dt); bow('unicorn', dt); gap.on = held < 4; gap.x = Math.min(deck.bx - 0.9, a.x + 8);
      for (let i = 0; i < 4; i++) { things[i]!.x = planks[i]!.x; things[i]!.y = planks[i]!.y; things[i]!.z = planks[i]!.z; }
      blink -= dt; if (blink < 0) { blink = 2.6; for (let i = 0; i < 4; i++) if (loose(planks[i]!)) twinkle(planks[i]!, 2); }
      const U = is.heroes.unicorn, T = is.heroes.truck, near = Math.min(Math.hypot(U.pos.x - a.x, U.pos.z - a.z), Math.hypot(T.pos.x - a.x, T.pos.z - a.z)); hint.on = held < 4 && laid === held && near < 11; hint.x = deck.bx + 0.8;
      // Boards give a little under feet and wheels.
      for (let i = 0; i < N; i++) {
        let g = 0; if (shown[i]) for (let k = 0; k < 2; k++) { const h = k ? U : T; if (!h.air && Math.abs(h.pos.z - a.z) < 1.4 && Math.abs(h.pos.y - ya) < 0.8) { const d = Math.abs(h.pos.x - xOf(i)); if (d < 1.5) g = Math.max(g, (1 - d / 1.5) * 0.06 * (k ? 0.7 : 1)); } }
        if (dip[i]! > 0) dip[i] = Math.max(0, dip[i]! - dt * 1.7); const to = -g + Math.sin(dip[i]! * 14) * dip[i]! * 0.07, v = sag[i]! + (to - sag[i]!) * Math.min(1, dt * 16); if (Math.abs(v - sag[i]!) > 0.0004) { sag[i] = v; dirty = true; }
      }
    },
    draw() {
      const see = inView(is, (a.x + b.x) / 2, a.z, wide / 2); root.visible = boards.visible = see; if (!see) { nuts.visible = false; return; }
      if (dirty) { dirty = false; for (let i = 0; i < N; i++) { const x = xOf(i); o.position.set(x, yOf(x) - 0.08 + sag[i]!, a.z); o.rotation.set(0, i % 2 ? 0.03 : -0.02, 0); o.scale.setScalar(shown[i] ? 1 : 0); o.updateMatrix(); boards.setMatrixAt(i, o.matrix); } boards.instanceMatrix.needsUpdate = true; }
      let w = 0; for (let i = 0; i < bolts.length; i++) { const q = bolts[i]!; o.position.set(q.thing.x, yOf(q.thing.x) + 0.1 + (1 - q.turn) * 0.42, a.z + q.side * 0.85); o.rotation.set(0, q.turn * 14, 0); o.scale.setScalar(q.done ? 0.9 : 1.15 + Math.sin(is.time * 4) * 0.05); o.updateMatrix(); nuts.setMatrixAt(w++, o.matrix); } nuts.count = w; nuts.visible = w > 0; if (w) nuts.instanceMatrix.needsUpdate = true;
    },
    state: () => ({ mended: held >= 4, held, laid, carry: { truck: carry.truck?.id ?? null, unicorn: carry.unicorn?.id ?? null }, bolts: bolts.map((q) => +q.turn.toFixed(2)) }),
  };
};

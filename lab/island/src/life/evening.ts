/**
 * The evening. It comes by itself once enough wishes are true, or whenever a
 * child touches the big lantern by the beach (or the moon in the menu). The
 * neighbours hop over, everybody lets lanterns go, and play simply goes on.
 */
import { Color, Mesh, Object3D } from 'three';
import { WHO, type Who } from '../core/types.ts';
import type { InstallToy } from '../island.ts';
import type { Verb } from '../play/interact.ts';
import { PAL } from '../render/palette.ts';
import { Builder, instances, toyMat } from '../render/toy.ts';
import { aboard, ink, inView } from '../toys/build/shared.ts';
import { addIcon } from '../ui/icons.ts';
const MAX = 26, GLOWS = 14, o = new Object3D(), c = new Color(), WARM = [0xffb866, 0xff9fb4, 0xffd86e, 0xb9a2ff, 0x8fd8ff] as const;
declare module '../core/events.ts' { interface IslandEvents { /** A hero lets a paper lantern go. */ lantern: { who: Who } } }
addIcon('lantern', '<circle cx="32" cy="31" r="27" fill="#fff0b8"/><path d="M18 25c0-20 28-20 28 0 0 10-4 15-7 20H25c-3-5-7-10-7-20z" fill="#ff9f5a"/><path d="M26 45c-3-9-4-15-3-23 1-6 4-10 9-10s8 4 9 10c1 8 0 14-3 23z" fill="#ffd267"/><path d="M32 48c4 3 5 5 3 8-1 2-5 2-6 0-2-3-1-5 3-8z" fill="#ff7d6b"/><rect x="24" y="43" width="16" height="5" rx="2.5" fill="#a76b4f"/><path d="m9 14 2 4 4 2-4 2-2 4-2-4-4-2 4-2zM55 33l1.500 3 3 1.500-3 1.500-1.500 3-1.500-3-3-1.500 3-1.500z" fill="#ffc94d"/>');
export const installEvening: InstallToy = (is) => {
  const X = is.def.lantern.x, Z = is.def.lantern.z, friends = is.folk.friends, clock = is.session;
  const y = is.ground.land(X, Z), b = new Builder(); b.tube(0.52, 0.6, 0.5, 0xc4925f, { at: [0, 0.2, 0], seg: 12 }).tube(0.46, 0.5, 0.06, 0xf0cfa0, { at: [0, 0.47, 0], seg: 12 }).tube(0.3, 0.36, 0.1, PAL.lilac, { at: [0, 0.54, 0], seg: 10 }).ball(0.44, 0xfff1cf, { at: [0, 0.98, 0], scale: [0.9, 1, 0.9], seg: 14, pat: 'glow', color2: 0xffc060 }).tube(0.2, 0.32, 0.14, PAL.lilac, { at: [0, 1.42, 0], seg: 10 }).ring(0.16, 0.035, PAL.sun, { at: [0, 1.6, 0], seg: 12 }); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; b.pill(0.025, 0.78, PAL.lilac, { at: [Math.sin(a) * 0.4, 0.98, Math.cos(a) * 0.4], seg: 5 }); }
  const big: Mesh = b.mesh(toyMat, false); big.position.set(X, y - 0.05, Z); is.scene.add(big); is.ground.addCollider({ id: 'lantern', x: X, z: Z, r: 0.6, top: 1.5, onBump: () => { wob = 1; } }); is.fx.addLight(X, y + 1, Z, 1.8, 0xffb050, false, 0.5); is.fx.addLight(X, y + 0.14, Z + 0.4, 4.4, 0xff9440, true, 0.45); let wob = 0;
  // Paper lanterns: one mesh for all, the lights are the game's own glows.
  const lm = new Builder().lathe([[0, -0.46], [0.24, -0.4], [0.35, -0.16], [0.35, 0.16], [0.24, 0.4], [0, 0.46]], 0xffffff, { seg: 9, pat: 'paper', color2: 0xf3ece0 }).tube(0.15, 0.2, 0.1, 0xfff6e4, { at: [0, -0.44, 0], seg: 8 }).ball(0.12, 0xfff3c4, { at: [0, -0.4, 0], seg: 5, pat: 'glow', color2: 0xffc060 }), mesh = instances(lm.build(), MAX, undefined, false); is.scene.add(mesh);
  const glow: number[] = []; for (let i = 0; i < GLOWS; i++) glow.push(is.fx.addLight(0, -20, 0, 0.01, 0xffb050, false, 1));
  const px = new Float32Array(MAX), py = new Float32Array(MAX), pz = new Float32Array(MAX), age = new Float32Array(MAX).fill(-1), top = new Float32Array(MAX), hue = new Float64Array(MAX); let party = 0, next = 0, count = 0, let0 = 0, came = 0, auto = -1, shows = 0;
  const release = (x: number, yy: number, z: number, hex: number): void => { const i = next; next = (next + 1) % MAX; count = Math.max(count, i + 1); px[i] = x; py[i] = yy; pz[i] = z; age[i] = 0; top[i] = is.rng.range(9.5, 12.5); hue[i] = hex; let0++; is.sound.play('lantern', { x, z, pitch: [1, 1.122, 1.26, 1.498, 1.682][let0 % 5]! }); is.fx.burst('star', x, yy, z, { n: 5, color: 0xffe9b0, size: 0.14, out: 0.9, up: 1.2, fall: 0.1, life: 1 }); };
  is.sound.define('lantern', (k, t, g) => { k.bell(t, 523.25 * g.pitch, 0.09 * g.gain, 1.6); k.bell(t + 0.12, 783.99 * g.pitch, 0.05 * g.gain, 1.4); });
  /** Seconds of the evening so far. For the first minute lanterns are what everybody does; the day never comes back by a stray press. */
  let eve = 0; const YOUNG = 60, lets: Verb[] = [];
  const letGo = (w: Who): void => { is.events.emit('lantern', { who: w }); const h = is.heroes[w]; h.jolt(-1.5); if (!aboard[w]) h.hop(2.6); release(h.pos.x + h.fx * 0.4, h.pos.y + 2.9, h.pos.z + h.fz * 0.4, ink[w].left > 0 ? ink[w].hex : WARM[let0 % 5]!); };
  for (const w of WHO) lets.push(is.interact.addVerb({ id: 'lantern', who: w, rank: 0.7, icon: 'lantern', can: () => is.day.night > 0.35 && !is.heroes[w].air, run: () => letGo(w) }));
  // Riding in the truck she can let them go too (and hop off again when the first rush is over).
  is.interact.addVerb({ id: 'lanternUp', who: 'unicorn', aboard: true, icon: 'lantern', can: () => is.day.night > 0.35 && eve < YOUNG, run: () => letGo('unicorn') });
  // The big lantern turns day into evening. At night it answers a tap on itself, and brings the morning only when the evening has had its time.
  const chime = (): void => { wob = 1; is.sound.play('chime', { x: X, z: Z }); is.fx.burst('star', X, y + 1.6, Z, { n: 10, color: [0xffe28a, 0xffffff], size: 0.18, out: 1.8, up: 2.4, fall: 0.3, life: 1 }); };
  const act = { icon: (): string => (is.day.t > 0.6 ? 'sun' : 'moon'), run: (w: Who): void => { chime(); if (is.day.t > 0.6) { if (eve < YOUNG) { letGo(w); return; } is.day.to(0, is.reduced ? 4 : 8); } else { auto = -1; is.day.to(1, is.reduced ? 4 : 8); } } };
  const lamp = is.interact.add({ id: 'lantern', x: X, y: y + 0.9, z: Z, size: 0.9, reach: 2.5, rank: 0.9, acts: { truck: act, unicorn: act } });

  /** Room round the lantern: more places than neighbours, so that nobody sits in a wheel. */
  const seats = [[-2.0, -0.9], [2.1, -0.8], [-0.9, -2.2], [1.1, -2.2], [-3.2, -2.3], [3.3, -2.2], [-4.2, -0.2], [4.3, 0], [-2.2, -3.8], [2.4, -3.8]] as const, taken = new Set<number>();
  const seat = (): readonly [number, number] => { let best = 0, far = -1; for (let i = 0; i < seats.length; i++) { if (taken.has(i)) continue; const q = seats[i]!; let d = 1e9; for (const w of WHO) d = Math.min(d, Math.hypot(is.heroes[w].pos.x - X - q[0], is.heroes[w].pos.z - Z - q[1])); if (d > 2.9) { taken.add(i); return q; } if (d > far) { far = d; best = i; } } taken.add(best); return seats[best]!; };
  /** The moment itself: 1 waits until they sit and no finger is down, 0 is over. */
  let show = 0, showT = 0;
  /** So many neighbours sit round the lantern, the nearest ones; the others let theirs go at home. More is a crowd, and too much for one picture. */
  const GUESTS = 5;
  /** The one the story is about stays where it is: it has to be found there. */
  const asked = (): unknown => { try { return is.adventures.now?.spec.friend?.() ?? null; } catch { return null; } };
  const invited = (): Set<unknown> => new Set(friends.filter((f) => f !== asked()).sort((a, b) => Math.hypot(a.x - X, a.z - Z) - Math.hypot(b.x - X, b.z - Z)).slice(0, GUESTS));
  const gather = (): void => { const guests = invited(); shows++; came = 0; party = 45; taken.clear(); show = 1; showT = 0; friends.forEach((f, i) => { is.tasks.after(0.6 + i * 0.7, () => {
    if (is.day.night < 0.3 || f.on) return; if (f.swim !== null || !guests.has(f)) { f.joy(2); send(i); return; } const p = seat(); f.stay = true; f.goTo(X + p[0], Z + p[1], () => { if (Math.hypot(f.x - X, f.z - Z) < 6) came++; f.joy(2); send(i); });
  }); }); };
  /** A neighbour lets a few lanterns go, wherever it is. */
  const send = (i: number): void => { const f = friends[i]!; for (let k = 0; k < 2; k++) is.tasks.after(0.8 + k * 2.6 + i * 0.5, () => { if (is.day.night < 0.3) return; f.hop(1); release(f.x, f.y + 2.3, f.z, WARM[(i + k * 2) % 5]!); }); };
  const beside = (): boolean => { const h = is.heroes[is.party.lead].pos; return Math.hypot(h.x - X, h.z - Z) < 24; };
  /** Everybody comes, the heroes too: one that no finger leads strolls over to the lantern by itself. */
  /**
   * A step of a story is under way: then the evening comes to them, and nobody is taken away from what they do.
   * The heroes are called, and the picture goes down to the lantern, when the story is over.
   */
  const inStory = (): boolean => is.adventures.guiding && is.adventures.current !== null;
  let called = 0; const callHeroes = (): void => { if (inStory()) return; for (const w of WHO) { const h = is.heroes[w]; if (h.idle < 2.2 || h.busy || h.going || h.carried || h.mount || aboard[w]) continue; const s = w === 'truck' ? 2.6 : -2.4; if (Math.hypot(h.pos.x - X - s, h.pos.z - Z - 1.8) > 5) h.goTo(X + s, Z + 1.8, { stop: 1, then: () => h.gaze(X, Z, 3) }); } };
  /** Once an evening: down low by the lantern, neighbours in front, lit windows, the sea and the moon behind, and the lanterns going up. */
  const look = (): void => { is.camera.cinema({ x: X + 0.6, y: 3.7, z: Z - 1.5, dist: 20, pitch: 0.11, yaw: 0.04 }, 9.5); for (let k = 0; k < 7; k++) is.tasks.after(1 + k * 0.75, () => { if (is.day.night > 0.3) release(X + is.rng.range(-4.5, 4.5), y + 1.8, Z - is.rng.range(1, 4), WARM[k % 5]!); }); };
  is.events.on('dusk', (e) => { if (e.on) { eve = 0; is.sound.play('chime'); const h = is.heroes[is.party.lead].pos; /* Not when it came with the ferry: the children look for themselves just then. */ if (beside() && is.time > 3 && !inStory()) is.camera.glance((h.x + X) / 2, (h.z + Z) / 2 - 1, 3.4, 33); gather(); } else { show = 0; for (const f of friends) if (f.swim === null && !f.on) { f.stay = false; f.goTo(f.homeX, f.homeZ); } } });
  /**
   * The day goes by with playing, on whatever isle: bright, a little warmer, golden, and after about ten
   * minutes the evening comes. Every new morning gives a whole new afternoon.
   */
  const LONG = 620, WARM_AT = 0.45, GOLD_AT = 0.72;
  return {
    id: 'ending',
    update(dt) {
      if (is.party.on && !is.ui.choosing && is.day.t < 0.6 && auto < 0) {
        const was = clock.play / LONG, now = (clock.play += dt) / LONG;
        if (was < WARM_AT && now >= WARM_AT) is.day.to(Math.max(is.day.t, 0.28), 14);
        if (was < GOLD_AT && now >= GOLD_AT) is.day.to(Math.max(is.day.t, 0.5), 14);
        if (now >= 1) auto = 1;
      }
      if (is.day.t > 0.9) clock.play = 0;
      // Still something to wish for? Then a soft new morning comes by itself, when nobody is watching the lanterns.
      if (eve > 260 && !is.camera.staged && is.party.on && is.day.t > 0.9 && is.wishes.list.some((w) => !w.granted && !w.passing)) { eve = YOUNG; is.day.to(0, is.reduced ? 5 : 14); }
      if (auto > 0) { auto -= dt; if (auto <= 0 && is.day.t < 0.9) is.day.to(1, is.reduced ? 5 : 12); }
      if (is.day.t > 0.6) eve += dt; else eve = 0; const young = eve > 0 && eve < YOUNG; lamp.quiet = is.day.t > 0.6; for (let k = 0; k < 2; k++) lets[k]!.rank = young ? (aboard[lets[k]!.who] ? 1.9 : 2.6) : 0.9;
      if (show) { showT += dt; called -= dt; if (called <= 0) { called = 1; callHeroes(); }
        if (((showT > 7 && came >= 2) || showT > 13) && !inStory() && is.input.calm > 0.7 && is.party.on && !is.ui.choosing && beside()) { // The heroes have strolled over by then: the picture never leaves them for a place where they are not.
          show = 0; look(); } else if (showT > (inStory() ? 150 : 70)) show = 0; }
      // While they are together the wish pictures wait; there is nothing to do but look.
      if (party > 0) { party -= dt; if (is.day.night < 0.3) party = 0; const quiet = party <= 0; for (let i = 0; i < is.wishes.list.length; i++) { const b = is.wishes.list[i]!.bubble; if (b) b.on = quiet; } }
      if (wob > 0) { wob = Math.max(0, wob - dt * 1.3); big.rotation.z = Math.sin(wob * 15) * wob * 0.09; }
      for (let i = 0; i < count; i++) {
        if (age[i]! < 0) continue; const t = (age[i] = age[i]! + dt); const rise = Math.max(0, top[i]! - (py[i]! - 0.0)); if (rise > 0.05) py[i] = py[i]! + Math.min(1.05, 0.25 + rise * 0.2) * dt * (rise > 0 ? 1 : 0); px[i] = px[i]! + (Math.sin(t * 0.5 + i) * 0.22 + 0.06) * dt; pz[i] = pz[i]! - (0.16 + Math.min(0.5, t * 0.02)) * dt; if (t > 75) { age[i] = -1; continue; }
        if (is.day.night < 0.12 && t > 4) { age[i] = -1; is.fx.burst('star', px[i]!, py[i]!, pz[i]!, { n: 3, color: 0xffe9b0, size: 0.14, out: 0.6, up: 0.4, fall: 0.1, life: 0.9 }); }
      }
    },
    draw() {
      big.visible = inView(is, X, Z, 1);
      let w = 0; for (let i = 0; i < count; i++) { const a = age[i]!; if (i < GLOWS) is.fx.light(glow[i]!, px[i]!, a < 0 ? -20 : py[i]! - 0.1, pz[i]!, a < 0 ? 0.01 : 0.95 * Math.min(1, a), hue[i]!, false, 0.3); if (a < 0) continue; o.position.set(px[i]!, py[i]! + Math.sin(a * 1.6) * 0.06, pz[i]!); o.rotation.set(Math.sin(a * 0.9 + i) * 0.09, a * 0.3, Math.sin(a * 0.7) * 0.09); o.scale.setScalar(Math.min(1, 0.15 + a * 1.2)); o.updateMatrix(); mesh.setMatrixAt(w, o.matrix); mesh.setColorAt(w, c.setHex(hue[i]!)); w++; }
      mesh.count = w; mesh.visible = w > 0; if (w) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true; }
    },
    state: () => ({ t: is.day.t, lanterns: let0, came, shows, up: age.reduce((n, a) => n + (a >= 0 ? 1 : 0), 0), eve: +eve.toFixed(1), cinema: is.camera.staged, auto: +auto.toFixed(1) }),
  };
};

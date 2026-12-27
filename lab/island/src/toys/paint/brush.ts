/**
 * Three puddles: red, yellow, blue. Run through one and you carry its colour;
 * run through a second and the two mix. Tyres and hooves print it on the
 * ground, the button paints whatever stands near (houses, boats, the friend),
 * flowers take it on, and in the water it dissolves into coloured rings.
 */
import { fixed } from '../../render/bake.ts';
import { Color, Mesh } from 'three';
import { WHO, other, type Who } from '../../core/types.ts';
import type { Spot } from '../../isles/types.ts';
import type { InstallToy } from '../../island.ts';
import { DYES, PAL } from '../../render/palette.ts';
import { Builder, toyMat, type PatternId } from '../../render/toy.ts';
import type { Paintable } from '../../world/paintable.ts';
import { aboard, ink } from '../build/shared.ts';
/** What two puddles make together. */
export const MIX: Record<number, number> = { 1: 0xff6b6b, 2: 0xffd23a, 4: 0x4fb4f2, 3: 0xff9a3d, 5: 0xa77cf0, 6: 0x5fcf6e };
/** Red, yellow and blue lie in a triangle round one point. */
const PUDDLES = [{ bit: 1, x: -1.2, z: 0.65 }, { bit: 2, x: 1.25, z: 0.7 }, { bit: 4, x: 0, z: -0.85 }] as const;
const tint = new Color();
const R = 1.05, FAR = 60, LOOKS: readonly PatternId[] = ['plain', 'dots', 'stripes', 'stars', 'checks', 'waves'], WASH = 40;
/** Three puddles round `at`, and the brush, the magic and the wheel tracks that carry their colour. */
export const installBrush = (at: Spot): InstallToy => (is) => {
  const puddles = PUDDLES.map((p) => ({ bit: p.bit, x: at.x + p.x, z: at.z + p.z }));
  is.folk.puddle = { x: puddles[1]!.x, z: puddles[1]!.z };
  const H = is.heroes, y = (x: number, z: number): number => is.ground.land(x, z), pots = new Builder(); let mixes = 0, strokes = 0, woke = 0;
  for (const p of puddles) {
    const c = MIX[p.bit]!, h = y(p.x, p.z); pots.ball(R, c, { at: [p.x, h - 0.01, p.z], scale: [1.08, 0.075, 0.94], seg: 18, rings: 6 }).ball(0.42, c, { at: [p.x + 0.95, h, p.z + 0.42], scale: [1, 0.14, 0.9], seg: 10, rings: 4 }).ball(0.24, c, { at: [p.x - 1.05, h, p.z - 0.45], scale: [1, 0.16, 1], seg: 8, rings: 4 });
    // The pot it ran out of lies beside it.
    const a = p.bit === 4 ? 0.3 : p.bit === 1 ? 2.7 : -0.9, px = p.x + Math.sin(a + Math.PI) * 1.25, pz = p.z + Math.cos(a + Math.PI) * 0.95; pots.lathe([[0, -0.32], [0.3, -0.32], [0.34, -0.26], [0.36, 0.28], [0.4, 0.32], [0.3, 0.32], [0.28, 0.2], [0, 0.18]], PAL.cream, { at: [px, h + 0.33, pz], rot: [1.25, a, 0], seg: 12 }).tube(0.29, 0.29, 0.05, c, { at: [px + Math.sin(a) * 0.24, h + 0.4, pz + Math.cos(a) * 0.24], rot: [1.25, a, 0], seg: 12 });
  }
  const pm = fixed(pots.mesh(toyMat, false)); is.scene.add(pm);
  // A drop of the colour you carry floats over you.
  const drops = {} as Record<Who, Mesh>; for (const w of WHO) { const m = new Mesh(new Builder().lathe([[0, -0.2], [0.13, -0.15], [0.19, -0.02], [0.14, 0.12], [0.05, 0.26], [0, 0.34]], 0xffffff, { seg: 12 }).build().geometry, toyMat); m.visible = false; is.scene.add(m); drops[w] = m; }
  const dropColour = (w: Who, hex: number): void => { const a = drops[w].geometry.getAttribute('color'); tint.set(hex); for (let i = 0; i < a.count; i++) a.setXYZ(i, tint.r, tint.g, tint.b); a.needsUpdate = true; };
  const inside: Record<Who, number> = { truck: -1, unicorn: -1 }, gone = { truck: 0, unicorn: 0 }, wet = { truck: 0, unicorn: 0 }, look = { truck: 0, unicorn: 2 }, pulse = { truck: 0, unicorn: 0 }; let hue = 0;
  is.sound.define('squelch', (k, t, o) => { k.tone(t, 260 * o.pitch, 0.14, 0.12 * o.gain, 'sine', 620 * o.pitch); k.hiss(t, 0.12, 0.05 * o.gain, 900, 0.8, 500); });
  const step = (w: Who, n: number): void => {
    const p = puddles[n]!, i = ink[w], h = H[w], was = i.left > 0 ? i.bits : 0, mix = was !== 0 && was !== p.bit && (was & (was - 1)) === 0; i.bits = mix ? was | p.bit : p.bit; i.hex = MIX[i.bits]!; i.left = FAR; dropColour(w, i.hex); pulse[w] = 1; if (mix) mixes++;
    is.sound.play('squelch', { x: p.x, z: p.z, pitch: 0.8 + n * 0.2 }); is.fx.burst('drop', h.pos.x, h.pos.y + 0.3, h.pos.z, { n: 12, color: MIX[p.bit]!, size: 0.17, out: 2, up: 3, fall: 0.8, life: 0.8 });
    if (mix) { is.sound.play('sparkle', { x: p.x, z: p.z }); is.fx.burst('dot', h.pos.x, h.pos.y + 2.4, h.pos.z, { n: 8, color: MIX[was]!, size: 0.26, out: 1.6, up: 0.6, fall: 0, life: 0.8 }); is.fx.burst('dot', h.pos.x, h.pos.y + 2.4, h.pos.z, { n: 8, color: MIX[p.bit]!, size: 0.26, out: 1.6, up: 0.6, fall: 0, life: 0.8 }); is.tasks.after(0.35, () => is.fx.burst('star', h.pos.x, h.pos.y + 2.6, h.pos.z, { n: 12, color: i.hex, size: 0.24, out: 2.2, up: 1.6, fall: 0.2, life: 1 })); }
    is.events.emit('ink', { who: w, hex: i.hex, mixed: mix });
  };
  /** Colour for the next stroke: the one carried, or the unicorn's own rainbow. */
  const colour = (w: Who): number => (ink[w].left > 0 ? ink[w].hex : DYES[hue++ % 6]!.hex);
  const still = (o: Paintable): boolean => o.reach > 0;
  const stroke = (w: Who, o: Paintable, part: string | null): void => {
    const h = H[w], at = { x: h.pos.x, y: h.pos.y + 0.8, z: h.pos.z }, grey = !o.awake, free = ink[w].left <= 0; strokes++; h.jolt(-2); if (!aboard[w]) h.hop(2.6); is.sound.play('sparkle', { x: at.x, z: at.z });
    if (grey && free) { is.paint.wake(o, w, at); is.fx.burst('star', h.pos.x + h.fx, h.pos.y + 1.8, h.pos.z + h.fz, { n: 16, color: DYES.map((d) => d.hex), size: 0.19, up: 3, out: 2.8, fall: 0.35, life: 1.1 }); return; }
    const c = colour(w), look2 = LOOKS[look[w]++ % LOOKS.length]!; is.paint.paint(o, { color: c, pattern: look2, color2: c === MIX[2] ? 0xffffff : 0xfff6e4 }, w, part, at); is.sound.play('squelch', { x: at.x, z: at.z, pitch: 1.2 }); is.fx.burst('drop', h.pos.x + h.fx, h.pos.y + 1.4, h.pos.z + h.fz, { n: 12, color: c, size: 0.18, up: 3, out: 2.4, fall: 0.7, life: 0.9 });
  };
  is.folk.brush = (w, o) => { if (o.reach > 0) H[w].face(o.mesh.position.x, o.mesh.position.z, 1); stroke(w, o, null); };
  /** The friend can be painted too, piece by piece. */
  const FRIEND: Record<Who, readonly string[]> = { truck: ['truck:cab/cab', 'truck:bed/bed', 'truck:scoop/scoop'], unicorn: ['unicorn:torso/coat', 'unicorn:tail/tail', 'unicorn:head/mane', 'unicorn:legs/hoof'] }; let turn = 0;
  for (const w of WHO) {
    const h = H[w], f = H[other(w)], magic = w === 'unicorn', find = (): Paintable | null => is.paint.near(h.pos.x, h.pos.z, 0, still);
    // With a drop of paint in hand the brush comes before hats and capes nearby.
    for (const wet of [true, false]) if (wet || magic) is.interact.addVerb({ id: wet ? 'brush' : 'magic', who: w, rank: wet ? 1.55 : 1, icon: () => (!wet && find()?.awake === false ? 'sparkle' : 'brush'), can: () => ink[w].left > 0 === wet && find() !== null, run: () => { const o = find(); if (o) stroke(w, o, null); } });
    is.interact.addVerb({ id: 'brushFriend', who: w, rank: 0.2, icon: 'brush', can: () => ink[w].left > 0 && !aboard[w] && !f.busy && Math.hypot(h.pos.x - f.pos.x, h.pos.z - f.pos.z) < 3.4, run: () => { const [id, part] = FRIEND[f.who][turn++ % FRIEND[f.who].length]!.split('/'), o = is.paint.get(id!); if (o) { h.face(f.pos.x, f.pos.z, 1); stroke(w, o, part!); is.tasks.after(0.35, () => { f.cheer(); is.fx.burst('heart', f.pos.x, f.pos.y + 2.4, f.pos.z, { n: 4, color: 0xff9fc4, size: 0.2, up: 1.8, out: 0.8, fall: 0.1, life: 1 }); }); } } });
  }
  // Touch something grey with the unicorn and it wakes.
  is.folk.puddles = puddles;
  is.folk.dip = (w, x, z) => { let n = 0; for (let k = 1; k < 3; k++) if (Math.hypot(puddles[k]!.x - x, puddles[k]!.z - z) < Math.hypot(puddles[n]!.x - x, puddles[n]!.z - z)) n = k; if (ink[w].left <= 0 || (ink[w].bits & puddles[n]!.bit) === 0) { step(w, n); H[w].jolt(1.4); } };
  is.events.on('bump', (e) => { if (e.who !== 'unicorn') return; const o = is.paint.get(e.id); if (o && !o.awake) stroke('unicorn', o, null); });

  // ---- Flowers: which are awake, and in which colour, is remembered here ----
  const F = is.scenery.flowers, kept = is.save.get<unknown>('flowers', null), bloom: Record<string, number> = {};
  if (kept && typeof kept === 'object') for (const [k, v] of Object.entries(kept)) { const i = Number(k); if (Number.isInteger(i) && i >= 0 && i < F.count && Number.isInteger(v)) { bloom[k] = v as number; if (v) F.wake(i, v as number); else F.wake(i); } }
  let who: Who = 'unicorn'; const tints = new Float64Array(F.count).fill(-1);
  const flower = (i: number): void => {
    const hex = ink[who].left > 0 ? ink[who].hex : 0; if (who === 'truck' && !hex) return; if (F.awake[i] && (!hex || tints[i] === hex)) return;
    if (hex) { F.wake(i, hex); tints[i] = hex; } else F.wake(i); bloom[i] = hex; is.save.set('flowers', bloom); woke++; is.fx.burst('petal', F.x[i]!, F.y[i]! + 0.5, F.z[i]!, { n: 4, color: hex || DYES[(woke + 5) % 6]!.hex, size: 0.11, up: 1.8, out: 0.9, fall: 0.25, life: 1 }); is.sound.play('plip', { x: F.x[i]!, z: F.z[i]!, pitch: 1 + (woke % 5) * 0.12 });
  };
  // Colour that fell on the sea bed goes away again after a while.
  const wx = new Float32Array(WASH), wz = new Float32Array(WASH), wt = new Float32Array(WASH); let wi = 0;
  // What tyres and hooves leave behind, her own rainbow and paint alike: a queue of dabs, each washed away in
  // four goes. Paint stays longer, but not for ever: broad smears over every path would hide the arrows that lie there.
  const QUEUE = 420, STAY = 22, GOES = 4;
  const rx = new Float32Array(QUEUE), rz = new Float32Array(QUEUE), born = new Float32Array(QUEUE), goes = new Uint8Array(QUEUE);
  let head = 0, tail = 0, far = 0;
  const steps = { truck: 0, unicorn: 0 };
  const remember = (x: number, z: number, longer = 0): void => {
    if (head - tail >= QUEUE) return;
    const n = head++ % QUEUE;
    rx[n] = x;
    rz[n] = z;
    born[n] = is.time + longer;
    goes[n] = 0;
  };
  const rainbow = (x: number, z: number): void => {
    far += 0.3;
    // Colour that somebody put there on purpose stays as it is.
    if (far < 0.55 || is.dye.amount(x + H.unicorn.fx * 1.7, z + H.unicorn.fz * 1.7) > 0.3 || head - tail >= QUEUE) return;
    far = 0;
    remember(x, z);
    is.dye.dab(x, z, 0.8, DYES[((is.time * 0.7) | 0) % 6]!.hex, 0.3);
  };
  const fade = (): void => {
    for (let k = tail; k < head; k++) {
      const n = k % QUEUE, age = is.time - born[n]! - STAY;
      if (age < 0) break;
      if (goes[n]! < GOES && age > goes[n]! * 0.8) { goes[n] = goes[n]! + 1; is.dye.wash(rx[n]!, rz[n]!, 1.35, 0.6); }
      if (goes[n] === GOES && k === tail) tail++;
    }
  };
  return {
    id: 'brush',
    update(dt) {
      for (let k = 0; k < 2; k++) {
        const w = WHO[k]!, h = H[w], i = ink[w], d = drops[w]; if (pulse[w] > 0) pulse[w] = Math.max(0, pulse[w] - dt * 1.5);
        d.visible = i.left > 0; if (d.visible) { const s = (0.75 + 0.35 * Math.min(1, i.left / 25)) * (1 + Math.sin(pulse[w] * 14) * pulse[w] * 0.35), top = w === 'truck' ? 3.15 : 3.75; d.position.set(h.pos.x - h.fx * 0.2, h.pos.y + (aboard[w] ? top * 0.76 : top) + Math.sin(is.time * 2.6 + k) * 0.09, h.pos.z - h.fz * 0.2); d.scale.setScalar(s); d.rotation.y = is.time * 1.2; }
        if (aboard[w]) { if (i.left > 0) i.left = Math.max(0, i.left - dt * 0.8); continue; }
        if (h.carried) continue;
        // The friend who only comes along walks through it without dipping in: nobody meant to paint, and its tracks would cover every path.
        const dips = !(is.party.count === 1 && is.adventures.guiding && !is.party.steered(w));
        let at = -1; for (let n = 0; n < 3; n++) if (!h.air && Math.hypot(h.pos.x - puddles[n]!.x, h.pos.z - puddles[n]!.z) < R + 0.35) at = n; if (at >= 0 && at !== inside[w] && dips) step(w, at); inside[w] = at;
        const v = Math.abs(h.speed) * dt; if (i.left > 0) { i.left -= v; if (i.left <= 0) is.events.emit('ink', { who: w, hex: 0, mixed: false }); }
        // In water the colour comes off in rings.
        if (h.wading && i.left > 0) { wet[w] += dt; if (wet[w] > 0.17) { wet[w] = 0; const s = is.physics.water(h.pos.x, h.pos.z) + 0.07, ox = is.rng.range(-0.9, 0.9), oz = is.rng.range(-0.9, 0.9); i.left -= 4; is.fx.burst('ring', h.pos.x + ox, s, h.pos.z + oz, { n: 1, size: is.rng.range(1, 1.9), life: 2.6, color: i.hex }); is.fx.burst('drop', h.pos.x, s, h.pos.z, { n: 2, color: i.hex, size: 0.13, out: 1.4, up: 2.2, fall: 0.8, life: 0.6 }); is.ripples.poke(h.pos.x + ox, h.pos.z + oz, 0.05, 1); if (wt[wi] === 0) { is.dye.dab(h.pos.x + ox, h.pos.z + oz, 1.3, i.hex, 0.4); wx[wi] = h.pos.x + ox; wz[wi] = h.pos.z + oz; wt[wi] = 7; } wi = (wi + 1) % WASH; } }
        if (h.air || Math.abs(h.speed) < 0.5) continue; gone[w] += v; if (gone[w] < 0.3) continue; gone[w] = 0;
        if (h.surface !== 'wood' && h.depth < 0.05 && at < 0) {
          if (w === 'unicorn') {
            // Her own rainbow is a light one, only where a child leads her, and it is gone after a while. Paint from a puddle stays longer.
            if (i.left > 0) is.dye.dab(h.pos.x - h.fx * 0.7, h.pos.z - h.fz * 0.7, 0.85, i.hex, 0.62);
            else if (h.idle < 1.5) rainbow(h.pos.x - h.fx * 0.7, h.pos.z - h.fz * 0.7);
          }
          else if (i.left > 0) for (let e = -1; e <= 1; e += 2) is.dye.dab(h.pos.x - h.fx * 0.9 + h.fz * e * 0.72, h.pos.z - h.fz * 0.9 - h.fx * e * 0.72, 0.42, i.hex, 0.65);
        }
        if (i.left > 0 && (steps[w] = (steps[w] + 1) % 2) === 0) remember(h.pos.x - h.fx * 0.8, h.pos.z - h.fz * 0.8, 14);
        who = w; if (w === 'unicorn' || i.left > 0) F.each(h.pos.x, h.pos.z, 1.5, flower);
      }
      fade();
      for (let n = 0; n < WASH; n++) if (wt[n]! > 0) { const t = wt[n]! - dt; if (t < 2 && ((t * 6) | 0) !== ((wt[n]! * 6) | 0)) is.dye.wash(wx[n]!, wz[n]!, 1.7, 0.4); wt[n] = Math.max(0, t); }
    },
    state: () => ({ ink: { truck: { ...ink.truck }, unicorn: { ...ink.unicorn } }, mixes, strokes, woke }),
  };
};

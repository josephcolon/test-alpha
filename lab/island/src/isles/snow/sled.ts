/**
 * The sled run. Hop in at the shore and a balloon carries you over the whole isle to the hill; then
 * down again, past the houses and out over the frozen lake. Lean left or right to ring the bells on
 * that side. Snow heaped up on the three flat places makes jumps, which stay. Always safe: the sled
 * never leaves its line, and it waits for whoever wants to come along.
 */
import { Mesh, Vector3 } from 'three';
import { clamp, damp, easeInOut, easeOutBack } from '../../core/math.ts';
import { WHO, other, type Who } from '../../core/types.ts';
import type { InstallToy } from '../../island.ts';
import { fixed } from '../../render/bake.ts';
import { instances, toyMat } from '../../render/toy.ts';
import { ink, inView } from '../../toys/build/shared.ts';
import { addIcon } from '../../ui/icons.ts';
import { note } from '../../sound/sound.ts';
import { hubOf } from './hub.ts';
import { LAKE } from './land.ts';
import { balloon, drawTrack, heap, sled } from './models.ts';
import type { Seat } from './riders.ts';
import { BELLS, COUNT, JUMPS, LENGTH, RX, RZ, along, headingAt } from './track.ts';

addIcon('sled', '<path d="M6 46h44c8 0 9-8 5-12" stroke="#ffc94d" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M8 24h40a6 6 0 0 1 0 12H8z" fill="#ff8a7a"/><path d="M16 36v9M40 36v9" stroke="#c4925f" stroke-width="5"/><path d="M6 58c14-6 38-6 52 0" stroke="#cfe2f8" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="20" cy="16" r="8" fill="#ff9fc4"/><path d="M30 10h14l4 14H30z" fill="#7cc8ee"/>');
addIcon('balloon', '<path d="M32 4c16 0 21 12 18 22-3 9-11 14-18 18-7-4-15-9-18-18C11 16 16 4 32 4z" fill="#ff8a7a"/><path d="M22 14c2-4 5-5 9-5" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".7"/><path d="m25 44 3 8M39 44l-3 8" stroke="#c4925f" stroke-width="3"/><path d="M20 51h24l-3 9H23z" fill="#ffc94d"/>');
addIcon('jumpheap', '<path d="M3 57C17 55 27 32 40 29v28z" fill="#a9c9f3"/><path d="M40 29v28h22c-2-9-12-23-22-28z" fill="#7fb0ea"/><path d="M12 48C22 42 28 34 38 31" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M10 24C22 6 38 5 48 14" stroke="#ffb52e" stroke-width="6" fill="none" stroke-linecap="round"/><path d="m44 20 14 3-3-14z" fill="#ffb52e"/>');

export interface Sled {
  /** Whole rides down to the lake, and jumps flown over a heap of at least two shovels. */
  rides: number;
  flown: number;
  /** How high the snow is heaped on each jump, 0..3. */
  levels: number[];
  x: number;
  z: number;
  /** Down at the shore or up on the hill, waiting. */
  readonly waiting: boolean;
  /** On its way down the hill, or in the air. */
  readonly mode: 'wait' | 'ride' | 'fly';
  board(w: Who): void;
  /** One more shovel of snow on this jump. False when it is as high as it gets. */
  heapUp(i: number, w: Who): boolean;
}

/** Height one shovel adds, the highest, and half the length of a jump. */
const RISE = 0.34, MOST = 3, HALF = 2.2;
/** The balloon needs this long from the shore to the hill. */
const FLIGHT = 6.5;

export const installSled: InstallToy = (is) => {
  const hub = hubOf(is), G = is.ground, ys = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    const x = RX[i]!, z = RZ[i]!, ice = Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) < 1;
    ys[i] = ice ? LAKE.y + 0.03 : G.land(x, z) + 0.05;
  }
  // The run itself, and bells on both sides of it.
  is.scene.add(fixed(drawTrack(ys, (x, z) => G.land(x, z)).mesh(toyMat, false)));
  const heaps = instances(heap().build(), JUMPS.length, toyMat, false);
  heaps.count = JUMPS.length;
  is.scene.add(heaps);

  const kept = is.save.record<unknown>('sled'), old = Array.isArray(kept.levels) ? (kept.levels as unknown[]) : [];
  const levels = JUMPS.map((_, i) => (Number.isFinite(old[i]) ? clamp(Math.round(old[i] as number), 0, MOST) : 0)), shown = levels.slice();
  /** Where it is: `s` along the run, `off` to the side (-1..1). */
  let s = kept.top === true ? 0 : LENGTH, off = 0, lean = 0, v = 0, y = 0, vy = 0, air = false, flew = -1;
  let mode: 'wait' | 'ride' | 'fly' = 'wait', t = 0, soon = -1, dab = 0, lastX = 0;
  const body = sled().mesh(toyMat, false), up = balloon().mesh(toyMat, false), at = new Vector3(), side = new Vector3();
  up.visible = false;
  is.scene.add(body, up);
  is.props.stand(body, [0, 0.4, 0], [0.7, 0.35, 1.7]);
  body.rotation.order = 'YXZ';

  is.sound.define('bellring', (k, when, o) => { k.bell(when, 1046.5 * o.pitch, 0.1 * o.gain, 1.2); k.bell(when + 0.02, 2093 * o.pitch, 0.03 * o.gain, 0.7); });
  is.sound.define('slide', (k, when, o) => k.hiss(when, 0.5, 0.045 * o.gain, 1900 * o.pitch, 0.7, 1300));

  /** The run with its jumps: a soft ramp up and a steeper way down. */
  const floor = (q: number): number => {
    let h = along(ys, q);
    for (let i = 0; i < JUMPS.length; i++) {
      const d = (q - JUMPS[i]!) / HALF;
      if (d > -1 && d < 0.35) h += shown[i]! * RISE * (d < 0 ? easeInOut(d + 1) : 1 - easeInOut(d / 0.35));
    }
    return h;
  };
  const save = (): void => { is.save.set('sled', { top: s < 1, levels: levels.slice() }); };

  const seat: Seat = {
    heading: 0, tilt: 0, size: 0.62,
    place(w, out) {
      const both = hub.riders?.on('truck') === seat && hub.riders?.on('unicorn') === seat;
      out.set(0, 0.42, both ? (w === 'truck' ? 0.72 : -0.78) : 0).applyQuaternion(body.quaternion).add(body.position);
    },
    steer(w, x, z, mag) {
      if (mode === 'ride') { const a = headingAt(s); lean = clamp(((x * -Math.cos(a) + z * Math.sin(a)) / (Math.hypot(x, z) || 1)) * mag * 1.4, -1, 1); return; }
      // Held for a moment while it waits: out, please.
      if (mode === 'wait' && mag > 0.35 && (t += 1 / 60) > 0.35) { t = 0; const l = Math.hypot(x, z) || 1; hub.riders?.off(w, api.x + (x / l) * 2.8, api.z + (z / l) * 2.8); }
    },
    free: () => mode === 'wait' && soon < 0.6,
  };
  const riding = (w: Who): boolean => hub.riders?.on(w) === seat;
  const anybody = (): boolean => riding('truck') || riding('unicorn');

  const start = (): void => {
    if (mode !== 'wait' || !anybody()) return;
    soon = -1;
    t = 0;
    off = lean = 0;
    if (s > 1) {
      mode = 'fly';
      up.visible = true;
      is.sound.play('boing', { x: api.x, z: api.z, pitch: 0.8 });
      is.tasks.tween(0.5, (k) => up.scale.setScalar(Math.max(0.01, k)), null, easeOutBack);
    } else {
      mode = 'ride';
      v = 2.6;
      y = floor(0);
      vy = 0;
      is.sound.play('whoosh', { x: api.x, z: api.z });
    }
  };
  const board = (w: Who): void => {
    if (mode !== 'wait' || !hub.riders?.sit(w, seat)) return;
    t = 0;
    // A lone child takes the friend along; two children have a moment to get in together.
    const o = other(w), alone = is.party.count === 1;
    if (alone) is.tasks.after(0.3, () => { if (mode === 'wait' && !riding(o)) hub.riders?.sit(o, seat); });
    soon = alone || riding(o) ? 1.7 : 3.4;
    is.folk.stay(w, 14);
  };
  const api: Sled = {
    rides: 0, flown: 0, levels, x: 0, z: 0,
    get waiting() { return mode === 'wait'; },
    get mode() { return mode; },
    board,
    heapUp(i, w) {
      if (levels[i]! >= MOST) return false;
      const h = is.heroes[w], x = along(RX, JUMPS[i]!), z = along(RZ, JUMPS[i]!), was = levels[i]!;
      levels[i] = was + 1;
      h.face(x, z, 1);
      h.jolt(w === 'truck' ? 1.4 : -1.6);
      if (w === 'unicorn') h.hop(2.6);
      is.sound.play('sand', { x, z });
      is.fx.burst('dot', x, along(ys, JUMPS[i]!) + 0.4, z, { n: 14, color: [0xffffff, 0xe2edff], size: 0.34, out: 2, up: 2.6, fall: 0.8, life: 0.8 });
      is.tasks.tween(0.5, (k) => { shown[i] = was + k; }, () => {
        if (levels[i] === MOST) { is.sound.play('sparkle', { x, z }); is.fx.burst('star', x, along(ys, JUMPS[i]!) + 1.4, z, { n: 10, color: [0xffe28a, 0xffffff], size: 0.2, out: 1.8, up: 2, fall: 0.3, life: 1 }); }
      }, easeOutBack);
      save();
      return true;
    },
  };
  hub.sled = api;

  const inside = is.interact.add({ id: 'sled', x: 0, y: 1, z: 0, size: 1.5, reach: 3.4, rank: 1.28, acts: {} });
  inside.acts.truck = inside.acts.unicorn = { icon: 'sled', can: (w) => mode === 'wait' && !riding(w), run: board };
  for (const w of WHO) is.interact.addVerb({ id: 'sledgo', who: w, rank: 3.2, icon: () => (s > 1 ? 'balloon' : 'sled'), can: () => riding(w) && mode === 'wait' && !!hub.riders?.settled(w), run: start });
  // Under way there is one thing to do: wheee. It goes a little faster, and stars fly.
  for (const w of WHO) is.interact.addVerb({ id: 'whee', who: w, rank: 3.6, icon: 'sparkle', can: () => riding(w) && mode !== 'wait', run: () => {
    is.heroes[w].jolt(1.4);
    is.sound.play(w === 'truck' ? 'honk' : 'whinny', { x: api.x, z: api.z, gain: 0.7 });
    is.fx.burst('star', api.x, body.position.y + 1.6, api.z, { n: 9, color: [0xffe28a, 0xff9fc4, 0x9fd6ff], size: 0.2, out: 2, up: 2, fall: 0.3, life: 1 });
    if (mode === 'ride') v += 1.4;
  } });
  // On the hill without a sled: whistle, and it comes flying.
  const call = is.interact.add({ id: 'sledcall', x: RX[0]!, y: ys[0]! + 1, z: RZ[0]!, size: 1.4, reach: 4, rank: 1.2, acts: {} });
  call.acts.truck = call.acts.unicorn = {
    icon: 'balloon', can: () => mode === 'wait' && s > 1 && !anybody(),
    run: (w) => { is.heroes[w].hop(3); is.sound.play('chime', { x: call.x, z: call.z }); mode = 'fly'; t = FLIGHT * 0.45; up.visible = true; up.scale.setScalar(1); },
  };
  JUMPS.forEach((j, i) => {
    const x = along(RX, j), z = along(RZ, j), thing = is.interact.add({ id: 'jump' + i, x, y: along(ys, j) + 0.5, z, size: 1.3, reach: 3, rank: 1.15, acts: {} });
    thing.acts.truck = thing.acts.unicorn = { icon: 'jumpheap', can: () => levels[i]! < MOST && mode !== 'ride', run: (w) => { api.heapUp(i, w); } };
  });

  /** The sled passes this place on the run between two steps. */
  const passed = (from: number, place: number): boolean => from < place && s >= place;
  const ring = (i: number): void => {
    const b = BELLS[i]!, a = headingAt(b), k = off < 0 ? -1 : 1, x = along(RX, b) - Math.cos(a) * 1.5 * k, z = along(RZ, b) + Math.sin(a) * 1.5 * k;
    // Left bells sound low, right ones high: the tune is yours.
    is.sound.play('bellring', { x, z, pitch: note(i + (k > 0 ? 3 : 0)) / 1046.5 });
    is.fx.burst('star', x, along(ys, b) + 1.7, z, { n: 7, color: [0xffe28a, 0xffffff], size: 0.2, out: 1.6, up: 1.6, fall: 0.2, life: 0.9 });
  };

  const ride = (dt: number): void => {
    const from = s, slope = (floor(s + 0.7) - floor(s - 0.7)) / 1.4, left = LENGTH - s;
    v += (-slope * 9 - v * 0.12) * dt;
    v = clamp(v, 4.2, 10.5);
    if (left < 8) v = Math.min(v, 0.7 + left * 1.05);
    s = Math.min(LENGTH, s + v * dt);
    off = damp(off, lean, 3.2, dt);
    lean = damp(lean, 0, 1.2, dt);
    // Real weight, so a heap throws it into the air.
    const f = floor(s), was = y;
    vy -= 14 * dt;
    y += vy * dt;
    if (y <= f) {
      if (air) land(-vy);
      air = false;
      vy = clamp((f - was) / dt, -4, 5.4);
      y = f;
    } else if (y > f + 0.14) air = true;
    for (let i = 0; i < BELLS.length; i++) if (passed(from, BELLS[i]!)) ring(i);
    for (let i = 0; i < JUMPS.length; i++) if (passed(from, JUMPS[i]! - 0.3) && levels[i]! > 0) { flew = i; vy = Math.max(vy, 1.4 + levels[i]! * 1.35); air = true; is.sound.play('boing', { x: api.x, z: api.z, pitch: 0.9 + levels[i]! * 0.12, gain: 0.7 }); }
    dab += v * dt;
    if (dab > 0.55) { dab = 0; spray(); }
    if (left < 0.12) arrive();
  };
  const land = (hit: number): void => {
    is.sound.play('pad', { x: api.x, z: api.z });
    is.fx.burst('dot', api.x, y + 0.2, api.z, { n: 12, color: 0xffffff, size: 0.36, out: 3, up: 1.4, life: 0.6 });
    for (const w of WHO) if (riding(w)) is.heroes[w].jolt(0, 0, Math.min(4, hit * 0.8));
    if (flew >= 0) {
      if (levels[flew]! >= 2) api.flown++;
      is.fx.burst('star', api.x, y + 1.6, api.z, { n: 8, color: [0xffd86e, 0xff9fc4, 0xffffff], size: 0.2, out: 2.4, up: 2, fall: 0.3, life: 0.9 });
      flew = -1;
    }
  };
  /** Snow flies from the runners; whoever carries colour paints the run, and draws on the ice. */
  const spray = (): void => {
    const c = Math.cos(seat.heading), n = Math.sin(seat.heading), hex = ink.unicorn.left > 0 && riding('unicorn') ? ink.unicorn.hex : ink.truck.left > 0 && riding('truck') ? ink.truck.hex : 0;
    if (!air) for (let e = -1; e <= 1; e += 2) is.fx.burst('dot', api.x + c * 0.6 * e - n * 1.2, y + 0.12, api.z - n * 0.6 * e - c * 1.2, { n: 1, color: hex || 0xffffff, size: 0.24, out: 1, up: 0.9, life: 0.55 });
    if (hub.lake?.on(api.x, api.z)) { hub.lake.trace(3, api.x + c * 0.5, api.z - n * 0.5, hex || 0xffffff); hub.lake.trace(4, api.x - c * 0.5, api.z + n * 0.5, hex || 0xffffff); } else if (hex && !air) is.dye.dab(api.x, api.z, 0.95, hex, 0.55);
    if (!air) is.sound.play('slide', { x: api.x, z: api.z, gain: clamp(v / 9, 0.3, 1), pitch: 0.8 + v * 0.05 });
    hub.figures?.waveAt(api.x, api.z);
  };
  const arrive = (): void => {
    mode = 'wait';
    t = 0;
    soon = -1;
    v = 0;
    api.rides++;
    save();
    is.sound.play('chime', { x: api.x, z: api.z });
    is.fx.burst('star', api.x, y + 2, api.z, { n: 14, color: [0xffe28a, 0xff9fc4, 0x9fd6ff, 0xffffff], size: 0.22, out: 2.6, up: 2.6, fall: 0.25, life: 1.2 });
    for (const w of WHO) if (riding(w)) is.heroes[w].cheer();
  };

  /** Over the isle by balloon, a little to the side so that everybody sees where they are going. */
  const fly = (dt: number): void => {
    t += dt;
    const k = easeInOut(clamp(t / FLIGHT, 0, 1)), n = COUNT - 1, x0 = RX[n]!, z0 = RZ[n]!, high = Math.sin(k * Math.PI);
    at.set(x0 + (RX[0]! - x0) * k, ys[n]! + (ys[0]! - ys[n]!) * k + high * 4.6 + Math.sin(is.time * 1.7) * 0.12 * high, z0 + (RZ[0]! - z0) * k - high * 0.5);
    if (((t * 5) | 0) !== (((t - dt) * 5) | 0) && t < FLIGHT) is.fx.burst('star', at.x, at.y - 0.2, at.z, { n: 1, color: [0xffe28a, 0xffffff, 0xffb9d6], size: 0.18, out: 0.4, up: -0.6, fall: 0.05, life: 1.2 });
    if (t < FLIGHT + 0.1) return;
    s = 0;
    y = floor(0);
    mode = 'wait';
    t = 0;
    soon = anybody() ? 1.1 : -1;
    save();
    is.sound.play('pop', { x: at.x, z: at.z });
    // The balloon flies off by itself.
    const bx = up.position.x, by = up.position.y, bz = up.position.z;
    is.tasks.tween(2.4, (q) => { up.position.set(bx + q * 2, by + q * 7, bz - q * 2); up.scale.setScalar(Math.max(0.01, 1 - q * q)); }, () => { up.visible = false; });
  };

  const pose = (dt: number): void => {
    if (mode === 'fly') {
      body.position.copy(at);
      const a = Math.atan2(RX[0]! - RX[COUNT - 1]!, RZ[0]! - RZ[COUNT - 1]!), d = Math.atan2(Math.sin(a - seat.heading), Math.cos(a - seat.heading));
      seat.heading += d * Math.min(1, dt * 1.6);
      seat.tilt = damp(seat.tilt!, 0, 3, dt);
      body.rotation.z = Math.sin(is.time * 1.3) * 0.05;
      up.position.set(at.x, at.y + 2.7, at.z);
      up.rotation.z = Math.sin(is.time * 1.3 + 0.5) * 0.06;
    } else {
      const a = headingAt(s), wide = off * 0.55;
      side.set(-Math.cos(a), 0, Math.sin(a));
      if (mode === 'wait') y = floor(s);
      body.position.set(along(RX, s) + side.x * wide, y + 0.02, along(RZ, s) + side.z * wide);
      seat.heading = a + (off - lastX) * -1.6;
      const down = air ? clamp(-vy * 0.08, -0.4, 0.4) : -Math.atan((floor(s + 0.8) - floor(s - 0.8)) / 1.6);
      seat.tilt = damp(seat.tilt!, down, 9, dt);
      body.rotation.z = damp(body.rotation.z, off * 0.16, 6, dt);
      lastX = damp(lastX, off, 6, dt);
    }
    body.rotation.y = seat.heading;
    body.rotation.x = seat.tilt!;
    api.x = inside.x = body.position.x;
    api.z = inside.z = body.position.z;
    inside.y = body.position.y + 0.6;
  };

  let think = 0;
  return {
    id: 'sled',
    update(dt) {
      if (mode === 'ride') ride(dt);
      else if (mode === 'fly') fly(dt);
      else if (soon > 0 && anybody()) { soon -= dt; if (soon <= 0) start(); }
      pose(dt);
      // Down at the lake it has done its work: a tap still finds it, but it asks for nobody.
      inside.quiet = is.adventures.guiding && mode === 'wait' && s > 1 && !anybody();
      if ((think -= dt) > 0) return;
      if (mode === 'wait') {
        // The friend who only came along gets out when the child does.
        const o = other(is.party.lead);
        if (is.party.count === 1 && soon < 0 && riding(o) && !riding(is.party.lead) && hub.riders!.settled(o)) hub.riders!.off(o, api.x + 2, api.z + 2.4);
        return;
      }
      think = 0.3;
      // The other one never stays behind while the sled is under way.
      for (let i = 0; i < 2; i++) {
        const w = WHO[i]!, h = is.heroes[other(w)];
        if (riding(w) && !riding(h.who) && Math.hypot(h.pos.x - api.x, h.pos.z - api.z) > 14) hub.riders?.sit(h.who, seat);
      }
    },
    draw() {
      body.visible = inView(is, api.x, api.z, 3);
      for (let i = 0; i < JUMPS.length; i++) {
        const k = shown[i]!;
        place.position.set(along(RX, JUMPS[i]!), along(ys, JUMPS[i]!) - 0.06, along(RZ, JUMPS[i]!));
        place.rotation.y = headingAt(JUMPS[i]!);
        place.scale.set(1, Math.max(0.12, k * RISE), 1);
        place.updateMatrix();
        heaps.setMatrixAt(i, place.matrix);
      }
      heaps.instanceMatrix.needsUpdate = true;
    },
    state: () => ({ mode, s: +s.toFixed(1), length: +LENGTH.toFixed(1), off: +off.toFixed(2), v: +v.toFixed(1), air, rides: api.rides, flown: api.flown, levels: levels.slice(), x: +api.x.toFixed(1), z: +api.z.toFixed(1), on: { truck: riding('truck'), unicorn: riding('unicorn') } }),
  };
};
const place = new Mesh();

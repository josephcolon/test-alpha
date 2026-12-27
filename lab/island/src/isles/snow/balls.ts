/**
 * Snowballs that really grow. Push one through the snow and it gets fatter with every turn, leaves a
 * furrow in the deep field, takes on the colour of a puddle and prints it on the ground, rolls down
 * the hill by itself, glides over the ice and fizzes away in the warm spring. The big button sets it
 * on a snow friend, or makes it the foot of a new one. There are always a few to be found.
 */
import { InstancedMesh, Object3D, Color } from 'three';
import { clamp } from '../../core/math.ts';
import { WHO, other, type Who } from '../../core/types.ts';
import type { InstallToy } from '../../island.ts';
import type { Body } from '../../play/physics.ts';
import type { Thing } from '../../play/interact.ts';
import type { Character } from '../../play/character.ts';
import type { Friend } from '../../life/friends.ts';
import { Builder, instances, toyMat } from '../../render/toy.ts';
import { inView } from '../../toys/build/shared.ts';
import { MIX } from '../../toys/paint/brush.ts';
import { addIcon } from '../../ui/icons.ts';
import { basePath, sampleBase } from '../../world/land.ts';
import { hubOf, numbers } from './hub.ts';
import { SPRING } from './land.ts';

addIcon('snowman', '<circle cx="30" cy="44" r="18" fill="#a9c9f3"/><circle cx="28" cy="42" r="15" fill="#e6f0ff"/><circle cx="30" cy="20" r="13" fill="#a9c9f3"/><circle cx="29" cy="19" r="11" fill="#fff"/><circle cx="25" cy="17" r="2.500" fill="#4a4060"/><circle cx="33" cy="17" r="2.500" fill="#4a4060"/><path d="m28 21 13 3-13 3z" fill="#ff9640"/><path d="M18 30c8 5 16 5 24 0" stroke="#ff8a7a" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="29" cy="41" r="2.500" fill="#4a4060"/><circle cx="29" cy="50" r="2.500" fill="#4a4060"/>');
addIcon('rollball', '<path d="M4 57h56" stroke="#a9c9f3" stroke-width="6" stroke-linecap="round"/><circle cx="36" cy="33" r="22" fill="#a9c9f3"/><circle cx="34" cy="31" r="18" fill="#fff"/><path d="M24 26a13 13 0 0 1 11-7" stroke="#c4d9f7" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M6 34C8 18 18 6 32 5" stroke="#ffb52e" stroke-width="5" fill="none" stroke-linecap="round"/><path d="m30-2 11 7-11 7z" fill="#ffb52e"/>');
addIcon('throwball', '<path d="M6 48C14 26 28 16 42 18" stroke="#ffd86e" stroke-width="6" fill="none" stroke-linecap="round" stroke-dasharray="1 11"/><circle cx="46" cy="26" r="16" fill="#a9c9f3"/><circle cx="45" cy="25" r="13" fill="#fff"/><circle cx="41" cy="20" r="3" fill="#c4d9f7"/><g fill="#d5e4fb"><circle cx="60" cy="10" r="3"/><circle cx="50" cy="6" r="2.500"/><circle cx="61" cy="40" r="3"/></g>');

/** The three puddles by the road: where, and which bit of colour (see toys/paint/brush.ts). */
export const PUDDLES = { x: 6.4, z: 5 } as const;
const DROPS = [[-1.2, 0.65, 1], [1.25, 0.7, 2], [0, -0.85, 4]] as const;

const MANY = 8, SMALL = 0.42, FAT = 1.05, THROWN = 6;
/** Where little ones come rolling from when some have been used up. */
const NESTS = [[-3.4, 5.6], [1.2, 6.4], [-23, -1.6], [-0.8, 9.4], [-12, 1.6], [18.6, 9], [-25, 1.6], [6, 9.6]] as const;

interface Ball { body: Body; thing: Thing; bits: number; hex: number; gone: number; furrow: number; print: number; melt: number }
export interface Balls {
  /** The one that is easiest to reach for this hero, or null. */
  nearest(x: number, z: number): Ball | null;
  /** On top of a snow friend near by, or as the foot of a new one. */
  stack(w: Who, b: Ball | null, at?: { x: number; z: number } | null): boolean;
  throwAt(w: Who, x: number, y: number, z: number, then: () => void): void;
  /** Take on this colour. */
  dip(b: Ball, bits: number): void;
  toss(b: Ball, x: number, z: number): void;
  /** One more ball, drawn wherever somebody juggles with it. */
  readonly extra: { x: number; y: number; z: number; r: number };
  /** Balls that were rolled into the spring. */
  melted: number;
  biggest: number;
}

export const installBalls: InstallToy = (is) => {
  const hub = hubOf(is), balls: Ball[] = [], white = 0xffffff, o = new Object3D(), c = new Color();
  const b = new Builder().ball(1, 0xffffff, { seg: 16, rings: 11 });
  for (const [x, y, z] of [[0.45, 0.75, 0.45], [-0.6, 0.2, 0.74], [0.55, -0.55, -0.6], [-0.45, -0.6, 0.62], [-0.6, 0.6, -0.5], [0.9, 0.1, 0.35], [0.1, -0.2, -0.97]] as const) b.ball(0.2, 0xdde8fb, { at: [x * 0.94, y * 0.94, z * 0.94], scale: 0.9, seg: 6, rings: 4 });
  const mesh: InstancedMesh = instances(b.build(), MANY + THROWN + 1, toyMat, false);
  mesh.name = 'snowballs';
  is.scene.add(mesh);

  const kept: unknown = is.save.get('balls', null), list = Array.isArray(kept) ? kept : [];
  for (let i = 0; i < MANY; i++) {
    const [nx, nz] = NESTS[i]!, k = numbers(list[i], 4), r = k ? clamp(k[2]!, SMALL, FAT) : i === 1 ? 0.62 : i === 5 ? 0.55 : SMALL;
    const body = is.physics.add({ id: 'snow' + i, x: nx, z: nz, r, shape: 'ball', bounce: 0.15, sink: 0.4 });
    if (k && is.ground.land(k[0]!, k[1]!) > 0.3) { body.x = k[0]!; body.z = k[1]!; body.y = is.ground.height(k[0]!, k[1]!) + r; }
    body.on = i < 6;
    const thing = is.interact.add({ id: 'snowball' + i, x: nx, y: 1, z: nz, size: 0.8, reach: 3.3, rank: 1.2, acts: {} }), bits = k ? Math.round(clamp(k[3]!, 0, 7)) : 0;
    const ball: Ball = { body, thing, bits, hex: MIX[bits] ?? white, gone: 0, furrow: 0, print: 0, melt: 0 };
    thing.acts.truck = thing.acts.unicorn = { icon: 'snowman', can: () => body.on && !body.held && ball.melt === 0 && hub.figures !== undefined && hub.figures.room(body.x, body.z), run: (w) => { api.stack(w, ball); } };
    balls.push(ball);
  }
  const save = (): void => { is.save.set('balls', balls.map((q) => (q.body.on ? [+q.body.x.toFixed(1), +q.body.z.toFixed(1), +q.body.r.toFixed(2), q.bits] : null))); };

  is.sound.define('crunch', (k, t, g) => { k.hiss(t, 0.13, 0.07 * g.gain, 1500 * g.pitch, 1.2, 900); k.hiss(t + 0.07, 0.1, 0.05 * g.gain, 2100 * g.pitch, 1.4, 1300); });
  is.sound.define('fizz', (k, t, g) => { k.hiss(t, 0.9, 0.09 * g.gain, 3200, 0.7, 5200); k.tone(t, 300 * g.pitch, 0.7, 0.05 * g.gain, 'sine', 900 * g.pitch); });

  /** A used one comes back small, from the nest that is farthest from everybody, rolling along. */
  const renew = (q: Ball): void => {
    let best = NESTS[0] as readonly [number, number], far = -1;
    for (const n of NESTS) {
      let d = 1e9;
      for (const p of balls) if (p.body.on) d = Math.min(d, Math.hypot(p.body.x - n[0], p.body.z - n[1]));
      if (!is.ground.open(n[0], n[1], is.ground.height(n[0], n[1]), 0.6)) d = 0;
      if (d > far) { far = d; best = n; }
    }
    const p = q.body;
    p.r = SMALL;
    p.x = best[0];
    p.z = best[1];
    p.y = is.ground.height(p.x, p.z) + 2.4;
    p.vx = is.rng.range(-0.8, 0.8);
    p.vz = is.rng.range(-0.8, 0.8);
    p.vy = 0;
    p.on = true;
    q.bits = q.melt = 0;
    q.hex = white;
  };
  const useUp = (q: Ball, back = 6): void => { q.body.on = false; is.tasks.after(back, () => renew(q)); save(); };

  const flights: { t: number; dur: number; x0: number; y0: number; z0: number; x: number; y: number; z: number; then: (() => void) | null }[] = [];
  for (let i = 0; i < THROWN; i++) flights.push({ t: 1, dur: 1, x0: 0, y0: 0, z0: 0, x: 0, y: 0, z: 0, then: null });
  let next = 0;

  const api: Balls = {
    melted: 0, biggest: 0, extra: { x: 0, y: -50, z: 0, r: 0 },
    nearest(x, z) {
      let best: Ball | null = null, bd = 1e9;
      for (const q of balls) {
        if (!q.body.on || q.body.held || q.melt > 0 || is.ground.depth(q.body.x, q.body.z) > 0.5) continue;
        // Fat ones are worth a longer way.
        const d = Math.hypot(q.body.x - x, q.body.z - z) - q.body.r * 4;
        if (d < bd) { bd = d; best = q; }
      }
      return best;
    },
    stack(w, q, at = null) {
      if (!q || q.body.held || !q.body.on || !hub.figures) return false;
      const p = q.body, land = hub.figures.reserve(at?.x ?? p.x, at?.z ?? p.z, p.r);
      if (!land) return false;
      const h = is.heroes[w], x0 = p.x, y0 = p.y, z0 = p.z, sec = clamp(0.55 + Math.hypot(land.x - x0, land.z - z0) * 0.05, 0.55, 1.1);
      p.held = true;
      h.gaze(land.x, land.z, 1.5);
      h.jolt(w === 'truck' ? -1.6 : -1.2);
      is.folk.stay(w, 2);
      is.sound.play('whoosh', { x: x0, z: z0 });
      is.tasks.tween(sec, (k) => {
        p.x = x0 + (land.x - x0) * k;
        p.z = z0 + (land.z - z0) * k;
        p.y = y0 + (land.y - y0) * k + Math.sin(k * Math.PI) * 1.4;
      }, () => { p.held = false; land.put(q.hex); useUp(q); });
      return true;
    },
    throwAt(w, x, y, z, then) {
      const h = is.heroes[w], f = flights[next++ % THROWN]!;
      f.then?.();
      f.x0 = h.pos.x + h.fx * 1.2;
      f.y0 = h.pos.y + 1.5;
      f.z0 = h.pos.z + h.fz * 1.2;
      f.x = x;
      f.y = y;
      f.z = z;
      f.t = 0;
      f.dur = 0.45 + Math.hypot(x - f.x0, z - f.z0) * 0.04;
      f.then = then;
      is.sound.play('whoosh', { x: f.x0, z: f.z0, pitch: 1.4, gain: 0.6 });
    },
    dip(q, bits) {
      if (q.bits === bits) return;
      // A second colour mixes with the first; a third starts afresh.
      q.bits = q.bits && (q.bits & (q.bits - 1)) === 0 ? q.bits | bits : bits;
      q.hex = MIX[q.bits]!;
      q.print = 16;
      is.sound.play('pop', { x: q.body.x, z: q.body.z, pitch: 1.3 });
      is.fx.burst('drop', q.body.x, q.body.y, q.body.z, { n: 12, color: q.hex, size: 0.17, out: 2, up: 2.8, fall: 0.8, life: 0.8 });
      save();
    },
    toss(q, x, z) {
      const p = q.body, x0 = p.x, y0 = p.y, z0 = p.z, y1 = is.ground.height(x, z) + p.r;
      p.held = true;
      is.tasks.tween(0.9, (k) => { p.x = x0 + (x - x0) * k; p.z = z0 + (z - z0) * k; p.y = y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * 2.4; }, () => { p.held = false; p.vx = p.vy = p.vz = 0; });
    },
  };
  hub.balls = api;

  /** A soft throw at whatever is glad to be hit: a friend, or the other hero. */
  interface Aim { friend: Friend | null; hero: Character | null }
  const aim: Record<Who, Aim> = { truck: { friend: null, hero: null }, unicorn: { friend: null, hero: null } }, thrown: Record<Who, number> = { truck: -9, unicorn: -9 };
  const puff = (x: number, y: number, z: number): void => {
    is.sound.play('crunch', { x, z, pitch: 1.2 });
    is.fx.burst('dot', x, y, z, { n: 10, color: [0xffffff, 0xe4eeff], size: 0.26, out: 1.8, up: 1.6, fall: 0.6, life: 0.6 });
  };
  const inFront = (h: Character, x: number, z: number): boolean => {
    const dx = x - h.pos.x, dz = z - h.pos.z, d = Math.hypot(dx, dz);
    return d > 2.2 && d < 8 && dx * h.fx + dz * h.fz > d * 0.75;
  };
  const target = (w: Who): void => {
    const h = is.heroes[w], a = aim[w], o = is.heroes[other(w)], F = is.folk.friends;
    a.friend = a.hero = null;
    for (let i = 0; i < F.length; i++) { const f = F[i]!; if (!f.on && f.root.visible && inFront(h, f.x, f.z)) { a.friend = f; return; } }
    if (!o.busy && !o.mount && inFront(h, o.pos.x, o.pos.z)) a.hero = o;
  };
  const throwIt = (w: Who): void => {
    const { friend: f, hero: o } = aim[w];
    thrown[w] = is.time;
    is.heroes[w].jolt(-1.6);
    if (f) api.throwAt(w, f.x, f.y + 1.3, f.z, () => { puff(f.x, f.y + 1.4, f.z); f.joy(1); if (!hub.hole?.bounce(f, w)) f.say(1.3); });
    else if (o) api.throwAt(w, o.pos.x, o.pos.y + 1.5, o.pos.z, () => { puff(o.pos.x, o.pos.y + 1.7, o.pos.z); o.jolt(1.6); o.hop(2.4); });
  };
  for (const w of WHO) is.interact.addVerb({ id: 'throw', who: w, rank: 0.15, icon: 'throwball', can: () => (aim[w].friend !== null || aim[w].hero !== null) && is.time - thrown[w] > 0.5, run: throwIt });

  const grow = (q: Ball, dt: number): void => {
    const p = q.body, step = p.moving * dt;
    if (!p.grounded || step < 0.0005 || p.wet) return;
    if (hub.lake?.on(p.x, p.z)) {
      // On the ice it glides, and draws when it carries colour.
      const f = Math.exp(0.45 * dt);
      p.vx *= f;
      p.vz *= f;
      if (q.bits) hub.lake.trace(5, p.x, p.z, q.hex);
      return;
    }
    if (sampleBase(basePath, p.x, p.z) < 0.6) {
      const deep = is.sand.diggable(p.x, p.z);
      p.r = Math.min(FAT, p.r + step * (deep ? 0.055 : 0.034) * (1.25 - p.r));
      p.mass = 0.8 + p.r * p.r * 2.2;
      if (deep && (q.furrow += step) > 0.35) { q.furrow = 0; is.sand.dig(p.x, p.z, p.r * 0.95, 0.09); is.save.touch(); }
      if ((q.gone += step) > 0.95) {
        q.gone = 0;
        is.sound.play('crunch', { x: p.x, z: p.z, gain: clamp(p.moving / 5, 0.25, 0.9), pitch: 1.35 - p.r * 0.5 });
        is.fx.burst('dot', p.x, p.y - p.r * 0.7, p.z, { n: 2, color: 0xffffff, size: 0.2, out: 1.2, up: 0.8, life: 0.5 });
        if (p.r > api.biggest) api.biggest = p.r;
        save();
      }
    }
    if (q.bits && q.print > 0) { q.print -= step; is.dye.dab(p.x, p.z, p.r * 0.75, q.hex, 0.4); }
    for (let i = 0; i < 3; i++) { const d = DROPS[i]!; if (Math.hypot(PUDDLES.x + d[0] - p.x, PUDDLES.z + d[1] - p.z) < 0.9 && q.bits !== d[2] && (q.bits & d[2]) === 0) api.dip(q, d[2]); }
  };
  /** A ball that is being rolled stays in front of whoever rolls it: small hands do not have to aim. */
  const herd = (q: Ball, dt: number): void => {
    const p = q.body;
    if (!p.grounded || p.held) return;
    for (let k = 0; k < 2; k++) {
      const h = is.heroes[WHO[k]!];
      if (h.speed < 1.2 || h.carried || Math.abs(h.pos.y - p.y) > 1.6) continue;
      const dx = p.x - h.pos.x, dz = p.z - h.pos.z, on = dx * h.fx + dz * h.fz, side = dx * h.fz - dz * h.fx, touch = h.feel.r + p.r + 0.8;
      if (on < 0.4 || on > touch + 0.5 || Math.abs(side) > 1.5) continue;
      const slip = p.vx * h.fz - p.vz * h.fx, push = clamp(-side * 5 - slip, -6, 6) * Math.min(1, dt * 9);
      p.vx += h.fz * push;
      p.vz -= h.fx * push;
    }
  };
  const melt = (q: Ball, dt: number): void => {
    const p = q.body;
    if (q.melt === 0) {
      if (Math.hypot(p.x - SPRING.x, p.z - SPRING.z) > SPRING.r - 0.2 || p.held) return;
      is.sound.play('fizz', { x: p.x, z: p.z });
      hub.spring?.fizz(p.x, p.z, p.r, q.bits ? q.hex : 0);
      api.melted++;
      q.melt = p.r;
    }
    p.r = Math.max(0.05, p.r - dt * 0.55);
    if (p.r <= 0.06) useUp(q, 3);
  };

  let look = 0, n = 0;
  const put = (x: number, y: number, z: number, r: number, hex: number): void => {
    o.position.set(x, y, z);
    o.scale.setScalar(r);
    o.updateMatrix();
    mesh.setMatrixAt(n, o.matrix);
    mesh.setColorAt(n++, c.set(hex));
  };
  // Their shadows are thrown together with those of the friends.
  const stands = balls.map(() => { const s = new Object3D(); is.props.stand(s, [0, 0, 0], [0.62, 0.62, 0.62]); return s; });
  return {
    id: 'balls',
    update(dt) {
      const see = (look -= dt) <= 0;
      if (see) { look = 0.2; target('truck'); target('unicorn'); }
      for (let i = 0; i < MANY; i++) {
        const q = balls[i]!, p = q.body;
        q.thing.on = p.on;
        if (!p.on) continue;
        herd(q, dt);
        grow(q, dt);
        melt(q, dt);
        q.thing.x = p.x;
        q.thing.y = p.y;
        q.thing.z = p.z;
        q.thing.size = p.r + 0.15;
        // Wide, because a ball rolls on a little when the finger lifts, and must still be there for the button.
        q.thing.reach = 2.9 + p.r;
      }
      for (const f of flights) {
        if (f.t >= 1) continue;
        f.t = Math.min(1, f.t + dt / f.dur);
        if (f.t >= 1) { const g = f.then; f.then = null; g?.(); }
      }
    },
    draw() {
      n = 0;
      for (let i = 0; i < MANY; i++) {
        const { body: p, hex } = balls[i]!, s = stands[i]!;
        s.visible = p.on;
        s.position.set(p.x, p.y, p.z);
        if (!p.on || !inView(is, p.x, p.z, 1)) continue;
        o.quaternion.set(p.qx, p.qy, p.qz, p.qw);
        put(p.x, p.y, p.z, p.r, hex);
      }
      for (let i = 0; i < THROWN; i++) { const f = flights[i]!; if (f.t < 1) put(f.x0 + (f.x - f.x0) * f.t, f.y0 + (f.y - f.y0) * f.t + Math.sin(f.t * Math.PI) * 1.1, f.z0 + (f.z - f.z0) * f.t, 0.2, white); }
      const e = api.extra;
      if (e.r > 0 && inView(is, e.x, e.z, 1)) put(e.x, e.y, e.z, e.r, white);
      mesh.count = n;
      mesh.visible = n > 0;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    },
    state: () => ({ balls: balls.map((q) => ({ on: q.body.on, x: +q.body.x.toFixed(1), z: +q.body.z.toFixed(1), r: +q.body.r.toFixed(2), bits: q.bits })), melted: api.melted, biggest: +api.biggest.toFixed(2) }),
  };
};

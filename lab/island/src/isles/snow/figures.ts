/**
 * Snow friends of any shape: one to four balls of any size and colour, one on top of the other. With
 * the second ball they open their eyes. The unicorn brings cloth (scarf, hat), the truck brings
 * things (sticks, buttons); alone, one child gets everything. Colour on hooves or tyres dyes them
 * ball by ball. They stay where they stand, sway, wave at the sled, and sing when somebody calls.
 */
import { Group, Mesh } from 'three';
import { clamp, easeOutBack } from '../../core/math.ts';
import { WHO, type Who } from '../../core/types.ts';
import type { InstallToy } from '../../island.ts';
import type { Collider } from '../../world/ground.ts';
import type { Thing } from '../../play/interact.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, toyMat } from '../../render/toy.ts';
import { ink, inView } from '../../toys/build/shared.ts';
import { note } from '../../sound/sound.ts';
import { basePath, sampleBase } from '../../world/land.ts';
import { SOFT, cheerNear, hubOf, numbers, whole } from './hub.ts';
import { PUDDLES } from './balls.ts';
import { LAKE, PLACES, SPRING } from './land.ts';
import { offTrack } from './track.ts';

/** What one can wear: 0 is nothing yet. */
type Slot = 'scarf' | 'hat' | 'arms' | 'buttons';
const KINDS: Record<Slot, number> = { scarf: 6, hat: 5, arms: 3, buttons: 2 };
/** Everybody begins with their own things. */
const ORDER: Record<Who, readonly Slot[]> = { unicorn: ['scarf', 'hat', 'arms', 'buttons'], truck: ['arms', 'buttons', 'hat', 'scarf'] };

export interface Figure {
  x: number; z: number; y: number; yaw: number;
  balls: { r: number; hex: number }[];
  wear: Record<Slot, number>;
  tall: number;
  /** Wobble, singing, dye turn. */
  wob: number; sing: number; dyed: number; waved: number;
  root: Group; mesh: Mesh; spot: Collider; thing: Thing;
}

export interface Figures {
  readonly list: readonly Figure[];
  /** Is there a snow friend, or room for one, near here? */
  room(x: number, z: number): boolean;
  /** A place for the next ball: its height is reserved until put() is called. */
  reserve(x: number, z: number, r: number): { x: number; y: number; z: number; put(hex: number): void } | null;
  /** Put something on. A hat from the fishing hole comes with its number. False when it has all. */
  dress(f: Figure, who: Who, slot?: Slot): void;
  dye(f: Figure, hex: number): void;
  waveAt(x: number, z: number): void;
  /** For wishes: balls stacked by the children, things put on, balls dyed, songs of three or more. */
  stacked: number; dressed: number; dyes: number; choirs: number;
}

const MOST = 8, HIGH = 4;

export const installFigures: InstallToy = (is) => {
  const hub = hubOf(is), list: Figure[] = [], pending = new Map<Figure, number>(), spot = { x: 0, z: 0 };

  const model = (f: Figure): Builder => {
    const b = new Builder(), n = f.balls.length;
    let y = 0, top = 0, topR = 0.4;
    f.balls.forEach((q, i) => {
      y += i ? q.r * 0.72 : q.r * 0.82;
      b.ball(q.r, q.hex, { at: [0, y, 0], seg: 14, rings: 10 });
      // Buttons on every ball but the head.
      if (f.wear.buttons && i < n - 1) for (const k of [-0.25, 0.25]) b.ball(0.075, f.wear.buttons === 1 ? PAL.tyre : PAL.coral, { at: [0, y + q.r * k, q.r * Math.sqrt(1 - k * k)], seg: 6, rings: 4 });
      if (f.wear.arms && i === Math.max(0, n - 2)) for (const s of [-1, 1]) arm(b, f.wear.arms, s, q.r, y);
      top = y;
      topR = q.r;
      y += q.r * 0.72;
    });
    f.tall = y;
    if (n > 1) {
      const e = clamp(topR * 0.17, 0.06, 0.15), z = topR * 0.86;
      b.eye(e, [-topR * 0.36, top + topR * 0.22, z]).eye(e, [topR * 0.36, top + topR * 0.22, z]);
      b.cone(topR * 0.17, topR * 0.72, PAL.orange, { at: [0, top - topR * 0.02, topR * 1.22], rot: [Math.PI / 2, 0, 0], seg: 8 });
      for (const s of [-1, 1]) b.ball(topR * 0.15, 0xffb9c6, { at: [s * topR * 0.56, top - topR * 0.12, topR * 0.76], scale: [1, 0.7, 0.5], seg: 7, rings: 4 });
      b.ring(topR * 0.24, topR * 0.04, 0x8a6a86, { at: [0, top - topR * 0.2, topR * 0.9], rot: [0.2, 0, Math.PI + 0.35], arc: Math.PI - 0.7, seg: 8 });
      if (f.wear.scarf) {
        const c = SOFT[(f.wear.scarf - 1) % 6]!, low = top - topR * 0.78;
        b.ring(topR * 0.76, topR * 0.24, c, { at: [0, low, 0], rot: [Math.PI / 2, 0, 0], seg: 14 }).box(topR * 0.46, topR * 1.2, topR * 0.22, 0.05, c, { at: [topR * 0.5, low - topR * 0.5, topR * 0.86], rot: [-0.1, 0, 0.14], pat: 'stripes', color2: 0xffffff });
      }
      if (f.wear.hat) hat(b, f.wear.hat, top + topR * 0.82, topR);
    }
    return b;
  };

  /** A new shape for one snow friend. The old geometry is thrown away. */
  const shape = (f: Figure): void => {
    f.mesh.geometry.dispose();
    f.mesh.geometry = model(f).build().geometry;
    f.spot.r = clamp(Math.max(...f.balls.map((q) => q.r)) * 0.88, 0.45, 0.95);
    f.spot.top = Math.max(0.5, f.tall - 0.3);
    f.thing.y = f.y + f.tall * 0.5;
    f.thing.size = Math.max(0.9, f.tall * 0.5);
    is.ground.collidersChanged();
  };
  const save = (): void => { is.save.set('figures', list.map((f) => [+f.x.toFixed(2), +f.z.toFixed(2), +f.yaw.toFixed(2), f.wear.scarf, f.wear.hat, f.wear.arms, f.wear.buttons, ...f.balls.flatMap((q) => [+q.r.toFixed(2), q.hex])])); };

  const make = (x: number, z: number, yaw: number): Figure => {
    const root = new Group(), mesh = new Mesh(new Builder().ball(0.1, 0xffffff, { seg: 4 }).build().geometry, toyMat), y = is.ground.height(x, z) - 0.04;
    mesh.receiveShadow = true;
    root.add(mesh);
    root.position.set(x, y, z);
    root.rotation.y = yaw;
    is.scene.add(root);
    is.props.stand(root, [0, 1, 0], [0.75, 1.15, 0.75]);
    const f: Figure = {
      x, z, y, yaw, balls: [], wear: { scarf: 0, hat: 0, arms: 0, buttons: 0 }, tall: 0, wob: 0, sing: 0, dyed: 0, waved: -99, root, mesh,
      spot: is.ground.addCollider({ id: 'snowfriend', x, z, r: 0.7, top: 1, onBump: () => { f.wob = 1; hum(f); is.fx.burst('dot', f.x, f.y + f.tall, f.z, { n: 5, color: 0xffffff, size: 0.2, out: 1, up: 1, fall: 0.5, life: 0.7 }); } }),
      thing: is.interact.add({ id: 'figure', x, y: y + 1, z, size: 1.1, reach: 3.1, rank: 1.2, acts: {} }),
    };
    f.thing.acts.truck = f.thing.acts.unicorn = {
      // With colour on, dye it. Otherwise dress it.
      icon: (w) => (ink[w].left > 0 ? 'brush' : ORDER[w].find((s) => !f.wear[s]) === 'scarf' ? 'cape' : w === 'truck' && !(f.wear.arms && f.wear.buttons) ? 'hammer' : 'hat'),
      can: () => f.balls.length > 1 && !pending.has(f),
      run: (w) => { is.heroes[w].face(f.x, f.z, 1); is.heroes[w].jolt(-1.5); if (ink[w].left > 0) api.dye(f, ink[w].hex); else api.dress(f, w); },
    };
    list.push(f);
    return f;
  };

  is.sound.define('snowsing', (k, t, g) => { k.tone(t, 392 * g.pitch, 0.5, 0.07 * g.gain, 'triangle', 400 * g.pitch); k.tone(t + 0.02, 784 * g.pitch, 0.42, 0.025 * g.gain); });
  /** Tall ones sing low, small ones high. */
  const hum = (f: Figure): void => { f.sing = 1; is.sound.play('snowsing', { x: f.x, z: f.z, pitch: note(clamp(Math.round(6 - f.tall * 1.9), 0, 6)) / 523 }); };

  /** Nothing in the way, and in nobody's way: off the roads, clear of doors, run, lake and spring. */
  const fits = (x: number, z: number): boolean => {
    const G = is.ground, y = G.height(x, z);
    if (G.land(x, z) < 0.7 || !G.open(x, z, y, 2.1) || sampleBase(basePath, x, z) > 0.15 || offTrack(x, z) < 2.6) return false;
    if (Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) < 1.16 || Math.hypot(x - SPRING.x, z - SPRING.z) < 5) return false;
    for (const k in PLACES) { const p = PLACES[k as keyof typeof PLACES]; if (Math.hypot(p.x - x, p.z - z) < (k === 'field' ? 0 : k === 'slope' || k === 'start' ? 3 : 5)) return false; }
    if (Math.hypot(x - PUDDLES.x, z - PUDDLES.z) < 4) return false;
    const d = is.def.dock;
    return Math.hypot(d.x - x, d.z - z) > 4.5 && list.every((f) => Math.hypot(f.x - x, f.z - z) > 4);
  };
  const height = (f: Figure): number => f.balls.reduce((h, q, i) => h + q.r * (i ? 1.44 : 1.54), 0);
  const nearest = (x: number, z: number, r: number, full: boolean): Figure | null => {
    let best: Figure | null = null, bd = r;
    for (const f of list) {
      const d = Math.hypot(f.x - x, f.z - z);
      if ((full || f.balls.length + (pending.get(f) ?? 0) < HIGH) && d < bd) { bd = d; best = f; }
    }
    return best;
  };
  const unfinished = (x: number, z: number, r: number): Figure | null => nearest(x, z, r, false);
  const place = (x: number, z: number): boolean => {
    if (list.length >= MOST) return false;
    for (let r = 0; r < 9; r += 0.8) for (let k = 0; k < (r ? 12 : 1); k++) {
      const a = (k / 12) * Math.PI * 2 + r, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (fits(px, pz)) { spot.x = px; spot.z = pz; return true; }
    }
    return false;
  };

  const api: Figures = {
    list, stacked: 0, dressed: 0, dyes: 0, choirs: 0,
    // The search for a free place is only made when the button is really pressed.
    room: () => true,
    reserve(x, z, r) {
      // One that is still small and near comes first; when all places are taken, any that has room.
      let f = unfinished(x, z, 5.5);
      // No room just here (a ball under the trees, by the run): then on the snow field. A press always does something.
      if (!f && !place(x, z) && !place(PLACES.field.x, PLACES.field.z)) f = unfinished(x, z, 200) ?? nearest(x, z, 200, true);
      if (!f) {
        if (list.length >= MOST || !fits(spot.x, spot.z)) return null;
        f = make(spot.x, spot.z, clamp((is.camera.focus.x - spot.x) * 0.03, -0.5, 0.5));
        f.balls = [];
      }
      const on = f;
      pending.set(on, (pending.get(on) ?? 0) + 1);
      return {
        x: on.x, z: on.z, y: on.y + height(on) + r * 0.72,
        put(hex) {
          pending.delete(on);
          // All of them are as tall as can be: the lowest ball rolls away under the new one.
          if (on.balls.length >= HIGH) on.balls.shift();
          on.balls.push({ r, hex });
          shape(on);
          api.stacked++;
          pop(on);
          hum(on);
          is.fx.burst('dot', on.x, on.y + on.tall - r, on.z, { n: 12, color: 0xffffff, size: 0.3, out: 2, up: 1.4, fall: 0.5, life: 0.7 });
          if (on.balls.length === 2) wake(on);
          save();
        },
      };
    },
    dress(f, who, slot) {
      const s = slot ?? ORDER[who].find((k) => !f.wear[k]) ?? (who === 'unicorn' ? (f.wear.hat % 2 ? 'scarf' : 'hat') : 'arms');
      f.wear[s] = f.wear[s] ? (f.wear[s] % KINDS[s]) + 1 : is.rng.int(1, KINDS[s]);
      shape(f);
      pop(f);
      api.dressed++;
      is.sound.play('pop', { x: f.x, z: f.z, pitch: 1.1 });
      is.fx.burst('star', f.x, f.y + f.tall, f.z, { n: 8, color: SOFT, size: 0.2, out: 1.8, up: 2, fall: 0.3, life: 0.9 });
      if (!ORDER.truck.some((k) => !f.wear[k])) { hum(f); is.tasks.after(0.4, () => { is.fx.burst('heart', f.x, f.y + f.tall + 0.3, f.z, { n: 5, color: 0xff9fc4, size: 0.22, up: 1.8, out: 0.8, fall: 0.1, life: 1.2 }); }); }
      save();
    },
    dye(f, hex) {
      f.balls[f.dyed++ % f.balls.length]!.hex = hex;
      shape(f);
      pop(f);
      api.dyes++;
      is.sound.play('squelch', { x: f.x, z: f.z, pitch: 1.2 });
      is.fx.burst('drop', f.x, f.y + f.tall * 0.6, f.z, { n: 12, color: hex, size: 0.17, out: 2, up: 2.4, fall: 0.7, life: 0.8 });
      save();
    },
    waveAt(x, z) {
      for (let i = 0; i < list.length; i++) {
        const f = list[i]!;
        if (is.time - f.waved < 6 || Math.hypot(f.x - x, f.z - z) > 6.5 || f.balls.length < 2) continue;
        f.waved = is.time;
        hum(f);
        is.fx.burst('heart', f.x, f.y + f.tall + 0.2, f.z, { n: 3, color: 0xff9fc4, size: 0.2, up: 1.8, out: 0.7, fall: 0.1, life: 1 });
      }
    },
  };
  hub.figures = api;

  /** A little squash, like jelly. */
  const pop = (f: Figure): void => { f.wob = Math.max(f.wob, 0.6); is.tasks.tween(0.4, (k) => f.mesh.scale.set(1.12 - 0.12 * k, 0.86 + 0.14 * k, 1.12 - 0.12 * k), () => f.mesh.scale.setScalar(1), easeOutBack); };
  const wake = (f: Figure): void => {
    is.sound.play('sparkle', { x: f.x, z: f.z });
    is.fx.burst('star', f.x, f.y + f.tall, f.z, { n: 14, color: [0xffe28a, 0xffffff, 0xffb9d6], size: 0.22, out: 2.2, up: 2.4, fall: 0.3, life: 1.1 });
    cheerNear(is, f.x, f.z, 8);
  };

  // Those from the last visit, or the one that was here before anybody came.
  const kept: unknown = is.save.get('figures', null);
  if (Array.isArray(kept)) for (const v of (kept as unknown[]).slice(0, MOST)) {
    const n = numbers(v, 9);
    if (!n || is.ground.land(n[0]!, n[1]!) < 0.4) continue;
    const f = make(n[0]!, n[1]!, n[2]!);
    (['scarf', 'hat', 'arms', 'buttons'] as const).forEach((s, i) => { f.wear[s] = whole(n[3 + i], 0, KINDS[s]); });
    for (let i = 7; i + 1 < n.length && f.balls.length < HIGH; i += 2) f.balls.push({ r: clamp(n[i]!, 0.3, 1.1), hex: whole(n[i + 1], 0, 0xffffff) });
    shape(f);
  } else {
    const f = make(-4, 5, 0.35);
    f.balls.push({ r: 0.86, hex: 0xffffff }, { r: 0.6, hex: 0xffffff });
    f.wear.arms = 1;
    shape(f);
  }

  // Call, and everybody made of snow answers, one after the other.
  is.events.on('hello', (e) => {
    const near = list.filter((f) => f.balls.length > 1 && Math.hypot(f.x - e.x, f.z - e.z) < 15).sort((a, b) => a.x - b.x);
    near.forEach((f, i) => { is.tasks.after(0.45 + i * 0.32, () => { hum(f); is.fx.burst('star', f.x, f.y + f.tall + 0.3, f.z, { n: 3, color: 0xffe28a, size: 0.18, out: 0.8, up: 1.6, fall: 0.1, life: 0.9 }); }); });
    if (near.length >= 3) { api.choirs++; is.tasks.after(0.6 + near.length * 0.32, () => is.sound.play('chime', { x: e.x, z: e.z })); }
  });

  return {
    id: 'figures',
    update(dt) {
      const night = is.day.night, calm = is.reduced ? 0.3 : 1;
      for (let i = 0; i < list.length; i++) {
        const f = list[i]!;
        f.wob = Math.max(0, f.wob - dt * 1.1);
        f.sing = Math.max(0, f.sing - dt * 1.5);
        // In the evening they waltz, very slowly, when nobody looks too closely.
        const t = is.time * 1.7 + i * 1.3, dance = night * calm * (f.balls.length > 1 ? 1 : 0), r = f.root;
        r.rotation.set(0, f.yaw + Math.sin(t * 0.5) * 0.7 * dance, Math.sin(f.wob * 15) * f.wob * 0.13 + Math.sin(t) * (0.012 + 0.06 * dance));
        r.position.y = f.y + Math.abs(Math.sin(t)) * 0.14 * dance + Math.sin(f.sing * Math.PI) * 0.1;
        r.scale.y = 1 + Math.sin(f.sing * Math.PI) * 0.07;
      }
    },
    draw() { for (let i = 0; i < list.length; i++) { const f = list[i]!; f.root.visible = inView(is, f.x, f.z, 1.5); } },
    state: () => ({ stacked: api.stacked, dressed: api.dressed, dyes: api.dyes, choirs: api.choirs, list: list.map((f) => ({ x: +f.x.toFixed(1), z: +f.z.toFixed(1), n: f.balls.length, tall: +f.tall.toFixed(2), wear: { ...f.wear }, hex: f.balls.map((q) => q.hex) })) }),
  };
};

/** Sticks with three fingers, a broom, or mittens. */
function arm(b: Builder, kind: number, s: number, r: number, y: number): void {
  const x = s * (r + 0.24), up = y + r * 0.35;
  b.pill(0.05, 0.62, PAL.woodDark, { at: [x, up, 0.05], rot: [0, 0, -s * 1.05], seg: 5 });
  if (kind === 3) { b.ball(0.17, s < 0 ? PAL.pink : PAL.mint, { at: [s * (r + 0.54), up + 0.2, 0.05], scale: [1, 1.15, 0.8], seg: 8, rings: 6 }).ball(0.08, s < 0 ? PAL.pink : PAL.mint, { at: [s * (r + 0.42), up + 0.3, 0.1], seg: 6, rings: 4 }); return; }
  if (kind === 2 && s > 0) { b.tube(0.045, 0.045, 1.7, PAL.wood, { at: [s * (r + 0.55), up + 0.1, 0.1], seg: 6 }).cone(0.26, 0.5, PAL.sun, { at: [s * (r + 0.55), up + 1.1, 0.1], rot: [Math.PI, 0, 0], seg: 8 }); return; }
  for (const k of [-0.5, 0, 0.5]) b.pill(0.03, 0.18, PAL.woodDark, { at: [s * (r + 0.56 + Math.abs(k) * -0.05), up + 0.24 + k * 0.14, 0.05], rot: [0, 0, -s * (1.05 - k)], seg: 4 });
}

/** A bobble hat, a bucket, a top hat with a ribbon, a crown of ice, a flower wreath. */
function hat(b: Builder, kind: number, y: number, r: number): void {
  const k = r / 0.55;
  if (kind === 1) b.ball(0.46 * k, PAL.coral, { at: [0, y - 0.05 * k, 0], scale: [1, 0.86, 1], seg: 12, rings: 7 }).ring(0.42 * k, 0.1 * k, PAL.cream, { at: [0, y - 0.04 * k, 0], rot: [Math.PI / 2, 0, 0], seg: 14 }).ball(0.16 * k, PAL.cream, { at: [0, y + 0.42 * k, 0], seg: 8 });
  else if (kind === 2) b.tube(0.3 * k, 0.4 * k, 0.5 * k, PAL.sky, { at: [0.05, y + 0.18 * k, 0], rot: [0, 0, -0.14], seg: 12 }).ring(0.4 * k, 0.04 * k, PAL.sun, { at: [0.02, y - 0.04 * k, 0], rot: [Math.PI / 2, 0.14, 0], seg: 12 });
  else if (kind === 3) b.tube(0.56 * k, 0.56 * k, 0.07 * k, PAL.lilac, { at: [0, y - 0.02, 0], seg: 14 }).tube(0.36 * k, 0.33 * k, 0.56 * k, PAL.lilac, { at: [0, y + 0.28 * k, 0], seg: 12 }).tube(0.355 * k, 0.345 * k, 0.12 * k, PAL.sun, { at: [0, y + 0.1 * k, 0], seg: 12 });
  else if (kind === 4) { b.ring(0.38 * k, 0.06 * k, 0xbfe6fb, { at: [0, y, 0], rot: [Math.PI / 2, 0, 0], seg: 12 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; b.cone(0.1 * k, (i % 2 ? 0.34 : 0.48) * k, i % 2 ? 0xd9f1ff : 0xa9dcf8, { at: [Math.sin(a) * 0.37 * k, y + 0.2 * k, Math.cos(a) * 0.37 * k], seg: 5 }); } }
  else for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; b.ball(0.13 * k, SOFT[i % 6]!, { at: [Math.sin(a) * 0.42 * k, y - 0.02, Math.cos(a) * 0.42 * k], scale: [1, 0.8, 1], seg: 7, rings: 5 }).ball(0.05 * k, 0xfff3c4, { at: [Math.sin(a) * 0.5 * k, y + 0.06 * k, Math.cos(a) * 0.5 * k], seg: 5, rings: 3 }); }
}

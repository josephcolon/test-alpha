/**
 * Boat yard: a boat is built from bare ribs. Planing with long curls, planks that bend round the ribs,
 * soft rope knocked into the seams, a mast that a winch lifts. Then the chocks are knocked away and the
 * water comes in, and every finger makes a wave.
 */
import { Group, InstancedMesh, Object3D, Vector3 } from 'three';
import { Spring, clamp, damp, easeInOut } from '../../core/math.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, instances } from '../../render/toy.ts';
import { addIcon } from '../../ui/icons.ts';
import type { Bench } from '../bench.ts';
import { HUES, hexOf, model } from '../items.ts';
import { KIT } from '../kit.ts';
import { coil } from '../shapes.ts';
import { cover, drive, fit, hammer, line, row, test, tint, type Seam } from '../steps/index.ts';
import type { Finger, Project, ProjectDef, Shot, StepDef, V3 } from '../types.ts';
import { BOW, MAST_FOOT, NOSE, NOSES, SAIL, SAILS, STRAKES, WOODS, buildBoat, hull, readBoat, showBoat, type Boat, type BoatLook, type Nose, type Sail } from './machines/boat.ts';
import { Q, blink, goPost, paintItems, pickJobs, pop, wearing } from './machines/common.ts';
import { Water } from './machines/water.ts';

addIcon('bn:plane', '<rect x="6" y="30" width="52" height="16" rx="6" fill="#e0b583"/><rect x="10" y="22" width="44" height="12" rx="5" fill="#ff8a7a"/><circle cx="46" cy="16" r="7" fill="#ffc94d"/><path d="M20 20c0-14 16-14 14-4-1 6-9 4-7-1" fill="none" stroke="#e9c794" stroke-width="5" stroke-linecap="round"/>');
addIcon('bn:planks', '<path d="M6 14h52c-2 6-4 9-7 11H13C10 23 8 20 6 14z" fill="#ff8a7a"/><path d="M14 28h36c-2 5-4 8-7 10H21c-3-2-5-5-7-10z" fill="#fff6e4"/><path d="M23 41h18c-2 5-5 8-9 8s-7-3-9-8z" fill="#7cc8ee"/>');
addIcon('bn:mallet', '<rect x="12" y="8" width="40" height="20" rx="7" fill="#e0b583"/><rect x="28" y="26" width="9" height="32" rx="4" fill="#c4925f"/><rect x="18" y="8" width="5" height="20" fill="#c4925f"/><rect x="41" y="8" width="5" height="20" fill="#c4925f"/>');
addIcon('bn:mast', '<path d="M32 6v44" stroke="#c4925f" stroke-width="7" stroke-linecap="round"/><path d="M8 48h48c-4 8-9 11-15 11H23C17 59 12 56 8 48z" fill="#ff8a7a"/><path d="M50 40V14M42 22l8-9 8 9" fill="none" stroke="#7fcf7a" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>');
addIcon('bn:sail', '<path d="M30 6v40H8z" fill="#ff8a7a"/><path d="M36 14v32h20z" fill="#ffc94d"/><path d="M8 50h48c-4 7-9 9-15 9H23c-6 0-11-2-15-9z" fill="#7cc8ee"/>');
addIcon('bn:chock', '<path d="M6 54h32L6 30z" fill="#ffc94d"/><path d="M34 26 52 12" stroke="#c4925f" stroke-width="7" stroke-linecap="round"/><rect x="24" y="20" width="22" height="13" rx="5" transform="rotate(50 35 26)" fill="#ff8a7a"/>');
addIcon('bn:wave', '<path d="M4 28c7-10 14-10 19 0s12 10 18 0 12-10 19 0M4 46c7-10 14-10 19 0s12 10 18 0 12-10 19 0" fill="none" stroke="#7cc8ee" stroke-width="8" stroke-linecap="round"/>');

const JOBS = ['plane', 'planks', 'caulk', 'paint', 'winch', 'outfit', 'chocks', 'test'] as const;
type Job = (typeof JOBS)[number];
const p = new Vector3();

export const boatYard: ProjectDef = {
  id: 'boat-yard',
  who: 'truck',
  room: 'boathouse',
  kind: 'boat',
  icon: 'bn:sail',
  outside: 'seaside',
  show: (c) => showBoat(c),
  build(b: Bench): Project {
    const L = b.level, two = b.players === 2, look: BoatLook = readBoat({ sail: null, nose: null });
    // Without any painting it still is another boat each time.
    const hues = b.order('boat', HUES.map((h) => h.id));
    for (let i = 0; i < STRAKES; i++) look.coat['s' + i] = [hexOf(hues[i % 2 ? 1 : 0]!), 'plain'];
    // The body is always worked on: new planks, or new paint.
    const jobs = pickJobs<Job>(b, JOBS, ['outfit', 'chocks', 'test', ...(b.seed % 2 || L >= 4 ? (['planks'] as const) : (['paint'] as const))], ['caulk', 'winch', 'plane', b.seed % 2 || L >= 4 ? 'paint' : 'caulk'], L >= 3 ? 3 : 2);
    const boat = buildBoat(look), stage = new Group(), DRY = 0.34, steps: StepDef[] = [];
    stage.rotation.y = Q;
    stage.position.set(0.25, 0, 0);
    stage.add(boat.root);
    b.table.add(stage);
    const cradle = new Group();
    cradle.add(new Builder().box(3.0, 0.1, 0.16, 0.04, PAL.woodDark, { at: [0.2, 0.05, 0.42] }).box(3.0, 0.1, 0.16, 0.04, PAL.woodDark, { at: [0.2, 0.05, -0.42] })
      .box(0.2, 0.3, 1.1, 0.05, PAL.wood, { at: [-0.7, 0.2, 0] }).box(0.2, 0.3, 1.1, 0.05, PAL.wood, { at: [1.1, 0.2, 0] }).mesh());
    b.table.add(cradle);
    const water = new Water();
    b.table.add(water.mesh);
    // Eyes on the bow: it looks where it is going.
    const eyes = new Builder().eye(0.15, [0, 0, 0]).mesh(undefined, false), bow = hull(0.62, 0.82);
    eyes.position.set(-bow[0] - 0.1, bow[1], bow[2]);
    eyes.rotation.y = -Q + 0.3;
    boat.root.add(eyes);
    const sway = new Spring(0, 40, 4), pitch = new Spring(0, 40, 4), kick = new Spring(0, 130, 9);
    let afloat = false, up = jobs.includes('winch') ? 0 : 1, mastTo = up, tide = -0.3, drift = 0;

    const side: Shot = { at: [0.3, 1.05, 0.6], yaw: 0, pitch: 0.1, w: 3.9, h: 1.7 }, tall: Shot = { at: [0.25, 1.45, 0], yaw: 0, pitch: 0.12, w: 4.0, h: 2.6 };
    if (jobs.includes('plane')) steps.push(planing(b));
    if (jobs.includes('planks')) {
      const cols = two ? hues.slice(0, 4) : hues.slice(0, STRAKES + (L > 2 ? 1 : 0)), bend = boat.strakes.map(() => 1);
      steps.push(fit(b, {
        id: 'planks', icon: 'bn:planks', shot: side, all: true, sound: 'bonk',
        items: () => cols.map((h, i) => model('hue:' + h, 0.62, [0, 0, 0], (k) => k.box(1.1, 0.26, 0.1, 0.05, hexOf(h), { seg: 2 }).box(0.9, 0.02, 0.02, 0.005, 0xffffff, { at: [0, 0.03, 0.052] }), { half: two ? (i % 2 ? 1 : 0) : undefined, turn: [0, 0, 0.35] })),
        places: () => boat.strakes.map((_, i) => { const u = [0.05, -0.35, 0.3, -0.05][i]!, at = hull(u, (i + 0.5) / STRAKES); return { id: 's' + i, on: boat.root, at: [-at[0], at[1], at[2]] as V3, r: 0.24, half: two ? (i % 2 ? 1 : 0) : undefined }; }),
        enter: () => { for (const s of boat.strakes) s.mesh.visible = false; eyes.visible = false; },
        put: (pl, id, now) => {
          const i = Number(pl.id.slice(1)), s = boat.strakes[i]!, hue = hexOf(id.slice(4));
          s.wear({ hue });
          look.coat[pl.id] = [hue, 'plain'];
          s.mesh.visible = true;
          if (now) return;
          // It is laid on straight and springs round the ribs.
          const run = ++bend[i]!;
          b.tween(0.5, (k) => { if (bend[i] === run) { const w = 1 + (1 - k) * 0.9 * Math.cos(k * 11); s.mesh.scale.set(w, 1, 1 + (1 - k) * 0.05); } });
          b.sfx('bonk', 0.7, 0.8 + i * 0.12);
          kick.v += 1.6;
        },
        exit: () => { for (const s of boat.strakes) { s.mesh.visible = true; s.mesh.scale.setScalar(1); } eyes.visible = true; pop(b, eyes); },
      }));
    }
    if (jobs.includes('caulk')) {
      steps.push(caulking(b, boat.root, (b.seed % 3 ? 2 : 1) / STRAKES, side, () => { kick.v += 0.5; }));
    }
    if (jobs.includes('paint')) {
      const { items } = paintItems(b);
      steps.push(tint(b, {
        id: 'paint', icon: 'bn:pots', shot: side, items: () => items,
        parts: () => boat.strakes.map((_, i) => { const at = hull([0.1, -0.4, 0.25, -0.15][i]!, (i + 0.5) / STRAKES); return { id: 's' + i, on: boat.root, at: [-at[0], at[1], at[2]] as V3, r: 0.22 }; }),
        tint: (part, item, now) => {
          const s = boat.strakes[Number(part.slice(1))];
          if (!s) return;
          s.wear(wearing(item));
          look.coat[part] = [s.hue, s.pat];
          if (!now) { b.tween(0.4, (k) => { s.mesh.scale.x = 1 + Math.sin(k * 9.4) * (1 - k) * 0.08; }); kick.v += 0.8; }
        },
      }));
    }
    if (jobs.includes('winch')) steps.push(winching(b, boat, tall, L, (k) => { mastTo = k; }, () => { kick.v -= 3; }));
    const sails = b.vary('sail', SAILS, two ? 3 : L > 2 ? 4 : 3), noses = b.vary('nose', NOSES, two ? 3 : L > 2 ? 4 : 3);
    steps.push(fit(b, {
      id: 'outfit', icon: 'bn:sail', shot: tall, all: true,
      items: () => [
        ...sails.map((id) => model('sail:' + id, SAIL[id].size, SAIL[id].mid, SAIL[id].build, { half: 0 as const, turn: [0, -Q + 0.3, 0] })),
        ...noses.map((id, i) => model('nose:' + id, NOSE[id].size, NOSE[id].mid, NOSE[id].build, { half: 1 as const, gap: i === 0, turn: [0.1, id === 'swan' ? Q - 0.4 : -Q + 0.4, 0] })),
      ],
      places: () => [
        { id: 'sail', on: boat.root, at: [0, MAST_FOOT[1] + 1.1, MAST_FOOT[2]], r: 0.5, half: two ? 0 : undefined, takes: (x: string) => x.startsWith('sail') },
        { id: 'nose', on: boat.root, at: [0, BOW[1] + 0.15, BOW[2]], r: 0.26, half: two ? 1 : undefined, takes: (x: string) => x.startsWith('nose') },
      ],
      put: (pl, id, now) => {
        const what = id.slice(5);
        if (pl.id === 'sail') {
          boat.setSail(look.sail = what as Sail);
          if (!now) { b.sfx('cloth'); b.tween(0.6, (k) => { boat.sail.scale.set(1 + Math.sin(k * 14) * (1 - k) * 0.7, clamp(k * 1.7, 0.02, 1), 1); }); }
        } else { boat.setNose(look.nose = what as Nose); if (!now) pop(b, boat.nose); }
      },
    }));
    steps.push(chocks(b, L, side, () => {
      // Off it goes: the gate is open and the water comes in.
      b.host.sound.play('whoosh', { gain: 0.8, pitch: 0.8 });
      b.tween(1.7, (k) => { tide = -0.3 + 1.1 * easeInOut(k); });
      if (b.friend) b.friend.seat = perch;
      for (let i = 0; i < 4; i++) b.after(0.35 + i * 0.28, () => { b.sfx('drip', 0.8, 0.8 + i * 0.14); b.fx.dot(p.set(-1.6 + i * 1.1, 0.35, 1), { n: 8, color: [0xffffff, 0xbfeaff], size: 0.07, out: 1, up: 1.6, fall: 1, life: 0.9, spread: 0.5 }); });
    }, () => { tide = 0.8; if (b.friend) b.friend.seat = perch; }));
    const perch = new Object3D();
    perch.position.set(0, 0.42, -0.62);
    boat.root.add(perch);
    const lever = goPost(b, [-1.95, 0.5, 1.0]), at = new Vector3();
    // Now and then a fish answers a wave.
    const fish = new Builder().ball(0.2, PAL.orange, { scale: [1.4, 0.85, 0.6], seg: 12 }).ball(0.13, PAL.sun, { at: [-0.34, 0, 0], scale: [0.7, 1.2, 0.3], seg: 8 }).ball(0.09, PAL.sun, { at: [0, 0.18, 0], scale: [1.2, 0.8, 0.3], seg: 8 }).eye(0.055, [0.15, 0.05, 0.1]).mesh(undefined, false);
    fish.visible = false;
    b.table.add(fish);
    let waves = 0;
    const leap = (x: number, z: number): void => {
      if (fish.visible) return;
      fish.visible = true;
      b.after(0.25, () => b.sfx('squish', 0.8, 1.5));
      b.tween(1.1, (k) => { fish.position.set(x - 0.7 + k * 1.4, water.level - 0.25 + Math.sin(k * Math.PI) * 1.25, z); fish.rotation.z = 1.1 - k * 2.2; }, () => { fish.visible = false; water.poke(fish.position); b.sfx('drip'); });
    };
    const wave = (f: Finger): void => {
      // Where the finger is on the water.
      const r = b.rayAt(f.x, f.y).ray, k = (water.level - r.origin.y) / (r.direction.y || -0.001);
      if (k > 0) r.at(k, at);
      else at.set(r.origin.x + r.direction.x * 6, 0, 1);
      at.x = clamp(at.x, -4, 4);
      at.z = clamp(at.z, -1.6, 2.4);
      at.y = water.level;
      water.poke(at);
      if (waves++ % 3 === 1) leap(at.x, Math.max(0.9, at.z));
      b.fx.dot(at, { n: 9, color: [0xffffff, 0xbfeaff], size: 0.06, out: 0.8, up: 2, fall: 1.2, life: 0.9, spread: 0.1 });
      b.sfx('drip', 0.7, 0.9 + (at.x + 4) * 0.07);
      sway.v += at.z > 0 ? 1.3 : -1.3;
      pitch.v += clamp(at.x, -1.5, 1.5) * 0.5;
    };
    let wind = 0;
    steps.push(test(b, {
      id: 'test', icon: 'bn:wave', shot: { at: [0.1, 1.55, 0.2], yaw: 0, pitch: 0.15, w: 3.9, h: 2.3 }, lever, sec: 4.5,
      start: () => { wind = 1; b.host.sound.play('whoosh', { gain: 0.7, pitch: 1.1 }); sway.v = 2; },
      beat: (i) => { sway.v += i % 2 ? -2.2 : 2.2; kick.v += 3; if (i === 1) b.host.sound.play('honk', { gain: 0.5, pitch: 1.3 }); },
      run: (_t, _dt, push) => { water.swell = damp(water.swell, 0.075 + push * 0.05, 2, _dt); wind = 0.6 + push; },
      cheer: wave,
    }));

    return {
      steps,
      update(dt) {
        const t = b.time;
        kick.step(0, dt);
        water.level = tide;
        water.update(dt, t);
        const high = water.at(stage.position.x, 0, t) - 0.42;
        afloat = high > DRY - 0.02;
        const fore = water.at(stage.position.x + 1, 0, t) - water.at(stage.position.x - 1, 0, t), across = water.at(stage.position.x, 0.6, t) - water.at(stage.position.x, -0.6, t);
        sway.step(afloat ? across * 0.7 : 0, dt);
        pitch.step(afloat ? fore * 0.5 : 0, dt);
        stage.position.y = damp(stage.position.y, afloat ? high : DRY, 6, dt) + clamp(kick.x, -1, 1) * 0.02;
        boat.root.rotation.set(-clamp(pitch.x, -0.3, 0.3) * 0.7, 0, clamp(sway.x, -0.45, 0.45) * 0.45 + clamp(kick.x, -1, 1) * 0.015);
        stage.position.x = 0.25 + drift;
        up = damp(up, mastTo, 9, dt);
        boat.mast.rotation.x = -(1 - up) * 1.42;
        if (wind) { wind = Math.max(0.2, wind - dt * 0.4); boat.sail.scale.x = 1 + Math.sin(t * 3) * 0.12 * wind + wind * 0.5; }
        cradle.visible = tide < 0.5;
        blink(eyes, t);
      },
      arrive: { sec: 1.9, run: (k) => { const e = easeInOut(clamp(k * 1.2, 0, 1)); drift = -(1 - e) * 5.5; cradle.position.x = drift; if (k >= 1) drift = 0; } },
      depart: { sec: 2.8, run: (k) => { const e = clamp((k - 0.1) / 0.9, 0, 1); drift = 7 * e * e; wind = 1.2; if (k < 0.03) b.host.sound.play('whoosh'); } },
      result: () => JSON.parse(JSON.stringify(look)) as unknown,
    };
  },
};

/** A rough plank becomes smooth, and long curls roll out of the plane. */
function planing(b: Bench): StepDef {
  const N = 9, LONG = 3.0, bench = new Group(), cell = LONG / N;
  bench.position.set(0.15, 0.0, 1.35);
  bench.visible = false;
  bench.add(new Builder().box(LONG + 0.3, 0.16, 0.7, 0.05, PAL.woodDark, { at: [0, 0.78, -0.02], seg: 2 }).box(0.16, 0.72, 0.5, 0.05, PAL.wood, { at: [-1.2, 0.36, 0] }).box(0.16, 0.72, 0.5, 0.05, PAL.wood, { at: [1.2, 0.36, 0] })
    // The smooth plank below, upright, so that it is seen.
    .box(LONG, 0.62, 0.1, 0.04, WOODS[3], { at: [0, 1.18, 0], seg: 2 }).box(LONG * 0.8, 0.02, 0.01, 0.004, WOODS[0], { at: [0.1, 1.3, 0.052] }).box(LONG * 0.6, 0.02, 0.01, 0.004, WOODS[0], { at: [-0.3, 1.08, 0.052] }).mesh());
  const rough = new Builder().box(cell + 0.03, 0.31, 0.07, 0.025, 0xa97f58).box(cell * 0.7, 0.03, 0.02, 0.008, 0x8d6644, { at: [0.02, 0.05, 0.035], rot: [0, 0, 0.2] }).box(cell * 0.4, 0.03, 0.02, 0.008, 0x8d6644, { at: [-0.06, -0.08, 0.035], rot: [0, 0, -0.15] });
  const skin = instances(rough.build(), N * 2), curl = new Builder().add(coil(0.1, 0.02, 0.2, 2.2), 0xf1d2a0), curls: InstancedMesh = instances(curl.build(), N * 2);
  skin.count = curls.count = N * 2;
  curls.castShadow = false;
  bench.add(skin, curls);
  b.table.add(bench);
  const o = new Object3D(), age = new Float32Array(N * 2).fill(-1), k0 = new Float32Array(N * 2);
  const place = (i: number, k: number): void => {
    o.position.set((i % N) * cell - LONG / 2 + cell / 2, 1.03 + (i >= N ? 0.3 : 0), 0.07);
    o.rotation.set(0, 0, 0);
    o.scale.set(1, 1, Math.max(0.001, 1 - k));
    o.updateMatrix();
    skin.setMatrixAt(i, o.matrix);
    skin.instanceMatrix.needsUpdate = true;
  };
  /** Curls hop off, fall and lie on the floor. */
  const fall = (i: number): void => {
    const a = age[i]!;
    if (a < 0) o.scale.setScalar(0.0001);
    else {
      const x = (i % N) * cell - LONG / 2 + cell / 2, y0 = 1.15 + (i >= N ? 0.3 : 0), y = Math.max(0.09, y0 + a * 1.9 - 5 * a * a), live = Math.min(1, a * 5);
      o.position.set(x + Math.min(a, 0.8) * ((i * 5) % 7 - 3) * 0.12, y, 0.25 + Math.min(a, 0.8) * (0.25 + ((i * 3) % 5) * 0.12));
      o.rotation.set(i + Math.min(a, 0.8) * 4, i * 2, Math.min(a, 0.8) * 5);
      o.scale.setScalar(live * 1.1);
    }
    o.updateMatrix();
    curls.setMatrixAt(i, o.matrix);
  };
  for (let i = 0; i < N * 2; i++) { place(i, 0); fall(i); }
  return cover(b, {
    id: 'plane', icon: 'bn:plane', shot: { at: [0.15, 1.02, 1.35], yaw: 0, pitch: 0.12, w: 3.7, h: 1.6 }, on: bench, r: 0.24, out: [0, 0, 1], tool: KIT.plane, sound: 'sawing',
    cells: () => Array.from({ length: N * 2 }, (_, i) => [(i % N) * cell - LONG / 2 + cell / 2, 1.03 + (i >= N ? 0.3 : 0), 0.1] as V3),
    enter: () => { bench.visible = true; },
    show: (i, k) => { if (k !== k0[i]) { k0[i] = k; place(i, k); } },
    hit: (i) => { age[i] = 0; },
    update: (dt) => {
      for (let i = 0; i < N * 2; i++) if (age[i]! >= 0) { age[i]! += dt; fall(i); }
      curls.instanceMatrix.needsUpdate = true;
    },
    exit: (now) => {
      if (now) { bench.visible = false; return; }
      b.sfx('whoosh', 0.7);
      b.tween(0.55, (k) => { const e = easeInOut(k); bench.position.set(0.15, 0.7 * Math.sin(e * 3.1), 1.35 - e * 1.2); bench.scale.setScalar(1 - e * 0.75); }, () => { bench.visible = false; });
    },
  });
}

/** Soft rope is knocked into the gap between two planks: the hull gets tight. */
function caulking(b: Bench, on: Group, h: number, shot: Shot, hit: () => void): StepDef {
  const rope = new Builder().ball(0.06, [0xfff1cf, PAL.sun, PAL.pink][b.seed % 3]!, { scale: [0.7, 0.8, 1.1], seg: 8 }).build(), N = 40;
  const where = (t: number, at: Vector3): void => { const q = hull(-0.86 + t * 1.66, h); at.set(-q[0] - 0.045, q[1], q[2]); };
  const seam: Seam = row(rope.geometry, N, (t, i, o) => { where(t, o.position); o.rotation.x = i % 2 ? 0.5 : -0.1; }, () => 0xffffff);
  on.add(seam.mesh);
  return line(b, {
    id: 'caulk', icon: 'bn:mallet', shot, on, out: [-1, 0, 0], tool: KIT.mallet, sound: 'bonk', need: 8,
    path: where,
    cover: (a, z) => seam.cover(a, z),
    update: (dt) => seam.update(dt),
    handle: (a, s, t) => { if (s.hands || a.press) a.pos.x -= Math.abs(Math.sin(t * 14)) * 0.06; },
    sparks: (bb, s) => { hit(); bb.fx.dot(s.world, { n: 3, color: [0xfff1cf, 0xf4dcb4], size: 0.025, out: 0.6, up: 0.6, fall: 0.6, life: 0.5 }); },
    end: () => { seam.cover(1, 0); seam.now(); },
  });
}

/** A drum with a crank by the wall; its rope goes over a hook in the roof and lifts the mast. */
function winching(b: Bench, boat: Boat, shot: Shot, level: number, lift: (k: number) => void, there: () => void): StepDef {
  const post = new Group(), drum = new Group(), hook = new Vector3(-0.5, 3.1, 0), tip = new Vector3(), from = new Vector3();
  post.position.set(-2.05, 0, 0.7);
  post.visible = false;
  post.add(new Builder().box(0.55, 0.12, 0.5, 0.05, 0x8f86ab, { at: [0, 0.06, 0] }).box(0.1, 1.0, 0.14, 0.04, PAL.sun, { at: [0, 0.55, -0.16] }).mesh(), drum);
  drum.position.set(0, 1.0, 0);
  const d = new Builder().tube(0.24, 0.24, 0.05, PAL.sky, { at: [0, 0, 0.1], rot: [Q, 0, 0], seg: 20 }).tube(0.24, 0.24, 0.05, PAL.sky, { at: [0, 0, -0.1], rot: [Q, 0, 0], seg: 20 });
  for (let i = 0; i < 3; i++) d.ring(0.15, 0.035, 0xf1d2a0, { at: [0, 0, -0.05 + i * 0.05], seg: 18 });
  d.box(0.1, 0.5, 0.07, 0.03, PAL.coral, { at: [0, 0.2, 0.18], seg: 2 }).tube(0.05, 0.05, 0.2, PAL.coral, { at: [0, 0.4, 0.28], rot: [Q, 0, 0], seg: 10 }).ball(0.1, PAL.cream, { at: [0, 0.4, 0.4], seg: 12 });
  drum.add(d.mesh());
  b.table.add(post);
  const rope = [0, 1].map(() => { const m = new Builder().tube(0.018, 0.018, 1, 0xf6e2b8, { at: [0, 0.5, 0], seg: 6 }).mesh(undefined, false); m.visible = false; b.table.add(m); return m; });
  const span = (m: Object3D, a: Vector3, c: Vector3): void => {
    m.visible = post.visible;
    m.position.copy(a);
    p.copy(c).sub(a);
    m.scale.y = p.length();
    m.quaternion.setFromUnitVectors(Object3D.DEFAULT_UP, p.normalize());
  };
  const step = drive(b, {
    id: 'winch', icon: 'bn:mast', shot: { ...shot, at: [-0.15, 1.45, 0], w: 4.6 }, sound: 'ratchet',
    enter: () => { post.visible = true; pop(b, post); },
    drives: () => [{
      mode: 'turn', on: drum, at: [0, 0, 0.3], r: 0.42, need: level > 2 ? 4 : 3,
      show: (pos, k) => { drum.rotation.z = -pos; lift(easeInOut(k)); },
      end: (now) => { lift(1); if (!now) { there(); b.sfx('seat'); b.fx.star(tip, { n: 10, size: 0.07, out: 1.2, up: 0.7 }); } },
    }],
    update: () => {
      boat.mast.updateWorldMatrix(true, false);
      boat.mast.localToWorld(tip.set(0, 1.86, 0));
      from.set(-2.05, 1.2, 0.7);
      span(rope[0]!, from, hook);
      span(rope[1]!, hook, tip);
    },
    exit: (now) => {
      const off = (): void => { post.visible = false; for (const m of rope) m.visible = false; };
      if (now) off();
      else b.tween(0.4, (k) => post.scale.setScalar(Math.max(0.01, 1 - k)), off);
      for (const m of rope) m.visible = false;
    },
  });
  return step;
}

/** Yellow wedges hold the boat back; with the last one gone the water comes. */
function chocks(b: Bench, level: number, shot: Shot, free: () => void, settled: () => void): StepDef {
  const n = b.players === 2 ? (level > 2 ? 4 : 2) : [2, 2, 3, 3, 4][level - 1]!, g = new Group();
  const w = Array.from({ length: n }, (_, i) => {
    const m = new Builder().box(0.42, 0.3, 0.34, 0.08, i % 2 ? PAL.coral : PAL.sun, { at: [0, 0.15, 0], seg: 2 }).box(0.3, 0.05, 0.05, 0.02, PAL.cream, { at: [0, 0.2, 0.17] }).mesh();
    m.position.set(-0.95 + (i / (n - 1)) * 2.5, 0.1, 0.78);
    g.add(m);
    return m;
  });
  b.table.add(g);
  let left = n;
  return hammer(b, {
    id: 'chocks', icon: 'bn:chock', shot: { ...shot, at: [0.3, 0.72, 0.4], h: 1.9 }, need: 3,
    spots: () => {
      left = n;
      return w.map((m) => {
        const x = m.position.x, way = x > 0.3 ? 1 : -1, at: [number, number, number] = [x, 0.3, 0.98];
        return {
          on: b.table, at, out: [0, 0, 1] as V3, r: 0.32,
          show: (k, kick) => {
            if (m.userData.off) return;
            // Every knock drives it a good piece out from under the boat, to the side and leaning over: straight
            // towards the eye, as it was once, nobody could see that anything had happened.
            m.rotation.z = -way * k * 0.5 + clamp(kick, -1, 1) * 0.3;
            m.position.x = at[0] = x + way * k * 0.5;
            m.position.z = 0.78 + k * 0.3;
          },
          end: (now) => {
            m.userData.off = true;
            if (now) m.visible = false;
            else b.tween(0.6, (k) => { m.position.set(x + way * (0.5 + k * 0.7), 0.05 + Math.sin(k * Math.PI) * 0.5 - k * 0.3, 1.08 + k * 1.2); m.rotation.z = -way * (0.5 + k * 4.6); if (k === 1) m.visible = false; });
            if (--left === 0) { if (now) settled(); else free(); }
          },
        };
      });
    },
  });
}

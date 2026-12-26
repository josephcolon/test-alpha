/**
 * The hall: a tall crane is put together. The tower winds itself up, arms are chosen, rivets pop in one
 * after the other, blocks go on until the arms hang level. Then it is driven: both sides, both children,
 * and two funny houses stand there in the end.
 */
import { Group, InstancedMesh, Vector3 } from 'three';
import { Spring, clamp, damp, easeInOut } from '../../core/math.ts';
import { PAL } from '../../render/palette.ts';
import { Builder } from '../../render/toy.ts';
import { addIcon } from '../../ui/icons.ts';
import type { Bench } from '../bench.ts';
import { model } from '../items.ts';
import { KIT } from '../kit.ts';
import { shapeBadge } from '../shapes.ts';
import { drive, fit, line, row, tint } from '../steps/index.ts';
import type { Project, ProjectDef, Shot, StepDef, V3 } from '../types.ts';
import { Q, blink, paintItems, pickJobs, pop, wearing } from './machines/common.ts';
import { BOOMS, CRANE_PARTS, HEAD, HEADS, IN, LONG, TOP, boom, boomAt, buildCrane, readCrane, showCrane, type Boom, type Crane, type Head } from './machines/crane.ts';
import { haul } from './machines/haul.ts';

addIcon('bn:tower', '<path d="M22 58V18h20v40M22 48l20-14M22 34l20-14" fill="none" stroke="#ffc94d" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M54 30V10M47 17l7-8 7 8" fill="none" stroke="#7fcf7a" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>');
addIcon('bn:boom', '<rect x="4" y="22" width="56" height="20" rx="7" fill="#7cc8ee"/><circle cx="16" cy="32" r="6" fill="#fff6e4"/><circle cx="32" cy="32" r="6" fill="#fff6e4"/><circle cx="48" cy="32" r="6" fill="#fff6e4"/>');
addIcon('bn:rivet', '<rect x="4" y="36" width="56" height="16" rx="5" fill="#dfe3ee"/><circle cx="16" cy="36" r="7" fill="#ffc94d"/><circle cx="32" cy="36" r="7" fill="#ffc94d"/><circle cx="48" cy="22" r="7" fill="#ff8a7a"/><path d="M48 14V6" stroke="#ff8a7a" stroke-width="5" stroke-linecap="round"/>');
addIcon('bn:scales', '<path d="M32 14v42M20 56h24" stroke="#6f6888" stroke-width="6" stroke-linecap="round"/><path d="M8 24 56 16" stroke="#ffc94d" stroke-width="7" stroke-linecap="round"/><rect x="3" y="30" width="17" height="15" rx="4" fill="#ff8a7a"/><rect x="45" y="22" width="15" height="13" rx="4" fill="#8fdcb4"/>');
addIcon('bn:grab', '<path d="M32 4v18" stroke="#6f6888" stroke-width="6"/><path d="M32 22c-18 2-20 18-12 32M32 22c18 2 20 18 12 32M32 22v24" fill="none" stroke="#ff8a7a" stroke-width="7" stroke-linecap="round"/><circle cx="32" cy="22" r="8" fill="#ffc94d"/>');
addIcon('tallcrane', '<rect x="26" y="16" width="12" height="42" rx="3" fill="#ffc94d"/><rect x="4" y="12" width="56" height="9" rx="4" fill="#ff8a7a"/><path d="M12 21v14M52 21v10" stroke="#6f6888" stroke-width="4"/><rect x="5" y="35" width="14" height="13" rx="4" fill="#7cc8ee"/><rect x="46" y="31" width="12" height="11" rx="4" fill="#8fdcb4"/><circle cx="32" cy="13" r="9" fill="#fff6e4"/>');

const JOBS = ['tower', 'booms', 'rivets', 'weights', 'paint', 'heads', 'haul'] as const;
type Job = (typeof JOBS)[number];

export const tallMachine: ProjectDef = {
  id: 'tall-machine',
  who: 'truck',
  room: 'hall',
  kind: 'crane',
  icon: 'tallcrane',
  outside: 'city',
  show: (c) => showCrane(c),
  build(b: Bench): Project {
    const L = b.level, two = b.players === 2, look = readCrane({}), nArms = L >= 3 ? 4 : 2;
    const jobs = pickJobs<Job>(b, JOBS, ['booms', 'heads', 'haul'], ['tower', 'rivets', 'weights', 'paint'], [2, 2, 3, 3, 4][L - 1]!), has = (j: Job): boolean => jobs.includes(j);
    const hues = b.vary('cranehue', ['ffc94d', 'ff8a7a', '7cc8ee', '8fdcb4', 'b99aee', 'ff9fc4'], CRANE_PARTS.length);
    CRANE_PARTS.forEach((id, i) => { look.coat[id] = [parseInt(hues[i]!, 16), 'plain']; });
    look.booms = Array.from({ length: nArms }, () => null);
    look.heads = [null, null];
    const crane = buildCrane(look, nArms), steps: StepDef[] = [];
    b.table.add(crane.root);
    const tip = new Spring(0, 34, 3.2), sit = new Spring(0, 130, 9), gaze = new Vector3();
    let tall = has('tower') ? 0 : 1, tallTo = tall, lean = 0, roll = 0;
    const whole: Shot = { at: [0, 1.86, 0], yaw: 0, pitch: 0.05, w: 5, h: 3.65 }, high: Shot = { at: [0, 2.45, 0], yaw: 0, pitch: 0.02, w: 5.2, h: 1.9 };

    if (has('tower')) steps.push(winding(b, whole, L, (k) => { tallTo = k; }, () => { sit.v += 3; b.host.sound.play('honk', { gain: 0.5, pitch: 1.3 }); }));
    const styles = b.vary('boom', BOOMS, 4), half = nArms / 2;
    steps.push(fit(b, {
      id: 'booms', icon: 'bn:boom', shot: high, all: true, sound: 'clink',
      items: () => styles.map((k, i) => model('boom:' + k, 0.6, [0, 0, 0], (m) => boom(m, k, 1.0), { half: two ? (i % 2 ? 1 : 0) : undefined, turn: [0, 0, 0.45] })),
      places: () => crane.arms.map((_, i) => ({ id: 'a' + i, on: crane.jib, at: boomAt(i, nArms), r: 0.34, half: two ? (i < half ? 0 : 1) : undefined })),
      put: (pl, id, now) => {
        const i = Number(pl.id.slice(1));
        crane.setBoom(i, look.booms[i] = id.slice(5) as Boom);
        if (now) return;
        // One side is heavier for a moment, and the whole crane feels it.
        tip.v += i < half ? 1.5 : -1.5;
        pop(b, crane.arms[i]!, 0.35);
      },
    }));
    if (has('rivets')) steps.push(riveting(b, crane, { ...high, at: [0, 2.95, 0], w: 5.9 }, () => { sit.v += 0.5; }));
    if (has('weights')) steps.push(balance(b, crane, high, L, (k) => { lean = k; }, () => { b.fx.star(gaze.set(0, TOP + 0.5, 0.3), { n: 12, size: 0.07, out: 1.5, up: 0.9 }); sit.v += 3; }));
    if (has('paint')) {
      const { items } = paintItems(b);
      steps.push(tint(b, {
        id: 'paint', icon: 'bn:pots', shot: whole, items: () => items,
        parts: () => [
          { id: 'cabin', on: crane.head, at: [0.3, -0.1, 0.4], r: 0.4 },
          { id: 'tower', on: crane.root, at: [0, 1.4, 0.25], r: 0.42 },
          { id: 'foot', on: crane.root, at: [0, 0.3, 0.5], r: 0.4 },
        ],
        tint: (part, item, now) => {
          const q = part === 'cabin' ? crane.cabin : part === 'tower' ? crane.tower : part === 'foot' ? crane.foot : null;
          if (!q) return;
          q.wear(wearing(item));
          look.coat[part] = [q.hue, q.pat];
          if (!now) sit.v += 1.5;
        },
      }));
    }
    const grabbers = b.vary('head', HEADS, two ? 4 : L > 1 ? 5 : 4), hung = [new Group(), new Group()], ropes = new Builder();
    for (const s of [-1, 1]) ropes.tube(0.02, 0.02, 0.55, 0x8f86ab, { at: [s * 1.35, TOP - 0.4, 0], seg: 6 });
    const strings = ropes.mesh(undefined, false);
    strings.visible = false;
    b.table.add(strings, ...hung);
    hung.forEach((g, i) => { g.position.set(i ? 1.35 : -1.35, TOP - 0.65, 0); g.visible = false; });
    steps.push(fit(b, {
      id: 'heads', icon: 'bn:grab', shot: { ...high, at: [0, 2.2, 0] }, all: true,
      items: () => grabbers.map((k, i) => model('head:' + k, 0.25, [0, -0.18, 0], HEAD[k], { half: two ? (i % 2 ? 1 : 0) : undefined, turn: [0.1, -0.3, 0] })),
      places: () => [0, 1].map((i) => ({ id: 'h' + i, on: hung[i]!, at: [0, -0.2, 0] as V3, r: 0.28, half: two ? (i as 0 | 1) : undefined })),
      enter: () => { strings.visible = true; for (const g of hung) g.visible = true; },
      put: (pl, id, now) => {
        const i = Number(pl.id.slice(1)), g = hung[i]!;
        for (const c of [...g.children]) g.remove(c);
        const m = new Builder(), k = id.slice(5) as Head;
        HEAD[k](m);
        look.heads[i] = k;
        const mesh = m.mesh();
        mesh.scale.setScalar(1.15);
        g.add(mesh);
        if (!now) { pop(b, g, 0.45); tip.v += i ? -1 : 1; }
      },
      exit: () => { strings.visible = false; for (const g of hung) g.visible = false; },
    }));
    steps.push(haul(b, {
      id: 'haul', icon: 'tallcrane', shot: { ...whole, at: [0, 1.82, 0], w: 5, h: 3.45 }, n: L >= 3 ? 3 : 2, heads: () => [look.heads[0] ?? 'hook', look.heads[1] ?? 'magnet'],
      look: (x) => gaze.set(x, 0, 0),
    }));

    return {
      steps,
      update(dt) {
        const t = b.time;
        tall = damp(tall, tallTo, 9, dt);
        crane.grow(tall);
        const q = clamp(sit.step(0, dt), -1, 1);
        crane.head.position.y += q * 0.05;
        crane.cabin.mesh.scale.set(1 - q * 0.05, 1 + q * 0.08, 1 - q * 0.05);
        crane.jib.rotation.z = tip.step(lean, dt);
        crane.eyes.position.x = damp(crane.eyes.position.x, clamp(gaze.x, -1, 1) * 0.07, 5, dt);
        for (let i = 0; i < 2; i++) hung[i]!.rotation.z = Math.sin(t * 1.7 + i * 2) * 0.09;
        crane.root.position.x = roll;
        blink(crane.eyes, t);
      },
      arrive: { sec: 1.9, run: (k) => { const e = easeInOut(clamp(k * 1.2, 0, 1)); roll = (1 - e) * 5.5; if (k > 0.8 && k < 0.85) sit.v = 2.5; } },
      depart: { sec: 2.2, run: (k) => { gaze.set(0, 0, 0); tip.v += Math.sin(k * 25) * 0.05; if (k < 0.03) { sit.v = 4; b.host.sound.play('honk', { pitch: 1.1 }); } } },
      result: () => JSON.parse(JSON.stringify(look)) as unknown,
    };
  },
};

/** A big wheel at the foot: the tower comes up out of itself. */
function winding(b: Bench, shot: Shot, level: number, up: (k: number) => void, there: () => void): StepDef {
  const g = new Group(), disc = new Group(), d = new Builder().ring(0.36, 0.06, PAL.coral, { seg: 26 }).tube(0.1, 0.1, 0.12, PAL.cream, { rot: [Q, 0, 0], seg: 14 }).ball(0.12, PAL.cream, { at: [0, 0.36, 0.16], seg: 12 }).tube(0.045, 0.045, 0.16, PAL.sun, { at: [0, 0.36, 0.07], rot: [Q, 0, 0], seg: 10 });
  for (let i = 0; i < 4; i++) d.box(0.07, 0.7, 0.06, 0.025, PAL.sun, { rot: [0, 0, (i * Math.PI) / 4] });
  disc.add(d.mesh());
  disc.position.set(0, 0.62, 0.72);
  g.add(disc);
  g.visible = false;
  b.table.add(g);
  return drive(b, {
    id: 'tower', icon: 'bn:tower', shot, sound: 'ratchet',
    enter: () => { g.visible = true; pop(b, g); },
    drives: () => [{
      mode: 'turn', on: disc, at: [0, 0, 0.1], r: 0.4, need: level > 2 ? 4 : 3,
      show: (pos, k) => { disc.rotation.z = -pos; up(k); },
      beat: (i) => { if (i % 2 === 0) b.sfx('lift', 0.6, 0.9 + i * 0.05); },
      end: (now) => { up(1); if (!now) there(); },
    }],
    exit: (now) => {
      if (now) g.visible = false;
      else b.tween(0.35, (k) => g.scale.setScalar(Math.max(0.01, 1 - k)), () => { g.visible = false; });
    },
  });
}

/** Pop, pop, pop: a row of coloured rivets along both arms, from the tip to the cabin and out again. */
function riveting(b: Bench, crane: Crane, shot: Shot, hit: () => void): StepDef {
  const N = 16, c = [PAL.sun, PAL.coral, PAL.mint, PAL.lilac], kind = (['flower', 'star', 'heart'] as const)[b.seed % 3]!, g = shapeBadge(kind, 0.09, 0.06, 24), base = new Builder().add(g, 0xffffff).ball(0.03, 0xffffff, { at: [0, 0, 0.03], seg: 6 }).build();
  // Not across the face: the row jumps over the cabin.
  const at = (t: number, out: Vector3): void => { const s = -(IN + LONG - 0.08) + t * 2 * (IN + LONG - 0.08); out.set(s, 0, Math.abs(s) < 0.52 ? 0.5 : 0.17); };
  const seam = row(base.geometry, N, (t, _i, o) => { at(t, o.position); if (Math.abs(o.position.x) < 0.52) { o.position.set(o.position.x, 0.27, 0.38); } }, (i) => c[i % c.length]!);
  (seam.mesh as InstancedMesh).castShadow = false;
  crane.jib.add(seam.mesh);
  let shown = 0;
  return line(b, {
    id: 'rivets', icon: 'bn:rivet', shot, on: crane.jib, out: [0, 0, 1], tool: KIT.gun, sound: 'pick', need: 9, path: at,
    cover: (a, z) => {
      seam.cover(a, z);
      const n = Math.floor((a + z) * N);
      if (n > shown) { shown = n; b.host.sound.play('pop', { gain: 0.5, pitch: 0.9 + (n % 5) * 0.09 }); hit(); }
    },
    update: (dt) => seam.update(dt),
    handle: (a, s, t) => { if (s.hands || a.press) a.pos.z += Math.max(0, Math.sin(t * 22)) * 0.05; },
    end: () => { seam.cover(1, 0); seam.now(); },
  });
}

/** One end hangs down. Blocks go into the basket on the other one until both are level. */
function balance(b: Bench, crane: Crane, shot: Shot, level: number, lean: (k: number) => void, level0: () => void): StepDef {
  const n = [3, 3, 4, 4, 5][level - 1]!, side = b.seed % 2 ? 1 : -1, tilt = 0.2, X = IN + LONG - 0.35, two = b.players === 2, colors = [PAL.coral, PAL.sun, PAL.mint, PAL.sky, PAL.lilac], hang = [new Group(), new Group()];
  const basket = (g: Group, x: number, fill?: (m: Builder) => void): void => {
    const m = new Builder().tube(0.02, 0.02, 0.4, 0x8f86ab, { at: [-0.3, -0.3, 0], rot: [0, 0, -0.35], seg: 6 }).tube(0.02, 0.02, 0.4, 0x8f86ab, { at: [0.3, -0.3, 0], rot: [0, 0, 0.35], seg: 6 }).box(0.95, 0.08, 0.5, 0.035, PAL.wood, { at: [0, -0.52, 0], seg: 2 }).box(0.95, 0.12, 0.05, 0.02, PAL.woodDark, { at: [0, -0.45, 0.24] });
    fill?.(m);
    g.add(m.mesh());
    g.position.set(x, 0, 0);
    g.visible = false;
    crane.jib.add(g);
  };
  // The heavy guest: a round, sleepy whale.
  basket(hang[0]!, side * X, (m) => m.ball(0.34, PAL.sky, { at: [0, -0.24, 0], scale: [1.25, 0.8, 0.85], seg: 16 }).ball(0.13, PAL.sky, { at: [-0.44, -0.12, 0], scale: [1, 0.6, 1.5], seg: 10 }).ball(0.26, PAL.cream, { at: [0.06, -0.33, 0.06], scale: [1.2, 0.6, 0.9], seg: 12 }).eye(0.045, [0.24, -0.2, 0.27]).tube(0.025, 0.04, 0.12, 0xd8f4ff, { at: [0.05, 0.08, 0], seg: 6 }));
  basket(hang[1]!, -side * X);
  const slot = (i: number): V3 => [((i % 3) - 1) * 0.29 + (i > 2 ? 0.145 : 0), -0.36 + (i > 2 ? 0.25 : 0), 0.02];
  let on = 0;
  const weigh = (): void => lean(-side * tilt * (1 - on / n));
  return fit(b, {
    id: 'weights', icon: 'bn:scales', shot, once: true, arrive: 1, sound: 'bonk',
    items: () => Array.from({ length: n }, (_, i) => model('w' + i, 0.19, [0, 0, 0], (m) => m.box(0.26, 0.25, 0.28, 0.05, colors[i]!, { seg: 2 }).add(shapeBadge((['heart', 'star', 'flower'] as const)[i % 3]!, 0.08, 0.04, 24), PAL.cream, { at: [0, 0, 0.145] }), { half: two ? (i % 2 ? 1 : 0) : undefined })),
    places: () => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, on: hang[1]!, at: slot(i), r: 0.18, half: two ? (i % 2 ? 1 : 0) : undefined })),
    enter: () => { on = 0; for (const g of hang) g.visible = true; weigh(); },
    put: (pl, id, now) => {
      const m = new Builder(), i = Number(id.slice(1)), at = slot(Number(pl.id.slice(1)));
      m.box(0.26, 0.25, 0.28, 0.05, colors[i % colors.length]!, { at, seg: 2 }).add(shapeBadge((['heart', 'star', 'flower'] as const)[i % 3]!, 0.08, 0.04, 24), PAL.cream, { at: [at[0], at[1], at[2] + 0.145] });
      hang[1]!.add(m.mesh());
      on++;
      weigh();
      if (!now && on === n) b.after(0.5, level0);
    },
    exit: (now) => {
      lean(0);
      const off = (): void => { for (const g of hang) g.visible = false; };
      if (now) off();
      else { b.sfx('whoosh', 0.6); b.tween(0.45, (k) => { for (const g of hang) g.scale.setScalar(Math.max(0.01, 1 - k)); }, off); }
    },
    update: () => { for (const g of hang) g.rotation.z = -crane.jib.rotation.z; },
  });
}

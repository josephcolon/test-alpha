/**
 * Snow shed: a heap of snow comes in, and a machine is in it. It gets new links whose pictures it
 * prints into the snow, lamps on wires, a tool that oil lifts with every stroke of the pump,
 * and a cord that has to be pulled until it coughs and wakes up.
 */
import { Group, Object3D, Vector3 } from 'three';
import { Spring, clamp, damp, easeInOut, easeOutBack } from '../../core/math.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, instances } from '../../render/toy.ts';
import { addIcon } from '../../ui/icons.ts';
import type { Bench } from '../bench.ts';
import { model } from '../items.ts';
import { KIT } from '../kit.ts';
import { shapeBadge } from '../shapes.ts';
import { Cables, cover, drive, fit, test, tint, wires, type DriveSpec } from '../steps/index.ts';
import type { Project, ProjectDef, Shot, StepDef, V3 } from '../types.ts';
import { Belt, Q, STEEL, blink, goPost, paintItems, pickJobs, pop, puff, wearing } from './machines/common.ts';
import { BELT_X, DARK, PRINTS, REACH, SNOW_PARTS, SNOW_TOOL, SNOW_TOOLS, buildSnow, lampAt, linkAt, printLink, printMesh, readSnow, showSnow, type Print, type SnowCat, type SnowTool } from './machines/snow.ts';

addIcon('bn:broom', '<path d="M40 6 28 30" stroke="#c4925f" stroke-width="7" stroke-linecap="round"/><path d="M18 26l20 10-8 22c-10-1-19-6-24-13z" fill="#ffc94d"/><circle cx="50" cy="44" r="6" fill="#7cc8ee"/><circle cx="54" cy="28" r="4" fill="#7cc8ee"/>');
addIcon('bn:links', '<rect x="5" y="18" width="54" height="28" rx="14" fill="none" stroke="#6f6888" stroke-width="9" stroke-dasharray="9 4"/><path d="M32 24l3 6 6 1-5 4 1 6-5-3-5 3 1-6-5-4 6-1z" fill="#ffc94d"/>');
addIcon('bn:wires', '<path d="M8 56c2-20 20-8 22-26" fill="none" stroke="#ff8a7a" stroke-width="7" stroke-linecap="round"/><circle cx="38" cy="20" r="14" fill="#ffe6a0"/><rect x="25" y="29" width="13" height="8" rx="3" transform="rotate(-30 32 33)" fill="#b4bccf"/><path d="M56 6l-3 3M60 22h-4M54 38l-3-3" stroke="#ffc94d" stroke-width="5" stroke-linecap="round"/>');
addIcon('bn:pump', '<rect x="22" y="24" width="22" height="34" rx="6" fill="#dfe3ee"/><rect x="26" y="38" width="14" height="16" rx="3" fill="#ffc94d"/><path d="M33 24V12M10 14l46-6" stroke="#ff8a7a" stroke-width="8" stroke-linecap="round"/>');
addIcon('bn:cord', '<circle cx="18" cy="32" r="13" fill="#7cc8ee"/><path d="M18 32h28" stroke="#fff6e4" stroke-width="5"/><path d="M48 20v24" stroke="#ff8a7a" stroke-width="10" stroke-linecap="round"/>');
addIcon('bn:blade', '<path d="M10 10c14 12 14 32 0 44h12c12-14 12-30 0-44z" fill="#ffa652"/><path d="M24 32h34" stroke="#6f6888" stroke-width="9" stroke-linecap="round"/>');
addIcon('snowcat', '<rect x="22" y="12" width="26" height="22" rx="6" fill="#ffc94d"/><rect x="28" y="17" width="13" height="10" rx="3" fill="#bfe8fb"/><rect x="10" y="30" width="44" height="12" rx="5" fill="#ff8a7a"/><rect x="12" y="42" width="40" height="15" rx="7.500" fill="#5b5470"/><circle cx="20" cy="49.500" r="4" fill="#fff6e4"/><circle cx="32" cy="49.500" r="4" fill="#fff6e4"/><circle cx="44" cy="49.500" r="4" fill="#fff6e4"/><path d="M4 28v28" stroke="#7cc8ee" stroke-width="6" stroke-linecap="round"/>');

const JOBS = ['dig', 'links', 'lamps', 'paint', 'tool', 'pump', 'cord', 'test'] as const;
type Job = (typeof JOBS)[number];
const p = new Vector3();
/** Down on the ground, and as high as the oil lifts it. */
const LOW = 0.12, HIGH = -0.5;

export const snowMachine: ProjectDef = {
  id: 'snow-machine',
  who: 'truck',
  room: 'snowshed',
  kind: 'snowcat',
  icon: 'snowcat',
  outside: 'snow',
  show: (c) => showSnow(c),
  build(b: Bench): Project {
    const L = b.level, two = b.players === 2, look = readSnow({ tool: null }), jobs = pickJobs<Job>(b, JOBS, ['dig', 'tool', 'test'], ['links', 'lamps', 'pump', 'cord', 'paint'], [2, 3, 3, 4, 4][L - 1]!);
    const has = (j: Job): boolean => jobs.includes(j), nPrints = [3, 3, 4, 4, 5][L - 1]!, nLamps = [2, 3, 3, 4, 4][L - 1]!;
    const first = b.vary('print', PRINTS, PRINTS.length), start = b.vary('snowhue', ['7cc8ee', 'ff8a7a', '8fdcb4', 'b99aee', 'ffc94d', 'ff9fc4'], SNOW_PARTS.length);
    SNOW_PARTS.forEach((id, i) => { look.coat[id] = [parseInt(start[i]!, 16), 'plain']; });
    look.prints = has('links') ? [] : Array.from({ length: nPrints }, (_, i) => first[i % 2]!);
    look.lamps = Array.from({ length: nLamps }, () => (has('lamps') ? DARK : 0xfff0b8));
    const cat = buildSnow(look, nPrints), stage = new Group(), steps: StepDef[] = [];
    stage.rotation.y = -Q;
    stage.add(cat.root);
    b.table.add(stage);
    const sit = new Spring(0, 130, 9), shake = new Spring(0, 60, 8);
    let run = 0, speed = 0, roll = 0, facing = 0, chug = 0;
    /** The two arms may be pumped by two children, each its own. */
    const lift = [has('pump') ? 0 : 1, has('pump') ? 0 : 1];
    const whole: Shot = { at: [0, 1.25, 0.3], yaw: 0, pitch: 0.12, w: 4.0, h: 2.5 }, low: Shot = { at: [0, 0.95, 0.6], yaw: 0, pitch: 0.12, w: 3.1, h: 1.9 };

    if (has('dig')) steps.push(digging(b, { ...whole, at: [0, 1.1, 0.5], w: 4.4, h: 2.9 }, () => { sit.v += 2; shake.v = 3; b.host.sound.play('honk', { gain: 0.6, pitch: 1.2 }); }));
    if (has('links')) steps.push(fit(b, {
      id: 'links', icon: 'bn:links', shot: low, all: true, sound: 'clink',
      items: () => first.slice(0, two ? 4 : L > 2 ? 4 : 3).map((k, i) => model('print:' + k, 0.23, [0, 0, 0], (m) => printMesh(m, k, 0.17), { half: two ? (i % 2 ? 1 : 0) : undefined, turn: [0, -Q + 0.3, 0] })),
      places: () => cat.prints.map((_, i) => {
        linkAt(printLink(i), 0, SPOT);
        return { id: 'l' + i, on: cat.root, at: [BELT_X + 0.3, SPOT.position.y, SPOT.position.z] as V3, r: 0.23 };
      }),
      enter: () => { cat.way = 0; },
      put: (pl, id, now) => {
        const i = Number(pl.id.slice(1)), k = id.slice(6) as Print;
        cat.setPrint(i, k);
        look.prints[i] = k;
        cat.roll();
        if (!now) { pop(b, cat.prints[i]!, 0.35); b.sfx('ratchet', 0.8, 0.9 + i * 0.08); sit.v -= 0.7; }
      },
      // Whole again: the belt runs once round.
      exit: (now) => { if (!now) { b.tween(1.5, () => { cat.way += 0.032; }); b.sfx('purr'); } },
    }));
    if (has('lamps')) {
      const colors = b.vary('lamp', ['ffd34d', 'ff9fc4', '8fe3c0', '9fd4ff', 'd2b4ff'], nLamps).map((h) => parseInt(h, 16)), board = new Group();
      // The board has the picture's own axes: x to the right along the roof.
      const lampSpots = Array.from({ length: nLamps }, (_, i) => { const a = lampAt(i, nLamps); return [-a[2], a[1] + 0.02, a[0] + 0.12] as V3; }), box = new Group();
      box.add(new Builder().box(1.0, 0.42, 0.34, 0.09, PAL.mint, { at: [0, 0.21, 0], seg: 2 }).box(0.8, 0.1, 0.36, 0.04, PAL.cream, { at: [0, 0.44, 0] }).ball(0.07, PAL.sun, { at: [-0.3, 0.2, 0.18], scale: [1, 1, 0.5], seg: 10 }).ball(0.07, PAL.coral, { at: [0.3, 0.2, 0.18], scale: [1, 1, 0.5], seg: 10 }).mesh());
      box.position.set(0.15, 0.62, 1.05);
      board.add(box);
      board.visible = false;
      b.table.add(board);
      steps.push(wires(b, {
        id: 'lamps', icon: 'bn:wires', shot: { at: [0.1, 1.5, 0.6], yaw: 0, pitch: 0.1, w: 3.3, h: 1.9 }, on: board,
        plugs: colors.map((color, i) => ({ color, from: [0.15 - 0.33 + (i / (nLamps - 1)) * 0.66, 1.1, 1.05] as V3, at: [-1.0 + (i / (nLamps - 1)) * 2.2, 0.98 + (i % 2) * 0.08, 1.2] as V3 })),
        lamps: lampSpots,
        enter: () => { board.visible = true; },
        light: (i, color, now) => {
          const l = cat.lamps[i];
          if (!l) return;
          l.wear({ hue: color ?? DARK });
          look.lamps[i] = color ?? DARK;
          if (!now && color !== null) { b.sfx('note', 0.8, 1 + i * 0.13); b.tween(0.4, (k) => l.mesh.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.5)); }
        },
        exit: (now) => {
          if (now) board.visible = false;
          else b.tween(0.4, (k) => { board.position.y = -k * k * 1.4; }, () => { board.visible = false; });
        },
      }));
    }
    if (has('paint')) {
      const { items } = paintItems(b);
      steps.push(tint(b, {
        id: 'paint', icon: 'bn:pots', shot: { ...whole, h: 2.35 }, items: () => items,
        parts: () => [
          { id: 'cabin', on: cat.body, at: [0.56, 1.4, -0.2], r: 0.42 },
          { id: 'body', on: cat.body, at: [0.7, 1.05, 0.4], r: 0.36 },
          { id: 'arms', on: cat.arms, at: [0.5, 0, REACH * 0.6], r: 0.26 },
        ],
        tint: (part, item, now) => {
          const q = cat.pieces[part as keyof SnowCat['pieces']];
          if (!q) return;
          q.wear(wearing(item));
          look.coat[part] = [q.hue, q.pat];
          if (!now) sit.v += 1.4;
        },
      }));
    }
    const tools = b.vary('snowtool', SNOW_TOOLS, L > 1 || two ? 4 : 3);
    steps.push(fit(b, {
      id: 'tool', icon: 'bn:blade', shot: { ...whole, at: [-0.35, 1.2, 0.3], w: 4.6 }, all: true,
      items: () => tools.map((id, i) => model('tool:' + id, SNOW_TOOL[id].size, SNOW_TOOL[id].mid, (k) => { SNOW_TOOL[id].still(k); SNOW_TOOL[id].spin?.(k); }, { turn: [0.25, -0.6, 0], half: two ? (i % 2 ? 1 : 0) : undefined })),
      // Two children, a tool for each: one in front, one behind.
      places: () => [
        { id: 'tool', on: cat.arms, at: [0.4, 0, REACH + 0.1], r: 0.42, half: two ? 0 : undefined },
        ...(two ? [{ id: 'back', on: cat.back, at: [-0.4, 0, 0.1] as V3, r: 0.42, half: 1 as const }] : []),
      ],
      put: (pl, id, now) => {
        const mine = pl.id === 'back' ? cat.back : cat.tool;
        if (pl.id === 'back') cat.setBack(look.back = id.slice(5) as SnowTool);
        else cat.setTool(look.tool = id.slice(5) as SnowTool);
        if (!now) { pop(b, mine, 0.45, pl.id === 'back' ? 0.95 : 1); b.sfx('clink'); sit.v += 2; }
      },
    }));
    if (has('pump')) steps.push(oil(b, cat, whole, L, lift, () => { sit.v += 1.2; }));
    if (has('cord')) steps.push(cord(b, whole, L, (last) => { shake.v += 5; if (last) { run = 1; b.sfx('purr'); } puff(b, cat.root, [0, 2.15, -0.7], last ? 0.16 : 0.1, 0xe9e4f5); }));

    // Outside, on the spot: soft snow with the prints of the chosen links in it.
    const ground = new Builder().box(8.6, 0.06, 2.9, 0.03, 0xf4f7ff, { at: [0, 0, 0.1] }).mesh(undefined, false);
    ground.visible = false;
    b.table.add(ground);
    let prints: Belt | null = null;
    const heap = new Builder().ball(0.4, PAL.white, { scale: [1, 0.7, 1.9], seg: 14 }).ball(0.26, PAL.white, { at: [-0.12, 0.1, 0.55], seg: 10 }).ball(0.24, PAL.white, { at: [-0.1, 0.12, -0.5], seg: 10 }).mesh();
    heap.visible = false;
    b.table.add(heap);
    let grown = 0, spray = 0;
    steps.push(test(b, {
      id: 'test', icon: 'bn:go', shot: { at: [-0.15, 1.2, 0.3], yaw: 0, pitch: 0.2, w: 5, h: 2.6 }, lever: goPost(b, [-2.2, 0, 1.05]), sec: 4.2, hop: () => stage, beat: (i) => { sit.v += 1.5; puff(b, cat.root, [0, 2.15, -0.7], 0.16); if (i) b.host.sound.play('honk', { gain: 0.5, pitch: 1 + i * 0.12 }); },
      start: () => {
        run = 1;
        lift[0] = lift[1] = 0.12;
        b.sfx('purr');
        b.host.sound.play('honk', { gain: 0.8 });
        ground.visible = true;
        b.tween(0.4, (k) => ground.scale.set(easeInOut(k), 1, 1));
        // What the links look like is what they leave behind: only now is it known.
        prints = new Belt(b, (k) => { const set = look.prints.length ? look.prints : (['star'] as Print[]); for (let i = 0; i < 2; i++) k.add(shapeBadge(set[i % set.length]!, 0.21, 0.03, 30), 0xa9c4f2, { at: [i * 0.62 - 0.31, 0.035, 0], rot: [-Q, 0, 0], scale: [1, 1.7, 1] }); }, 7, 4, 0, (x) => (x < 0.75 ? 0 : 1), 0);
        prints.mesh.visible = true;
        prints.mesh.position.set(0, 0.02, 0.95);
      },
      run: (time, dt, push) => {
        speed = Math.min(1, time * 0.7) * (1.2 + push * 1.5);
        prints?.update(speed * dt);
        grown = Math.min(1, grown + speed * dt * 0.12);
        spray -= dt * (1 + push * 2);
        cat.root.updateMatrixWorld(true);
        cat.tool.getWorldPosition(p);
        if (look.tool === 'ball') { const k = 1 + grown * 0.75; cat.spin.scale.setScalar(k); cat.spin.position.set(0, (k - 1) * 0.3, (k - 1) * 0.35); }
        if (look.tool === 'blade') { heap.visible = true; heap.position.set(p.x - 0.62, 0.12, p.z); heap.scale.setScalar(0.35 + grown * 0.9); }
        if (spray < 0) {
          spray = 0.09;
          const up = look.tool === 'blower' ? 1.05 : look.tool === 'broom' ? 0.1 : -0.15;
          b.fx.dot(p.set(p.x - (look.tool === 'blower' ? 0.3 : 0.45), p.y + up, p.z + (look.tool === 'blower' ? 0 : 0.3)), { n: look.tool === 'blower' ? 4 : 2, color: look.tool === 'broom' ? [0xffffff, 0xffd9e8, 0xd8f4ff] : 0xffffff, size: 0.075, out: 0.7, up: look.tool === 'blower' ? 1.9 : 1, fall: 0.9, life: 1, spread: 0.18 });
        }
        if (time % 0.6 < dt) b.sfx('purr', 0.25, 0.8 + push * 0.2);
      },
      cheer: () => { b.host.sound.play('honk', { gain: 0.5, pitch: 0.95 + (Math.floor(b.time * 3) % 4) * 0.1 }); sit.v += 3; b.fx.dot(p.set(-0.2, 2.6, 0.6), { n: 14, color: [0xffffff, 0xe3ecff], size: 0.06, out: 1.5, up: 0.7, fall: 0.35, life: 1.6, spread: 0.9 }); },
    }));

    return {
      steps,
      update(dt) {
        const t = b.time, id = b.phase === 'work' ? (steps[b.index]?.id ?? '') : 'test';
        facing = damp(facing, b.phase !== 'arrive' && ['tool', 'test'].includes(id) ? 0.55 : 0, 3, dt);
        stage.rotation.y = -Q + facing;
        if (b.phase !== 'work') speed *= Math.exp(-1.5 * dt);
        cat.way += speed * dt;
        cat.roll();
        const q = clamp(sit.step(0, dt), -1, 1), s = clamp(shake.step(0, dt), -1, 1);
        cat.body.position.y = q * 0.05 + (run + Math.abs(s) * 3) * 0.006 * Math.sin(t * 34) * (b.reduced ? 0.2 : 1);
        cat.body.scale.set(1 - q * 0.03, 1 + q * 0.05, 1 - q * 0.03);
        cat.body.rotation.z = s * 0.04 * Math.sin(t * 22);
        cat.arms.rotation.x = damp(cat.arms.rotation.x, LOW + (HIGH - LOW) * ((lift[0]! + lift[1]!) / 2), 9, dt);
        cat.arms.rotation.z = damp(cat.arms.rotation.z, (lift[1]! - lift[0]!) * 0.3, 9, dt);
        cat.spin.rotation.x += speed * dt * (look.tool === 'ball' ? 1.6 : 4);
        cat.backSpin.rotation.x -= speed * dt * 3;
        blink(cat.eyes, t);
        chug -= dt;
        if (run && chug < 0) { chug = 0.6; puff(b, cat.root, [0, 2.15, -0.7], 0.08); }
        cat.root.position.z = roll;
      },
      arrive: { sec: 2, run: (k) => { const e = easeInOut(clamp(k * 1.15, 0, 1)); roll = -(1 - e) * 5.4; heapAt(b, roll); if (k > 0.85 && k < 0.9) sit.v = 2; } },
      depart: {
        sec: 2.6,
        run: (k) => {
          const e = clamp((k - 0.12) / 0.88, 0, 1);
          roll = 7.5 * e * e;
          speed = 4 * e;
          ground.position.y = -0.7 * clamp(k * 2, 0, 1);
          heap.visible = false;
          if (prints) prints.mesh.position.y = ground.position.y;
          if (k < 0.02) b.host.sound.play('honk');
        },
      },
      result: () => ({ ...(JSON.parse(JSON.stringify(look)) as object), lamps: look.lamps.map((h) => (h === DARK ? 0xfff0b8 : h)) }),
    };
  },
};
const SPOT = new Object3D();

/** The snow that lies on the machine comes in with it. */
const heapAt = (b: Bench, roll: number): void => { const g = b.table.getObjectByName('snowheap'); if (g) g.position.x = -roll; };
/** Brushed away with the hand: every lump slides down and is gone, and eyes look out. */
function digging(b: Bench, shot: Shot, free: () => void): StepDef {
  const NX = 6, NY = 4, n = NX * NY, g = new Group(), lump = new Builder().ball(0.42, PAL.white, { seg: 12 }).ball(0.2, 0xeaf1ff, { at: [0.24, -0.16, 0.2], seg: 8 }), m = instances(lump.build(), n), o = new Object3D();
  const at: V3[] = [], gone = new Float32Array(n);
  g.name = 'snowheap';
  m.count = n;
  m.frustumCulled = false;
  g.add(m);
  b.table.add(g);
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / NX), x = -1.35 + ((i % NX) / (NX - 1)) * 2.7;
    // A rounded heap: narrower on top.
    at.push([x * (1 - row * 0.13) + (row % 2) * 0.2 - 0.1 + (b.rng.next() - 0.5) * 0.18, 0.3 + row * 0.53 + (b.rng.next() - 0.5) * 0.2 - Math.abs(x) * row * 0.07, 0.92 - row * 0.1 + b.rng.next() * 0.16]);
  }
  const put = (i: number): void => {
    const k = gone[i]!, a = at[i]!, e = easeInOut(k);
    o.position.set(a[0] + ((i * 5) % 3 - 1) * 0.2 * e, Math.max(0.05, a[1] - e * (a[1] + 0.1)), a[2] + e * 0.55);
    o.rotation.set(i, i * 2, e);
    const s = (0.88 + ((i * 7) % 5) * 0.11) * (1 - e * e);
    o.scale.set(s * 1.1, s * (1 - e * 0.4), s * 0.9);
    if (s < 0.01) o.scale.setScalar(0.0001);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  };
  for (let i = 0; i < n; i++) put(i);
  return cover(b, {
    id: 'dig', icon: 'bn:broom', shot, on: g, r: 0.36, out: [0, 0, 1], tool: KIT.brush, sound: 'scrub',
    cells: () => at.map((a) => [a[0], a[1], a[2] + 0.35] as V3),
    show: (i, k) => { if (gone[i] !== k) { gone[i] = k; put(i); m.instanceMatrix.needsUpdate = true; } },
    hit: (_i, w) => b.fx.dot(w, { n: 6, color: [0xffffff, 0xe3ecff], size: 0.07, out: 0.8, up: 0.6, fall: 0.6, life: 0.9, spread: 0.2 }),
    exit: (now) => { g.visible = false; if (!now) free(); },
  });
}

/** Every stroke of the lever pushes coloured oil through the hose, and the tool goes up a bit. Two children lift one side each. */
function oil(b: Bench, cat: SnowCat, shot: Shot, level: number, lift: number[], stroke: () => void): StepDef {
  const two = b.players === 2, need = two ? 4 : 5 + (level > 3 ? 1 : 0), color = [0xffb84d, 0xff8fb8, 0x6fd8b0][b.seed % 3]!, group = new Group(), hose = new Cables(two ? [color, color] : [color], 0.045);
  const stands = (two ? [-1.55, 1.75] : [1.75]).map((x) => {
    const g = new Group(), lever = new Group(), oilIn = new Builder().tube(0.13, 0.13, 0.62, color, { at: [0, 0.31, 0], seg: 16 }).mesh(undefined, false);
    g.position.set(x, 0, 1.15);
    g.add(new Builder().box(0.62, 0.14, 0.5, 0.06, 0x8f86ab, { at: [0, 0.07, 0], seg: 2 }).tube(0.19, 0.19, 0.07, PAL.cream, { at: [0, 0.17, 0], seg: 18 }).tube(0.19, 0.19, 0.07, PAL.cream, { at: [0, 0.88, 0], seg: 18 })
      .box(0.045, 0.66, 0.045, 0.015, PAL.cream, { at: [-0.16, 0.52, 0.08] }).box(0.045, 0.66, 0.045, 0.015, PAL.cream, { at: [0.16, 0.52, 0.08] }).box(0.3, 0.66, 0.03, 0.01, 0xe4f6ff, { at: [0, 0.52, -0.15] }).box(0.09, 0.34, 0.09, 0.03, STEEL, { at: [0, 1.05, 0] }).mesh(), oilIn, lever);
    oilIn.position.y = 0.2;
    lever.position.set(0, 1.2, 0);
    lever.add(new Builder().box(1.05, 0.1, 0.1, 0.04, PAL.coral, { at: [0.12, 0, 0], seg: 2 }).ball(0.13, PAL.cream, { at: [0.62, 0, 0], seg: 12 }).ball(0.09, STEEL, { seg: 10 }).mesh());
    group.add(g);
    return { x, lever, oilIn };
  });
  group.add(hose.mesh);
  group.visible = false;
  b.table.add(group);
  const end = new Vector3();
  const spec = (i: number): DriveSpec => {
    const s = stands[i]!;
    return {
      mode: 'rock', on: s.lever.parent!, at: [0.62, 1.2, 0], r: 0.34, need, half: two ? (i as 0 | 1) : undefined,
      show: (pos, k) => {
        s.lever.rotation.z = -pos * 0.45;
        s.oilIn.scale.y = Math.max(0.05, 1 - k * 0.95 + pos * 0.05);
        if (two) lift[i] = k;
        else lift[0] = lift[1] = k;
      },
      beat: (n) => { stroke(); b.sfx('squish', 0.8, 0.7 + n * 0.08); },
      end: (now) => { if (!now) b.sfx('seat'); },
    };
  };
  return drive(b, {
    id: 'pump', icon: 'bn:pump', shot: { ...shot, at: [0.05, 1.05, 0.5], w: 4.6 }, sound: 'pumpDown',
    enter: () => { group.visible = true; pop(b, group); },
    drives: () => stands.map((_, i) => spec(i)),
    update: () => {
      cat.arms.updateWorldMatrix(true, false);
      stands.forEach((s, i) => {
        end.set(two && i === 0 ? 0.55 : 0.5, 0.05, 0.25);
        cat.arms.localToWorld(end);
        b.table.worldToLocal(end);
        hose.set(i, s.x, 0.2, 1.2, end.x, end.y, end.z + 0.08, 0.12);
      });
    },
    exit: (now) => {
      lift[0] = lift[1] = 1;
      if (now) group.visible = false;
      else b.tween(0.4, (k) => group.scale.setScalar(Math.max(0.01, 1 - k)), () => { group.visible = false; });
    },
  });
}

/** Pull, let go, cough. Pull again. And then it runs. */
function cord(b: Bench, shot: Shot, level: number, cough: (last: boolean) => void): StepDef {
  const need = level > 2 ? 4 : 3, g = new Group(), rope = new Cables([0xfff1cf], 0.03), grip = new Builder().box(0.13, 0.46, 0.15, 0.06, PAL.coral, { seg: 2 }).ball(0.09, PAL.sun, { at: [-0.06, 0, 0], seg: 10 }).mesh();
  g.position.set(0.72, 1.12, 0.98);
  g.add(new Builder().tube(0.24, 0.24, 0.1, PAL.sky, { rot: [Q, 0, 0], seg: 20 }).tube(0.17, 0.17, 0.12, PAL.cream, { rot: [Q, 0, 0], seg: 18 }).ball(0.07, PAL.coral, { at: [0, 0, 0.07], seg: 10 }).mesh(), rope.mesh, grip);
  g.visible = false;
  b.table.add(g);
  const LONG = 1.05, X0 = 0.36;
  return drive(b, {
    id: 'cord', icon: 'bn:cord', shot: { ...shot, at: [0.35, 1.15, 0.5], w: 4.2 }, sound: 'whirr',
    enter: () => { g.visible = true; b.tween(0.4, (k) => g.scale.setScalar(Math.max(0.01, easeOutBack(k)))); },
    drives: () => [{
      mode: 'pull', on: g, at: [X0 + 0.05, 0, 0.1], r: LONG, need, dir: [1, 0, 0],
      show: (pos) => { grip.position.set(X0 + pos * LONG, 0, 0.1); rope.set(0, 0.05, 0, 0.09, X0 + pos * LONG, 0, 0.1, 0.05 * (1 - pos)); },
      beat: (i) => { cough(i >= need); b.sfx('purr', 0.7, 0.5 + i * 0.12); },
    }],
    exit: (now) => {
      if (now) { g.visible = false; cough(true); }
      else b.tween(0.35, (k) => g.scale.setScalar(Math.max(0.01, 1 - k)), () => { g.visible = false; });
    },
  });
}

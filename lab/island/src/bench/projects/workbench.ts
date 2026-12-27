/**
 * The free bench: first a thing is chosen, and it stands there whole and turns. Then it falls into its
 * parts, wood is sawn, parts go together, they are nailed or screwed or glued, and out of a box of
 * odd parts anything goes anywhere. In the end it does what such a thing does.
 */
import { Group, Vector3, type Mesh } from 'three';
import { Spring, clamp, damp, easeInOut } from '../../core/math.ts';
import { PAL } from '../../render/palette.ts';
import { Builder } from '../../render/toy.ts';
import { addIcon } from '../../ui/icons.ts';
import type { Bench } from '../bench.ts';
import { HUES, hexOf, model, pot } from '../items.ts';
import { KIT } from '../kit.ts';
import { fit, hammer, line, pick, row, saw, screw, screwMesh, test, tint } from '../steps/index.ts';
import type { Project, ProjectDef, Shot, StepDef, V3 } from '../types.ts';
import { Belt, goPost, paintItems, pickJobs, pop, puff, wearing } from './machines/common.ts';
import { ODD, ODDS, PLANS, THINGS, buildThing, readThing, showThing, type Built, type Odd, type Thing, type WorkLook } from './machines/things.ts';

addIcon('bn:idea', '<path d="M32 6a19 19 0 0 0-10 35v7h20v-7A19 19 0 0 0 32 6z" fill="#ffe6a0"/><rect x="23" y="50" width="18" height="8" rx="4" fill="#b4bccf"/>');
addIcon('bn:saw', '<path d="M4 22h42v10l-42 14z" fill="#dfe3ee"/><path d="M4 46l5 5 4-8 5 5 4-8 5 5 4-7 5 4 4-7 6 2V32z" fill="#b4bccf"/><rect x="44" y="16" width="16" height="24" rx="7" fill="#ff8a7a"/>');
addIcon('bn:parts', '<rect x="6" y="30" width="24" height="24" rx="5" fill="#7cc8ee"/><path d="M34 28 47 8l13 20z" fill="#ff8a7a"/><circle cx="46" cy="44" r="11" fill="#ffc94d"/>');
addIcon('bn:nail', '<path d="M36 26v30" stroke="#b4bccf" stroke-width="6" stroke-linecap="round"/><rect x="26" y="22" width="20" height="7" rx="3" fill="#b4bccf"/><rect x="6" y="6" width="26" height="14" rx="5" fill="#ff8a7a"/><path d="M19 18v16" stroke="#e0b583" stroke-width="6" stroke-linecap="round"/>');
addIcon('bn:odds', '<path d="M8 34h48v18a6 6 0 0 1-6 6H14a6 6 0 0 1-6-6z" fill="#dcae7c"/><circle cx="18" cy="24" r="10" fill="#b99aee"/><path d="M34 30l6-20 9 18z" fill="#8fdcb4"/><circle cx="50" cy="26" r="7" fill="#ff9fc4"/>');
addIcon('workbench', '<rect x="4" y="28" width="56" height="10" rx="4" fill="#dcae7c"/><rect x="10" y="38" width="8" height="20" rx="3" fill="#c4925f"/><rect x="46" y="38" width="8" height="20" rx="3" fill="#c4925f"/><rect x="24" y="8" width="18" height="18" rx="5" fill="#8fdcb4"/><circle cx="30" cy="16" r="2.500" fill="#4a4060"/><circle cx="37" cy="16" r="2.500" fill="#4a4060"/><rect x="8" y="14" width="10" height="13" rx="3" fill="#ff8a7a"/>');

const JOBS = ['idea', 'cut', 'parts', 'join', 'paint', 'odds', 'try'] as const;
type Job = (typeof JOBS)[number];
const p = new Vector3();
const PLATE = 0.16;

export const workbench: ProjectDef = {
  id: 'workbench',
  who: 'truck',
  room: 'den',
  kind: 'thing',
  icon: 'workbench',
  show: (c) => showThing(c),
  build(b: Bench): Project {
    const L = b.level, two = b.players === 2, offers = b.vary('thing', THINGS, L > 1 ? 4 : 3);
    const jobs = pickJobs<Job>(b, JOBS, ['idea', 'parts', 'odds', 'try'], ['cut', 'join', 'paint'], L >= 4 ? 3 : L >= 2 ? 2 : 1), has = (j: Job): boolean => jobs.includes(j);
    const stage = new Group(), plate = new Builder().tube(1.15, 1.2, PLATE, PAL.cream, { at: [0, PLATE / 2, 0], seg: 36 }).ring(1.12, 0.045, PAL.sun, { at: [0, PLATE - 0.02, 0], rot: [Math.PI / 2, 0, 0], seg: 40 }).mesh();
    b.table.add(stage, plate);
    let look: WorkLook = { ...readThing({ thing: offers[0], odds: {} }), odds: {} }, cur: Built | null = null;
    const steps: StepDef[] = [], hop = new Spring(0, 130, 9), rock = new Spring(0, 60, 5);
    let spin = 0, jump = 0, vy = 0, roll = 0, speed = 0, trying = false, fun = 0, showy = 0;
    // Tall things need more room than long ones: this picture is changed when another thing is chosen.
    const near = { at: [0, 1.12, 0.2], yaw: 0, pitch: 0.12, w: 3.2, h: 2.1 } satisfies Shot;
    /** Another thing on the plate. Its parts keep nothing of the last one. */
    /** Two children: one says what it will be, the other in which colour. */
    let hue: number | null = null;
    const dye = (): void => cur?.panels.forEach((q, i) => { if (hue !== null && i % 2 === 0) { q.wear({ hue }); look.coat[plan().panels[i]!.id] = [q.hue, q.pat]; } });
    const make = (t: Thing): void => {
      if (cur) { stage.remove(cur.root); cur.root.traverse((o) => { const m = o as Mesh; if (m.geometry && !m.userData.shared) m.geometry.dispose(); }); }
      look = { ...readThing({ thing: t, odds: {} }), odds: {} };
      cur = buildThing(look);
      stage.add(cur.root);
      stage.rotation.y = PLANS[t].turn;
      const tall = t === 'robot' || t === 'birdhouse';
      near.at[1] = tall ? 1.18 : 0.88;
      near.h = tall ? 2.15 : 1.6;
      near.w = tall ? 3 : 2.7;
      dye();
    };
    const plan = (): (typeof PLANS)[Thing] => PLANS[look.thing];
    const bare = (off: boolean): void => {
      if (!cur) return;
      for (const q of cur.panels) q.mesh.visible = !off;
      if (cur.trim) cur.trim.visible = !off;
    };

    steps.push(pick(b, {
      id: 'idea', icon: 'bn:idea', shot: near, on: b.table, at: [0, 1.0, 0.3], r: 0.7,
      items: () => [...offers.slice(0, two ? 3 : 4).map((t) => model('thing:' + t, 1.1, [0, 0.95, 0], (k) => { for (const q of PLANS[t].panels) q.draw(k, q.hue, 'plain', PAL.cream); PLANS[t].trim?.(k); }, { turn: [0.15, PLANS[t].turn, 0], half: two ? 0 : undefined })), ...(two ? b.varyHues('ideahue', HUES, 3).map((h) => pot(h, { half: 1 })) : [])],
      show: (id, now) => {
        if (id.startsWith('hue:')) hue = hexOf(id.slice(4));
        if (id.startsWith('thing:') || !cur) make(id.startsWith('thing:') ? (id.slice(6) as Thing) : offers[0]!);
        else dye();
        showy = 1;
        if (!now) { pop(b, stage, 0.5); hop.v = 2; b.sfx('seat'); }
      },
      exit: (now) => {
        showy = 0;
        if (!cur) make(offers[0]!);
        if (now) return;
        // It comes apart: every part hops off by itself.
        cur!.panels.forEach((q, i) => {
          const a = 1 + i * 2.1;
          b.tween(0.55, (k) => { q.mesh.position.set(Math.cos(a) * k * 1.6, Math.sin(k * Math.PI) * 0.7, Math.sin(a) * k * 0.6); q.mesh.scale.setScalar(Math.max(0.01, 1 - k * k)); }, () => { q.mesh.visible = false; q.mesh.position.set(0, 0, 0); q.mesh.scale.setScalar(1); });
        });
        if (cur!.trim) cur!.trim.visible = false;
        b.sfx('whoosh');
      },
    }));
    if (has('cut')) steps.push(sawing(b, L));
    steps.push(fit(b, {
      id: 'parts', icon: 'bn:parts', shot: near, once: true, arrive: 1, sound: 'bonk',
      items: () => plan().panels.map((q, i) => model('part:' + q.id, 0.72, q.at.map((x, k) => (k === 0 ? 0 : k === 2 ? (look.thing === 'wagon' && i === 2 ? 1 : 0) : x)) as unknown as V3, (k) => q.draw(k, cur?.panels[i]?.hue ?? q.hue, 'plain', PAL.cream), { turn: [0.15, plan().turn, 0], half: two ? (i % 2 ? 1 : 0) : undefined })),
      places: () => plan().panels.map((q, i) => ({ id: q.id, on: stage, at: q.at, r: q.r, half: two ? (i % 2 ? 1 : 0) : undefined, takes: (x: string) => x === 'part:' + q.id })),
      enter: () => bare(true),
      put: (pl, _id, now) => {
        const i = plan().panels.findIndex((q) => q.id === pl.id), q = cur?.panels[i];
        if (!q || !cur) return;
        q.mesh.visible = true;
        if (cur.trim && cur.panels.every((x) => x.mesh.visible)) { cur.trim.visible = true; if (!now) b.after(0.1, () => { b.sfx('tada', 0.4, 1.3); }); }
        if (!now) { hop.v -= 3; b.tween(0.35, (k) => { const s = 1 + Math.sin(k * 9) * (1 - k) * 0.12; q.mesh.scale.set(s, 2 - s, s); }); }
      },
      exit: () => bare(false),
    }));
    if (has('join')) steps.push(joining(b, stage, near, plan, () => { hop.v -= 0.8; }));
    if (has('paint')) {
      const { items } = paintItems(b);
      steps.push(tint(b, {
        id: 'paint', icon: 'bn:pots', shot: near, items: () => items,
        parts: () => plan().panels.map((q) => ({ id: q.id, on: stage, at: q.at, r: q.r })),
        tint: (part, item, now) => {
          const i = plan().panels.findIndex((q) => q.id === part), q = cur?.panels[i];
          if (!q) return;
          q.wear(wearing(item));
          look.coat[part] = [q.hue, q.pat];
          if (!now) hop.v += 1.5;
        },
      }));
    }
    const odds = b.vary('odd', ODDS, two ? 6 : L > 2 ? 7 : L > 1 ? 6 : 5);
    steps.push(fit(b, {
      id: 'odds', icon: 'bn:odds', shot: near,
      items: () => odds.map((k, i) => model('odd:' + k, 0.27, [0, 0.2, 0], ODD[k], { turn: [0.3, -0.3, 0], half: two ? (i % 2 ? 1 : 0) : undefined })),
      places: () => plan().slots.map((s, i) => ({ id: 's' + i, on: stage, at: s.at, r: 0.26 })),
      put: (pl, id, now) => {
        const i = Number(pl.id.slice(1)), k = id.slice(4) as Odd;
        cur?.setOdd(i, k);
        look.odds[i] = k;
        if (now || !cur) return;
        pop(b, cur.odds[i]!, 0.45);
        sing(b, k);
        hop.v += 1.5;
      },
    }));

    // What it does in the end depends on what it is.
    const bird = new Builder().ball(0.15, PAL.sky, { scale: [0.9, 0.9, 1.1], seg: 12 }).ball(0.1, PAL.cream, { at: [0, -0.04, 0.07], seg: 10 }).cone(0.035, 0.08, PAL.sun, { at: [0, 0.02, 0.19], rot: [Math.PI / 2, 0, 0], seg: 8 }).ball(0.07, PAL.coral, { at: [0.14, 0.03, -0.02], scale: [0.35, 0.8, 1.3], seg: 8 }).ball(0.07, PAL.coral, { at: [-0.14, 0.03, -0.02], scale: [0.35, 0.8, 1.3], seg: 8 }).eye(0.03, [-0.06, 0.06, 0.13]).eye(0.03, [0.06, 0.06, 0.13]).mesh(undefined, false);
    bird.visible = false;
    b.table.add(bird);
    const pool = new Builder().ring(1.35, 0.16, PAL.pink, { at: [0, 0.14, 0], rot: [Math.PI / 2, 0, 0], seg: 40 }).tube(1.33, 1.33, 0.05, 0x7ad2ef, { at: [0, 0.18, 0], seg: 40, pat: 'waves', color2: 0x9be2f7 }).mesh();
    pool.visible = false;
    b.table.add(pool);
    let road: Belt | null = null;
    const moves = (): boolean => look.thing === 'wagon' || look.thing === 'kart';
    const lever = goPost(b, [1.85, 0, 0.9]);
    steps.push(test(b, {
      id: 'try', icon: 'bn:go', shot: { at: [0, 1.25, 0.2], yaw: 0, pitch: 0.16, w: 4.1, h: 2.5 }, lever, sec: 4, hop: () => stage,
      start: () => {
        trying = true;
        b.sfx('tada', 0.6);
        hop.v = 4;
        if (moves()) {
          road = new Belt(b, (k) => k.box(0.42, 0.04, 0.14, 0.02, PAL.cream), 9, 3.4, 0, () => 1, 0);
          road.mesh.visible = true;
          road.mesh.position.set(0, 0.02, 1.05);
          b.tween(0.4, (k) => { plate.scale.setScalar(Math.max(0.01, 1 - k)); });
          if (b.friend && cur) { const seat = new Group(); seat.position.set(0, look.thing === 'wagon' ? 0.55 : 0.68, look.thing === 'wagon' ? -0.1 : -0.36); cur.root.add(seat); b.friend.seat = seat; }
        } else if (look.thing === 'boat') {
          pool.visible = true;
          b.tween(0.5, (k) => { const e = Math.max(0.01, easeInOut(k)); pool.scale.set(e, e, e); plate.scale.setScalar(Math.max(0.01, 1 - k)); });
          b.sfx('drip');
        } else if (look.thing === 'birdhouse') {
          bird.visible = true;
          fun = 0;
          b.sfx('note', 0.8, 1.5);
        }
      },
      run: (time, dt, push) => {
        speed = Math.min(1, time * 0.8) * (1.3 + push * 1.7);
        road?.update(-speed * dt * (Math.cos(stage.rotation.y) < 0 ? -1 : 1));
        fun += dt * (0.8 + push);
        if (moves() && time % 0.5 < dt) { puff(b, stage, [0, 0.35, -1.0], 0.08); b.sfx('purr', 0.2, 1 + push * 0.2); }
      },
      cheer: () => {
        const all = Object.values(look.odds), k = all.length ? all[Math.floor(b.time * 2.3) % all.length]! : 'bell';
        sing(b, k);
        if (look.thing === 'boat') { rock.v += 3; b.fx.dot(p.set(0.9, 0.35, 0.8), { n: 10, color: [0xffffff, 0xbfeaff], size: 0.06, out: 1, up: 1.8, fall: 1.1, life: 0.8, spread: 0.3 }); b.sfx('drip'); }
        else if (jump <= 0.01) { vy = 3.4; if (look.thing === 'robot') rock.v += 2.5; }
        fun += 0.35;
      },
    }));

    return {
      steps,
      update(dt) {
        const t = b.time, q = clamp(hop.step(0, dt), -1, 1), r = clamp(rock.step(0, dt), -1, 1);
        if (b.phase !== 'work') speed *= Math.exp(-1.2 * dt);
        vy -= 12 * dt;
        jump += vy * dt;
        if (jump < 0) { if (vy < -2) { hop.v -= 4; b.sfx('seat', 0.6); } jump = 0; vy = 0; }
        spin = damp(spin, showy, 4, dt);
        stage.rotation.y = damp(stage.rotation.y, plan().turn + Math.sin(t * 0.9) * 0.55 * spin, 7, dt);
        const afloat = trying && look.thing === 'boat';
        stage.position.set(roll, (trying && moves() ? 0.02 : afloat ? 0.0 + Math.sin(t * 2.1) * 0.04 : PLATE) + jump, 0);
        if (cur) {
          const dance = trying && look.thing === 'robot' ? 1 : 0;
          cur.root.scale.set(1 - q * 0.05, 1 + q * 0.07, 1 - q * 0.05);
          cur.root.rotation.set(afloat ? Math.sin(t * 1.7) * 0.05 : speed * 0.012 * Math.sin(t * 17), dance * Math.sin(fun * 3.1) * 0.7, dance * Math.sin(fun * 6.2) * 0.1 + r * 0.25 + (afloat ? Math.sin(t * 1.3) * 0.05 : 0));
          for (const [k, id] of Object.entries(look.odds)) wriggle(cur.odds[Number(k)]?.children[0], id, t, trying ? 1 + speed : 0.25);
        }
        if (bird.visible) {
          // Out of the door, once round the house, and in again.
          const k = (fun * 0.32) % 1, a = k * Math.PI * 2, out = clamp(Math.sin(k * Math.PI) * 3, 0, 1);
          bird.position.set(Math.sin(a) * 1.35 * out, 1.2 + Math.sin(k * Math.PI) * 0.7 + Math.sin(t * 9) * 0.05 * out, 0.42 + out * (0.55 + Math.cos(a) * 0.25));
          bird.rotation.set(0, Math.cos(a) * 1.2 * out, Math.sin(t * 20) * 0.12 * out);
          bird.scale.setScalar(1.15);
        }
      },
      arrive: { sec: 1.2, run: (k) => { plate.scale.setScalar(Math.max(0.01, easeInOut(Math.min(1, k * 1.2)))); } },
      depart: {
        sec: 2.3,
        run: (k) => {
          const e = clamp((k - 0.15) / 0.85, 0, 1);
          if (moves()) { roll = 6.5 * e * e * (Math.sin(stage.rotation.y) < 0 ? -1 : 1); speed = 2 + e * 3; }
          else if (k < 0.03) vy = 3.6;
        },
      },
      result: () => JSON.parse(JSON.stringify(look)) as unknown,
    };
  },
};

/** Every odd part has a voice. */
function sing(b: Bench, k: Odd): void {
  if (k === 'horn') b.host.sound.play('honk', { gain: 0.6, pitch: 1.2 });
  else if (k === 'bell' || k === 'star') b.sfx('note', 0.9, 1.5);
  else if (k === 'spring') b.sfx('squish', 1, 1.5);
  else if (k === 'propeller' || k === 'gear') b.sfx('ratchet', 1, 1.3);
  else b.host.sound.play('pop', { gain: 0.6, pitch: 1.2 });
}
/** And its own way to move. */
function wriggle(o: { rotation: { x: number; y: number; z: number }; scale: { y: number } } | undefined, k: Odd, t: number, much: number): void {
  if (!o) return;
  if (k === 'propeller' || k === 'gear') o.rotation.y = t * (1 + much * 3);
  else if (k === 'spring') o.scale.y = 1 + Math.sin(t * 9) * 0.12 * much;
  else if (k === 'wing') o.rotation.z = Math.sin(t * 7) * 0.22 * much;
  else if (k === 'eye') { o.rotation.x = Math.sin(t * 1.3) * 0.3; o.rotation.z = Math.cos(t * 1.7) * 0.3; }
  else if (k === 'bell') o.rotation.x = Math.sin(t * 8) * 0.18 * much;
  else o.rotation.z = Math.sin(t * 3) * 0.07 * much;
}

/** A long board on two trestles; every cut goes down with the saw and a piece drops off. */
function sawing(b: Bench, level: number): StepDef {
  const n = b.players === 2 ? 2 : level > 2 ? 3 : 2, g = new Group(), LONG = 2.7, part = LONG / (n + 1), hues = [0xe6ba86, 0xd9a468, 0xe0b07a, 0xd39c62];
  g.position.set(0, 0, 1.3);
  g.visible = false;
  const stand = new Builder();
  for (let i = 0; i <= n; i++) { const x = -LONG / 2 + part * (i + 0.5); stand.box(0.12, 0.75, 0.5, 0.04, PAL.woodDark, { at: [x, 0.38, 0], seg: 1 }).box(0.42, 0.09, 0.55, 0.03, PAL.coral, { at: [x, 0.78, 0], seg: 2 }); }
  g.add(stand.mesh());
  const boards = Array.from({ length: n + 1 }, (_, i) => {
    const m = new Builder().box(part - 0.012, 0.5, 0.16, 0.03, hues[0]!, { seg: 2 }).box(part * 0.7, 0.02, 0.02, 0.006, hues[1]!, { at: [0.04, 0.1, 0.081] }).box(part * 0.5, 0.02, 0.02, 0.006, hues[1]!, { at: [-0.05, -0.09, 0.081] }).mesh();
    m.position.set(-LONG / 2 + part * (i + 0.5), 1.08, 0);
    g.add(m);
    return m;
  });
  const cuts = Array.from({ length: n }, (_, i) => {
    const x = -LONG / 2 + part * (i + 1), mark = new Builder().box(0.05, 0.5, 0.01, 0.004, PAL.berry, { at: [0, 0, 0.085] }).mesh(undefined, false), slit = new Builder().box(0.05, 0.5, 0.012, 0.004, 0x8d6644, { at: [0, -0.25, 0.09] }).mesh(undefined, false);
    mark.position.set(x, 1.08, 0);
    slit.position.set(x, 1.33, 0);
    slit.scale.y = 0.001;
    g.add(mark, slit);
    return { x, mark, slit };
  });
  b.table.add(g);
  return saw(b, {
    id: 'cut', icon: 'bn:saw', shot: { at: [0, 1.05, 1.3], yaw: 0, pitch: 0.16, w: 3.3, h: 1.6 },
    enter: () => { g.visible = true; pop(b, g, 0.4); },
    spots: () => cuts.map((c, i) => ({
      on: g, at: [c.x, 1.33, 0.12] as V3, out: [0, 0, 1] as V3, r: 0.3,
      path: (t: number, at: Vector3) => at.set(c.x, 1.33 - t * 0.5, 0.12),
      show: (k: number, kick: number) => {
        c.slit.scale.y = Math.max(0.001, k);
        boards[i]!.rotation.z = -k * 0.02 + clamp(kick, -1, 1) * 0.012;
        boards[i + 1]!.rotation.z = k * 0.02;
      },
      end: (now: boolean) => {
        c.mark.visible = c.slit.visible = false;
        if (now) return;
        b.sfx('bonk', 0.8, 0.8 + i * 0.15);
        const l = boards[i]!, r = boards[i + 1]!, lx = l.position.x, rx = r.position.x;
        b.tween(0.4, (k) => { const e = Math.sin((k * Math.PI) / 2); l.position.x = lx - e * 0.05; r.position.x = rx + e * 0.05; l.rotation.z = Math.sin(k * 9) * (1 - k) * 0.05; r.rotation.z = -l.rotation.z; });
      },
    })),
    exit: (now) => {
      if (now) { g.visible = false; return; }
      b.sfx('whoosh', 0.7);
      b.after(0.25, () => b.tween(0.55, (k) => { const e = easeInOut(k); g.position.set(0, Math.sin(e * Math.PI) * 0.5, 1.3 - e * 1.1); g.scale.setScalar(Math.max(0.01, 1 - e)); }, () => { g.visible = false; }));
    },
  });
}

/** Nails, screws or a line of glue: another one each time. */
function joining(b: Bench, stage: Group, shot: Shot, plan: () => (typeof PLANS)[Thing], hit: () => void): StepDef {
  const how = b.vary('join', ['nail', 'screw', 'glue'], 1)[0], n = b.players === 2 ? 4 : b.level > 2 ? 4 : 3, colors = [PAL.sun, PAL.coral, PAL.lilac, PAL.sky];
  if (how === 'glue') {
    const N = 26, bead = new Builder().ball(0.045, 0xffffff, { seg: 8 }).build(), at = (t: number, o: Vector3): void => {
      const j = plan().joints, a = j[0]!, c = plan().out[2] ? j[1]! : j[3]!;
      o.set(a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t + Math.sin(t * Math.PI * 5) * 0.05, a[2] + (c[2] - a[2]) * t);
    };
    let seam: ReturnType<typeof row> | null = null;
    const step = line(b, {
      id: 'join', icon: 'bn:nail', shot, on: stage, get out() { return plan().out; }, tool: KIT.glue, sound: 'squish', need: 8,
      path: at,
      cover: (a, z) => {
        // Only now is it known what is glued.
        if (!seam) { seam = row(bead.geometry, N, (t, _i, o) => at(t, o.position), (i) => (i % 2 ? 0xffc6dc : 0xff9fc4)); stage.add(seam.mesh); }
        seam.cover(a, z);
      },
      update: (dt) => seam?.update(dt),
      sparks: () => hit(),
      end: () => { seam?.cover(1, 0); seam?.now(); },
    });
    return step;
  }
  let meshes: Mesh[] = [];
  const all = (): Mesh[] => {
    if (!meshes.length) meshes = plan().joints.slice(0, n).map((_, i) => {
      const m = how === 'screw' ? screwMesh(colors[i % 4]) : new Builder().tube(0.09, 0.09, 0.05, colors[i % 4]!, { at: [0, 0, 0.02], rot: [Math.PI / 2, 0, 0], seg: 14 }).ball(0.07, colors[i % 4]!, { at: [0, 0, 0.04], scale: [1, 1, 0.5], seg: 10 }).tube(0.028, 0.012, 0.3, PAL.metal, { at: [0, 0, -0.15], rot: [Math.PI / 2, 0, 0], seg: 8 }).mesh();
      m.visible = true;
      stage.add(m);
      return m;
    });
    return meshes;
  };
  if (how === 'screw') return screw(b, { id: 'join', icon: 'bn:screw', shot, dir: 'in', nuts: () => all().map((mesh, i) => ({ mesh, on: stage, at: plan().joints[i]!, out: plan().out })), dish: (i) => [-0.5 + i * 0.34, 0.2, 1.3] });
  return hammer(b, {
    id: 'join', icon: 'bn:nail', shot,
    spots: () => all().map((m, i) => {
      const at = plan().joints[i]!, out = plan().out;
      m.rotation.set(0, out[0] ? Math.PI / 2 : 0, 0);
      return {
        on: stage, at, out, r: 0.24,
        show: (k: number, kick: number) => { const d = 0.4 * (1 - k) + 0.01; m.position.set(at[0] + out[0] * d, at[1], at[2] + out[2] * d); /* It leans at first and is straight in the end: from the front one cannot see how deep it is. */ m.rotation.x = clamp(kick, -1, 1) * 0.12 * (1 - k) - 1 * (1 - k); m.scale.setScalar(2.1 - k * 1.1); },
        notch: () => hit(),
      };
    }),
  });
}

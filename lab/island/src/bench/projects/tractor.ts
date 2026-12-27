/**
 * Tractor shop: an old tractor is put right. Gears that mesh and are turned by hand, pipes the water
 * must find its way through, big wheels, a seat on a spring with a hen on it, colour, and something to pull.
 */
import { Group, type Object3D } from 'three';
import { Spring, clamp, damp, easeInOut, easeOutBack } from '../../core/math.ts';
import { PAL } from '../../render/palette.ts';
import { Builder } from '../../render/toy.ts';
import { addIcon } from '../../ui/icons.ts';
import type { Bench } from '../bench.ts';
import { model } from '../items.ts';
import { coil } from '../shapes.ts';
import { drive, fit, pipeWay, pipes, test, tint } from '../steps/index.ts';
import type { Project, ProjectDef, Shot, StepDef, V3 } from '../types.ts';
import { Belt, HUBS, Q, blink, goPost, paintItems, pickJobs, pop, puff, v, wearing, wheel, type Hub } from './machines/common.ts';
import { Gearbox } from './machines/gearbox.ts';
import { BEHIND, BODY, CHIMNEY, FRONT, HITCH, REAR, TOOLS_BEHIND, TOP, TOPS, buildTractor, readTractor, showTractor, type Behind, type Top, type TractorLook } from './machines/tractor.ts';

addIcon('bn:pipes', '<path d="M6 20h20c6 0 8 3 8 8v8c0 6 3 8 8 8h16" fill="none" stroke="#7cc8ee" stroke-width="12"/><g fill="#fff6e4"><rect x="4" y="11" width="9" height="18" rx="3"/><rect x="51" y="35" width="9" height="18" rx="3"/></g>');
addIcon('bn:crank', '<circle cx="24" cy="40" r="17" fill="#ffc94d"/><circle cx="24" cy="40" r="7" fill="#fff6e4"/><path d="M24 40 44 16" stroke="#ff8a7a" stroke-width="9" stroke-linecap="round"/><path d="M42 16h16" stroke="#ff8a7a" stroke-width="11" stroke-linecap="round"/>');
addIcon('bn:spring', '<path d="M16 54h32M18 46l28-6-28-6 28-6-28-6 28-6" fill="none" stroke="#8fdcb4" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><rect x="14" y="6" width="36" height="9" rx="4" fill="#ff8a7a"/>');
addIcon('bn:pots', '<rect x="6" y="26" width="24" height="30" rx="7" fill="#fff6e4"/><rect x="6" y="34" width="24" height="16" fill="#ff8dbd"/><rect x="34" y="26" width="24" height="30" rx="7" fill="#fff6e4"/><rect x="34" y="34" width="24" height="16" fill="#7cc8ee"/><path d="M20 24 34 6" stroke="#dcae7c" stroke-width="7" stroke-linecap="round"/>');
addIcon('bn:hitch', '<path d="M6 42h34" stroke="#6f6888" stroke-width="8" stroke-linecap="round"/><circle cx="48" cy="42" r="10" fill="none" stroke="#ffc94d" stroke-width="7"/><path d="M10 28h26v12H10z" fill="#ff8a7a"/>');
addIcon('tractor', '<path d="M8 30h26V14h16v20h8v14H8z" fill="#7fcf7a"/><rect x="36" y="18" width="11" height="12" rx="3" fill="#d9f2fb"/><circle cx="44" cy="46" r="13" fill="#5b5470"/><circle cx="44" cy="46" r="6" fill="#ffc94d"/><circle cx="16" cy="50" r="8" fill="#5b5470"/><circle cx="16" cy="50" r="3.500" fill="#ffc94d"/>');

const JOBS = ['gears', 'pipes', 'wheels', 'seat', 'paint', 'outfit', 'test'] as const;
type Job = (typeof JOBS)[number];

/** A hen who tries every seat. */
function hen(): Object3D {
  const b = new Builder().ball(0.2, PAL.white, { at: [0, 0.18, 0], scale: [0.85, 0.9, 1.1], seg: 12 }).ball(0.12, PAL.white, { at: [0, 0.42, 0.12], seg: 10 })
    .cone(0.045, 0.1, PAL.sun, { at: [0, 0.41, 0.26], rot: [Q, 0, 0], seg: 8 }).ball(0.05, PAL.coral, { at: [0, 0.54, 0.12], scale: [0.5, 1, 1.4], seg: 8 }).ball(0.04, PAL.coral, { at: [0, 0.33, 0.21], seg: 6 });
  for (const s of [-1, 1]) b.ball(0.1, 0xf3ecff, { at: [s * 0.15, 0.2, -0.02], scale: [0.4, 0.8, 1.2], seg: 8 }).ball(0.022, PAL.ink, { at: [s * 0.07, 0.46, 0.2], seg: 6 });
  b.ball(0.09, PAL.white, { at: [0, 0.3, -0.2], scale: [0.5, 1.2, 0.8], seg: 8 });
  return b.mesh();
}

export const tractorShop: ProjectDef = {
  id: 'tractor-shop',
  who: 'truck',
  room: 'barn',
  kind: 'tractor',
  icon: 'tractor',
  outside: 'farm',
  show: (c) => showTractor(c),
  build(b: Bench): Project {
    const L = b.level, two = b.players === 2, look: TractorLook = readTractor({ behind: null, top: null });
    // The old one comes in with colours of its own, other ones each time.
    for (const p of BODY) look.coat[p] = [[0xb9c7a6, 0xd9c7a2, 0xc3b5c9, 0xaebfcf][(b.seed + BODY.indexOf(p) * 2) % 4]!, 'plain'];
    const jobs = pickJobs<Job>(b, JOBS, ['paint', 'outfit', 'test', ...(L >= 4 ? (['gears', 'pipes'] as const) : [])], L >= 4 ? ['wheels', 'seat'] : ['gears', 'pipes', 'wheels', 'seat'], L >= 4 ? 1 : L >= 2 ? 3 : 2);
    const t = buildTractor(look), stage = new Group(), Y = 0.02;
    stage.rotation.y = -Q;
    stage.add(t.root);
    b.table.add(stage);
    const steps: StepDef[] = [];
    const sit = new Spring(0, 130, 9), shake = new Spring(0, 60, 9);
    /** How far it turns its face to the child: straight in the side for the work, three quarters when it is looked at. */
    let facing = 0;
    let run = 0, spin = 0, spun = 0, roll = 0, chug = 0;

    // The picture: from the side, a little from the front, so that the face is always there.
    const whole: Shot = { at: [0.2, 1.14, 0], yaw: 0, pitch: 0.12, w: 3.7, h: 2.3 }, close: Shot = { at: [0.05, 1.32, 1.0], yaw: 0, pitch: 0.1, w: 3.0, h: 1.75 };

    const engine = (on: boolean): void => { run = on ? 1 : 0; };
    if (jobs.includes('gears')) {
      const box = new Gearbox(b, [3, 3, 4, 4, 5][L - 1]!), k = Math.min(1.05, 2.3 / box.wide);
      box.group.scale.setScalar(k);
      box.group.position.set(0.05, 1.28, 1.05);
      box.group.visible = false;
      b.table.add(box.group);
      // The last gear carries a fan: the wind is the prize.
      const fan = new Group(), end = box.at[box.at.length - 1]!, fb = new Builder();
      for (let i = 0; i < 4; i++) { const a = i * Q; fb.ball(0.15, PAL.sky, { at: [Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0], rot: [0.4, 0, a], scale: [1.15, 0.55, 0.2], seg: 10 }); }
      fan.add(fb.ball(0.07, PAL.cream, { at: [0, 0, 0.04], seg: 10 }).mesh());
      fan.position.set(end[0], end[1], 0.2);
      box.group.add(fan);
      steps.push(
        box.fill({
          id: 'gears', icon: 'bn:gear', shot: close,
          enter: () => { box.group.visible = true; fan.visible = false; },
          full: () => pop(b, fan),
          exit: () => { fan.visible = true; fan.scale.setScalar(1); },
        }),
        box.turn({
          id: 'crank', icon: 'bn:crank', shot: close, need: L > 2 ? 4 : 3,
          beat: (i) => {
            sit.v += 0.8;
            puff(b, t.root, [CHIMNEY[0], CHIMNEY[1] + 0.1, CHIMNEY[2]], 0.07 + i * 0.006);
            if (i % 3 === 0) b.sfx('purr', 0.5, 0.7 + i * 0.03);
          },
          end: (now) => { engine(true); if (!now) { b.sfx('purr'); shake.v = 3; } },
          exit: (now) => {
            if (now) box.group.visible = false;
            else b.tween(0.5, (q) => { const e = easeInOut(q); box.group.scale.setScalar(k * (1 - e * 0.98)); box.group.position.y = 1.28 - e * 0.15; }, () => { box.group.visible = false; });
          },
        }),
      );
      const was = box.update.bind(box);
      let last = 0;
      box.update = () => { was(); fan.rotation.z -= (box.angle - last) * box.ratio * 1.6; last = box.angle; };
    }
    if (jobs.includes('pipes')) {
      const cols = [3, 3, 4, 4, 5][L - 1]!, rows = 2, size = 0.46, way = pipeWay(b, cols, rows), board = new Group(), tank = new Group();
      board.position.set(0.0, 1.32, 1.05);
      board.visible = false;
      const w2 = (cols * size) / 2, yIn = (way[0]![1]! - 0.5) * size, yOut = (way[way.length - 1]![1]! - 0.5) * size;
      board.add(new Builder().box(cols * size + 0.16, rows * size + 0.2, 0.08, 0.1, PAL.cream, { at: [0, 0, -0.2], seg: 3 }).box(cols * size + 0.06, rows * size + 0.1, 0.06, 0.07, 0xa9d9c6, { at: [0, 0, -0.17], seg: 2 })
        // A tap on the left.
        .tube(0.12, 0.12, 0.3, PAL.coral, { at: [-w2 - 0.2, yIn, 0], rot: [0, 0, Q], seg: 14 }).box(0.08, 0.2, 0.08, 0.03, PAL.coral, { at: [-w2 - 0.22, yIn + 0.18, 0] }).box(0.3, 0.07, 0.09, 0.03, PAL.sun, { at: [-w2 - 0.22, yIn + 0.29, 0] }).mesh());
      // A glass on the right that fills up.
      const water = new Builder().box(0.3, 0.6, 0.22, 0.05, 0x6fd0f2, { at: [0, 0.3, 0], seg: 2 }).mesh();
      tank.add(new Builder().box(0.42, 0.07, 0.34, 0.03, PAL.sun, { at: [0, -0.05, 0] }).box(0.42, 0.07, 0.34, 0.03, PAL.sun, { at: [0, 0.68, 0] }).box(0.05, 0.7, 0.05, 0.02, PAL.cream, { at: [-0.18, 0.32, 0.13] }).box(0.05, 0.7, 0.05, 0.02, PAL.cream, { at: [0.18, 0.32, 0.13] }).box(0.36, 0.7, 0.04, 0.02, 0xe4f6ff, { at: [0, 0.32, -0.14] }).mesh(), water);
      tank.position.set(w2 + 0.36, Math.min(yOut - 0.3, -0.28), 0);
      water.scale.y = 0.02;
      board.add(tank);
      b.table.add(board);
      steps.push(pipes(b, {
        id: 'pipes', icon: 'bn:pipes', shot: { ...close, at: [0.1, 1.32, 1.05] }, on: board, way, cols, rows, size, color: PAL.lilac, water: 0x5cc8f0,
        enter: () => { board.visible = true; },
        through: (now) => {
          b.tween(now ? 0.01 : 0.7, (k) => { water.scale.y = Math.max(0.02, easeInOut(k)); });
          if (!now) for (let i = 0; i < 3; i++) b.after(0.2 + i * 0.16, () => { b.sfx('drip', 0.7, 1 + i * 0.15); puff(b, t.root, [CHIMNEY[0], CHIMNEY[1] + 0.1, CHIMNEY[2]], 0.12, 0xd8f4ff); });
          sit.v += 2;
        },
        exit: (now) => {
          if (now) { board.visible = false; return; }
          b.after(0.25, () => b.tween(0.45, (k) => board.scale.setScalar(Math.max(0.01, 1 - easeInOut(k))), () => { board.visible = false; b.fx.star(board.getWorldPosition(v), { n: 10, size: 0.07, out: 1.3, up: 0.9 }); }));
        },
      }));
    }
    if (jobs.includes('wheels')) {
      const kinds = b.vary('wheel', HUBS, two ? 6 : Math.min(6, 3 + L)), jack = new Group(), lift = 0.2;
      jack.add(new Builder().box(1.0, 0.09, 1.5, 0.04, PAL.sun, { at: [0, 0.38, 0.1] }).box(0.55, 0.07, 0.9, 0.03, 0x8f86ab, { at: [0, 0.04, 0.1] }).box(0.09, 0.62, 0.1, 0.03, 0xb8adcf, { at: [0, 0.2, 0.1], rot: [0.95, 0, 0] }).box(0.09, 0.62, 0.1, 0.03, 0xb8adcf, { at: [0, 0.2, 0.1], rot: [-0.95, 0, 0] }).mesh());
      jack.visible = false;
      stage.add(jack);
      const up = (k: number): void => { t.root.position.y = lift * k; jack.scale.y = 0.45 + 0.55 * k; };
      const places = [['rear', REAR] as const, ['front', FRONT] as const];
      steps.push(fit(b, {
        id: 'wheels', icon: 'bn:wheel', shot: { at: [0.1, 0.78, 0.3], yaw: -0.2, pitch: 0.1, w: 3.7, h: 2.0 }, all: true,
        items: () => kinds.map((id) => model(id, 0.44, [0, 0, 0], (k) => wheel(k, 0.4, 0.22, id, { seg: 16 }), { turn: [0.12, -1.1, 0] })),
        places: () => places.map(([id, d]) => ({ id, on: t.root, at: [d.x + 0.2, d.y, d.z] as V3, r: d.r, half: id === 'front' ? 0 : 1 })),
        enter: (now) => {
          jack.visible = true;
          if (now) return;
          b.tween(0.6, (k) => up(easeInOut(k)));
          b.sfx('lift');
          if (!b.store.wheels) for (const [id] of places) t.setWheels(id, null);
        },
        put: (p, id, now) => {
          const d = p.id === 'rear' ? 'rear' : 'front';
          t.setWheels(d, id as Hub);
          look[d === 'rear' ? 'wheel' : 'front'] = id as Hub;
          if (!now) { pop(b, t[d], 0.45); sit.v -= 1.5; b.sfx('squish', 1, d === 'rear' ? 0.7 : 1); }
        },
        exit: (now) => {
          if (now) { jack.visible = false; return; }
          b.tween(0.45, (k) => up(1 - easeInOut(k)), () => { jack.visible = false; sit.v -= 3; b.sfx('seat'); });
        },
      }));
    }
    if (jobs.includes('seat')) {
      // The seat hangs on a coil that stretches: pull it down, let go, and the hen flies up.
      const bird = hen(), hold = new Group(), spring = new Builder().add(coil(0.15, 0.04, 0.6, 5), PAL.mint).mesh(), chair = new Builder().box(0.78, 0.16, 0.6, 0.08, PAL.coral, { at: [0, 0, 0], seg: 3 }).box(0.14, 0.6, 0.56, 0.07, PAL.coral, { at: [0.36, 0.3, 0], rot: [0, 0, -0.1], seg: 3 })
        .box(0.24, 0.06, 0.08, 0.03, PAL.sun, { at: [0, -0.07, 0.34], seg: 2 }).ring(0.1, 0.03, PAL.sun, { at: [0, -0.17, 0.35], seg: 14 }).mesh();
      const foot = new Builder().tube(0.42, 0.5, 0.1, FRAME_LIGHT, { at: [0, 0.05, 0], seg: 22 }).tube(0.24, 0.24, 0.05, PAL.cream, { at: [0, 0.12, 0], seg: 18 }).mesh();
      hold.add(foot, spring, chair, bird);
      hold.position.set(0.1, 0.5, 1.2);
      hold.visible = false;
      b.table.add(hold);
      spring.position.y = 0.12;
      bird.rotation.y = -0.5;
      const rest = 0.86, air = new Spring(0, 26, 1.6), down = new Spring(0, 260, 9);
      let pulled = 0;
      steps.push(drive(b, {
        id: 'seat', icon: 'bn:spring', shot: { at: [0.1, 1.55, 1.2], yaw: -0.08, pitch: 0.1, w: 3.2, h: 2.1 }, sound: 'squish',
        enter: () => { hold.visible = true; pop(b, hold); },
        drives: () => [{
          mode: 'pull', on: hold, at: [0, rest - 0.1, 0.36], r: 0.36, need: 3 + (L > 2 ? 1 : 0), dir: [0, -1, 0],
          show: (pos) => { if (pos >= pulled) down.x = -pos * 0.34; pulled = pos; },
          beat: (i) => {
            // Up she goes, higher every time.
            air.v = 3.4 + i * 0.7;
            down.v = 5;
            b.host.sound.play('pop', { gain: 0.8, pitch: 1 + i * 0.12 });
            b.fx.dot(bird.getWorldPosition(v), { n: 5, color: [0xffffff, 0xf3ecff], size: 0.05, out: 0.7, up: 0.5, fall: 0.08, life: 1.1 });
          },
        }],
        update: (dt) => {
          const y = rest + down.step(0, dt), h = air.x + air.v * dt;
          // She flies and falls, and lands on the seat.
          air.v -= 11 * dt;
          air.x = h;
          if (air.x < 0) { if (air.v < -1.5) { down.v -= 1.6; b.sfx('squish', 0.4, 1.4); } air.x = 0; air.v = air.v < -1.5 ? -air.v * 0.25 : 0; }
          chair.position.y = y;
          spring.scale.y = (y - 0.2) / 0.6;
          bird.position.set(-0.03, y + 0.07 + air.x, 0);
          bird.scale.set(1.25 - air.v * 0.02, 1.25 + clamp(air.v * 0.06, -0.2, 0.25), 1.25);
          bird.rotation.z = air.x > 0.05 ? Math.sin(b.time * 18) * 0.12 : 0;
        },
        exit: (now) => {
          if (now) { hold.visible = false; return; }
          const p = hold.position.clone();
          b.sfx('whoosh');
          t.seat.visible = false;
          b.tween(0.6, (k) => { const e = easeInOut(k); hold.position.set(p.x + 0.45 * e, p.y + Math.sin(e * Math.PI) * 0.5 + 0.3 * e, p.z * (1 - e)); hold.scale.setScalar(1 - 0.6 * e); }, () => { hold.visible = false; t.seat.visible = true; pop(b, t.seat); sit.v -= 2.4; b.sfx('seat'); });
        },
      }));
    }
    if (jobs.includes('paint')) {
      const { items } = paintItems(b);
      steps.push(tint(b, {
        id: 'paint', icon: 'bn:pots', shot: { ...whole, at: [0.2, 1.24, 0], h: 2.5 }, items: () => items,
        parts: () => [
          { id: 'hood', on: t.body, at: [0.3, 1.12, 0.68], r: 0.5 },
          { id: 'fender', on: t.body, at: [0.7, 1.0, REAR.z + 0.1], r: 0.42 },
          { id: 'roof', on: t.body, at: [0.2, 2.14, -0.42], r: 0.45 },
        ],
        tint: (part, item, now) => {
          const p = t.pieces[part as keyof typeof t.pieces];
          if (!p) return;
          p.wear(wearing(item));
          look.coat[part] = [p.hue, p.pat];
          if (!now) { b.tween(0.4, (k) => { const s = 1 + Math.sin(k * 9.4) * (1 - k) * 0.07; p.mesh.scale.set(s, 2 - s, s); }); sit.v += 1.4; }
        },
      }));
    }
    if (jobs.includes('outfit')) {
      const back = b.vary('behind', TOOLS_BEHIND, two ? 3 : L > 2 ? 4 : 3), hats = b.vary('top', TOPS, two ? 3 : L > 2 ? 3 : 2);
      steps.push(fit(b, {
        id: 'outfit', icon: 'bn:hitch', shot: { ...whole, at: [0.5, 1.12, 0], w: 4.3 }, all: true,
        items: () => [
          ...hats.map((id) => model('top:' + id, TOP[id].size, TOP[id].mid, TOP[id].build, { half: 0 as const, turn: [0.15, -0.5, 0] })),
          ...back.map((id, i) => model('back:' + id, BEHIND[id].size, BEHIND[id].mid, BEHIND[id].build, { half: 1 as const, gap: i === 0, turn: [0.35, -0.9, 0] })),
        ],
        places: () => [
          { id: 'top', on: t.body, at: [CHIMNEY[0], CHIMNEY[1] + 0.15, CHIMNEY[2]], r: 0.24, half: two ? 0 : undefined, takes: (x: string) => x.startsWith('top') },
          { id: 'back', on: t.root, at: [HITCH[0] + 0.2, HITCH[1], HITCH[2] - 0.5], r: 0.45, half: two ? 1 : undefined, takes: (x: string) => x.startsWith('back') },
        ],
        put: (p, id, now) => {
          const what = id.slice(id.indexOf(':') + 1);
          if (p.id === 'top') { t.setTop(look.top = what as Top); if (!now) pop(b, t.top); }
          else { t.setBehind(look.behind = what as Behind); if (!now) { pop(b, t.behind); sit.v += 2; b.sfx('clink'); } }
        },
      }));
    }
    // Out in the field, on the spot: the ground rolls by, and behind the tractor something grows.
    const field = new Builder().box(8.6, 0.06, 2.5, 0.03, 0xc08f62, { at: [0, 0, 0.1] }).mesh(undefined, false);
    field.visible = false;
    b.table.add(field);
    const soil = new Belt(b, (k) => { for (let i = 0; i < 4; i++) k.box(0.36, 0.09, 0.42, 0.04, i % 2 ? 0xad7d54 : 0xcf9f70, { at: [(i % 2) * 0.09, 0.03, -0.95 + i * 0.68] }); }, 14, 4, 0, () => 1, 0), crop = new Belt(b, (k) => k.pill(0.035, 0.2, PAL.leafDark, { at: [0, 0.16, 0], seg: 6 }).ball(0.1, PAL.leaf, { at: [0.08, 0.26, 0], scale: [1.2, 0.5, 0.8], seg: 6 }).ball(0.1, PAL.leaf, { at: [-0.08, 0.3, 0], scale: [1.2, 0.5, 0.8], seg: 6 }).ball(0.09, PAL.sun, { at: [0, 0.4, 0], seg: 8 }), 22, 4, 0.5,
      (x) => (x < 1.5 ? 0 : 1.35 * easeOutBack(clamp((x - 1.5) / 0.6, 0, 1))));
    const lever = goPost(b, [-2.05, 0, 0.75]);
    steps.push(test(b, {
      id: 'test', icon: 'bn:go', shot: { at: [0.2, 1.05, 0], yaw: 0, pitch: 0.2, w: 4.8, h: 2.4 }, lever, sec: 3.6, hop: () => stage, beat: (i) => { sit.v += 1.5; puff(b, t.root, [CHIMNEY[0], CHIMNEY[1] + 0.1, CHIMNEY[2]], 0.16); if (i) b.host.sound.play('honk', { gain: 0.5, pitch: 0.8 + i * 0.1 }); },
      start: () => {
        engine(true);
        b.sfx('purr');
        b.host.sound.play('honk', { gain: 0.8, pitch: 0.8 });
        shake.v = 4;
        soil.mesh.visible = crop.mesh.visible = field.visible = true;
        crop.mesh.position.set(0, 0.02, 0.35);
        b.tween(0.4, (k) => field.scale.set(easeInOut(k), 1, 1));
      },
      run: (time, dt, push) => {
        spin = Math.min(1, time * 0.7) * (1.5 + push * 1.6);
        soil.update(spin * dt);
        crop.update(spin * dt);
        if (time % 0.6 < dt) b.sfx('purr', 0.25, 0.7 + push * 0.2);
      },
      cheer: () => { b.host.sound.play('honk', { gain: 0.55, pitch: 0.75 + (Math.floor(b.time * 3) % 4) * 0.1 }); sit.v += 3; b.host.sound.play('pop', { gain: 0.4 }); },
    }));

    return {
      steps,
      update(dt) {
        const look3 = b.phase === 'depart' || b.phase === 'arrive' || !['paint', 'outfit', 'test'].includes(b.project.steps[b.index]?.id ?? '') ? 0 : 0.55;
        facing = damp(facing, look3, 3, dt);
        stage.rotation.y = -Q + facing;
        const time = b.time, on = run + Math.abs(shake.x);
        if (b.phase !== 'work') spin *= Math.exp(-1.5 * dt);
        spun += spin * dt;
        const go = spun + roll;
        t.rear.rotation.x = go / REAR.r;
        t.front.rotation.x = go / FRONT.r;
        const q = clamp(sit.step(0, dt), -1, 1);
        shake.step(0, dt);
        t.body.position.y = q * 0.06 + on * 0.007 * Math.sin(time * 34) * (b.reduced ? 0.2 : 1);
        t.body.scale.set(1 - q * 0.03, 1 + q * 0.05, 1 - q * 0.03);
        t.body.rotation.x = Math.sin(time * 6) * spin * 0.008;
        if (look.top === 'windmill') t.top.rotation.x = time * (1 + spin * 3);
        else if (look.top === 'lid') t.top.position.y = CHIMNEY[1] + Math.abs(Math.sin(time * 7)) * 0.05 * run;
        blink(t.eyes, time);
        chug -= dt * (1 + spin);
        if (run && chug < 0) { chug = 0.55; puff(b, t.root, [CHIMNEY[0], CHIMNEY[1] + 0.25, CHIMNEY[2]], 0.09, look.top === 'bubbles' ? 0xc9efff : 0xffffff); }
        t.root.position.y = Math.max(Y, t.root.position.y);
      },
      arrive: {
        sec: 2.2,
        run: (k) => {
          const d = easeInOut(clamp(k / 0.8, 0, 1));
          roll = -(1 - d) * 5;
          t.root.position.z = roll;
          if (k > 0.78 && k < 0.82) sit.v = 2.5;
        },
      },
      depart: {
        sec: 2.6,
        run: (k) => {
          const d = clamp((k - 0.15) / 0.85, 0, 1);
          t.root.position.z = roll = 8 * d * d;
          soil.mesh.position.y = crop.mesh.position.y = field.position.y = -0.8 * clamp(k * 2, 0, 1);
          if (k < 0.02) b.host.sound.play('honk', { pitch: 0.8 });
        },
      },
      result: () => JSON.parse(JSON.stringify(look)) as unknown,
    };
  },
};
const FRAME_LIGHT = 0xb8adcf;

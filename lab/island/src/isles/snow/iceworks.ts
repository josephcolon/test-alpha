/**
 * The ice works: saw blocks off the blue cliff, carry them on the truck or on the unicorn's back, and
 * they fly into place, one on the other: first a round ice house by the lake, then an arch over the
 * sled run. A block keeps the colour its builder carried, and everything glows from inside at dusk.
 */
import { Color, Euler, InstancedMesh, Matrix4, Object3D, Quaternion, Vector3, type Mesh } from 'three';
import { easeInOut, easeOutBack } from '../../core/math.ts';
import { WHO, type Who } from '../../core/types.ts';
import type { InstallToy } from '../../island.ts';
import type { Collider } from '../../world/ground.ts';
import { fixed } from '../../render/bake.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, instances, toyMat } from '../../render/toy.ts';
import { aboard, ink, inView } from '../../toys/build/shared.ts';
import { addIcon } from '../../ui/icons.ts';
import { note } from '../../sound/sound.ts';
import { SOFT, cheerNear, hubOf } from './hub.ts';
import { headingAt, along, RX, RZ } from './track.ts';

addIcon('icecut', '<path d="M8 54 14 20l14-12 20 6 8 40z" fill="#bfe4fa"/><path d="m14 20 14-12 20 6-14 10z" fill="#e6f6ff"/><path d="M34 24v30" stroke="#93cdf0" stroke-width="4"/><path d="m40 40 20-20" stroke="#ffc94d" stroke-width="7" stroke-linecap="round"/><path d="m38 34 10 10-6 5-9-9z" fill="#ff8a7a"/>');
addIcon('icehouse', '<path d="M6 54a26 30 0 0 1 52 0z" fill="#cfeafb"/><path d="M12 36h40M8 46h16m16 0h16M32 24v12M20 27l-4 9M44 27l4 9" stroke="#8fc9ee" stroke-width="4" stroke-linecap="round"/><path d="M24 54V44a8 8 0 0 1 16 0v10z" fill="#ffd267"/>');

/** Where the cliff stands, and the house. */
export const CLIFF = { x: 28, z: 1.4 } as const;
export const HOUSE = { x: 14.4, z: 8.7 } as const;
/** The arch stands over the run here. */
export const ARCH = 27.2;
const ALL_HOUSE = 18, ALL = 28, CARRY = 4;

export interface IceWorks {
  /** Blocks in place: the first 18 are the house, the others the arch. */
  placed: number;
  readonly open: boolean;
  carried: Record<Who, number>;
  /** The quarry and the building site come to be. */
  found(): Object3D[];
  cut(w: Who): void;
  build(w: Who): void;
  readonly houseDone: boolean;
  readonly allDone: boolean;
  /** Where the next block belongs. */
  site(): { x: number; z: number };
  /** The bear brings whatever is missing of the house: it closes before everybody's eyes. */
  finish(): void;
  /** Knocks at the finished house. */
  knocks: number;
}

export const installIceWorks: InstallToy = (is) => {
  const hub = hubOf(is), kept: unknown = is.save.get('blocks', null), hues: number[] = (Array.isArray(kept) ? (kept as unknown[]) : []).filter((v): v is number => Number.isFinite(v)).slice(0, ALL);
  const spots: Matrix4[] = [], m = new Matrix4(), q = new Quaternion(), e = new Euler(), p = new Vector3(), s = new Vector3(), a0 = new Vector3(), o = new Object3D(), c = new Color();
  const hy = is.ground.height(HOUSE.x, HOUSE.z) - 0.06, sx = along(RX, ARCH), sz = along(RZ, ARCH), way = headingAt(ARCH), sy = is.ground.height(sx, sz);
  const at = (x: number, y: number, z: number, rx: number, ry: number, rz: number, w: number, h: number, d: number): void => { spots.push(new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz, 'YXZ')), new Vector3(w, h, d))); };
  // Three rings, each leaning in a little more, a gap for the door, and the last stone on top.
  const course = (n: number, r: number, y: number, tilt: number, w: number, h: number, gap: number): void => {
    for (let i = 0; i < n; i++) { const a = gap + ((i + (gap ? 0.5 : 0)) / n) * (Math.PI * 2 - gap * 2); at(HOUSE.x + Math.sin(a) * r, hy + y, HOUSE.z + Math.cos(a) * r, -tilt, a, 0, w, h, 0.56); }
  };
  course(7, 1.98, 0.46, 0.08, 1.62, 1, 0.42);
  course(6, 1.62, 1.34, 0.42, 1.86, 1, 0);
  course(4, 0.96, 2, 0.95, 1.72, 1.1, 0);
  at(HOUSE.x, hy + 2.36, HOUSE.z, 0, 0, 0, 1.2, 0.46, 1.2);
  // The arch: from one side of the run over to the other.
  for (let i = 0; i < 10; i++) { const k = (i / 9) * Math.PI, u = Math.cos(k) * 2.5, v = Math.sin(k) * 2.75; at(sx - Math.cos(way) * u, sy + 0.3 + v, sz + Math.sin(way) * u, 0, way, k - Math.PI / 2, 1.02, 0.6, 0.86); }

  const block = new Builder().box(1, 1, 1, 0.13, 0xffffff, { seg: 2, pat: 'paper', color2: 0xb4bcc8 }), mesh: InstancedMesh = instances(block.build(), ALL + CARRY * 2 + 6, toyMat, false);
  mesh.name = 'ice';
  is.scene.add(mesh);
  /** Blocks in the air on their way to a place. */
  const air = [0, 1, 2, 3, 4, 5].map(() => ({ t: 2, wait: 0, to: 0, hue: 0, from: new Vector3() }));
  let glow: number[] = [], wall: Collider | null = null, door: Mesh | null = null, open = false, sent = hues.length, warm = 0, doorHue = 0;
  const ICE = [0xc4e6fb, 0xb3dcf7, 0xd4eefc] as const;

  is.sound.define('sawice', (k, t, g) => { for (let i = 0; i < 4; i++) k.hiss(t + i * 0.13, 0.11, 0.06 * g.gain, (i % 2 ? 2700 : 2100) * g.pitch, 2.4, i % 2 ? 2100 : 2700); k.bell(t + 0.5, 1046 * g.pitch, 0.06 * g.gain, 0.6); });
  is.sound.define('iceput', (k, t, g) => { k.bell(t, 523.25 * g.pitch, 0.09 * g.gain, 0.8); k.tone(t, 260 * g.pitch, 0.08, 0.08 * g.gain, 'triangle', 200); });

  const api: IceWorks = {
    placed: hues.length, carried: { truck: 0, unicorn: 0 }, knocks: 0,
    get open() { return open; },
    get houseDone() { return api.placed >= ALL_HOUSE; },
    get allDone() { return api.placed >= ALL; },
    site: () => (sent < ALL_HOUSE ? HOUSE : { x: sx, z: sz }),
    found() {
      if (open) return [];
      open = true;
      const b = new Builder(), y = is.ground.height(CLIFF.x, CLIFF.z);
      for (const [x, z, h, r, w, n] of [[0, 0, 3.1, 0.1, 1.5, 0], [-1.35, 0.5, 2.1, -0.16, 1.2, 1], [1.3, 0.35, 2.4, 0.2, 1.3, 2], [-0.5, 1.3, 1.3, 0.05, 1.1, 1], [0.75, 1.35, 0.95, -0.1, 1, 0], [-2.1, 1.3, 1, 0.3, 0.9, 2]] as const) b.box(w, h, w * 0.9, 0.16, ICE[n]!, { at: [x, h / 2 - 0.1, z], rot: [0, r * 2, r * 0.4] }).ball(w * 0.62, 0xffffff, { at: [x - r * h * 0.4, h - 0.08, z], scale: [1, 0.3, 0.9], seg: 9, rings: 4 });
      // A little sawhorse with a saw: here somebody works.
      b.box(1.3, 0.12, 0.16, 0.05, PAL.wood, { at: [-2.6, 0.62, 2.4], rot: [0, 0.4, 0] }).box(0.1, 0.7, 0.4, 0.04, PAL.wood, { at: [-3.05, 0.3, 2.6], rot: [0, 0.4, 0.15] }).box(0.1, 0.7, 0.4, 0.04, PAL.wood, { at: [-2.15, 0.3, 2.2], rot: [0, 0.4, -0.15] }).box(1.2, 0.24, 0.05, 0.02, 0xdfe6f2, { at: [-2.6, 0.86, 2.4], rot: [0, 0.4, 0] }).box(0.3, 0.3, 0.12, 0.05, PAL.coral, { at: [-3.2, 0.9, 2.66], rot: [0, 0.4, 0] });
      const cliff = b.mesh(toyMat, false);
      cliff.position.set(CLIFF.x, y, CLIFF.z);
      is.scene.add(cliff);
      is.props.stand(cliff, [0, 1.3, 0.3], [1.8, 1.4, 1]);
      is.ground.addCollider({ id: 'cliff', x: CLIFF.x, z: CLIFF.z + 0.4, r: 1.9, top: 3, onBump: () => is.sound.play('iceput', { x: CLIFF.x, z: CLIFF.z, pitch: 1.5 }) });
      is.fx.addLight(CLIFF.x, y + 1.6, CLIFF.z + 1.2, 3, 0x8fd0ff, false, 0.35);
      // The floor plan in the snow, so that one sees that something is to be built here.
      const plan = fixed(new Builder().ring(2, 0.12, 0xbfd8f5, { at: [HOUSE.x, hy + 0.06, HOUSE.z], rot: [Math.PI / 2, 0, 0], seg: 26 }).tube(1.9, 1.9, 0.05, 0xe3eefc, { at: [HOUSE.x, hy + 0.05, HOUSE.z], seg: 22 }).mesh(toyMat, false));
      is.scene.add(plan);
      // The way in: a low porch with warm light in it. It belongs to the finished house.
      const gate = new Builder();
      for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI; gate.box(0.42, 0.4, 0.95, 0.1, i % 2 ? 0xd8effc : 0xb9def7, { at: [Math.cos(a) * 0.82, 0.12 + Math.sin(a) * 1.05, 0], rot: [0, 0, a - Math.PI / 2] }); }
      gate.ball(0.72, 0xffd9a0, { at: [0, 0.1, 0.12], scale: [1, 1.25, 0.2], seg: 14, pat: 'glow', color2: 0xffc060 });
      door = gate.mesh(toyMat, false);
      door.position.set(HOUSE.x, hy + 0.04, HOUSE.z + 2.35);
      door.visible = api.houseDone;
      is.scene.add(door);
      glow = [is.fx.addLight(HOUSE.x, hy + 1.2, HOUSE.z, 0.01, 0xffc070, false, 0), is.fx.addLight(HOUSE.x, hy + 0.2, HOUSE.z + 2.6, 0.01, 0xffb050, true, 0), is.fx.addLight(sx, sy + 2.6, sz, 0.01, 0x9fd0ff, false, 0)];
      wall = is.ground.addCollider({ id: 'icehouse', x: HOUSE.x, z: HOUSE.z, r: 1.95, top: 2.4, onBump: () => is.sound.play('iceput', { x: HOUSE.x, z: HOUSE.z, pitch: 1.2 }) });
      // Until there is a wall one may drive over the plan.
      wall.on = api.placed > 3;
      is.ground.collidersChanged();
      const cutting = { icon: 'icecut', can: (w: Who) => !aboard[w] && api.carried[w] < CARRY && !api.allDone, run: (w: Who) => api.cut(w) };
      is.interact.add({ id: 'icecliff', x: CLIFF.x, y: y + 1.2, z: CLIFF.z + 0.6, size: 1.8, reach: 4.2, rank: 1.25, acts: { truck: cutting, unicorn: cutting } });
      const building = { icon: 'icehouse', can: (w: Who) => !aboard[w] && api.carried[w] > 0, run: (w: Who) => api.build(w) };
      const spot = is.interact.add({ id: 'icesite', x: HOUSE.x, y: hy + 1, z: HOUSE.z, size: 2, reach: 5, rank: 1.45, acts: { truck: building, unicorn: building } });
      const knock = { icon: 'icehouse', can: (w: Who) => !aboard[w] && api.houseDone, run: (w: Who) => answer(w) };
      is.interact.add({ id: 'iceknock', x: HOUSE.x, y: hy + 1.2, z: HOUSE.z, size: 1.9, reach: 4.2, rank: 1.05, acts: { truck: knock, unicorn: knock } });
      move = () => { const g = api.site(); spot.x = g.x; spot.z = g.z; };
      move();
      return [cliff];
    },
    cut(w) {
      const h = is.heroes[w], n = w === 'truck' ? 4 : 3;
      h.face(CLIFF.x, CLIFF.z, 1);
      h.jolt(1.6);
      is.folk.stay(w, 3);
      is.sound.play('sawice', { x: CLIFF.x, z: CLIFF.z });
      for (let i = 0; i < 3; i++) is.tasks.after(i * 0.16, () => is.fx.burst('dot', CLIFF.x - 0.5, CLIFF_Y() + 1, CLIFF.z + 1.4, { n: 6, color: [0xffffff, 0xc4e6fb], size: 0.18, out: 1.8, up: 1.8, fall: 0.7, life: 0.7 }));
      is.tasks.after(0.5, () => { api.carried[w] = Math.min(CARRY, Math.max(api.carried[w], n)); h.jolt(0, 0, 1.6); is.sound.play('pop', { x: h.pos.x, z: h.pos.z }); });
    },
    build(w) {
      const h = is.heroes[w];
      let k = 0;
      while (api.carried[w] > 0 && sent < ALL) {
        // House and arch are never begun with one load.
        if (k && sent === ALL_HOUSE) break;
        const f = air.find((g) => g.t >= 1);
        if (!f) break;
        f.t = 0;
        f.wait = k * 0.22;
        f.to = sent++;
        f.hue = ink[w].left > 0 ? ink[w].hex : ICE[f.to % 3]!;
        seatOf(w, api.carried[w]! - 1, f.from);
        api.carried[w]--;
        k++;
      }
      h.jolt(-1.6);
      is.folk.stay(w, 2);
      is.sound.play('whoosh', { x: h.pos.x, z: h.pos.z });
    },
    finish() {
      for (let i = 0, n = ALL_HOUSE - sent; i < n; i++) is.tasks.after(0.9 + i * 0.2, () => {
        const f = air.find((g) => g.t >= 1);
        if (!f || sent >= ALL_HOUSE) return;
        f.t = f.wait = 0;
        f.to = sent++;
        f.hue = ICE[f.to % 3]!;
        f.from.set(HOUSE.x + 3.4, hy + 1, HOUSE.z + 1.6);
      });
    },
  };
  hub.works = api;
  let move = (): void => {};
  const CLIFF_Y = (): number => is.ground.height(CLIFF.x, CLIFF.z);

  /** Where block n rides: in the bed, or in two neat rows on her back. */
  function seatOf(w: Who, n: number, out: Vector3): void {
    const h = is.heroes[w];
    out.set((n % 2) * 0.62 - 0.31, w === 'truck' ? 0.5 + (n >> 1) * 0.5 : 2.15 + (n >> 1) * 0.42, w === 'truck' ? -0.85 : -0.25);
    out.applyAxisAngle(o.up, h.heading).add(h.pos);
  }
  const landed = (n: number, hue: number): void => {
    hues[n] = hue;
    api.placed = Math.max(api.placed, n + 1);
    is.save.set('blocks', hues.slice(0, api.placed).map((v) => v ?? ICE[0]));
    p.setFromMatrixPosition(spots[n]!);
    is.sound.play('iceput', { x: p.x, z: p.z, pitch: note(n % 8) / 523.25 });
    is.fx.burst('star', p.x, p.y + 0.4, p.z, { n: 5, color: [0xffffff, 0xbfe6fb], size: 0.17, out: 1.4, up: 1.6, fall: 0.3, life: 0.7 });
    if (wall && !wall.on && api.placed > 3) { wall.on = true; is.ground.collidersChanged(); }
    if (n === ALL_HOUSE - 1 || n === ALL - 1) {
      const x = n < ALL_HOUSE ? HOUSE.x : sx, z = n < ALL_HOUSE ? HOUSE.z : sz;
      is.sound.play('chime', { x, z });
      for (let i = 0; i < 4; i++) is.tasks.after(i * 0.3, () => is.fx.burst(i % 2 ? 'heart' : 'star', x, p.y + 1, z, { n: 10, color: SOFT, size: 0.24, out: 3, up: 3, fall: 0.3, life: 1.3 }));
      cheerNear(is, x, z, 10);
      if (n === ALL_HOUSE - 1 && door) { const d = door; d.visible = true; is.tasks.tween(0.6, (k) => d.scale.setScalar(Math.max(0.01, k)), null, easeOutBack); }
      warm = 1;
      move();
    }
  };
  /** Knock, knock: the light inside changes its colour, and whoever is at home answers. */
  const answer = (w: Who): void => {
    api.knocks++;
    warm = 1;
    doorHue = (doorHue + 1) % SOFT.length;
    is.heroes[w].jolt(1.2);
    is.sound.play('knock', { x: HOUSE.x, z: HOUSE.z });
    is.tasks.after(0.35, () => {
      is.sound.play(api.knocks % 2 ? 'peep' : 'hum', { x: HOUSE.x, z: HOUSE.z });
      is.fx.burst(api.knocks % 3 ? 'heart' : 'star', HOUSE.x, hy + 1, HOUSE.z + 2.3, { n: 8, color: SOFT[doorHue]!, size: 0.24, out: 1.4, up: 2.2, fall: 0.2, life: 1.2 });
      let best = null, bd = 12;
      for (const f of is.folk.friends) { const d = Math.hypot(f.x - HOUSE.x, f.z - HOUSE.z); if (d < bd) { bd = d; best = f; } }
      best?.joy(1.4);
      hub.chicks?.cheer();
    });
  };

  let n = 0;
  const put = (hex: number): void => { mesh.setMatrixAt(n, m); mesh.setColorAt(n++, c.set(hex)); };
  return {
    id: 'iceworks',
    update(dt) {
      warm = Math.max(0, warm - dt * 0.25);
      for (let i = 0; i < air.length; i++) {
        const f = air[i]!;
        if (f.t >= 1) continue;
        if ((f.wait -= dt) > 0) continue;
        f.t += dt * 1.5;
        if (f.t >= 1) landed(f.to, f.hue);
      }
    },
    draw() {
      n = 0;
      if (open && inView(is, HOUSE.x, HOUSE.z, 3)) for (let i = 0; i < Math.min(ALL_HOUSE, api.placed); i++) { m.copy(spots[i]!); put(hues[i] ?? ICE[0]); }
      if (open && inView(is, sx, sz, 3)) for (let i = ALL_HOUSE; i < api.placed; i++) { m.copy(spots[i]!); put(hues[i] ?? ICE[0]); }
      for (let i = 0; i < air.length; i++) {
        const f = air[i]!;
        if (f.t >= 1) continue;
        spots[f.to]!.decompose(p, q, s);
        const k = easeInOut(Math.max(0, f.t));
        a0.copy(f.from).lerp(p, k);
        a0.y += Math.sin(k * Math.PI) * 2.6;
        e.set(0, (1 - k) * 4, 0);
        m.compose(a0, q.multiply(new_.setFromEuler(e)), s.multiplyScalar(0.6 + 0.4 * k));
        put(f.hue);
      }
      for (let k = 0; k < 2; k++) {
        const w = WHO[k]!, h = is.heroes[w];
        for (let i = 0; i < api.carried[w]; i++) {
          seatOf(w, i, p);
          m.compose(p, q.setFromEuler(e.set(0, h.heading, 0)), s.set(0.56, 0.42, 0.7));
          put(ink[w].left > 0 ? ink[w].hex : ICE[i % 3]!);
        }
      }
      mesh.count = n;
      mesh.visible = n > 0;
      if (n) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true; }
      if (glow.length) {
        const done = api.houseDone ? 1 : 0, hue = SOFT[doorHue]!;
        is.fx.light(glow[0]!, HOUSE.x, hy + 1.3, HOUSE.z + 0.4, 3.6 * done + 0.01, doorHue ? hue : 0xffc070, false, 0.5 + warm * 0.5);
        is.fx.light(glow[1]!, HOUSE.x, hy + 0.2, HOUSE.z + 2.6, 2.4 * done + 0.01, doorHue ? hue : 0xffb050, true, 0.6 + warm * 0.6);
        is.fx.light(glow[2]!, sx, sy + 2.4, sz, (api.allDone ? 3 : 0) + 0.01, 0x9fd0ff, false, 0.5);
      }
    },
    state: () => ({ open, placed: api.placed, carried: { ...api.carried }, knocks: api.knocks }),
  };
};
/** Scratch for turning a flying block. */
const new_ = new Quaternion();

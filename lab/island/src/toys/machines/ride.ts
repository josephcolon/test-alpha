/**
 * A machine that was built in the workshop stands beside its door and can be driven. Whoever hops on
 * keeps all their own ways of steering: the machine is simply under them. The big button hops off
 * again, and so does pointing at anything that needs hands or hooves. It never blocks a way: one can
 * push through it when it is parked.
 */
import { BufferAttribute, BufferGeometry, Group, Mesh, type Object3D } from 'three';
import { projectOf } from '../../bench/index.ts';
import { easeInOut } from '../../core/math.ts';
import { WHO, other, type Who } from '../../core/types.ts';
import type { Island, Toy } from '../../island.ts';
import type { Shape } from '../../isles/home/pool.ts';
import { simplify } from '../../isles/home/simplify.ts';
import { newGoal } from '../../life/wishes.ts';
import type { Act } from '../../play/interact.ts';
import { toyMat } from '../../render/toy.ts';
import { addIcon } from '../../ui/icons.ts';
import { aboard, inView } from '../build/shared.ts';

addIcon('hop-off', '<rect x="4" y="40" width="30" height="14" rx="6" fill="#ffc94d"/><circle cx="12" cy="55" r="6" fill="#5b5470"/><circle cx="27" cy="55" r="6" fill="#5b5470"/><path d="M20 32c4-18 22-20 28 2" stroke="#ff8a7a" stroke-width="6" stroke-linecap="round" fill="none"/><path d="M38 32h20L49 48z" fill="#ff8a7a"/>');

/** What a machine does while it is driven. */
export interface Work {
  /** It has moved `way` units since the last call. */
  drive(x: number, z: number, yaw: number, way: number, who: Who): void;
  /** New choices: another tool, other prints. */
  wear?(choices: Record<string, unknown>): void;
  /** Every step while somebody drives. */
  update?(dt: number, x: number, z: number, yaw: number): void;
  /** Hopping off, or the isle closes. */
  stop?(): void;
  /** Something of its own for the button, before hopping off. */
  act?: Act;
  state?(): unknown;
}
export interface RideSpec {
  id: string;
  /** Project that makes it, and the door behind which it is made. */
  project: string;
  door: string;
  icon: string;
  /** Size of its longest side, and how many corners it may have. */
  wide: number;
  corners: number;
  /** Corners from far away, for an isle that is already full. */
  few?: number;
  /** Turned round the upright axis before it is used. */
  turn?: number;
  /** Where the driver sits, and how big a driver is on it. */
  seat: { y: number; z: number; size: number };
}

const LEGS = ['legFL', 'legFR', 'legBL', 'legBR'], HOP = 0.55;

export function geometryOf(s: Shape): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(s.pos, 3));
  g.setAttribute('normal', new BufferAttribute(s.nor, 3));
  g.setAttribute('color', new BufferAttribute(s.col, 3));
  g.setAttribute('pat', new BufferAttribute(s.pat, 4));
  g.setIndex(Array.from(s.index));
  return g;
}

const offs = new WeakMap<Island, ((w: Who) => void)[]>();
/** A step with a machine is over: whoever still sits in one gets out, and nothing of it is offered in the next step. */
export function letOff(is: Island): void { for (const f of offs.get(is) ?? []) for (const w of WHO) f(w); }
/** For the steps in which one drives: whoever sits at the wheel is there already, and the big button drives on. */
export const wheel = (is: Island) => ({ button: 'drive-on', near: (w: Who): number | undefined => (is.party.atWork[w] ? 99 : undefined), help: (w: Who): void => { for (const v of [w, other(w)]) { const go = is.interact.verbs.find((k) => k.id === 'drive-on' && k.who === v); if (go?.can?.(v)) { go.run(v); return; } } } });
const ahead = newGoal();

export function installRide(is: Island, o: RideSpec, work: Work): Toy {
  const def = projectOf(o.project), kind = def?.kind ?? o.project, root = new Group(), mesh = new Mesh(new BufferGeometry(), toyMat), spot = { x: 0, z: 0 };
  let near = mesh.geometry, far = near;
  mesh.receiveShadow = true;
  root.add(mesh);
  root.visible = false;
  is.scene.add(root);
  is.props.stand(root, [0, 0.5, 0], [o.wide * 0.3, 0.6, o.wide * 0.42]);
  let on = false, by: Who | null = null, t = 0, rides = 0, x = 0, z = 0, yaw = 0, was = { x: 0, z: 0 }, gone = 0, rest = 0;

  /** The round shadow of the machine is enough for both: the driver throws none of its own while it sits there. */
  const shades: Mesh[] = [];
  const shade = (w: Who | null): void => {
    for (const m of shades) m.castShadow = true;
    shades.length = 0;
    if (w) is.heroes[w].rig.root.traverse((m) => { if (m instanceof Mesh && m.castShadow) { m.castShadow = false; shades.push(m); } });
  };

  const build = (choices: Record<string, unknown>): void => {
    if (!def?.show) return;
    let from: Object3D | null = null;
    try {
      from = new Group();
      const model = def.show(choices);
      model.rotation.y = o.turn ?? 0;
      from.add(model);
      const s = simplify(from, o.corners, o.wide), small = o.few ? simplify(from, o.few, o.wide) : s;
      if (!s || !small) return;
      near.dispose();
      far.dispose();
      near = mesh.geometry = geometryOf(s);
      far = small === s ? near : geometryOf(small);
      on = thing.on = true;
      work.wear?.(choices);
    } catch (e) {
      console.error('no ' + o.id + ' outside', e);
    } finally {
      from?.traverse((m) => { if (m instanceof Mesh && !m.userData.shared) m.geometry.dispose(); });
    }
  };
  const park = (): void => {
    thing.x = x;
    thing.z = z;
    thing.y = is.ground.height(x, z) + 0.9;
  };
  /** Beside its door, brand new. */
  const home = (): void => {
    const p = is.doors.get(o.door)?.beside;
    if (!p) return;
    is.ground.nearestOpen(p.x, p.z + 0.4, 1.1, spot);
    x = spot.x;
    z = spot.z;
    yaw = 0.5;
    park();
  };

  const hopOn = (w: Who): void => {
    const h = is.heroes[w];
    if (by || !on || h.busy || h.mount || aboard[w]) return;
    by = w;
    aboard[w] = true;
    t = 0;
    rides++;
    h.halt();
    was.x = x;
    was.z = z;
    thing.on = false;
    shade(w);
    const x0 = h.pos.x, z0 = h.pos.z;
    h.carried = true;
    is.sound.play('whoosh', { x, z });
    is.tasks.tween(HOP, (k) => {
      h.pos.x = x0 + (x - x0) * k;
      h.pos.z = z0 + (z - z0) * k;
      h.pos.y = is.ground.height(h.pos.x, h.pos.z);
      h.face(x + Math.sin(yaw) * 4, z + Math.cos(yaw) * 4, 1 / 60, 10);
    }, () => {
      h.carried = false;
      h.put(x, z, yaw);
      h.jolt(1.2);
      is.sound.play('honk', { x, z, pitch: 1.35, gain: 0.6 });
      is.fx.burst('star', x, h.pos.y + 1.6, z, { n: 10, color: [0xffe28a, 0xffffff], size: 0.18, out: 1.8, up: 2.2, fall: 0.3, life: 0.9 });
    });
  };
  const hopOff = (then: (() => void) | null = null): void => {
    const w = by;
    if (!w) return;
    const h = is.heroes[w], s = Math.sin(h.heading + 1.4), c = Math.cos(h.heading + 1.4);
    x = h.pos.x;
    z = h.pos.z;
    yaw = h.heading;
    by = null;
    rest = 0.8;
    work.stop?.();
    h.halt();
    h.carried = true;
    is.ground.nearestOpen(x + s * 2.1, z + c * 2.1, 0.9, spot);
    const x1 = spot.x, z1 = spot.z, y0 = h.pos.y + o.seat.y, y1 = is.ground.height(x1, z1), root3 = h.rig.root;
    is.sound.play('whoosh', { x, z, pitch: 1.2 });
    is.tasks.tween(HOP, (k) => {
      h.pos.set(x + (x1 - x) * k, y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * 0.8, z + (z1 - z) * k);
      root3.scale.setScalar(o.seat.size + (1 - o.seat.size) * k);
    }, () => {
      root3.scale.setScalar(1);
      shade(null);
      h.carried = false;
      aboard[w] = false;
      h.put(x1, z1);
      h.jolt(0, 0, 2.2);
      thing.on = true;
      then?.();
    });
    park();
    is.save.set('ride:' + o.id, [+x.toFixed(1), +z.toFixed(1), +yaw.toFixed(2)]);
  };

  const leave = (w: Who): void => { if (by === w) hopOff(); }, all = offs.get(is);
  if (all) all.push(leave); else offs.set(is, [leave]);

  const act: Act = { icon: o.icon, can: (w) => on && !by && rest <= 0 && !aboard[w] && is.heroes[other(w)].mount !== is.heroes[w], run: hopOn };
  const thing = is.interact.add({ id: 'ride-' + o.id, x: 0, y: 0, z: 0, size: 1.6, reach: 2.6, rank: 3, on: false, acts: { truck: act, unicorn: act } });
  for (const w of WHO) {
    is.interact.addVerb({
      id: 'off-' + o.id, who: w, rank: 9,
      icon: () => (work.act?.can?.(w) ? (typeof work.act.icon === 'function' ? work.act.icon(w) : work.act.icon) : 'hop-off'),
      can: () => by === w && t > HOP + 0.4,
      run: () => { if (work.act?.can?.(w)) work.act.run(w); else hopOff(); },
    });
    // The way itself is the step: one press, and it drives the next stretch by itself. A finger leads it elsewhere at any time.
    is.interact.addVerb({
      id: 'drive-on', who: w, rank: 8, icon: o.icon, can: () => by === w && t > HOP + 0.05 && is.adventures.guiding && is.adventures.current?.drive === true,
      run: () => {
        const h = is.heroes[w], s = Math.sin(h.heading), c = Math.cos(h.heading);
        is.adventures.current!.target(w, ahead);
        h.jolt(1.6);
        is.sound.play('honk', { x, z, pitch: 1.35, gain: 0.5 });
        // A puff from the chimney and earth from the wheels: seen at once, also while it rolls already.
        is.fx.burst('dot', x + s * 0.9, h.pos.y + 2.3, z + c * 0.9, { n: 7, color: [0xffffff, 0xe9e4f5], size: 0.42, out: 0.8, up: 2.4, fall: -0.02, life: 0.9 });
        is.fx.burst('dot', x - s * 1.3, h.pos.y + 0.3, z - c * 1.3, { n: 8, color: [0xffe28a, 0xffffff], size: 0.24, out: 2.2, up: 1.6, life: 0.6 });
        h.goTo(ahead.x, ahead.z, { stop: ahead.stop });
      },
    });
    // Going to do something somewhere: drive there, hop off, and do it.
    const h = is.heroes[w], go = h.goTo.bind(h);
    h.goTo = (gx, gz, p = {}) => {
      const then = p.then;
      if (by !== w || !then) { go(gx, gz, p); return; }
      go(gx, gz, { ...p, then: () => { if (by === w) hopOff(then); else then(); } });
    };
  }

  const last = is.made.last(kind), kept = is.save.get<unknown>('ride:' + o.id, null);
  if (last) {
    build(last.choices);
    home();
    if (Array.isArray(kept) && kept.length === 3 && kept.every((n) => Number.isFinite(n))) {
      is.ground.nearestOpen(kept[0] as number, kept[1] as number, 1, spot);
      x = spot.x;
      z = spot.z;
      yaw = kept[2] as number;
      park();
    }
  }
  is.events.on('made', ({ thing: m }) => {
    if (m.kind !== kind) return;
    if (by) hopOff();
    build(m.choices);
    home();
  });
  is.onLeave(() => { work.stop?.(); near.dispose(); far.dispose(); });

  return {
    id: 'ride-' + o.id,
    update(dt) {
      rest = Math.max(0, rest - dt);
      if (!by) {
        // Parked: whoever stands inside it is eased out, but may push through.
        for (let i = 0; on && i < 2; i++) {
          const h = is.heroes[WHO[i]!], dx = h.pos.x - x, dz = h.pos.z - z, d = Math.hypot(dx, dz);
          if (d < 1.2 && d > 0.01 && !h.busy && !h.mount) h.shove((dx / d) * 9 * dt, (dz / d) * 9 * dt);
        }
        return;
      }
      t += dt;
      const h = is.heroes[by];
      if (t < HOP + 0.05 || h.carried) return;
      if (is.heroes[other(by)].mount === h) { hopOff(); return; }
      x = h.pos.x;
      z = h.pos.z;
      yaw = h.heading;
      const way = Math.hypot(x - was.x, z - was.z);
      was.x = x;
      was.z = z;
      // A jump of the whole world (the bubble) is not a way that was driven.
      if (way > 0.001 && way < 1) { gone += way; work.drive(x, z, yaw, way, by); }
      work.update?.(dt, x, z, yaw);
    },
    draw() {
      root.visible = on && inView(is, x, z, 3);
      if (!root.visible) return;
      // Two children far apart: the picture is wide and full, and the machine only thumb high.
      mesh.geometry = is.camera.dist > 23.5 ? far : near;
      let y = is.ground.height(x, z, by ? is.heroes[by].pos.y + 0.5 : 99);
      if (by) {
        const h = is.heroes[by], R = h.rig.root, k = easeInOut(Math.min(1, t / HOP));
        if (t >= HOP) y = h.pos.y;
        // The hero is drawn where its own feet are; the seat lifts it from there.
        R.scale.setScalar(1 + (o.seat.size - 1) * k);
        R.position.set(h.pos.x + Math.sin(h.heading) * o.seat.z * k, h.pos.y + o.seat.y * k + Math.sin(k * Math.PI) * 1.2, h.pos.z + Math.cos(h.heading) * o.seat.z * k);
        if (by === 'unicorn') for (let i = 0; i < 4; i++) h.part[LEGS[i]!]!.rotation.x = i < 2 ? -0.5 : -1.3;
        const go = Math.min(1, Math.abs(h.speed) / 5);
        y += Math.abs(Math.sin(gone * 2.4)) * 0.05 * go;
        root.rotation.z = Math.sin(gone * 1.7) * 0.025 * go;
      } else root.rotation.z = 0;
      root.position.set(x, y, z);
      root.rotation.y = yaw;
    },
    state: () => ({ on, by, rides, x: +x.toFixed(1), z: +z.toFixed(1), gone: +gone.toFixed(1), triangles: (mesh.geometry.getIndex()?.count ?? 0) / 3, work: work.state?.() ?? null }),
  };
}

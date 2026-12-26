/** What the machines from the workshops do outside: the tractor, the snow machine, the crane. */
import { InstancedMesh, Color, Matrix4, Object3D } from 'three';
import { PRINT_COLOR, readSnow, type Print } from '../../bench/projects/machines/snow.ts';
import type { InstallToy } from '../../island.ts';
import { farmOf } from '../../isles/farm/hub.ts';
import type { Body } from '../../play/physics.ts';
import { shapeBadge } from '../../bench/shapes.ts';
import { Builder, instances } from '../../render/toy.ts';
import { addIcon } from '../../ui/icons.ts';
import { installRide } from './ride.ts';

addIcon('put-down', '<path d="M32 4v22" stroke="#5b5470" stroke-width="5" stroke-linecap="round"/><rect x="18" y="24" width="28" height="22" rx="6" fill="#ffc94d"/><path d="M6 58h52" stroke="#7fcf7a" stroke-width="7" stroke-linecap="round"/><path d="M52 24v18m-6-6 6 7 6-7" stroke="#ff8a7a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>');

/** The tractor turns the soil, sows as it goes, waters what is sown, and what is ripe jumps out. */
export const installTractor: InstallToy = (is) => {
  const { crops } = farmOf(is), S = is.sand;
  let since = 0, row = 0, kind = is.rng.int(0, 4), sown = 0, watered = 0, picked = 0;
  // Asked often while it drives: made once.
  const ready = (i: number): boolean => crops.ripe(i), grows = (i: number): boolean => crops.kind[i]! >= 0, dry = (i: number): boolean => crops.thirsty(i) && crops.size[i]! >= 0.3;
  return installRide(is, { id: 'tractor', project: 'tractor-shop', door: 'barn', icon: 'tractor', wide: 2.9, corners: 760, seat: { y: 1.62, z: -0.5, size: 0.5 } }, {
    drive(x, z, yaw, way, who) {
      since += way;
      if (since < 0.45) return;
      since = 0;
      // Everything happens a little behind the wheels, where the tools hang.
      const bx = x - Math.sin(yaw) * 1.5, bz = z - Math.cos(yaw) * 1.5;
      if (S.sample(S.loose, bx, bz) < 0.4) return;
      const ripe = crops.find(x, z, ready, 1.3);
      if (ripe >= 0) { if (crops.pick(ripe, null)) picked++; return; }
      if (crops.find(bx, bz, grows, 1) < 0) {
        const sx = Math.cos(yaw), sz = -Math.sin(yaw);
        for (let k = -1; k <= 1; k += 2) S.dig(bx + sx * 0.6 * k, bz + sz * 0.6 * k, 0.5, 0.14);
        S.pile(bx, bz, 0.6, 0.1);
        crops.till(bx, bz, 1.35, false);
        is.fx.burst('dot', bx, is.ground.height(bx, bz) + 0.2, bz, { n: 2, color: 0xb98468, size: 0.2, out: 1.2, up: 1.2, life: 0.5 });
        is.sound.play('sand', { x: bx, z: bz, gain: 0.35, pitch: 0.8 });
        // A few metres of one kind, then the next: a field in stripes.
        if (++row % 9 === 0) kind = (kind + 1) % 5;
      } else if (crops.find(bx, bz, dry, 1.4) >= 0) {
        watered += crops.water(bx, bz, 1.5, 0.5, who);
        is.fx.burst('drop', bx, is.ground.height(bx, bz) + 0.9, bz, { n: 4, color: [0x9fd6ff, 0xffffff], size: 0.11, out: 1.4, up: 1.4, fall: 0.9, life: 0.6 });
      }
      sown += crops.sow(bx - Math.sin(yaw) * 0.6, bz - Math.cos(yaw) * 0.6, 1.3, kind, 0, who);
    },
    state: () => ({ sown, watered, picked }),
  });
};

/** The snow machine leaves the pictures that sit on its belts, all over the white isle. */
const PRINTS = 44, STEP = 1.75;
export const installSnowcat: InstallToy = (is) => {
  const S = is.sand, at = new Object3D(), slope = { x: 0, z: 0 }, c = new Color(), nothing = new Matrix4().makeScale(0, 0, 0);
  const stamps = new Map<Print, InstancedMesh>();
  let prints: Print[] = ['star'], since = 0, n = 0;
  /** One mesh for each picture that is on the belts, two at most: they cost a drawing call each. */
  const meshOf = (p: Print): InstancedMesh => {
    let m = stamps.get(p);
    if (!m) {
      m = instances(new Builder().add(shapeBadge(p, 0.62, 0.05, 20), 0xffffff, { rot: [-Math.PI / 2, 0, 0] }).build(), PRINTS);
      m.count = PRINTS;
      m.castShadow = false;
      m.receiveShadow = true;
      m.frustumCulled = false;
      for (let i = 0; i < PRINTS; i++) { m.setMatrixAt(i, nothing); m.setColorAt(i, c.set(PRINT_COLOR[p]).lerp(WHITE, 0.45)); }
      is.scene.add(m);
      stamps.set(p, m);
    }
    return m;
  };
  return installRide(is, { id: 'snowcat', project: 'snow-machine', door: 'shop', icon: 'snowcat', wide: 2.9, corners: 900, seat: { y: 1.5, z: -0.1, size: 0.5 } }, {
    wear(choices) {
      const own = [...new Set(readSnow(choices).prints)].slice(0, 2);
      prints = own.length ? own : ['star'];
      for (const [p, m] of stamps) if (!prints.includes(p)) { m.removeFromParent(); m.dispose(); m.geometry.dispose(); stamps.delete(p); }
    },
    drive(x, z, yaw, way) {
      since += way;
      if (since < STEP) return;
      since = 0;
      const bx = x - Math.sin(yaw) * 1.7, bz = z - Math.cos(yaw) * 1.7;
      if (is.ground.depth(bx, bz) > 0.02 || is.ground.deckAt(bx, bz)) return;
      // In deep snow the belts press a smooth bed first.
      if (S.sample(S.loose, bx, bz) > 0.4) S.dig(bx, bz, 1.1, 0.1);
      const k = n % prints.length, m = meshOf(prints[k]!), i = Math.floor(n / prints.length) % PRINTS;
      n++;
      is.ground.slope(bx, bz, is.ground.height(bx, bz) + 0.5, slope);
      at.position.set(bx, is.ground.height(bx, bz) + 0.05, bz);
      at.rotation.set(0, yaw, 0);
      at.rotateX(-Math.atan(slope.x * Math.sin(yaw) + slope.z * Math.cos(yaw)));
      at.updateMatrix();
      m.setMatrixAt(i, at.matrix);
      m.instanceMatrix.needsUpdate = true;
      is.sound.play('pop', { x: bx, z: bz, gain: 0.35, pitch: 0.9 + (n % 5) * 0.12 });
      is.fx.burst('dot', bx, at.position.y + 0.1, bz, { n: 4, color: 0xffffff, size: 0.2, out: 1.3, up: 0.9, life: 0.5 });
    },
    state: () => ({ prints: n, kinds: prints }),
  });
};
const WHITE = new Color(1, 1, 1);

/** The crane on wheels: what lies about loose hops onto its hook, rides along and is put down anywhere. */
const HOOK = 1.65, LOW = 1.4;
export const installCrane: InstallToy = (is) => {
  let load: Body | null = null, swing = 0, push = 0, lastYaw = 0, rest = 0, rise = 0, lifted = 0;
  const down = (): void => {
    const b = load;
    if (!b) return;
    load = null;
    rest = 1.2;
    b.held = false;
    b.vx = b.vz = 0;
    b.vy = -0.5;
    is.sound.play('boop', { x: b.x, z: b.z });
  };
  return installRide(is, { id: 'crane', project: 'tall-machine', door: 'station', icon: 'tallcrane', wide: 4.4, corners: 760, few: 470, turn: -Math.PI / 2, seat: { y: 0.75, z: -1.15, size: 0.5 } }, {
    drive() {},
    update(dt, x, z, yaw) {
      rest -= dt;
      const fx = Math.sin(yaw), fz = Math.cos(yaw), hx = x + fx * HOOK, hz = z + fz * HOOK;
      if (!load) {
        if (rest > 0) return;
        for (let i = 0; i < is.physics.bodies.length; i++) {
          const b = is.physics.bodies[i]!;
          if (!b.on || b.held || b.shape === 'float' || b.r > 0.95 || b.mass > 6 || Math.hypot(b.x - hx, b.z - hz) > 1.25) continue;
          load = b;
          b.held = true;
          rise = 0;
          lifted++;
          is.sound.play('chime', { x: hx, z: hz, gain: 0.5 });
          is.fx.burst('star', b.x, b.y + 0.4, b.z, { n: 7, color: [0xffe28a, 0xffffff], size: 0.16, out: 1.3, up: 1.6, life: 0.7 });
          break;
        }
        lastYaw = yaw;
        return;
      }
      // It swings on its rope when the crane turns.
      push += (Math.atan2(Math.sin(yaw - lastYaw), Math.cos(yaw - lastYaw)) * 26 - swing * 22 - push * 1.6) * dt;
      lastYaw = yaw;
      swing = Math.max(-0.5, Math.min(0.5, swing + push * dt));
      rise = Math.min(1, rise + dt * 2);
      const b = load, y = is.ground.height(x, z) + LOW;
      b.x += (hx + fz * swing - b.x) * Math.min(1, dt * 14);
      b.z += (hz - fx * swing - b.z) * Math.min(1, dt * 14);
      b.y += (y - b.y) * rise * Math.min(1, dt * 10);
      b.vx = b.vz = b.vy = 0;
    },
    stop: down,
    act: { icon: 'put-down', can: () => load !== null, run: down },
    state: () => ({ load: load?.id ?? null, lifted }),
  });
};

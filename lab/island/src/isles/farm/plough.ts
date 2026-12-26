/**
 * The little red plough at the gate of the field. Whoever backs up to it takes it along, truck or
 * unicorn, and from then on every way over the field is a furrow: the soil parts under the shares
 * and lies in ridges on both sides. Nothing has to be pressed.
 */
import { Group, Mesh } from 'three';
import { damp } from '../../core/math.ts';
import type { Who } from '../../core/types.ts';
import type { InstallToy } from '../../island.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, toyMat } from '../../render/toy.ts';
import { aboard, inView } from '../../toys/build/shared.ts';
import { addIcon } from '../../ui/icons.ts';
import { SAND } from '../../world/land.ts';
import { farmOf } from './hub.ts';
import { PLACES } from './land.ts';

addIcon('plough', '<path d="M2 54c6-8 12-8 18 0 6-8 12-8 18 0 6-8 12-8 18 0l4 6H2z" fill="#9a6d52"/><path d="M8 20h40" stroke="#ff8a7a" stroke-width="7" stroke-linecap="round"/><path d="M16 22c0 12-3 18-9 24M31 22c0 12-3 18-9 24M46 22c0 12-3 18-9 24" stroke="#8f8aa8" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="53" cy="24" r="8" fill="#ffc94d"/>');
addIcon('unhitch', '<path d="M6 46h22" stroke="#ff8a7a" stroke-width="8" stroke-linecap="round"/><path d="M44 46h14" stroke="#7cc8ee" stroke-width="8" stroke-linecap="round"/><path d="M36 14v14M26 18l6 9M46 18l-6 9" stroke="#ffc94d" stroke-width="5" stroke-linecap="round"/>');

function model(): Builder {
  const b = new Builder();
  b.box(1.9, 0.18, 0.24, 0.08, PAL.coral, { at: [0, 0.72, 0] }).box(0.18, 0.18, 1.3, 0.07, PAL.coral, { at: [0, 0.66, 0.72], rot: [0.12, 0, 0] });
  for (const x of [-0.7, 0, 0.7]) b.box(0.13, 0.62, 0.16, 0.05, PAL.metal, { at: [x, 0.42, -0.04] }).cone(0.24, 0.5, 0xb9bfd2, { at: [x, 0.12, 0.08], rot: [Math.PI / 2 + 0.5, 0, 0], scale: [1, 1, 0.5], seg: 6 });
  for (const s of [-1, 1]) b.ring(0.32, 0.1, PAL.sun, { at: [s * 1.08, 0.34, 0], rot: [0, Math.PI / 2, 0], seg: 14 }).tube(0.09, 0.09, 0.18, PAL.cream, { at: [s * 1.08, 0.34, 0], rot: [0, 0, Math.PI / 2], seg: 8 });
  return b.eye(0.13, [-0.26, 0.86, 0.13]).eye(0.13, [0.26, 0.86, 0.13]);
}

export const installPlough: InstallToy = (is) => {
  const farm = farmOf(is), home = { x: PLACES.gate.x + 2.6, z: PLACES.gate.z + 0.6 }, root = new Group(), mesh = new Mesh(model().build().geometry, toyMat);
  mesh.receiveShadow = true;
  root.add(mesh);
  is.scene.add(root);
  is.props.stand(root, [0, 0.4, 0.2], [0.95, 0.4, 0.7]);
  const kept = is.save.record<unknown>('plough');
  let x = Number.isFinite(kept.x) ? (kept.x as number) : home.x, z = Number.isFinite(kept.z) ? (kept.z as number) : home.z, yaw = 0.7, by: Who | null = null, gone = 0, furrows = 0, dip = 0, rest = 0;
  is.ground.nearestOpen(x, z, 0.8, home);
  x = home.x;
  z = home.z;

  const act = {
    icon: 'plough', can: (): boolean => by === null && rest <= 0,
    run: (w: Who): void => { by = w; is.heroes[w].jolt(1.4); is.sound.play('knock', { x, z }); is.fx.burst('star', x, 1.2, z, { n: 8, color: [0xffd86e, 0xffffff], size: 0.18, out: 1.6, up: 2, life: 0.8 }); },
  };
  const thing = is.interact.add({ id: 'plough', x, y: 0.6, z, size: 1.2, reach: 3, rank: 1.25, acts: { truck: act, unicorn: act } });
  const leave = (w: Who): void => {
    if (by !== w) return;
    by = null;
    rest = 1.5;
    is.save.set('plough', { x: +x.toFixed(1), z: +z.toFixed(1) });
    is.sound.play('pop', { x, z, pitch: 0.7 });
  };
  for (const w of ['truck', 'unicorn'] as const) is.interact.addVerb({ id: 'unhitch', who: w, rank: 1.06, icon: 'unhitch', can: () => by === w && !aboard[w], run: () => leave(w) });
  const inside = (px: number, pz: number): boolean => px > SAND.x0 && px < SAND.x1 && pz > SAND.z0 && pz < SAND.z1 && is.sand.sample(is.sand.loose, px, pz) > 0.4;

  return {
    id: 'plough',
    update(dt) {
      rest = Math.max(0, rest - dt);
      if (by) {
        const h = is.heroes[by];
        if (aboard[by] || h.mount) leave(by);
        else {
          // A trailer: it turns towards the hitch and keeps its distance.
          const hx = h.pos.x - h.fx * (by === 'truck' ? 1.5 : 1.2), hz = h.pos.z - h.fz * (by === 'truck' ? 1.5 : 1.2), dx = hx - x, dz = hz - z, d = Math.hypot(dx, dz) || 1;
          yaw = Math.atan2(dx, dz);
          if (d > 5) { x = hx - (dx / d) * 1.3; z = hz - (dz / d) * 1.3; } else if (d > 1.3) { const go = d - 1.3; x += (dx / d) * go; z += (dz / d) * go; if (h.depth < 0.1) gone += go; }
          const deep = inside(x, z);
          dip = damp(dip, deep ? 0.16 : -0.1, 6, dt);
          if (deep) h.limit = Math.min(h.limit, 0.72);
          if (gone > 0.42) { gone = 0; if (deep) furrow(); }
        }
      } else dip = damp(dip, 0, 5, dt);
      thing.x = x;
      thing.z = z;
      thing.y = is.ground.height(x, z) + 0.6;
    },
    draw() {
      root.visible = inView(is, x, z, 2);
      root.position.set(x, is.ground.height(x, z) - dip, z);
      root.rotation.y = yaw;
    },
    state: () => ({ x: +x.toFixed(1), z: +z.toFixed(1), by, furrows }),
  };

  /** Three shares: two valleys and the ridges beside them, along whatever way the child takes. */
  function furrow(): void {
    const sx = Math.cos(yaw), sz = -Math.sin(yaw), S = is.sand;
    // Over what is growing the shares lift by themselves: nobody ploughs up a carrot.
    if (farm.crops.find(x, z, (i) => farm.crops.kind[i]! >= 0, 1) >= 0) return;
    for (const k of [-0.72, 0.72]) S.dig(x + sx * k, z + sz * k, 0.55, 0.2);
    for (const k of [-1.35, 0, 1.35]) S.pile(x + sx * k, z + sz * k, 0.6, 0.12);
    farm.crops.till(x, z, 1.35, false);
    furrows++;
    is.events.emit('sand', { x, z, volume: 0 });
    is.fx.burst('dot', x, is.ground.height(x, z) + 0.2, z, { n: 3, color: 0xb98468, size: 0.22, out: 1.4, up: 1.3, life: 0.5 });
    is.sound.play('sand', { x, z, gain: 0.4, pitch: 0.8 });
  }
};

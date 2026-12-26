/** What only stands about on the farm, and the scarecrow, who does not only stand about. */
import { Group, Mesh } from 'three';
import type { InstallToy } from '../../island.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, toyMat } from '../../render/toy.ts';
import { inView } from '../../toys/build/shared.ts';
import { addIcon } from '../../ui/icons.ts';
import { CROPS } from './cropmodels.ts';
import { natural } from './goods.ts';
import { goodModels } from './goodsmodels.ts';
import { farmOf } from './hub.ts';
import { HURDLE, KITCHEN, PLACES } from './land.ts';
import { halt } from './trainmodels.ts';
import { STOPS } from './track.ts';

addIcon('dance', '<path d="M32 24v20M12 30h40M32 44l-9 15M32 44l9 15" stroke="#c4925f" stroke-width="7" stroke-linecap="round"/><circle cx="32" cy="15" r="10" fill="#fff3dc"/><path d="M18 10h28L38 1H26z" fill="#ff8a7a"/><path d="M7 14c3-5 3-5 0-10M57 14c-3-5-3-5 0-10" stroke="#ffc94d" stroke-width="4" fill="none" stroke-linecap="round"/>');

function crow(): Builder {
  const b = new Builder();
  b.pill(0.1, 1.9, PAL.woodDark, { at: [0, 0.95, 0], seg: 7 }).pill(0.09, 2.1, PAL.wood, { at: [0, 1.55, 0], rot: [0, 0, Math.PI / 2], seg: 7 });
  b.lathe([[0, 0.75], [0.52, 0.8], [0.4, 1.3], [0.3, 1.75], [0, 1.8]], PAL.sky, { seg: 12 });
  for (const s of [-1, 1]) b.pill(0.17, 0.7, PAL.sky, { at: [s * 0.62, 1.55, 0], rot: [0, 0, Math.PI / 2], seg: 8 }).ball(0.17, 0xf3d27a, { at: [s * 1.1, 1.54, 0], seg: 6 });
  b.box(0.2, 0.2, 0.06, 0.03, PAL.sun, { at: [0.15, 1.2, 0.42] }).box(0.18, 0.18, 0.06, 0.03, PAL.coral, { at: [-0.18, 1.0, 0.48] });
  b.ball(0.37, 0xfff0d2, { at: [0, 2.1, 0], seg: 13 }).ball(0.07, 0xff9d57, { at: [0, 2.08, 0.37], seg: 6 });
  for (const s of [-1, 1]) b.eye(0.075, [s * 0.14, 2.18, 0.32]).ball(0.07, 0xffb3a8, { at: [s * 0.24, 2.02, 0.29], scale: [1, 0.7, 0.4], seg: 6 });
  return b.tube(0.55, 0.58, 0.06, PAL.coral, { at: [0, 2.36, 0], seg: 14 }).cone(0.36, 0.52, PAL.coral, { at: [0, 2.62, 0], rot: [0, 0, 0.12], seg: 12 }).ring(0.35, 0.05, PAL.sun, { at: [0, 2.42, 0], rot: [Math.PI / 2, 0, 0], seg: 12 });
}

/** Everything that never moves, in one drawing: platforms, the hurdle, seed baskets, the wallow's fence. */
export function furniture(near: Builder, far: Builder, height: (x: number, z: number) => number, stops: (id: string) => { x: number; z: number; yaw: number }): void {
  for (const [i, s] of STOPS.entries()) {
    const at = stops(s.id), side = s.id === 'yard' ? 1 : -1, x = at.x + Math.cos(at.yaw) * 2.2 * side, z = at.z - Math.sin(at.yaw) * 2.2 * side;
    halt(s.x > 5 ? far : near, [PAL.sky, PAL.leaf, PAL.sun, PAL.lilac][i]!, x, height(x, z), z);
  }
  // The kitchen's sill with the bowl (mill.ts bakes), and the board under the hay.
  const K = KITCHEN, ky = height(K.x, K.z), H = PLACES.hay, hayY = height(H.x, H.z);
  near.box(1.5, 0.16, 0.8, 0.06, PAL.wood, { at: [K.x, ky + 0.95, K.z] });
  for (const s of [-0.55, 0.55]) near.box(0.14, 0.95, 0.5, 0.05, PAL.woodDark, { at: [K.x + s, ky + 0.47, K.z] });
  near.lathe([[0.16, 0], [0.42, 0.18], [0.5, 0.42], [0.44, 0.42], [0, 0.14]], PAL.sky, { at: [K.x, ky + 1.03, K.z], seg: 14 });
  near.box(4.6, 0.14, 1.9, 0.06, PAL.wood, { at: [H.x, hayY + 0.05, H.z] });
  for (const s of [-1, 1]) near.box(0.2, 1.5, 0.2, 0.07, PAL.coral, { at: [H.x + s * 2.35, hayY + 0.7, H.z - 0.75] }).ball(0.17, PAL.sun, { at: [H.x + s * 2.35, hayY + 1.5, H.z - 0.75], seg: 8 });
  const hy = height(HURDLE.x, HURDLE.z);
  for (const s of [-1, 1]) far.box(0.18, 1, 0.18, 0.06, PAL.cream, { at: [HURDLE.x + s * 1.1, hy + 0.45, HURDLE.z] });
  far.box(2.1, 0.13, 0.13, 0.05, PAL.pink, { at: [HURDLE.x, hy + 0.72, HURDLE.z] }).box(2.1, 0.13, 0.13, 0.05, PAL.sky, { at: [HURDLE.x, hy + 0.4, HURDLE.z] });
  CROPS.forEach((k, i) => {
    const { x, z } = basket(i), y = height(x, z);
    near.lathe([[0, 0], [0.42, 0.02], [0.56, 0.42], [0.5, 0.42], [0.36, 0.2], [0, 0.2]], PAL.wood, { at: [x, y, z], seg: 12 }).ball(0.44, natural(k), { at: [x, y + 0.36, z], scale: [1, 0.35, 1], seg: 10 });
    // What grows out of them, as big as life, on a little post behind.
    near.box(0.1, 1.1, 0.1, 0.03, PAL.woodDark, { at: [x, y + 0.5, z - 0.6] });
    const g = goodModels[k]().geometry.clone(), hex = natural(k);
    near.add(g, hex, { at: [x, y + 1.35, z - 0.6], rot: [0, 0.4, 0] });
  });
}
/** Where the i-th basket of seeds stands. */
export const basket = (i: number): { x: number; z: number } => ({ x: PLACES.gate.x - 8.6 + i * 1.75, z: PLACES.gate.z - 0.1 });

/** Pass a basket, and the next handfuls are that seed. The scarecrow dances for a horn, a whinny or a tap. */
export const installDecor: InstallToy = (is) => {
  const farm = farmOf(is), at = { x: -29, z: 2.4 }, root = new Group(), mesh = new Mesh(crow().build().geometry, toyMat), inside: [number, number] = [-1, -1];
  let dance = 0, dances = 0, beat = 0;
  is.ground.nearestOpen(-16.4, 15.4, 0.6, at);
  root.add(mesh);
  root.position.set(at.x, is.ground.height(at.x, at.z) - 0.05, at.z);
  is.scene.add(root);
  is.props.stand(root, [0, 1.3, 0], [0.7, 1.3, 0.4]);
  const go = (): void => {
    if (dance > 0) return;
    dance = 6;
    dances++;
    is.sound.play('chime', { x: at.x, z: at.z, gain: 0.5 });
    // Whatever grows listens: it is a little rain for all of it.
    farm.crops.water(at.x, at.z - 5, 9, 0.5, null);
  };
  is.ground.addCollider({ id: 'crow', x: at.x, z: at.z, r: 0.35, top: 2.6, onBump: go });
  is.interact.add({ id: 'scarecrow', x: at.x, y: root.position.y + 1.6, z: at.z, size: 1.1, reach: 2.8, rank: 0.96, acts: { truck: { icon: 'dance', run: go }, unicorn: { icon: 'dance', run: go } } });
  is.events.on('hello', (e) => { if (Math.hypot(e.x - at.x, e.z - at.z) < 9) go(); });
  return {
    id: 'decor',
    update(dt) {
      for (let k = 0; k < 2; k++) {
        const w = k ? 'unicorn' : 'truck', h = is.heroes[w];
        let now = -1;
        if (h.pos.z < PLACES.gate.z + 1.6 && h.pos.z > PLACES.gate.z - 1.8) for (let i = 0; i < 5; i++) if (Math.abs(h.pos.x - (PLACES.gate.x - 8.6 + i * 1.75)) < 0.85) now = i;
        if (now >= 0 && now !== inside[k] && is.party.steered(w)) {
          farm.crops.bag[w] = now;
          is.sound.play('rustle', { x: h.pos.x, z: h.pos.z, gain: 0.5 });
          is.fx.burst('drop', h.pos.x, h.pos.y + 1.6, h.pos.z, { n: 9, color: natural(CROPS[now]!), size: 0.14, out: 1.2, up: 2.2, fall: 0.8, life: 0.7 });
        }
        inside[k] = now;
      }
      if (dance <= 0) return;
      dance -= dt;
      beat += dt;
      if (beat > 0.5) { beat = 0; is.sound.play('plip', { x: at.x, z: at.z, pitch: [1, 1.25, 1.5, 1.25][(dance * 2 | 0) % 4]!, gain: 0.5 }); is.fx.burst('petal', at.x, root.position.y + 2, at.z, { n: 4, color: [0xf3d27a, 0xff9fc4], size: 0.15, out: 1.6, up: 1.4, fall: 0.2, life: 1.1 }); }
    },
    draw() {
      root.visible = inView(is, at.x, at.z, 3);
      const k = Math.min(1, dance / 1, 6 - dance), t = is.time * 6.3;
      root.rotation.y = dance > 0 ? Math.sin(t * 0.5) * 0.9 * k : 0;
      mesh.rotation.z = dance > 0 ? Math.sin(t) * 0.16 * k : Math.sin(is.time * 1.1) * 0.02;
      mesh.position.y = dance > 0 ? Math.abs(Math.sin(t)) * 0.3 * k : 0;
    },
    state: () => ({ dances, bags: [farm.crops.bag.truck, farm.crops.bag.unicorn] }),
  };
};

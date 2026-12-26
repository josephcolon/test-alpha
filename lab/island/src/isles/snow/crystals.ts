/**
 * Six singing crystals sleep deep in the snow field, and nobody is told. Whoever ploughs, digs or
 * rolls down to one wakes it: it grows out of the ground, stays, rings when it is touched, each with
 * its own note, and shines at night. All six together make a glockenspiel to drive along.
 */
import { Color, Object3D } from 'three';
import { easeOutBack } from '../../core/math.ts';
import type { InstallToy } from '../../island.ts';
import { Builder, instances, toyMat } from '../../render/toy.ts';
import { inView } from '../../toys/build/shared.ts';
import { note } from '../../sound/sound.ts';
import { SOFT, cheerNear, hubOf, whole } from './hub.ts';

const SPOTS = [[-7.6, 11.6], [-11.4, 6], [-14.2, 12.6], [-18, 6.6], [-21, 11.8], [-24.6, 7.4]] as const;

export const installCrystals: InstallToy = (is) => {
  const hub = hubOf(is), b = new Builder();
  for (const [x, z, h, r, t] of [[0, 0, 1.7, 0.3, 0], [0.34, 0.1, 1.05, 0.21, 0.32], [-0.32, 0.12, 1.2, 0.22, -0.28], [0.05, -0.3, 0.8, 0.18, 0.1]] as const) b.lathe([[0, 0], [r, 0.1], [r * 1.12, h * 0.72], [0, h]], 0xffffff, { at: [x, -0.1, z], rot: [z, 0, -t], seg: 6, pat: 'paper', color2: 0xffffff });
  const mesh = instances(b.build(), SPOTS.length, toyMat, false), o = new Object3D(), c = new Color();
  mesh.name = 'crystals';
  is.scene.add(mesh);
  let found = whole(is.save.get('crystals', 0), 0, 63), rung = 0, look = 0;
  const from = SPOTS.map(([x, z]) => is.sand.sample(is.sand.h, x, z)), grow: number[] = SPOTS.map((_, i) => (found & (1 << i) ? 1 : 0)), ring = SPOTS.map(() => 0);
  const strike = (i: number): void => {
    const [x, z] = SPOTS[i]!;
    ring[i] = 1;
    rung++;
    is.sound.play('bellring', { x, z, pitch: note(i) / 1046.5 });
    is.fx.burst('star', x, is.ground.height(x, z) + 1.6, z, { n: 6, color: [SOFT[i]!, 0xffffff], size: 0.2, out: 1.4, up: 1.6, fall: 0.2, life: 0.9 });
  };
  const stand = (i: number): void => {
    const [x, z] = SPOTS[i]!;
    is.ground.addCollider({ id: 'crystal', x, z, r: 0.5, top: 1.8, onBump: () => strike(i) });
    is.ground.collidersChanged();
    is.fx.addLight(x, is.ground.height(x, z) + 0.8, z, 2, SOFT[i]!, false, 0.5);
  };
  SPOTS.forEach((_, i) => { if (grow[i]) stand(i); });
  const wake = (i: number): void => {
    const [x, z] = SPOTS[i]!;
    found |= 1 << i;
    is.save.set('crystals', found);
    is.tasks.tween(0.9, (k) => { grow[i] = k; }, () => { grow[i] = 1; stand(i); strike(i); if (found === 63) finale(); }, easeOutBack);
    is.sound.play('sparkle', { x, z });
    is.fx.burst('dot', x, is.ground.height(x, z) + 0.3, z, { n: 14, color: 0xffffff, size: 0.3, out: 2.4, up: 2.6, fall: 0.8, life: 0.8 });
    cheerNear(is, x, z, 8);
  };
  const finale = (): void => { SPOTS.forEach((_, i) => { is.tasks.after(1 + i * 0.25, () => strike(i)); }); hub.chicks?.cheer(); };
  return {
    id: 'crystals',
    update(dt) {
      for (let i = 0; i < SPOTS.length; i++) if (ring[i]! > 0) ring[i] = Math.max(0, ring[i]! - dt * 1.6);
      if ((look -= dt) > 0) return;
      look = 0.3;
      for (let i = 0; i < SPOTS.length; i++) if (!(found & (1 << i))) { const s = SPOTS[i]!; if (is.sand.sample(is.sand.h, s[0], s[1]) < from[i]! - 0.32) { wake(i); return; } }
    },
    draw() {
      let n = 0;
      for (let i = 0; i < SPOTS.length; i++) {
        const [x, z] = SPOTS[i]!, k = grow[i]!;
        if (k <= 0 || !inView(is, x, z, 1)) continue;
        o.position.set(x, is.ground.height(x, z) - 0.1, z);
        o.rotation.set(0, i * 1.3, Math.sin(ring[i]! * 22) * ring[i]! * 0.07);
        o.scale.set(1.15 * k, k * (1.25 - i * 0.09), 1.15 * k);
        o.updateMatrix();
        mesh.setMatrixAt(n, o.matrix);
        mesh.setColorAt(n++, c.set(SOFT[i]!));
      }
      mesh.count = n;
      mesh.visible = n > 0;
      if (n) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true; }
    },
    state: () => ({ found, rung }),
  };
};

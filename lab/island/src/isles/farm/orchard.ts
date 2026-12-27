/**
 * Four apple trees. Bump one, hop beside it or honk, and its apples drop and roll: into the bed,
 * into the river, onto the train. New ones ripen after a while.
 */
import { Color, Object3D, type InstancedMesh } from 'three';
import { clamp01 } from '../../core/math.ts';
import type { Island } from '../../island.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, instances, leafMat } from '../../render/toy.ts';
import { inView, ink } from '../../toys/build/shared.ts';
import { WHO } from '../../core/types.ts';
import { addIcon } from '../../ui/icons.ts';
import { goodModels } from './goodsmodels.ts';
import { farmOf } from './hub.ts';
import { PLACES } from './land.ts';

addIcon('apple', '<path d="M32 20c-20-9-28 6-24 22 3 14 14 19 24 14 10 5 21 0 24-14 4-16-4-31-24-22z" fill="#ff7a6b"/><path d="M32 20c0-6 1-10 5-14" stroke="#b98a5c" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M37 13c5-8 12-8 17-6-3 8-10 11-17 6z" fill="#7cc46a"/>');
addIcon('shake', '<path d="M28 40h9v20h-9z" fill="#b98a5c"/><circle cx="32" cy="24" r="19" fill="#86c868"/><g fill="#ff7a6b"><circle cx="23" cy="20" r="5"/><circle cx="38" cy="16" r="5"/><circle cx="36" cy="31" r="5"/></g><path d="M7 14c-4 6-4 13 0 19M57 14c4 6 4 13 0 19" stroke="#ffc94d" stroke-width="5" fill="none" stroke-linecap="round"/>');

interface Tree { x: number; z: number; y: number; apples: number; shake: number }
const AT = [[-1.5, -1.7], [1.2, -1.3], [-1.6, 1.9], [0.9, 2.2]] as const;
const HANG = [[0.95, 2.0, 0.75], [-0.85, 2.25, 0.85], [0.1, 1.85, 1.15]] as const;
const o = new Object3D(), c = new Color();

export function appleTree(): Builder {
  const b = new Builder();
  b.lathe([[0.36, 0], [0.24, 0.35], [0.2, 1], [0.24, 1.6], [0, 1.7]], PAL.woodDark, { seg: 9 });
  for (const [x, y, z, r, h] of [[0, 2.6, 0, 1.1, 0x86c868], [-0.75, 2.3, 0.2, 0.78, 0x74bf66], [0.8, 2.25, 0.1, 0.8, 0x93d072], [0.1, 3.3, -0.1, 0.72, 0xa6da7e]] as const) b.ball(r, h, { at: [x, y, z], scale: [1, 0.85, 0.95], seg: 9 });
  return b;
}

export class Orchard {
  readonly trees: Tree[] = [];
  private readonly mesh: InstancedMesh; private readonly is: Island;
  /** The four trees in one drawing. */
  readonly wood = instances(appleTree().build(), AT.length, leafMat);
  fallen = 0;
  /** How often anybody shook one of them. */
  shaken = 0;

  constructor(is: Island) {
    this.is = is;
    const P = PLACES.orchard;
    this.mesh = instances(goodModels.apple(), AT.length * 3, leafMat, false);
    this.wood.count = AT.length;
    is.scene.add(this.mesh, this.wood);
    for (const [dx, dz] of AT) {
      const x = P.x + dx, z = P.z + dz, y = is.ground.height(x, z), t: Tree = { x, z, y, apples: 3, shake: 0 };
      is.ground.addCollider({ id: 'appletree', x, z, r: 0.42, top: 3, onBump: (_w, _x, _z, f) => { if (f > 1) this.shake(t); } });
      const act = { icon: 'shake', can: (): boolean => t.apples >= 1, run: (w: 'truck' | 'unicorn'): void => { is.heroes[w].jolt(2); this.shake(t, ink[w].left > 0 ? ink[w].hex : 0); } };
      is.interact.add({ id: 'appletree', x, y: y + 2, z, size: 1.1, reach: 2.6, rank: 1.16, acts: { truck: act, unicorn: act } });
      this.trees.push(t);
    }
    is.ground.collidersChanged();
    is.events.on('hello', (e) => { for (const t of this.trees) if (Math.hypot(t.x - e.x, t.z - e.z) < 4) this.shake(t); });
  }

  full(): Tree | null { let best: Tree | null = null; for (const t of this.trees) if (t.apples >= 1 && (!best || t.apples > best.apples)) best = t; return best; }

  shake(t: Tree, hex = 0): void {
    const { is } = this, n = Math.floor(t.apples);
    if (t.shake > 0.5) return;
    t.shake = 1;
    this.shaken++;
    is.sound.play('rustle', { x: t.x, z: t.z });
    is.fx.burst('petal', t.x, t.y + 2.4, t.z, { n: 8, color: [0x9ad07a, 0xc8e688], size: 0.17, out: 1.8, up: 0.4, fall: 0.25, life: 1.4 });
    t.apples -= n;
    for (let i = 0; i < n; i++) is.tasks.after(0.1 + i * 0.12, () => {
      const p = HANG[i]!, g = farmOf(is).goods.make('apple', t.x + p[0], t.z + p[2], hex, t.y + p[1]);
      if (g) farmOf(is).goods.free(g, p[0] * 1.1, 0.8, 1.1);
      this.fallen++;
      is.sound.play('plip', { x: t.x, z: t.z, pitch: 0.7 + i * 0.12 });
    });
  }

  update(dt: number): void {
    for (const t of this.trees) {
      t.shake = Math.max(0, t.shake - dt * 1.3);
      t.apples = Math.min(3, t.apples + dt / 9);
    }
    // She lands beside a tree, and down they come.
    const u = this.is.heroes[WHO[1]!];
    if (u.air) this.high = true; else if (this.high) { this.high = false; for (const t of this.trees) if (Math.hypot(t.x - u.pos.x, t.z - u.pos.z) < 2.4) this.shake(t); }
  }
  private high = false;

  draw(): void {
    const { is } = this;
    this.mesh.visible = inView(is, PLACES.orchard.x, PLACES.orchard.z, 4);
    this.wood.visible = this.mesh.visible;
    if (!this.mesh.visible) return;
    let n = 0;
    for (let k = 0; k < this.trees.length; k++) {
      const t = this.trees[k]!, j = Math.sin(t.shake * 26) * t.shake * 0.07;
      o.position.set(t.x, t.y - 0.03, t.z);
      o.rotation.set(j * 0.5, k * 1.7, j);
      o.scale.setScalar(1);
      o.updateMatrix();
      this.wood.setMatrixAt(k, o.matrix);
      for (let i = 0; i < 3; i++) {
        const k = clamp01(t.apples - i), p = HANG[i]!;
        if (k < 0.08) continue;
        o.position.set(t.x + p[0] + j * 2, t.y + p[1], t.z + p[2]);
        o.rotation.set(0, i, j * 3);
        o.scale.setScalar(k * 0.85);
        o.updateMatrix();
        this.mesh.setMatrixAt(n, o.matrix);
        this.mesh.setColorAt(n++, c.setHex(k < 0.9 ? 0xb7dd72 : 0xff7a6b));
      }
    }
    this.wood.instanceMatrix.needsUpdate = true;
    this.mesh.count = n;
    if (!n) { this.mesh.visible = false; return; }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
  state(): unknown { return { fallen: this.fallen, apples: this.trees.map((t) => +t.apples.toFixed(1)) }; }
}

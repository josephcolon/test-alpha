/**
 * Buildings that come later, when an isle blooms or a wish is granted. The same models as in
 * buildings.ts, with colliders, colours, lamplight and shadow, but standing on their own.
 */
import { Matrix4, Mesh, Vector3, type InstancedMesh, type Object3D } from 'three';
import type { Island } from '../island.ts';
import { bigMat, shadeBoxes } from '../render/toy.ts';
import type { Building } from './buildings.ts';
import type { Paintable } from './paintable.ts';

export interface Late {
  mesh: Mesh;
  paint: Paintable;
  /** For is.door({ id, icon, ...front }). */
  front: { x: number; z: number; facing: number };
}

/** The shadows of everything that rose on an isle: one batch of boxes, one call. */
const boxes = new WeakMap<Object3D, InstancedMesh>(), MOST = 12;
const place = new Matrix4(), size = new Vector3(), middle = new Vector3();

function throwShade(is: Island, mesh: Mesh, b: Building): void {
  let all = boxes.get(is.scene);
  if (!all) {
    all = shadeBoxes(MOST);
    boxes.set(is.scene, all);
    is.scene.add(all);
  }
  if (all.count >= MOST) return;
  middle.set(0, b.h * 0.45, 0).applyQuaternion(mesh.quaternion).add(mesh.position);
  all.setMatrixAt(all.count++, place.compose(middle, mesh.quaternion, size.set(b.w * 0.94, b.h * 0.9, b.d * 0.94)));
  all.instanceMatrix.needsUpdate = true;
}

export function raiseBuilding(is: Island, id: string, b: Building, x: number, z: number, yaw = 0, o: { grey?: boolean; solid?: boolean } = {}): Late {
  const mesh = new Mesh(b.model.geometry, bigMat), y = is.ground.height(x, z) - 0.02, c = Math.cos(yaw), s = Math.sin(yaw);
  mesh.receiveShadow = true;
  mesh.position.set(x, y, z);
  mesh.rotation.y = yaw;
  mesh.name = id;
  is.scene.add(mesh);
  throwShade(is, mesh, b);
  if (o.solid !== false) {
    // A row of circles along the longer side.
    const long = Math.max(b.w, b.d), r = Math.min(b.w, b.d) / 2, n = Math.max(1, Math.ceil((long - 2 * r) / (r * 1.1)) + 1);
    for (let i = 0; i < n; i++) {
      const k = n === 1 ? 0 : (i / (n - 1) - 0.5) * (long - 2 * r), lx = b.w >= b.d ? k : 0, lz = b.w >= b.d ? 0 : k;
      is.ground.addCollider({ id, x: x + c * lx + s * lz, z: z - s * lx + c * lz, r, top: b.h, onBump: () => is.sound.play('knock', { x, z, gain: 0.5 }) });
    }
    is.ground.collidersChanged();
  }
  const gx = x + s * (b.d / 2 + 0.9), gz = z + c * (b.d / 2 + 0.9);
  is.fx.addLight(gx, is.ground.height(gx, gz) + 0.12, gz, 2.6, 0xff9440, true, 0.5);
  const paint = is.paint.add({ id, mesh, model: b.model, parts: [...b.parts], grey: o.grey ?? false, reach: Math.max(b.w, b.d) / 2 + 2.6 });
  is.scenery.houses.push(paint);
  return { mesh, paint, front: { x: x + s * (b.d / 2), z: z + c * (b.d / 2), facing: yaw } };
}

/** An open round hall one can walk into: only its six posts are solid. `first` is where the model has its first post. */
export function raisePavilion(is: Island, id: string, b: Building, x: number, z: number, first = Math.PI / 6): Late {
  const hall = raiseBuilding(is, id, b, x, z, 0, { solid: false });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + first;
    is.ground.addCollider({ id: 'post', x: x + Math.cos(a) * 2.95, z: z + Math.sin(a) * 2.95, r: 0.12, top: 3 });
  }
  is.ground.collidersChanged();
  return hall;
}

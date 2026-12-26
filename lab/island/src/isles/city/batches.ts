/**
 * Many small things in three calls. Whatever part of the city needs a plain box, a ball or a shadow
 * puts one into these while it draws: stripes, brushes, drops, blobs of mud, foam, the cable, levers.
 */
import { Color, Euler, InstancedMesh, Matrix4, Quaternion, Vector3, type Scene } from 'three';
import { Builder, instances, shadeBoxes, toyMat } from '../../render/toy.ts';
import { slab } from './models.ts';

const m = new Matrix4(), q = new Quaternion(), e = new Euler(), p = new Vector3(), s = new Vector3(), c = new Color();

export class Batch {
  private readonly mesh: InstancedMesh;
  private readonly most: number;
  private n = 0;

  constructor(scene: Scene, mesh: InstancedMesh, most: number) {
    this.mesh = mesh;
    this.most = most;
    scene.add(mesh);
  }

  begin(): void {
    this.n = 0;
  }

  /** Something of size (w, h, d) round (x, y, z). */
  put(color: number, x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0, roll = 0): void {
    this.add(color, m.compose(p.set(x, y, z), q.setFromEuler(e.set(0, yaw, roll, 'YXZ')), s.set(w, h, d)));
  }

  add(color: number, at: Matrix4): void {
    if (this.n >= this.most) return;
    if (this.mesh.instanceColor) this.mesh.setColorAt(this.n, c.set(color));
    this.mesh.setMatrixAt(this.n++, at);
  }

  finish(): void {
    const { mesh } = this;
    mesh.count = this.n;
    mesh.visible = this.n > 0;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
}

export interface Batches {
  boxes: Batch;
  /** Radius 1: sizes are half widths. */
  balls: Batch;
  /** Unseen: only the shadow of a box. */
  casters: Batch;
}

const BOXES = 150, BALLS = 330;

export function batches(scene: Scene): Batches {
  const box = instances(slab(new Builder(), 1, 1, 1, 0xffffff).build(), BOXES, toyMat, false), ball = instances(new Builder().ball(1, 0xffffff, { seg: 8, rings: 5 }).build(), BALLS, toyMat, false);
  return { boxes: new Batch(scene, box, BOXES), balls: new Batch(scene, ball, BALLS), casters: new Batch(scene, shadeBoxes(72), 72) };
}

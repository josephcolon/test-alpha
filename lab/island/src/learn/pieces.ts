/**
 * A handful of rounded boxes, flags and boards with pictures on them, in one mesh and one draw call.
 * Each can stand, fly and ride along on its own: only its corners are moved, and only while it moves.
 */
import { BufferAttribute, BufferGeometry, Euler, ExtrudeGeometry, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Shape, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Labels, SIDE } from './labels.ts';

export type Form = { kind: 'box'; w: number; h: number; d: number } | { kind: 'flag'; w: number; h: number };

export class Piece {
  x = 0;
  y = 0;
  z = 0;
  yaw = 0;
  tilt = 0;
  size = 1;
  /** Square on the sheet. */
  readonly cell: number;
  /** @internal First corner and how many. */ readonly from: number;
  /** @internal */ readonly n: number;
  /** @internal */ moved = true;

  constructor(cell: number, from: number, n: number) {
    this.cell = cell;
    this.from = from;
    this.n = n;
  }

  put(x: number, y: number, z: number, yaw = this.yaw, tilt = this.tilt, size = this.size): void {
    if (x === this.x && y === this.y && z === this.z && yaw === this.yaw && tilt === this.tilt && size === this.size) return;
    this.x = x;
    this.y = y;
    this.z = z;
    this.yaw = yaw;
    this.tilt = tilt;
    this.size = size;
    this.moved = true;
  }
}

function shape(f: Form): BufferGeometry {
  if (f.kind === 'box') return new RoundedBoxGeometry(f.w, f.h, f.d, 2, Math.min(0.12, f.w / 2.1, f.h / 2.1, f.d / 2.1));
  const s = new Shape();
  s.moveTo(-f.w / 2, 0);
  s.lineTo(f.w / 2, 0);
  s.lineTo(0, -f.h);
  const g = new ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1, steps: 1 }), uv = g.getAttribute('uv');
  // One colour all over: any point of the square will do.
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, 0.5);
  return g;
}

const m = new Matrix4(), q = new Quaternion(), e = new Euler(), p = new Vector3(), s = new Vector3();

export class Pieces {
  readonly mesh: Mesh;
  readonly labels = new Labels();
  readonly list: Piece[] = [];
  private readonly rest: Float32Array;
  private readonly restN: Float32Array;

  constructor(forms: readonly { form: Form; cell: number }[]) {
    const P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = [];
    for (const { form, cell } of forms) {
      const g = shape(form), pos = g.getAttribute('position'), nor = g.getAttribute('normal'), uv = g.getAttribute('uv'), at = P.length / 3, index = g.getIndex();
      for (let i = 0; i < pos.count; i++) {
        P.push(pos.getX(i), pos.getY(i), pos.getZ(i));
        N.push(nor.getX(i), nor.getY(i), nor.getZ(i));
        // A little inside the square, so that no neighbour shines through from far away.
        const u = 0.04 + uv.getX(i) * 0.92, v = 0.04 + uv.getY(i) * 0.92;
        U.push(((cell % SIDE) + u) / SIDE, 1 - (Math.floor(cell / SIDE) + 1 - v) / SIDE);
      }
      if (index) for (let i = 0; i < index.count; i++) I.push(at + index.getX(i));
      else for (let i = 0; i < pos.count; i++) I.push(at + i);
      this.list.push(new Piece(cell, at, pos.count));
      g.dispose();
    }
    this.rest = new Float32Array(P);
    this.restN = new Float32Array(N);
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(U), 2));
    g.setIndex(I);
    this.mesh = new Mesh(g, new MeshStandardMaterial({ map: this.labels.texture, roughness: 0.62, metalness: 0 }));
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.name = 'pieces';
  }

  /** Write the corners of whatever moved. */
  sync(): void {
    let any = false;
    const P = this.mesh.geometry.getAttribute('position') as BufferAttribute, N = this.mesh.geometry.getAttribute('normal') as BufferAttribute, A = P.array as Float32Array, B = N.array as Float32Array;
    for (let k = 0; k < this.list.length; k++) {
      const o = this.list[k]!;
      if (!o.moved) continue;
      o.moved = false;
      any = true;
      m.compose(p.set(o.x, o.y, o.z), q.setFromEuler(e.set(o.tilt, o.yaw, 0, 'YXZ')), s.setScalar(Math.max(0.001, o.size)));
      for (let i = o.from * 3, end = (o.from + o.n) * 3; i < end; i += 3) {
        p.set(this.rest[i]!, this.rest[i + 1]!, this.rest[i + 2]!).applyMatrix4(m);
        A[i] = p.x;
        A[i + 1] = p.y;
        A[i + 2] = p.z;
        p.set(this.restN[i]!, this.restN[i + 1]!, this.restN[i + 2]!).applyQuaternion(q);
        B[i] = p.x;
        B[i + 1] = p.y;
        B[i + 2] = p.z;
      }
    }
    if (any) P.needsUpdate = N.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as MeshStandardMaterial).dispose();
    this.labels.dispose();
  }
}

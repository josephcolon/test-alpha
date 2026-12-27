/** The moment when it works: warm rays open behind it, it hops three times, and paper stars fly. Calm enough for bedtime, plain enough for a still picture. */
import { BufferGeometry, Float32BufferAttribute, Mesh, MeshBasicMaterial, Vector3, type Object3D } from 'three';
import { clamp, easeInOut } from '../../core/math.ts';
import { PAL } from '../../render/palette.ts';
import type { Bench } from '../bench.ts';
import type { Shot } from '../types.ts';

/** Seconds between two hops, how many, and when the rays are gone again. */
const BEAT = 0.72, HOPS = 3, LONG = 3;
const COLORS = [PAL.sun, PAL.coral, PAL.mint, PAL.sky, PAL.pink];
const v = new Vector3(), to = new Vector3();

/** Twelve soft rays in a circle, one flat mesh. */
function sunbeams(r: number): Mesh {
  const at: number[] = [], n = 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, w = Math.PI / n / 1.9;
    at.push(0, 0, 0, Math.cos(a - w) * r, Math.sin(a - w) * r, 0, Math.cos(a + w) * r, Math.sin(a + w) * r, 0);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(at, 3));
  const m = new Mesh(g, new MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0, depthWrite: false }));
  m.renderOrder = 1;
  return m;
}

export class Party {
  private t = -1;
  private beats = 0;
  private rays: Mesh | null = null;
  private hopper: Object3D | null = null;
  private base = 0;
  constructor(
    private readonly b: Bench,
    private readonly shot: Shot,
    /** What hops. */ private readonly hop?: () => Object3D | null,
    /** Each hop, for whoever hops in its own way or blows a horn. */ private readonly beat?: (i: number) => void,
  ) {}
  start(): void {
    const { b, shot } = this;
    this.t = 0;
    this.beats = 0;
    this.hopper = this.hop?.() ?? null;
    this.base = this.hopper?.position.y ?? 0;
    this.rays = sunbeams(shot.h * 0.85);
    b.cam.getWorldDirection(to);
    this.rays.position.set(shot.at[0], shot.at[1], shot.at[2]).addScaledVector(to, 1.1);
    this.rays.quaternion.copy(b.cam.quaternion);
    b.scene.add(this.rays);
  }
  update(dt: number): void {
    if (this.t < 0) return;
    const { b, shot, rays } = this, t = (this.t += dt), calm = b.reduced ? 0.35 : 1;
    if (rays) {
      const on = easeInOut(clamp(t / 0.45, 0, 1)) * (1 - easeInOut(clamp((t - LONG + 0.6) / 0.6, 0, 1)));
      (rays.material as MeshBasicMaterial).opacity = on * 0.62;
      rays.scale.setScalar(0.4 + on * 0.6);
      rays.rotateZ(dt * 0.22 * calm);
    }
    if (this.beats < HOPS && t >= this.beats * BEAT) {
      // From both sides in turn, up and over what was made.
      const side = this.beats % 2 ? 1 : -1;
      b.cam.getWorldDirection(to);
      for (const s of [side, side * -0.35]) {
        v.set(s * shot.w * 0.3, -shot.h * 0.12, 0).applyQuaternion(b.cam.quaternion);
        v.x += shot.at[0];
        v.y += shot.at[1];
        v.z += shot.at[2];
        v.addScaledVector(to, -0.7);
        b.fx.star(v, { n: 9, color: COLORS, size: 0.11, out: 1.1, up: 2.1, life: 1.35, spread: 0.25 });
      }
      this.beat?.(this.beats);
      this.beats++;
    }
    if (this.hopper) this.hopper.position.y = this.base + (t < HOPS * BEAT ? Math.sin(((t % BEAT) / BEAT) * Math.PI) * 0.24 * calm : 0);
    if (t >= LONG) this.end();
  }
  end(): void {
    if (this.hopper) this.hopper.position.y = this.base;
    this.hopper = null;
    this.t = -1;
    if (!this.rays) return;
    this.rays.removeFromParent();
    this.rays.geometry.dispose();
    (this.rays.material as MeshBasicMaterial).dispose();
    this.rays = null;
  }
}

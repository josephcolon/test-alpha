/** The light: bright afternoon, golden hour, warm dusk. One number, `t` 0..1, glides wherever it is told to go. */
import { Color, DirectionalLight, HemisphereLight, Object3D, Scene, Vector2, Vector3, type IUniform } from 'three';
import type { Events } from '../core/events.ts';
import { clamp01, lerp, smoothstep } from '../core/math.ts';
import type { LightKey } from '../isles/types.ts';
import { shades, shared } from './toy.ts';
const A = new Color(), B = new Color();
const mix = (out: Color, a: number, b: number, t: number): void => { out.copy(A.setHex(a)).lerp(B.setHex(b), t); };
export class Day {
  /** 0 afternoon, 0.5 golden hour, 1 dusk. Read it freely; change it with to(). */
  t = 0;
  private goal = 0; private speed = 0.1;
  readonly sun = new DirectionalLight(0xffffff, 2.6);
  readonly hemi = new HemisphereLight(0xffffff, 0xffffff, 1.2);
  readonly aim = new Object3D();
  readonly waterSun: IUniform = { value: new Color() }; readonly fog: IUniform = { value: new Color() }; readonly fogRange: IUniform = { value: new Vector2(60, 130) };
  readonly cloud: IUniform = { value: 1 };
  readonly dir = new Vector3();
  private readonly scene: Scene; private readonly events: Events; private readonly keys: readonly LightKey[]; private last = -1; private dusk = false;
  constructor(scene: Scene, events: Events, keys: readonly LightKey[]) {
    this.scene = scene; this.events = events; this.keys = keys;
    scene.add(this.sun, this.hemi, this.aim); this.sun.target = this.aim; scene.background = new Color();
    const s = this.sun.shadow; this.sun.castShadow = true; s.mapSize.set(1024, 1024); s.bias = -0.0006; s.normalBias = 0.035; s.radius = 3;
    const c = s.camera; c.left = c.bottom = -21; c.right = c.top = 21; c.near = 10; c.far = 110; c.updateProjectionMatrix();
    // three.js lists what is visible first and draws the shadow map second: in between the stand-ins come out.
    const matrices = s.updateMatrices.bind(s); s.updateMatrices = (l) => { shades(true); matrices(l); }; scene.onBeforeRender = () => shades(false); scene.onAfterRender = () => shades(false);
    this.apply();
  }
  /** Glide to a time of day over `sec` seconds. */
  to(t: number, sec = 12): void { this.goal = clamp01(t); this.speed = Math.max(0.0001, Math.abs(this.goal - this.t) / Math.max(sec, 0.01)); }
  /** Where it is gliding to. */
  get goalT(): number { return this.goal; }
  dispose(): void { this.sun.dispose(); this.hemi.dispose(); }
  /** 0 by day, 1 when lamps and windows are lit. */
  get night(): number { return smoothstep(0.55, 0.95, this.t); }
  update(dt: number): void {
    if (this.t !== this.goal) this.t = this.t < this.goal ? Math.min(this.goal, this.t + this.speed * dt) : Math.max(this.goal, this.t - this.speed * dt);
    if (this.t !== this.last) this.apply();
    const on = this.night > 0.5; if (on !== this.dusk) { this.dusk = on; this.events.emit('dusk', { on }); }
  }
  private apply(): void {
    this.last = this.t;
    const f = this.t * 2, i = f >= 1 ? 1 : 0, k = f - i, a = this.keys[i]!, b = this.keys[i + 1]!;
    mix(this.sun.color, a.sun, b.sun, k); this.sun.intensity = lerp(a.sunI, b.sunI, k);
    mix(this.hemi.color, a.sky, b.sky, k); mix(this.hemi.groundColor, a.low, b.low, k); this.hemi.intensity = lerp(a.hemiI, b.hemiI, k);
    mix(this.fog.value as Color, a.fog, b.fog, k); (this.scene.background as Color).copy(this.fog.value as Color); mix(this.waterSun.value as Color, a.water, b.water, k);
    (shared.uSky.value as Color).copy(this.hemi.color); (shared.uHorizon.value as Color).copy(this.fog.value as Color); mix(shared.uZenith.value as Color, a.zenith, b.zenith, k); shared.uNight.value = this.night;
    this.dir.set(lerp(a.dir[0], b.dir[0], k), lerp(a.dir[1], b.dir[1], k), lerp(a.dir[2], b.dir[2], k)).normalize();
    (shared.uSunDir.value as Vector3).copy(this.dir); this.cloud.value = 1 - this.night * 0.85;
  }
  /** Keep the one shadow map over what the camera sees, in whole texels so edges do not crawl. */
  follow(x: number, z: number, span: number): void {
    const c = this.sun.shadow.camera, half = Math.round(span / 3) * 3;
    if (c.right !== half) { c.left = c.bottom = -half; c.right = c.top = half; c.updateProjectionMatrix(); }
    const step = (half * 2) / this.sun.shadow.mapSize.x * 8; x = Math.round(x / step) * step; z = Math.round(z / step) * step;
    this.aim.position.set(x, 0, z); this.aim.updateMatrixWorld(); this.sun.position.set(x + this.dir.x * 55, this.dir.y * 55, z + this.dir.z * 55);
  }
}

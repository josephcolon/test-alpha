/** Little drawings in the air: drops, dust, stars, hearts, rings, lights. One draw call each for particles, lights and tracks. */
import { AdditiveBlending, BufferAttribute, Color, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, type Scene } from 'three';
import type { Rng } from '../core/rng.ts';
import { shared } from './toy.ts';

/** dot: a soft round puff; drop: a shiny bead; star, heart, petal: flat shapes; ring: lies on the ground or water and widens. */
export type Bit = 'dot' | 'drop' | 'star' | 'heart' | 'petal' | 'ring';
const SHAPE: Record<Bit, number> = { dot: 0, drop: 1, star: 2, heart: 3, petal: 4, ring: 5 };
export interface BurstOpts {
  /** How many. Fewer when motion is reduced. */
  n?: number; color?: number | readonly number[]; size?: number;
  /** Speed outwards, speed upwards, pull down (0 floats, 1 falls). */
  out?: number; up?: number; fall?: number; life?: number; spread?: number;
}
const MAX = 320, GLOWS = 96, c = new Color();
function quads(count: number, attrs: Record<string, number>): { g: InstancedBufferGeometry; a: Record<string, Float32Array>; b: InstancedBufferAttribute[] } {
  const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const a: Record<string, Float32Array> = {}, b: InstancedBufferAttribute[] = [];
  for (const [k, n] of Object.entries(attrs)) { const arr = new Float32Array(count * n), at = new InstancedBufferAttribute(arr, n); at.setUsage(DynamicDrawUsage); g.setAttribute(k, at); a[k] = arr; b.push(at); }
  g.instanceCount = 0;
  return { g, a, b };
}
export class Fx {
  private readonly rng: Rng; private reduced: () => boolean;
  private n = 0; private next = 0;
  private readonly v = new Float32Array(MAX * 3); private readonly life = new Float32Array(MAX * 2); private readonly fall = new Float32Array(MAX); private readonly size = new Float32Array(MAX);
  private readonly q = quads(MAX, { aPos: 4, aCol: 4, aKind: 2 }); 
  private readonly glow = quads(GLOWS, { aPos: 4, aCol: 4 }); private glows = 0;
  constructor(scene: Scene, rng: Rng, reduced: () => boolean) {
    this.rng = rng; this.reduced = reduced;
    const mat = new ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: `attribute vec4 aPos, aCol; attribute vec2 aKind; varying vec2 vU; varying vec4 vC; varying float vK;
void main(){ vU = position.xy; vC = aCol; vK = aKind.x; if (aPos.w <= 0.0) { gl_Position = vec4(2.0); return; }
if (aKind.x > 4.5) { gl_Position = projectionMatrix * viewMatrix * vec4(aPos.xyz + vec3(position.x, 0.0, -position.y) * aPos.w, 1.0); return; }
float s = sin(aKind.y), k = cos(aKind.y); vec4 m = viewMatrix * vec4(aPos.xyz, 1.0); m.xy += mat2(k, s, -s, k) * position.xy * aPos.w; gl_Position = projectionMatrix * m; }`,
      fragmentShader: `uniform float uNight; varying vec2 vU; varying vec4 vC; varying float vK;
void main(){ float r = length(vU), a; vec3 c = vC.rgb;
if (vK < 0.5) a = 1.0 - smoothstep(0.35, 1.0, r);
else if (vK < 1.5) { a = 1.0 - smoothstep(0.82, 1.0, r); c = mix(c, vec3(1.0), smoothstep(0.42, 0.2, length(vU - vec2(-0.3, 0.35)))); }
else if (vK < 2.5) { float t = atan(vU.x, vU.y); a = 1.0 - smoothstep(-0.05, 0.05, r - (0.62 + 0.3 * cos(5.0 * t))); }
else if (vK < 3.5) { vec2 p = vU * 1.15; p.y += 0.18; p.x = abs(p.x); a = 1.0 - smoothstep(-0.04, 0.04, length(p - vec2(0.38, 0.32)) - 0.45); float d = p.x + abs(p.y - 0.02) - 0.0; a = max(a, (1.0 - smoothstep(-0.04, 0.04, (p.x + max(-p.y, -0.2) - 0.74 ) * 0.8)) * step(p.y, 0.36) * step(-0.78, p.y)); }
else if (vK < 4.5) { a = 1.0 - smoothstep(0.9, 1.0, length(vU * vec2(1.0, 1.9))); }
else { a = smoothstep(0.62, 0.8, r) * (1.0 - smoothstep(0.86, 1.0, r)); }
a *= vC.a; if (a < 0.01) discard; gl_FragColor = vec4(c * (1.0 - 0.25 * uNight), a);
#include <colorspace_fragment>
}`, uniforms: { uNight: shared.uNight } });
    const m = new Mesh(this.q.g, mat); m.frustumCulled = false; m.renderOrder = 8; scene.add(m);
    const gm = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uNight: shared.uNight, uTime: shared.uTime },
      vertexShader: `attribute vec4 aPos, aCol; varying vec2 vU; varying vec3 vC; uniform float uNight, uTime;
void main(){ vU = position.xy; float s = aPos.w; float lit = uNight * abs(aCol.w); vC = aCol.rgb * lit * (0.94 + 0.06 * sin(uTime * 2.1 + aPos.x * 3.0)); if (lit < 0.01) { gl_Position = vec4(2.0); return; }
if (aCol.w < 0.0) { gl_Position = projectionMatrix * viewMatrix * vec4(aPos.xyz + vec3(position.x, 0.0, -position.y) * s, 1.0); return; }
vec4 m = viewMatrix * vec4(aPos.xyz, 1.0); m.xyz += vec3(position.xy * s, 0.6); gl_Position = projectionMatrix * m; }`,
      fragmentShader: `varying vec2 vU; varying vec3 vC; void main(){ float a = max(0.0, 1.0 - length(vU)); gl_FragColor = vec4(vC * a * a * 0.42, 1.0);
#include <colorspace_fragment>
}` });
    const l = new Mesh(this.glow.g, gm); l.frustumCulled = false; l.renderOrder = 7; scene.add(l);
  }
  burst(kind: Bit, x: number, y: number, z: number, o: BurstOpts = {}): void {
    const n = Math.max(1, Math.round((o.n ?? 6) * (this.reduced() ? 0.5 : 1))), r = this.rng, { aPos, aCol, aKind } = this.q.a as { aPos: Float32Array; aCol: Float32Array; aKind: Float32Array };
    for (let k = 0; k < n; k++) {
      const i = this.next; this.next = (this.next + 1) % MAX; if (i >= this.n) this.n = i + 1;
      const a = r.next() * 6.283, s = (o.out ?? 1.6) * r.range(0.4, 1), sp = (o.spread ?? 0.2) * r.next();
      aPos[i * 4] = x + Math.cos(a) * sp; aPos[i * 4 + 1] = y; aPos[i * 4 + 2] = z + Math.sin(a) * sp;
      this.v[i * 3] = Math.cos(a) * s; this.v[i * 3 + 1] = (o.up ?? 2.6) * r.range(0.6, 1.1); this.v[i * 3 + 2] = Math.sin(a) * s;
      if (kind === 'ring') { this.v[i * 3] = this.v[i * 3 + 1] = this.v[i * 3 + 2] = 0; aPos[i * 4] = x; aPos[i * 4 + 2] = z; }
      this.life[i * 2] = this.life[i * 2 + 1] = (o.life ?? 0.8) * r.range(0.75, 1.15); this.fall[i] = o.fall ?? 0.7; this.size[i] = (o.size ?? 0.16) * (kind === 'ring' ? 1 : r.range(0.65, 1.2));
      const col = o.color ?? 0xffffff; c.set(typeof col === 'number' ? col : col[r.int(0, col.length - 1)]!);
      aCol[i * 4] = c.r; aCol[i * 4 + 1] = c.g; aCol[i * 4 + 2] = c.b; aCol[i * 4 + 3] = 1; aKind[i * 2] = SHAPE[kind]; aKind[i * 2 + 1] = kind === 'star' || kind === 'petal' ? a : 0;
    }
  }
  /** A light that glows at dusk. Returns its number, for light(). `flat` lies on the ground as a warm pool. */
  addLight(x: number, y: number, z: number, size: number, color: number, flat = false, power = 1): number {
    const i = this.glows < GLOWS ? this.glows++ : GLOWS - 1; this.light(i, x, y, z, size, color, flat, power); this.glow.g.instanceCount = this.glows; return i;
  }
  light(i: number, x: number, y: number, z: number, size: number, color: number, flat = false, power = 1): void {
    const { aPos, aCol } = this.glow.a as { aPos: Float32Array; aCol: Float32Array }; c.set(color);
    aPos[i * 4] = x; aPos[i * 4 + 1] = y; aPos[i * 4 + 2] = z; aPos[i * 4 + 3] = size; aCol[i * 4] = c.r; aCol[i * 4 + 1] = c.g; aCol[i * 4 + 2] = c.b; aCol[i * 4 + 3] = flat ? -power : power;
    for (const b of this.glow.b) b.needsUpdate = true;
  }
  update(dt: number): void {
    const { aPos, aCol, aKind } = this.q.a as { aPos: Float32Array; aCol: Float32Array; aKind: Float32Array };
    let top = 0;
    for (let i = 0; i < this.n; i++) {
      const l = this.life[i * 2]!; if (l <= 0) continue;
      const left = l - dt, k = left / this.life[i * 2 + 1]!; this.life[i * 2] = left;
      if (left <= 0) { aPos[i * 4 + 3] = 0; continue; }
      top = i + 1; const f = this.fall[i]!;
      this.v[i * 3 + 1] = this.v[i * 3 + 1]! - 9.5 * f * dt; const dr = Math.exp(-(f < 0.3 ? 2.2 : 0.6) * dt); this.v[i * 3] = this.v[i * 3]! * dr; this.v[i * 3 + 1] = this.v[i * 3 + 1]! * dr; this.v[i * 3 + 2] = this.v[i * 3 + 2]! * dr;
      aPos[i * 4] = aPos[i * 4]! + this.v[i * 3]! * dt; aPos[i * 4 + 1] = aPos[i * 4 + 1]! + this.v[i * 3 + 1]! * dt; aPos[i * 4 + 2] = aPos[i * 4 + 2]! + this.v[i * 3 + 2]! * dt;
      const ring = aKind[i * 2]! > 4.5; aPos[i * 4 + 3] = this.size[i]! * (ring ? 0.3 + 1.7 * (1 - k) : aKind[i * 2]! < 0.5 ? 0.6 + 0.8 * (1 - k) : Math.min(1, k * 2.4)); aCol[i * 4 + 3] = Math.min(1, k * (ring ? 1 : 2.2)) * (ring ? 0.7 : 1);
      if (aKind[i * 2]! > 1.5 && !ring) aKind[i * 2 + 1] = aKind[i * 2 + 1]! + dt * 1.6 * (i % 2 ? 1 : -1) * (aKind[i * 2]! === 3 ? 0 : 1);
    }
    if (top || this.n) for (const b of this.q.b) b.needsUpdate = true;
    this.n = top; if (top === 0) this.next = 0; this.q.g.instanceCount = top;
  }
}

const TRACKS = 560;
/** Tyre marks and hoof prints: small flat stamps that lie on the ground and fade. One draw call. */
export class Tracks {
  private readonly q = quads(TRACKS, { aAt: 4, aUp: 4 }); private i = 0; private used = 0;
  private readonly time: { value: number };
  constructor(scene: Scene, color: number) {
    this.time = shared.uTime as { value: number };
    const m = new Mesh(this.q.g, new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, uniforms: { uTrack: { value: new Color(color) }, uTime: shared.uTime },
      vertexShader: `attribute vec4 aAt, aUp; uniform float uTime; varying vec2 vU; varying float vA, vK;
void main(){ vU = position.xy; vK = floor(aUp.w / 100000.0); float born = mod(aUp.w, 100000.0); vA = 1.0 - smoothstep(9.0, 26.0, uTime - born); if (vA <= 0.0) { gl_Position = vec4(2.0); return; }
vec3 n = normalize(aUp.xyz), f = vec3(sin(aAt.w), 0.0, cos(aAt.w)); f = normalize(f - n * dot(f, n)); vec3 r = cross(n, f); vec2 s = vK > 0.5 ? vec2(0.17, 0.19) : vec2(0.17, 0.2);
gl_Position = projectionMatrix * viewMatrix * vec4(aAt.xyz + r * position.x * s.x + f * position.y * s.y + n * 0.02, 1.0); }`,
      fragmentShader: `uniform vec3 uTrack; varying vec2 vU; varying float vA, vK; void main(){ float a;
if (vK > 0.5) { float r = length(vU * vec2(1.0, 0.9)); a = smoothstep(0.35, 0.5, r) * (1.0 - smoothstep(0.85, 1.0, r)) * smoothstep(-0.75, -0.45, vU.y); }
else a = (1.0 - smoothstep(0.75, 1.0, abs(vU.x))) * (0.45 + 0.55 * smoothstep(-0.2, 0.2, sin(vU.y * 6.28 + abs(vU.x) * 2.4)));
gl_FragColor = vec4(uTrack, a * vA * 0.36);
#include <colorspace_fragment>
}` }));
    m.frustumCulled = false; m.renderOrder = 2; scene.add(m);
  }
  stamp(kind: 'tyre' | 'hoof', x: number, y: number, z: number, heading: number, nx: number, ny: number, nz: number): void {
    const { aAt, aUp } = this.q.a as { aAt: Float32Array; aUp: Float32Array }, i = this.i; this.i = (i + 1) % TRACKS; this.used = Math.max(this.used, i + 1);
    aAt[i * 4] = x; aAt[i * 4 + 1] = y; aAt[i * 4 + 2] = z; aAt[i * 4 + 3] = heading; aUp[i * 4] = nx; aUp[i * 4 + 1] = ny; aUp[i * 4 + 2] = nz; aUp[i * 4 + 3] = (kind === 'hoof' ? 100000 : 0) + this.time.value;
    for (const b of this.q.b) { b.addUpdateRange(i * 4, 4); b.needsUpdate = true; } this.q.g.instanceCount = this.used;
  }
}

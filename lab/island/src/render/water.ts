/**
 * The sea you see. A grid that follows the camera in whole steps (so it never
 * swims), stretched far out at its rim. The waves are the ones in
 * world/waves.ts; shore, dug pools and rings come from small textures.
 */
import { BufferAttribute, BufferGeometry, Color, DataTexture, DataUtils, HalfFloatType, LinearFilter, Mesh, RedFormat, ShaderMaterial, Vector2, Vector4, type IUniform } from 'three';
import type { IsleLook } from '../isles/types.ts';
import { NX, NZ, SAND, SX, SZ, WORLD } from '../world/land.ts';
import type { Ripples } from '../world/ripples.ts';
import { WAVE_GLSL } from '../world/waves.ts';
import { shared } from './toy.ts';

const STEP = 1.5, IW = 54, IDN = 33, IDS = 17;
export class WaterView {
  readonly mesh: Mesh; readonly mat: ShaderMaterial;
  private readonly ripples: Ripples; private readonly rip = new Uint16Array(NX * NZ); private readonly ripTex: DataTexture;
  constructor(ripples: Ripples, height: DataTexture, sand: DataTexture, noise: IUniform, sun: { color: IUniform; fog: IUniform; fogRange: IUniform }, look: IsleLook['water']) {
    this.ripples = ripples;
    this.ripTex = new DataTexture(this.rip, NX, NZ, RedFormat, HalfFloatType);
    this.ripTex.magFilter = this.ripTex.minFilter = LinearFilter; this.ripTex.needsUpdate = true;
    const w = IW + 1, d = IDN + IDS + 1, P = new Float32Array(w * d * 3), I = new Uint16Array(IW * (IDN + IDS) * 6);
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
      const n = (j * w + i) * 3; let x = (i - IW / 2) * STEP, z = (j - IDN) * STEP;
      if (i === 0) x -= 140; if (i === w - 1) x += 140; if (j === 0) z -= 160; if (j === d - 1) z += 30;
      P[n] = x; P[n + 2] = z;
    }
    let k = 0;
    for (let j = 0; j < d - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; I[k++] = a; I[k++] = a + w; I[k++] = a + 1; I[k++] = a + 1; I[k++] = a + w; I[k++] = a + w + 1; }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P, 3)); g.setIndex(new BufferAttribute(I, 1));
    this.mat = new ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: {
        uTime: shared.uTime, uNight: shared.uNight, uHorizon: shared.uHorizon, uZenith: shared.uZenith, uSunDir: shared.uSunDir, uSun: sun.color, uFog: sun.fog, uFogRange: sun.fogRange,
        uHeight: { value: height }, uSand: { value: sand }, uRip: { value: this.ripTex }, uNoise: noise,
        uWorld: { value: new Vector4(WORLD.x0, WORLD.z0, WORLD.w, WORLD.d) }, uSandR: { value: new Vector4(SAND.x0, SAND.z0, SAND.x1 - SAND.x0, SAND.z1 - SAND.z0) },
        uGrid: { value: new Vector4(NX, NZ, SX, SZ) }, uAt: { value: new Vector2() },
        cShallow: { value: new Color(look.shallow) }, cMid: { value: new Color(look.mid) }, cDeep: { value: new Color(look.deep) }, cFoam: { value: new Color(0xffffff) },
      },
      vertexShader: /* glsl */ `
uniform float uTime; uniform vec2 uAt; uniform vec4 uWorld, uGrid; uniform sampler2D uHeight, uRip;
varying vec3 vP; varying vec2 vB; varying vec3 vNw; varying float vCrest;
${WAVE_GLSL}
vec2 worldUv(vec2 p){ return (clamp((p - uWorld.xy) / uWorld.zw, 0.0, 1.0) * (uGrid.xy - 1.0) + 0.5) / uGrid.xy; }
void main(){
  vec2 b = position.xz + uAt; vec2 uv = worldUv(b); float gr = texture2D(uHeight, uv).r;
  float s = seaStrength(gr); float far = 1.0 - smoothstep(34.0, 60.0, length(position.xz));
  vec3 n; vec3 o = seaWave(b, uTime, s * far, n);
  vP = vec3(b.x, 0.0, b.y) + o; vP.y += texture2D(uRip, uv).r * step(abs(position.x), 60.0);
  vP.y += 0.085 * (1.0 - smoothstep(0.1, 1.0, -gr)); // room for the wash that runs up the beach
  vB = b; vNw = n; vCrest = o.y / max(0.02, 0.35 * s);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
}`,
      fragmentShader: /* glsl */ `
uniform float uTime, uNight; uniform vec3 uHorizon, uZenith, uSunDir, uSun, uFog, cShallow, cMid, cDeep, cFoam; uniform vec2 uFogRange; uniform vec4 uWorld, uSandR, uGrid;
uniform sampler2D uHeight, uSand, uRip, uNoise;
varying vec3 vP; varying vec2 vB; varying vec3 vNw; varying float vCrest;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 worldUv(vec2 p){ return (clamp((p - uWorld.xy) / uWorld.zw, 0.0, 1.0) * (uGrid.xy - 1.0) + 0.5) / uGrid.xy; }
void main(){
  vec2 p = vP.xz, uv = worldUv(p); float base = texture2D(uHeight, uv).r, ground = base, still = max(0.0, -ground), live = 0.0;
  vec2 q = (p - uSandR.xy) / uSandR.zw;
  if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) { vec4 s = texture2D(uSand, (q * (uGrid.zw - 1.0) + 0.5) / uGrid.zw); ground = s.r; still = s.g; live = s.b; }
  float n1 = texture2D(uNoise, p * 0.06 + uTime * vec2(0.013, 0.006)).r, n2 = texture2D(uNoise, p * 0.097 + 0.37 - uTime * vec2(0.008, 0.012)).b;
  // The wash: a thin sheet of water that runs up the beach and slides back, only along the old shoreline.
  float run = 0.5 + 0.5 * sin(uTime * 0.62 + texture2D(uNoise, p * 0.017).r * 14.0);
  float wash = (0.012 + 0.075 * run + (n2 - 0.5) * 0.05) * (1.0 - smoothstep(0.06, 0.16, base)) - ground;
  float lift = vP.y - 0.085 * (1.0 - smoothstep(0.1, 1.0, -base));
  // Depth right here: standing water plus the wave on it, fading out where there is none.
  float d = max(still + lift * smoothstep(0.0, 0.25, still), base < 0.16 ? wash : 0.0);
  if (d < 0.003) discard;
  vec2 e = vec2(1.0) / uGrid.xy;
  vec2 rg = vec2(texture2D(uRip, uv + vec2(e.x, 0.0)).r - texture2D(uRip, uv - vec2(e.x, 0.0)).r, texture2D(uRip, uv + vec2(0.0, e.y)).r - texture2D(uRip, uv - vec2(0.0, e.y)).r);
  vec3 n = normalize(vNw + vec3(-rg.x * 1.7 + (n1 - 0.5) * 0.24, 0.0, -rg.y * 1.7 + (n2 - 0.5) * 0.32));
  vec3 v = normalize(cameraPosition - vP);
  float k1 = 1.0 - exp(-d * 1.35), k2 = smoothstep(0.6, 3.1, d + (n1 - 0.5) * 0.9);
  vec3 c = mix(cShallow, cMid, k1); c = mix(c, cDeep, k2);
  // Broad patches of light and shade, and green light through the tops of the waves.
  float patchy = texture2D(uNoise, p * 0.016 + uTime * vec2(0.0022, 0.0012)).r;
  c *= 0.9 + 0.2 * smoothstep(0.35, 0.7, patchy);
  c *= 0.84 + 0.46 * clamp(dot(n, uSunDir) - 0.45, 0.0, 1.0);
  c += vec3(0.02, 0.13, 0.1) * clamp(vCrest, 0.0, 1.2) * smoothstep(0.4, 1.4, d) * (1.0 - 0.6 * uNight);
  c *= uSun;
  // The mirror: pale sky low down, deep sky high up, soft white clouds in it.
  float fr = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0); vec3 rf = reflect(-v, n);
  vec3 sky = mix(uHorizon, uZenith, clamp(rf.y * 1.3 - 0.25, 0.0, 0.8));
  sky = mix(sky, vec3(1.0), smoothstep(0.52, 0.66, texture2D(uNoise, p * 0.011 + n.xz * 0.16 + uTime * 0.0014).r) * 0.55 * (1.0 - uNight));
  c = mix(c, sky, clamp(fr * 0.85 + 0.1, 0.0, 0.8) * smoothstep(0.0, 0.5, d));
  // Thin lines of light that slide over the waves, like the ones on the sea bed.
  float net = min(texture2D(uNoise, p * 0.078 + n.xz * 0.05 + uTime * vec2(0.008, 0.005)).g, texture2D(uNoise, p * 0.096 + 0.4 - uTime * vec2(0.006, 0.009)).g);
  c += uSun * smoothstep(0.12, 0.6, net) * 0.09 * smoothstep(0.7, 1.8, d);
  // Sparkles: little four-pointed glints that open and close, each in its own time.
  vec2 cell = floor(p * 0.95), at = fract(p * 0.95) - 0.5; float h1 = hash(cell), h2 = hash(cell + 17.0);
  at -= vec2(h1 - 0.5, h2 - 0.5) * 0.5; float beat = fract(uTime * (0.16 + 0.14 * h2) + h1 * 7.0), open = smoothstep(0.0, 0.09, beat) * (1.0 - smoothstep(0.09, 0.24, beat));
  float star = max(1.0 - (abs(at.x) + abs(at.y) + 7.0 * min(abs(at.x), abs(at.y))) / (0.3 * open + 0.001), 0.0);
  float sunny = smoothstep(0.42, 0.62, patchy + (n1 - 0.5) * 0.3) * step(0.45, h2);
  c += mix(vec3(1.0, 0.98, 0.9), vec3(0.75, 0.8, 1.0), uNight) * smoothstep(0.0, 0.35, star) * sunny * smoothstep(0.5, 1.4, d) * 0.9;
  // Foam: a rim that breathes at the shore, lace behind it, lines that walk in, rings and crests.
  float fn = n1 * 0.6 + n2 * 0.4, lace = texture2D(uNoise, p * 0.19 + (fn - 0.5) * 0.12 + uTime * vec2(0.003, 0.002)).g;
  float rim = 1.0 - smoothstep(0.018, 0.05 + 0.05 * run + (fn - 0.5) * 0.1, d);
  float web = smoothstep(0.12, 0.36, lace) * (1.0 - smoothstep(0.04, 0.3 + 0.12 * run, d)) * 0.85;
  float walk = fract(d * 1.35 + uTime * 0.13 + (fn - 0.5) * 0.35);
  float line = smoothstep(0.0, 0.08, walk) * (1.0 - smoothstep(0.08, 0.24, walk)) * (1.0 - smoothstep(0.3, 1.2, d)) * smoothstep(0.36, 0.5, n2 + 0.08) * (0.35 + 0.65 * smoothstep(0.05, 0.25, lace));
  float ring = smoothstep(0.05, 0.13, abs(rg.x) + abs(rg.y)) * smoothstep(0.3, 0.6, fn + 0.1);
  float crest = smoothstep(0.7, 1.05, vCrest + (n2 - 0.5) * 0.9) * smoothstep(0.8, 2.0, d) * (0.2 + 0.6 * smoothstep(0.1, 0.35, lace));
  float foam = clamp(max(max(max(rim, web), line * 0.85), max(ring * 0.8, crest)) + live * smoothstep(0.35, 0.6, fn) * 0.9, 0.0, 1.0);
  c = mix(c, cFoam * mix(vec3(1.0), uSun, 0.6), foam);
  float a = mix(0.26, 0.95, 1.0 - exp(-d * 1.1)) * smoothstep(0.0, 0.04, d); a = max(max(a, smoothstep(1.0, 2.2, d)), foam * 0.94);
  float fog = smoothstep(uFogRange.x, uFogRange.y, length(cameraPosition - vP));
  gl_FragColor = vec4(mix(c, uFog, fog), mix(a, 1.0, fog));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    this.mesh = new Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  dispose(): void { this.mesh.geometry.dispose(); this.ripTex.dispose(); }
  sync(x: number, z: number): void {
    (this.mat.uniforms.uAt!.value as Vector2).set(Math.round(x / STEP) * STEP, Math.round(z / STEP) * STEP);
    if (this.ripples.dirty) {
      const a = this.ripples.h, o = this.rip, f = DataUtils.toHalfFloat;
      for (let i = 0; i < a.length; i++) { const v = a[i]!; o[i] = v === 0 ? 0 : f(v); }
      this.ripTex.needsUpdate = true; this.ripples.dirty = false;
    }
  }
}

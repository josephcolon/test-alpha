/** The sky for low views (title, ending): a dome from horizon to deep blue with moon and stars, puffy toy clouds and a few far islets. */
import { BackSide, Color, InstancedMesh, Object3D, ShaderMaterial, SphereGeometry, type Camera, type Scene } from 'three';
import type { IsleLook } from '../isles/types.ts';
import { Rng } from '../core/rng.ts';
import { Builder, shared, toyMat } from './toy.ts';

export function buildSky(scene: Scene, look: IsleLook): void {
  // Both are instanced, so that looking down can set their count to 0 and save the draw call.
  const low = (cam: Camera): boolean => cam.matrixWorld.elements[9]! < 0.52, dome = new InstancedMesh(new SphereGeometry(1, 24, 12), new ShaderMaterial({
    side: BackSide, depthWrite: false, depthTest: false, uniforms: { uHorizon: shared.uHorizon, uZenith: shared.uZenith, uNight: shared.uNight, uTime: shared.uTime, uAurora: { value: look.aurora ?? 0 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position * 200.0, 1.0); gl_Position = p; }',
    fragmentShader: `uniform vec3 uHorizon, uZenith; uniform float uNight, uTime, uAurora; varying vec3 vD;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main(){ vec3 d = normalize(vD); float h = max(d.y, 0.0); vec3 c = mix(uHorizon, uZenith, smoothstep(0.0, 0.42, h)); c += (1.0 - smoothstep(0.0, 0.13, h)) * vec3(0.05, 0.035, 0.03);
if (uNight > 0.01) { vec3 m = normalize(vec3(0.3, 0.24, -0.93)); float a = acos(clamp(dot(d, m), -1.0, 1.0)); c += vec3(1.0, 0.93, 0.75) * exp(-a * 9.0) * 0.32 * uNight; c = mix(c, vec3(1.0, 0.96, 0.84), (1.0 - smoothstep(0.052, 0.056, a)) * uNight);
vec2 g = vec2(atan(d.x, -d.z) * 22.0, d.y * 26.0), i = floor(g), f = fract(g) - 0.5; float r = hash(i); f -= (vec2(hash(i + 5.0), hash(i + 9.0)) - 0.5) * 0.6; c += vec3(1.0, 0.97, 0.88) * step(0.62, r) * (1.0 - smoothstep(0.03, 0.05 + 0.05 * r, length(f))) * uNight * smoothstep(0.06, 0.2, h) * (0.75 + 0.25 * sin(uTime * (0.6 + r) + r * 40.0)); }
if (uAurora * uNight > 0.01) { // Slow curtains of green and pink light, brightest at their lower hem.
  float a = atan(d.x, -d.z), hem = 0.16 + 0.05 * sin(a * 3.0 + uTime * 0.05) + 0.03 * sin(a * 7.0 - uTime * 0.08), up = (h - hem) / 0.3;
  float fold = 0.55 + 0.45 * sin(a * 26.0 + 3.0 * sin(a * 5.0 + uTime * 0.1)), band = smoothstep(0.0, 0.08, up) * exp(-max(up, 0.0) * 3.2) * fold;
  c += mix(vec3(0.3, 0.95, 0.7), vec3(0.85, 0.45, 0.9), clamp(up * 1.4, 0.0, 1.0)) * band * 0.6 * uAurora * uNight; }
gl_FragColor = vec4(c, 1.0);
#include <colorspace_fragment>
}`,
  }), 1);
  dome.onBeforeRender = (_r, _s, cam: Camera) => { dome.count = low(cam) ? 1 : 0; }; dome.frustumCulled = false; dome.renderOrder = -10; scene.add(dome);
  // Clouds stand in a wide ring that travels with the camera. Not sent at all while the camera looks down.
  const b = new Builder(); for (const [x, y, z, r] of [[0, 0.15, 0, 1], [1.15, -0.12, 0.1, 0.72], [-1.1, -0.1, 0, 0.78], [0.55, 0.55, -0.1, 0.7], [-1.95, -0.32, 0, 0.46], [2, -0.32, 0, 0.45]] as const) b.ball(r, 0xffffff, { at: [x, y, z], seg: 10, rings: 6, scale: [1, 0.86, 0.8] });
  const N = 13, puff = new InstancedMesh(b.build().geometry, new ShaderMaterial({
    depthWrite: false, uniforms: { uHorizon: shared.uHorizon, uZenith: shared.uZenith, uNight: shared.uNight, uTime: shared.uTime },
    vertexShader: 'uniform float uTime; varying vec3 vN; varying float vY; void main(){ vec4 p = instanceMatrix * vec4(position, 1.0); float a = uTime * 0.0035, s = sin(a), k = cos(a); p.xz = mat2(k, s, -s, k) * p.xz; vN = normalize(mat3(instanceMatrix) * normal); vY = position.y; p.xz += cameraPosition.xz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `uniform vec3 uHorizon, uZenith; uniform float uNight; varying vec3 vN; varying float vY; void main(){ vec3 lo = mix(uHorizon, uZenith, 0.22), hi = mix(vec3(1.0), uHorizon * 1.12, 0.12 + 0.6 * uNight); float k = smoothstep(-0.5, 0.65, normalize(vN).y * 0.75 + vY * 0.35); gl_FragColor = vec4(mix(lo, hi, k), 1.0);
#include <colorspace_fragment>
}`,
  }), N), o = new Object3D(), rng = new Rng(31);
  for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2 + rng.range(-0.15, 0.15), r = rng.range(150, 175), s = rng.range(4.5, 9); o.position.set(Math.sin(a) * r, rng.range(9, 30), Math.cos(a) * r); o.rotation.y = Math.atan2(o.position.x, o.position.z); o.scale.set(s, s * 0.72, s); o.updateMatrix(); puff.setMatrixAt(i, o.matrix); }
  puff.frustumCulled = false; puff.renderOrder = -9; puff.onBeforeRender = (_r, _s, cam: Camera) => { puff.count = low(cam) ? N : 0; }; scene.add(puff);
  // Far islets, already pale with distance.
  const i = new Builder(), pale = (hex: number): number => new Color(hex).lerp(new Color(0xbfe4f2), 0.42).getHex();
  for (const [x, z, s] of [[-58, -92, 1.25], [18, -104, 1], [74, -84, 1.4]] as const) i.ball(9 * s, pale(look.shore.flat), { at: [x, -0.6, z], scale: [1.15, 0.16, 0.6], seg: 18, rings: 6 }).ball(7 * s, pale(look.turf.low), { at: [x, 0.2, z], scale: [1.05, 0.62, 0.6], seg: 16, rings: 8 }).ball(4.6 * s, pale(look.turf.base), { at: [x + 5 * s, 0.2, z], scale: [1, 0.55, 0.6], seg: 14, rings: 7 });
  const far = i.mesh(toyMat, false); far.receiveShadow = false; scene.add(far);
}

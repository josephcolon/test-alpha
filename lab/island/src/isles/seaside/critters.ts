/** Small friendly life that needs nobody: gulls that take off and land again, shy crabs, fish shadows, a fish that leaps. */
import { BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, Object3D, ShaderMaterial, Vector3, type Scene } from 'three';
import { clamp, damp, turn as turnTo } from '../../core/math.ts';
import type { Rng } from '../../core/rng.ts';
import type { Fx } from '../../render/fx.ts';
import { Builder, instances, shared, toyMat } from '../../render/toy.ts';
import type { Ground } from '../../world/ground.ts';
import { PLACES } from './land.ts';

type Shake = (kind: string, x: number, y: number, z: number, force: number) => void;
const FAR = 17, o = new Object3D(), wing = new Matrix4(), part = new Object3D();
const near = (x: number, z: number): number => { const a = shared.uPushA.value as Vector3, b = shared.uPushB.value as Vector3; return Math.min(Math.hypot(a.x - x, a.y - z), Math.hypot(b.x - x, b.y - z)); };

interface Gull { x: number; y: number; z: number; yaw: number; bank: number; mode: 0 | 1 | 2; t: number; perch: number; cx: number; cz: number; r: number; h: number; a: number; dir: number; flap: number; beat: number }
interface Crab { x: number; z: number; hx: number; hz: number; tx: number; tz: number; yaw: number; wait: number; down: number; hide: number; step: number; dance: number }

export function buildCritters(scene: Scene, ground: Ground, fx: Fx, rng: Rng, onShake: Shake): { update(dt: number, t: number): void; /** Somebody called: the fish nearest by leaps, and crabs dance. True when anybody did. */ greet(x: number, z: number): boolean } {
  // Only those near the heroes are sent to the graphics card.
  let flying = 0, walking = 0;
  // ---- Gulls ----
  const body = new Builder().ball(0.3, 0xffffff, { scale: [0.82, 0.8, 1.35], seg: 10, rings: 7 }).ball(0.2, 0xffffff, { at: [0, 0.27, 0.3], seg: 9, rings: 6 }).cone(0.06, 0.2, 0xffa94d, { at: [0, 0.25, 0.55], rot: [Math.PI / 2, 0, 0], seg: 6 }).ball(0.036, 0x4a4060, { at: [0.12, 0.32, 0.44], seg: 6 }).ball(0.036, 0x4a4060, { at: [-0.12, 0.32, 0.44], seg: 6 }).ball(0.15, 0xc9d3ea, { at: [0, 0.03, -0.46], scale: [0.8, 0.3, 1.4], seg: 6 }).build();
  const feather = new Builder().ball(0.5, 0xd3dcf0, { at: [0.42, 0, 0], scale: [0.95, 0.12, 0.42], seg: 8, rings: 5 }).ball(0.3, 0xd3dcf0, { at: [0.95, 0, -0.07], scale: [1.2, 0.12, 0.5], seg: 7, rings: 5 }).ball(0.16, 0x8e92b8, { at: [1.26, 0, -0.11], scale: [1.3, 0.14, 0.62], seg: 6, rings: 4 }).build();
  const pa = PLACES.pierLand, pe = PLACES.pierEnd, py = ground.land(pa.x, pa.z) + 0.05, L = PLACES.lighthouse, perches: [number, number, number][] = [];
  for (const [i, s] of [[4, 1], [3, -1], [1, 1], [2, 1], [4, -1]] as const) perches.push([pa.x + 0.4 + ((pe.x - pa.x - 0.4) * i) / 4, py + 0.94, pa.z + s * 1.45]);
  { const ly = ground.height(L.x, L.z) - 0.1; perches.push([L.x + 1.24, ly + 6.9, L.z + 0.2]); }
  const G = 7, gulls: Gull[] = [], taken = new Int8Array(perches.length).fill(-1);
  for (const [i, [cx, cz, r]] of ([[-38, 4, 7], [-37, 6, 9], [-7, 26, 8], [-1, 25, 6], [33, 1, 8], [36, -6, 7], [12, 13, 7]] as const).entries()) gulls.push({ x: cx + r, y: 5, z: cz, yaw: 0, bank: 0, mode: 1, t: rng.range(6, 22), perch: -1, cx, cz, r, h: rng.range(4.8, 6.6), a: rng.range(0, 6.28), dir: i % 2 ? 1 : -1, flap: 0, beat: rng.range(0, 6) });
  for (const [i, p] of [[0, 0], [1, 1], [5, 5]] as const) { const g = gulls[i]!, q = perches[p]!; g.mode = 0; g.perch = p; taken[p] = i; g.x = q[0]; g.y = q[1]; g.z = q[2]; g.yaw = rng.range(-1, 1); }
  const bodies = instances({ geometry: body.geometry, parts: {} }, G, toyMat), wings = instances({ geometry: feather.geometry, parts: {} }, G * 2, toyMat, false); bodies.count = G; wings.count = G * 2; scene.add(bodies, wings);
  const gull = (g: Gull, i: number, dt: number, calm: number): void => {
    g.t -= dt; const px = g.x, pz = g.z, py0 = g.y;
    if (g.mode === 0) {
      g.flap = damp(g.flap, 0, 6, dt); g.bank = damp(g.bank, 0, 5, dt); g.y = damp(g.y, perches[g.perch]![1], 9, dt); g.yaw += Math.sin(g.t * 0.7 + i) * 0.12 * dt;
      const shy = near(g.x, g.z) < 2.9 && perches[g.perch]![1] < 4; if (shy || g.t < 0) { taken[g.perch] = -1; g.perch = -1; g.mode = 1; g.t = rng.range(12, 24); g.a = Math.atan2(g.z - g.cz, g.x - g.cx); if (shy) onShake('gull', g.x, g.y + 0.2, g.z, 1); }
    } else {
      let tx: number, ty: number, tz: number;
      if (g.mode === 1) {
        g.a += (g.dir * 3.1 * calm * dt) / g.r; tx = g.cx + Math.cos(g.a) * g.r; tz = g.cz + Math.sin(g.a) * g.r; ty = g.h + Math.sin(g.a * 2 + i) * 0.7;
        if (g.t < 0) { g.t = rng.range(8, 16); for (let k = 0; k < perches.length; k++) { const p = perches[k]!; if (taken[k]! < 0 && Math.hypot(p[0] - g.x, p[2] - g.z) < 17 && near(p[0], p[2]) > 5) { taken[k] = i; g.perch = k; g.mode = 2; break; } } }
      } else { const p = perches[g.perch]!; tx = p[0]; tz = p[2]; const d = Math.hypot(tx - g.x, tz - g.z); ty = p[1] + Math.min(2, d * 0.35); if (d < 0.12) { g.mode = 0; g.t = rng.range(14, 30); g.x = tx; g.z = tz; } }
      if (g.mode === 1 && near(g.x, g.z) < 7) ty = Math.max(ty, ground.height(g.x, g.z) + 5.4);
      const k = g.mode === 2 ? 1.5 : 0.9; g.x = damp(g.x, tx, k, dt); g.z = damp(g.z, tz, k, dt); g.y = damp(g.y, ty, k * 1.2, dt);
      const vx = g.x - px, vz = g.z - pz, up = (g.y - py0) / dt; if (vx * vx + vz * vz > 1e-7) { const dy = turnTo(g.yaw, Math.atan2(vx, vz)), w = Math.min(1, dt * 5); g.yaw += dy * w; g.bank = damp(g.bank, clamp(-dy * 2.2, -0.6, 0.6), 4, dt); }
      // Mostly gliding, a few beats now and then, busy when climbing or landing.
      g.flap = damp(g.flap, g.mode === 2 ? 0.75 : clamp(up * 0.6, 0, 0.9) + Math.max(0, Math.sin(g.t * 0.9 + i)) * 0.55, 3, dt);
    }
    g.beat += dt * (5 + g.flap * 6) * calm; o.position.set(g.x, g.y + (g.mode ? Math.sin(g.beat) * -0.06 * g.flap : 0), g.z); o.rotation.set(0, g.yaw, g.bank, 'YXZ'); o.scale.setScalar(1.12); o.updateMatrix(); if (near(g.x, g.z) > FAR) return; const w = flying++; bodies.setMatrixAt(w, o.matrix);
    for (let s = 0; s < 2; s++) { const e = s ? -1 : 1, fold = g.mode === 0 ? 1 - Math.min(1, g.flap) : 0; part.position.set(e * (0.16 + 0.06 * fold), 0.08, 0.05); part.rotation.set(0, 0, 0); part.scale.set(e, 1, 1); part.rotation.z = e * (0.16 + Math.sin(g.beat) * 0.85 * g.flap) * (1 - fold) - e * fold * 1.25; part.rotation.y = e * fold * 1.35; if (fold > 0.5) part.scale.set(e * 0.52, 1, 0.8); part.updateMatrix(); wing.multiplyMatrices(o.matrix, part.matrix); wings.setMatrixAt(w * 2 + s, wing); }
  };

  // ---- Crabs: they walk sideways, and dig in when somebody comes close ----
  const red = 0xff9079, cb = new Builder().ball(0.3, red, { at: [0, 0.22, 0], scale: [1.2, 0.72, 0.9], seg: 8, rings: 4 }).ball(0.17, 0xffc4ae, { at: [0, 0.17, 0.17], scale: [1.2, 0.6, 0.7], seg: 6, rings: 3 });
  for (const s of [-1, 1]) { cb.tube(0.028, 0.034, 0.16, red, { at: [s * 0.11, 0.46, 0.12], seg: 5 }).ball(0.08, 0xffffff, { at: [s * 0.11, 0.57, 0.12], seg: 6, rings: 4 }).ball(0.046, 0x4a4060, { at: [s * 0.105, 0.58, 0.175], seg: 5, rings: 3 }).ball(0.125, red, { at: [s * 0.44, 0.25, 0.22], scale: [1, 0.85, 1.15], seg: 6, rings: 4 }).ball(0.07, 0xffb39f, { at: [s * 0.4, 0.31, 0.34], scale: [0.7, 0.7, 1.2], seg: 5, rings: 3 }); for (const z of [-0.16, 0.0]) cb.ball(0.07, 0xf27f6a, { at: [s * 0.37, 0.07, z], scale: [1.3, 1, 0.8], seg: 4, rings: 2 }); }
  const crabs: Crab[] = ([[-26.2, 9.4], [11.8, 11.2], [14.8, 7.4], [36.6, 0.2], [-30.6, 7.6], [-15.4, 13.2], [3.4, 13.6], [31, 0.4]] as const).map(([x, z]) => ({ x, z, hx: x, hz: z, tx: x, tz: z, yaw: rng.range(-0.5, 0.5), wait: rng.range(0, 3), down: 0, hide: 0, step: 0, dance: 0 }));
  const crabM = instances(cb.build(), crabs.length, toyMat, false); crabM.count = crabs.length; scene.add(crabM);
  const crab = (c: Crab, dt: number, calm: number): void => {
    const d = near(c.x, c.z); if (d < 2.7) { if (c.hide <= 0) onShake('crab', c.x, ground.land(c.x, c.z) + 0.2, c.z, 0.4); c.hide = 3.5; } else if (d > 3.6) c.hide = Math.max(0, c.hide - dt);
    c.down = damp(c.down, c.hide > 0 ? 1 : 0, c.hide > 0 ? 9 : 3, dt); let go = 0;
    if (c.hide <= 0) {
      const dx = c.tx - c.x, dz = c.tz - c.z, l = Math.hypot(dx, dz);
      if (c.wait > 0) c.wait -= dt; else if (l < 0.08) { c.wait = rng.range(0.8, 3.4); const a = rng.range(0, 6.28), r = rng.range(0.6, 1.9), x = c.hx + Math.cos(a) * r, z = c.hz + Math.sin(a) * r * 0.6, h = ground.land(x, z); if (h > 0.05 && h < 1.1) { c.tx = x; c.tz = z; } }
      else { go = Math.min(l, 0.95 * calm * dt); c.x += (dx / l) * go; c.z += (dz / l) * go; let f = Math.atan2(dx, dz) + Math.PI / 2; if (Math.cos(f) < 0) f += Math.PI; c.yaw += turnTo(c.yaw, f) * Math.min(1, dt * 4); }
    }
    let jig = 0; if (c.dance > 0) { c.dance -= dt; c.hide = 0; jig = Math.sin(c.dance * 13); }
    c.step += go * 16; o.position.set(c.x, ground.land(c.x, c.z) - c.down * 0.62 + Math.abs(Math.sin(c.step)) * 0.05 + Math.abs(jig) * 0.22, c.z); o.rotation.set(0, c.yaw + jig * 0.5, Math.sin(c.step) * 0.09 + jig * 0.16, 'YXZ'); o.scale.setScalar(1.15); o.updateMatrix(); if (near(c.x, c.z) < FAR) crabM.setMatrixAt(walking++, o.matrix);
  };

  // ---- Fish: soft shadows that swim in rings and part for the heroes, all in the shader ----
  const schools = [[-11, 20.2, 2.6], [2.5, 19.4, 2.2], [-38.4, 7.6, 2.6], [21.5, 10.4, 3], [23, -8.8, 1.7], [34, 6.2, 2.4], [-37, -7, 2.6]] as const, per = 5, at = new Float32Array(schools.length * per * 4), fg = new InstancedBufferGeometry();
  schools.forEach((s, j) => { for (let i = 0; i < per; i++) { const n = (j * per + i) * 4; at[n] = s[0]; at[n + 1] = s[1]; at[n + 2] = s[2] * rng.range(0.6, 1.1); at[n + 3] = i * rng.range(0.4, 0.62) + j; } });
  fg.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3)); fg.setIndex([0, 2, 1, 0, 3, 2]); fg.setAttribute('aAt', new InstancedBufferAttribute(at, 4)); fg.instanceCount = schools.length * per;
  const shadows = new Mesh(fg, new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, uniforms: { uTime: shared.uTime, uNight: shared.uNight, uPushA: shared.uPushA, uPushB: shared.uPushB },
    vertexShader: `attribute vec4 aAt; uniform float uTime; uniform vec3 uPushA, uPushB; varying vec2 vU; varying float vT;
vec2 flee(vec2 p, vec2 q){ vec2 d = p - q; float l = length(d); return d / max(l, 0.1) * max(0.0, 3.4 - l); }
vec2 way(float t){ float a = t * 0.34 + aAt.w; return aAt.xy + vec2(cos(a), sin(a) * 0.72) * aAt.z * (1.0 + 0.16 * sin(a * 3.0 + aAt.w * 5.0)); }
void main(){ vec2 a = way(uTime), b = way(uTime + 0.1), f = normalize(b - a), r = vec2(f.y, -f.x); a += flee(a, uPushA.xy) + flee(a, uPushB.xy); vU = position.xz; vT = uTime * 7.0 + aAt.w * 9.0; vec2 w = a + r * position.x * 0.26 + f * position.z * 0.5; gl_Position = projectionMatrix * viewMatrix * vec4(w.x, 0.04, w.y, 1.0); }`,
    fragmentShader: `varying vec2 vU; varying float vT; uniform float uNight; void main(){ vec2 p = vU; p.x += sin(vT + p.y * 2.6) * 0.22 * (0.65 - p.y * 0.5); float body = length(vec2(p.x * 1.75, (p.y - 0.22) * 1.3)) - 0.92, tail = max(abs(p.x) * 1.5 - (-p.y - 0.42) * 1.25, -p.y - 0.96); float a = 1.0 - smoothstep(-0.12, 0.1, min(body, tail)); if (a < 0.01) discard; gl_FragColor = vec4(0.07, 0.3, 0.46, a * (0.36 - 0.1 * uNight)); }` }));
  shadows.frustumCulled = false; shadows.renderOrder = 6; scene.add(shadows);

  // ---- Now and then one leaps ----
  const fish = new Builder().ball(0.3, 0xffb27a, { scale: [0.55, 0.8, 1.35], seg: 10, rings: 7 }).ball(0.2, 0xffe2c4, { at: [0, -0.08, 0.06], scale: [0.62, 0.7, 1.4], seg: 8, rings: 5 }).cone(0.2, 0.3, 0xff9a86, { at: [0, 0, -0.5], rot: [Math.PI / 2, 0, 0], scale: [0.4, 1, 1], seg: 5 }).cone(0.12, 0.2, 0xff9a86, { at: [0, 0.27, -0.02], scale: [0.4, 1, 1], seg: 5 }).ball(0.05, 0x4a4060, { at: [0.14, 0.06, 0.25], seg: 6 }).ball(0.05, 0x4a4060, { at: [-0.14, 0.06, 0.25], seg: 6 }).mesh(toyMat);
  fish.visible = false; scene.add(fish); let wait = 5, leap = -1, fx0 = 0, fz0 = 0, fa = 0;
  const plop = (x: number, z: number): void => { fx.burst('drop', x, 0.1, z, DROPS); fx.burst('ring', x, 0.1, z, RING); };
  const jump = (j: number): void => { const s = schools[j]!; fa = rng.range(0, 6.28); fx0 = s[0] - Math.sin(fa); fz0 = s[1] - Math.cos(fa) * 0.6; leap = 0; fish.visible = true; plop(fx0, fz0); };
  return {
    greet(x, z) {
      let any = false; for (const c of crabs) if (Math.hypot(c.x - x, c.z - z) < 11) { c.dance = 1.9; any = true; }
      if (leap < 0) { let best = -1, bd = 17; for (let j = 0; j < schools.length; j++) { const d = Math.hypot(schools[j]![0] - x, schools[j]![1] - z); if (d < bd) { bd = d; best = j; } } if (best >= 0) { jump(best); any = true; } } return any;
    },
    update(dt, t) {
      const calm = (shared.uWind.value as number) < 0.5 ? 0.55 : 1;
      flying = walking = 0; for (let i = 0; i < G; i++) gull(gulls[i]!, i, dt, calm); bodies.count = flying; wings.count = flying * 2; bodies.visible = wings.visible = flying > 0; bodies.instanceMatrix.needsUpdate = wings.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < crabs.length; i++) crab(crabs[i]!, dt, calm); crabM.count = walking; crabM.visible = walking > 0; crabM.instanceMatrix.needsUpdate = true;
      { let seen = false; for (let j = 0; j < schools.length; j++) if (near(schools[j]![0], schools[j]![1]) < 18) seen = true; shadows.visible = seen; }
      if (leap < 0) { wait -= dt; if (wait < 0) { wait = rng.range(5, 10); let best = -1, bd = 24; for (let j = 0; j < schools.length; j++) { const d = near(schools[j]![0], schools[j]![1]); if (d > 3 && d < bd) { bd = d; best = j; } } if (best >= 0) jump(best); } }
      else { leap += dt / 1.05; const k = leap; if (k >= 1) { leap = -1; fish.visible = false; plop(fish.position.x, fish.position.z); } else { fish.position.set(fx0 + Math.sin(fa) * 2.3 * k, 5.6 * k * (1 - k) - 0.15, fz0 + Math.cos(fa) * 1.8 * k); fish.rotation.set((k - 0.5) * 2.3, fa, Math.sin(t * 16) * 0.12, 'YXZ'); } }
    },
  };
}

const DROPS = { n: 7, color: [0xffffff, 0xcdf3fa], size: 0.11, out: 1.3, up: 2.4, fall: 0.9, life: 0.6 }, RING = { n: 1, size: 0.8, life: 1.1 };

/** Draws the land: fixed chunks for the islands and one fine mesh for the sand, of which only touched rows are sent again. */
import {
  BufferAttribute, BufferGeometry, Color, DataTexture, DataUtils, DynamicDrawUsage, Group, HalfFloatType, LinearFilter, Mesh, MeshLambertMaterial, RGBAFormat, RedFormat, Sphere, Vector3, Vector4, type IUniform,
} from 'three';
import type { IsleLook } from '../isles/types.ts';
import { CELL, NX, NZ, SAND, STUFF, SX, SZ, WORLD, baseGrass, baseH, basePath, baseStuff, sampleBase } from '../world/land.ts';
import type { SandField } from '../world/sand.ts';
import { shared } from './toy.ts';

const CHUNK = 24, WIDE = 48; // cells: wide ones, for the camera sees a wide strip and each chunk is a draw call

/** Heights of the untouched land, for the water shader. */
export function heightTexture(): DataTexture {
  const d = new Uint16Array(NX * NZ);
  for (let i = 0; i < d.length; i++) d[i] = DataUtils.toHalfFloat(baseH[i]!);
  const t = new DataTexture(d, NX, NZ, RedFormat, HalfFloatType);
  t.magFilter = t.minFilter = LinearFilter; t.needsUpdate = true;
  return t;
}

export interface TerrainUniforms { uPaint: IUniform; uNoise: IUniform; uCloud: IUniform; uWaterTint: IUniform }
function landMaterial(u: TerrainUniforms, look: IsleLook): MeshLambertMaterial {
  const m = new MeshLambertMaterial({ color: 0xffffff });
  const pal: Record<string, IUniform> = {
    cSand: { value: new Color(look.shore.flat) }, cSandDeep: { value: new Color(look.shore.deep) }, cWet: { value: new Color(look.shore.wet) }, cSea: { value: new Color(look.shore.sea) },
    cGrass: { value: new Color(look.turf.base) }, cGrassHi: { value: new Color(look.turf.high) }, cGrassLo: { value: new Color(look.turf.low) }, cPath: { value: new Color(look.turf.path) },
    cStuff: { value: new Color(STUFF.color) }, cStuffDeep: { value: new Color(STUFF.deep) }, uField: { value: new Vector4(SAND.x0, SAND.z0, SAND.x1, SAND.z1) },
    uWorld: { value: new Vector4(WORLD.x0, WORLD.z0, WORLD.w, WORLD.d) },
  };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, pal, { uTime: shared.uTime, uWind: shared.uWind, uHorizon: shared.uHorizon, uNight: shared.uNight });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 cover; varying vec3 vCover; varying vec3 vW; varying float vUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCover = cover; vW = position; vUp = normal.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vCover; varying vec3 vW; varying float vUp;
uniform sampler2D uPaint, uNoise; uniform float uTime, uCloud, uWind, uNight; uniform vec3 uHorizon; uniform vec4 uWorld, uField;
uniform vec3 cSand, cSandDeep, cWet, cSea, cGrass, cGrassHi, cGrassLo, cPath, cStuff, cStuffDeep;`)
      .replace('#include <color_fragment>', `
vec2 p = vW.xz; vec3 big = texture2D(uNoise, p * 0.021).rgb; vec3 fine = texture2D(uNoise, p * 0.13).rgb;
float g = vCover.x + (fine.r - 0.5) * 0.34; float gr = smoothstep(0.47, 0.53, g);
// The field may be made of something else than the shore: soil, snow, building ground.
vec2 fa = p - uField.xy, fb = uField.zw - p; float inF = smoothstep(0.0, 1.5, min(min(fa.x, fa.y), min(fb.x, fb.y))) * smoothstep(0.35, 0.65, vCover.z + (fine.r - 0.5) * 0.4);
vec3 sand = mix(mix(cSand, cStuff, inF), mix(cSandDeep, cStuffDeep, inF), clamp((1.0 - vUp) * 2.2 + (fine.b - 0.5) * 0.5 + (big.r - 0.5) * 0.4, 0.0, 1.0));
float wet = 1.0 - smoothstep(0.03, 0.2, vW.y + (fine.r - 0.5) * 0.1);
sand *= 1.0 + 0.05 * sin(p.y * 5.2 + p.x * 1.1 + big.r * 22.0) * (1.0 - wet) * smoothstep(0.35, 0.65, big.b);
sand = mix(sand, cWet, wet * 0.8); sand = mix(sand, uHorizon, smoothstep(0.13, 0.05, vW.y + (fine.r - 0.5) * 0.04) * smoothstep(-0.12, 0.0, vW.y) * 0.3); sand = mix(sand, cSea, smoothstep(-0.1, -0.9, vW.y) * 0.7);
vec3 grass = mix(cGrassLo, cGrass, smoothstep(0.25, 0.6, big.r + (fine.r - 0.5) * 0.35));
grass = mix(grass, cGrassHi, clamp(smoothstep(0.55, 0.8, big.r + (fine.b - 0.5) * 0.3) * 0.7 + smoothstep(1.7, 5.0, vW.y) * 0.8, 0.0, 1.0));
// Short strokes of blades, and wind that runs over the meadow in slow bands.
float blade = texture2D(uNoise, vec2(p.x * 0.9, p.y * 0.34)).b - 0.5; grass *= 1.0 + blade * 0.2;
float wind = texture2D(uNoise, p * 0.028 - uTime * vec2(0.016, 0.007) * uWind).r; grass = mix(grass, cGrassHi, smoothstep(0.55, 0.72, wind) * 0.34);
// The turf has a thickness: a light lip, a darker foot, and a shadow on the sand below it.
grass = mix(grass, cGrassHi * 1.04, smoothstep(0.52, 0.55, g) * (1.0 - smoothstep(0.57, 0.64, g)) * 0.75);
grass *= 1.0 - 0.2 * (1.0 - smoothstep(0.49, 0.535, g));
sand *= 1.0 - 0.17 * smoothstep(0.34, 0.47, g);
float pr = vCover.y + (fine.r - 0.5) * 0.5, pa = smoothstep(0.45, 0.52, pr);
grass *= 1.0 - 0.1 * smoothstep(0.3, 0.45, pr); vec3 way = mix(cPath, cPath * 0.9, fine.b * 0.6); way *= 1.0 - 0.14 * (1.0 - smoothstep(0.5, 0.68, pr));
grass = mix(grass, way, pa);
vec3 landC = mix(sand * mix(vec3(1.0), vec3(1.04, 1.06, 1.42), uNight), grass * mix(vec3(1.0), vec3(1.0, 1.08, 1.2), uNight), gr);
vec4 dye = texture2D(uPaint, (p - uWorld.xy) / uWorld.zw);
landC = landC * (1.0 - dye.a * 0.85) + dye.rgb * 0.85 * (0.86 + 0.28 * fine.b);
float deep = smoothstep(0.02, -0.5, vW.y);
if (deep > 0.0) { float c1 = texture2D(uNoise, p * 0.085 + uTime * vec2(0.012, 0.008)).g, c2 = texture2D(uNoise, p * 0.11 - uTime * vec2(0.01, 0.013)).g; landC += min(c1, c2) * deep * 1.1 * smoothstep(-3.0, -0.8, vW.y) * uCloud; }
float cloud = texture2D(uNoise, p * 0.0065 + uTime * vec2(0.0016, 0.0007)).r;
landC *= 1.0 - 0.17 * uCloud * smoothstep(0.52, 0.68, cloud);
diffuseColor.rgb = landC;`);
  };
  m.customProgramCacheKey = () => 'land';
  return m;
}

/** Do the nine points of two by two cells lie on the surface that their four corners span? */
function plain(f: ArrayLike<number>, i: number, j: number, eps: number): boolean {
  const n = j * NX + i, a = f[n]!, b = f[n + 2]!, c = f[n + 2 * NX]!, e = f[n + 2 * NX + 2]!, near = (v: number, w: number): boolean => Math.abs(v - w) < eps;
  return near(f[n + 1]!, (a + b) / 2) && near(f[n + NX]!, (a + c) / 2) && near(f[n + NX + 2]!, (b + e) / 2) && near(f[n + 2 * NX + 1]!, (c + e) / 2) && near(f[n + NX + 1]!, (a + b + c + e) / 4);
}

export class TerrainView {
  readonly group = new Group(); private readonly fine: Mesh[] = []; private readonly rough: Mesh[] = []; private far = false; get isFar(): boolean { return this.far; }
  /** The land in tiles, and all of it in one for pictures so wide that every tile is in them: then a tile is only one more call. */
  private readonly land: Mesh[] = []; private whole!: Mesh; get isWide(): boolean { return this.whole.visible; }
  wide(on: boolean): void { if (on === this.whole.visible) return; this.whole.visible = on; for (const m of this.land) m.visible = !on; }
  /** Coarser sand while the camera is far away. */
  detail(far: boolean): void { if (far === this.far) return; this.far = far; for (const m of this.fine) m.visible = !far; for (const m of this.rough) m.visible = far; }
  private readonly sand: SandField;
  private readonly pos: BufferAttribute; private readonly nor: BufferAttribute;
  /** R ground height, G water depth, B liveliness, for the water shader. */
  readonly sandTexture: DataTexture;
  private readonly texData = new Uint16Array(SX * SZ * 4);

  constructor(sand: SandField, u: TerrainUniforms, look: IsleLook) {
    this.sand = sand;
    const mat = landMaterial(u, look);
    // The farthest shore is shallow and nearly always in the picture together with the row before it: one tile for both.
    for (let cj = 0; cj < NZ - 1; cj += cj ? CHUNK : 2 * CHUNK) for (let ci = 0; ci < NX - 1; ci += WIDE) this.chunk(ci, cj, WIDE, cj ? CHUNK : 2 * CHUNK, mat);
    this.land.push(...(this.group.children as Mesh[]));
    this.whole = this.chunk(0, 0, NX - 1, NZ - 1, mat, true)!; this.whole.visible = false;
    // The fine sand.
    const P = new Float32Array(SX * SZ * 3), M = new Float32Array(SX * SZ * 3), C = new Float32Array(SX * SZ * 3);
    for (let j = 0; j < SZ; j++) for (let i = 0; i < SX; i++) {
      const n = j * SX + i, x = SAND.x0 + i * SAND.cell, z = SAND.z0 + j * SAND.cell;
      P[n * 3] = x; P[n * 3 + 1] = sand.h[n]!; P[n * 3 + 2] = z; C[n * 3] = sampleBase(baseGrass, x, z); C[n * 3 + 1] = sampleBase(basePath, x, z); C[n * 3 + 2] = sampleBase(baseStuff, x, z);
    }
    this.pos = new BufferAttribute(P, 3).setUsage(DynamicDrawUsage); this.nor = new BufferAttribute(M, 3).setUsage(DynamicDrawUsage);
    this.normals(0, 0, SX - 1, SZ - 1);
    // Six tiles that share one set of vertices, so only the visible ones are drawn.
    const cover = new BufferAttribute(C, 3), TW = (SX - 1) / 2, TD = (SZ - 1) / 3;
    for (let tj = 0; tj < 3; tj++) for (let ti = 0; ti < 2; ti++) {
      const I = new Uint16Array(TW * TD * 6), g = new BufferGeometry(); let k = 0;
      for (let j = tj * TD; j < (tj + 1) * TD; j++) for (let i = ti * TW; i < (ti + 1) * TW; i++) { const a = j * SX + i; I[k++] = a; I[k++] = a + SX; I[k++] = a + 1; I[k++] = a + 1; I[k++] = a + SX; I[k++] = a + SX + 1; }
      g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setAttribute('cover', cover); g.setIndex(new BufferAttribute(I, 1));
      const w = TW * SAND.cell, d = TD * SAND.cell; g.boundingSphere = new Sphere(new Vector3(SAND.x0 + (ti + 0.5) * w, 0.5, SAND.z0 + (tj + 0.5) * d), Math.hypot(w, d) / 2 + 2);
      const mesh = new Mesh(g, mat); mesh.receiveShadow = true; mesh.name = 'sand'; this.group.add(mesh); this.fine.push(mesh);
    }
    // From far away every second row is enough; that is also the grid of the land round it, so the seam stays shut.
    // Two halves instead of six tiles: from there most of it is in the picture anyway, and every tile is a drawing call.
    for (let half = 0; half < 2; half++) {
      const L = new Uint16Array((TW * (SZ - 1) * 6) / 4), g = new BufferGeometry(); let k = 0;
      for (let j = 0; j < SZ - 1; j += 2) for (let i = half * TW; i < (half + 1) * TW; i += 2) { const a = j * SX + i, b = a + 2 * SX; L[k++] = a; L[k++] = b; L[k++] = a + 2; L[k++] = a + 2; L[k++] = b; L[k++] = b + 2; }
      g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setAttribute('cover', cover); g.setIndex(new BufferAttribute(L, 1));
      const w = TW * SAND.cell, d = (SZ - 1) * SAND.cell; g.boundingSphere = new Sphere(new Vector3(SAND.x0 + (half + 0.5) * w, 0.5, SAND.z0 + d / 2), Math.hypot(w, d) / 2 + 2);
      const mesh = new Mesh(g, mat); mesh.receiveShadow = true; mesh.name = 'sand'; mesh.visible = false; this.group.add(mesh); this.rough.push(mesh);
    }
    this.sandTexture = new DataTexture(this.texData, SX, SZ, RGBAFormat, HalfFloatType);
    this.sandTexture.magFilter = this.sandTexture.minFilter = LinearFilter;
    this.sand.waterDirty = true; this.sync();
  }
  private chunk(ci: number, cj: number, wide: number, deep: number, mat: MeshLambertMaterial, thrifty = false): Mesh | null {
    const w = Math.min(wide, NX - 1 - ci), d = Math.min(deep, NZ - 1 - cj), idx: number[] = [], map = new Map<number, number>(), pos: number[] = [], nor: number[] = [], cov: number[] = [];
    const vert = (i: number, j: number): number => {
      const n = j * NX + i, had = map.get(n);
      if (had !== undefined) return had;
      const l = baseH[j * NX + Math.max(0, i - 1)]!, r = baseH[j * NX + Math.min(NX - 1, i + 1)]!, u = baseH[Math.max(0, j - 1) * NX + i]!, b = baseH[Math.min(NZ - 1, j + 1) * NX + i]!;
      const nx = l - r, nz = u - b, ny = 2 * CELL, q = 1 / Math.hypot(nx, ny, nz), id = pos.length / 3;
      pos.push(WORLD.x0 + i * CELL, baseH[n]!, WORLD.z0 + j * CELL); nor.push(nx * q, ny * q, nz * q); cov.push(baseGrass[n]!, basePath[n]!, baseStuff[n]!);
      map.set(n, id); return id;
    };
    const eaten = new Set<number>();
    // Seen from far: where four cells lie as flat as one, one is enough.
    if (thrifty) for (let j = cj; j + 1 < cj + d; j += 2) for (let i = ci; i + 1 < ci + w; i += 2) {
      const x = WORLD.x0 + i * CELL, z = WORLD.z0 + j * CELL;
      if (x + 2 * CELL > SAND.x0 && x < SAND.x1 && z + 2 * CELL > SAND.z0 && z < SAND.z1) continue;
      if (!plain(baseH, i, j, 0.03) || !plain(baseGrass, i, j, 0.06) || !plain(basePath, i, j, 0.06)) continue;
      for (const n of [j * NX + i, j * NX + i + 1, (j + 1) * NX + i, (j + 1) * NX + i + 1]) eaten.add(n);
      if (Math.max(baseH[j * NX + i]!, baseH[j * NX + i + 2]!, baseH[(j + 2) * NX + i]!, baseH[(j + 2) * NX + i + 2]!) < -2.4) continue;
      const a = vert(i, j), b = vert(i + 2, j), c = vert(i, j + 2), e = vert(i + 2, j + 2);
      idx.push(a, c, b, b, c, e);
    }
    for (let j = cj; j < cj + d; j++) for (let i = ci; i < ci + w; i++) {
      if (eaten.has(j * NX + i)) continue;
      const x = WORLD.x0 + i * CELL, z = WORLD.z0 + j * CELL;
      if (x >= SAND.x0 && x < SAND.x1 && z >= SAND.z0 && z < SAND.z1) continue;
      const n = j * NX + i;
      // Deep down the sea hides everything.
      if (Math.max(baseH[n]!, baseH[n + 1]!, baseH[n + NX]!, baseH[n + NX + 1]!) < -2.4) continue;
      const a = vert(i, j), b = vert(i + 1, j), c = vert(i, j + 1), e = vert(i + 1, j + 1);
      idx.push(a, c, b, b, c, e);
    }
    if (!idx.length) return null;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('cover', new BufferAttribute(new Float32Array(cov), 3));
    g.setIndex(idx); g.computeBoundingSphere();
    const m = new Mesh(g, mat); m.receiveShadow = true; this.group.add(m); return m;
  }
  private normals(i0: number, j0: number, i1: number, j1: number): void {
    const h = this.sand.h, N = this.nor.array as Float32Array, two = 2 * SAND.cell;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const n = j * SX + i;
      const l = i > 0 ? h[n - 1]! : 2 * h[n]! - h[n + 1]!, r = i < SX - 1 ? h[n + 1]! : 2 * h[n]! - h[n - 1]!, u = j > 0 ? h[n - SX]! : 2 * h[n]! - h[n + SX]!, b = j < SZ - 1 ? h[n + SX]! : 2 * h[n]! - h[n - SX]!;
      const nx = l - r, nz = u - b, q = 1 / Math.sqrt(nx * nx + two * two + nz * nz);
      N[n * 3] = nx * q; N[n * 3 + 1] = two * q; N[n * 3 + 2] = nz * q;
    }
  }
  /** Geometries go with the scene; only the texture is ours alone. */
  dispose(): void { this.sandTexture.dispose(); }
  /** Rows of the sand mesh sent since the start, for the tests. */
  rowsSent = 0;
  /** Sends what changed since the last call. */
  sync(): void {
    const d = this.sand.dirty, h = this.sand.h;
    if (d.x1 >= d.x0) {
      const P = this.pos.array as Float32Array;
      for (let j = d.z0; j <= d.z1; j++) for (let i = d.x0; i <= d.x1; i++) { const n = j * SX + i; P[n * 3 + 1] = h[n]!; }
      const j0 = Math.max(0, d.z0 - 1), j1 = Math.min(SZ - 1, d.z1 + 1), i0 = Math.max(0, d.x0 - 1), i1 = Math.min(SX - 1, d.x1 + 1);
      this.normals(i0, j0, i1, j1);
      const from = (j0 * SX + i0) * 3, count = ((j1 - j0) * SX + (i1 - i0 + 1)) * 3;
      this.pos.addUpdateRange(from, count); this.nor.addUpdateRange(from, count);
      this.pos.needsUpdate = true; this.nor.needsUpdate = true; this.rowsSent += j1 - j0 + 1;
      d.x0 = SX; d.z0 = SZ; d.x1 = -1; d.z1 = -1;
    }
    if (this.sand.waterDirty) {
      const { w, flow } = this.sand, T = this.texData, half = DataUtils.toHalfFloat;
      for (let n = 0; n < h.length; n++) { T[n * 4] = half(h[n]!); T[n * 4 + 1] = half(w[n]!); T[n * 4 + 2] = half(flow[n]!); }
      this.sandTexture.needsUpdate = true; this.sand.waterDirty = false;
    }
  }
}

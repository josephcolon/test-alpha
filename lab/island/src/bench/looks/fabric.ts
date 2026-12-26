/**
 * Cloth you can tell apart from across the room: felt, velvet, knit, sparkle,
 * silk, denim and fur. One material for all of them (fur has a twin with
 * shells); which one it is, its pattern, and how loosely it hangs live in the
 * vertices, so a whole outfit is one draw call.
 */
import {
  BufferAttribute,
  Color,
  DoubleSide,
  InstancedBufferGeometry,
  MeshStandardMaterial,
  Vector3,
  type BufferGeometry,
  type IUniform,
  type Matrix4,
} from 'three';
import { shared } from '../../render/toy.ts';
import { ownLayer, ownStack, type Own } from './own.ts';

export const FABRICS = ['felt', 'velvet', 'knit', 'sparkle', 'silk', 'denim', 'fur'] as const;
export type FabricId = (typeof FABRICS)[number];
export const PRINTS = ['plain', 'stripes', 'dots', 'checks', 'waves', 'stars', 'hearts', 'flowers', 'zigzag'] as const;
export type PrintId = (typeof PRINTS)[number];
export const FUR_SHELLS = 6;

const HEAD = `
varying vec4 vCloth; varying vec4 vPrint; varying float vShell; uniform float uTime; uniform vec3 uSky; uniform sampler2DArray uOwn;
float clHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float clNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(clHash(i), clHash(i + vec2(1.0, 0.0)), f.x), mix(clHash(i + vec2(0.0, 1.0)), clHash(i + vec2(1.0, 1.0)), f.x), f.y); }
float clEdge(float v){ float w = fwidth(v) + 1e-4; return smoothstep(-w, w, v); }
float clHeart(vec2 p){ p.y = p.y * 1.15 - 0.02 - 0.55 * abs(p.x); return 0.2 - length(p * vec2(0.95, 1.0)); }
float clPrint(float id, vec2 u){
  if (id < 1.5) return clEdge(sin(u.x * 21.0));
  if (id < 2.5) { vec2 c = u * 4.6; c.x += 0.5 * mod(floor(c.y), 2.0); c = fract(c) - 0.5; return clEdge(0.27 - length(c)); }
  if (id < 3.5) { vec2 c = sin(u * 15.0); return clEdge(c.x) * 0.5 + clEdge(c.y) * 0.5; }
  if (id < 4.5) return clEdge(sin(u.y * 24.0 + sin(u.x * 15.0) * 1.2));
  vec2 g = u * 3.7; g.x += 0.5 * mod(floor(g.y), 2.0); vec2 c = fract(g) - 0.5; float t = atan(c.y, c.x), r = length(c);
  if (id < 5.5) return clEdge(0.23 + 0.085 * cos(5.0 * t - 1.57) - r);
  if (id < 6.5) return clEdge(clHeart(-c * vec2(1.0, -1.0)));
  if (id < 7.5) return clEdge(0.17 + 0.12 * abs(cos(2.5 * t)) - r) * clEdge(r - 0.075);
  return clEdge(sin(u.y * 22.0 + abs(fract(u.x * 4.0) - 0.5) * 9.0));
}
/** Height of the weave, about 0..1, fading out where it would only shimmer. */
float clWeave(float f, vec2 u, out float keep){
  keep = 0.0; if (f > 1.5 && f < 2.5) { vec2 k = u * vec2(17.0, 21.0); keep = clamp(1.4 - max(fwidth(k.x), fwidth(k.y)) * 1.7, 0.0, 1.0); float d = abs(fract(k.x) - 0.5); float s = fract(k.y + d * 1.25); return (1.0 - smoothstep(0.32, 0.5, d)) * sin(s * 3.1416) ; }
  if (f > 4.5 && f < 5.5) { float w = (u.x + u.y) * 78.0; keep = clamp(1.4 - fwidth(w) * 0.55, 0.0, 1.0); return 0.5 + 0.5 * sin(w); }
  if (f < 0.5) { keep = 0.35; return clNoise(u * 60.0); }
  return 0.0;
}`;
const COLOR = `#include <color_fragment>
float fab = floor(vCloth.w + 0.5); vec2 cu = vCloth.xy; vec3 own16 = texture(uOwn, vec3(cu * 1.35, max(0.0, floor(vPrint.w - 8.5)))).rgb; if (vPrint.w > 8.5) diffuseColor.rgb = pow(own16, vec3(2.2)); else if (vPrint.w > 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, vPrint.rgb, clPrint(vPrint.w, cu));
float weaveK; float weave = clWeave(fab, cu, weaveK);
#ifdef CLOTH_FUR
{ vec2 k = cu * 34.0; float h = clHash(floor(k)); float tuft = 1.0 - length(fract(k) - 0.5) * 1.5; if (vShell > 0.01 && (tuft * (0.45 + 0.55 * h) < vShell * 0.72)) discard; diffuseColor.rgb *= 0.62 + 0.5 * vShell + 0.1 * h; }
#else
if (fab > 5.5) { float n = clNoise(cu * vec2(46.0, 11.0)) * 0.6 + clNoise(cu * 90.0) * 0.4; diffuseColor.rgb *= 0.72 + 0.45 * n; }
#endif
if (fab < 0.5) diffuseColor.rgb *= 0.95 + 0.1 * weave;
else if (fab < 1.5) { float nap = clNoise(cu * 5.0) * 0.6 + clNoise(cu * 17.0) * 0.4; diffuseColor.rgb = pow(diffuseColor.rgb, vec3(1.35)) * (0.52 + 0.3 * nap); }
else if (fab < 2.5) diffuseColor.rgb *= mix(0.92, 0.55 + 0.6 * weave, weaveK);
else if (fab < 3.5) diffuseColor.rgb *= 0.78 + 0.16 * clNoise(cu * 40.0);
else if (fab < 4.5) diffuseColor.rgb *= 0.86;
else if (fab < 5.5) { diffuseColor.rgb = mix(diffuseColor.rgb * mix(0.9, 0.7 + 0.3 * weave, weaveK), vec3(0.92, 0.95, 1.0), 0.16 * weave * weaveK + 0.08 * clNoise(cu * vec2(120.0, 14.0))); }
if (!gl_FrontFacing) diffuseColor.rgb *= 0.74;`;
const NORMAL = `#include <normal_fragment_maps>
if (weaveK > 0.01) { float amp = fab < 0.5 ? 0.0025 : fab < 3.0 ? 0.02 : 0.004; vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); float hx = dFdx(weave) * amp * weaveK, hy = dFdy(weave) * amp * weaveK; vec3 r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1) * faceDirection; normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2)); }`;
const SHEEN = `vec3 clV = normalize(vViewPosition); float clN = clamp(dot(clV, normal), 0.0, 1.0), clRim = 1.0 - clN; vec3 own = diffuseColor.rgb;
if (fab > 0.5 && fab < 1.5) outgoingLight += (own * 1.5 + 0.1) * pow(clRim, 1.7) * 1.25;
else if (fab > 2.5 && fab < 3.5) { vec2 k = cu * 52.0, c = floor(k); float h = clHash(c), h2 = clHash(c + 7.7), d = length(fract(k) - 0.5 - (vec2(h, h2) - 0.5) * 0.4), tw = pow(0.5 + 0.5 * sin(h * 60.0 + clN * 26.0 + uTime * (0.5 + h2)), 5.0); outgoingLight += (own * 0.7 + 0.45) * smoothstep(0.36, 0.05, d) * step(0.45, h2) * tw * 1.5; outgoingLight += own * pow(clRim, 2.0) * 0.4; }
else if (fab > 3.5 && fab < 4.5) { float fold = normal.y * 0.62 + normal.x * 0.35; outgoingLight += (own * 0.55 + 0.4) * pow(clamp(1.0 - abs(fold - 0.42) * 2.4, 0.0, 1.0), 3.0) * 0.55 + own * pow(clRim, 2.5) * 0.7; }
else if (fab > 5.5) outgoingLight += (own + 0.12) * pow(clRim, 1.5) * 0.55;
else outgoingLight += uSky * own * pow(clRim, 2.6) * 0.42;
#include <opaque_fragment>`;

/** A pair of materials for one wearer: `lag` is how far loose cloth trails behind, in the wearer's own space. */
export class FabricMats {
  readonly lag: IUniform<Vector3> = { value: new Vector3() };
  readonly flat: MeshStandardMaterial;
  readonly fur: MeshStandardMaterial;
  /** For the four leg warmers, which are drawn as copies. */ readonly legs: MeshStandardMaterial;
  constructor() {
    this.flat = this.make(false);
    this.fur = this.make(true);
    this.legs = this.make(false);
  }
  private make(fur: boolean): MeshStandardMaterial {
    const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0, side: DoubleSide });
    m.userData.own = true;
    if (fur) m.defines = { ...m.defines, CLOTH_FUR: 1 };
    m.onBeforeCompile = (s) => {
      s.uniforms.uTime = shared.uTime;
      s.uniforms.uSky = shared.uSky;
      s.uniforms.uLag = this.lag;
      s.uniforms.uOwn = ownStack;
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute vec4 cloth; attribute vec4 print; varying vec4 vCloth; varying vec4 vPrint; varying float vShell; uniform float uTime; uniform vec3 uLag;',
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
vCloth = cloth; vPrint = print; vShell = 0.0;
#ifdef CLOTH_FUR
vShell = float(gl_InstanceID) / ${(FUR_SHELLS - 1).toFixed(1)}; transformed += objectNormal * vShell * 0.085; transformed.y -= vShell * vShell * 0.03;
#endif
float lo = cloth.z; transformed += uLag * lo * lo + objectNormal * lo * 0.02 * sin(uTime * 2.3 + position.z * 5.0 + position.y * 3.0);`,
        );
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\n' + HEAD)
        .replace('#include <color_fragment>', COLOR)
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\nroughnessFactor = fab > 3.5 && fab < 4.5 ? 0.3 : fab > 2.5 && fab < 3.5 ? 0.45 : 0.88;',
        )
        .replace('#include <normal_fragment_maps>', NORMAL)
        .replace('#include <opaque_fragment>', SHEEN);
    };
    m.customProgramCacheKey = () => `bench-cloth${fur ? '-fur' : ''}`;
    return m;
  }
  dispose(): void {
    this.flat.dispose();
    this.fur.dispose();
    this.legs.dispose();
  }
}

export interface Dyed {
  fabric: FabricId;
  hex: number;
  print?: PrintId;
  hex2?: number;
  /** Cloth the children made: it brings its own colours. */ own?: Own | null;
}
/** Print numbers from here on are layers of own cloth. */
const OWN = PRINTS.length;
const col = new Color(),
  p = new Vector3(),
  nn = new Vector3();
/** Collects cloth: sheets from a formula, and stiff little things sewn onto it. */
export class ClothBuilder {
  private pos: number[] = [];
  private nor: number[] = [];
  private colr: number[] = [];
  private cloth: number[] = [];
  private prt: number[] = [];
  private uv: number[] = [];
  idx: number[] = [];
  /** Off while something is added that stamps must not take for the garment (collars). */
  mark = true;
  get empty(): boolean {
    return this.idx.length === 0;
  }
  private dye(d: Dyed): number[] {
    col.setHex(d.hex);
    const a = [col.r, col.g, col.b];
    col.setHex(d.hex2 ?? 0xfff6e4);
    return [...a, col.r, col.g, col.b, d.own ? OWN + ownLayer(d.own) : Math.max(0, PRINTS.indexOf(d.print ?? 'plain')), FABRICS.indexOf(d.fabric)];
  }
  /** A sheet: `at(i, j)` with i 0..nu, j 0..nv fills position; `lay` gives cloth measure [u, v], looseness, and the picture place (0..1, for stamps). */
  sheet(
    nu: number,
    nv: number,
    at: (u: number, v: number, out: Vector3) => void,
    lay: (u: number, v: number) => readonly [number, number, number],
    d: Dyed,
  ): this {
    const base = this.pos.length / 3,
      c = this.dye(d),
      local: number[] = [];
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        at(i / nu, j / nv, p);
        const l = lay(i / nu, j / nv);
        this.pos.push(p.x, p.y, p.z);
        this.nor.push(0, 0, 0);
        this.colr.push(c[0]!, c[1]!, c[2]!);
        this.cloth.push(l[0], l[1], l[2], c[7]!);
        this.prt.push(c[3]!, c[4]!, c[5]!, c[6]!);
        this.uv.push(this.mark ? i / nu : -1, this.mark ? j / nv : -1);
      }
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < nv; j++) {
        const a = base + j * (nu + 1) + i,
          b = a + 1,
          e = a + nu + 1,
          f = e + 1;
        local.push(a, b, e, b, f, e);
      }
    this.smooth(base, local);
    this.idx.push(...local);
    return this;
  }
  private smooth(base: number, idx: readonly number[]): void {
    const P = this.pos,
      N = this.nor;
    for (let k = 0; k < idx.length; k += 3) {
      const a = idx[k]! * 3,
        b = idx[k + 1]! * 3,
        c = idx[k + 2]! * 3,
        ux = P[b]! - P[a]!,
        uy = P[b + 1]! - P[a + 1]!,
        uz = P[b + 2]! - P[a + 2]!,
        vx = P[c]! - P[a]!,
        vy = P[c + 1]! - P[a + 1]!,
        vz = P[c + 2]! - P[a + 2]!,
        x = uy * vz - uz * vy,
        y = uz * vx - ux * vz,
        z = ux * vy - uy * vx;
      for (const q of [a, b, c]) {
        N[q]! += x;
        N[q + 1]! += y;
        N[q + 2]! += z;
      }
    }
    for (let k = base * 3; k < N.length; k += 3) {
      const l = Math.hypot(N[k]!, N[k + 1]!, N[k + 2]!) || 1;
      N[k]! /= l;
      N[k + 1]! /= l;
      N[k + 2]! /= l;
    }
  }
  /** A stiff piece (button, stamp, pompom) that rides on the cloth with the looseness of the place it sits on. */
  piece(g: BufferGeometry, m: Matrix4, loose: number, d: Dyed, u = -1, v = -1): this {
    const base = this.pos.length / 3,
      c = this.dye(d),
      P = g.getAttribute('position'),
      N = g.getAttribute('normal'),
      I = g.getIndex();
    for (let i = 0; i < P.count; i++) {
      p.fromBufferAttribute(P, i);
      const lu = p.x,
        lv = p.y;
      p.applyMatrix4(m);
      nn.fromBufferAttribute(N, i).transformDirection(m);
      this.pos.push(p.x, p.y, p.z);
      this.nor.push(nn.x, nn.y, nn.z);
      this.colr.push(c[0]!, c[1]!, c[2]!);
      this.cloth.push(lu, lv, loose, c[7]!);
      this.prt.push(c[3]!, c[4]!, c[5]!, c[6]!);
      this.uv.push(u, v);
    }
    if (I) for (let i = 0; i < I.count; i++) this.idx.push(base + I.getX(i));
    else for (let i = 0; i < P.count; i++) this.idx.push(base + i);
    return this;
  }
  /** A stiff model with colours of its own (jewels), worn on the cloth so that it costs no draw call. */
  model(g: BufferGeometry): this {
    const base = this.pos.length / 3, P = g.getAttribute('position'), N = g.getAttribute('normal'), C = g.getAttribute('color'), I = g.getIndex()!;
    for (let i = 0; i < P.count; i++) {
      this.pos.push(P.getX(i), P.getY(i), P.getZ(i));
      this.nor.push(N.getX(i), N.getY(i), N.getZ(i));
      this.colr.push(C.getX(i), C.getY(i), C.getZ(i));
      this.cloth.push(0, 0, 0, 4); // silk: it shines
      this.prt.push(0, 0, 0, 0);
      this.uv.push(-1, -1);
    }
    for (let i = 0; i < I.count; i++) this.idx.push(base + I.getX(i));
    g.dispose();
    return this;
  }
  build(shells = 1): InstancedBufferGeometry {
    const g = new InstancedBufferGeometry();
    g.instanceCount = shells;
    const put = (n: string, a: number[], k: number): void => {
      g.setAttribute(n, new BufferAttribute(new Float32Array(a), k));
    };
    put('position', this.pos, 3);
    put('normal', this.nor, 3);
    put('color', this.colr, 3);
    put('cloth', this.cloth, 4);
    put('print', this.prt, 4);
    put('uv', this.uv, 2);
    g.setIndex(
      this.pos.length / 3 > 65535
        ? new BufferAttribute(new Uint32Array(this.idx), 1)
        : new BufferAttribute(new Uint16Array(this.idx), 1),
    );
    g.computeBoundingSphere();
    return g;
  }
}
/** Another colour for cloth that is already sewn: the samples on the tray follow what was chosen. */
export function retint(g: BufferGeometry, hex: number, hex2?: number): void {
  const c = g.getAttribute('color') as BufferAttribute, q = g.getAttribute('print') as BufferAttribute;
  col.setHex(hex);
  for (let i = 0; i < c.count; i++) c.setXYZ(i, col.r, col.g, col.b);
  c.needsUpdate = true;
  if (hex2 === undefined) return;
  col.setHex(hex2);
  for (let i = 0; i < q.count; i++) q.setXYZW(i, col.r, col.g, col.b, q.getW(i));
  q.needsUpdate = true;
}

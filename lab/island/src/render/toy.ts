/**
 * The toy look. One shared material draws almost everything: colours and
 * patterns live in the vertices, so a whole house is one draw call and
 * painting is only a change of numbers. `Builder` puts models together from
 * rounded pieces.
 */
import { BoxGeometry,
  BufferAttribute, BufferGeometry, CapsuleGeometry, Color, ConeGeometry, CylinderGeometry, Euler, InstancedBufferAttribute, InstancedMesh, LatheGeometry, Matrix4,
  Mesh, MeshBasicMaterial, MeshDepthMaterial, MeshStandardMaterial, Quaternion, SphereGeometry, TorusGeometry, Vector2, Vector3, type IUniform,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/** Uniforms every shader shares. Written once a frame by the game. */
export const shared: Record<'uTime' | 'uNight' | 'uWind' | 'uPushA' | 'uPushB' | 'uSeeA' | 'uSeeB' | 'uSky' | 'uSunDir' | 'uHorizon' | 'uZenith', IUniform> = {
  uTime: { value: 0 }, uNight: { value: 0 }, uWind: { value: 1 },
  /** x, z, radius of the two characters: grass bends away. */
  uPushA: { value: new Vector3(0, 0, 0) }, uPushB: { value: new Vector3(0, 0, 0) },
  /** screen x, y (pixels), distance: trees in front of a character open a window. */
  uSeeA: { value: new Vector3() }, uSeeB: { value: new Vector3() },
  uSky: { value: new Color(0xcdeefb) }, uSunDir: { value: new Vector3(0.5, 0.8, 0.3) },
  /** The sky low down and high up: the sky dome, the sea's mirror and wet sand use them. */
  uHorizon: { value: new Color(0xcfeffa) }, uZenith: { value: new Color(0x69bdf0) },
};

/** Patterns a surface can carry over its colour. */
export const PATTERN = { plain: 0, stripes: 1, dots: 2, checks: 3, waves: 4, stars: 5, /** keeps its own colour on tinted instances */ fixed: 8, /** lights up at dusk */ glow: 9, /** a paper lantern: glows in its own colour */ paper: 10 } as const;
export type PatternId = keyof typeof PATTERN;

function toyShader(sway: boolean, peek: boolean) {
  return (s: { uniforms: Record<string, IUniform>; vertexShader: string; fragmentShader: string }): void => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 pat; varying vec4 vPat; varying vec3 vObj; varying vec3 vObjN;
uniform float uTime; uniform float uWind; uniform vec3 uPushA; uniform vec3 uPushB;`)
      .replace('#include <color_vertex>', `#include <color_vertex>
vPat = pat; vObj = position; vObjN = normal;
#ifdef USE_INSTANCING_COLOR
if (pat.w > 7.5 && pat.w < 8.5) vColor.rgb = color;
#endif`);
    if (sway) s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `
vec4 mvPosition = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
mvPosition = instanceMatrix * mvPosition;
vec2 foot = instanceMatrix[3].xz; float tall = max(0.0, mvPosition.y - instanceMatrix[3].y);
#else
vec2 foot = vec2(0.0); float tall = max(0.0, position.y);
#endif
float gust = sin(uTime * 1.3 + foot.x * 0.35 + foot.y * 0.2) + 0.5 * sin(uTime * 2.7 + foot.x * 1.1);
mvPosition.xz += vec2(0.045, 0.02) * gust * uWind * tall;
vec2 pa = foot - uPushA.xy; vec2 pb = foot - uPushB.xy;
float ka = clamp(1.0 - length(pa) / 1.7, 0.0, 1.0) * uPushA.z, kb = clamp(1.0 - length(pb) / 1.7, 0.0, 1.0) * uPushB.z;
mvPosition.xz += (pa * ka + pb * kb) * min(tall, 0.8) * 0.9; mvPosition.y -= (ka + kb) * min(tall, 0.6) * 0.35;
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec4 vPat; varying vec3 vObj; varying vec3 vObjN; uniform float uNight; uniform vec3 uSky; uniform vec3 uSeeA; uniform vec3 uSeeB;
float toyEdge(float v){ float w = fwidth(v) + 1e-4; return smoothstep(-w, w, v); }
float toyPattern(float id, vec3 p, vec3 n){
  vec3 a = abs(n); vec2 u = a.y > a.x && a.y > a.z ? p.xz : (a.x > a.z ? p.zy : p.xy);
  if (id < 1.5) return toyEdge(sin(u.y * 9.0));
  if (id < 2.5) { vec2 c = u * 2.1; c.x += 0.5 * mod(floor(c.y), 2.0); c = fract(c) - 0.5; return toyEdge(0.29 - length(c)); }
  if (id < 3.5) { vec2 c = sin(u * 6.5); return toyEdge(c.x * c.y); }
  if (id < 4.5) return toyEdge(sin(u.y * 9.0 + sin(u.x * 7.0) * 1.1));
  vec2 c = fract(u * 1.7) - 0.5; float t = atan(c.y, c.x); return toyEdge(0.2 + 0.07 * cos(5.0 * t - 1.57) - length(c));
}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
${peek ? `
float seeD = 1.0 / gl_FragCoord.w;
float seeK = max(seeD < uSeeA.z - 1.4 ? 1.0 - smoothstep(0.5, 1.0, length(gl_FragCoord.xy - uSeeA.xy) * uSeeA.z / uSeeScale) : 0.0, seeD < uSeeB.z - 1.4 ? 1.0 - smoothstep(0.5, 1.0, length(gl_FragCoord.xy - uSeeB.xy) * uSeeB.z / uSeeScale) : 0.0);
if (seeK > 0.02) { vec2 g = mod(floor(gl_FragCoord.xy), 2.0); float th = (g.x * 2.0 + g.y * 3.0 - 4.0 * g.x * g.y + 0.5) / 4.0; if (seeK * 0.92 > th) discard; }` : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
if (vPat.w > 0.5 && vPat.w < 6.5) diffuseColor.rgb = mix(diffuseColor.rgb, vPat.rgb, toyPattern(vPat.w, vObj, vObjN));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (vPat.w > 8.5) { vec3 own = vPat.w > 9.5 ? diffuseColor.rgb : vec3(1.0); diffuseColor.rgb *= 1.0 - 0.8 * uNight; totalEmissiveRadiance += own * vPat.rgb * (0.06 + 0.92 * uNight); }`)
      .replace('#include <opaque_fragment>', `float rim = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.6);
outgoingLight += uSky * diffuseColor.rgb * rim * 0.42;
#include <opaque_fragment>`);
    if (peek) { s.uniforms.uSeeScale = seeScale; s.fragmentShader = 'uniform float uSeeScale;\n' + s.fragmentShader; }
  };
}
/** Pixels times distance that make the see-through window about 2.4 units wide. */
export const seeScale: IUniform = { value: 1000 };
function make(sway: boolean, peek: boolean): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0 });
  m.onBeforeCompile = toyShader(sway, peek) as MeshStandardMaterial['onBeforeCompile'];
  m.customProgramCacheKey = () => `toy${sway ? 's' : ''}${peek ? 'p' : ''}`;
  return m;
}
/** For characters, props and anything small. */
export const toyMat = make(false, false);
/** For houses and other big things: opens a window when a character is behind it. */
export const bigMat = make(false, true);
/** For plants: sways in the wind, bends away from characters, opens a window. */
export const leafMat = make(true, true);

export type V3 = readonly [number, number, number];
export interface PieceOpts { at?: V3; rot?: V3; scale?: V3 | number; pat?: PatternId; color2?: number }
const m4 = new Matrix4(), q = new Quaternion(), eu = new Euler(), v = new Vector3(), v2 = new Vector3(), col = new Color();
export interface Part { start: number; count: number }
/** A finished model: geometry plus the vertex range of each named part (what painting uses). */
export interface Model { geometry: BufferGeometry; parts: Record<string, Part> }

export class Builder {
  private pos: number[] = []; private nor: number[] = []; private colr: number[] = []; private pat: number[] = []; private idx: number[] = [];
  private parts: Record<string, Part> = {};
  private open: string | null = null;
  /** Everything added from here on belongs to this part. Use each name once. */
  part(name: string): this { this.close(); this.parts[name] = { start: this.pos.length / 3, count: 0 }; this.open = name; return this; }
  private close(): void { if (this.open) { const p = this.parts[this.open]!; p.count = this.pos.length / 3 - p.start; } this.open = null; }
  add(g: BufferGeometry, color: number, o: PieceOpts = {}): this {
    const base = this.pos.length / 3, P = g.getAttribute('position'), N = g.getAttribute('normal'), at = o.at ?? [0, 0, 0], r = o.rot ?? [0, 0, 0];
    const sc = o.scale ?? 1, sx = typeof sc === 'number' ? sc : sc[0], sy = typeof sc === 'number' ? sc : sc[1], sz = typeof sc === 'number' ? sc : sc[2];
    q.setFromEuler(eu.set(r[0], r[1], r[2]));
    m4.compose(v.set(at[0], at[1], at[2]), q, v2.set(sx, sy, sz));
    col.set(color);
    const cr = col.r, cg = col.g, cb = col.b, id = PATTERN[o.pat ?? 'plain'];
    col.set(o.color2 ?? color);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m4); this.pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i); v.set(v.x / sx, v.y / sy, v.z / sz).applyQuaternion(q).normalize(); this.nor.push(v.x, v.y, v.z);
      this.colr.push(cr, cg, cb); this.pat.push(col.r, col.g, col.b, id);
    }
    const I = g.getIndex();
    if (I) for (let i = 0; i < I.count; i++) this.idx.push(base + I.getX(i)); else for (let i = 0; i < P.count; i++) this.idx.push(base + i);
    g.dispose();
    return this;
  }
  /** Rounded box: width, height, depth, corner radius. */
  /** A plain box of twelve triangles, for stand-ins nobody sees. */
  crate(w: number, h: number, d: number, o?: PieceOpts): this { return this.add(new BoxGeometry(w, h, d).toNonIndexed(), 0, o); }
  box(w: number, h: number, d: number, r: number, color: number, o?: PieceOpts & { seg?: number }): this { return this.add(new RoundedBoxGeometry(w, h, d, o?.seg ?? 1, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), color, o); }
  ball(r: number, color: number, o?: PieceOpts & { seg?: number; rings?: number }): this { const s = o?.seg ?? 14; return this.add(new SphereGeometry(r, s, o?.rings ?? Math.max(3, Math.round(s * 0.7))), color, o); }
  /** Capsule standing along y: radius and the length between the two round ends. */
  pill(r: number, len: number, color: number, o?: PieceOpts & { seg?: number }): this { return this.add(new CapsuleGeometry(r, len, 4, o?.seg ?? 10), color, o); }
  tube(rTop: number, rBottom: number, h: number, color: number, o?: PieceOpts & { seg?: number }): this { return this.add(new CylinderGeometry(rTop, rBottom, h, o?.seg ?? 14), color, o); }
  cone(r: number, h: number, color: number, o?: PieceOpts & { seg?: number }): this { return this.add(new ConeGeometry(r, h, o?.seg ?? 12), color, o); }
  ring(r: number, thick: number, color: number, o?: PieceOpts & { seg?: number; arc?: number }): this { return this.add(new TorusGeometry(r, thick, 6, o?.seg ?? 18, o?.arc ?? Math.PI * 2), color, o); }
  /** A turned shape from a list of [radius, height] points, bottom to top. */
  lathe(points: readonly (readonly [number, number])[], color: number, o?: PieceOpts & { seg?: number }): this { return this.add(new LatheGeometry(points.map((p) => new Vector2(p[0], p[1])), o?.seg ?? 18), color, o); }
  /** A big simple eye looking along +z (turn it with `rot`). */
  eye(r: number, at: V3, o?: { rot?: V3; ink?: number }): this {
    const rot = o?.rot ?? [0, 0, 0];
    this.ball(r, o?.ink ?? 0x4a4060, { at, rot, scale: [0.82, 1.08, 0.42], seg: 12, rings: 7 });
    v.set(r * 0.28, r * 0.4, r * 0.34).applyEuler(eu.set(rot[0], rot[1], rot[2]));
    this.ball(r * 0.3, 0xffffff, { at: [at[0] + v.x, at[1] + v.y, at[2] + v.z], seg: 6 });
    return this;
  }
  build(): Model {
    this.close();
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.colr), 3));
    g.setAttribute('pat', new BufferAttribute(new Float32Array(this.pat), 4));
    g.setIndex(this.pos.length / 3 > 65535 ? new BufferAttribute(new Uint32Array(this.idx), 1) : new BufferAttribute(new Uint16Array(this.idx), 1));
    g.computeBoundingSphere();
    return { geometry: g, parts: this.parts };
  }
  mesh(mat = toyMat, shadow = true): Mesh { const m = new Mesh(this.build().geometry, mat); m.castShadow = shadow; m.receiveShadow = true; return m; }
}
/** The instanced twin of a material. Sharing one between both kinds of mesh would make three.js look up the shader again at every switch. */
const twins = new Map<MeshStandardMaterial, MeshStandardMaterial>(), twinDepth = new MeshDepthMaterial();
/** An instanced mesh of a model, empty, ready for setMatrixAt and setColorAt. */
export function instances(model: Model, max: number, mat = toyMat, shadow = true): InstancedMesh {
  let twin = twins.get(mat); if (!twin) { twin = make(mat === leafMat, mat !== toyMat); twins.set(mat, twin); }
  const m = new InstancedMesh(model.geometry, twin, max);
  m.instanceColor = new InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3);
  m.customDepthMaterial = twinDepth; m.count = 0; m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false;
  return m;
}
const shadeMat = new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), shadeMats = new MeshBasicMaterial({ colorWrite: false, depthWrite: false });
/** Stand-ins cost nothing in the picture itself: day.ts switches them on only while the shadow map is drawn. */
export const shades = (on: boolean): void => { shadeMat.visible = shadeMats.visible = on; };
/** One round stand-in for many small things: a single draw call for all their shadows. */
export function shadeInstances(max: number): InstancedMesh { const g = new SphereGeometry(1, 8, 5), m = new InstancedMesh(g, shadeMats, max); m.customDepthMaterial = twinDepth; m.count = 0; m.castShadow = true; m.frustumCulled = false; m.name = 'shades'; return m; }
/** The same with unit boxes, for buildings that rise later. */
export function shadeBoxes(max: number): InstancedMesh { const m = new InstancedMesh(new BoxGeometry(1, 1, 1), shadeMats, max); m.customDepthMaterial = twinDepth; m.count = 0; m.castShadow = true; m.frustumCulled = false; m.name = 'shades'; return m; }
/** A plain, unseen stand-in that throws the shadow for a detailed model (which then keeps castShadow off). */
export function shadeMesh(b: Builder): Mesh { const m = new Mesh(b.build().geometry, shadeMat); m.castShadow = true; m.receiveShadow = false; m.name = 'shade'; return m; }
/** The materials of this module are shared by every isle and are never thrown away. */
export const isShared = (m: unknown): boolean => m === toyMat || m === bigMat || m === leafMat || m === twinDepth || m === shadeMat || m === shadeMats || [...twins.values()].includes(m as MeshStandardMaterial);

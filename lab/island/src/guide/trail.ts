/**
 * The way, drawn into the world in one draw call: a flowing row of soft arrows on the ground from each
 * hero to where it goes, a tall beam and a big bouncing arrow over the place itself, and the ring under
 * each finger (play/marker.ts). Every piece is one square of the same instanced mesh; `kind` says
 * what is painted on it.
 */
import { BufferAttribute, Color, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, type Scene } from 'three';
import { clamp } from '../core/math.ts';
import type { Who } from '../core/types.ts';
import { shared } from '../render/toy.ts';
import type { Ground } from '../world/ground.ts';

export const TINT: Readonly<Record<Who, number>> = { truck: 0xffb020, unicorn: 0xff6fb0 };
/** The last one is a halo in the colours of both children. A beam and an arrow for both have a 1 in `dir`. */
const KIND = { chevron: 0, ring: 1, halo: 2, beam: 3, arrow: 4, shadow: 5, halves: 6 } as const;
export type Kind = keyof typeof KIND;
const MAX = 96;
/** Units between two arrows of the trail; how fast they flow; how far ahead they reach; how near to the hero they begin. */
const GAP = 1.5, FLOW = 1.5, FAR = 26, NOSE = 1.5;
/** Points of a way (x, z pairs), as ground.path writes them. */
const POINTS = 160;

const vertexShader = `attribute vec4 aPos, aDir, aCol; varying vec2 vU; varying vec4 vC; varying float vK, vT; uniform float uTime;
void main(){ vU = position.xy; vC = aCol; vK = aDir.w; vT = vK > 5.5 ? 1.0 : vK > 2.5 && vK < 4.5 ? aDir.y : 0.0; vec3 p = aPos.xyz; float s = aPos.w;
if (vK > 3.5 && vK < 4.5) { vec4 m = viewMatrix * vec4(p, 1.0); m.xy += position.xy * s * clamp(-m.z / 22.0, 0.8, 2.2); vec4 q = projectionMatrix * m; q.z = -0.9 * q.w; gl_Position = q; return; }
if (vK > 2.5 && vK < 3.5) { vec3 r = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0])); gl_Position = projectionMatrix * viewMatrix * vec4(p + r * position.x * s + vec3(0.0, (position.y * 0.5 + 0.5) * aDir.x, 0.0), 1.0); return; }
vec3 f = normalize(aDir.xyz), r = normalize(cross(vec3(0.0, 1.0, 0.0), f));
if (vK > 0.5) { f = vec3(0.0, aDir.z, 1.0); r = vec3(1.0, aDir.x, 0.0); }
gl_Position = projectionMatrix * viewMatrix * vec4(p + (r * position.x + f * position.y) * s, 1.0); }`;

const fragmentShader = `varying vec2 vU; varying vec4 vC; varying float vK, vT; uniform float uNight; uniform vec3 uLeft, uRight;
void main(){ vec3 c = vC.rgb; if (vT > 0.5) c = mix(uLeft, uRight, smoothstep(-0.03, 0.03, vU.x)); float a, r = length(vU);
if (vK < 0.5) { float d = abs(vU.y + abs(vU.x) * 0.8 - 0.36), e = abs(vU.x); float w = 1.0 - smoothstep(0.42, 0.5, d), i = 1.0 - smoothstep(0.24, 0.32, d); w *= 1.0 - smoothstep(0.88, 0.96, e); i *= 1.0 - smoothstep(0.74, 0.82, e); c = mix(vec3(1.0), c, i); a = w; }
else if (vK < 1.5) a = smoothstep(0.62, 0.7, r) * (1.0 - smoothstep(0.92, 1.0, r));
else if (vK < 2.5 || vK > 5.5) { a = max(smoothstep(0.74, 0.8, r) * (1.0 - smoothstep(0.92, 1.0, r)), (1.0 - r) * 0.55); c = mix(c, vec3(1.0), 0.1); }
else if (vK < 3.5) { float x = 1.0 - abs(vU.x); a = x * x * (3.0 - 2.0 * x) * (1.0 - smoothstep(-0.2, 1.0, vU.y)) * smoothstep(-1.0, -0.4, vU.y) * 0.85; c = mix(c, vec3(1.0, 0.95, 0.72), 0.5); }
else if (vK < 4.5) { vec2 p = vU; float shaft = max(abs(p.x) - 0.24, abs(p.y - 0.42) - 0.42), head = max(abs(p.x) * 0.82 - p.y - 0.8, p.y - 0.08) * 0.8; float d = min(shaft, head); float w = 1.0 - smoothstep(0.06, 0.12, d), i = 1.0 - smoothstep(-0.05, 0.01, d); c = mix(vec3(1.0), c, i); a = w; }
else { a = (1.0 - smoothstep(0.2, 1.0, r)) * 0.3; c = vec3(0.29, 0.25, 0.38); }
a *= vC.a; if (a < 0.01) discard; gl_FragColor = vec4(c, a);
#include <colorspace_fragment>
}`;

/** The way of one hero, kept until it is left. */
export class Way {
  readonly pts = new Float32Array(POINTS * 2);
  n = 0;
  /** Where the hero is along it: index of the point ahead. */
  i = 0;
  /** How much of it is still to go, in units. */
  left = 0;
  reached = true;
  /** How far beside it the hero is. */
  off = 0;

  find(ground: Ground, x: number, z: number, tx: number, tz: number): void {
    this.n = ground.path(x, z, tx, tz, this.pts);
    this.reached = ground.reached;
    this.i = Math.min(1, Math.max(0, this.n - 1));
    this.follow(x, z);
  }

  /** The hero has moved: which part is behind it? */
  follow(x: number, z: number): void {
    const { pts, n } = this;
    let best = 1e9, at = this.i;
    for (let k = Math.max(0, this.i - 3); k < Math.min(n, this.i + 14); k++) {
      const d = Math.hypot(pts[k * 2]! - x, pts[k * 2 + 1]! - z);
      if (d < best) { best = d; at = k; }
    }
    this.off = n ? best : 0;
    this.i = Math.min(n - 1, at + 1);
    let l = 0;
    if (n) {
      l = Math.hypot(pts[this.i * 2]! - x, pts[this.i * 2 + 1]! - z);
      for (let k = this.i; k < n - 1; k++) l += Math.hypot(pts[k * 2 + 2]! - pts[k * 2]!, pts[k * 2 + 3]! - pts[k * 2 + 1]!);
    }
    this.left = l;
  }

  /** The point `d` units ahead of (x, z) along the way, and its direction. False beyond the end. */
  ahead(x: number, z: number, d: number, out: { x: number; z: number; dx: number; dz: number }): boolean {
    const { pts, n } = this;
    let ax = x, az = z;
    for (let k = Math.max(0, this.i); k < n; k++) {
      const bx = pts[k * 2]!, bz = pts[k * 2 + 1]!, l = Math.hypot(bx - ax, bz - az);
      if (l > 0.001) {
        out.dx = (bx - ax) / l;
        out.dz = (bz - az) / l;
        if (d <= l) { out.x = ax + out.dx * d; out.z = az + out.dz * d; return true; }
      }
      d -= l;
      ax = bx;
      az = bz;
    }
    out.x = ax;
    out.z = az;
    return false;
  }
}

const c = new Color(), p = { x: 0, z: 0, dx: 0, dz: 1 }, q = { x: 0, z: 0, dx: 0, dz: 1 }, slope = { x: 0, z: 0 };

export class Trail {
  private readonly mesh: Mesh;
  private readonly geo = new InstancedBufferGeometry();
  private readonly pos = new Float32Array(MAX * 4);
  private readonly dir = new Float32Array(MAX * 4);
  private readonly col = new Float32Array(MAX * 4);
  private readonly attrs: InstancedBufferAttribute[] = [];
  private readonly ground: Ground;
  private n = 0;
  /** The colours of the two children, as they sit: a thing that is for both wears both. */
  private readonly left = { value: new Color(TINT.unicorn) };
  private readonly right = { value: new Color(TINT.truck) };

  constructor(scene: Scene, ground: Ground) {
    this.ground = ground;
    const g = this.geo;
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [name, a] of [['aPos', this.pos], ['aDir', this.dir], ['aCol', this.col]] as const) {
      const at = new InstancedBufferAttribute(a, 4);
      at.setUsage(DynamicDrawUsage);
      g.setAttribute(name, at);
      this.attrs.push(at);
    }
    g.instanceCount = 0;
    this.mesh = new Mesh(g, new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12, uniforms: { uTime: shared.uTime, uNight: shared.uNight, uLeft: this.left, uRight: this.right }, vertexShader, fragmentShader }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.mesh.visible = false;
    this.mesh.name = 'way';
    scene.add(this.mesh);
  }

  private put(kind: Kind, x: number, y: number, z: number, size: number, dx: number, dy: number, dz: number, color: number, a: number): void {
    if (this.n >= MAX || a < 0.01) return;
    const i = this.n++ * 4;
    c.set(color);
    this.pos[i] = x; this.pos[i + 1] = y; this.pos[i + 2] = z; this.pos[i + 3] = size;
    this.dir[i] = dx; this.dir[i + 1] = dy; this.dir[i + 2] = dz; this.dir[i + 3] = KIND[kind];
    this.col[i] = c.r; this.col[i + 1] = c.g; this.col[i + 2] = c.b; this.col[i + 3] = a;
  }

  /** Something flat on the ground: the ring under a finger, the halo round a place, the bird's shadow. */
  flat(kind: 'ring' | 'halo' | 'shadow' | 'halves', x: number, z: number, size: number, color: number, a: number): void {
    const y = Math.max(0.05, this.ground.height(x, z));
    this.ground.slope(x, z, y + 0.4, slope);
    this.put(kind, x, y + 0.12, z, size, clamp(slope.x, -0.8, 0.8), 0, clamp(slope.z, -0.8, 0.8), color, a);
  }

  /** The row of arrows from (x, z) along the way. `a` is how strong it is. */
  row(way: Way, x: number, z: number, y: number, who: Who, time: number, a: number): void {
    const long = Math.min(FAR, way.left), phase = (time * FLOW) % GAP;
    for (let d = NOSE + phase; d < long; d += GAP) {
      if (!way.ahead(x, z, d, p)) break;
      const y0 = this.high(p.x, p.z, y), near = clamp((d - NOSE) / 0.9, 0, 1), end = clamp((long - d) / (long < FAR ? 0.8 : 6), 0, 1);
      way.ahead(x, z, d + 0.5, q);
      this.put('chevron', p.x, y0 + 0.13, p.z, 0.64, p.dx, clamp(this.high(q.x, q.z, y0) - y0, -0.6, 0.6) * 2, p.dz, TINT[who], a * near * end);
      y = y0;
    }
  }

  /** Over bridges and jetties too: the floor nearest to the height one comes from. */
  private high(x: number, z: number, from: number): number {
    return Math.max(0.02, this.ground.height(x, z, from + 0.6));
  }

  /** Whose half is the left one (play/input.ts). */
  sit(left: Who): void { this.left.value.set(TINT[left]); this.right.value.set(TINT[left === 'truck' ? 'unicorn' : 'truck']); }

  /** The place itself: a ring and a soft beam. A place that is for both (`who` null) is half and half. The beam begins above the thing, or an egg in it would look like glass. */
  place(x: number, z: number, who: Who | null, time: number, beam: number, calm: boolean): void {
    const tint = who ? TINT[who] : 0xffffff;
    this.flat(who ? 'halo' : 'halves', x, z, 1.7 + (calm ? 0 : Math.sin(time * 2.6) * 0.12), tint, beam);
    this.put('beam', x, Math.max(0, this.ground.height(x, z)), z, 1.6, 12, who ? 0 : 1, 0, tint, beam);
  }

  /** The big arrow with its tip at height y. Without a hero it is for both, half in the colour of each. */
  arrow(x: number, y: number, z: number, who: Who | null, time: number, a: number, calm: boolean): void {
    const bob = calm ? 0 : Math.abs(Math.sin(time * 2.6)) * 0.7;
    this.put('arrow', x, y + 0.9 + bob, z, 1.05, 0, who ? 0 : 1, 0, who ? TINT[who] : 0xffffff, a);
  }

  begin(): void { this.n = 0; }

  end(): void {
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    if (this.n) for (const a of this.attrs) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; }
  }

  get count(): number { return this.n; }
}

/**
 * Paint that stays exactly where it was sprayed. A small picture (96 x 48) lies
 * over the truck seen from the side; the shared toy material is extended to
 * read it, with a crisp pattern on top. Nothing in the vertices is changed, so
 * the island's own colours (dye puddles, arch) keep working underneath.
 */
import {
  BufferAttribute,
  Color,
  DataTexture,
  LinearFilter,
  Mesh,
  MeshStandardMaterial,
  RGBAFormat,
  SRGBColorSpace,
  Vector2,
  type IUniform,
} from 'three';
import { clamp, clamp01 } from '../../core/math.ts';
import { PATTERN, toyMat, type PatternId } from '../../render/toy.ts';
import type { HeroRig } from '../types.ts';

const W = 96,
  H = 48,
  N = W * H;
/** What the picture covers, in the space of the truck's body: along the truck (z) and up (y). */
export const COAT = { z0: -1.8, z1: 2.1, y0: 0.25, y1: 2.5 } as const;
/** Glass keeps its own colour. */
const GLASS = 0xc9ecfb;
const col = new Color();
export type CoatPattern = Partial<Record<string, readonly [PatternId, number]>>;

export class Coat {
  readonly texture: DataTexture;
  private readonly px = new Uint8Array(N * 4);
  private readonly f = new Float32Array(N * 4);
  private readonly mats: {
    id: string;
    mesh: Mesh;
    mat: MeshStandardMaterial;
    was: Mesh['material'];
    pat: IUniform<number>;
    ink: IUniform<Color>;
  }[] = [];
  patterns: CoatPattern = {};
  constructor(rig: HeroRig) {
    const t = new DataTexture(this.px, W, H, RGBAFormat);
    t.colorSpace = SRGBColorSpace;
    t.magFilter = t.minFilter = LinearFilter;
    t.needsUpdate = true;
    this.texture = t;
    for (const s of rig.skins) {
      const at = s.mesh.position,
        g = s.model.geometry,
        name = s.id;
      if (!['cab', 'bed', 'scoop'].includes(name)) continue;
      if (!g.getAttribute('coat')) {
        // everything of the main part but its windows
        const n = g.getAttribute('position').count,
          a = new Float32Array(n),
          part = s.model.parts[name] ?? { start: 0, count: n },
          C = g.getAttribute('color');
        col.setHex(GLASS);
        for (let i = part.start; i < part.start + part.count; i++)
          a[i] = Math.abs(C.getX(i) - col.r) + Math.abs(C.getY(i) - col.g) + Math.abs(C.getZ(i) - col.b) < 0.02 ? 0 : 1;
        g.setAttribute('coat', new BufferAttribute(a, 1));
      }
      const pat: IUniform<number> = { value: 0 },
        ink: IUniform<Color> = { value: new Color() },
        from = { value: new Vector2(at.z - COAT.z0, at.y - COAT.y0) },
        span = { value: new Vector2(1 / (COAT.z1 - COAT.z0), 1 / (COAT.y1 - COAT.y0)) },
        mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0 });
      mat.userData.own = true;
      mat.onBeforeCompile = (sh, r) => {
        toyMat.onBeforeCompile(sh, r);
        Object.assign(sh.uniforms, {
          uSpray: { value: t },
          uSprayFrom: from,
          uSpraySpan: span,
          uSprayPat: pat,
          uSprayInk: ink,
        });
        sh.vertexShader = sh.vertexShader
          .replace('attribute vec4 pat;', 'attribute vec4 pat; attribute float coat; varying float vCoat;')
          .replace('vPat = pat;', 'vPat = pat; vCoat = coat;');
        sh.fragmentShader = sh.fragmentShader
          .replace(
            'varying vec4 vPat;',
            'varying vec4 vPat; varying float vCoat; uniform sampler2D uSpray; uniform vec2 uSprayFrom; uniform vec2 uSpraySpan; uniform float uSprayPat; uniform vec3 uSprayInk;',
          )
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
vec4 spr = texture2D(uSpray, (vObj.zy + uSprayFrom) * uSpraySpan); float wet = spr.a * step(0.5, vCoat); diffuseColor.rgb = mix(diffuseColor.rgb, spr.rgb, wet);
if (uSprayPat > 0.5 && vCoat > 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, uSprayInk, toyPattern(uSprayPat, vObj * 1.35, vObjN));`,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.34, wet);',
          );
      };
      mat.customProgramCacheKey = () => 'bench-coat';
      this.mats.push({ id: name, mesh: s.mesh, mat, was: s.mesh.material, pat, ink });
      s.mesh.material = mat;
    }
  }
  /** Spray at a point of the picture (0..1). `k` about 1 is a good puff. */
  spray(u: number, v: number, hex: number, k: number, radius = 0.4): void {
    const cx = u * W,
      cy = v * H,
      sx = W / (COAT.z1 - COAT.z0),
      sy = H / (COAT.y1 - COAT.y0),
      rx = radius * sx,
      ry = radius * sy,
      f = this.f,
      r = (hex >> 16) & 255,
      g = (hex >> 8) & 255,
      b = hex & 255;
    for (let y = Math.max(0, Math.floor(cy - ry - 2)); y <= Math.min(H - 1, cy + ry + 2); y++)
      for (let x = Math.max(0, Math.floor(cx - rx - 2)); x <= Math.min(W - 1, cx + rx + 2); x++) {
        const d = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry),
          i = (y * W + x) * 4;
        let e = clamp01(1.25 - d * 1.25) * k;
        if (e > 1) e = 1;
        if (f[i + 3]! < 0.01) {
          f[i] = r;
          f[i + 1] = g;
          f[i + 2] = b;
        } else {
          f[i] = f[i]! + (r - f[i]!) * e;
          f[i + 1] = f[i + 1]! + (g - f[i + 1]!) * e;
          f[i + 2] = f[i + 2]! + (b - f[i + 2]!) * e;
        }
        f[i + 3] = clamp01(f[i + 3]! + (1 - f[i + 3]!) * e);
        this.put(i);
      }
    this.texture.needsUpdate = true;
  }
  private put(i: number): void {
    const { f, px } = this;
    px[i] = f[i]!;
    px[i + 1] = f[i + 1]!;
    px[i + 2] = f[i + 2]!;
    px[i + 3] = f[i + 3]! * 255;
  }
  pattern(part: string, id: PatternId | null, hex = 0xfff6e4): void {
    if (id) this.patterns[part] = [id, hex];
    else delete this.patterns[part];
    for (const m of this.mats)
      if (m.id === part) {
        m.pat.value = id ? PATTERN[id] : 0;
        m.ink.value.setHex(hex);
      }
  }
  /** The picture as a short string: four bits for red, green, blue and cover, then equal neighbours counted. */
  save(): string {
    const f = this.f;
    let out = '',
      run = 0,
      was = -1;
    const flush = (): void => {
        while (run > 0) {
          const n = Math.min(255, run);
          out += String.fromCharCode(n, was >> 8, was & 255);
          run -= n;
        }
      },
      q = (v: number): number => clamp(Math.round((v / 255) * 15), 0, 15);
    for (let i = 0; i < N; i++) {
      const a = q(f[i * 4 + 3]! * 255),
        w = a ? (q(f[i * 4]!) << 12) | (q(f[i * 4 + 1]!) << 8) | (q(f[i * 4 + 2]!) << 4) | a : 0;
      if (w !== was) {
        flush();
        was = w;
      }
      run++;
    }
    flush();
    return btoa(out);
  }
  load(s: unknown): boolean {
    this.f.fill(0);
    let ok = false;
    if (typeof s === 'string' && s.length < 60000) {
      try {
        const b = atob(s);
        let i = 0;
        for (let k = 0; k + 2 < b.length && i < N; k += 3) {
          const n = b.charCodeAt(k),
            w = (b.charCodeAt(k + 1) << 8) | b.charCodeAt(k + 2);
          for (let j = 0; j < n && i < N; j++, i++) {
            this.f[i * 4] = (w >> 12) * 17;
            this.f[i * 4 + 1] = ((w >> 8) & 15) * 17;
            this.f[i * 4 + 2] = ((w >> 4) & 15) * 17;
            this.f[i * 4 + 3] = (w & 15) / 15;
          }
        }
        ok = i === N;
      } catch {
        /* not ours */
      }
    }
    if (!ok) this.f.fill(0);
    this.bleed();
    for (let i = 0; i < N; i++) this.put(i * 4);
    this.texture.needsUpdate = true;
    return ok;
  }
  /** Empty dots beside a painted one take its colour, so soft edges do not turn dark. */
  private bleed(): void {
    const f = this.f;
    for (let i = 0; i < N; i++)
      if (f[i * 4 + 3] === 0)
        for (const d of [1, -1, W, -W]) {
          const j = i + d;
          if (j >= 0 && j < N && f[j * 4 + 3]! > 0) {
            f[i * 4] = f[j * 4]!;
            f[i * 4 + 1] = f[j * 4 + 1]!;
            f[i * 4 + 2] = f[j * 4 + 2]!;
            break;
          }
        }
  }
  /** Take the paint off one part again: the piece of the picture that lies over it. */
  wipe(part: string): void {
    this.pattern(part, null);
    const m = this.mats.find((q) => q.id === part);
    if (!m) return;
    const P = m.mesh.geometry.getAttribute('position'),
      C = m.mesh.geometry.getAttribute('coat');
    let z0 = 99,
      z1 = -99,
      y0 = 99,
      y1 = -99;
    for (let i = 0; i < P.count; i++) {
      if (C.getX(i) < 0.5) continue;
      const z = P.getZ(i) + m.mesh.position.z,
        y = P.getY(i) + m.mesh.position.y;
      z0 = Math.min(z0, z);
      z1 = Math.max(z1, z);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
    const [u0, v0] = toPicture(z0, y0),
      [u1, v1] = toPicture(z1, y1);
    for (let y = Math.floor(v0 * H); y < Math.ceil(v1 * H); y++)
      for (let x = Math.floor(u0 * W); x < Math.ceil(u1 * W); x++) {
        const i = (y * W + x) * 4;
        this.f[i + 3] = 0;
        this.put(i);
      }
    this.texture.needsUpdate = true;
  }
  /** The colour at a point, or `none` where nothing was sprayed. */
  at(u: number, v: number, none: number): number {
    const i = (Math.min(H - 1, Math.floor(v * H)) * W + Math.min(W - 1, Math.floor(u * W))) * 4,
      f = this.f;
    return f[i + 3]! < 0.5 ? none : (Math.round(f[i]!) << 16) | (Math.round(f[i + 1]!) << 8) | Math.round(f[i + 2]!);
  }
  /** Share of the picture that has colour. */
  get cover(): number {
    let n = 0;
    for (let i = 3; i < N * 4; i += 4) if (this.f[i]! > 0.4) n++;
    return n / N;
  }
  dispose(): void {
    for (const m of this.mats) {
      m.mesh.material = m.was;
      m.mat.dispose();
    }
    this.texture.dispose();
  }
}
export const toPicture = (z: number, y: number): readonly [number, number] => [
  clamp01((z - COAT.z0) / (COAT.z1 - COAT.z0)),
  clamp01((y - COAT.y0) / (COAT.y1 - COAT.y0)),
];

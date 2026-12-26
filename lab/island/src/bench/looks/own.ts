/**
 * Cloth the children made themselves on the loom or the needles: a small picture that repeats.
 * It travels as plain JSON inside whatever is made of it, so a dress still looks right when the
 * list of fabrics has long moved on. Every material draws it from one shared stack of pictures.
 */
import { DataArrayTexture, LinearMipmapLinearFilter, NearestFilter, RepeatWrapping, RGBAFormat, UnsignedByteType, type IUniform } from 'three';

export interface Own {
  id: string;
  /** How it feels: woven like felt, or knitted. */
  fabric: 'felt' | 'knit';
  w: number;
  h: number;
  /** One letter for each stitch, row by row from the first one made; 'a' is hues[0]. */
  px: string;
  hues: number[];
}
export const SIDE = 16;
const LAYERS = 32;

const data = new Uint8Array(SIDE * SIDE * 4 * LAYERS).fill(255);
const tex = new DataArrayTexture(data, SIDE, SIDE, LAYERS);
tex.format = RGBAFormat;
tex.type = UnsignedByteType;
tex.wrapS = tex.wrapT = RepeatWrapping;
tex.magFilter = NearestFilter;
tex.minFilter = LinearMipmapLinearFilter;
tex.generateMipmaps = true;
tex.needsUpdate = true;
export const ownStack: IUniform<DataArrayTexture> = { value: tex };
/** Which design lies in which layer, and when it was last asked for: the one unused longest makes room. */
const keys: string[] = [];
const used: number[] = [];
let clock = 0;

/** The layer this cloth is drawn from. */
export function ownLayer(o: Own): number {
  const key = `${o.w}|${o.px}|${o.hues.join()}`;
  let i = keys.indexOf(key);
  if (i < 0) {
    i = 0;
    if (keys.length < LAYERS) i = keys.length;
    else for (let k = 1; k < LAYERS; k++) if (used[k]! < used[i]!) i = k;
    keys[i] = key;
    for (let y = 0; y < SIDE; y++)
      for (let x = 0; x < SIDE; x++) {
        const hex = ownAt(o, (x + 0.5) / SIDE, (y + 0.5) / SIDE), at = (i * SIDE * SIDE + y * SIDE + x) * 4;
        data[at] = hex >> 16;
        data[at + 1] = (hex >> 8) & 255;
        data[at + 2] = hex & 255;
      }
    tex.needsUpdate = true;
  }
  used[i] = ++clock;
  return i;
}
/** Colour of the cloth at a place (0..1 each way, repeating). */
export function ownAt(o: Own, u: number, v: number): number {
  const x = Math.floor((u - Math.floor(u)) * o.w), y = Math.floor((v - Math.floor(v)) * o.h);
  return o.hues[(o.px.charCodeAt(y * o.w + x) || 97) - 97] ?? o.hues[0] ?? 0xffffff;
}
/** Any old JSON made safe; null when it is no cloth at all. */
export function readOwn(d: unknown): Own | null {
  const o = d as Partial<Own> | null;
  if (!o || typeof o !== 'object' || typeof o.px !== 'string' || !Array.isArray(o.hues)) return null;
  const w = Math.round(Number(o.w)), h = Math.round(Number(o.h)), hues = o.hues.filter((q): q is number => Number.isInteger(q)).slice(0, 26);
  if (!(w > 0 && w <= 32 && h > 0 && h <= 32) || o.px.length !== w * h || !hues.length || !/^[a-z]*$/.test(o.px)) return null;
  return { id: typeof o.id === 'string' ? o.id.slice(0, 40) : 'own', fabric: o.fabric === 'knit' ? 'knit' : 'felt', w, h, px: o.px, hues };
}
/** The colour one sees most of: for things too small to show the pattern. */
export function ownMain(o: Own): number {
  let best = 0, most = -1;
  for (let i = 0; i < o.hues.length; i++) {
    const n = o.px.split(String.fromCharCode(97 + i)).length;
    if (n > most) { most = n; best = i; }
  }
  return o.hues[best]!;
}
/** Collects stitches, and turns them into cloth. */
export class OwnMaker {
  readonly w: number;
  readonly hues: number[] = [];
  px = '';
  constructor(w: number) { this.w = w; }
  get rows(): number { return Math.floor(this.px.length / this.w); }
  put(hex: number): void {
    let i = this.hues.indexOf(hex);
    if (i < 0) {
      if (this.hues.length >= 26) i = 0;
      else i = this.hues.push(hex) - 1;
    }
    this.px += String.fromCharCode(97 + i);
  }
  /** Whole rows only. */
  cloth(fabric: Own['fabric'], id: string): Own {
    const h = Math.max(1, Math.min(32, this.rows)), px = this.px.slice(0, this.w * h);
    return { id, fabric, w: this.w, h, px: px.length === this.w * h ? px : 'a'.repeat(this.w * h), hues: this.hues.length ? [...this.hues] : [0xffffff] };
  }
}

/**
 * The ground of the isle that is open now: one mutable module, refilled by setLand() on every trip,
 * so everybody may import the grids and never has to ask which isle it is. No DOM, no
 * three.js: the unit tests and the CPU side of the game share it.
 *
 * World units are roughly "one step". x runs east, z runs south (towards the
 * camera), y is up and 0 is the sea.
 */
import { clamp } from '../core/math.ts';
import type { FieldStuff, IsleDef, LandSample, Places } from '../isles/types.ts';

/** World rectangle covered by the grids. */
export const WORLD = { x0: -48, z0: -36, x1: 48, z1: 36, w: 96, d: 72 } as const;
export const CELL = 0.5;
export const NX = WORLD.w / CELL + 1; // 193
export const NZ = WORLD.d / CELL + 1; // 145

/** Size of the soft field, the same on every isle: 28 x 18 units in cells of 0.25. */
export const FIELD = { w: 28, d: 18, cell: 0.25 } as const;
export const SX = FIELD.w / FIELD.cell + 1; // 113
export const SZ = FIELD.d / FIELD.cell + 1; // 73

/** Where the soft field lies on this isle (it is called SAND everywhere, whatever it is made of). */
export const SAND: { x0: number; z0: number; x1: number; z1: number; readonly cell: number } = { x0: 0, z0: 0, x1: FIELD.w, z1: FIELD.d, cell: FIELD.cell };

/** Spots of this isle by name. Only `start` is on every isle. */
export const PLACES: Places = { start: { x: 0, z: 0 } };

/** What this isle's field is made of. */
export const STUFF: FieldStuff = { kind: 'sand', color: 0, deep: 0, dust: 0, track: 0, slope: 0.68, wet: true, depth: 9 };

/** The base grids: height, how grassy, how much road. */
export const baseH = new Float32Array(NX * NZ);
export const baseGrass = new Float32Array(NX * NZ);
export const basePath = new Float32Array(NX * NZ);
/** Where the field really is soil or snow, and not a piece of shore that happens to lie in its rectangle. */
export const baseStuff = new Float32Array(NX * NZ);

/** Open an isle: refill everything above. Call it before anything of a world is built. */
export function setLand(def: Pick<IsleDef, 'land' | 'places' | 'field'>): void {
  const { x0, z0, stuff } = def.field;
  if (x0 % CELL || z0 % CELL) throw new Error('the field has to start on the grid of the land');
  SAND.x0 = x0;
  SAND.z0 = z0;
  SAND.x1 = x0 + FIELD.w;
  SAND.z1 = z0 + FIELD.d;
  delete STUFF.relief;
  delete STUFF.plough;
  Object.assign(STUFF, stuff);
  for (const k of Object.keys(PLACES)) delete PLACES[k];
  Object.assign(PLACES, def.places);
  const s: LandSample = { h: 0, grass: 0, path: 0 };
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    s.stuff = 1;
    def.land(WORLD.x0 + i * CELL, WORLD.z0 + j * CELL, s);
    const n = j * NX + i;
    baseStuff[n] = s.stuff;
    baseH[n] = s.h;
    baseGrass[n] = s.grass;
    basePath[n] = s.path;
  }
}

/** Bilinear sample of a base grid. Outside the world the edge value goes on for ever. */
export function sampleBase(a: Float32Array, x: number, z: number): number {
  const fx = clamp((x - WORLD.x0) / CELL, 0, NX - 1.001), fz = clamp((z - WORLD.z0) / CELL, 0, NZ - 1.001);
  const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, n = j * NX + i;
  return (a[n]! * (1 - u) + a[n + 1]! * u) * (1 - v) + (a[n + NX]! * (1 - u) + a[n + NX + 1]! * u) * v;
}

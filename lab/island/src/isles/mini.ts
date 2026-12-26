/** Little signs for the picture map, simple enough to be read at the size of a thumb. */
import type { Builder } from '../render/toy.ts';

/** A house of two shapes: a box and a big roof. */
export function miniHouse(b: Builder, x: number, y: number, z: number, wall: number, roof: number, size = 1.4): void {
  const s = size;
  b.box(3.4 * s, 2.6 * s, 3 * s, 0.3, wall, { at: [x, y + 1.2 * s, z] });
  b.cone(3.1 * s, 2.3 * s, roof, { at: [x, y + 3.5 * s, z], rot: [0, Math.PI / 4, 0], seg: 4 });
  b.box(0.9 * s, 1.4 * s, 0.3, 0.1, 0x8d6f86, { at: [x, y + 0.8 * s, z + 1.55 * s] });
}

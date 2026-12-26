/** The light of a mild summer day. Isles change what they need and keep the rest. */
import type { IsleLook, LightKey } from './types.ts';

export const AFTERNOON: LightKey = { sun: 0xfff0d4, sunI: 2.8, sky: 0xcdebff, low: 0xf4dcb8, hemiI: 1.32, fog: 0xc6edf8, zenith: 0x5db4ee, water: 0xffffff, dir: [-0.5, 0.8, 0.6] };
export const GOLDEN: LightKey = { sun: 0xffd9a8, sunI: 3.5, sky: 0xe6d8ff, low: 0xf6c3b4, hemiI: 1.45, fog: 0xffd9c6, zenith: 0xa3a6f2, water: 0xfff0ea, dir: [-0.78, 0.62, 0.58] };
export const DUSK: LightKey = { sun: 0xd9c6ff, sunI: 1.65, sky: 0xb0b8ff, low: 0xa88ad8, hemiI: 1.6, fog: 0xc8a8ee, zenith: 0x3f4cb0, water: 0xa6aef0, dir: [-0.56, 0.72, 0.52] };

/** Sand, turf and sea of the seaside: the look the others start from. */
export const SUMMER: IsleLook = {
  shore: { flat: 0xfbe3b4, deep: 0xf0cd93, wet: 0xdcb584, sea: 0xf2e2b4 },
  turf: { base: 0x9fdc80, high: 0xc8ee92, low: 0x77c97e, path: 0xf6dfb4 },
  water: { shallow: 0x9df0dc, mid: 0x45cce0, deep: 0x2a8fd4 },
  light: [AFTERNOON, GOLDEN, DUSK],
  dust: 0xd9efb4,
  leaves: {
    round: [0x5fbb72, 0x7bcf80, 0x9ce08f],
    pine: [0x55b98c, 0x62c595, 0x7ad3a4],
    bush: [0x6cc47f, 0x7ed088, 0x94df92],
    tuft: [0x86cf74, 0x9ddc82, 0xb4e896],
  },
};

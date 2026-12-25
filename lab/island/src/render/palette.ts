/** Colours. Soft, warm and few: use these before inventing new ones. */
export const PAL = {
  ink: 0x4a4060, cream: 0xfff6e4, white: 0xffffff, wood: 0xe0b583, woodDark: 0xc4925f, stone: 0xcfc6d4, stoneDark: 0xada3b8,
  coral: 0xff8a7a, sun: 0xffc94d, mint: 0x8fdcb4, sky: 0x7cc8ee, lilac: 0xb99aee, pink: 0xff9fc4, berry: 0xe86f9e, leaf: 0x7fcf7a, leafDark: 0x55b276, orange: 0xffa652, tyre: 0x5b5470, metal: 0xdfe3ee, glow: 0xffe6a0, sand: 0xf7dfae,
} as const;
/** The colours a child can paint with. */
export const DYES = [
  { id: 'coral', hex: 0xff7f70 }, { id: 'sun', hex: 0xffc83d }, { id: 'leaf', hex: 0x74cf74 }, { id: 'sky', hex: 0x5fbdf0 }, { id: 'lilac', hex: 0xa98bf0 }, { id: 'pink', hex: 0xff8dbd },
] as const;
export type DyeId = (typeof DYES)[number]['id'];

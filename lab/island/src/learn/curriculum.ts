/**
 * What can be learned on the way: letters by their first sounds, short words, numbers, shapes,
 * colours and patterns. Pure data, chosen from the classic game's src/content/curriculum.json: only
 * words whose picture no child would call by another name (and no insects). The grown-up panel says
 * which letters are in use, how far sums go and how much of all this comes up.
 */
export interface Word {
  /** Lowercase, as it is printed. Its picture is the icon 'w:' + word (pictures.ts). */
  word: string;
  /** Its first sound, which is also its first letter. */
  sound: string;
  /** Three letters that can be sounded out: may stand on a sign as a word. */
  short?: boolean;
}

const w = (word: string, short = false): Word => ({ word, sound: word[0]!, short });

/** At least two pictures for most sounds, so that a parcel and its door never show the same one. */
export const WORDS: readonly Word[] = [
  w('moon'), w('mushroom'), w('apple'), w('arrow'), w('sun', true), w('sock'), w('star'), w('pig', true), w('pear'),
  w('pizza'), w('tent'), w('tooth'), w('tree'), w('igloo'), w('nest'), w('nose'), w('cat', true), w('car'),
  w('carrot'), w('cup', true), w('octopus'), w('dog', true), w('duck'), w('door'), w('bed', true), w('ball'),
  w('banana'), w('bus', true), w('boat'), w('fish'), w('fox', true), w('umbrella'), w('hat', true), w('house'),
  w('heart'), w('key'), w('kite'), w('egg'), w('leaf'), w('rainbow'), w('rabbit'),
];

export const SHAPES = ['circle', 'square', 'triangle', 'heart', 'star'] as const;
export type ShapeId = (typeof SHAPES)[number];

/** Clearly different from each other, also in the evening. Orange and purple come last. */
export const COLOURS = [
  { id: 'red', hex: 0xff7466 }, { id: 'blue', hex: 0x58b4f2 }, { id: 'yellow', hex: 0xffcf3f },
  { id: 'green', hex: 0x6fcb70 }, { id: 'purple', hex: 0xa98bf0 }, { id: 'orange', hex: 0xff9d45 },
] as const;
export type ColourId = (typeof COLOURS)[number]['id'];

/** Repeating units, easy ones first. Letters stand for colours. */
export const PATTERNS = ['AB', 'AAB', 'ABB', 'ABC', 'AABB'] as const;

/** Pictures that begin with this sound. */
export const soundsLike = (letter: string): Word[] => WORDS.filter((v) => v.sound === letter);

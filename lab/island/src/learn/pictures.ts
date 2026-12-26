/**
 * One flat picture for each word in curriculum.ts, 64 x 64, called 'w:' + word. Each shows one thing
 * and nothing else, so that a child names it with the word that is meant. They work as wish bubbles
 * and, through labels.ts, on parcels and signs in the world: so no css variables and no letters here.
 */
import { addIcon } from '../ui/icons.ts';

const INK = '#4a4060';
const eye = (x: number, y: number, r = 3): string => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/>`;

const PICTURES: Record<string, string> = {
  moon: '<path d="M42 57A27 27 0 1 1 40 7c-17 11-16 39 2 50z" fill="#ffd25a"/>',
  mushroom: '<path d="M23 34h18l3 20c0 6-24 6-24 0z" fill="#fff1dc"/><path d="M5 36C6 16 18 7 32 7s26 9 27 29c0 5-54 5-54 0z" fill="#ff7466"/><circle cx="21" cy="22" r="5" fill="#fff"/><circle cx="38" cy="16" r="4.500" fill="#fff"/><circle cx="46" cy="29" r="5" fill="#fff"/>',
  apple: '<path d="M32 19c-6-5-24-4-24 16 0 15 11 23 24 20 13 3 24-5 24-20 0-20-18-21-24-16z" fill="#ff6f61"/><path d="M32 20c0-7 1-11 5-14" stroke="#9a6b4a" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M36 13c4-8 12-9 18-6-3 7-11 10-18 6z" fill="#6fcb70"/><path d="M17 29c1-4 3-6 7-6" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none"/>',
  arrow: '<path d="M5 26h30V11l24 21-24 21V38H5z" fill="#58b4f2" stroke="#58b4f2" stroke-width="4" stroke-linejoin="round"/>',
  sun: '<circle cx="32" cy="32" r="14" fill="#ffc21f"/><g stroke="#ffc21f" stroke-width="6" stroke-linecap="round"><path d="M32 5v7M32 52v7M5 32h7M52 32h7M13 13l5 5M46 46l5 5M13 51l5-5M46 18l5-5"/></g>',
  sock: '<path d="M22 6h20v28l-3 6 10 7c9 7 3 13-5 12L24 50c-6-4-6-9-4-14 2-5 2-18 2-30z" fill="#58b4f2"/><path d="M22 6h20v9H22z" fill="#fff6e4"/><path d="M22 22h20v6H22z" fill="#ffc94d"/><path d="M22 46c1 4 5 5 10 7l3-9z" fill="#ff8a7a"/>',
  star: '<path d="m32 5 8 17 19 2-14 13 4 19-17-9-17 9 4-19L5 24l19-2z" fill="#ffc21f" stroke="#ffc21f" stroke-width="3" stroke-linejoin="round"/>',
  pig: '<path d="m9 8 14 7-10 12zM55 8l-14 7 10 12z" fill="#ff8fb0"/><circle cx="32" cy="34" r="25" fill="#ffb3c8"/><ellipse cx="32" cy="42" rx="12" ry="9" fill="#ff8fb0"/>' + eye(27, 42, 2.6) + eye(37, 42, 2.6) + eye(20, 28, 3.4) + eye(44, 28, 3.4),
  pear: '<path d="M32 14c8 0 10 7 11 14 2 6 9 9 9 18 0 9-9 13-20 13s-20-4-20-13c0-9 7-12 9-18 1-7 3-14 11-14z" fill="#b8d84f"/><path d="M32 15c0-5 1-8 4-11" stroke="#9a6b4a" stroke-width="5" stroke-linecap="round"/><path d="M36 10c3-5 9-6 14-4-2 6-8 8-14 4z" fill="#6fcb70"/>',
  pizza: '<path d="M5 15c16-10 38-10 54 0L34 59c-1 2-3 2-4 0z" fill="#ffd05e"/><path d="M4 16C20 4 44 4 60 16l-4 7C42 14 22 14 8 23z" fill="#dc9a5b"/><circle cx="25" cy="28" r="5" fill="#ff6f61"/><circle cx="41" cy="27" r="5" fill="#ff6f61"/><circle cx="32" cy="42" r="5" fill="#ff6f61"/>',
  tent: '<path d="M32 9 60 55H4z" fill="#ff9d45" stroke="#ff9d45" stroke-width="4" stroke-linejoin="round"/><path d="m32 20 13 35H19z" fill="#8a5a3a"/><path d="m32 20 4 35h9z" fill="#ffc98a"/><path d="M32 9V4" stroke="#9a6b4a" stroke-width="4" stroke-linecap="round"/>',
  tooth: '<path d="M32 13c-6-6-21-7-22 9-1 12 6 15 7 26 1 13 9 12 10 1 1-9 9-9 10 0 1 11 9 12 10-1 1-11 8-14 7-26-1-16-16-15-22-9z" fill="#fff" stroke="#c6d3ea" stroke-width="4"/>',
  tree: '<path d="M27 38h10l2 21H25z" fill="#b98a68"/><circle cx="20" cy="31" r="14" fill="#5fbf68"/><circle cx="44" cy="31" r="14" fill="#5fbf68"/><circle cx="32" cy="19" r="15" fill="#7bd07c"/>',
  igloo: '<path d="M4 53a28 28 0 0 1 56 0z" fill="#d6ecfb" stroke="#a9cdeb" stroke-width="3"/><path d="M7 41h50M14 31h36M22 25v6M42 25v6M32 31v10M17 41v12M47 41v12" stroke="#a9cdeb" stroke-width="3"/><path d="M23 54v-6a9 9 0 0 1 18 0v6z" fill="#5d7ea6"/>',
  nest: '<ellipse cx="22" cy="27" rx="8" ry="11" fill="#bfe2f5"/><ellipse cx="42" cy="27" rx="8" ry="11" fill="#bfe2f5"/><ellipse cx="32" cy="24" rx="8" ry="11" fill="#d6effb"/><path d="M5 31h54c0 16-11 25-27 25S5 47 5 31z" fill="#c4925f"/><path d="m8 38 18 9M56 38 36 50M18 34l22 12M46 33 24 52" stroke="#93683f" stroke-width="3.500" stroke-linecap="round"/>',
  nose: '<path d="M37 6c3 13 7 21 13 28 6 8 0 18-9 15-4 6-15 6-18 0-8 2-11-5-7-11 7-9 11-18 12-32z" fill="#f8cfa8"/><ellipse cx="26" cy="46" rx="4" ry="3" fill="#c98f72"/><ellipse cx="40" cy="46" rx="4" ry="3" fill="#c98f72"/>',
  cat: '<path d="M9 7 27 17 11 33zM55 7 37 17l16 16z" fill="#ff9d45"/><ellipse cx="32" cy="35" rx="25" ry="22" fill="#ffb469"/><path d="m28 40 4 4 4-4z" fill="#ff7f8f" stroke="#ff7f8f" stroke-width="3" stroke-linejoin="round"/><path d="M3 36h12M4 45l11-3M61 36H49M60 45l-11-3" stroke="#fff6e4" stroke-width="3" stroke-linecap="round"/>' + eye(21, 32, 4) + eye(43, 32, 4),
  car: '<path d="M4 40c0-8 5-9 10-10l7-13c2-3 4-4 8-4h12c4 0 6 2 8 5l5 12c4 1 6 4 6 9v8H4z" fill="#ff6f61"/><path d="M20 29l5-9c1-1 2-2 4-2h3v11zM36 18h5c2 0 3 1 4 2l4 9H36z" fill="#d8f2fb"/><circle cx="18" cy="48" r="8" fill="#5b5470"/><circle cx="46" cy="48" r="8" fill="#5b5470"/><circle cx="18" cy="48" r="3.500" fill="#dfe3ee"/><circle cx="46" cy="48" r="3.500" fill="#dfe3ee"/>',
  carrot: '<path d="M14 58C10 48 20 22 34 18c9-2 14 5 11 13-5 13-26 28-31 27z" fill="#ff9340"/><path d="M39 21C38 12 42 6 47 4c2 5 1 9-1 13 4-4 9-6 14-4-2 6-9 11-18 11z" fill="#6fcb70"/><path d="m25 33 7 5M20 44l6 3" stroke="#e0752a" stroke-width="3" stroke-linecap="round"/>',
  cup: '<path d="M10 18h34v26c0 7-4 11-11 11H21c-7 0-11-4-11-11z" fill="#8fdcb4"/><path d="M44 25c15-3 15 20 0 17" stroke="#8fdcb4" stroke-width="6" fill="none"/><ellipse cx="27" cy="18" rx="17" ry="5" fill="#8a5a3a"/>',
  octopus: '<path d="M12 28C12 14 21 6 32 6s20 8 20 22v8H12z" fill="#a98bf0"/><path d="M15 34c0 12-9 9-9 17M25 36c0 12-5 12-4 20M39 36c0 12 5 12 4 20M49 34c0 12 9 9 9 17" stroke="#a98bf0" stroke-width="8" stroke-linecap="round" fill="none"/><path d="M27 32c3 3 7 3 10 0" stroke="#4a4060" stroke-width="3" stroke-linecap="round" fill="none"/>' + eye(25, 23, 3.6) + eye(39, 23, 3.6),
  dog: '<ellipse cx="32" cy="33" rx="22" ry="23" fill="#e8b98a"/><path d="M14 12C2 16 3 40 11 43c6 0 8-20 10-27zM50 12c12 4 11 28 3 31-6 0-8-20-10-27z" fill="#a4714c"/><ellipse cx="32" cy="43" rx="12" ry="9" fill="#fff1dc"/><ellipse cx="32" cy="38" rx="5" ry="3.800" fill="#4a4060"/><path d="M29 48h6v5a3 3 0 0 1-6 0z" fill="#ff8fa3"/>' + eye(23, 28, 3.4) + eye(41, 28, 3.4),
  duck: '<path d="M8 40c6 2 11 0 15-4 13 2 30-4 34-6 3 14-5 25-22 25S9 50 8 40z" fill="#ffd23f"/><circle cx="21" cy="21" r="14" fill="#ffd23f"/><path d="M9 20 1 25c-1 5 6 5 11 3z" fill="#ff9340"/><path d="M29 41c6 5 14 4 19-1" stroke="#eeb21c" stroke-width="4" stroke-linecap="round" fill="none"/>' + eye(17, 18, 3),
  door: '<path d="M12 59V17C12 9 20 5 32 5s20 4 20 12v42z" fill="#fff1dc"/><path d="M17 59V19c0-6 6-9 15-9s15 3 15 9v40z" fill="#58b4f2"/><path d="M23 22h7v13h-7zM34 22h7v13h-7zM23 41h7v11h-7zM34 41h7v11h-7z" fill="#8fd0f8"/><circle cx="43" cy="38" r="3" fill="#ffd25a"/>',
  bed: '<path d="M4 13h8v42H4zM52 28h8v27h-8z" fill="#c4925f"/><path d="M8 34h48v14H8z" fill="#ff9fc4"/><path d="M13 34c0-9 16-9 16 0z" fill="#fff"/>',
  ball: '<circle cx="32" cy="32" r="26" fill="#fff6e4"/><path d="M32 6c-14 9-14 43 0 52C3 57-1 12 32 6z" fill="#ff6f61"/><path d="M32 6c14 9 14 43 0 52 29-1 33-46 0-52z" fill="#58b4f2"/>',
  banana: '<path d="M10 14c0 25 14 38 44 34 3 0 4 4 1 6C31 65 1 48 4 14c1-4 6-4 6 0z" fill="#ffd23f"/><path d="M4 14V7h6v7z" fill="#9a6b4a"/><path d="M8 22c3 17 16 28 40 28" stroke="#eeb21c" stroke-width="3" fill="none"/>',
  bus: '<rect x="3" y="13" width="58" height="36" rx="8" fill="#ffc21f"/><path d="M9 20h10v12H9zM22 20h10v12H22zM35 20h10v12H35zM48 20h9v12h-9z" fill="#d8f2fb"/><path d="M3 38h58v4H3z" fill="#fff6e4"/><circle cx="17" cy="49" r="7" fill="#5b5470"/><circle cx="47" cy="49" r="7" fill="#5b5470"/><circle cx="17" cy="49" r="3" fill="#dfe3ee"/><circle cx="47" cy="49" r="3" fill="#dfe3ee"/>',
  boat: '<path d="M4 41h56c-3 12-10 16-16 16H20C14 57 7 53 4 41z" fill="#ff6f61"/><path d="M31 5v32H10z" fill="#ffd25a"/><path d="M36 13v24h18z" fill="#fff6e4"/><path d="M33 4v37" stroke="#9a6b4a" stroke-width="4" stroke-linecap="round"/>',
  fish: '<path d="M44 32 61 17v30z" fill="#ff8a45" stroke="#ff8a45" stroke-width="3" stroke-linejoin="round"/><ellipse cx="27" cy="32" rx="24" ry="17" fill="#ff9d45"/><path d="M27 17c5 9 5 21 0 30" stroke="#fff1dc" stroke-width="5" fill="none"/>' + eye(14, 28, 3.6),
  fox: '<path d="M5 7 26 18 10 36zM59 7 38 18l16 18z" fill="#f07a3a"/><path d="M8 24c10-10 38-10 48 0 0 14-13 32-24 33C21 56 8 38 8 24z" fill="#ff9450"/><path d="M9 31c9 1 18 9 23 26C21 56 10 42 9 31zM55 31c-9 1-18 9-23 26 11-1 22-15 23-26z" fill="#fff6e4"/><circle cx="32" cy="54" r="4.500" fill="#4a4060"/>' + eye(22, 32, 3.4) + eye(42, 32, 3.4),
  umbrella: '<path d="M4 34a28 28 0 0 1 56 0c-5-5-12-5-17 0-6-5-16-5-22 0-5-5-12-5-17 0z" fill="#a98bf0"/><path d="M21 34C21 20 26 9 32 6c6 3 11 14 11 28-6-5-16-5-22 0z" fill="#ffc6de"/><path d="M32 33v19c0 8 11 8 11 0" stroke="#8a80a8" stroke-width="5" stroke-linecap="round" fill="none"/>',
  hat: '<ellipse cx="32" cy="47" rx="29" ry="9" fill="#ffd98a"/><path d="M15 46c0-24 4-33 17-33s17 9 17 33c-9 5-25 5-34 0z" fill="#ffe3a3"/><path d="M15 38h34l1 8c-9 5-27 5-36 0z" fill="#ff6f61"/>',
  house: '<path d="M11 29h42v29H11z" fill="#ffe3c2"/><path d="M4 31 32 7l28 24z" fill="#ff6f61" stroke="#ff6f61" stroke-width="5" stroke-linejoin="round"/><path d="M26 58V44a6 6 0 0 1 12 0v14z" fill="#8a5a3a"/><path d="M15 36h8v8h-8zM41 36h8v8h-8z" fill="#8fd0f8"/>',
  heart: '<path d="M32 57C4 38 4 21 13 12c8-7 16-1 19 5 3-6 11-12 19-5 9 9 9 26-19 45z" fill="#ff6f8f"/>',
  key: '<circle cx="18" cy="32" r="12" fill="none" stroke="#ffc21f" stroke-width="8"/><path d="M30 32h29M46 32v11M56 32v9" stroke="#ffc21f" stroke-width="8" stroke-linecap="round"/>',
  kite: '<path d="M36 4 56 24 32 48 16 20z" fill="#58b4f2"/><path d="M36 4 32 48 16 20z" fill="#ff8a7a"/><path d="M32 48c-9 1-6 11-16 9" stroke="#8a80a8" stroke-width="3" fill="none"/><path d="m21 50 7 5-7 4zM21 55l-7-5v9z" fill="#ffc94d"/>',
  egg: '<path d="M32 5c12 0 21 19 21 32S44 59 32 59 11 50 11 37 20 5 32 5z" fill="#fff1dc" stroke="#e8cfa8" stroke-width="3"/>',
  leaf: '<path d="M10 54C2 24 24 6 57 7 59 40 40 62 10 54z" fill="#6fcb70"/><path d="M6 59C18 42 28 31 43 21" stroke="#3f9a55" stroke-width="4" stroke-linecap="round" fill="none"/>',
  rainbow: '<g fill="none" stroke-width="7"><path d="M6 50a26 26 0 0 1 52 0" stroke="#ff7466"/><path d="M13 50a19 19 0 0 1 38 0" stroke="#ffcf3f"/><path d="M20 50a12 12 0 0 1 24 0" stroke="#6fcb70"/></g><g fill="#fff"><circle cx="8" cy="50" r="7"/><circle cx="19" cy="52" r="7"/><circle cx="45" cy="52" r="7"/><circle cx="56" cy="50" r="7"/></g>',
  rabbit: '<path d="M22 30C10 6 18 1 22 3c5 3 7 14 8 24zM42 30C54 6 46 1 42 3c-5 3-7 14-8 24z" fill="#e6cdb4"/><ellipse cx="32" cy="42" rx="20" ry="18" fill="#f0dcc6"/><path d="m29 45 3 3 3-3z" fill="#ff8fa3" stroke="#ff8fa3" stroke-width="3" stroke-linejoin="round"/><path d="M29 51h6v6h-6z" fill="#fff"/>' + eye(24, 39, 3.2) + eye(40, 39, 3.2),
};

for (const [word, inner] of Object.entries(PICTURES)) addIcon('w:' + word, inner);

export const hasPicture = (word: string): boolean => word in PICTURES;

/** Shapes as pictures, in any colour. */
export const SHAPE_PATH: Record<string, string> = {
  circle: '<circle cx="32" cy="32" r="23"/>',
  square: '<rect x="10" y="10" width="44" height="44" rx="5"/>',
  triangle: '<path d="M32 9 57 53H7z" stroke-linejoin="round"/>',
  heart: '<path d="M32 56C5 38 5 21 14 13c7-6 15-1 18 5 3-6 11-11 18-5 9 8 9 25-18 43z"/>',
  star: '<path d="m32 5 8 17 19 2-14 13 4 19-17-9-17 9 4-19L5 24l19-2z" stroke-linejoin="round"/>',
};
export const hexOf = (n: number): string => '#' + n.toString(16).padStart(6, '0');

/** Places of dots as on a die, up to ten in two rows of five. */
const DOTS: Record<number, readonly (readonly [number, number])[]> = {
  1: [[0, 0]], 2: [[-1, 0], [1, 0]], 3: [[-1, 0.7], [0, -0.7], [1, 0.7]], 4: [[-1, -0.7], [1, -0.7], [-1, 0.7], [1, 0.7]],
  5: [[-1, -0.7], [1, -0.7], [0, 0], [-1, 0.7], [1, 0.7]],
};
/** Where dot i of n lies, -1.6..1.6 across and -0.7..0.7 up and down. */
export const dotAt = (i: number, n: number): readonly [number, number] => DOTS[n]?.[i] ?? [((i % 5) - 2) * 0.8, i < 5 ? -0.7 : 0.7];

/** An icon with a numeral and its dots: 'n:3'. Registered when it is first asked for. */
const numbers = new Set<number>();
export function numberIcon(n: number): string {
  if (!numbers.has(n)) {
    numbers.add(n);
    let dots = '';
    for (let i = 0; i < n; i++) {
      const [x, y] = dotAt(i, n), k = n > 5 ? 9 : 11;
      dots += `<circle cx="${32 + x * k}" cy="${51 + y * 7}" r="${n > 5 ? 3.6 : 4.4}" fill="#ff8a7a"/>`;
    }
    addIcon('n:' + n, `<text x="32" y="38" text-anchor="middle" font-family="Andika, sans-serif" font-weight="700" font-size="42" fill="${INK}">${n}</text>${dots}`);
  }
  return 'n:' + n;
}
const letters = new Set<string>();
export function letterIcon(letter: string): string {
  if (!letters.has(letter)) {
    letters.add(letter);
    addIcon('l:' + letter, `<text x="32" y="47" text-anchor="middle" font-family="Andika, sans-serif" font-weight="700" font-size="52" fill="${INK}">${letter}</text>`);
  }
  return 'l:' + letter;
}

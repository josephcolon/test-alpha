/**
 * Keepsakes: the small decorations the players choose for the yard.
 * viewBox "0 0 60 60", anchored bottom-centre (the ground line is y = 58).
 * Each one is a single chunky silhouette with one clear colour, so it still
 * reads when it is only 18 units wide on the board.
 */
import type { KeepsakeKind } from '../core/types';

const INK = '#4a4466';

const ground = (rx: number): string => `<ellipse cx="30" cy="57.600" rx="${rx}" ry="2.400" fill="${INK}" opacity="0.16"/>`;

/** A five-petal flower with a round middle. */
function flower(cx: number, cy: number, petal: string, middle: string, r = 4.4): string {
  let out = '';
  for (let i = 0; i < 5; i += 1) {
    const a = ((-90 + i * 72) * Math.PI) / 180;
    out += `<circle cx="${(cx + r * 1.05 * Math.cos(a)).toFixed(2)}" cy="${(cy + r * 1.05 * Math.sin(a)).toFixed(2)}" r="${r}" fill="${petal}"/>`;
  }
  return `${out}<circle cx="${cx}" cy="${cy}" r="${(r * 0.8).toFixed(2)}" fill="${middle}"/>`;
}

function flowerBox(): string {
  return (
    ground(25) +
    // stems and leaves
    '<path d="M15 41V28M30 41V22M45 41V28" fill="none" stroke="#6fbf8c" stroke-width="2.600" stroke-linecap="round"/>' +
    '<ellipse cx="22" cy="37" rx="6" ry="3.400" fill="#8fd3a0" transform="rotate(-24 22 37)"/>' +
    '<ellipse cx="38" cy="37" rx="6" ry="3.400" fill="#8fd3a0" transform="rotate(24 38 37)"/>' +
    '<ellipse cx="9.500" cy="38" rx="4.600" ry="3" fill="#8fd3a0" transform="rotate(28 9.500 38)"/>' +
    '<ellipse cx="50.500" cy="38" rx="4.600" ry="3" fill="#8fd3a0" transform="rotate(-28 50.500 38)"/>' +
    flower(15, 26, '#f7a8cf', '#ffe08a') +
    flower(45, 26, '#b99aee', '#ffe08a') +
    flower(30, 18.500, '#ffd166', '#f4a391', 4.800) +
    // the box: lip, face, highlight, two soft slats
    '<rect x="5" y="41" width="50" height="17" rx="5" fill="#d97f62"/>' +
    '<rect x="5" y="39" width="50" height="15.500" rx="5" fill="#f2a583"/>' +
    '<rect x="8.500" y="41.200" width="30" height="3.200" rx="1.600" fill="#f9c8ae"/>' +
    '<path d="M21.500 47.500V52M38.500 47.500V52" fill="none" stroke="#d97f62" stroke-width="1.800" stroke-linecap="round" opacity="0.6"/>'
  );
}

function flag(): string {
  return (
    ground(13) +
    '<ellipse cx="23.500" cy="56.500" rx="8" ry="3" fill="#a3d188"/>' +
    // the flag: lip, face, pale band, a gold star
    '<path d="M24 11C33 6.500 42 16 55 11.500V33C42 37.500 33 28 24 32.500Z" fill="#de6f74"/>' +
    '<path d="M24 9C33 4.500 42 14 55 9.500V30C42 34.500 33 25 24 29.500Z" fill="#f08a8a"/>' +
    '<path d="M24 9C33 4.500 42 14 55 9.500V14.500C42 19 33 9.500 24 14Z" fill="#f9b4b0"/>' +
    '<path d="M39.500 16.200L41.300 19.900L45.300 20.400L42.400 23.200L43.100 27.200L39.500 25.300L35.900 27.200L36.600 23.200L33.700 20.400L37.700 19.900Z" fill="#ffd972" stroke="#ffd972" stroke-width="1.600" stroke-linejoin="round"/>' +
    // pole and its gold ball
    '<rect x="20.800" y="6" width="5.400" height="51" rx="2.700" fill="#f3d6ad"/>' +
    '<rect x="23.900" y="8" width="2.300" height="49" rx="1.150" fill="#d9b184"/>' +
    '<circle cx="23.500" cy="5.600" r="4" fill="#f2b233"/><circle cx="23.500" cy="5" r="4" fill="#ffd166"/><circle cx="22.300" cy="3.800" r="1.300" fill="#fff1c9"/>'
  );
}

function tireSwing(): string {
  return (
    ground(26) +
    // its own little frame: two splayed legs and a top bar
    '<path d="M13 11L6.500 56M47 11L53.500 56" fill="none" stroke="#c98f69" stroke-width="5" stroke-linecap="round"/>' +
    '<path d="M12 9.500L6.200 50" fill="none" stroke="#e3b189" stroke-width="2" stroke-linecap="round" opacity="0.9"/>' +
    '<path d="M9 11.600H51" fill="none" stroke="#c98f69" stroke-width="6" stroke-linecap="round"/>' +
    '<path d="M9 9.800H51" fill="none" stroke="#e3b189" stroke-width="5.400" stroke-linecap="round"/>' +
    '<path d="M12 8.600H36" fill="none" stroke="#f1cba8" stroke-width="1.800" stroke-linecap="round"/>' +
    // ropes
    '<path d="M24.500 11V34M35.500 11V34" fill="none" stroke="#f0cf96" stroke-width="2.200" stroke-linecap="round"/>' +
    // the tyre: lip ring, ring, highlight
    '<circle cx="30" cy="43.200" r="9" fill="none" stroke="#4f4a6c" stroke-width="7.600"/>' +
    '<circle cx="30" cy="41.600" r="9" fill="none" stroke="#6b6689" stroke-width="7.600"/>' +
    '<path d="M21.600 38.500A9 9 0 0 1 29 32.700" fill="none" stroke="#9892b6" stroke-width="2.400" stroke-linecap="round"/>'
  );
}

function cone(): string {
  return (
    ground(22) +
    // body: face, white bands, shade side
    '<path d="M24.500 11Q30 4.500 35.500 11L45.500 51H14.500Z" fill="#ffb070"/>' +
    '<path d="M21.400 23.500H38.600L40.700 32H19.300Z" fill="#fff7ea"/>' +
    '<path d="M17.300 40H42.700L44.300 46.500H15.700Z" fill="#fff7ea"/>' +
    '<path d="M32 6.800Q34 8 35.500 11L45.500 51H38.500Z" fill="#ec8a4c" opacity="0.4"/>' +
    '<path d="M26.500 12.500L24.800 19.500" fill="none" stroke="#ffd0a4" stroke-width="2.400" stroke-linecap="round"/>' +
    // base: lip and face
    '<rect x="8" y="50.500" width="44" height="7.500" rx="3.600" fill="#e8834a"/>' +
    '<rect x="8" y="48.500" width="44" height="6.500" rx="3.200" fill="#ffb070"/>' +
    '<rect x="11.500" y="50" width="20" height="2" rx="1" fill="#ffd0a4"/>'
  );
}

function lantern(): string {
  return (
    ground(15) +
    // warm glow
    '<circle cx="30" cy="37" r="22" fill="#ffe89a" opacity="0.2"/>' +
    '<circle cx="30" cy="37" r="15" fill="#ffe89a" opacity="0.26"/>' +
    // carrying ring
    '<circle cx="30" cy="9.500" r="5" fill="none" stroke="#7e789f" stroke-width="2.800"/>' +
    // glass: lit body, bright core, flame
    '<rect x="17.500" y="22" width="25" height="30" rx="6" fill="#ffe08a"/>' +
    '<rect x="20.500" y="24" width="19" height="26" rx="5" fill="#fff0b0"/>' +
    '<ellipse cx="30" cy="38" rx="6.500" ry="9.500" fill="#fffbe2"/>' +
    '<path d="M30 31.500C33.500 36 34 39 34 40.500A4 4 0 0 1 26 40.500C26 39 26.500 36 30 31.500Z" fill="#ffb84a"/>' +
    // frame bars
    '<rect x="16.500" y="22" width="3.200" height="29" rx="1.600" fill="#9892b6"/>' +
    '<rect x="40.300" y="22" width="3.200" height="29" rx="1.600" fill="#7e789f"/>' +
    // cap: lip, dome, highlight
    '<path d="M14.500 23.500Q30 6 45.500 23.500Q45.500 26 43 26H17Q14.500 26 14.500 23.500Z" fill="#7e789f"/>' +
    '<path d="M15.500 21.500Q30 6 44.500 21.500Q44.500 23.500 42.500 23.500H17.500Q15.500 23.500 15.500 21.500Z" fill="#9892b6"/>' +
    '<path d="M22 17.500Q25 14.500 28.500 13.500" fill="none" stroke="#c9c4de" stroke-width="2.200" stroke-linecap="round"/>' +
    // base
    '<rect x="14.500" y="51.500" width="31" height="6.500" rx="3.200" fill="#6a6488"/>' +
    '<rect x="14.500" y="49.500" width="31" height="6" rx="3" fill="#9892b6"/>'
  );
}

const DRAW: Record<KeepsakeKind, () => string> = { flowerBox, flag, tireSwing, cone, lantern };

/** A keepsake drawing, viewBox "0 0 60 60", anchor bottom-centre. */
export function keepsakeSvg(kind: KeepsakeKind): string {
  return `<svg viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">${DRAW[kind]()}</svg>`;
}

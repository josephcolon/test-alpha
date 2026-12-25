/**
 * Small art: the demonstration hand, the one-colour icons, the "turn me
 * sideways" picture and the app icon.
 *
 * Soft-toy look: chunky rounded pieces, a flat highlight patch, a shade patch
 * and a darker lower lip. No outlines, no filters, no masks. Strokes are used
 * only as shapes (round-capped bars and curves).
 */
import { uid } from '../core/dom';

/* Local colours, so this file does not depend on how the shared palette grows. */
const C = {
  ink: '#4a4466',
  paper: '#fffaf0',
  gold: '#ffd166',
  goldDeep: '#f2b233',
  goldSoft: '#fff1c9',
  skin: '#ffdfc6',
  skinLight: '#fff1e4',
  skinShade: '#f0bc9c',
  slate: '#9892b6',
  slateLight: '#b9b3d0',
  slateDeep: '#7e789f',
  tyre: '#625d80',
} as const;

/* ------------------------------------------------------------------ */
/* The demonstration hand                                              */
/* ------------------------------------------------------------------ */

export const HAND = { w: 64, h: 72, tipX: 22, tipY: 8 } as const;

/** The hand's outline as one set of chunky pieces in a single colour. */
function handPieces(fill: string): string {
  return (
    // thumb
    `<path d="M25 57L14.500 46" fill="none" stroke="${fill}" stroke-width="12.500" stroke-linecap="round"/>` +
    // pointing finger: its round end reaches (30.5, 7) before the tilt
    `<path d="M30.500 14V44" fill="none" stroke="${fill}" stroke-width="14" stroke-linecap="round"/>` +
    // palm
    `<rect x="22" y="37" width="34" height="31" rx="14" fill="${fill}"/>` +
    // three curled fingers
    `<circle cx="42" cy="38.500" r="6.600" fill="${fill}"/>` +
    `<circle cx="50" cy="41" r="6.400" fill="${fill}"/>` +
    `<circle cx="54.500" cy="47" r="6" fill="${fill}"/>`
  );
}

/**
 * The demonstration hand: a soft pointing mitten seen from the back, index
 * finger up and to the left. Its fingertip is at (tipX, tipY).
 */
export function handSvg(): string {
  // Everything is drawn upright, then tilted 14 degrees about the finger's base
  // so that the fingertip lands exactly on (22, 8).
  const tilt = 'rotate(-14 30.500 42)';
  return (
    `<svg viewBox="0 0 ${HAND.w} ${HAND.h}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">` +
    `<g transform="translate(1.500 3)" opacity="0.16"><g transform="${tilt}">${handPieces(C.ink)}</g></g>` +
    `<g transform="translate(0.300 2.200)"><g transform="${tilt}">${handPieces(C.skinShade)}</g></g>` +
    `<g transform="${tilt}">` +
    handPieces(C.skin) +
    // highlight along the finger and across the knuckles
    `<path d="M27.500 15.500V34" fill="none" stroke="${C.skinLight}" stroke-width="3.400" stroke-linecap="round"/>` +
    `<path d="M28 45Q32 41.500 37 43" fill="none" stroke="${C.skinLight}" stroke-width="3" stroke-linecap="round"/>` +
    // soft creases between the curled fingers, and where the thumb meets the palm
    `<path d="M46.200 37V43.500M52.800 42.500L50.500 48" fill="none" stroke="${C.skinShade}" stroke-width="2" stroke-linecap="round"/>` +
    `<path d="M25.500 51.500Q29.500 54 30 59" fill="none" stroke="${C.skinShade}" stroke-width="2" stroke-linecap="round"/>` +
    // shade patch low on the palm
    `<path d="M56 54V54Q56 68 42 68H36Q50 66 56 54Z" fill="${C.skinShade}" opacity="0.7"/>` +
    '</g></svg>'
  );
}

/* ------------------------------------------------------------------ */
/* The open hand (for the high five)                                   */
/* ------------------------------------------------------------------ */

export const PALM = { w: 44, h: 54 } as const;

function palmPieces(fill: string): string {
  const finger = (x: number, top: number): string =>
    `<path d="M${x} ${top}V34" fill="none" stroke="${fill}" stroke-width="8.400" stroke-linecap="round"/>`;
  return (
    // four fingers, the middle ones longest
    finger(11.500, 15) +
    finger(20, 8.500) +
    finger(28.500, 9.500) +
    finger(36.500, 15.500) +
    // thumb, out to the left
    `<path d="M14 40L6.500 31" fill="none" stroke="${fill}" stroke-width="9" stroke-linecap="round"/>` +
    // palm
    `<rect x="7.300" y="24" width="33.400" height="26" rx="12" fill="${fill}"/>`
  );
}

/** A soft open mitten hand, fingers up, seen flat: the same skin and shading as the demonstration hand. */
export function palmSvg(): string {
  return (
    `<svg viewBox="0 0 ${PALM.w} ${PALM.h}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">` +
    `<g transform="translate(1.200 2.400)" opacity="0.16">${palmPieces(C.ink)}</g>` +
    `<g transform="translate(0.300 1.800)">${palmPieces(C.skinShade)}</g>` +
    palmPieces(C.skin) +
    // highlight across the top of the palm, and a shade patch low down
    `<path d="M14 30Q24 26.500 34 30" fill="none" stroke="${C.skinLight}" stroke-width="3" stroke-linecap="round"/>` +
    `<path d="M40 40Q40 50 28 50H22Q35 48 40 40Z" fill="${C.skinShade}" opacity="0.7"/>` +
    '</svg>'
  );
}

/* ------------------------------------------------------------------ */
/* One-colour icons                                                    */
/* ------------------------------------------------------------------ */

export type IconName =
  | 'lock'
  | 'muted'
  | 'buckle'
  | 'check'
  | 'zz'
  | 'swap'
  | 'rotate'
  | 'home'
  | 'heart'
  | 'photo'
  | 'close'
  | 'pause'
  | 'play'
  | 'again'
  | 'back';

/** A round-capped line in the icon colour. */
const bar = (d: string, w: number): string =>
  `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** A filled shape whose corners are softened by a stroke of the same colour. */
const soft = (d: string, w = 2): string =>
  `<path d="${d}" stroke="currentColor" stroke-width="${w}" stroke-linejoin="round" fill-rule="evenodd"/>`;

const ICONS: Record<IconName, string> = {
  // padlock: chunky body with a keyhole, round shackle
  lock:
    bar('M8 10.500V8A4 4 0 0 1 16 8V10.500', 2.800) +
    '<path fill-rule="evenodd" d="M7.800 9.800H16.200A3.600 3.600 0 0 1 19.800 13.400V17.600A3.600 3.600 0 0 1 16.200 21.200H7.800A3.600 3.600 0 0 1 4.200 17.600V13.400A3.600 3.600 0 0 1 7.800 9.800ZM12 13.400A2.100 2.100 0 1 0 12 17.600A2.100 2.100 0 0 0 12 13.400Z"/>',
  // speaker with a soft cross
  muted: soft('M3.500 9.800H6.800L11.500 5.800V18.200L6.800 14.200H3.500Z', 2.400) + bar('M15.600 9.400L20.800 14.600M20.800 9.400L15.600 14.600', 2.600),
  // seat-belt buckle: the tongue (left) slides into the box with its button (right)
  buckle:
    '<rect x="1.200" y="8.200" width="5.600" height="7.600" rx="2"/>' +
    '<rect x="5.500" y="10" width="6" height="4" rx="1.400"/>' +
    '<path fill-rule="evenodd" d="M13.400 5.600H19.600A3 3 0 0 1 22.600 8.600V15.400A3 3 0 0 1 19.600 18.400H13.400A3 3 0 0 1 10.400 15.400V8.600A3 3 0 0 1 13.400 5.600ZM14.900 9.400A1.500 1.500 0 0 0 13.400 10.900V13.100A1.500 1.500 0 0 0 14.900 14.600H18.100A1.500 1.500 0 0 0 19.600 13.100V10.900A1.500 1.500 0 0 0 18.100 9.400Z"/>',
  check: bar('M4.800 12.600L9.800 17.400L19.400 6.800', 3.600),
  // a big z and a small z drifting up
  zz: bar('M3.800 9.500H11.400L3.800 19H11.400', 2.800) + bar('M14.400 4.200H20.200L14.400 11.400H20.200', 2.400),
  // two arrows passing each other
  swap:
    bar('M3.600 8.200H18.400', 2.800) +
    soft('M16.200 4.400L20.600 8.200L16.200 12Z', 1.800) +
    bar('M20.400 15.800H5.600', 2.800) +
    soft('M7.800 12L3.400 15.800L7.800 19.600Z', 1.800),
  // an upright phone with turning arrows on both sides
  rotate:
    '<rect x="8.800" y="5.400" width="6.400" height="13.200" rx="2.200"/>' +
    bar('M17.200 3.600A10 10 0 0 1 21.200 11', 2.200) +
    soft('M19 11H23.400L21.200 14.800Z', 1.400) +
    bar('M6.800 20.400A10 10 0 0 1 2.800 13', 2.200) +
    soft('M5 13H0.600L2.800 9.200Z', 1.400),
  // little house with a door
  home:
    '<path stroke="currentColor" stroke-width="2.600" stroke-linejoin="round" fill-rule="evenodd" d="M12 4.200L20.400 11.600H18.600V19.400H5.400V11.600H3.600ZM10 19.400V15.400A2 2 0 0 1 14 15.400V19.400Z"/>',
  heart: soft('M12 19.400C5.200 14.600 3.200 10.800 4.600 7.800C5.900 5.200 9.800 4.900 12 8.200C14.200 4.900 18.100 5.200 19.400 7.800C20.800 10.800 18.800 14.600 12 19.400Z', 1.600),
  // camera with a round lens
  photo:
    '<rect x="7.800" y="3.800" width="8.400" height="5" rx="2"/>' +
    '<path fill-rule="evenodd" d="M5.600 6.600H18.400A3.200 3.200 0 0 1 21.600 9.800V16.800A3.200 3.200 0 0 1 18.400 20H5.600A3.200 3.200 0 0 1 2.400 16.800V9.800A3.200 3.200 0 0 1 5.600 6.600ZM12 9.600A3.700 3.700 0 1 0 12 17A3.700 3.700 0 0 0 12 9.600Z"/>' +
    '<circle cx="12" cy="13.300" r="1.700"/>',
  close: bar('M6.200 6.200L17.800 17.800M17.800 6.200L6.200 17.800', 3.400),
  // two chunky bars
  pause: bar('M8.400 6.200V17.800M15.600 6.200V17.800', 4.600),
  play: soft('M8 5.600L18.600 12L8 18.400Z', 3.200),
  // an arrow that comes round to where it began
  again: bar('M18.600 9.200A7.600 7.600 0 1 0 19.600 13.400', 3) + soft('M20.400 4.200V9.800H14.800Z', 1.800),
  back: bar('M19 12H7.600', 3.400) + soft('M10.400 6.400L4.400 12L10.400 17.600Z', 2.200),
};

/** Simple one-colour icons, viewBox "0 0 24 24", drawn with currentColor. */
export function iconSvg(name: IconName): string {
  return `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="currentColor" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`;
}

/* ------------------------------------------------------------------ */
/* Turn me sideways                                                    */
/* ------------------------------------------------------------------ */

/** A tiny truck and unicorn, nose to nose on a strip of road (100 x 50 landscape box). */
function miniConvoy(): string {
  return (
    // sky, far hill, meadow, road
    '<rect width="100" height="50" rx="7" fill="#cfe9f5"/>' +
    '<path d="M0 30H100V43Q100 50 93 50H7Q0 50 0 43Z" fill="#bfe3a6"/>' +
    '<rect x="0" y="34.500" width="100" height="9" fill="#c2b8e2"/>' +
    '<rect x="0" y="34.500" width="100" height="1.600" fill="#e4def2"/>' +
    '<circle cx="80" cy="10" r="5" fill="#fff1c9"/>' +
    '<rect x="14" y="8" width="20" height="6" rx="3" fill="#ffffff" opacity="0.85"/>' +
    // truck (left, facing right)
    '<ellipse cx="27" cy="43.300" rx="20" ry="1.800" fill="#4a4466" opacity="0.16"/>' +
    '<ellipse cx="17" cy="20.500" rx="9" ry="4.500" fill="#cba283"/>' +
    '<rect x="6" y="20" width="22" height="15" rx="3" fill="#ffc35a"/>' +
    '<rect x="6" y="20" width="22" height="3.600" rx="1.800" fill="#ffe08a"/>' +
    '<path d="M27 17H37Q41 17 42.500 21L44.500 27Q47 27.500 47 30.500V35H27Z" fill="#ffd972"/>' +
    '<rect x="30" y="19.500" width="10.500" height="8" rx="2.500" fill="#f2fafe"/>' +
    '<circle cx="34" cy="23.600" r="1.500" fill="#4a4466"/><circle cx="38" cy="23.600" r="1.500" fill="#4a4466"/>' +
    '<rect x="6" y="33.500" width="41.500" height="4" rx="2" fill="#9892b6"/>' +
    '<circle cx="15" cy="38.500" r="5.200" fill="#625d80"/><circle cx="15" cy="38.500" r="2.200" fill="#f7f2e8"/>' +
    '<circle cx="38" cy="38.500" r="5.200" fill="#625d80"/><circle cx="38" cy="38.500" r="2.200" fill="#f7f2e8"/>' +
    // unicorn (right, facing left)
    '<ellipse cx="74" cy="43.300" rx="17" ry="1.800" fill="#4a4466" opacity="0.16"/>' +
    '<path d="M86 23Q97.500 24.500 94.500 40Q89 35 85.500 29Z" fill="#f59ac0"/>' +
    '<rect x="64" y="30" width="5.400" height="13.500" rx="2.700" fill="#f3e6dc"/><rect x="80" y="30" width="5.400" height="13.500" rx="2.700" fill="#f3e6dc"/>' +
    '<rect x="67.500" y="30" width="5.400" height="13.500" rx="2.700" fill="#fff6ee"/><rect x="83.500" y="30" width="5.400" height="13.500" rx="2.700" fill="#fff6ee"/>' +
    '<rect x="67.500" y="40.800" width="5.400" height="2.700" rx="1.300" fill="#f3a5c5"/><rect x="83.500" y="40.800" width="5.400" height="2.700" rx="1.300" fill="#f3a5c5"/>' +
    '<ellipse cx="77" cy="28" rx="12.500" ry="8.500" fill="#fff6ee"/>' +
    '<ellipse cx="68" cy="23" rx="6" ry="7.500" fill="#fff6ee"/>' +
    '<path d="M59.500 11L56.500 1.500L64 9Z" fill="#ffd166" stroke="#ffd166" stroke-width="1.400" stroke-linejoin="round"/>' +
    '<circle cx="63" cy="16.500" r="7.800" fill="#fff6ee"/>' +
    '<ellipse cx="57" cy="20" rx="4.800" ry="4" fill="#fff6ee"/>' +
    '<path d="M64.500 7.500Q75 8.500 75.500 24Q70 22 66.500 15Z" fill="#f59ac0" stroke="#f59ac0" stroke-width="1.400" stroke-linejoin="round"/>' +
    '<circle cx="61" cy="16" r="1.700" fill="#4a4466"/>' +
    '<circle cx="64.500" cy="20.500" r="1.900" fill="#fbc4d6"/>'
  );
}

/**
 * The "turn me sideways" picture for the portrait overlay, viewBox "0 0 200 160":
 * a phone standing upright with the game lying on its side on the screen, and
 * two soft arrows showing the turn.
 */
export function turnSidewaysSvg(): string {
  const arrow = (flip: boolean): string =>
    `<g${flip ? ' transform="rotate(180 100 80)"' : ''}>` +
    `<path d="M143.100 26.800A70 70 0 0 1 169.300 91.700" fill="none" stroke="${C.goldDeep}" stroke-width="9" stroke-linecap="round"/>` +
    `<path d="M158.400 90.200L180.200 93.200L167.500 104.600Z" fill="${C.goldDeep}" stroke="${C.goldDeep}" stroke-width="6" stroke-linejoin="round"/>` +
    `<path d="M143.100 24.800A70 70 0 0 1 169.300 89.700" fill="none" stroke="${C.gold}" stroke-width="9" stroke-linecap="round"/>` +
    `<path d="M158.400 88.200L180.200 91.200L167.500 102.600Z" fill="${C.gold}" stroke="${C.gold}" stroke-width="6" stroke-linejoin="round"/>` +
    `<path d="M150.500 30A64 64 0 0 1 164 52" fill="none" stroke="${C.goldSoft}" stroke-width="2.600" stroke-linecap="round"/>` +
    '</g>';
  return (
    '<svg viewBox="0 0 200 160" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
    `<ellipse cx="100" cy="147" rx="42" ry="6" fill="${C.ink}" opacity="0.14"/>` +
    arrow(false) +
    arrow(true) +
    // the phone: lip, body, highlight, screen
    `<rect x="68" y="18" width="64" height="126" rx="15" fill="${C.tyre}"/>` +
    `<rect x="68" y="14" width="64" height="126" rx="15" fill="${C.slate}"/>` +
    `<path d="M72.500 126V29Q72.500 18.500 83 18.500H112Q78 22 72.500 126Z" fill="${C.slateLight}" opacity="0.6"/>` +
    // the game on its side: landscape (x right, y down) turned a quarter turn
    `<g transform="translate(75 127) rotate(-90)">${miniConvoy()}</g>` +
    `<rect x="92" y="19.200" width="16" height="3.200" rx="1.600" fill="${C.slateDeep}"/>` +
    '</svg>'
  );
}

/* ------------------------------------------------------------------ */
/* App icon                                                            */
/* ------------------------------------------------------------------ */

/** A chunky five-point star path centred on (cx, cy). */
function starPath(cx: number, cy: number, outer: number, inner = outer * 0.52): string {
  let d = '';
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? outer : inner;
    const a = ((-90 + i * 36) * Math.PI) / 180;
    d += `${i === 0 ? 'M' : 'L'}${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`;
  }
  return `${d}Z`;
}

/**
 * The app icon, viewBox "0 0 512 512", full bleed (the platform rounds the
 * corners): the little house at dusk with its windows lit and one gold star.
 * The subject stays inside the central 80 % so a maskable (circle) crop works.
 */
export function appIconSvg(): string {
  const sky = uid('rh-icon-sky');
  const lit = '#fff0b0';
  const litCore = '#fffbe2';
  const glow = '#ffe89a';
  const win = (x: number, y: number, w: number, h: number, r: number): string =>
    `<circle cx="${x + w / 2}" cy="${y + h / 2}" r="${Math.max(w, h) * 0.95}" fill="${glow}" opacity="0.13"/>` +
    `<rect x="${x - 7}" y="${y - 7}" width="${w + 14}" height="${h + 14}" rx="${r + 7}" fill="#fffbf0"/>` +
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${lit}"/>` +
    `<rect x="${x + w * 0.2}" y="${y + h * 0.2}" width="${w * 0.6}" height="${h * 0.6}" rx="${Math.min(r, w * 0.3)}" fill="${litCore}"/>` +
    `<rect x="${x + w / 2 - 3.5}" y="${y}" width="7" height="${h}" fill="#fffbf0"/>`;
  return (
    '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
    `<defs><linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1">` +
    '<stop offset="0" stop-color="#8c86dc"/><stop offset="0.5" stop-color="#c3a2e6"/><stop offset="0.86" stop-color="#ffc7ae"/><stop offset="1" stop-color="#ffd9a8"/>' +
    '</linearGradient></defs>' +
    `<rect width="512" height="512" fill="url(#${sky})"/>` +
    // small far stars
    '<circle cx="96" cy="92" r="6" fill="#fff6d8" opacity="0.9"/><circle cx="222" cy="56" r="4.500" fill="#fff6d8" opacity="0.8"/>' +
    '<circle cx="438" cy="210" r="5" fill="#fff6d8" opacity="0.8"/><circle cx="62" cy="216" r="4" fill="#fff6d8" opacity="0.7"/>' +
    '<circle cx="300" cy="100" r="3.500" fill="#fff6d8" opacity="0.7"/>' +
    // the gold star: lip, face, deeper right half, highlight
    `<circle cx="372" cy="128" r="74" fill="${glow}" opacity="0.16"/><circle cx="372" cy="128" r="52" fill="${glow}" opacity="0.2"/>` +
    `<path d="${starPath(372, 135, 40)}" fill="${C.goldDeep}" stroke="${C.goldDeep}" stroke-width="14" stroke-linejoin="round"/>` +
    `<path d="${starPath(372, 128, 40)}" fill="${C.gold}" stroke="${C.gold}" stroke-width="15" stroke-linejoin="round"/>` +
    `<ellipse cx="362" cy="114" rx="10.500" ry="6.500" fill="${C.goldSoft}" transform="rotate(-28 362 114)"/>` +
    // hills: far (cool mint), near (fresh green); nothing olive
    '<ellipse cx="120" cy="420" rx="300" ry="96" fill="#8fd0bd"/>' +
    '<ellipse cx="430" cy="436" rx="290" ry="92" fill="#9ad8b4"/>' +
    '<path d="M0 404Q256 352 512 404V512H0Z" fill="#a9dfa4"/>' +
    '<path d="M0 404Q256 352 512 404V420Q256 368 0 420Z" fill="#c4ecb4"/>' +
    // the road home: lilac with a pale kerb, running out of the bottom edge
    '<path d="M300 398C304 440 240 452 216 512H372C372 462 352 430 348 398Z" fill="#ebe5f6"/>' +
    '<path d="M307 398C312 442 252 456 230 512H358C358 462 342 430 341 398Z" fill="#bfb3e2"/>' +
    // ground shadow
    `<ellipse cx="262" cy="400" rx="168" ry="15" fill="${C.ink}" opacity="0.16"/>` +
    // main block
    '<rect x="204" y="254" width="188" height="146" rx="12" fill="#fff4df"/>' +
    '<rect x="204" y="382" width="188" height="18" fill="#f2dfc2"/>' +
    // gable roof: lip, face, highlight
    '<path d="M298 174L404 268H192Z" fill="#e58474" stroke="#e58474" stroke-width="26" stroke-linejoin="round"/>' +
    '<path d="M298 168L400 258H196Z" fill="#f4a391" stroke="#f4a391" stroke-width="26" stroke-linejoin="round"/>' +
    '<path d="M290 180L228 240H252Z" fill="#f9c0b1" stroke="#f9c0b1" stroke-width="11" stroke-linejoin="round"/>' +
    // living-room window and the front door
    win(312, 294, 56, 52, 12) +
    '<rect x="226" y="302" width="60" height="98" rx="30" fill="#fffbf0"/>' +
    '<path d="M234 400V334A22 22 0 0 1 278 334V400Z" fill="#ffcf6b"/>' +
    '<path d="M258 312A22 22 0 0 1 278 334V400H258Z" fill="#f0ae3c" opacity="0.55"/>' +
    '<circle cx="268" cy="362" r="5" fill="#fffbf0"/>' +
    // tower: wall, shade, lilac roof, gold ball
    '<rect x="112" y="212" width="108" height="188" rx="14" fill="#fff4df"/>' +
    '<path d="M186 212H206Q220 212 220 226V400H198Q204 300 186 212Z" fill="#f2dfc2"/>' +
    '<rect x="112" y="382" width="108" height="18" fill="#f2dfc2"/>' +
    '<rect x="122" y="232" width="12" height="138" rx="6" fill="#fffbf0"/>' +
    '<path d="M166 108L232 220H100Z" fill="#a685dc" stroke="#a685dc" stroke-width="24" stroke-linejoin="round"/>' +
    '<path d="M166 102L228 210H104Z" fill="#c2a3ee" stroke="#c2a3ee" stroke-width="24" stroke-linejoin="round"/>' +
    '<path d="M160 116L122 196H142Z" fill="#d9c4f6" stroke="#d9c4f6" stroke-width="11" stroke-linejoin="round"/>' +
    `<circle cx="166" cy="84" r="13" fill="${C.gold}"/><circle cx="162" cy="80" r="4.500" fill="${C.goldSoft}"/>` +
    win(140, 256, 52, 74, 26) +
    // bushes at the corners
    '<circle cx="104" cy="394" r="20" fill="#7fc9a0"/><circle cx="126" cy="400" r="15" fill="#93d6ac"/>' +
    '<circle cx="402" cy="396" r="19" fill="#7fc9b6"/><circle cx="382" cy="402" r="13" fill="#98dcc8"/>' +
    '</svg>'
  );
}

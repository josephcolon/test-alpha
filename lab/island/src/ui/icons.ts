/** Pictures for buttons and wish bubbles: chunky, flat, no outlines. 64 x 64. Add your own with addIcon(). */
const S = (inner: string): string => `<svg viewBox="0 0 64 64" aria-hidden="true">${inner}</svg>`;
const I = '#4a4060';
const ICONS: Record<string, string> = {
  scoop: S(`<path d="M10 24h26l4 22a6 6 0 0 1-6 7H18a8 8 0 0 1-8-7z" fill="#8fdcb4"/><path d="M38 30 54 14" stroke="#b9b3cc" stroke-width="7" stroke-linecap="round"/><path d="M13 24c2-9 8-12 12-10s8 2 10 10z" fill="var(--stuff,#f3cf8c)"/>`),
  tip: S(`<path d="M12 20 44 8l8 20-33 12z" fill="#ff8a7a"/><path d="M8 54c2-11 8-16 14-16s12 5 15 16z" fill="var(--stuff,#f3cf8c)"/><path d="M50 38v12m-6-6 6 7 6-7" stroke="${I}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity=".7"/>`),
  hammer: S(`<rect x="28" y="24" width="9" height="34" rx="4.500" fill="#dcae7c"/><path d="M14 10h28c8 0 11 5 12 10H40v6H14a4 4 0 0 1-4-4v-8a4 4 0 0 1 4-4z" fill="#a9a3c4"/>`),
  bolt: S(`<path d="M32 6 54 19v26L32 58 10 45V19z" fill="#b9b3cc"/><circle cx="32" cy="32" r="13" fill="#e9e6f3"/><path d="M24 32h16M32 24v16" stroke="#8d86a8" stroke-width="5" stroke-linecap="round"/>`),
  plank: S(`<rect x="6" y="22" width="52" height="20" rx="6" fill="#e0b583" transform="rotate(-18 32 32)"/><path d="m14 38 32-11M20 43l14-5" stroke="#c4925f" stroke-width="3" stroke-linecap="round"/>`),
  brush: S(`<path d="m56 8-26 26-6-6L48 6c4-4 11-1 8 2z" fill="#dcae7c"/><path d="M28 32c6 6 3 14-3 18-6 5-14 5-19 3 5-2 5-6 6-11 2-9 10-15 16-10z" fill="#ff8dbd"/>`),
  sparkle: S(`<path d="M32 6c3 16 8 21 24 26-16 5-21 10-24 26-3-16-8-21-24-26C24 27 29 22 32 6z" fill="#ffc94d"/><circle cx="52" cy="13" r="5" fill="#ff9fc4"/><circle cx="12" cy="52" r="4" fill="#8fd2f5"/>`),
  hat: S(`<path d="M18 40 22 14c1-6 19-6 20 0l4 26z" fill="#b99aee"/><ellipse cx="32" cy="42" rx="27" ry="8" fill="#a382e2"/><path d="M19 33h26l1 7c-8 4-20 4-28 0z" fill="#ffc94d"/>`),
  boat: S(`<path d="M8 38h48c-2 12-9 16-14 16H22c-6 0-12-5-14-16z" fill="#ff8a7a"/><path d="M31 6v28H13z" fill="#ffc94d"/><path d="M36 13v21h15z" fill="#fff6e4"/>`),
  flower: S(`<path d="M32 34v24" stroke="#6fbf74" stroke-width="6" stroke-linecap="round"/><g fill="#ff9fc4"><circle cx="32" cy="13" r="9"/><circle cx="20" cy="22" r="9"/><circle cx="44" cy="22" r="9"/><circle cx="25" cy="35" r="9"/><circle cx="39" cy="35" r="9"/></g><circle cx="32" cy="25" r="8" fill="#ffc94d"/>`),
  house: S(`<path d="M12 30h40v26H12z" fill="#ffe3c2"/><path d="M4 32 32 8l28 24z" fill="#ff8a7a" stroke="#ff8a7a" stroke-width="5" stroke-linejoin="round"/><rect x="25" y="38" width="14" height="18" rx="6" fill="#7cc8ee"/>`),
  lighthouse: S(`<path d="M22 56 26 22h12l4 34z" fill="#fff6e4"/><path d="m24.500 34 .9-8h13.200l.9 8zM22.600 52l.9-8h17l.9 8z" fill="#ff8a7a"/><rect x="25" y="12" width="14" height="11" rx="3" fill="#ffd86e"/><path d="M22 13c4-9 16-9 20 0z" fill="#ff8a7a"/><path d="M44 17 60 11v13zM20 17 4 11v13z" fill="#ffe9a8"/>`),
  lantern: S(`<path d="M22 16c0-12 20-12 20 0" stroke="#8a80a8" stroke-width="5" fill="none" stroke-linecap="round"/><rect x="16" y="16" width="32" height="38" rx="12" fill="#ffc76a"/><path d="M32 26c7 8 7 18 0 18s-7-10 0-18z" fill="#fff1c4"/>`),
  heart: S(`<path d="M32 55C6 38 6 22 14 14c8-7 16-1 18 5 2-6 10-12 18-5 8 8 8 24-18 41z" fill="#ff8dbd"/>`),
  ball: S(`<circle cx="32" cy="32" r="24" fill="#fff6e4"/><path d="M32 8c-13 9-13 39 0 48C5 55 2 14 32 8z" fill="#ff8a7a"/><path d="M32 8c13 9 13 39 0 48 27-1 30-42 0-48z" fill="#7cc8ee"/>`),
  moon: S(`<path d="M42 54A25 25 0 1 1 38 9c-14 11-12 36 4 45z" fill="#ffd86e"/><circle cx="50" cy="20" r="4" fill="#fff"/><circle cx="46" cy="36" r="3" fill="#fff"/>`),
  sun: S(`<circle cx="32" cy="32" r="14" fill="#ffc94d"/><g stroke="#ffc94d" stroke-width="6" stroke-linecap="round"><path d="M32 6v5M32 53v5M6 32h5M53 32h5M14 14l3 3M47 47l3 3M14 50l3-3M47 17l3-3"/></g>`),
  hand: S(`<path d="M24 30V13a5 5 0 0 1 10 0v13l14 4c6 2 7 5 6 11l-3 11c-1 5-4 7-9 7H30c-5 0-7-2-10-6L10 39c-2-6 4-9 8-5z" fill="#f8b88c"/>`),
  wash: S(`<path d="M32 6c12 16 18 24 18 33a18 18 0 0 1-36 0C14 30 20 22 32 6z" fill="#7cc8ee"/><path d="M23 38c0 6 4 9 8 10" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none"/>`),
  menu: S(`<g fill="${I}"><rect x="14" y="17" width="36" height="7" rx="3.500"/><rect x="14" y="29" width="36" height="7" rx="3.500"/><rect x="14" y="41" width="36" height="7" rx="3.500"/></g>`),
  play: S(`<path d="M20 13c0-5 5-6 8-4l24 18c4 3 4 7 0 10L28 55c-3 2-8 1-8-4z" fill="#fff"/>`),
  soundOn: S(`<path d="M10 25h10l13-12v38L20 39H10z" fill="${I}"/><path d="M41 23c5 5 5 13 0 18M48 16c9 9 9 23 0 32" stroke="${I}" stroke-width="5" fill="none" stroke-linecap="round"/>`),
  soundOff: S(`<path d="M10 25h10l13-12v38L20 39H10z" fill="${I}"/><path d="m43 26 13 13m0-13L43 39" stroke="${I}" stroke-width="5" stroke-linecap="round"/>`),
  jump: S(`<path d="M10 52c4-26 14-36 24-36 9 0 15 7 19 19" stroke="#ffb3cd" stroke-width="7" stroke-linecap="round" stroke-dasharray="1 13" fill="none"/><path d="m40 34 14 6 4-15" stroke="#ff8dbd" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none"/><ellipse cx="32" cy="56" rx="16" ry="5" fill="#8fdcb4"/>`),
  horn: S(`<path d="M10 26h12l20-12v36L22 38H10z" fill="#ffc94d" stroke="#ffc94d" stroke-width="5" stroke-linejoin="round"/><path d="M50 24c4 5 4 11 0 16" stroke="#ff8a7a" stroke-width="6" stroke-linecap="round" fill="none"/>`),
  ride: S(`<path d="M6 34h30v14H6z" fill="#ff8a7a"/><path d="M38 26h12l8 11v11H38z" fill="#ffc94d"/><path d="M42 30h7l4 7H42z" fill="#d9f2fb"/><circle cx="17" cy="50" r="7" fill="#5b5470"/><circle cx="47" cy="50" r="7" fill="#5b5470"/><circle cx="21" cy="20" r="11" fill="#fff" /><circle cx="21" cy="20" r="11" fill="#ffd9e8"/><path d="m21 1 4 10h-8z" fill="#ffc94d"/><circle cx="17" cy="20" r="2" fill="#4a4060"/><circle cx="25" cy="20" r="2" fill="#4a4060"/>`),
  off: S(`<path d="M4 34h24v14H4z" fill="#ff8a7a"/><circle cx="12" cy="50" r="6" fill="#5b5470"/><path d="M20 24c4-14 22-14 26 6" stroke="#ff8dbd" stroke-width="6" stroke-linecap="round" fill="none"/><path d="m36 26 11 10 8-13" stroke="#ff8dbd" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" fill="none"/><ellipse cx="47" cy="54" rx="12" ry="4" fill="#8fdcb4"/>`),
  fresh: S(`<path d="M50 32a18 18 0 1 1-6-13.500" stroke="${I}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M49 6v16H33z" fill="${I}"/>`),
};
export const icon = (name: string): string => ICONS[name] ?? ICONS.sparkle!;
/** A workshop, with what is made there in its doorway: `color` is that of its shutter. One picture says both where to go and what for. */
export function houseIcon(name: string, color: number): string {
  const id = `in:${name}:${color}`;
  if (!(id in ICONS)) {
    const c = '#' + color.toString(16).padStart(6, '0');
    ICONS[id] = S(`<path d="M7 24h50v32a4 4 0 0 1-4 4H11a4 4 0 0 1-4-4z" fill="#fff6e4"/><path d="M3 25 32 3l29 22z" fill="${c}" stroke="${c}" stroke-width="5" stroke-linejoin="round"/><path d="M13 28h38v32H13z" fill="#ffe3b0"/><path d="M13 28h38v5H13z" fill="${c}"/>${icon(name).replace('<svg ', '<svg x="15" y="31" width="34" height="29" ')}`);
  }
  return id;
}
export const hasIcon = (name: string): boolean => name in ICONS;
export function addIcon(name: string, inner: string): void { ICONS[name] = S(inner); }

/** The faces of those who live only here, for the card (see guide/faces.ts), and the pictures of its stories. */
import { addIcon, hasIcon } from '../../ui/icons.ts';

const eyes = (x: number, y: number): string => [32 - x, 32 + x].map((cx) => `<circle cx="${cx}" cy="${y}" r="4.4" fill="#4a4060"/><circle cx="${cx + 1.4}" cy="${y - 1.6}" r="1.5" fill="#fff"/>`).join('');

if (!hasIcon('face:goose')) addIcon('face:goose', `<circle cx="32" cy="32" r="26" fill="#fffdf6"/><path d="M27 6c2-6 8-6 10 0" stroke="#fffdf6" stroke-width="6" stroke-linecap="round" fill="none"/>${eyes(13, 26)}<path d="M19 36c5-8 21-8 26 0-2 12-24 12-26 0z" fill="#ffad4f"/><path d="M20 37c8 4 16 4 24 0" stroke="#e98c33" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="13" cy="39" r="4" fill="#ffc9d2"/><circle cx="51" cy="39" r="4" fill="#ffc9d2"/>`);

/** A puddle of colour with a splash over it: hooves and wheels go in here. */
for (const [name, css] of [['red', '#ff6b6b'], ['sun', '#ffd23a'], ['sky', '#4fb4f2']] as const) addIcon('puddle-' + name, `<ellipse cx="32" cy="46" rx="28" ry="13" fill="${css}"/><ellipse cx="24" cy="42" rx="9" ry="3" fill="#fff" fill-opacity=".6"/><g fill="${css}"><path d="M32 6c6 9 9 13 9 18a9 9 0 0 1-18 0c0-5 3-9 9-18z"/><circle cx="12" cy="24" r="5"/><circle cx="52" cy="24" r="5"/></g>`);
addIcon('mill', '<path d="M22 60l4-32h12l4 32z" fill="#fff1dc"/><path d="M24 28a8 8 0 0 1 16 0z" fill="#7cc3ea"/><rect x="28" y="47" width="8" height="13" rx="4" fill="#ffb95e"/><g stroke-width="8" stroke-linecap="round"><path d="M32 26 14 10" stroke="#ff8d7c"/><path d="M32 26 50 10" stroke="#ffd05e"/><path d="M32 26 50 42" stroke="#7fd6a8"/><path d="M32 26 14 42" stroke="#c3a6f5"/></g><circle cx="32" cy="26" r="5" fill="#fff"/>');
addIcon('blanket', '<path d="M5 20h54l-5 34H10z" fill="#ff9fb4"/><path d="M9 31h46M10 43h44" stroke="#fff6e4" stroke-width="5"/><path d="M22 20l-1 34M42 20l1 34" stroke="#fff6e4" stroke-width="5"/><path d="M9 55v5M19 55v5M29 55v5M39 55v5M49 55v5" stroke="#ff9fb4" stroke-width="4" stroke-linecap="round"/>');

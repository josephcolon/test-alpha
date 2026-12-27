/**
 * The faces of the friends, for "say hello" and "show the ...": the same colours as the animals
 * themselves (life/friends.ts, life/animals.ts), so that a child finds the one on the card at once.
 * dog and sheep are in words.ts. An isle with animals of its own adds theirs as 'face:<kind>'.
 */
import { addIcon, hasIcon } from '../ui/icons.ts';

/** Two eyes with a shine, a nose, and room for whatever else the animal has. */
const eyes = (x: number, y: number): string => [32 - x, 32 + x].map((cx) => `<circle cx="${cx}" cy="${y}" r="4.4" fill="#4a4060"/><circle cx="${cx + 1.4}" cy="${y - 1.6}" r="1.5" fill="#fff"/>`).join('');

addIcon('face:rabbit', `<g fill="#f6cfae"><ellipse cx="21" cy="16" rx="7.500" ry="16"/><ellipse cx="43" cy="16" rx="7.500" ry="16"/><circle cx="32" cy="41" r="21"/></g><g fill="#ffb8c8"><ellipse cx="21" cy="17" rx="3.500" ry="11"/><ellipse cx="43" cy="17" rx="3.500" ry="11"/></g><ellipse cx="32" cy="50" rx="11" ry="8" fill="#fff3e4"/>${eyes(9.5, 38)}<ellipse cx="32" cy="46" rx="4" ry="2.800" fill="#e88ba4"/>`);
addIcon('face:otter', `<g fill="#b98a6c"><circle cx="11" cy="18" r="7"/><circle cx="53" cy="18" r="7"/><ellipse cx="32" cy="33" rx="26" ry="23"/></g><ellipse cx="32" cy="43" rx="17" ry="11" fill="#f7e2c8"/>${eyes(11, 29)}<ellipse cx="32" cy="36" rx="6" ry="4" fill="#6b5160"/><path d="M8 40l12 2M8 48l12-2M56 40l-12 2M56 48l-12-2" stroke="#fff3e4" stroke-width="2.500" stroke-linecap="round"/>`);
addIcon('face:hedgehog', `<path d="M32 3l6 8 9-5 2 10 11 0-3 10 7 7-8 7 4 10H4l4-10-8-7 7-7-3-10h11l2-10 9 5z" fill="#a98573"/><ellipse cx="32" cy="41" rx="21" ry="19" fill="#f4d7b4"/>${eyes(9, 36)}<circle cx="32" cy="46" r="5" fill="#6b5160"/><circle cx="17" cy="47" r="4" fill="#ffb09e"/><circle cx="47" cy="47" r="4" fill="#ffb09e"/>`);
addIcon('face:puffin', `<circle cx="32" cy="32" r="27" fill="#5d5a86"/><ellipse cx="21" cy="33" rx="13" ry="15" fill="#fff"/><ellipse cx="43" cy="33" rx="13" ry="15" fill="#fff"/>${eyes(12, 28)}<path d="M23 35c0-9 18-9 18 0l-9 20z" fill="#ffa24f"/><path d="M25 43h14L32 57z" fill="#ff7f5e"/>`);
addIcon('face:cat', `<path d="M8 6l17 11H11zM56 6 39 17h14z" fill="#c7bce4" stroke="#c7bce4" stroke-width="6" stroke-linejoin="round"/><ellipse cx="32" cy="35" rx="25" ry="22" fill="#c7bce4"/><ellipse cx="32" cy="44" rx="12" ry="8" fill="#fff6e4"/>${eyes(11, 32)}<ellipse cx="32" cy="41" rx="3.600" ry="2.600" fill="#e88ba4"/><path d="M6 39l12 2M6 47l12-2M58 39l-12 2M58 47l-12-2" stroke="#fff6e4" stroke-width="2.500" stroke-linecap="round"/>`);
addIcon('face:mouse', `<g fill="#d9cbd6"><circle cx="13" cy="18" r="13"/><circle cx="51" cy="18" r="13"/><circle cx="32" cy="38" r="21"/></g><circle cx="13" cy="18" r="7.500" fill="#ffc3d0"/><circle cx="51" cy="18" r="7.500" fill="#ffc3d0"/>${eyes(9, 36)}<circle cx="32" cy="47" r="4" fill="#e88ba4"/>`);

/** The face of this kind of animal, or a heart when nobody has drawn it. */
export const faceOf = (kind: string): string => (hasIcon('face:' + kind) ? 'face:' + kind : 'heart');

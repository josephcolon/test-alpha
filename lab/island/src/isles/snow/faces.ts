/** The faces of those who live only in the snow, for the card (see guide/faces.ts), in their own colours (kinds.ts). */
import { addIcon, hasIcon } from '../../ui/icons.ts';

const eyes = (x: number, y: number): string => [32 - x, 32 + x].map((cx) => `<circle cx="${cx}" cy="${y}" r="4.4" fill="#4a4060"/><circle cx="${cx + 1.4}" cy="${y - 1.6}" r="1.5" fill="#fff"/>`).join('');
const FACES: Readonly<Record<string, string>> = {
  fox: `<path d="M6 5l20 11H10zM58 5 38 16h16z" fill="#f5a568" stroke="#f5a568" stroke-width="6" stroke-linejoin="round"/><path d="M12 11l7 5-6 2zM52 11l-7 5 6 2z" fill="#8a6a72"/><path d="M4 28C6 12 58 12 60 28c0 16-14 32-28 32S4 44 4 28z" fill="#f5a568"/><path d="M5 34c10-2 20 2 27 12 7-10 17-14 27-12-3 14-15 26-27 26S8 48 5 34z" fill="#fff4e6"/>${eyes(13, 30)}<ellipse cx="32" cy="48" rx="5" ry="4" fill="#6b5160"/>`,
  penguin: `<circle cx="32" cy="32" r="27" fill="#66719c"/><path d="M32 22c-6-9-22-4-22 12 0 14 11 22 22 22s22-8 22-22c0-16-16-21-22-12z" fill="#fff"/>${eyes(11, 32)}<path d="M24 38h16l-8 11z" fill="#ffad4f" stroke="#ffad4f" stroke-width="3" stroke-linejoin="round"/><circle cx="15" cy="42" r="4" fill="#ffc9d2"/><circle cx="49" cy="42" r="4" fill="#ffc9d2"/>`,
  bearcub: `<g fill="#f3e6de"><circle cx="13" cy="15" r="10"/><circle cx="51" cy="15" r="10"/></g><circle cx="13" cy="16" r="5" fill="#ffc9d2"/><circle cx="51" cy="16" r="5" fill="#ffc9d2"/><circle cx="32" cy="35" r="25" fill="#fdf6ee"/><circle cx="32" cy="35" r="25" fill="none" stroke="#ead9cf" stroke-width="2"/>${eyes(12, 31)}<ellipse cx="32" cy="45" rx="11" ry="8" fill="#f0e2da"/><ellipse cx="32" cy="42" rx="5" ry="3.600" fill="#6b5160"/>`,
  seal: `<circle cx="32" cy="34" r="26" fill="#b4bfdc"/><ellipse cx="24" cy="43" rx="10" ry="8" fill="#e9effb"/><ellipse cx="40" cy="43" rx="10" ry="8" fill="#e9effb"/>${eyes(13, 29)}<ellipse cx="32" cy="37" rx="5" ry="3.600" fill="#5b5470"/><path d="M12 44l-9-2M12 48l-8 3M52 44l9-2M52 48l8 3" stroke="#8f9bbd" stroke-width="2.500" stroke-linecap="round"/>`,
};
for (const [kind, svg] of Object.entries(FACES)) if (!hasIcon('face:' + kind)) addIcon('face:' + kind, svg);

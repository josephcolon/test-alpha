/** Everything about sand: scoop, plough, tip; the duck pond; castles; and the see-saw at the edge of the beach. */
import type { InstallToy } from '../island.ts';
import { installCastles } from './build/castle.ts';
import { installKick } from './build/kick.ts';
import { installPond } from './build/pond.ts';
import { installSeesaw } from './build/seesaw.ts';
import { installShovel } from './build/shovel.ts';
import { together } from './build/shared.ts';
export const installDig: InstallToy = together('dig', ['shovel', installShovel], ['pond', installPond], ['castles', installCastles], ['seesaw', installSeesaw], ['kick', installKick]);

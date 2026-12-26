/** All isles. A new one: its folder, its id in types.ts, one line here, one place on the picture map (app/map.ts). */
import { city } from './city/index.ts';
import { farm } from './farm/index.ts';
import { home } from './home/index.ts';
import { seaside } from './seaside/index.ts';
import { snow } from './snow/index.ts';
import type { IsleDef, IsleId } from './types.ts';

const DEFS: Record<IsleId, IsleDef> = { home, seaside, farm, snow, city };

export const isleOf = (id: IsleId): IsleDef => DEFS[id];

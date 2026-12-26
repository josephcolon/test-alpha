/** The craft projects, for the registry in ../index.ts. */
import type { ProjectDef } from '../types.ts';
import { weaving } from './weaving.ts';
import { jeweller } from './jeweller.ts';
import { fashionHouse } from './fashion.ts';
import { knitting } from './knitting.ts';

export const CRAFTS: readonly ProjectDef[] = [weaving, knitting, fashionHouse, jeweller];

/** Colour everywhere: puddles to step in, brushes, flowers that wake, seeds to sow. */
import type { InstallToy } from '../island.ts';
import { together } from './build/shared.ts';
import { installBrush } from './paint/brush.ts';
import { installSeeds } from './paint/seeds.ts';
export const installPaint: InstallToy = together('paint', ['brush', installBrush], ['seeds', installSeeds]);

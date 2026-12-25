/** The mended tractor and what it carries: style: the load, colour: its paint. */
import { lawnTractorSvg } from '../../activities/draw-tractor-shop';
import type { Made } from './contract';

export const made: readonly Made[] = [{ id: 'tractor-shop.tractor', svg: (p) => lawnTractorSvg(p.style, p.fabric.color) }];

/** The snow globe a friend gave after a tidy road: globe.snowman, globe.fir ... style: the little world in it. */
import { lawnGlobeSvg } from '../../activities/draw-snow-plough';
import type { Made } from './contract';

export const made: readonly Made[] = [{ id: 'globe.', svg: (p) => lawnGlobeSvg(p.style, p.fabric) }];

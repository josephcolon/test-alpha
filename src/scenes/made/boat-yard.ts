/** The mended boat, painted: style: the boat, fabric: its upper boards, trim colour: the lower ones. */
import { lawnBoatSvg } from '../../activities/draw-boat-yard';
import type { Made } from './contract';

export const made: readonly Made[] = [{ id: 'boat-yard.boat', svg: (p) => lawnBoatSvg(p.style, p.fabric, p.trim.color) }];

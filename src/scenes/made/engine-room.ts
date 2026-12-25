/** The tram that was woken up. style: the vehicle, fabric colour: its paint. */
import { lawnTramSvg } from '../../activities/draw-engine-room';
import type { Made } from './contract';

export const made: readonly Made[] = [{ id: 'engine-room.tram', svg: (p) => lawnTramSvg(p.style, p.fabric.color) }];

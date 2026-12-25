/** The railway line with its train: rail.puffer, rail.diesel ... style: "<engine>.<three pieces>.<wagons>". */
import { lawnRailSvg } from '../../activities/draw-track-builder';
import type { Made } from './contract';

export const made: readonly Made[] = [{ id: 'rail.', svg: (p) => lawnRailSvg(p.style, p.fabric, p.trim.color) }];

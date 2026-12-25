/** What was built at the building site: site.slide, site.bridge ... style: "<build>.<parts>". */
import { lawnBuildSvg } from '../../activities/draw-digger-site';
import type { Made } from './contract';

export const made: readonly Made[] = [{ id: 'site.', svg: (p) => lawnBuildSvg(p.style, p.fabric, p.trim.color) }];

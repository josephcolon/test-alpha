/** The little theatre: puppet-show.1 and .2 ('fox.crown'), and puppet-show.stage ('garden.star.2'). */
import { PUPPET_HATS, PUPPETS, SCENERIES, STAGE_SIGNS, theatreThingSvg } from '../../activities/draw-puppet-show';
import type { Made } from './contract';

const known = <T extends string>(items: ReadonlyArray<{ id: T }>, id: string | undefined): T | undefined => items.find((i) => i.id === id)?.id;

export const made: readonly Made[] = [
  {
    // The theatre is always saved last and stands for the show.
    id: 'puppet-show.stage',
    svg(p, all) {
      const [s, g, n] = p.style.split('.');
      const scenery = known(SCENERIES.items, s);
      const sign = known(STAGE_SIGNS.items, g);
      if (!scenery || !sign) return null;
      const puppets = [1, 2].slice(0, n === '1' ? 1 : 2).flatMap((i) => {
        const q = all.find((x) => x.id === `puppet-show.${i}`);
        const [k, h] = q?.style.split('.') ?? [];
        const kind = known(PUPPETS.items, k);
        return q && kind ? [{ kind, hat: known(PUPPET_HATS.items, h) ?? null, gown: q.fabric }] : [];
      });
      return theatreThingSvg(scenery, sign, p.fabric, puppets);
    },
  },
];

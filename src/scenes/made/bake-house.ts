/** The cake: bake-house.1 .. .4 (a tier each), and bake-house.table ('3.stars.berries'). */
import { cakeThingSvg, TIERS, TOPPINGS } from '../../activities/draw-bake-house';
import type { Made } from './contract';

export const made: readonly Made[] = [
  {
    // The table is always saved last and stands for the cake.
    id: 'bake-house.table',
    svg(p, all) {
      const [n, ...on] = p.style.split('.');
      const count = Math.min(4, Math.max(0, Number(n) || 0));
      const tiers = Array.from({ length: count }, (_, i) => all.find((q) => q.id === `bake-house.${i + 1}`)).flatMap((q) => {
        const style = TIERS.items.find((t) => t.id === q?.style)?.id;
        return q && style ? [{ style, icing: q.fabric }] : [];
      });
      const toppings = on.flatMap((t) => TOPPINGS.items.find((x) => x.id === t)?.id ?? []);
      return tiers.length ? cakeThingSvg({ tiers, toppings }, p.fabric) : null;
    },
  },
];

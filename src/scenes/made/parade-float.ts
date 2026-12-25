/** The float: .skirt ('daisy.rose'), .wheels ('star.bell.2'), .b1 .. .b6 (balloons), and .figure ('swan.4'). */
import { BLOOMS, FIGURES, FLOAT_HORNS, FLOAT_WHEELS, floatThingSvg } from '../../activities/draw-parade-float';
import type { Made } from './contract';

const known = <T extends string>(items: ReadonlyArray<{ id: T }>, id: string | undefined): T | undefined => items.find((i) => i.id === id)?.id;

export const made: readonly Made[] = [
  {
    // The figure is always saved last and stands for the float.
    id: 'parade-float.figure',
    svg(p, all) {
      const find = (part: string) => all.find((q) => q.id === `parade-float.${part}`);
      const [f, count] = p.style.split('.');
      const figure = known(FIGURES.items, f);
      const skirt = find('skirt');
      const wheels = find('wheels');
      if (!figure || !skirt || !wheels) return null;
      const [w, h, lamps] = wheels.style.split('.');
      const balloons = Array.from({ length: Math.min(6, Number(count) || 0) }, (_, i) => find(`b${i + 1}`)?.fabric.color).filter((c) => c !== undefined);
      return floatThingSvg({
        figure, body: p.fabric, skirt: skirt.fabric, blooms: skirt.style.split('.').flatMap((b) => known(BLOOMS.items, b) ?? []), wheel: known(FLOAT_WHEELS.items, w) ?? 'spokes', wheelColor: wheels.fabric.color,
        horn: known(FLOAT_HORNS.items, h) ?? 'trumpet', hornColor: wheels.fabric.accent, lamps: Math.min(3, Number(lamps) || 0), balloons, flags: [],
      });
    },
  },
];

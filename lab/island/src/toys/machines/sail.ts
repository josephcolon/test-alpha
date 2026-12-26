/** The boat that was built in the boat yard lies at the pier and can be sailed like the others. */
import { Mesh } from 'three';
import { projectOf } from '../../bench/index.ts';
import type { InstallToy } from '../../island.ts';
import { simplify } from '../../isles/home/simplify.ts';
import { toyMat } from '../../render/toy.ts';
import { geometryOf } from './ride.ts';

/** `which` is the boat of the scenery that changes its clothes: no drawing call more than before. */
export const installOwnBoat = (which: number): InstallToy => (is) => {
  const boat = is.scenery.boats[which], plain = boat?.root.children[0];
  let own: Mesh | null = null, made = 0;
  const wear = (choices: Record<string, unknown>): void => {
    const def = projectOf('boat-yard');
    if (!boat || !plain || !def?.show) return;
    try {
      const o = def.show(choices), s = simplify(o, 900, 3.3);
      o.traverse((m) => { if (m instanceof Mesh && !m.userData.shared) m.geometry.dispose(); });
      if (!s) return;
      const g = geometryOf(s);
      if (own) own.geometry.dispose();
      else {
        own = new Mesh(g, toyMat);
        own.receiveShadow = true;
        own.position.y = -0.42;
        boat.root.add(own);
      }
      own.geometry = g;
      plain.visible = false;
      made++;
    } catch (e) {
      console.error('no own boat', e);
    }
  };
  const last = is.made.last('boat');
  if (last) wear(last.choices);
  is.events.on('made', ({ thing }) => {
    if (thing.kind !== 'boat') return;
    wear(thing.choices);
    if (boat) is.fx.burst('star', boat.body.x, 1.6, boat.body.z, { n: 14, color: [0xffe28a, 0xffffff], size: 0.2, out: 2, up: 2.4, fall: 0.3, life: 1.2 });
  });
  return { id: 'own-boat', state: () => ({ made, own: own !== null, triangles: (own?.geometry.getIndex()?.count ?? 0) / 3 }) };
};

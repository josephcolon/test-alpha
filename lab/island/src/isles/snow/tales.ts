/**
 * Small stories of the snow isle that never run out: 2 to 4 steps from the big toys, with another friend,
 * place or colour each time. `make` picks what fits just now.
 */
import type { Who } from '../../core/types.ts';
import { faceOf } from '../../guide/faces.ts';
import { anyone, grew } from '../../guide/parts.ts';
import { commonTales, hopWith, showTo } from '../../guide/tales.ts';
import type { AdventureSpec, StepSpec } from '../../guide/types.ts';
import type { Island } from '../../island.ts';
import type { Friend } from '../../life/friends.ts';
import { SOFT } from './hub.ts';
import { PLACES } from './land.ts';
import type { Parts, Point } from './parts.ts';
import { JUMPS, RX, RZ, along } from './track.ts';

/** Where a snowman may stand. */
const SPOTS: readonly Point[] = [{ x: -11, z: 4.4 }, { x: -17.5, z: 2.6 }, { x: -4, z: 5 }, { x: 2.6, z: 5.6 }, { x: -20, z: 8 }];
const HIDES = [PLACES.shop, PLACES.cabin, PLACES.igloo, PLACES.hut, PLACES.field].map((p) => ({ x: p.x, z: p.z + 4 }));

export function tales(is: Island, P: Parts): void {
  const A = is.adventures, { rng, folk } = is, { hub } = P;
  const tale = (id: string, make: (f: Friend) => Omit<AdventureSpec, 'id' | 'friend'> | null): void => A.endless(id, () => {
    const f = anyone(is), s = f && make(f);
    return s && { id, friend: () => f, ...s };
  });

  // ---- Over a heap of snow ----
  const S = hub.sled!;
  let high = 0, hill = 0;
  const heaped = grew(is, () => high);
  const heap: StepSpec = {
    ...heaped, picture: 'jumpheap', action: 'jumpheap', caption: 'heap up snow',
    target: (_w, o) => {
      const x = along(RX, JUMPS[hill]!), z = along(RZ, JUMPS[hill]!);
      folk.to(o, x, z, 2.6);
      folk.face(o, x, z);
      o.then = (v) => { for (let k = 0; k < 3; k++) is.tasks.after(k * 0.5, () => { S.heapUp(hill, v); high++; }); folk.stay(v, 2); };
    },
    help: (w) => { S.heapUp(hill, w); high++; },
  };
  tale('jump', () => {
    const low = S.levels.findIndex((v) => v < 3);
    if (low < 0) return { steps: [P.hopOn, P.flyUp, P.slideDown] };
    hill = low;
    return { steps: [heap, P.hopOn, P.flyUp, P.slideDown] };
  });

  // ---- A snowman somewhere else, in another colour ----
  let at = SPOTS[1]!, hex: number = SOFT[0], n = 0;
  const spot = (): Point => at, pal = [P.ball('roll a snowball', spot), P.ball('one more ball', spot), P.dress('dress the snowman', spot), P.dye(() => hex, spot)];
  tale('pal', () => {
    n++;
    at = SPOTS[n % SPOTS.length]!;
    hex = SOFT[n % SOFT.length]!;
    // A tall one, a bright one, a well-dressed one.
    return { steps: n % 3 === 0 ? [pal[0]!, pal[1]!, pal[3]!] : n % 3 === 1 ? pal : [pal[0]!, pal[2]!, pal[3]!] };
  });

  // ---- On the lake ----
  tale('catch', (f) => ({ steps: [P.fish, showTo(is, f)] }));
  tale('ice', (f) => ({ steps: [P.draw, P.stone, hopWith(is, f)] }));
  A.endless('seal', () => { const s = hub.hole!.seal; return s.on ? null : { id: 'seal', friend: () => s, steps: [P.seal, P.fish] }; });

  // ---- Ice for the arch over the run ----
  A.endless('arch', () => (hub.works!.open && !hub.works!.allDone ? { id: 'arch', friend: () => folk.by('bearcub'), steps: [P.cut, P.build] } : null));

  // ---- Light for somebody, warmth for everybody ----
  let who: Friend | null = null;
  const lamps = [P.takeLamps, P.setLamps(() => who ?? folk.by('mouse'))];
  tale('lamps', (f) => { if (!hub.lanterns!.open || f.swim !== null) return null; who = f; return { steps: [...lamps, hopWith(is, f)] }; });
  tale('warm', (f) => ({ steps: [P.bath, hopWith(is, f)] }));
  tale('whirl', (f) => (hub.carousel!.open ? { steps: [P.whirl, hopWith(is, f)] } : null));
  /** Only when it is evening anyway. */
  A.endless('ribbons', () => (is.day.night > 0.6 ? { id: 'ribbons', friend: () => folk.by('fox'), steps: [P.ribbon] } : null));

  // ---- With the machine to somebody ----
  const drives = (w: Who): boolean => P.drives(w);
  tale('visit', (f) => {
    if (!P.cat?.on || f.swim !== null || P.either(drives)) return null;
    return { steps: [P.climbOn, { ...P.driveTo(() => f, `drive to ${f.kind === 'bearcub' ? 'bear' : f.kind}`), picture: faceOf(f.kind) }] };
  });

  commonTales(is, [
    { door: 'cabin', project: 'knitting', picture: 'bn:knitcap', action: 'bn:needles', caption: 'knit something warm' },
    { door: 'shop', project: 'snow-machine', picture: 'snowcat', caption: 'build a machine' },
    { door: 'shop', project: 'truck-garage', picture: 'truck', caption: 'build your truck' },
  ], HIDES);
}

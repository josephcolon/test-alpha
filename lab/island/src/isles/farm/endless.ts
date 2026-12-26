/**
 * Wishes that never run out. Each is made from what the big toys can do just now, with another
 * animal, crop or colour every time, and a kind that was asked a moment ago waits.
 */
import type { Island } from '../../island.ts';
import type { Ask } from '../../life/asks.ts';
import { idleFriend, thanks } from '../../life/asks.ts';
import type { Friend } from '../../life/friends.ts';
import { addIcon } from '../../ui/icons.ts';
import { CROPS } from './cropmodels.ts';
import type { FarmDeed } from './hub.ts';
import type { Good } from './goods.ts';
import { journey, sheepRide } from './stages.ts';
import { RED, SKY, SUN, type Steps } from './steps.ts';

/** Pictures of sheep, yarn and sacks in the three plain colours. */
const PLAIN = [['red', RED, '#ff6b6b'], ['sun', SUN, '#ffd23a'], ['sky', SKY, '#4fb4f2']] as const;
for (const [name, , css] of PLAIN) {
  addIcon('sheep-' + name, `<g fill="${css}"><circle cx="20" cy="30" r="11"/><circle cx="32" cy="24" r="12"/><circle cx="44" cy="30" r="11"/><circle cx="26" cy="40" r="11"/><circle cx="40" cy="40" r="11"/></g><path d="M22 48v9M42 48v9" stroke="#8a7484" stroke-width="5" stroke-linecap="round"/><ellipse cx="32" cy="34" rx="9" ry="10" fill="#f3d2bf"/><circle cx="29" cy="33" r="2" fill="#4a4060"/><circle cx="35" cy="33" r="2" fill="#4a4060"/>`);
  addIcon('yarn-' + name, `<circle cx="31" cy="34" r="24" fill="${css}"/><path d="M12 24c14 2 28 12 34 26M22 13c14 5 26 16 30 28M9 38c10 0 20 7 26 18" stroke="#fff" stroke-opacity=".6" stroke-width="4" fill="none" stroke-linecap="round"/>`);
}

export function endless(is: Island, S: Steps): void {
  const { farm } = S, { grow, rng } = is;
  /** Done when so many such things have happened since it was asked. */
  const deed = (f: Friend, icon: string, what: FarmDeed, n: number, fits: (e: { kind: string; hex: number }) => boolean, goal: Ask['goal'], help: Ask['help']): Ask => {
    let left = n;
    const off = is.events.on('farm', (e) => { if (e.what === what && fits(e)) left--; });
    return { icon, by: f, at: is.folk.over(f), done: () => left <= 0, goal, help, grant: (again) => { off(); thanks(is, f)(again); } };
  };
  const by = (make: (f: Friend) => Ask | null) => (): Ask | null => { const f = idleFriend(is); return f && make(f); };
  const MEAL: Partial<Record<string, readonly Good[]>> = { pig: ['pumpkin', 'corn', 'carrot', 'pie'], cow: ['wheat', 'corn', 'hay'], rabbit: ['carrot', 'pie', 'apple'], goose: ['wheat', 'sunflower', 'corn'], dog: ['pie'], hedgehog: ['apple', 'sunflower'] };

  grow.endless({ id: 'meal', make: by((f) => {
    const menu = MEAL[f.kind];
    if (!menu) return null;
    const k = rng.pick([...menu]);
    return deed(f, `${k}|heart`, 'fed', k === 'pie' || k === 'hay' ? 1 : 2, (e) => e.kind === f.kind, (w, o) => S.give(w, o, [k], f.kind), S.gift(k, f.kind));
  }) });
  grow.endless({ id: 'dyesheep', make: by((f) => {
    const [name, hex] = rng.pick([...PLAIN]);
    return farm.flock.all.some((s) => s.hex === hex) ? null : deed(f, 'sheep|sheep-' + name, 'dyed', 1, (e) => e.hex === hex, (w, o) => S.dye(w, o, hex), () => { const s = farm.flock.nearest(f.x, f.z); if (s) farm.flock.dye(s, hex, null); });
  }) });
  grow.endless({ id: 'yarnof', make: by((f) => {
    if (!farm.line) return null;
    const [name, hex] = rng.pick([...PLAIN]);
    return deed(f, `yarn-${name}|flags`, 'hung', 1, (e) => e.hex === hex, (w, o) => S.give(w, o, ['yarn'], 'line', hex), S.gift('yarn', 'line', hex));
  }) });
  grow.endless({ id: 'harvest', make: by((f) => {
    const kind = rng.pick([...CROPS]);
    return deed(f, `${kind}|lift`, 'picked', 3, (e) => e.kind === kind, (w, o) => S.growOne(w, o, kind), () => { const C = farm.crops, i = C.find(f.x, f.z, (n) => CROPS[C.kind[n]!] === kind); if (i >= 0) C.pick(i, null); else C.sow(f.x, f.z, 30, CROPS.indexOf(kind), 0, null); });
  }) });
  grow.endless({ id: 'sacks', make: by((f) => {
    const kind = rng.pick(['wheat', 'corn', 'sunflower', 'pumpkin'] as const);
    return deed(f, `${kind}|sack`, 'ground', 1, (e) => e.kind === kind, (w, o) => { if (farm.mills.water.jobs.some((j) => j.kind === kind)) S.wait(o, farm.mills.water.x, farm.mills.water.z); else S.give(w, o, [kind], 'watermill'); }, S.gift(kind, 'watermill'));
  }) });
  grow.endless({ id: 'bake', make: by((f) => {
    const kind = rng.pick(farm.orchard ? (['apple', 'pumpkin', 'carrot'] as const) : (['pumpkin', 'carrot'] as const));
    return deed(f, `${kind}|pie`, 'baked', 1, () => true, (w, o) => { if (farm.mills.baking) S.wait(o, farm.mills.kitchen.x, farm.mills.kitchen.z); else S.give(w, o, [kind], 'kitchen'); }, S.gift(kind, 'kitchen'));
  }) });
  grow.endless({ id: 'tumble', make: by((f) => {
    const H = farm.hay;
    return deed(f, 'haystack|jump', 'tumbled', 1, () => true, (w, o) => {
      if (H.pile.length < 3) { S.give(w, o, ['hay'], 'haystack'); return; }
      is.folk.to(o, H.x, H.z, 2.4);
      is.folk.face(o, H.x, H.z);
      o.then = (v) => { is.heroes[v].jolt(2); H.tumble(); };
    }, () => { if (H.pile.length > 1) H.tumble(); else S.gift('hay', 'haystack')('truck'); });
  }) });
  grow.endless({ id: 'journey', make: by((f) => (f.stay || f.swim !== null ? null : journey(is, S, f))) });
  grow.endless({ id: 'sheeptrip', make: by((f) => sheepRide(is, S, f)) });
  grow.endless({ id: 'feastagain', make: by((f) => {
    const T = farm.table, menu = ['apple', 'corn', 'pumpkin', 'carrot', 'wheat', 'sunflower'] as const;
    if (!T) return null;
    const from = rng.int(0, 5);
    return deed(f, 'pie|table', 'served', 3, () => true, (w, o) => S.give(w, o, [menu.find((k) => S.has(w, [k])) ?? menu[(from + T.dishes.length) % 6]!], 'table'), (w) => S.gift(menu[(from + T.dishes.length) % 6]!, 'table')(w));
  }) });
}

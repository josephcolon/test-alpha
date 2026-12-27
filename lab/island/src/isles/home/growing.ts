/**
 * From a seed to a present, as five steps (four with the seeds in hand) that a picture can say: fetch the seeds, plant them, make it
 * rain, pick it, give it. Whatever is there already is ticked and skipped.
 */
import { WHO, other, type Who } from '../../core/types.ts';
import { each } from '../../guide/steps.ts';
import type { StepSpec } from '../../guide/types.ts';
import type { Island } from '../../island.ts';
import type { Friend } from '../../life/friends.ts';
import type { Goal } from '../../life/wishes.ts';
import { gardenOf } from './garden.ts';
import { handsOf } from './hands.ts';
import type { PlantId } from './plants.ts';

/** Where it is wanted: a place of hands.ts, how near one stands, and how many have been given there so far. */
export interface Taker { id: string; x: number; y: number; z: number; stop: number }

/** A friend as the one who gets it. */
export const forFriend = (f: () => Friend) => (): Taker => { const a = f(); return { id: 'friend:' + a.kind, x: a.x, y: a.y + a.look.tall, z: a.z, stop: 2.4 }; };

/** Counts what this friend has been given of one kind. */
export function givenTo(is: Island, kind: PlantId, friend: string): () => number {
  let n = 0;
  is.events.on('given', (e) => { if (e.kind === kind && e.to.kind === friend) n++; });
  return () => n;
}

/** `got` counts them. `give` is what is said while it is carried there. */
export function growing(is: Island, kind: PlantId, name: string, to: () => Taker, got: () => number, give: { picture: string; caption: string }, held = false): StepSpec[] {
  const { folk } = is, garden = (): ReturnType<typeof gardenOf> => gardenOf(is), hands = (): ReturnType<typeof handsOf> => handsOf(is);
  const fits = (k: PlantId): boolean => k === kind, ripe = (w: Who): ReturnType<ReturnType<typeof garden>['ripeOne']> => garden().ripeOne(fits, w);
  /** The plant that is nearest to being ripe: rain on one after the other, not a little on each. */
  const young = (): { x: number; z: number; g: number } | null => {
    const { list } = garden();
    let best: { x: number; z: number; g: number } | null = null;
    for (let i = 0; i < list.length; i++) { const p = list[i]!; if (p.k === kind && p.g < 3 && (!best || p.g > best.g)) best = p; }
    return best;
  };
  const has = (w: Who): boolean => hands().carries(w, kind), anyRipe = (): boolean => !!ripe('truck') || !!ripe('unicorn'), anyHas = (): boolean => has('truck') || has('unicorn');
  const sowing = (): boolean => { for (let i = 0; i < 2; i++) if (garden().seeds(WHO[i]!) === kind && is.party.steered(WHO[i]!)) return true; return false; };
  let had = 0;
  const given = (): boolean => got() > had;
  /** Wherever it is on its way, this is what this hero can do about it now. */
  const target = (w: Who, o: Goal): void => {
    const G = garden(), r = ripe(w), y = young();
    if (has(w)) {
      const t = to();
      folk.to(o, t.x, t.z, t.stop, t.y);
      if (t.id.startsWith('friend') || t.id.startsWith('pet')) folk.face(o, t.x, t.z);
      o.then = (v) => { hands().giveTo(v, t.id); };
    } else if (r) {
      folk.to(o, r.x, r.z, 1.7);
      folk.face(o, r.x, r.z);
      o.then = (v) => { const p = ripe(v); if (p) G.pick(p, v); };
    } else if (G.seeds(w) === kind) {
      const s = G.soil(w);
      folk.to(o, s.x, s.z, w === 'truck' ? 2.2 : 1.4);
      folk.face(o, s.x, s.z);
      o.then = (v) => G.sow(v, G.soil(v));
    } else if (y && (G.cloudWith(w) || G.cloudWith(other(w)))) {
      // The cloud floats a little ahead of its hero: this far from the plant, looking at it, it rains. The button turns to it and waits.
      folk.to(o, y.x, y.z, 1.7);
      folk.face(o, y.x, y.z);
      // The other one has the cloud: a cheer, and not another seed.
      if (!G.cloudWith(w)) o.then = folk.sign('hello', (v) => { is.heroes[v].cheer(); });
      else o.then = (v) => { is.heroes[v].face(y.x, y.z, 1); folk.stay(v, 4); };
    } else if (y) {
      folk.to(o, G.cloudAt.x, G.cloudAt.z, 2.2, 3);
      o.then = (v) => { if (!G.cloudWith(v)) G.call(v); };
    } else {
      folk.to(o, G.cart.x, G.cart.z, 2.6);
      o.then = (v) => G.take(v, kind);
    }
  };
  const seeded = each(is, (w) => garden().seeds(w) === kind), plant = 'p:' + kind;
  const sow = (w: Who): void => { const G = garden(); if (G.seeds(w) !== kind) G.take(w, kind); G.sow(w, G.soil(w)); };
  const steps: StepSpec[] = [
    { picture: 'seeds', action: 'seeds', caption: 'fetch some seeds', target, begin: () => { had = got(); }, done: () => seeded() || !!young() || anyRipe() || anyHas() },
    { picture: plant, action: 'seeds', caption: 'plant the seeds', target, done: () => anyRipe() || anyHas() || (!!young() && !sowing()), help: sow },
    { picture: 'raincloud', action: (w) => (garden().cloudWith(w) ? 'water' : 'raincloud'), caption: 'make it rain', target, onward: true, done: () => anyRipe() || anyHas(), help: () => garden().grow() },
    { picture: plant, action: plant, caption: 'pick the ' + name, target, done: () => given() || anyHas(), help: () => garden().grow() },
    { picture: give.picture, action: plant, caption: give.caption, target, done: given, help: () => garden().grow() },
  ];
  if (!held) return steps;
  // A short story: the seeds are in their hands already.
  steps.shift();
  steps[0]!.begin = () => {
    had = got();
    if (!young() && !anyRipe() && !anyHas()) for (const w of WHO) if (is.party.steered(w)) garden().take(w, kind);
  };
  return steps;
}

/**
 * Who lives here and what they do all day. The cow goes for hay and drinks at the ford, the pig
 * looks for a wet hollow and wallows in it, the dog fetches sheep that strayed, the goose swims with
 * the ducks, the rabbit nibbles at the carrots, the hedgehog admires the line. Everybody has a
 * favourite food; whoever hands it over gets a dance.
 */
import { WHO } from '../../core/types.ts';
import type { InstallToy, Island } from '../../island.ts';
import type { Friend, Kind } from '../../life/friends.ts';
import { addIcon } from '../../ui/icons.ts';
import './beasts.ts';
import type { Good } from './goods.ts';
import { farmOf, type Taker } from './hub.ts';
import { PLACES, riverX } from './land.ts';

for (const name of ['feedpig', 'face:pig']) addIcon(name, '<circle cx="32" cy="34" r="24" fill="#ffb9c4"/><path d="M8 12c10 0 16 4 18 10L12 28zM56 12c-10 0-16 4-18 10l14 6z" fill="#f596aa"/><ellipse cx="32" cy="42" rx="12" ry="9" fill="#f596aa"/><circle cx="28" cy="42" r="2.500" fill="#c9677f"/><circle cx="36" cy="42" r="2.500" fill="#c9677f"/><circle cx="21" cy="29" r="3.500" fill="#4a4060"/><circle cx="43" cy="29" r="3.500" fill="#4a4060"/>');
for (const name of ['feedcow', 'face:cow']) addIcon(name, '<circle cx="32" cy="28" r="22" fill="#fffaf2"/><path d="M36 9c12 2 18 12 17 22-10 2-18-8-17-22z" fill="#c99a7c"/><ellipse cx="32" cy="44" rx="20" ry="13" fill="#ffb9c4"/><circle cx="26" cy="44" r="3" fill="#f596aa"/><circle cx="38" cy="44" r="3" fill="#f596aa"/><circle cx="23" cy="26" r="3.500" fill="#4a4060"/><circle cx="41" cy="26" r="3.500" fill="#4a4060"/><path d="M11 13 4 6M53 13l7-7" stroke="#f0dcc0" stroke-width="6" stroke-linecap="round"/>');
addIcon('muddy', '<path d="M2 46c8-10 52-10 60 0-4 14-56 14-60 0z" fill="#a57f63"/><path d="M14 44c8-4 28-4 36 0" stroke="#c9a184" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="32" cy="26" r="15" fill="#ffb9c4"/><ellipse cx="32" cy="31" rx="7" ry="5" fill="#f596aa"/><circle cx="26" cy="23" r="2.500" fill="#4a4060"/><circle cx="38" cy="23" r="2.500" fill="#4a4060"/><circle cx="12" cy="34" r="4" fill="#a57f63"/><circle cx="54" cy="32" r="3" fill="#a57f63"/>');

const EATS: Partial<Record<Kind, { icon: string; food: readonly Good[] }>> = {
  pig: { icon: 'feedpig', food: ['carrot', 'pumpkin', 'corn', 'apple', 'pie'] },
  cow: { icon: 'feedcow', food: ['hay', 'wheat', 'corn', 'apple'] },
  rabbit: { icon: 'carrot', food: ['carrot', 'apple', 'pie'] },
  goose: { icon: 'wheat', food: ['wheat', 'corn', 'sunflower'] },
  dog: { icon: 'pie', food: ['pie'] },
  hedgehog: { icon: 'apple', food: ['apple', 'pie', 'sunflower'] },
};
const at = { x: 0, z: 0 };

class Resident {
  private wait: number; private readonly mark: Taker | null = null; wallow = 0; meals = 0;
  constructor(private readonly is: Island, readonly f: Friend) {
    this.wait = is.rng.range(6, 16);
    const eats = EATS[f.kind];
    if (!eats) return;
    this.mark = {
      id: f.kind, x: f.x, z: f.z, reach: 3.4, icon: eats.icon,
      wants: (c) => !f.on && eats.food.includes(c.kind),
      mouth: (p) => { p.x = f.x + Math.sin(f.heading) * 0.5; p.y = f.y + f.look.neck + 0.2; p.z = f.z + Math.cos(f.heading) * 0.5; },
      take: (c, w) => {
        const farm = farmOf(is), hex = farm.goods.colour(c);
        farm.goods.gone(c);
        this.meals++;
        f.joy(3);
        is.sound.play('pop', { x: f.x, z: f.z, pitch: 0.7 });
        // Crumbs in the colour of the meal, and hearts.
        for (let i = 0; i < 3; i++) is.tasks.after(i * 0.24, () => is.fx.burst('drop', f.x, f.y + f.look.neck + 0.2, f.z, { n: 5, color: hex, size: 0.13, out: 1.1, up: 1.4, fall: 0.8, life: 0.6 }));
        is.fx.burst('heart', f.x, f.y + f.look.tall, f.z, { n: 5, color: 0xff9fc4, size: 0.2, up: 1.6, out: 0.8, fall: 0.05, life: 1.2 });
        is.events.emit('farm', { what: 'fed', kind: f.kind, who: w, hex: c.hex, x: f.x, z: f.z });
      },
    };
    farmOf(is).takers.push(this.mark);
  }

  update(dt: number): void {
    const { is, f } = this;
    if (this.mark) { this.mark.x = f.x; this.mark.z = f.z; }
    if (this.wallow > 0) { this.roll(dt); return; }
    if (f.on || f.going || f.stay || f.swim !== null || is.day.night > 0.5) return;
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = is.rng.range(9, 20);
    // Nobody walks off while a child stands beside them.
    for (let k = 0; k < 2; k++) { const h = is.heroes[WHO[k]!]; if (Math.hypot(h.pos.x - f.x, h.pos.z - f.z) < 7) return; }
    this.habit();
  }

  private habit(): void {
    const { is, f } = this, farm = farmOf(is), back = (): void => { is.tasks.after(3, () => { if (!f.on && !f.going) f.goTo(f.homeX, f.homeZ); }); };
    if (f.kind === 'cow') {
      const hay = farm.goods.nearest(f.x, f.z, 9, (c) => c.kind === 'hay' || c.kind === 'wheat');
      if (hay) { f.goTo(hay.body.x + 1, hay.body.z + 0.6, () => { f.say(0.9); is.fx.burst('petal', hay.body.x, hay.body.y + 0.4, hay.body.z, { n: 6, color: 0xf3d27a, size: 0.13, out: 1, up: 1, fall: 0.3, life: 0.8 }); back(); }); return; }
      const z = f.homeZ;
      f.goTo(riverX(z) + (f.homeX > riverX(z) ? 3.4 : -3.4), z, () => { is.ripples.poke(riverX(z), z, 0.05, 1.4); f.hop(1); f.say(0.8); back(); });
    } else if (f.kind === 'pig') this.toMud();
    else if (f.kind === 'dog') {
      const s = farm.flock.nearest(f.x, f.z, (q) => q.wagon < 0 && Math.hypot(q.x - PLACES.meadow.x, q.z - PLACES.meadow.z) > 14);
      if (s) f.goTo(s.x + 1.6, s.z + 0.6, () => { f.say(1.4); f.hop(2); s.tx = PLACES.meadow.x; s.tz = PLACES.meadow.z; s.wait = 0; back(); });
    } else if (f.kind === 'goose') {
      const D = farm.ducks;
      if (Math.hypot(D.x - f.x, D.z - f.z) < 14) f.goTo(riverX(f.homeZ) - 3, f.homeZ, () => { f.say(1.2); is.sound.play('quack', { x: D.x, z: D.z, gain: 0.6 }); back(); });
    } else if (f.kind === 'rabbit') {
      const i = farm.crops.find(f.x, f.z, (k) => farm.crops.ripe(k, 'carrot'), 18);
      if (i >= 0) f.goTo(farm.crops.x(i) + 0.9, farm.crops.z(i), () => { f.joy(1); farm.crops.rustle(i); back(); });
    } else if (f.kind === 'hedgehog' && farm.line) f.goTo(farm.line.x + is.rng.range(-2, 2), farm.line.z + 1.6, () => { f.hop(1); back(); });
  }

  /** Any wet hollow of the soft field will do: a dug one by the creek, or one that was rained full. */
  toMud(): boolean {
    const { is, f } = this;
    if (f.on || !this.mudHole()) return false;
    const x = at.x, z = at.z;
    f.goTo(x, z, () => {
      if (Math.hypot(f.x - x, f.z - z) > 2.6) return;
      f.x = x;
      f.z = z;
      f.swim = 0.32;
      f.spot.on = false;
      this.wallow = 9;
      f.joy(2);
      is.events.emit('farm', { what: 'washed', kind: 'pig', who: null, hex: 0, x, z });
    });
    return true;
  }
  private mudHole(): boolean {
    const { sand } = this.is;
    let deep = 0.16;
    for (let i = 0; i < 40; i++) {
      const x = this.is.rng.range(-29, -4.5), z = this.is.rng.range(3, 14.5), w = sand.sample(sand.w, x, z);
      if (w > deep && sand.sample(sand.loose, x, z) > 0.4) { deep = w; at.x = x; at.z = z; }
    }
    return deep > 0.16;
  }
  private roll(dt: number): void {
    const { is, f } = this, was = this.wallow;
    this.wallow -= dt;
    if (((was * 2) | 0) !== ((this.wallow * 2) | 0)) {
      is.ripples.poke(f.x, f.z, 0.06, 0.9);
      is.fx.burst('drop', f.x, f.y + 0.6, f.z, { n: 5, color: [0xa57f63, 0xc9a184], size: 0.2, out: 1.6, up: 2.2, fall: 0.8, life: 0.7 });
      if (((this.wallow * 2) | 0) % 4 === 0) { is.sound.play('squelch', { x: f.x, z: f.z }); f.say(1.1); }
    }
    if (this.wallow > 0) return;
    f.swim = null;
    is.ground.nearestOpen(f.homeX, f.homeZ, 0.8, at);
    f.goTo(at.x, at.z, () => { f.hop(2); is.fx.burst('drop', f.x, f.y + 0.9, f.z, { n: 14, color: 0xa57f63, size: 0.18, out: 2.6, up: 1.8, fall: 0.8, life: 0.7 }); });
  }
}

const homes = new WeakMap<Island, Resident[]>();
/** A friend moves in, with its habits and its favourite food. */
export function settle(is: Island, kind: Kind, x: number, z: number, heading = 0): Friend {
  const f = is.folk.add(kind, x, z, heading);
  homes.get(is)!.push(new Resident(is, f));
  return f;
}
export const residentOf = (is: Island, f: Friend): Resident => homes.get(is)!.find((r) => r.f === f)!;

export const installResidents: InstallToy = (is) => {
  const all: Resident[] = [];
  homes.set(is, all);
  settle(is, 'goose', 6.6, 1.6, 0.4);
  settle(is, 'dog', 21.6, 1.4, 0.6);
  settle(is, 'cow', 13.2, 5.2, -0.4);
  settle(is, 'pig', -8.4, 2.4, 0.4);
  return { id: 'residents', update: (dt) => { for (let i = 0; i < all.length; i++) all[i]!.update(dt); }, state: () => ({ meals: all.map((r) => [r.f.kind, r.meals]), wallows: all.some((r) => r.wallow > 0) }) };
};

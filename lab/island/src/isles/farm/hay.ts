/**
 * The hay yard. Bales go up one on the other, three, two, one. Run into the pile and it tumbles all
 * over the place, and now and then a chick has been asleep in it.
 */
import type { Who } from '../../core/types.ts';
import type { InstallToy, Island } from '../../island.ts';
import { WHO } from '../../core/types.ts';
import { aboard } from '../../toys/build/shared.ts';
import { addIcon } from '../../ui/icons.ts';
import type { Cargo } from './goods.ts';
import { farmOf } from './hub.ts';
import { PLACES } from './land.ts';

addIcon('hay', '<rect x="8" y="16" width="48" height="34" rx="14" fill="#f3d27a"/><path d="M22 16v34M42 16v34" stroke="#d9ad55" stroke-width="5"/><path d="M10 26h8M46 38h9M27 30h9" stroke="#dfb65f" stroke-width="4" stroke-linecap="round"/>');
addIcon('haystack', '<g fill="#f3d27a" stroke="#dfb65f" stroke-width="3"><rect x="3" y="42" width="19" height="16" rx="7"/><rect x="23" y="42" width="19" height="16" rx="7"/><rect x="43" y="42" width="19" height="16" rx="7"/><rect x="13" y="25" width="19" height="16" rx="7"/><rect x="33" y="25" width="19" height="16" rx="7"/><rect x="23" y="8" width="19" height="16" rx="7"/></g>');

const X = PLACES.hay.x, Z = PLACES.hay.z;
/** Along x and up, in bales. */
const PILE = [[-1, 0], [0, 0], [1, 0], [-0.5, 1], [0.5, 1], [0, 2]] as const;

export class Hay {
  readonly pile: Cargo[] = [];
  readonly x = X;
  readonly z = Z;
  tumbles = 0; found = 0;
  private wait = 0; private wob = 0;
  private readonly is: Island;
  private readonly wall;

  constructor(is: Island) {
    this.is = is;
    this.wall = is.ground.addCollider({ id: 'haystack', x: X, z: Z, r: 1.15, top: 1.2, onBump: (_w, _x, _z, f) => { this.wob = 1; if (f > 2.2) this.tumble(); } });
    this.wall.on = false;
    farmOf(is).takers.push({
      id: 'haystack', x: X, z: Z, reach: 4.4, icon: 'haystack', wants: (c) => c.kind === 'hay' && this.pile.length < PILE.length,
      mouth: (p) => { this.slot(this.pile.length, p); }, take: (c, w) => this.put(c, w),
    });
  }
  private slot(n: number, p: { x: number; y: number; z: number }): void {
    const s = PILE[Math.min(n, 5)]!;
    p.x = X + s[0] * 1.3;
    p.y = this.is.ground.height(X, Z) + 0.76 + s[1] * 1.14;
    p.z = Z;
  }

  put(c: Cargo, w: Who | null): void {
    const { is } = this, goods = farmOf(is).goods;
    if (this.pile.length >= PILE.length) { goods.free(c, 0, 2, 3); return; }
    goods.keep(c);
    this.pile.push(c);
    this.lay();
    this.wait = 1.2;
    this.wall.on = this.pile.length > 1;
    is.ground.collidersChanged();
    this.wob = 0.5;
    const n = this.pile.length, b = c.body;
    is.sound.play('boop', { x: X, z: Z, pitch: 0.6 + n * 0.12 });
    is.fx.burst('petal', b.x, b.y, b.z, { n: 7, color: 0xf3d27a, size: 0.13, out: 1.5, up: 1.2, fall: 0.3, life: 0.9 });
    is.events.emit('farm', { what: 'stacked', kind: 'hay', who: w, hex: n, x: X, z: Z });
    if (n === PILE.length) { is.sound.play('chime', { x: X, z: Z }); is.fx.burst('star', X, b.y + 1, Z, { n: 14, color: [0xffe28a, 0xffffff], size: 0.22, out: 2.4, up: 2.4, fall: 0.2, life: 1.2 }); }
    this.keep();
  }
  private lay(): void {
    const p = { x: 0, y: 0, z: 0 };
    this.pile.forEach((c, i) => { this.slot(i, p); const b = c.body; b.x = p.x; b.y = p.y; b.z = p.z; b.yaw = 0; b.qx = b.qy = b.qz = 0; b.qw = 1; });
  }

  /** All over the place. */
  tumble(): void {
    const { is } = this, goods = farmOf(is).goods, n = this.pile.length;
    if (n < 2 || this.wait > 0) return;
    this.wait = 1.5;
    this.tumbles++;
    for (const [i, c] of [...this.pile].entries()) { const a = (i / n) * 6.28 + is.rng.range(0, 1); goods.free(c, Math.sin(a) * 4, 3 + i * 0.5, Math.abs(Math.cos(a)) * 3.4 + 0.8); }
    this.pile.length = 0;
    this.wall.on = false;
    is.ground.collidersChanged();
    is.sound.play('rustle', { x: X, z: Z });
    is.sound.play('boing', { x: X, z: Z, pitch: 0.8 });
    is.fx.burst('petal', X, 1.8, Z, { n: 34, color: [0xf3d27a, 0xffe9a8], size: 0.17, out: 4, up: 4, fall: 0.35, life: 1.5 });
    is.events.emit('farm', { what: 'tumbled', kind: 'hay', who: null, hex: n, x: X, z: Z });
    if (n >= 4 && farmOf(is).ducks.hatch(X, Z)) this.found++;
    this.keep();
  }

  update(dt: number): void {
    const { is } = this;
    this.wait = Math.max(0, this.wait - dt);
    // Jumping right into it is even better.
    for (let k = 0; k < 2; k++) { const h = is.heroes[WHO[k]!]; if (this.pile.length > 1 && !aboard[h.who] && !h.carried && (h.air || Math.abs(h.speed) > 3) && Math.hypot(h.pos.x - X, h.pos.z - Z) < 2.4) this.tumble(); }
    if (this.wob > 0) {
      this.wob = Math.max(0, this.wob - dt * 1.5);
      for (let i = 0; i < this.pile.length; i++) this.pile[i]!.body.x = X + PILE[i]![0] * 1.3 + Math.sin(this.wob * 14 + i) * this.wob * 0.06 * PILE[i]![1];
    }
  }
  keep(): void { this.is.save.set('hay', this.pile.length); }
}

export const installHay: InstallToy = (is) => {
  const farm = farmOf(is), h = (farm.hay = new Hay(is)), n = Number(is.save.get<unknown>('hay', 1));
  for (let i = 0; i < Math.min(6, Number.isFinite(n) ? n : 0); i++) { const c = farm.goods.make('hay', X, Z); if (c) h.put(c, null); }
  return { id: 'hay', update: (dt) => h.update(dt), state: () => ({ pile: h.pile.length, tumbles: h.tumbles, found: h.found }) };
};

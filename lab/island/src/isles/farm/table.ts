/**
 * The harvest table under its garlands. Whatever is brought lies on it for everybody to see. With six
 * dishes there is a feast: all the friends come running, the table is eaten empty and lamps glow.
 * Then it can be laid again, differently.
 */
import { WHO, type Who } from '../../core/types.ts';
import type { Island } from '../../island.ts';
import { PAL } from '../../render/palette.ts';
import type { Building } from '../../world/buildings.ts';
import { Builder } from '../../render/toy.ts';
import { addIcon } from '../../ui/icons.ts';
import type { Cargo } from './goods.ts';
import { farmOf } from './hub.ts';
import { PLACES } from './land.ts';

addIcon('table', '<path d="M4 34h56v8H4z" fill="#c4925f"/><path d="M10 42h7v16h-7zM47 42h7v16h-7z" fill="#a9785a"/><circle cx="17" cy="26" r="9" fill="#ffa64a"/><path d="M26 32c2-14 16-14 18 0z" fill="#ff9a7a"/><circle cx="51" cy="26" r="8" fill="#ff7a6b"/><path d="M34 6l3 6 6 1-4 5 1 6-6-3-6 3 1-6-4-5 6-1z" fill="#ffc94d"/>');

const SEATS = [[-1.05, -0.32], [0, -0.34], [1.05, -0.32], [-0.6, 0.34], [0.5, 0.34], [1.35, 0.3]] as const;

export function tableModel(): Builder {
  const b = new Builder();
  b.box(3.7, 0.16, 1.5, 0.07, PAL.wood, { at: [0, 0.96, 0] }).box(1.1, 0.03, 1.56, 0.01, PAL.cream, { at: [0, 1.05, 0] }).box(0.4, 0.035, 1.58, 0.01, PAL.coral, { at: [0, 1.055, 0] });
  for (const x of [-1.5, 1.5]) for (const z of [-0.5, 0.5]) b.box(0.18, 0.9, 0.18, 0.06, PAL.woodDark, { at: [x, 0.46, z] });
  return b;
}

/** Round the table, open to the sky: whoever stands before it sees every dish, and the kitchen behind it. */
export function garlands(): Building {
  const b = new Builder(), r = 2.95, flags = [PAL.coral, PAL.sun, PAL.mint, PAL.sky, PAL.pink] as const, high = 2.5;
  b.part('floor').tube(r + 0.15, r + 0.3, 0.14, 0xeac596, { at: [0, 0.06, 0], seg: 24 }).tube(r - 0.35, r - 0.35, 0.16, PAL.cream, { at: [0, 0.065, 0], seg: 24 }).tube(r - 1, r - 1, 0.18, 0xeac596, { at: [0, 0.07, 0], seg: 24 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r, to = a + Math.PI / 3;
    b.part('trim').tube(0.09, 0.12, high, PAL.cream, { at: [x, high / 2, z], seg: 8 }).ball(0.2, 0xfff1cf, { at: [x, high + 0.12, z], seg: 8 });
    // Between two posts five little flags hang in a bow.
    b.part('roof');
    for (let k = 1; k < 6; k++) {
      const t = k / 6, sag = Math.sin(t * Math.PI) * 0.42;
      b.tube(0.23, 0.02, 0.42, flags[(i * 5 + k) % 5]!, { seg: 4, scale: [1, 1, 0.14], at: [x + (Math.cos(to) * r - x) * t, high - 0.2 - sag, z + (Math.sin(to) * r - z) * t], rot: [0, -(a + Math.PI / 6) + Math.PI / 2, 0] });
    }
  }
  return { model: b.build(), w: r * 2, d: r * 2, h: 2.6, parts: ['roof', 'trim', 'floor'] };
}

export class Table {
  readonly dishes: Cargo[] = [];
  feasts = 0;
  private readonly lamps: number[] = [];
  private party = 0; private bite = 0; private readonly is: Island;
  private readonly x = PLACES.feast.x; private readonly z = PLACES.feast.z;

  constructor(is: Island) {
    this.is = is;
    farmOf(is).takers.push({
      id: 'table', x: this.x, z: this.z, reach: 4.6, icon: 'table',
      wants: (c) => this.party <= 0 && this.dishes.length < 6 && c.kind !== 'yarn' && c.kind !== 'hay' && c.kind !== 'giant',
      mouth: (p) => { const s = SEATS[Math.min(5, this.dishes.length)]!; p.x = this.x + s[0]; p.y = this.top + 0.35; p.z = this.z + s[1]; },
      take: (c, w) => this.lay(c, w),
    });
    for (let i = 0; i < 6; i++) this.lamps.push(is.fx.addLight(this.x + Math.cos(i * 1.05) * 2.9, this.top + 1.5, this.z + Math.sin(i * 1.05) * 2.9, 0.5, 0xffe2a0));
    const kept = is.save.get<unknown>('table', null);
    if (Array.isArray(kept)) for (const k of kept.slice(0, 5)) if (Array.isArray(k)) { const c = farmOf(is).goods.make(k[0], this.x, this.z, Number(k[1]) & 0xffffff); if (c) this.lay(c, null, true); }
  }
  private get top(): number { return this.is.ground.height(this.x, this.z) + 1.05; }
  get kinds(): number { return new Set(this.dishes.map((d) => d.kind)).size; }

  private lay(c: Cargo, w: Who | null, quiet = false): void {
    const { is } = this, goods = farmOf(is).goods;
    if (this.dishes.length >= 6 || this.party > 0) { goods.free(c, 0, 2, 3); return; }
    goods.keep(c);
    const s = SEATS[this.dishes.length]!, b = c.body;
    this.dishes.push(c);
    b.x = this.x + s[0];
    b.z = this.z + s[1];
    b.y = this.top + b.r * 0.8;
    b.qx = b.qy = b.qz = 0;
    b.qw = 1;
    this.keep();
    if (quiet) return;
    is.sound.play('boop', { x: this.x, z: this.z, pitch: 0.8 + this.dishes.length * 0.1 });
    is.fx.burst('star', b.x, b.y + 0.4, b.z, { n: 6, color: 0xffe28a, size: 0.17, out: 1, up: 1.3, life: 0.8 });
    is.events.emit('farm', { what: 'served', kind: c.kind, who: w, hex: this.dishes.length, x: this.x, z: this.z });
    if (this.dishes.length === 6) is.tasks.after(0.8, () => this.feast());
  }

  /** Somebody has brought this already; it simply stands there. */
  bring(c: Cargo): void { this.lay(c, null, true); }

  feast(): void {
    const { is } = this, { friends } = is.folk;
    if (this.party > 0) return;
    this.party = 9;
    this.bite = 2.4;
    this.feasts++;
    is.sound.play('chime', { x: this.x, z: this.z });
    farmOf(is).ducks.come(is.party.lead);
    friends.forEach((f, i) => { if (f.on || f.swim !== null) return; const a = (i / friends.length) * 6.28; f.goTo(this.x + Math.cos(a) * 3.6, this.z + 0.4 + Math.sin(a) * 2.8, () => f.joy(4)); });
    for (const s of farmOf(is).flock.all) if (s.wagon < 0) { s.follow = is.party.lead; s.followT = 12; }
  }

  update(dt: number): void {
    const { is } = this;
    if (this.party <= 0) return;
    this.party -= dt;
    this.bite -= dt;
    if (this.bite <= 0 && this.dishes.length) {
      this.bite = 0.75;
      const c = this.dishes.pop()!, b = c.body;
      is.fx.burst('dot', b.x, b.y, b.z, { n: 9, color: farmOf(is).goods.colour(c), size: 0.2, out: 1.4, up: 1.6, fall: 0.6, life: 0.7 });
      is.fx.burst('heart', b.x, b.y + 0.6, b.z, { n: 3, color: 0xff9fc4, size: 0.22, up: 1.8, out: 0.8, fall: 0.05, life: 1.2 });
      is.sound.play('pop', { x: b.x, z: b.z, pitch: 0.8 + this.dishes.length * 0.08 });
      farmOf(is).goods.gone(c);
      this.keep();
      for (const w of WHO) if (Math.hypot(is.heroes[w].pos.x - this.x, is.heroes[w].pos.z - this.z) < 9) is.heroes[w].cheer();
    }
    if (this.party <= 0) for (const f of is.folk.friends) if (!f.on && !f.going && f.swim === null) f.goTo(f.homeX, f.homeZ);
  }

  draw(): void {
    // They swell a little while everybody eats.
    if (this.party > 0) for (let i = 0; i < 6; i++) this.is.fx.light(this.lamps[i]!, this.x + Math.cos(i * 1.05) * 2.9, this.top + 1.5, this.z + Math.sin(i * 1.05) * 2.9, 0.6 + Math.sin(this.party * 3 + i) * 0.12, 0xffe2a0);
  }
  private keep(): void { this.is.save.set('table', this.dishes.map((d) => [d.kind, d.hex])); }
  state(): unknown { return { dishes: this.dishes.map((d) => d.kind), feasts: this.feasts }; }
}

/**
 * What the heroes got in a workshop (wheels, paint, a dress, new hair) and wear everywhere: is.looks.
 *
 * Three things can colour or dress a hero: the workshop, the hat tree and cape rack, and paint from
 * a puddle or the arch. The rule is always the same: what a child did last is what everybody sees.
 * A hat from the tree only covers the one from the tower, and taking it off shows that one again.
 */
import { WHO, type Who } from '../core/types.ts';
import { applyLook, type LookHandle } from '../bench/looks/index.ts';
import type { HeroRig } from '../bench/types.ts';
import type { Island } from '../island.ts';

declare module '../core/events.ts' {
  interface IslandEvents {
    /** A hero looks different: `made` is true when it comes straight from a workshop. */
    look: { who: Who; made: boolean };
  }
}

type Wear = { hat?: unknown; cape?: unknown };
type Look = Record<string, unknown>;

export class HeroLooks {
  private readonly is: Island;
  private readonly on: Record<Who, LookHandle | null> = { truck: null, unicorn: null };
  /** Mane and tail colour from the brush, as last seen. */
  private readonly brushed = new Map<string, number | undefined>();

  constructor(is: Island) {
    this.is = is;
    for (const w of WHO) this.apply(w);
    for (const id of ['unicorn:head', 'unicorn:tail']) this.brushed.set(id, this.hairPaint(id));
    is.events.on('dressed', (e) => this.apply(e.who));
    is.events.on('painted', (e) => this.repaint(e.id));
  }

  /** The whole saved look of a hero, or null. Plain JSON: a TruckLook or a UnicornLook. */
  get(who: Who): Look | null {
    const v = this.is.global.record<unknown>('looks')[who];
    return v && typeof v === 'object' ? (v as Look) : null;
  }

  private keep(who: Who, look: unknown): void {
    const { global } = this.is, all = global.record<unknown>('looks');
    all[who] = look;
    global.set('looks', all);
  }

  /** Put a look on, now and on every isle. Null takes it off. `made`: it comes from a workshop, so older hats make room. */
  set(who: Who, look: unknown, made = false): void {
    this.keep(who, look);
    if (made) this.undress(who, (look ?? {}) as Look);
    this.apply(who);
    this.is.events.emit('look', { who, made });
  }

  /** Hat and cape from the tree and the rack come off where the workshop made something for the same place. */
  private undress(who: Who, look: Look): void {
    const { global } = this.is, all = global.record<Wear>('wear'), wear = all[who];
    if (!wear) return;
    if (who === 'unicorn' ? look.hat : look.roof) wear.hat = null;
    if (who === 'unicorn' && (look.garment || look.collar)) wear.cape = null;
    global.set('wear', all);
  }

  private apply(who: Who): void {
    const { is } = this, look = this.get(who), wear = is.global.record<Wear>('wear')[who];
    this.on[who]?.dispose();
    this.on[who] = null;
    if (!look) return;
    const seen: Look = { ...look };
    if (wear?.hat) seen[who === 'unicorn' ? 'hat' : 'roof'] = null;
    if (wear?.cape && who === 'unicorn') seen.garment = seen.collar = null;
    // An odd save must not cost the child the whole isle.
    try { this.on[who] = applyLook(who, is.heroes[who].rig as HeroRig, seen); this.on[who]?.far?.(this.away); } catch (e) { console.error('look of ' + who, e); }
  }

  private hairPaint(id: string): number | undefined {
    return asColor(this.is.paint.get(id)?.coats[id === 'unicorn:head' ? 'mane' : 'tail']?.color);
  }

  /** The brush or the arch was here after the workshop: its colour counts. */
  private repaint(id: string): void {
    const [who, part] = id.split(':') as [Who, string], look = who === 'truck' || who === 'unicorn' ? this.get(who) : null;
    if (!look) return;
    if (who === 'truck') {
      const left = this.on.truck?.over?.(part);
      if (left) this.keep(who, { ...look, ...left });
      return;
    }
    const color = this.hairPaint(id), hair = look.hair as { hues?: unknown } | null;
    if (!this.brushed.has(id) || color === undefined || color === this.brushed.get(id)) return;
    this.brushed.set(id, color);
    if (hair) this.set(who, { ...look, hair: { ...hair, hues: [color, paler(color, 0.3), paler(color, 0.55)] } });
  }

  /** After the heroes moved. */
  update(dt: number): void {
    this.on.truck?.update(dt);
    this.on.unicorn?.update(dt);
  }

  private away = false;
  /** The camera is far away, or near again. */
  far(on: boolean): void {
    if (on === this.away) return;
    this.away = on;
    for (const w of WHO) this.on[w]?.far?.(on);
  }

  dispose(): void {
    for (const w of WHO) {
      this.on[w]?.dispose();
      this.on[w] = null;
    }
  }

  state(): unknown {
    return { truck: this.get('truck'), unicorn: this.get('unicorn'), on: { truck: !!this.on.truck, unicorn: !!this.on.unicorn } };
  }
}

const asColor = (v: unknown): number | undefined => (typeof v === 'number' ? v : undefined);
const paler = (hex: number, k: number): number => {
  let o = 0;
  for (const s of [16, 8, 0]) {
    const v = (hex >> s) & 255;
    o |= Math.round(v + (255 - v) * k) << s;
  }
  return o;
};

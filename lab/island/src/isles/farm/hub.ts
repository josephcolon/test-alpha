/**
 * What the big toys of the farm know of each other. Each of them is installed on its own and puts
 * itself here, so that a carrot from the field can ride on the train, be ground in the mill and end
 * in a pie without the field knowing about any of that.
 */
import type { Who } from '../../core/types.ts';
import type { Spot } from '../types.ts';
import type { Cargo, Goods } from './goods.ts';
import type { Crops } from './crops.ts';
import type { Flock } from './flock.ts';
import type { Train } from './train.ts';
import type { Water } from './water.ts';
import type { Mills } from './mill.ts';
import type { Hay } from './hay.ts';
import type { Ducks } from './ducks.ts';
import type { Line } from './line.ts';
import type { Orchard } from './orchard.ts';
import type { Table } from './table.ts';

declare module '../../core/events.ts' {
  interface IslandEvents {
    /** Something happened on the farm that a wish may be about. n counts, hex is a colour or 0. */
    farm: { what: FarmDeed; kind: string; who: Who | null; hex: number; x: number; z: number };
  }
}
export type FarmDeed = 'sown' | 'grown' | 'picked' | 'giant' | 'watered' | 'rain' | 'sheared' | 'washed' | 'dyed' | 'ground' | 'baked' | 'fed' | 'stacked' | 'tumbled' | 'loaded' | 'coupled' | 'hung' | 'served' | 'arrived';

/** Anything that takes goods: a hopper, a wagon, a hungry animal, a washing line. */
export interface Taker extends Spot {
  id: string;
  reach: number;
  /** Picture on the button of somebody who carries the right thing. */
  icon: string;
  wants(c: Cargo): boolean;
  /** Where the thing flies to. */
  mouth(out: { x: number; y: number; z: number }): void;
  /** It has arrived there; it belongs to the taker now. */
  take(c: Cargo, who: Who | null): void;
}

export class Farm {
  readonly takers: Taker[] = [];
  goods!: Goods;
  crops!: Crops;
  water!: Water;
  flock!: Flock;
  train!: Train;
  mills!: Mills;
  hay!: Hay;
  ducks!: Ducks;
  /** These come with the stages. */
  line: Line | null = null;
  orchard: Orchard | null = null;
  table: Table | null = null;
}
const farms = new WeakMap<object, Farm>();

/** The farm of the isle that is open. The site of build() and the Island are the same object. */
export function farmOf(is: object): Farm {
  let f = farms.get(is);
  if (!f) farms.set(is, (f = new Farm()));
  return f;
}

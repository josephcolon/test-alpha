/**
 * What the toys of the city know about each other. One object per visit, made in toys.ts and handed
 * to every part, so that nothing of an isle that was left stays behind in a module.
 */
import type { Who } from '../../core/types.ts';
import type { Island } from '../../island.ts';
import type { Batches } from './batches.ts';
import type { Band } from './band.ts';
import type { Crane } from './crane.ts';
import type { Mud } from './mud.ts';
import type { Mural } from './mural.ts';
import type { Posts } from './posts.ts';
import type { Site } from './site.ts';
import type { Tiles } from './tiles.ts';
import type { Traffic } from './traffic.ts';
import type { Water } from './water.ts';

/** Water comes down on the ground somewhere: from a hero, the fountain or the elephant. */
export type Wet = (x: number, z: number, r: number, who: Who | null) => void;

export interface City extends Batches {
  is: Island;
  posts: Posts;
  /** Ask to be told where water lands. */
  onWet: Wet[];
  water: Water;
  mud: Mud;
  site: Site;
  crane: Crane;
  traffic: Traffic;
  tiles: Tiles;
  mural: Mural | null;
  band: Band | null;
}

/** One part of the city, stepped and drawn by toys.ts. */
export interface Part {
  update?(dt: number): void;
  draw?(): void;
  state?(): unknown;
}

declare module '../../core/events.ts' {
  interface IslandEvents {
    /** A piece was put on a house (or taken off: `on` false). */
    'city:piece': { plot: number; on: boolean; who: Who | null };
    /** A passenger got off where it wanted to go. */
    'city:arrived': { stop: number };
    /** Somebody became clean who was muddy before, in the car wash or under a hose. */
    'city:clean': { who: Who; mud: number; wash: boolean };
    /** The tram took the short cut. */
    'city:cut': { ridden: boolean };
  }
}

/** Finite number or the fallback: for everything that comes back from a save. */
export const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

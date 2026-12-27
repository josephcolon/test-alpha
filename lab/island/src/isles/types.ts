/**
 * What an isle is. One IsleDef per folder in src/isles/<id>/, listed in src/isles/index.ts.
 *
 * The world is always 96 x 72 units (x -48..48 east, z -36..36 towards the camera), y 0 is the sea.
 * An isle must end in water all round: the last 6 units before the rim are deep sea in any case.
 * A def is plain data and functions: nothing is built until the isle is visited, and everything
 * built is thrown away when the ferry leaves.
 */
import type { Island, InstallToy } from '../island.ts';
import type { Builder } from '../render/toy.ts';
import type { Scenery } from '../world/kit.ts';

export const ISLES = ['home', 'seaside', 'farm', 'snow', 'city'] as const;
export type IsleId = (typeof ISLES)[number];
export type Stage = 0 | 1 | 2 | 3;

export interface Spot { x: number; z: number }

/** The untouched land at a point. */
export interface LandSample {
  /** Height; below 0 is under water, deeper than 0.92 cannot be waded. */
  h: number;
  /** 0 bare shore or soft ground, 1 turf. Has to be low inside the field, or nothing can be dug there. */
  grass: number;
  /** 0..1 how much this is road. */
  path: number;
  /** 0..1 inside the field: whether this is the field's own stuff (soil, snow) or plain shore. 1 when left out. */
  stuff?: number;
}

/** A road, drawn on the turf, as a chain of points. */
export type Road = readonly (readonly [number, number])[];

/** Spots by name. y is found with ground.height(). Scenery keeps clear of every one of them. */
export interface Places {
  /** Where the heroes begin and where anything lost is brought back to: open, dry, near the middle. */
  start: Spot;
  [name: string]: Spot;
}

/** What the soft ground is made of. */
export interface FieldStuff {
  kind: 'sand' | 'soil' | 'snow' | 'ground';
  /** Colour of the flat, and of slopes and hollows. */
  color: number;
  deep: number;
  /** Loose bits: crumbs from the shovel, dust behind the wheels. */
  dust: number;
  /** Wheel and hoof prints. */
  track: number;
  /** Slope of repose, rise over run: 0.5 slumps flat, 0.68 sand, 1 stands steep. */
  slope: number;
  /** Whether holes below the sea fill with water. */
  wet: boolean;
  /** How far down one can dig from the untouched ground. */
  depth: number;
  /** Untouched relief on top of land(): deep snow, furrows. Faded out at the rim of the field. */
  relief?(x: number, z: number): number;
  /** Driving pushes the stuff aside, 0 (not at all) .. 1 (deep snow). */
  plough?: number;
}

export interface FieldDef {
  /** North-west corner of the 28 x 18 field. Whole or half units only, so that its edge meets the land mesh. */
  x0: number;
  z0: number;
  stuff: FieldStuff;
}

/** One time of day. */
export interface LightKey {
  sun: number;
  sunI: number;
  /** Light from above and from below. */
  sky: number;
  low: number;
  hemiI: number;
  /** Colour of the far haze, which is also the horizon. */
  fog: number;
  zenith: number;
  /** Tint of the sea. */
  water: number;
  /** Direction to the sun. */
  dir: readonly [number, number, number];
}

/** The three greens (or whites, or pinks) of one kind of plant: dark, middle, light. */
export type Leaves = readonly [number, number, number];

export interface IsleLook {
  /** The bare shore all round the isle, and the turf. */
  shore: { flat: number; deep: number; wet: number; sea: number };
  turf: { base: number; high: number; low: number; path: number };
  water: { shallow: number; mid: number; deep: number };
  /** Afternoon, golden hour, dusk. */
  light: readonly [LightKey, LightKey, LightKey];
  /** 0..1 northern lights in the evening sky. */
  aurora?: number;
  /** Particles kicked up from turf. */
  dust: number;
  leaves: { round: Leaves; pine: Leaves; bush: Leaves; tuft: Leaves };
}

/** Where the ferry lies. The jetty runs from (x, z) on land out over the water. */
export interface DockDef extends Spot {
  /** Direction from the land out to sea: 0 looks towards the camera (+z), PI / 2 east (+x). */
  yaw: number;
  /** Length of the jetty. The ferry lies at its end and needs about 9 more units of open, deep water. */
  length: number;
}

/** The view behind the title cards. */
export interface Shot { x: number; y: number; z: number; dist: number; pitch: number; yaw: number }

export interface IsleDef {
  id: IsleId;
  /** The shape of the isle, as a pure function. Called for every grid point once per visit. */
  land(x: number, z: number, out: LandSample): LandSample;
  places: Places;
  /** The roads that land() draws; heroes prefer them and the picture map shows them. */
  roads: readonly Road[];
  field: FieldDef;
  look: IsleLook;
  /** Houses, plants, animals that need nobody. Use world/kit.ts, or your own models. */
  build(is: BuildSite): Scenery;
  /**
   * Its own little buildings on the picture map, in real world units but about twice as big as they
   * are, so that a child knows the isle from far away. high(x, z) is the ground there. The land,
   * trees, flowers and the jetty are drawn already. Show here what each stage brought.
   */
  mini(b: Builder, high: (x: number, z: number) => number, stage: Stage): void;
  /** Installed in this order. A toy that throws is left out; the others go on. */
  toys: readonly (readonly [string, InstallToy])[];
  /**
   * Ids of the wishes that count towards growing, by stage: wishes[0] is there from the first
   * visit, and when most of wishes[n] are granted the isle blooms to stage n + 1.
   */
  wishes: readonly (readonly string[])[];
  /** How many wishes of any kind each bloom needs besides. Left out: what life/grow.ts thinks. An isle whose adventures lead through its wishes needs fewer. */
  enough?: readonly [number, number, number];
  dock: DockDef;
  title: Shot;
  /** Where the evening gathering happens (the big lantern and its seats): flat, open, 5 units round. */
  lantern: Spot;
}

/** What build() may use: everything of the island that exists before the scenery does. */
export type BuildSite = Pick<Island, 'scene' | 'ground' | 'sand' | 'paint' | 'props' | 'physics' | 'fx' | 'sound' | 'events' | 'grow' | 'save' | 'global' | 'tasks' | 'rng' | 'day' | 'look' | 'def' | 'door' | 'bench'>;

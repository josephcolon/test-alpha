/**
 * Shared types for Road Home. This file is the cross-lane contract:
 * change it only together with PLAN.md.
 *
 * Terminology: "player one track" (p1) is the reading-and-sums track and rides
 * the unicorn; "player two track" (p2) is the colours-shapes-counting track and
 * drives the truck. Display names come from Settings.
 */

export type PlayerId = 'p1' | 'p2';
export const PLAYERS: readonly PlayerId[] = ['p1', 'p2'];
export const other = (p: PlayerId): PlayerId => (p === 'p1' ? 'p2' : 'p1');

/** Who a star (and its activity) belongs to. */
export type Who = PlayerId | 'both';
export type Side = 'left' | 'right';

export type RideStyle = 'cozy' | 'mixed' | 'school';
export type ActivityKind = 'learning' | 'delight' | 'both';

export type TruckKind = 'dump' | 'fire' | 'tow';
export type UnicornLook = 'blossom' | 'starlight' | 'sunny';
export interface Rides {
  p1: UnicornLook;
  p2: TruckKind;
}

export type ManeColor = 'pink' | 'aqua' | 'gold' | 'violet' | 'rainbow';
export type CrownKind = 'gold' | 'flowers' | 'stars';
export type StickerKind = 'heart' | 'star' | 'moon' | 'flower';
/** Cosmetics chosen in the Decorate activity. They last for the rest of the trip. */
export interface UnicornDecor {
  mane: ManeColor | null;
  crown: CrownKind | null;
  sticker: StickerKind | null;
}

/** Rainbow stripe colours, outermost first, as CSS colours. */
export type RainbowPaint = string[];

/** Trip-scoped cosmetics produced by delight activities. */
export interface TripDecor {
  unicorn: UnicornDecor;
  /** Set by Paint the rainbow; the board draws it as a bridge ahead of the convoy. */
  rainbow: RainbowPaint | null;
  /** Space index the rainbow bridge spans from (set when painted). */
  rainbowAt: number | null;
  /** Space index of the little flag hill left by Dump it. */
  flagHillAt: number | null;
  /** True once the truck has been through the car wash this trip. */
  truckShiny: boolean;
}

export type LevelSetting = 'auto' | 1 | 2 | 3;

export interface Settings {
  names: Record<PlayerId, string>;
  /** Which end of the phone player one sits at. Player two takes the other end. */
  p1Side: Side;
  rideStyle: RideStyle;
  level: Record<PlayerId, LevelSetting>;
  /** Show player one's roll as plain dots instead of two groups to add. */
  plainDotsRoll: boolean;
  voice: boolean;
  effects: boolean;
  music: boolean;
  /** Trips allowed back to back before the road rests. 0 means no limit. */
  tripsPerSitting: number;
  reduceMotion: boolean;
}

export interface SkillState {
  /** Current difficulty, 1 (gentlest) to 3. */
  level: number;
  /** Unassisted completions in a row. */
  streak: number;
  /** Assisted completions since the last level change. */
  assists: number;
}

export type KeepsakeKind = 'flowerBox' | 'flag' | 'tireSwing' | 'cone' | 'lantern';
export interface Keepsake {
  kind: KeepsakeKind;
  /** Index into the slot list for this kind (see src/world/layout.ts). */
  slot: number;
  by: PlayerId;
}

/** Everything that persists across trips (never contains personal data beyond rides and picks). */
export interface Progress {
  rides: { p1: UnicornLook | null; p2: TruckKind | null };
  /** Who rolls first on the next trip. Alternates every trip. */
  nextStarter: PlayerId;
  /** Keyed `${player}:${activityId}`. */
  skills: Record<string, SkillState>;
  /** Recently played activity ids per player, most recent last (for variety). */
  recent: Record<PlayerId, string[]>;
  tripsCompleted: number;
  sitting: { count: number; lastEndedAt: number; restUntil: number };
  keepsakes: Keepsake[];
  nextKeepsakePicker: PlayerId;
}

/* ---------- Trip plan ---------- */

export interface Roll {
  player: PlayerId;
  /** Number of hops. p2: 1..3. p1: 2..4. */
  value: number;
  /** p1 only: the two groups to add, e.g. [2, 1]. */
  parts?: [number, number];
}

export interface StarStop {
  /** Space index on the road (1..spaces-1). */
  space: number;
  owner: Who;
  activityId: string;
  kind: ActivityKind;
  /** Seed for the activity's own randomness. */
  seed: number;
}

export interface TripPlan {
  seed: number;
  /** Weekday trips start at the school, weekend trips at the park. */
  start: 'school' | 'park';
  /** Number of road spaces. Space 0 is the start, space `spaces` is home. */
  spaces: number;
  stars: StarStop[];
  /** Pre-drawn rolls in order; rolls alternate players starting with firstRoller. */
  rolls: Roll[];
  firstRoller: PlayerId;
  /** The rider when only one player buckled up; null for a normal trip. */
  solo: PlayerId | null;
  style: RideStyle;
}

/* ---------- Game state (pure, serialisable) ---------- */

export type Phase =
  | 'title' // buckle up (or the road is resting)
  | 'announce' // "X starts today. Y starts next time."
  | 'awaitGo' // the active player's GO button glows
  | 'rolling' // roll reveal (transient)
  | 'awaitHop' // waiting for a hop tap, or the auto-hop
  | 'hopping' // hop animation (transient; taps ignored)
  | 'starAnnounce' // "This star is for X."
  | 'activity' // an activity is running
  | 'starAward' // small celebration; the star flies to the rail
  | 'turnPass' // the banner changes sides (transient)
  | 'arriveGarage' // player two taps; the truck parks
  | 'arriveStable' // player one taps; the unicorn walks to the stable
  | 'arriveStars' // stars settle over the roof; "Home together. High five!"
  | 'keepsake' // one player picks a keepsake for the house
  | 'rest'; // "All done. See you next time."

export interface GameState {
  v: 1;
  phase: Phase;
  trip: TripPlan | null;
  /** Title phase: game-clock time of each player's buckle tap, or null. */
  buckled: Record<PlayerId, number | null>;
  /** Title phase: set once the trip may begin. solo is the rider, or null for both. */
  ready: { solo: PlayerId | null } | null;
  /** Whose turn it is to roll. */
  turn: PlayerId;
  /** Whose character is in front. Changes when the turn's first hop is made. */
  leader: PlayerId;
  /** The convoy position: the leader's space, 0..trip.spaces. */
  pos: number;
  /** Index into trip.rolls of the current roll. */
  rollIndex: number;
  hopsLeft: number;
  hopsDone: number;
  /** Stars collected so far, 0..5. Stars are collected in road order. */
  starsEarned: number;
  /** Index of the star being announced, played or awarded; otherwise null. */
  starIndex: number | null;
  /** Whether the last activity needed help (picks the praise line). */
  lastAssisted: boolean | null;
  decor: TripDecor;
}

export type GameEvent =
  | { type: 'BUCKLE'; player: PlayerId; at: number }
  | { type: 'START'; plan: TripPlan }
  | { type: 'ANNOUNCED' }
  | { type: 'GO'; player: PlayerId }
  | { type: 'ROLL_SHOWN' }
  | { type: 'HOP'; player: PlayerId }
  | { type: 'HOP_DONE' }
  | { type: 'STAR_ANNOUNCED' }
  | { type: 'ACTIVITY_DONE'; assisted: boolean; decor?: Partial<TripDecor> }
  | { type: 'STAR_AWARDED' }
  | { type: 'TURN_PASSED' }
  | { type: 'ARRIVE_STEP_DONE' }
  | { type: 'KEEPSAKE_DONE' }
  | { type: 'REST_DONE' }
  | { type: 'RESET' };

export interface SavedSession {
  state: GameState;
  /** Wall-clock ms (Date.now()) of the last save. */
  savedAt: number;
}

/* ---------- Curriculum (src/content/curriculum.json) ---------- */

export interface PictureRef {
  word: string;
  /** An unambiguous emoji, when one exists. */
  emoji?: string;
  /** Id of a drawn picture in src/art (used when no clear emoji exists). */
  art?: string;
}

export interface Curriculum {
  version: number;
  playerOne: {
    /** Letters taught so far, in teaching order. */
    letters: string[];
    /** Letters introduced earlier (used mostly as wrong choices). */
    lettersEarlier: string[];
    newestLetter: string;
    sightWords: string[];
    math: {
      sumsTo: 5 | 10;
      compareTo: number;
      shapes: string[];
      patterns: Array<'AB' | 'AAB'>;
    };
  };
  playerTwo: {
    /** Printed name shown on the licence plate, e.g. "JOJO". */
    name: string;
    colors: string[];
    shapes: string[];
    countStart: number;
    countMax: number;
    sizes: string[];
  };
  bank: {
    /** letter -> pictures whose spoken name starts with that letter's sound. */
    firstSounds: Record<string, PictureRef[]>;
    /** Picturable consonant-vowel-consonant words. */
    cvc: PictureRef[];
    /** Extra decodable words used only as wrong choices. */
    decodable: string[];
  };
}

/** Edits made in the grown-up panel, layered over the bundled curriculum file. */
export interface CurriculumPatch {
  lettersAdded: string[];
  lettersRemoved: string[];
  newestLetter: string | null;
  sightWordsAdded: string[];
  sightWordsRemoved: string[];
  sumsTo: 5 | 10 | null;
  playerTwoName: string | null;
}

export interface VoiceLine {
  id: string;
  /** What is said, and also the on-screen caption. 8 words or fewer. */
  text: string;
  /** When the line plays (for the recording script). */
  when: string;
}

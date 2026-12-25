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

/** The places a trip can go through. Everything about one is in src/world/places.ts and src/art/places/<id>.ts. */
export type PlaceId = 'valley' | 'farm' | 'seaside' | 'snow' | 'city';
/** In the order they stand on the map (and open). */
export const PLACE_IDS: readonly PlaceId[] = ['valley', 'farm', 'seaside', 'snow', 'city'];

export type RideStyle = 'cozy' | 'mixed' | 'school';
export type ActivityKind = 'learning' | 'delight' | 'both';

export type TruckKind = 'dump' | 'fire' | 'tow';
export type UnicornLook = 'blossom' | 'starlight' | 'sunny';
export interface Rides {
  p1: UnicornLook;
  p2: TruckKind;
}

export type ManeColor =
  | 'pink' | 'aqua' | 'gold' | 'violet' | 'rainbow'
  | 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple' | 'white' | 'brown' | 'silver';
export type CrownKind = 'gold' | 'flowers' | 'stars';
export type StickerKind = 'heart' | 'star' | 'moon' | 'flower';
/** The unicorn's own cosmetics (mane, little crown, sticker). Chosen in the outfit studio; kept like everything else made. */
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

/** How far a game has grown for a player, 1 (the first visit) to 5. Never shown to children. */
export type Level = 1 | 2 | 3 | 4 | 5;
export type LevelSetting = 'auto' | Level;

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
  /** Current level, 1 (gentlest) to 5. */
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

/* ---------- Creations: what the players make, kept from trip to trip ----------
 * The vocabulary (every colour, pattern, texture, trim and style), the safe
 * loader and the merge rules live in src/core/creations.ts.
 */

export type DyeColor =
  | 'red' | 'orange' | 'yellow' | 'green' | 'aqua' | 'blue' | 'purple' | 'pink'
  | 'white' | 'brown' | 'gold' | 'silver';
export type PatternKind = 'plain' | 'stripes' | 'dots' | 'stars' | 'hearts' | 'checks' | 'waves' | 'scales' | 'flowers' | 'zigzag';
export type TextureKind = 'cotton' | 'velvet' | 'satin' | 'sparkle' | 'knit' | 'fluffy';
export type TrimKind = 'none' | 'ribbon' | 'lace' | 'pompoms' | 'stars' | 'gems';

export type StampShape = 'star' | 'heart' | 'flower' | 'moon' | 'dot' | 'leaf' | 'drop' | 'gem';
export interface Stamp {
  shape: StampShape;
  color: DyeColor;
}
/** A pattern a player printed: the part that repeats (AB, AAB ...), and how the rows sit. */
export interface Print {
  unit: Stamp[];
  rows: 'straight' | 'steps';
}

/** A cloth, a paint or a wallpaper: one colour, a pattern in a second colour, and a surface. */
export interface Fabric {
  /** The player's own print; it is drawn instead of `pattern`. */
  print?: Print;
  color: DyeColor;
  /** The colour of the pattern on it. */
  accent: DyeColor;
  pattern: PatternKind;
  texture: TextureKind;
}
export interface Trim {
  kind: TrimKind;
  color: DyeColor;
}

/** Anything a child has made and put somewhere: its shape, its cloth or paint, and its edge. */
export interface Piece<S extends string = string> {
  style: S;
  fabric: Fabric;
  trim: Trim;
  /** A row of gems set on it, left to right (crowns, necklaces, capes, saddles). */
  gems?: DyeColor[];
  /** Where each of them sits (character units), when the player chose the places. */
  gemAt?: Array<[number, number]>;
  /** Letters on the gems, for the show at the end of a stop only: never saved. */
  gemText?: string[];
}

export type OutfitSlot = 'cape' | 'saddle' | 'boots' | 'neck' | 'hat';
/** What the unicorn wears. null means nothing there (its own little crown shows when there is no hat). */
export type Outfit = Record<OutfitSlot, Piece | null>;

export type TruckSlot = 'body' | 'stripe' | 'wheels' | 'bumper' | 'light' | 'horn' | 'flag';
/** What has been fitted to or painted on the truck. null means the truck's own part. */
export type TruckBuild = Record<TruckSlot, Piece | null>;

/** One piece of the shared build at home. `id` names its place ('treehouse.roof'): one piece per place. */
export interface HomePiece extends Piece {
  id: string;
  by: Who;
}

/** The storybook friends who come to the outfit studio. */
export type FriendId = 'royal' | 'garden' | 'moon' | 'sea';
/** What a friend wears: three pieces of one gown, and something for the hair. */
export interface FriendLook {
  bodice: Piece;
  sleeves: Piece;
  skirt: Piece;
  head: Trim;
}

export interface Creations {
  wardrobe: {
    /** Cloth the players printed themselves, newest last. */
    prints: Fabric[];
    /** What each storybook friend was last dressed in. */
    friends: Partial<Record<FriendId, FriendLook>>;
    outfit: Outfit;
    /** Saved looks, newest last. */
    looks: Outfit[];
    /** Mane colour, little crown and sticker chosen last (trip decor wins while a trip has its own). */
    decor: UnicornDecor;
  };
  truck: TruckBuild;
  home: { pieces: HomePiece[] };
}

/** What an activity hands back to be kept. Only what is present changes. */
export interface CreationPatch {
  /** Garments put on (or null: taken off). */
  outfit?: Partial<Outfit>;
  /** Newly printed cloth (it joins the swatches in the outfit studio). */
  prints?: Fabric[];
  /** What a storybook friend now wears. */
  friends?: Partial<Record<FriendId, FriendLook>>;
  /** Also remember the whole outfit as a saved look. */
  saveLook?: boolean;
  /** Truck parts fitted or painted (or null: back to the truck's own). */
  truck?: Partial<TruckBuild>;
  /** Pieces placed at home; a piece with the same id is replaced. */
  home?: HomePiece[];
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
  /** The games done together that were played lately, most recent last. */
  recentTogether: string[];
  /** How often each stop that grows by playing it (delights, games together) was finished, keyed `${player}:${activityId}`. */
  plays: Record<string, number>;
  /** Places travelled to, each once, most recent last: the map offers the one left out longest. */
  places: PlaceId[];
  /** Cloths, tools and parts that have had their "something new" sparkle (see src/core/supplies.ts). */
  seen: string[];
  tripsCompleted: number;
  sitting: { count: number; lastEndedAt: number; restUntil: number };
  keepsakes: Keepsake[];
  nextKeepsakePicker: PlayerId;
  /** Who rode last (one player or both): the title offers it first. null before the first trip. */
  lastWho: Who | null;
  creations: Creations;
  /** Which jobs each activity has drawn lately, keyed by activity id, most recent last. */
  jobs: Record<string, string[]>;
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
  /** Where the road runs. (A trip saved before there were places is in the valley: resume fills it in.) */
  place: PlaceId;
  /** In the valley, weekday trips start at the school and weekend trips at the park. Other places have one start. */
  start: 'school' | 'park';
  /** Number of road spaces. Space 0 is the start, space `spaces` is home. */
  spaces: number;
  stars: StarStop[];
  /** Pre-drawn rolls in order: the players alternate, starting with firstRoller. On a solo ride every roll is the rider's. */
  rolls: Roll[];
  firstRoller: PlayerId;
  /** The rider of a one-player trip; null when both play. */
  solo: PlayerId | null;
  style: RideStyle;
}

/* ---------- Game state (pure, serialisable) ---------- */

export type Phase =
  | 'title' // who is playing, where to, then buckle up (or the road is resting)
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
  | 'rest'; // "All done. See you next time.", then "play again" when it is wanted

export interface GameState {
  v: 1;
  phase: Phase;
  trip: TripPlan | null;
  /** Title phase: who is playing, or null while that is still being chosen. */
  who: Who | null;
  /** Title phase: where the trip will go, or null while that is still being chosen on the map. */
  place: PlaceId | null;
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
  /** Stars collected so far, 0..6. Stars are collected in road order. */
  starsEarned: number;
  /** Index of the star being announced, played or awarded; otherwise null. */
  starIndex: number | null;
  /** Whether the last activity needed help (picks the praise line). */
  lastAssisted: boolean | null;
  decor: TripDecor;
}

export type GameEvent =
  /** Title: one of the three pictures. */
  | { type: 'CHOOSE'; who: Who }
  /** Title: a place on the map. */
  | { type: 'PLACE'; place: PlaceId }
  /** Title: a change of mind, one step back: from the belts to the map, from the map to the three pictures. */
  | { type: 'UNCHOOSE' }
  | { type: 'BUCKLE'; player: PlayerId; at: number }
  /** From the title once everyone is buckled up, or from the rest (on to another place, or here again). */
  | { type: 'START'; plan: TripPlan }
  /** Any phase of a trip: the same trip from its beginning. */
  | { type: 'RESTART' }
  /** Title: go on with a trip that was left half way (a state from `resumeOrFresh`). */
  | { type: 'CONTINUE'; state: GameState }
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

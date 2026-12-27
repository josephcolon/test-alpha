/** The words the workshop shares with the game and with project authors. Read README.md beside this file first. */
import type { Group, Mesh, Object3D, WebGLRenderer } from 'three';
import type { Who } from '../core/types.ts';
import type { Model } from '../render/toy.ts';

/** Left (0) and right (1) half of the picture. A child who plays alone owns both. */
export type Half = 0 | 1;
export type V3 = readonly [number, number, number];

/** What a voice may use to make its sound: the same calls as `Kit` in src/sound/sound.ts. */
export interface VoiceKit {
  tone(t: number, freq: number, dur: number, gain: number, type?: OscillatorType, to?: number): void;
  hiss(t: number, dur: number, gain: number, freq: number, q?: number, to?: number, type?: BiquadFilterType): void;
  bell(t: number, freq: number, gain: number, dur?: number): void;
}
export type BenchVoice = (k: VoiceKit, t: number, o: { gain: number; pitch: number }) => void;

/** A hero split in moving groups: the shape of `Rig` in src/play/models.ts. */
export interface HeroRig {
  root: Group;
  body: Group;
  parts: Record<string, Object3D>;
  slots: Record<string, Object3D>;
  skins: { id: string; mesh: Mesh; model: Model }[];
  sync(): void;
}

/** Everything the workshop needs from the game. The engine fills this in once. */
export interface BenchHost {
  renderer: WebGLRenderer;
  /** An element over the canvas and exactly its size. The bench adds its own touch layer and buttons and takes them away again. */
  layer: HTMLElement;
  sound: {
    play(name: string, o?: { gain?: number; pitch?: number }): void;
    define(name: string, v: BenchVoice): void;
    unlock(): void;
  };
  /** A NEW copy of a hero's model: the bench keeps it, dresses it and throws it away. */
  rig(who: Who): HeroRig;
  /** What the hero wears or drives with now (a TruckLook or UnicornLook), or null. */
  look(who: Who): unknown;
  /** Drafts and "what was drawn lately" live here. */
  save: { get<T>(key: string, fallback: T): T; set(key: string, value: unknown): void };
  readonly reduced: boolean;
  /** Which animals live on the isle outside: they are the customers of the fashion house. */
  friends?(): string[];
}

export interface OpenOpts {
  /** Id of a registered project: 'truck-garage', 'dressing-tower'. */
  project: string;
  players: 1 | 2;
  /** Who sits on the left when two play. */
  left?: Who;
  /** Who plays alone. */
  solo?: Who;
  seed: number;
  /** Quiet level 1 to 5. */
  level?: number;
  /** Start afresh even if a draft is waiting. */
  fresh?: boolean;
  /** The last step is over and the good-bye begins: the same result as for `done`, to save it at once. */
  made?(result: unknown): void;
  /** The made thing, as plain JSON. Called once, when the last step is over. Then call `dispose()`. */
  done(result: unknown): void;
  /** The big arrow was pressed; the draft is already saved. */
  leave(): void;
}

/** How a hand is shown to move: also the picture of the hint. */
export type Motion = 'turn' | 'tap' | 'pump' | 'rub' | 'line' | 'carry';

/** What the camera looks at. `w` and `h` must fit in the free part of the picture (above the tray). */
export interface Shot {
  at: V3;
  /** Radians about y: 0 looks from +z, PI / 2 from +x. */ yaw: number;
  pitch: number;
  w: number;
  h: number;
}

/** One finger, from down to up. */
export interface Finger {
  id: number;
  half: Half;
  x: number;
  y: number;
  x0: number;
  y0: number;
  /** Seconds down, and seconds since it last moved. */
  t: number;
  still: number;
  /** Length of the way so far in px. */
  path: number;
  live: boolean;
  /** What it holds: set by the bench. */
  hold: Holdable | null;
}
/** Something a finger can hold on to: a spot to work at, or a part to carry. */
export interface Holdable {
  down?(f: Finger): void;
  move?(f: Finger, dx: number, dy: number): void;
  stay?(f: Finger, dt: number): void;
  up?(f: Finger, lost: boolean): void;
}

/** Where to point when a child waits. Screen px; `to` for things that travel. */
export interface Hint {
  motion: Motion;
  x: number;
  y: number;
  tx: number;
  ty: number;
  /** World point that glows. */ gx: number;
  gy: number;
  gz: number;
  size: number;
  /** What to touch lies in the tray, at x and y: that glows, and the hand carries it to the world point. */ tray: boolean;
}

/** One step while it is on the bench. Made by the factories in steps/, or by hand. */
export interface Step {
  /** `auto`: goes on by itself when `complete()`. `tick`: free making, the green tick ends it (and is always offered once `ready()`). */
  end: 'auto' | 'tick';
  complete(): boolean;
  ready?(): boolean;
  enter?(): void;
  exit?(): void;
  update?(dt: number): void;
  /** Find what a new finger should hold. Null: nothing here. */
  grab(f: Finger): Holdable | null;
  /** Fill in where to point for this half. False: nothing left to do there. */
  hint(half: Half, out: Hint): boolean;
  /** Two children, free making: this one has not done anything yet, so its hand still shows the work and not the tick. */
  idle?(half: Half): boolean;
  /** The friend lends a hand: do a little of the next thing. Called every frame while helping; `dt` seconds. */
  help(half: Half, dt: number): void;
  /** Show the finished state at once (when a draft is opened, for steps already done). */
  settle(): void;
  /** Half-done work as JSON, and back. */
  pack?(): unknown;
  unpack?(data: unknown): void;
}
export interface StepDef {
  id: string;
  /** Icon name for the plan strip. */ icon: string;
  shot: Shot;
  make(): Step;
}

/** rooms.ts has the first three, moreRooms.ts the others: these look along -z from the front (camera yaw 0), about 7 wide. */
export type RoomId = 'garage' | 'tower' | 'kitchen' | 'barn' | 'boathouse' | 'snowshed' | 'hall' | 'den' | 'wool' | 'salon' | 'gems';

/** A project on the bench. */
export interface Project {
  steps: StepDef[];
  update?(dt: number): void;
  /** Seconds of arriving and leaving; `k` runs 0..1. */
  arrive?: { sec: number; run(k: number): void };
  depart?: { sec: number; run(k: number): void };
  /** What was made, as plain JSON. */
  result(): unknown;
  dispose?(): void;
}
export interface ProjectDef {
  id: string;
  /** Whose trade it is: the other one watches and helps when nobody plays it. */
  who: Who;
  room: RoomId;
  /** Under which word the made thing is kept in is.made ('truck', 'outfit', 'cake'). Left out: the id. */
  kind?: string;
  /** The result is a look for this hero, who is on the table: it is put on and worn everywhere. */
  wears?: Who;
  /** The isle where a toy of its own puts the result to use (src/toys/machines): there it is not also shown beside the door. */
  outside?: string;
  /** Builds the made thing again to stand beside the door, from the result. About 1.2 units wide, feet at y = 0. It may be odd: check it. */
  show?(choices: Record<string, unknown>): Object3D;
  /** Its picture where a door offers several projects: any model, at its best; it is made as big as it should be. Left out: `show({})`, or the hero who `wears` it. */
  poster?(host: BenchHost): Object3D;
  /** Button picture, only used when there is neither `poster` nor `show`. */
  icon?: string;
  /** Takes the result out into the world itself, so that somebody wears it (is.looks.set, is.folk.dress). Called once, before the heroes come out. Returns the hero who wears it, if one does. */
  home?(is: import('../island.ts').Island, result: unknown): Who | null;
  build(b: import('./bench.ts').Bench): Project;
}

/** The one object every toy receives. See README.md for the contract. */
import type { IsleBench } from './app/workshop.ts';
import type { HeroLooks } from './life/looks.ts';
import type { Scene, WebGLRenderer } from 'three';
import type { Events } from './core/events.ts';
import type { Rng } from './core/rng.ts';
import type { Save } from './core/save.ts';
import type { Adventures } from './guide/adventures.ts';
import type { Tasks } from './core/tasks.ts';
import type { Who } from './core/types.ts';
import type { IsleDef, IsleId, IsleLook } from './isles/types.ts';
import type { Folk } from './life/folk.ts';
import type { Grow } from './life/grow.ts';
import type { MadeBox } from './life/made.ts';
import type { Wishes } from './life/wishes.ts';
import type { CameraRig } from './play/camera.ts';
import type { Character } from './play/character.ts';
import type { Input } from './play/input.ts';
import type { Interact } from './play/interact.ts';
import type { Party } from './play/party.ts';
import type { Physics } from './play/physics.ts';
import type { Together } from './play/together.ts';
import type { Props } from './play/props.ts';
import type { Day } from './render/day.ts';
import type { Fx, Tracks } from './render/fx.ts';
import type { GroundPaint } from './render/groundpaint.ts';
import type { Sound } from './sound/sound.ts';
import type { Learn } from './learn/learn.ts';
import type { Settings } from './shell/settings.ts';
import type { Ui } from './ui/ui.ts';
import type { Door, DoorSpec, Doors } from './world/doors.ts';
import type { Ground } from './world/ground.ts';
import type { Scenery } from './world/kit.ts';
import type { Paintables } from './world/paintable.ts';
import type { Ripples } from './world/ripples.ts';
import type { SandField } from './world/sand.ts';

/** What goes on from isle to isle during one visit. Not saved. */
export interface Session {
  /** Seconds played since the last morning; the evening comes from it. */
  play: number;
  /** Trips made with the ferry. */
  trips: number;
  /** The isle the other child touched while they were sailing to this one: there next. */
  later: IsleId | null;
}

export interface Island {
  // ---- Lives as long as the page ----
  readonly renderer: WebGLRenderer;
  readonly camera: CameraRig;
  readonly sound: Sound;
  readonly ui: Ui;
  readonly input: Input;
  readonly session: Session;
  /** Saved for the whole journey: the heroes, things made, settings. */
  readonly global: Save;
  /** What the grown-ups have set: names, letters, how much learning, sound. */
  readonly settings: Settings;

  // ---- Lives as long as this isle is open ----
  readonly id: IsleId;
  readonly def: IsleDef;
  readonly look: IsleLook;
  readonly scene: Scene;
  readonly day: Day;
  readonly fx: Fx;
  readonly tracks: Tracks;
  readonly interact: Interact;
  readonly party: Party;
  /** Ways that take both somewhere else: with two children the busy one is asked first. */
  readonly together: Together;
  readonly heroes: Record<Who, Character>;
  readonly physics: Physics;
  readonly props: Props;
  readonly ground: Ground;
  /** The soft field, whatever it is made of here. */
  readonly sand: SandField;
  readonly ripples: Ripples;
  /** Colour on things, and colour on the ground. */
  readonly paint: Paintables;
  readonly dye: GroundPaint;
  readonly scenery: Scenery;
  /** Who lives here. */
  readonly folk: Folk;
  readonly wishes: Wishes;
  /** Which step is the next one. An isle adds its own: is.adventures.add({ id, friend, steps, payoff }). */
  readonly adventures: Adventures;
  /** Stages, blooms and endless wishes. */
  readonly grow: Grow;
  /** Things made in workshops, on any isle. */
  readonly made: MadeBox;
  readonly events: Events;
  /** Saved for this isle only. */
  readonly save: Save;
  readonly tasks: Tasks;
  readonly rng: Rng;
  /** Drive-in doors by id. */
  readonly doors: Doors;
  /** A door to drive into, on any building. */
  door(spec: DoorSpec): Door;
  /** Something to learn that fits this child just now: is.learn.count(who), .letter(who), .word(who), .sum(who) ... */
  readonly learn: Learn;
  /** Workshops: is.bench.at(door, project) puts one behind a door, is.bench.open(project, who, door) goes in. */
  readonly bench: IsleBench;
  /** What the heroes wear from the workshops. */
  readonly looks: HeroLooks;
  /** Open the picture map, as the ferry does. */
  openMap(): void;
  /** Throw this away when the isle closes: listeners outside the scene, elements, whatever a scene clean-up cannot find. */
  onLeave(fn: () => void): void;
  /** Game time in seconds since this isle was opened. */
  readonly time: number;
  /** Motion is reduced: fewer particles, no sweeping cameras. */
  readonly reduced: boolean;
}

export interface Toy {
  id: string;
  /** Every step of the game (1/60 s or a little more). Do not allocate here. */
  update?(dt: number): void;
  /** Once a frame, just before drawing. */
  draw?(): void;
  /** For tests: plain JSON about your state, shown as window.__island.toys[id]. */
  state?(): unknown;
}
export type InstallToy = (island: Island) => Toy;

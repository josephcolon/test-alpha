/** The one object every toy receives. See README.md for the contract. */
import type { Scene, WebGLRenderer } from 'three';
import type { Events } from './core/events.ts'; import type { Rng } from './core/rng.ts'; import type { Save } from './core/save.ts'; import type { Tasks } from './core/tasks.ts'; import type { Who } from './core/types.ts';
import type { Wishes } from './life/wishes.ts'; import type { CameraRig } from './play/camera.ts'; import type { Character } from './play/character.ts'; import type { Input } from './play/input.ts'; import type { Interact } from './play/interact.ts'; import type { Party } from './play/party.ts'; import type { Physics } from './play/physics.ts'; import type { Props } from './play/props.ts';
import type { Day } from './render/day.ts'; import type { Fx, Tracks } from './render/fx.ts'; import type { GroundPaint } from './render/groundpaint.ts'; import type { Sound } from './sound/sound.ts'; import type { Ui } from './ui/ui.ts';
import type { Ground } from './world/ground.ts'; import type { Paintables } from './world/paintable.ts'; import type { Ripples } from './world/ripples.ts'; import type { SandField } from './world/sand.ts'; import type { Scenery } from './world/scenery.ts';
export interface Island {
  readonly scene: Scene; readonly renderer: WebGLRenderer; readonly camera: CameraRig; readonly day: Day; readonly fx: Fx; readonly tracks: Tracks;
  readonly sound: Sound; readonly ui: Ui; readonly input: Input; readonly interact: Interact; readonly party: Party; readonly heroes: Record<Who, Character>;
  readonly physics: Physics; readonly props: Props; readonly ground: Ground; readonly sand: SandField; readonly ripples: Ripples;
  /** Colour on things, and colour on the ground. */
  readonly paint: Paintables; readonly dye: GroundPaint;
  readonly scenery: Scenery; readonly wishes: Wishes; readonly events: Events; readonly save: Save; readonly tasks: Tasks; readonly rng: Rng;
  /** Game time in seconds. */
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

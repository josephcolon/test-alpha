/** Put a look on a hero, anywhere in the game. */
import type { Who } from '../../core/types.ts';
import type { HeroRig } from '../types.ts';
import { TruckDress, readTruck, type TruckLook } from './truck.ts';
import { UnicornDress, readUnicorn, type UnicornLook } from './unicorn.ts';

export interface LookHandle {
  /** Once a step, after the hero has moved: cloth trails, nothing is allocated. */
  update(dt: number): void;
  /** Somebody painted this part with a brush: sprayed paint and patterns there make room. Returns what is left of them. */
  over?(part: string): { spray: string | null; patterns: unknown } | null;
  /** The camera is far away: less detail. */
  far?(on: boolean): void;
  /** Takes everything off again and frees it. */
  dispose(): void;
}
/** Wheels, things on roof, nose and back, sprayed colour and patterns. At most two draw calls more than a plain truck. */
export function applyTruckLook(rig: HeroRig, look: unknown): LookHandle {
  const d = new TruckDress(rig, readTruck(look));
  return { update() {}, over: (part) => d.over(part), dispose: () => d.dispose() };
}
/** Garment, collar, leg warmers, hair and hat. At most five draw calls more than a plain unicorn. */
export function applyUnicornLook(rig: HeroRig, look: unknown): LookHandle {
  const d = new UnicornDress(rig, readUnicorn(look));
  return { update: (dt) => d.update(dt), far: (on) => d.far(on), dispose: () => d.dispose() };
}
export const applyLook = (who: Who, rig: HeroRig, look: unknown): LookHandle | null =>
  !look ? null : who === 'truck' ? applyTruckLook(rig, look) : applyUnicornLook(rig, look);
export type { TruckLook, UnicornLook };

/**
 * Game entry point. `startGame()` builds the scenes and the HUD inside the
 * stage and hands control to the director (see director.ts).
 */
import { createDirector } from './director';

let started = false;

export function startGame(): void {
  if (started) return;
  started = true;
  createDirector();
}

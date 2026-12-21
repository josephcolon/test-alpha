/**
 * The two characters as the players have set them up: chosen ride, photo
 * badge, and whatever they have collected on this trip. Every lane draws a
 * player's character through here so that they always match.
 */
import { truckSvg, unicornSvg } from '../art';
import type { PlayerId, TripDecor } from '../core/types';
import { rides, state } from '../state';

export interface CharacterOpts {
  /** Trip cosmetics (unicorn decor, shiny truck). */
  decor?: TripDecor | null;
  /** Truck only: 0 clean .. 1 very muddy. */
  mud?: number;
  /** Truck only: what a dump truck carries. */
  load?: 'none' | 'dirt';
  /** Unicorn only: the crown is off (hanging on its hook at home). */
  noCrown?: boolean;
  /**
   * Draw the photo badge inside the character (default true). Pass false where
   * the caller shows the photo larger beside the character (see photoOf).
   */
  photo?: boolean;
}

/** A player's photo badge (data URL), or null. Stored only on this device. */
export function photoOf(player: PlayerId): string | null {
  return state.photos[player] ?? null;
}

/** SVG markup (viewBox "0 0 120 100", facing right, standing on y = 92) for a player's character. */
export function characterSvg(player: PlayerId, opts: CharacterOpts = {}): string {
  const r = rides();
  if (player === 'p1') {
    return unicornSvg(r.p1, {
      decor: opts.decor?.unicorn ?? null,
      noCrown: opts.noCrown ?? false,
      photo: opts.photo === false ? null : state.photos.p1,
    });
  }
  return truckSvg(r.p2, {
    shiny: opts.decor?.truckShiny ?? false,
    mud: opts.mud ?? 0,
    load: opts.load ?? 'none',
    photo: opts.photo === false ? null : state.photos.p2,
  });
}

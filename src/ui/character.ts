/**
 * The two characters as the players have set them up: chosen ride, photo
 * badge, everything they have made and kept (the outfit, the truck build), and
 * whatever they have collected on this trip. Every lane draws a
 * player's character through here so that they always match.
 */
import { looseHeadwearSvg, truckSvg, unicornSvg } from '../art';
import type { Outfit, PlayerId, TripDecor, TruckBuild, UnicornDecor } from '../core/types';
import { rides, state } from '../state';

export interface CharacterOpts {
  /** Trip cosmetics (unicorn decor, shiny truck). */
  decor?: TripDecor | null;
  /** Truck only: 0 clean .. 1 very muddy. */
  mud?: number;
  /** Truck only: what a dump truck carries. */
  load?: 'none' | 'dirt';
  /** Unicorn only: the crown or hat is off (hanging on its hook at home). */
  noCrown?: boolean;
  /** Unicorn only: draw these garments instead of the saved outfit (a fitting room). null draws none. */
  outfit?: Partial<Outfit> | null;
  /** Truck only: draw these parts instead of the saved build (a workshop). null draws none. */
  build?: Partial<TruckBuild> | null;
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

/** Mane, little crown and sticker: this trip's choice first, else the last one kept. */
export function unicornDecor(decor: TripDecor | null | undefined): UnicornDecor {
  const kept = state.progress.creations.wardrobe.decor;
  const now = decor?.unicorn;
  return { mane: now?.mane ?? kept.mane, crown: now?.crown ?? kept.crown, sticker: now?.sticker ?? kept.sticker };
}

/** What the unicorn has on its head, on its own in a 4:3 box (the hat, or its little crown). */
export function headwearSvg(decor: TripDecor | null | undefined): string {
  return looseHeadwearSvg(rides().p1, unicornDecor(decor).crown, state.progress.creations.wardrobe.outfit.hat);
}

/** SVG markup (viewBox "0 0 120 100", facing right, standing on y = 92) for a player's character. */
export function characterSvg(player: PlayerId, opts: CharacterOpts = {}): string {
  const r = rides();
  if (player === 'p1') {
    return unicornSvg(r.p1, {
      decor: unicornDecor(opts.decor),
      outfit: opts.outfit === undefined ? state.progress.creations.wardrobe.outfit : opts.outfit,
      noCrown: opts.noCrown ?? false,
      photo: opts.photo === false ? null : state.photos.p1,
    });
  }
  return truckSvg(r.p2, {
    shiny: opts.decor?.truckShiny ?? false,
    mud: opts.mud ?? 0,
    load: opts.load ?? 'none',
    build: opts.build === undefined ? state.progress.creations.truck : opts.build,
    photo: opts.photo === false ? null : state.photos.p2,
  });
}

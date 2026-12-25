/**
 * The HUD: everything that sits over the board and tells the players whose
 * turn it is and what to tap. Pure view components with imperative APIs and
 * no game logic: the director decides what every tap means.
 */
import './hud.css';
import { el } from '../core/dom';
import { stage } from '../core/stage';
import type { Scope } from '../core/time';
import { PLAYERS, type PlayerId, type TripDecor, type Who } from '../core/types';
import { createDemoHand, type DemoHand } from '../ui/hand';
import { createGoButton, type GoButton } from './go';
import {
  countPop,
  createBanner,
  createCaption,
  createCard,
  createHalfZones,
  createLock,
  createMenuButton,
  createStarRail,
  flyStar,
  highFive,
  type Banner,
  type Caption,
  type Card,
  type FlyPoint,
  type HalfZones,
  type MenuButton,
  type StarRail,
} from './parts';

export type { GoButton, GoState, RollOpts } from './go';
export type { Banner, BannerMode, Caption, CaptionPlace, Card, CardOpts, FlyPoint, HalfZones, Point, StarRail } from './parts';
export type { DemoHand } from '../ui/hand';

export interface Hud {
  go: Record<PlayerId, GoButton>;
  halves: HalfZones;
  banner: Banner;
  rail: StarRail;
  caption: Caption;
  card: Card;
  hand: DemoHand;
  /** The small pause button of a trip. */
  menu: MenuButton;
  /**
   * Re-read names, sides, rides and photos and redraw the portraits. Call
   * after settings or decor change. Pass the trip decor to dress the
   * characters, null to clear it, or nothing to keep the last one.
   */
  refresh(decor?: TripDecor | null): void;
  /** A big numeral above a field point (the hop count). */
  countPop(n: number, x: number, y: number, player: PlayerId): void;
  /** Two open hands meet over a field point: the picture of "High five!". */
  highFive(x: number, y: number): void;
  /** A gold star flies between two field points, above everything. */
  flyStar(owner: Who, from: FlyPoint, to: FlyPoint, opts?: { duration?: number }): Promise<void>;
}

/** Mount the HUD in the play field. Everything is removed when `scope` is disposed. */
export function mountHud(scope: Scope, opts: { onLock(): void; onMenu?(): void }): Hud {
  const root = el('div', { class: 'hud' });
  stage.field.append(root);
  scope.add(() => root.remove());

  const halves = createHalfZones(scope, root);
  const go = { p1: createGoButton(scope, root, 'p1'), p2: createGoButton(scope, root, 'p2') };
  const banner = createBanner(scope, root);
  const rail = createStarRail(scope, root);
  createLock(scope, root, () => opts.onLock());
  const menu = createMenuButton(scope, root, () => opts.onMenu?.());
  const caption = createCaption(scope, root);
  const card = createCard(scope, root);
  const top = el('div', { class: 'hud-top' });
  root.append(top);
  const hand = createDemoHand(top, scope);

  let decor: TripDecor | null = null;

  return {
    go,
    halves,
    banner,
    rail,
    caption,
    card,
    hand,
    menu,
    refresh(next) {
      if (next !== undefined) decor = next;
      for (const p of PLAYERS) go[p].refresh(decor);
      banner.refresh(decor);
      card.refresh(decor);
    },
    countPop(n, x, y, player) {
      countPop(scope, root, n, x, y, player);
    },
    highFive(x, y) {
      highFive(scope, root, x, y);
    },
    flyStar(owner, from, to, o) {
      return flyStar(scope, top, owner, from, to, o);
    },
  };
}

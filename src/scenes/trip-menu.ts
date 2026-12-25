/**
 * The menu of a trip: keep playing, start this trip again, go to the start
 * screen, and the way into the grown-up panel (which keeps its three-second
 * hold). The director pauses the game clock while it is open, so nothing here
 * waits on a game timer.
 *
 * Mashing is harmless. Taps are dropped until each page has settled. Leaving
 * loses nothing, because the title offers to go on with the trip. Starting
 * again does lose the way travelled, so it asks once more, and the "yes" is
 * never where the first tap was.
 */
import { audio } from '../audio';
import { iconSvg } from '../art';
import { el } from '../core/dom';
import { onHold, onTap } from '../core/input';
import { stage } from '../core/stage';
import { idleMs, type Scope } from '../core/time';
import type { GameState } from '../core/types';
import { line } from '../content/lines';
import { popIn, popOut } from '../ui/fx';
import { disc, flowTile, place, riders, type Box } from './flow-tile';
import './flow.css';

export type MenuChoice = 'keep' | 'again' | 'title' | 'panel';

const CARD: Box = { x: 53, y: 56, w: 588, h: 280 };
/** The overlay reaches this far beyond the field on each side (see .rh-menu). */
const BLEED = 76;
const TILE = { w: 168, h: 168, gap: 24 } as const;
const TILES_X = (CARD.w - 3 * TILE.w - 2 * TILE.gap) / 2;
const HOLD: Box = { x: (CARD.w - 220) / 2, y: 218, w: 220, h: 48 };
/** The finger that opened the menu (or turned the page) may still be tapping. */
const SETTLE_MS = 500;
const HOLD_MS = 3000;

/** The menu shown last. Opening another one stops the clock, so one that is still fading out would stay behind it. */
let latest: Scope | null = null;

export function openTripMenu(parent: Scope, state: GameState, onChoice: (choice: MenuChoice) => void): { close(): void } {
  latest?.dispose();
  const s = (latest = parent.child());
  const out = el('button', { class: 'rh-menu__out', type: 'button', 'data-tap': 'menu-out', 'aria-label': line('menu_keep') });
  const card = el('div', { class: 'rh-menu__card rh-card' });
  place(card, { ...CARD, x: CARD.x + BLEED });
  const root = el('div', { class: 'rh-menu', 'data-scene': 'menu' }, [out, card]);

  let settledAt = 0;
  /** In real time (the game clock is standing still); `?fast=1` shortens it like any other wait. */
  const settle = (): void => {
    settledAt = performance.now() + idleMs(SETTLE_MS);
  };
  let done = false;
  const close = (): void => {
    if (done) return;
    done = true;
    root.style.pointerEvents = 'none';
    root.dataset.scene = 'menu-leaving';
    void popOut(root, s, 300).then(() => s.dispose());
  };
  const choose = (choice: MenuChoice): void => {
    if (done || performance.now() < settledAt) return;
    audio.sfx('pick');
    onChoice(choice);
  };

  const slot = (i: number, y: number): Box => ({ x: TILES_X + i * (TILE.w + TILE.gap), y, w: TILE.w, h: TILE.h });
  const keep = (y: number): HTMLElement => {
    const t = flowTile({ tap: 'menu-keep', box: slot(0, y), lineId: 'menu_keep', pic: [disc('play', 92)] });
    t.classList.add('rh-glow');
    onTap(t, () => choose('keep'), s);
    return t;
  };

  const askAgain = (): void => {
    settle();
    root.dataset.page = 'sure';
    const yes = flowTile({ tap: 'menu-yes', box: slot(2, 82), lineId: 'menu_again', pic: [disc('check', 92, true)] });
    onTap(yes, () => choose('again'), s);
    card.replaceChildren(el('div', { class: 'rh-menu__ask' }, [line('menu_sure')]), keep(82), yes);
    void audio.say('menu_sure');
  };

  const mainPage = (): void => {
    settle();
    root.dataset.page = 'main';
    const again = flowTile({ tap: 'menu-again', box: slot(1, 24), lineId: 'menu_again', pic: [disc('again', 92, true)] });
    onTap(
      again,
      () => {
        if (done || performance.now() < settledAt) return;
        audio.sfx('pick');
        askAgain();
      },
      s,
    );
    const title = flowTile({
      tap: 'menu-title',
      box: slot(2, 24),
      lineId: 'menu_title',
      pic: riders('both', 66, state.decor),
    });
    onTap(title, () => choose('title'), s);

    const fill = el('span', { class: 'rh-menu__fill' });
    const ring = el('span', { class: 'rh-menu__ring' }, [fill]);
    ring.insertAdjacentHTML('beforeend', iconSvg('lock'));
    const hold = el('button', { class: 'rh-menu__hold', type: 'button', 'data-tap': 'menu-lock', 'aria-label': line('grown_ups') }, [
      ring,
      el('span', {}, [line('grown_ups')]),
    ]);
    place(hold, HOLD);
    const empty = (): void => void (fill.style.transform = 'scale(0)');
    onHold(
      hold,
      {
        duration: HOLD_MS,
        onProgress: (f) => (fill.style.transform = `scale(${f.toFixed(3)})`),
        onCancel: empty,
        onDone: () => {
          empty();
          choose('panel');
        },
      },
      s,
    );
    card.replaceChildren(keep(24), again, title, hold);
  };

  // A tap outside puts the menu away and goes on; the card itself keeps its taps to itself.
  onTap(out, () => choose('keep'), s);
  mainPage();
  stage.field.append(root);
  s.add(() => root.remove());
  void popIn(card, s, 340);
  return { close };
}

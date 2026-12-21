/**
 * The ride picker: three big tiles over one player's half of the field. One
 * tap picks. Both players can have their own picker open at the same time.
 *
 * Presentational: it resolves with the choice (or null when nobody chose) and
 * never writes to state; the caller does.
 */
import './ride-picker.css';
import { truckSvg, unicornSvg } from '../art';
import { audio } from '../audio';
import { animate, EASE } from '../core/anim';
import { el, U } from '../core/dom';
import { onTap } from '../core/input';
import { stage } from '../core/stage';
import type { Scope } from '../core/time';
import type { PlayerId, TruckKind, UnicornLook } from '../core/types';
import { line } from '../content/lines';
import { rides, sideOf, state } from '../state';
import { popIn, popOut, press } from '../ui/fx';
import { createDemoHand } from '../ui/hand';
import { FIELD, ZONES } from '../world/layout';

type Ride = TruckKind | UnicornLook;

const TRUCKS: readonly TruckKind[] = ['dump', 'fire', 'tow'];
const UNICORNS: readonly UnicornLook[] = ['blossom', 'starlight', 'sunny'];

/**
 * The panel covers one half of the field, from the HUD strip down. The paper
 * runs a little below the home-indicator strip (`safe`) so that the big button
 * underneath is covered whole. The tiles sit in the upper part, clear of that
 * button (see ride-picker.css), and the caption rests in the space below them.
 */
const PANEL = { y: ZONES.horizonY, w: FIELD.w / 2, h: FIELD.h - 12 - ZONES.horizonY, inset: 3, safe: 12 } as const;
const HAND_FIRST_MS = 5000;
const HAND_EVERY_MS = 3600;
const CLOSE_AFTER_MS = 12000;
/**
 * The picker opens under the finger that opened it (the first tap on the big
 * button), so taps are dropped until the panel has settled: a second tap from
 * the same eager finger must not choose a ride.
 */
const SETTLE_MS = 450;

/** Open pickers, by player: closing one resolves its promise with null. */
const open = new Map<PlayerId, () => void>();

export function openRidePicker(player: PlayerId, scope: Scope): Promise<TruckKind | UnicornLook | null> {
  open.get(player)?.();

  return new Promise<Ride | null>((resolve) => {
    const s = scope.child();
    const side = sideOf(player);
    const kinds: readonly Ride[] = player === 'p1' ? UNICORNS : TRUCKS;
    // Only a ride that was really chosen before is marked; the first time nothing is.
    const current: Ride | null = state.progress.rides[player] ? rides()[player] : null;

    const panel = el('div', { class: 'rh-ride-picker', 'data-scene': 'ride-picker', 'data-player': player, 'data-side': side });
    panel.style.left = U((side === 'left' ? 0 : FIELD.w - PANEL.w) + PANEL.inset);
    panel.style.top = U(PANEL.y + PANEL.inset);
    panel.style.width = U(PANEL.w - 2 * PANEL.inset);
    panel.style.height = U(PANEL.h - PANEL.inset);
    panel.style.paddingBottom = U(PANEL.safe);

    const caption = el('div', { class: 'rh-caption rh-ride-caption' }, [line('pick_ride')]);
    const row = el('div', { class: 'rh-ride-row' });
    const tiles = kinds.map((kind) => {
      const tile = el('button', {
        class: 'rh-tile rh-ride-tile',
        type: 'button',
        'data-tap': 'ride-choice',
        'data-player': player,
        'data-ride': kind,
        'aria-label': kind,
      });
      if (kind === current) tile.classList.add('is-current');
      const pic = el('span', { class: 'rh-ride-pic' });
      pic.innerHTML =
        player === 'p1'
          ? unicornSvg(kind as UnicornLook, { photo: state.photos.p1 })
          : truckSvg(kind as TruckKind, { photo: state.photos.p2 });
      tile.append(pic);
      row.append(tile);
      return tile;
    });
    panel.append(row, caption);
    stage.field.append(panel);

    let settled = false;
    const finish = (value: Ride | null): void => {
      if (settled) return;
      settled = true;
      if (open.get(player) === closeNow) open.delete(player);
      s.dispose();
      resolve(value);
    };
    /** Close at once (another picker for this player, or closeRidePickers). */
    const closeNow = (): void => finish(null);
    open.set(player, closeNow);
    s.add(() => {
      panel.remove();
      if (open.get(player) === closeNow) open.delete(player);
      // The caller's scope ended under an open picker: nobody chose.
      if (!settled) {
        settled = true;
        resolve(null);
      }
    });

    // A tap on the panel itself does nothing, and does not reach the button underneath.
    s.listen(panel, 'pointerdown', (ev: PointerEvent) => ev.stopPropagation());

    void popIn(panel, s);
    void audio.say('pick_ride');

    // The hand shows a tap on the current ride (or the middle one) once the player has waited a while.
    const hand = createDemoHand(panel, s);
    const target = tiles[Math.max(0, current ? kinds.indexOf(current) : 1)];
    hand.loop(
      () => {
        const p = panel.getBoundingClientRect();
        const t = target.getBoundingClientRect();
        return { x: (t.left + t.width / 2 - p.left) / stage.u, y: (t.top + t.height * 0.62 - p.top) / stage.u };
      },
      { firstMs: HAND_FIRST_MS, everyMs: HAND_EVERY_MS },
    );

    let picked = false;
    let ready = false;
    s.after(SETTLE_MS, () => (ready = true), 'anim');
    const closeSoftly = async (value: Ride | null): Promise<void> => {
      if (picked || settled) return;
      if (value !== null && !ready) return;
      picked = true;
      hand.stop();
      if (value !== null) {
        const chosen = tiles[kinds.indexOf(value)];
        chosen.classList.add('is-picked');
        audio.sfx('pick', { pan: side === 'left' ? -0.6 : 0.6 });
        void press(chosen, s);
        for (const t of tiles) {
          if (t !== chosen) void animate(t, [{ opacity: 1 }, { opacity: 0 }], { duration: 320, easing: EASE }, s);
        }
        void animate(caption, [{ opacity: 1 }, { opacity: 0 }], { duration: 320, easing: EASE }, s);
        await s.wait(620);
      }
      await popOut(panel, s);
      finish(value);
    };

    for (const tile of tiles) {
      onTap(tile, () => void closeSoftly(tile.dataset.ride as Ride), s);
    }
    // Nothing waits for ever: with no tap the picker goes away by itself.
    s.after(CLOSE_AFTER_MS, () => void closeSoftly(null));
  });
}

/** Close any open picker at once (they resolve null). */
export function closeRidePickers(): void {
  for (const close of [...open.values()]) close();
}

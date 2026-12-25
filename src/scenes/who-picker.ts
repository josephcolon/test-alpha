/**
 * "Who is riding today?" Three big pictures on the title: one player, the
 * other, or both together, each player's own on their own side. Whoever rode
 * last glows. A trip that was left half way waits underneath, and then that
 * one glows instead.
 *
 * Presentational: it reports the tap and never changes any state.
 */
import { audio } from '../audio';
import { el } from '../core/dom';
import { onTap } from '../core/input';
import { stage } from '../core/stage';
import type { Scope } from '../core/time';
import type { GameState, Who } from '../core/types';
import { playerAt } from '../state';
import { popIn, popOut, press } from '../ui/fx';
import { FIELD } from '../world/layout';
import { disc, flowTile, riders, starRow, type Box } from './flow-tile';

export type WhoChoice = Who | 'continue';

export interface WhoPicker {
  /** Field points for the demo hand, the offered choice first. */
  points(): Array<{ x: number; y: number }>;
  /** Take the pictures away: softly, or at once when `scope` ends. */
  close(): void;
}

const TILE = { w: 196, gap: 22 } as const;
/** A row of three; it is lower and roomier when nothing waits underneath. */
const ROW = { alone: { y: 128, h: 178 }, over: { y: 120, h: 144 } } as const;
const GO_ON: Box = { x: 127, y: 284, w: 440, h: 82 };

export function openWhoPicker(
  scope: Scope,
  opts: { last: Who | null; left: GameState | null; onPick(choice: WhoChoice): void },
): WhoPicker {
  const root = el('div', { class: 'rh-who', 'data-scene': 'who' });
  const trip = opts.left?.trip ?? null;
  const offered: WhoChoice = trip ? 'continue' : (opts.last ?? 'both');
  const row = trip ? ROW.over : ROW.alone;
  const x0 = (FIELD.w - 3 * TILE.w - 2 * TILE.gap) / 2;

  const order: Who[] = [playerAt('left'), 'both', playerAt('right')];
  const tiles = new Map<WhoChoice, { node: HTMLButtonElement; box: Box }>();
  order.forEach((who, i) => {
    const box: Box = { x: x0 + i * (TILE.w + TILE.gap), y: row.y, w: TILE.w, h: row.h };
    const node = flowTile({ tap: 'who', box, player: who, pic: riders(who, who === 'both' ? 82 : 106) });
    node.dataset.who = who;
    tiles.set(who, { node, box });
  });
  if (opts.left && trip) {
    const node = flowTile({
      tap: 'continue',
      box: GO_ON,
      lineId: 'trip_continue',
      flat: true,
      pic: [disc('play', 52)],
    });
    // The trip as it was left: who is on it, and the stars already won.
    const words = node.querySelector('.rh-flow-label') as HTMLElement;
    const side = el('span', { class: 'rh-flow-pic' }, riders(trip.solo ?? 'both', 50, opts.left.decor));
    const text = el('span', {}, [starRow(trip.stars.map((s) => s.owner), opts.left.starsEarned)]);
    text.append(words);
    node.append(side, text);
    tiles.set('continue', { node, box: GO_ON });
  }

  let open = true;
  for (const [choice, { node }] of tiles) {
    if (choice === offered) node.classList.add('rh-glow');
    root.append(node);
    onTap(
      node,
      () => {
        if (!open) return;
        audio.sfx('pick');
        void press(node, scope);
        opts.onPick(choice);
      },
      scope,
    );
  }
  stage.field.append(root);
  scope.add(() => root.remove());
  for (const { node } of tiles.values()) void popIn(node, scope);

  return {
    points() {
      const rest = [...tiles.keys()].filter((c) => c !== offered);
      return [offered, ...rest].map((c) => {
        const b = (tiles.get(c) as { box: Box }).box;
        return { x: b.x + b.w * 0.5, y: b.y + b.h * 0.66 };
      });
    },
    close() {
      if (!open) return;
      open = false;
      root.classList.add('is-leaving');
      void popOut(root, scope).then(() => root.remove());
    },
  };
}

/** The picture buttons that lead into and out of a trip (who is riding, the menu, "play again"). */
import './flow.css';
import { iconSvg, starSvg, type IconName } from '../art';
import { el, U } from '../core/dom';
import type { PlayerId, TripDecor, Who } from '../core/types';
import { line } from '../content/lines';
import { playerAt } from '../state';
import { characterSvg } from '../ui/character';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface FlowTileOpts {
  tap: string;
  box: Box;
  pic: HTMLElement[];
  /** The few words under the picture (or beside it, when the tile lies flat). */
  lineId?: string;
  player?: Who;
  /** Picture and words side by side. */
  flat?: boolean;
}

export function flowTile(o: FlowTileOpts): HTMLButtonElement {
  const label = o.lineId ? line(o.lineId) : '';
  const node = el(
    'button',
    {
      class: 'rh-tile rh-flow-tile',
      type: 'button',
      'data-tap': o.tap,
      'data-player': o.player,
      'data-lie': o.flat ? 'flat' : null,
      'aria-label': label || o.tap,
    },
    [el('span', { class: 'rh-flow-pic' }, o.pic), label ? el('span', { class: 'rh-flow-label' }, [label]) : null],
  );
  place(node, o.box);
  return node;
}

export function place(node: HTMLElement, box: Box): void {
  node.style.left = U(box.x);
  node.style.top = U(box.y);
  node.style.width = U(box.w);
  node.style.height = U(box.h);
}

/** An icon on a soft disc, `h` units across. */
export function disc(icon: IconName, h: number, quiet = false): HTMLElement {
  const node = el('span', { class: 'rh-flow-disc', 'data-quiet': quiet ? 'true' : null });
  node.style.setProperty('--h', U(h));
  node.innerHTML = iconSvg(icon);
  return node;
}

/** One player's character, or both in the order they sit, looking at each other. `h` units tall. */
export function riders(who: Who, h: number, decor?: TripDecor | null): HTMLElement[] {
  const one = (p: PlayerId, flip: boolean): HTMLElement => {
    const node = el('span', { class: 'rh-flow-char', 'data-flip': String(flip) });
    node.style.setProperty('--h', U(h));
    node.innerHTML = characterSvg(p, { decor });
    return node;
  };
  return who === 'both' ? [one(playerAt('left'), false), one(playerAt('right'), true)] : [one(who, false)];
}

/** The five stars of a trip, the earned ones gold. */
export function starRow(owners: readonly Who[], earned: number): HTMLElement {
  return el(
    'span',
    { class: 'rh-flow-stars' },
    owners.map((owner, i) => {
      const s = el('span');
      s.innerHTML = starSvg(owner, i < earned);
      return s;
    }),
  );
}

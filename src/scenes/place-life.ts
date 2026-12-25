/**
 * The one or two things that move in a place (`life` in src/art/places): each
 * is a sprite over the static board and under the evening washes. Decoration
 * only, so it is CSS loops; they slow down as the evening comes.
 */
import './place-life.css';
import { svg } from '../art/toy';
import type { Life } from '../art/places/contract';
import { at, el, sprite, U } from '../core/dom';

export interface PlaceLife {
  readonly el: HTMLElement;
  show(life: readonly Life[]): void;
  /** Trip progress 0..1: full speed in the afternoon, less than half of it at home. */
  setProgress(f: number): void;
}

function lifeSprite(l: Life): HTMLDivElement {
  const { box, move } = l;
  const [w, h] = [box.r - box.l, box.b - box.t];
  const [ax, ay] = [-box.l / w, -box.t / h];
  const node = sprite('', w, h, ax, ay);
  node.style.transform = at(l.x, l.y);
  const it = el('div', { class: 'place-life__it', 'data-move': move.kind });
  it.style.transformOrigin = `${ax * 100}% ${ay * 100}%`;
  it.style.setProperty('--life-s', `${l.seconds}s`);
  if (move.kind === 'rock') it.style.setProperty('--life-deg', `${move.deg}deg`);
  if (move.kind === 'glide') {
    it.style.setProperty('--life-dx', U(move.dx));
    it.style.setProperty('--life-dy', U(move.dy));
  }
  it.innerHTML = svg(`${box.l} ${box.t} ${w} ${h}`, l.svg);
  node.append(it);
  return node;
}

export function createPlaceLife(): PlaceLife {
  const root = el('div', { class: 'board__group place-life' });
  let rate = 1;
  const slow = (): void => {
    for (const it of root.querySelectorAll('.place-life__it')) for (const a of it.getAnimations()) a.updatePlaybackRate(rate);
  };
  // A loop that has only just begun (new place, board newly on the page) takes the pace of the hour.
  root.addEventListener('animationstart', slow);
  return {
    el: root,
    show(life) {
      root.replaceChildren(...life.map(lifeSprite));
    },
    setProgress(f) {
      const next = Math.round((1 - 0.6 * Math.min(1, Math.max(0, f))) * 100) / 100;
      if (next === rate) return;
      rate = next;
      slow();
    },
  };
}

/**
 * The "turn me sideways" card. It covers everything while the phone is held
 * upright (the stage sets `is-portrait` on <html>; showing and hiding is pure
 * CSS) and swallows every touch, so nothing underneath can be tapped.
 */
import './portrait.css';
import { turnSidewaysSvg } from '../art';
import { el } from '../core/dom';
import { line } from '../content/lines';

const ID = 'rh-portrait';

export function mountPortraitOverlay(): void {
  if (document.getElementById(ID)) return;
  const pic = el('div', { class: 'rh-portrait-pic' });
  pic.innerHTML = turnSidewaysSvg();
  const text = el('div', { class: 'rh-portrait-text' }, [line('turn_sideways')]);
  const overlay = el('div', { id: ID, class: 'rh-portrait', 'data-scene': 'portrait' }, [pic, text]);

  const swallow = (ev: Event): void => {
    if (ev.cancelable) ev.preventDefault();
    ev.stopPropagation();
  };
  const opts: AddEventListenerOptions = { passive: false };
  for (const type of ['pointerdown', 'pointerup', 'pointermove', 'pointercancel', 'touchstart', 'touchmove', 'touchend', 'click', 'contextmenu']) {
    overlay.addEventListener(type, swallow, opts);
  }
  document.body.append(overlay);
}

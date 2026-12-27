/** On the picture map: the bird sits on the next isle with a hand beside it, and every isle whose lantern is won has it hanging there. */
import type { IsleId } from '../isles/types.ts';
import { icon } from '../ui/icons.ts';
import { HAND_UP } from '../ui/ui.ts';
import type { Thread } from './thread.ts';

const BIRD = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M30 8c1-5 5-6 8-5-2 2-2 4-3 6z" fill="#ffb84d"/><ellipse cx="7" cy="33" rx="7" ry="11" transform="rotate(24 7 33)" fill="#f5bf33"/><ellipse cx="57" cy="33" rx="7" ry="11" transform="rotate(-24 57 33)" fill="#f5bf33"/><circle cx="32" cy="31" r="23" fill="#ffd84a"/><ellipse cx="32" cy="39" rx="15" ry="13" fill="#fff2b8"/><circle cx="23" cy="27" r="5" fill="#4a4060"/><circle cx="41" cy="27" r="5" fill="#4a4060"/><circle cx="25" cy="25" r="1.700" fill="#fff"/><circle cx="43" cy="25" r="1.700" fill="#fff"/><path d="M27 33h10l-5 8z" fill="#ff944d"/></svg>';

export class MapBird {
  private readonly el = document.createElement('div');
  private readonly lamps: HTMLElement[] = [];

  constructor(private readonly layer: HTMLElement) {
    this.el.className = 'way-here';
    this.el.innerHTML = `<i class="halo"></i><i class="bird">${BIRD}</i><i class="bed">${icon('bed')}</i><i class="tapper">${HAND_UP}</i>`;
  }

  hide(): void {
    this.el.remove();
    for (const l of this.lamps.splice(0)) l.remove();
  }

  /** `at` gives the middle of an isle on the glass. `to` is the isle it sits on, null when a grown-up does not want the way shown; `bed`: it is late, and there is a bed; `soon`: not now, but next: no hand. */
  show(thread: Thread | null, to: IsleId | null, bed: boolean, at: (id: IsleId) => { x: number; y: number; w: number }, soon = false): void {
    this.hide();
    for (const id of thread?.won ?? []) {
      const l = document.createElement('i'), p = at(id);
      l.className = 'way-lamp';
      l.innerHTML = icon('lantern');
      l.style.cssText = `left:${p.x - p.w * 0.34}px;top:${p.y - 34}px`;
      this.layer.append(l);
      this.lamps.push(l);
    }
    if (!to) return;
    const p = at(to);
    this.el.classList.toggle('late', bed);
    this.el.classList.toggle('soon', soon);
    this.el.style.cssText = `left:${p.x}px;top:${p.y}px`;
    this.layer.append(this.el);
  }
}

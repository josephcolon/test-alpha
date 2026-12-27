/**
 * The way on the glass: the card with the next step (top middle): one picture and a caption, and under
 * it a plain dot for each step of the adventure. Touching it sends the hero there. Where it is, the
 * trail and the nose of the big button say.
 */
import type { Who } from '../core/types.ts';
import { ISLES, type IsleId } from '../isles/types.ts';
import { icon } from '../ui/icons.ts';
import type { Ui } from '../ui/ui.ts';
import type { Running } from './adventures.ts';
import { frames, ISLE } from './words.ts';
import './guide.css';

const make = (cls: string, tag = 'div'): HTMLElement => { const e = document.createElement(tag); e.className = cls; return e; };

export class Card {
  private readonly ui: Ui;
  private readonly root = make('way');
  private readonly card = make('way-card', 'button');
  private readonly pic = make('way-pic', 'span');
  private readonly say = make('way-say', 'span');
  private readonly row = make('way-row');
  private seen = '';

  constructor(ui: Ui, go: () => void) {
    this.ui = ui;
    this.tap(this.card, 'the next step', () => ui.leader, go);
    this.card.append(this.pic, this.say);
    this.root.append(this.card, this.row);
    ui.root.append(this.root);
  }

  private tap(b: HTMLElement, label: string, who: () => Who, run: () => void): void {
    b.setAttribute('type', 'button');
    b.setAttribute('aria-label', label);
    b.dataset.tap = label;
    b.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); b.classList.add('down'); });
    this.ui.leads(b, who, run);
    for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, () => b.classList.remove('down'));
    b.addEventListener('click', (e) => { if (e.detail === 0) run(); });
  }

  /** Everything, or nothing (title, sea, never). */
  show(on: boolean): void { if (on !== this.root.classList.contains('on')) this.root.classList.toggle('on', on); }
  soft(on: boolean): void { if (on !== this.root.classList.contains('soft')) this.root.classList.toggle('soft', on); }

  /** A new step: its picture, and where it stands in its adventure. */
  step(r: Running, picture: string, caption: string): void {
    const key = r.spec.id + r.step + picture + caption;
    if (key === this.seen) return;
    this.seen = key;
    this.root.classList.remove('party');
    this.pic.innerHTML = icon(frames(picture)[0]!);
    this.say.textContent = caption;
    this.again(this.card, 'new');
    this.steps(r);
  }

  private steps(r: Running): void {
    const { steps } = r.spec;
    this.row.replaceChildren();
    if (steps.length < 2) return;
    for (let i = 0; i < steps.length; i++) this.row.append(make('way-dot' + (r.ticks[i] ? ' done' : i === r.step ? ' now' : ''), 'span'));
  }

  /** Ticked, at once. */
  tick(r: Running): void {
    this.steps(r);
    const e = this.row.children[r.step];
    if (e) this.again(e as HTMLElement, 'pop');
    this.again(this.card, 'yes');
  }

  /** A lantern is won: five of them, and the new one lights up. */
  lanterns(won: readonly IsleId[], fresh: IsleId): void {
    this.seen = '';
    this.root.classList.add('party');
    this.pic.innerHTML = icon('lantern');
    this.say.textContent = 'a lantern!';
    this.row.replaceChildren();
    for (const id of ISLES) {
      const e = make('way-dot' + (id === fresh ? ' pop' : '') + (won.includes(id) ? ' won' : ' wait'), 'span');
      e.innerHTML = icon(won.includes(id) ? 'lantern' : ISLE[id].picture);
      this.row.append(e);
    }
    this.again(this.card, 'yes');
  }

  private again(e: HTMLElement, cls: string): void { e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); }

  dispose(): void { this.root.remove(); }
}

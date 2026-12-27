/**
 * The way on the glass: the card with the next step (top middle), the small pictures of the whole
 * adventure under it, and an arrow at the edge while the place is out of the picture. Touching any of
 * them sends the hero there.
 */
import { WHO, type Who } from '../core/types.ts';
import { ISLES, type IsleId } from '../isles/types.ts';
import { icon } from '../ui/icons.ts';
import type { Ui } from '../ui/ui.ts';
import type { Running } from './adventures.ts';
import { frames, ISLE } from './words.ts';
import './guide.css';

const TICK = '<svg class="tick" viewBox="0 0 64 64"><circle cx="32" cy="32" r="28" fill="#6fcf97"/><path d="M18 33l10 10 19-22" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>';
/** The edge arrow keeps this far from the rim (px), and from the card. */
const RIM = 50, CARD = 104;

const make = (cls: string, tag = 'div'): HTMLElement => { const e = document.createElement(tag); e.className = cls; return e; };

interface Edge { el: HTMLElement; pic: HTMLElement; shown: string; on: boolean; x: number; y: number; aim: number }

export class Card {
  private readonly ui: Ui;
  private readonly root = make('way');
  private readonly card = make('way-card', 'button');
  private readonly pic = make('way-pic', 'span');
  private readonly act = make('way-act', 'span');
  private readonly say = make('way-say', 'span');
  private readonly row = make('way-row');
  private readonly edges: Record<Who, Edge>;
  private seen = '';
  private action = '';

  constructor(ui: Ui, go: (who: Who | null) => void) {
    this.ui = ui;
    this.tap(this.card, 'the next step', () => ui.leader, () => go(null));
    this.card.append(this.pic, this.act, this.say);
    this.root.append(this.card, this.row);
    const edge = (w: Who): Edge => {
      const el = make('way-edge ' + w, 'button'), pic = make('way-edgepic', 'span'), nose = make('way-nose', 'i');
      this.tap(el, 'this way, ' + w, () => w, () => go(w));
      el.append(nose, pic);
      this.root.append(el);
      return { el, pic, shown: '', on: false, x: 0, y: 0, aim: 0 };
    };
    this.edges = { truck: edge('truck'), unicorn: edge('unicorn') };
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

  /** What the button there will show. */
  does(name: string): void {
    if (name === this.action) return;
    this.action = name;
    this.act.innerHTML = name ? icon(name) : '';
    this.act.classList.toggle('none', !name);
  }

  private steps(r: Running): void {
    const { steps } = r.spec;
    this.row.replaceChildren();
    if (steps.length < 2) return;
    steps.forEach((s, i) => {
      const e = make('way-dot' + (r.ticks[i] ? ' done' : i === r.step ? ' now' : ''), 'span');
      e.innerHTML = icon(frames(s.picture)[0]!) + (r.ticks[i] ? TICK : '');
      this.row.append(e);
    });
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
    this.does('');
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

  /** Which way it is, while the place at (x, y) on the screen is out of the picture (`above`: behind the card). `on` false hides it. */
  edge(who: Who, on: boolean, x: number, y: number, name: string, above = false): void {
    const e = this.edges[who], { width: w, height: h } = this.ui;
    if (!on) { if (e.on) { e.on = false; e.el.classList.remove('on'); } return; }
    if (name !== e.shown) { e.shown = name; e.pic.innerHTML = icon(frames(name)[0]!); }
    // From the middle of the picture to the rim.
    const dx = x - w / 2, dy = y - h / 2, k = Math.min((w / 2 - RIM) / Math.max(1, Math.abs(dx)), (h / 2 - RIM) / Math.max(1, Math.abs(dy)));
    const at = this.ui.clear(w / 2 + dx * k, h / 2 + dy * k, 46);
    if (above) at.x = x;
    if (at.y < CARD + 40 && Math.abs(at.x - w / 2) < 190) at.y = CARD + 40;
    // Never on top of a hero who looks for the way: beside it.
    for (let i = 0; i < 2; i++) {
      const f = this.ui.faceAt[i]!, d = at.x - f.x;
      if (f.z > 0 && Math.abs(d) < 86 && Math.abs(at.y - f.y - 14) < 74) at.x = f.x + (d < 0 ? -86 : 86);
    }
    // The big button beside it shows the same picture and points the same way: once is enough.
    const twice = this.ui.beside(who, at.x, at.y);
    if (e.on === twice) { e.on = !twice; e.el.classList.toggle('on', e.on); }
    const aim = Math.round((Math.atan2(y - at.y, x - at.x) * 180) / Math.PI);
    if (Math.abs(aim - e.aim) > 2) { e.aim = aim; e.el.style.setProperty('--aim', aim + 'deg'); }
    if (Math.abs(at.x - e.x) + Math.abs(at.y - e.y) < 0.5) return;
    e.x = at.x;
    e.y = at.y;
    e.el.style.transform = `translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px)`;
  }

  /** What is on the glass, for tests. */
  get edgeOn(): Record<Who, boolean> { return { truck: this.edges[WHO[0]!].on, unicorn: this.edges[WHO[1]!].on }; }

  dispose(): void { this.root.remove(); }
}

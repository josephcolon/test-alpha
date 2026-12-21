/**
 * The keepsake picker: after the stars have settled over the roof, one player
 * picks one small decoration for the house. A soft card in the picker's own
 * colour stands at their end of the field, where their big button was, with
 * up to three big tiles. The demo hand shows a tap; one tap picks. If nobody
 * taps for a while the hand taps one itself and that one is picked: there is
 * no wrong pick and nothing waits for ever.
 *
 * Presentational: it never writes to state. At the moment of the pick it calls
 * `onPick` synchronously (the caller stores the keepsake there and starts its
 * flight to the house from the very spot of the drawing) and resolves. By
 * then everything but the chosen drawing has faded, so the card simply goes.
 */
import './keepsake.css';
import { keepsakeSvg } from '../art';
import { audio } from '../audio';
import { animate, EASE } from '../core/anim';
import { el, U } from '../core/dom';
import { onTap } from '../core/input';
import { stage } from '../core/stage';
import type { Scope } from '../core/time';
import type { KeepsakeKind, PlayerId } from '../core/types';
import { sideOf } from '../state';
import { popIn, press } from '../ui/fx';
import { createDemoHand } from '../ui/hand';
import { FIELD } from '../world/layout';

/**
 * Field units. The card stands at the picker's end, clear of the home-indicator
 * strip. It is kept narrow so that, on the smallest screen (no bleed), some
 * sky still shows between it and the house.
 */
const CARD = { w: 96, edge: 6, bottom: 366, pad: 12 } as const;
const TILE = { w: 82, h: 80, gap: 18 } as const;
/** Keepsake drawings are 60 x 60 (see art/keepsakes); on a tile they are drawn this big. */
const PIC = 64;
const ART_BOX = 60;

const HAND_FIRST_MS = 4000;
const HAND_EVERY_MS = 3600;
/** With no tap at all for this long, the hand taps a tile and that one is picked. */
const AUTO_PICK_MS = 15000;
/** Taps are ignored until the card has settled (an eager finger from the step before must not pick). */
const SETTLE_MS = 450;
/** In a demonstration, the finger touches the tile this long after the hand sets off (see ui/hand). */
const HAND_PRESS_MS = 620;

export interface KeepsakeFrom {
  /** Where the picked drawing stands on its tile: bottom-centre, field units. */
  x: number;
  y: number;
  /** Its size on the tile relative to the 60-unit drawing box. */
  scale: number;
}

export interface KeepsakePickerOpts {
  picker: PlayerId;
  choices: readonly KeepsakeKind[];
  /** Called once, synchronously, at the moment of the pick (tap or demonstration). */
  onPick(kind: KeepsakeKind, from: KeepsakeFrom, demonstrated: boolean): void;
}

/** Height of the card for `n` tiles (field units). */
export const cardHeight = (n: number): number => CARD.pad * 2 + n * TILE.h + Math.max(0, n - 1) * TILE.gap;

/** Where the card for `n` tiles stands at `side`'s end (field units). */
export function keepsakeCardBox(side: 'left' | 'right', n: number): { x0: number; x1: number; y0: number; y1: number } {
  const x0 = side === 'left' ? CARD.edge : FIELD.w - CARD.edge - CARD.w;
  return { x0, x1: x0 + CARD.w, y0: CARD.bottom - cardHeight(n), y1: CARD.bottom };
}

/**
 * Open the picker on `scope`. Resolves with the picked kind once the card has
 * gone (or null if `scope` ended first or there was nothing to pick).
 */
export function openKeepsakePicker(scope: Scope, opts: KeepsakePickerOpts): Promise<KeepsakeKind | null> {
  const { picker, choices } = opts;
  if (choices.length === 0) return Promise.resolve(null);

  return new Promise<KeepsakeKind | null>((resolve) => {
    const s = scope.child();
    const side = sideOf(picker);
    const h = cardHeight(choices.length);

    // The card's paper and each tile's paper are layers of their own, so that at the pick they can fade
    // away around the chosen drawing and leave it standing on its own, ready to fly.
    const card = el('div', { class: 'rh-keepsake-card', 'data-scene': 'keepsake', 'data-player': picker, 'data-side': side });
    const box = keepsakeCardBox(side, choices.length);
    card.style.left = U(box.x0);
    card.style.top = U(box.y0);
    card.style.width = U(CARD.w);
    card.style.height = U(h);
    card.style.padding = `${U(CARD.pad)} 0`;
    card.style.gap = U(TILE.gap);
    const paper = el('div', { class: 'rh-keepsake-paper' });
    card.append(paper);

    const tiles = choices.map((kind) => {
      const tile = el('button', {
        class: 'rh-keepsake-tile',
        type: 'button',
        'data-tap': 'keepsake',
        'data-correct': 'true',
        'data-kind': kind,
        'data-player': picker,
        'aria-label': kind,
      });
      tile.style.width = U(TILE.w);
      tile.style.height = U(TILE.h);
      const face = el('span', { class: 'rh-tile rh-keepsake-face' });
      const pic = el('span', { class: 'rh-keepsake-pic' });
      pic.style.width = U(PIC);
      pic.style.height = U(PIC);
      pic.innerHTML = keepsakeSvg(kind);
      tile.append(face, pic);
      card.append(tile);
      return tile;
    });
    stage.field.append(card);

    let settled = false;
    s.add(() => {
      card.remove();
      if (!settled) {
        settled = true;
        resolve(null);
      }
    });

    // A tap on the card itself does nothing, and never reaches the sleeping button underneath.
    s.listen(card, 'pointerdown', (ev: PointerEvent) => ev.stopPropagation());

    void popIn(card, s);

    // The middle tile is the one the hand shows (and picks, if nobody does).
    const shown = tiles[Math.floor((tiles.length - 1) / 2)];
    const hand = createDemoHand(card, s);
    const tilePoint = (tile: HTMLElement): { x: number; y: number } => {
      const c = card.getBoundingClientRect();
      const t = tile.getBoundingClientRect();
      return { x: (t.left + t.width * 0.62 - c.left) / stage.u, y: (t.top + t.height * 0.62 - c.top) / stage.u };
    };
    hand.loop(() => tilePoint(shown), { firstMs: HAND_FIRST_MS, everyMs: HAND_EVERY_MS });

    let ready = false;
    let picked = false;
    s.after(SETTLE_MS, () => (ready = true), 'anim');

    /** Where the drawing on `tile` stands, in field units, bottom-centre. */
    const fromOf = (tile: HTMLElement): KeepsakeFrom => {
      const pic = tile.querySelector('.rh-keepsake-pic') ?? tile;
      const r = pic.getBoundingClientRect();
      if (r.width > 0) {
        const p = stage.toField(r.left + r.width / 2, r.bottom);
        return { x: p.x, y: p.y, scale: r.width / stage.u / ART_BOX };
      }
      const x = (box.x0 + box.x1) / 2;
      return { x, y: CARD.bottom - h / 2 + PIC / 2, scale: PIC / ART_BOX };
    };

    const pick = async (tile: HTMLElement, demonstrated: boolean): Promise<void> => {
      if (picked || settled) return;
      picked = true;
      hand.stop();
      const kind = tile.dataset.kind as KeepsakeKind;
      tile.classList.add('is-picked');
      audio.sfx('pick', { pan: side === 'left' ? -0.6 : 0.6 });
      void press(tile, s);
      // Everything but the chosen drawing fades: the other tiles, the paper, the chosen tile's own paper.
      const fading: Element[] = [paper, ...tiles.filter((t) => t !== tile), ...tile.querySelectorAll('.rh-keepsake-face')];
      for (const node of fading) void animate(node, [{ opacity: 1 }, { opacity: 0 }], { duration: 360, easing: EASE }, s);
      await s.wait(440);

      // The pick: the caller stores it and the keepsake sets off from this very spot, so the card can go at once.
      const from = fromOf(tile);
      settled = true;
      try {
        opts.onPick(kind, from, demonstrated);
      } finally {
        s.dispose();
        resolve(kind);
      }
    };

    for (const tile of tiles) {
      onTap(
        tile,
        () => {
          if (ready) void pick(tile, false);
        },
        s,
      );
    }

    // Nobody tapped: the hand taps the middle tile, and that is the pick.
    s.after(AUTO_PICK_MS, () => {
      if (picked) return;
      picked = true; // no tap may sneak in while the hand is on its way
      const p = tilePoint(shown);
      void hand.tap(p.x, p.y);
      // The tile goes down just as the finger does.
      void s.wait(HAND_PRESS_MS).then(() => {
        picked = false;
        void pick(shown, true);
      });
    });
  });
}

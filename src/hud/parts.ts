/**
 * The smaller HUD parts: half zones, turn banners, star rail, lock, caption,
 * announcement card, count pop and the flying star. Views only.
 */
import { iconSvg, PALM, palmSvg, starStopSvg, starSvg } from '../art';
import { audio } from '../audio';
import { line } from '../content/lines';
import { animate, EASE, EASE_OUT, fade, motion } from '../core/anim';
import { at, el, sprite, U } from '../core/dom';
import { onHold, onTap } from '../core/input';
import { stage } from '../core/stage';
import type { Scope } from '../core/time';
import { PLAYERS, type PlayerId, type Side, type TripDecor, type Who } from '../core/types';
import { nameOf, sideOf } from '../state';
import { characterSvg, photoOf } from '../ui/character';
import { popIn, popOut } from '../ui/fx';
import { starOwners } from '../engine';
import { FIELD, ZONES } from '../world/layout';
import { once, transient } from './transient';

export interface Point {
  x: number;
  y: number;
}

/**
 * Shrink one line of text until it fits its box. Sizes in design units.
 * The text is measured in fractional pixels and is given a little room to
 * spare, so the CSS ellipsis is only ever the fallback at the smallest size.
 */
function fitText(node: HTMLElement, base: number, min: number): void {
  node.style.fontSize = U(base);
  const range = document.createRange();
  range.selectNodeContents(node);
  const box = (): number => node.getBoundingClientRect().width;
  const need = (): number => range.getBoundingClientRect().width;
  let size = base;
  let w = need();
  let room = box();
  // A box that hugs its text is as wide as the text; only a held-back box is narrower.
  // A few rounds are enough: the first lands close, the rest absorb rounding.
  for (let i = 0; i < 8 && room > 2 && w > room + 0.05 && size > min; i++) {
    size = Math.max(min, Math.min(size - 0.5, Math.floor(((size * (room - 1.5)) / w) * 2) / 2));
    node.style.fontSize = U(size);
    w = need();
    room = Math.max(room, box());
  }
  range.detach();
}

/* ---------- Half zones ---------- */

export interface HalfZones {
  /** Fires on every pointer down on a half that is not covered by a button. The point is in field units. */
  onPress(fn: (side: Side, point: Point, ev: PointerEvent) => void): () => void;
  /**
   * Marks which half is live (`data-active`); nothing visible changes. 'both' is a lone rider's:
   * every spot on the screen counts, the scenery beside the field included.
   */
  setActive(side: Side | 'both' | null): void;
}

export function createHalfZones(scope: Scope, layer: HTMLElement): HalfZones {
  const handlers = new Set<(side: Side, point: Point, ev: PointerEvent) => void>();
  const zones = (['left', 'right'] as const).map((side) => {
    const b = el('button', {
      class: 'hud-half',
      type: 'button',
      tabindex: -1,
      'aria-hidden': 'true',
      'data-tap': 'half',
      'data-side': side,
      'data-active': 'false',
    });
    onTap(
      b,
      (ev) => {
        const r = b.getBoundingClientRect();
        // A keyboard press has no position: report the middle of the half.
        const real = ev.clientX !== 0 || ev.clientY !== 0;
        const point = real
          ? stage.toField(ev.clientX, ev.clientY)
          : stage.toField(r.left + r.width / 2, r.top + r.height / 2);
        for (const fn of [...handlers]) fn(side, point, ev);
      },
      scope,
    );
    layer.append(b);
    scope.add(() => b.remove());
    return b;
  });
  return {
    onPress(fn) {
      handlers.add(fn);
      return () => handlers.delete(fn);
    },
    setActive(side) {
      for (const b of zones) {
        b.dataset.active = String(side === 'both' || b.dataset.side === side);
        b.classList.toggle('is-wide', side === 'both');
      }
    },
  };
}

/* ---------- Turn banners ---------- */

export type BannerMode = 'hidden' | 'turn' | 'star' | 'title';

export interface Banner {
  set(player: PlayerId, mode: BannerMode): void;
  /** Show exactly these players' banners (null hides both). */
  show(who: Who | null, mode: 'turn' | 'star'): void;
  /** A tap on a banner in 'title' mode. */
  onRide(fn: (player: PlayerId) => void): () => void;
  refresh(decor: TripDecor | null): void;
}

export function createBanner(scope: Scope, layer: HTMLElement): Banner {
  const handlers = new Set<(player: PlayerId) => void>();
  const make = (player: PlayerId) => {
    const portrait = el('span', { class: 'hud-banner__portrait hud-flip' });
    const photo = el('span', { class: 'hud-banner__photo' });
    const name = el('span', { class: 'hud-banner__name' });
    const star = el('span', { class: 'hud-banner__icon hud-banner__icon--star' });
    star.innerHTML = starSvg(player, true);
    const swap = el('span', { class: 'hud-banner__icon hud-banner__icon--swap' });
    swap.innerHTML = iconSvg('swap');
    const pill = el('span', { class: 'hud-banner__pill' }, [portrait, photo, name, star, swap]);
    const node = el('button', { class: 'hud-banner', type: 'button', 'data-player': player, 'data-mode': 'hidden' }, [pill]);
    node.disabled = true;
    node.style.opacity = '0';
    layer.append(node);
    scope.add(() => node.remove());
    const b = { player, node, portrait, photo, name, mode: 'hidden' as BannerMode, run: null as Scope | null };
    onTap(
      node,
      () => {
        if (b.mode !== 'title') return;
        for (const fn of [...handlers]) fn(player);
      },
      scope,
    );
    return b;
  };
  const banners = { p1: make('p1'), p2: make('p2') };
  const OFF = `translateY(${U(-64)})`;

  const set = (player: PlayerId, mode: BannerMode): void => {
    const b = banners[player];
    if (b.mode === mode) return;
    const was = b.mode;
    b.mode = mode;
    b.node.dataset.mode = mode;
    b.node.disabled = mode !== 'title';
    if (mode === 'title') b.node.dataset.tap = 'ride';
    else delete b.node.dataset.tap;
    if (mode !== 'hidden') fitText(b.name, 22, 12);
    if (mode !== 'hidden' && was !== 'hidden') return;
    b.run?.dispose();
    const s = (b.run = transient(scope));
    const shown = mode !== 'hidden';
    const from = motion.reduced ? 'none' : OFF;
    void animate(
      b.node,
      shown
        ? [
            { transform: from, opacity: 0 },
            { transform: 'none', opacity: 1 },
          ]
        : [
            { transform: 'none', opacity: 1 },
            { transform: from, opacity: 0 },
          ],
      { duration: 400, easing: shown ? EASE_OUT : EASE },
      s,
    );
    // The resting style is in place at once, so an interrupted slide still ends in the right spot.
    b.node.style.transform = shown ? 'none' : from;
    b.node.style.opacity = shown ? '1' : '0';
  };

  const refresh = (decor: TripDecor | null): void => {
    for (const p of PLAYERS) {
      const b = banners[p];
      const side = sideOf(p);
      const z = side === 'left' ? ZONES.bannerLeft : ZONES.bannerRight;
      b.node.dataset.side = side;
      b.node.style.left = U(z.x);
      b.node.style.top = U(z.y);
      b.portrait.dataset.side = side;
      const pic = photoOf(p);
      b.portrait.innerHTML = characterSvg(p, { decor, photo: !pic });
      b.photo.style.backgroundImage = pic ? `url("${pic}")` : '';
      b.photo.classList.toggle('has-photo', !!pic);
      b.name.textContent = nameOf(p);
      b.node.setAttribute('aria-label', nameOf(p));
      fitText(b.name, 22, 12);
    }
  };
  refresh(null);

  return {
    set,
    show(who, mode) {
      for (const p of PLAYERS) set(p, who === p || who === 'both' ? mode : 'hidden');
    },
    onRide(fn) {
      handlers.add(fn);
      return () => handlers.delete(fn);
    },
    refresh,
  };
}

/* ---------- Star rail ---------- */

export interface StarRail {
  setOwners(owners: Who[]): void;
  /** The first n slots are gold, the rest empty. No animation. */
  setEarned(n: number): void;
  /** Fill slot i with a small pulse. */
  land(i: number): void;
  /** The star in slot i has left the rail: the whole slot fades away (it comes back with the next setEarned). */
  take(i: number): void;
  /** Centre of slot i in field units. */
  slotPoint(i: number): Point;
  setVisible(on: boolean): void;
}

/** Six stars a trip; a trip saved before there were places has five, and then the sixth slot is not there. */
const RAIL_SLOTS = 6;
const RAIL_STAR: Record<number, number> = { 5: 30, 6: 27 };

export function createStarRail(scope: Scope, layer: HTMLElement): StarRail {
  const z = ZONES.rail;
  const root = el('div', { class: 'hud-rail', 'data-visible': 'true', 'data-earned': '0' });
  root.style.left = U(z.x);
  root.style.top = U(z.y);
  root.style.width = U(z.w);
  root.style.height = U(z.h);
  const slots = Array.from({ length: RAIL_SLOTS }, (_, i) => {
    const empty = el('span', { class: 'hud-rail__empty' });
    const full = el('span', { class: 'hud-rail__full' });
    const slot = el('div', { class: 'hud-rail__slot', 'data-slot': i, 'data-filled': 'false' }, [empty, full]);
    root.append(slot);
    return { slot, empty, full };
  });
  layer.append(root);
  scope.add(() => root.remove());

  const count = (): void => {
    root.dataset.earned = String(slots.filter((s) => s.slot.dataset.filled === 'true' && s.slot.dataset.gone !== 'true').length);
  };
  const fill = (i: number, on: boolean): void => {
    const s = slots[i];
    if (!s) return;
    s.slot.dataset.filled = String(on);
    count();
  };
  let shown = RAIL_SLOTS;
  const size = (): number => RAIL_STAR[shown] ?? 27;
  const setOwners = (owners: Who[]): void => {
    shown = Math.min(RAIL_SLOTS, Math.max(5, owners.length));
    slots.forEach((s, i) => {
      s.slot.style.display = i < shown ? '' : 'none';
      s.slot.style.width = s.slot.style.height = U(size());
      const owner = owners[i] ?? 'both';
      s.slot.dataset.owner = owner;
      s.empty.innerHTML = starSvg(owner, false);
      s.full.innerHTML = starSvg(owner, true);
    });
  };
  setOwners(starOwners(null));

  return {
    setOwners,
    setEarned(n) {
      slots.forEach((s, i) => {
        s.slot.dataset.gone = 'false';
        fill(i, i < n);
      });
    },
    land(i) {
      const s = slots[i];
      if (!s) return;
      fill(i, true);
      audio.sfx('starLand');
      if (motion.reduced) {
        once(scope, (fx) => fade(s.full, 1, 300, fx));
        return;
      }
      once(scope, (fx) =>
        animate(
          s.slot,
          [{ transform: 'scale(1)' }, { transform: 'scale(1.3)', offset: 0.4 }, { transform: 'scale(1)' }],
          { duration: 480, easing: EASE, hold: false },
          fx,
        ),
      );
    },
    take(i) {
      const s = slots[i];
      if (!s) return;
      // No empty outline is left behind: a star that flies home has not been un-earned.
      s.slot.dataset.gone = 'true';
      count();
    },
    slotPoint(i) {
      const star = size();
      const gap = (z.w - shown * star) / (shown - 1);
      const k = Math.max(0, Math.min(shown - 1, i));
      return { x: z.x + star / 2 + k * (star + gap), y: z.y + z.h / 2 };
    },
    setVisible(on) {
      root.dataset.visible = String(on);
    },
  };
}

/* ---------- Lock and the muted-speaker mark ---------- */

// 46 units high so the hold area is 44 px even on the smallest screen (scale 0.96).
const LOCK = { w: 52, h: 46, ring: 28 } as const;

export function createLock(scope: Scope, layer: HTMLElement, onLock: () => void): void {
  const c = ZONES.lock;
  const ring = el('span', { class: 'hud-lock__ring' });
  const fillEl = el('span', { class: 'hud-lock__fill' });
  const icon = el('span', { class: 'hud-lock__icon' });
  icon.innerHTML = iconSvg('lock');
  const button = el('button', { class: 'hud-lock', type: 'button', 'data-tap': 'lock', 'aria-label': 'grown-ups' }, [
    fillEl,
    ring,
    icon,
  ]);
  // The hold area starts at the top edge of the field; the icon stays centred on the zone point.
  const top = Math.max(0, c.y - LOCK.h / 2);
  button.style.left = U(c.x - LOCK.w / 2);
  button.style.top = U(top);
  const cy = c.y - top;
  ring.style.top = fillEl.style.top = U(cy - LOCK.ring / 2);
  icon.style.top = U(cy - 8.5);

  const reset = (): void => {
    button.classList.remove('is-holding');
    fillEl.style.transform = 'scale(0)';
  };
  onHold(
    button,
    {
      duration: 3000,
      onStart: () => button.classList.add('is-holding'),
      onProgress: (f) => {
        fillEl.style.transform = `scale(${f.toFixed(3)})`;
      },
      onCancel: reset,
      onDone: () => {
        reset();
        onLock();
      },
    },
    scope,
  );

  const muted = el('span', { class: 'hud-muted', 'data-on': 'false', 'aria-hidden': 'true' });
  muted.innerHTML = iconSvg('muted');
  muted.style.left = U(c.x + 20);
  muted.style.top = U(c.y - 8);
  scope.add(audio.onAvailability((ok) => (muted.dataset.on = String(!ok))));
  // Every touch is a chance to wake the sound (iOS needs a gesture).
  scope.listen(document, 'pointerdown', () => audio.unlock(), { capture: true, passive: true });

  layer.append(button, muted);
  scope.add(() => {
    button.remove();
    muted.remove();
  });
}

/* ---------- The menu button ---------- */

export interface MenuButton {
  setVisible(on: boolean): void;
}

/** Two soft bars in a paper disc: the way out of a trip, on every screen of it. */
export function createMenuButton(scope: Scope, layer: HTMLElement, onMenu: () => void): MenuButton {
  const z = ZONES.menu;
  const icon = el('span', { class: 'hud-menu__icon' });
  icon.innerHTML = iconSvg('pause');
  const button = el('button', { class: 'hud-menu', type: 'button', 'data-tap': 'menu', 'aria-label': 'menu', hidden: true }, [icon]);
  button.style.left = U(z.x);
  button.style.top = U(z.y);
  button.style.width = U(z.w);
  button.style.height = U(z.h);
  onTap(button, () => onMenu(), scope);
  layer.append(button);
  scope.add(() => button.remove());
  return {
    setVisible(on) {
      button.hidden = !on;
    },
  };
}

/* ---------- Caption ---------- */

export type CaptionPlace = 'top' | 'low' | 'ground';

export interface Caption {
  /**
   * Show a line and say it (unless `say` is false). With `ms` it fades by itself after that much idle time.
   * `place` is 'top' by default, the standard place under the star rail. 'low' rests the line below the far
   * road, for when the convoy stands under the standard place; 'ground' rests it between the two big
   * buttons, for the arrival, where the roof and its stars fill the top.
   */
  show(lineId: string, opts?: { ms?: number; say?: boolean; place?: CaptionPlace }): void;
  hide(): void;
}

export function createCaption(scope: Scope, layer: HTMLElement): Caption {
  // One size of caption everywhere: the board uses the same large pill as the activities.
  const node = el('div', { class: 'rh-caption rh-caption--big rh-caption--top hud-caption', 'data-caption': '' });
  layer.append(node);
  scope.add(() => node.remove());
  let run: Scope | null = null;
  let shown = false;

  const hide = (): void => {
    if (!shown) return;
    shown = false;
    run?.dispose();
    const s = (run = transient(scope));
    node.dataset.caption = '';
    void fade(node, 0, 300, s);
    node.style.opacity = '0';
  };

  return {
    show(lineId, opts = {}) {
      const text = line(lineId);
      if (opts.say !== false) void audio.say(lineId);
      if (!text) {
        hide();
        return;
      }
      run?.dispose();
      const s = (run = transient(scope));
      const fresh = !shown || node.dataset.caption !== lineId;
      shown = true;
      node.textContent = text;
      node.dataset.caption = lineId;
      node.dataset.place = opts.place ?? 'top';
      fitCaption(node);
      if (fresh) void fade(node, 1, 300, s);
      node.style.opacity = '1';
      if (opts.ms !== undefined) s.after(opts.ms, hide);
    },
    hide,
  };
}

/** The caption's type size in units (`rh-caption--big`), and the least room it keeps from a big button. */
const CAPTION_SIZE = 28;
const CAPTION_GAP = 18;

/** A caption wider than its place shrinks instead of running off the screen or under a button. */
function fitCaption(node: HTMLElement): void {
  node.style.fontSize = '';
  // On the ground the line rests between the two big buttons.
  const units = node.dataset.place === 'ground' ? ZONES.goRight.x - (ZONES.goLeft.x + ZONES.goLeft.w) - 2 * CAPTION_GAP : FIELD.w - 24;
  const room = units * stage.u;
  const need = node.getBoundingClientRect().width;
  if (need > room) node.style.fontSize = U(Math.max(14, Math.floor((CAPTION_SIZE * room) / need)));
}

/* ---------- Announcement card ---------- */

export interface CardOpts {
  lineId: string;
  portrait?: PlayerId | 'both';
  star?: Who;
  /** How long the card rests before it leaves (default 2400 ms). */
  holdMs?: number;
  /** Rest a little lower, clear of a convoy (and its lifted star) on the far road. */
  low?: boolean;
  say?: boolean;
}

export interface Card {
  /** A calm card in the middle of the field. Resolves when it has gone (or was replaced or hidden). */
  show(opts: CardOpts): Promise<void>;
  hideNow(): void;
  refresh(decor: TripDecor | null): void;
}

export function createCard(scope: Scope, layer: HTMLElement): Card {
  const wrap = el('div', { class: 'hud-card-wrap' });
  layer.append(wrap);
  scope.add(() => wrap.remove());
  let run: Scope | null = null;
  let settle: (() => void) | null = null;
  let decor: TripDecor | null = null;

  const hideNow = (): void => {
    run?.dispose();
    run = null;
    wrap.textContent = '';
    const done = settle;
    settle = null;
    done?.();
  };

  return {
    show(opts) {
      hideNow();
      const pics = el('div', { class: 'hud-card__pics' });
      const players: PlayerId[] = opts.portrait === 'both' ? ['p1', 'p2'] : opts.portrait ? [opts.portrait] : [];
      // Portraits stand in seat order and look inwards.
      players.sort((a, b) => (sideOf(a) === 'left' ? -1 : 1) - (sideOf(b) === 'left' ? -1 : 1));
      const portraitOf = (p: PlayerId, flip: boolean): HTMLElement => {
        const holder = el('span', { class: 'hud-card__portrait hud-flip', 'data-side': flip ? 'right' : 'left' });
        holder.innerHTML = characterSvg(p, { decor });
        return holder;
      };
      const starEl = opts.star ? el('span', { class: 'hud-card__star' }) : null;
      if (starEl && opts.star) starEl.innerHTML = starStopSvg(opts.star);
      if (players.length === 2) {
        pics.append(portraitOf(players[0], false), starEl ?? '', portraitOf(players[1], true));
      } else {
        if (players.length === 1) pics.append(portraitOf(players[0], false));
        if (starEl) pics.append(starEl);
      }
      const text = el('div', { class: 'hud-card__text' }, [line(opts.lineId)]);
      const card = el('div', { class: 'rh-card hud-card', 'data-card': opts.lineId }, [
        pics.childNodes.length ? pics : null,
        text,
      ]);
      wrap.dataset.place = opts.low ? 'low' : 'mid';
      wrap.append(card);
      fitText(text, 28, 18);
      if (opts.say !== false) void audio.say(opts.lineId);
      const s = (run = transient(scope));
      return new Promise<void>((resolve) => {
        settle = resolve;
        void (async () => {
          await popIn(card, s);
          await s.wait(opts.holdMs ?? 2400);
          await popOut(card, s);
          if (run === s) hideNow();
        })();
      });
    },
    hideNow,
    refresh(next) {
      decor = next;
    },
  };
}

/* ---------- Count pop and flying star ---------- */

/** A big numeral that rises a little above a field point and fades. */
export function countPop(scope: Scope, layer: HTMLElement, n: number, x: number, y: number, player: PlayerId): void {
  const node = el('div', { class: 'hud-count', 'data-player': player, 'data-count': n }, [el('span', {}, [String(n)])]);
  // Keep the whole bubble inside the field.
  node.style.left = U(Math.max(34, Math.min(FIELD.w - 34, x)));
  node.style.top = U(Math.max(64, y));
  layer.append(node);
  const s = transient(scope);
  s.add(() => node.remove());
  const rise = motion.reduced ? 0 : 14;
  void (async () => {
    await animate(
      node,
      [
        { transform: motion.reduced ? 'none' : 'translateY(0.800rem) scale(0.6)', opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 300, easing: EASE_OUT },
      s,
    );
    await s.wait(520);
    await animate(
      node,
      [
        { transform: 'none', opacity: 1 },
        { transform: `translateY(${U(-rise)})`, opacity: 0 },
      ],
      { duration: 400, easing: EASE },
      s,
    );
    s.dispose();
  })();
}

/**
 * The picture of a high five: two open hands come together over a field
 * point, a small gold ring opens where they meet, and they fade. It is the
 * visible twin of the spoken "High five!".
 */
export function highFive(scope: Scope, layer: HTMLElement, x: number, y: number): void {
  const s = transient(scope);
  const apart = 46;
  // Together the hands lean in and overlap palm on palm, the way two raised hands meet.
  const gap = 13;
  const lean = -18;
  const hands = ([-1, 1] as const).map((dir) => {
    const node = sprite(palmSvg(), PALM.w, PALM.h, 0.5, 0.5);
    node.classList.add('hud-highfive');
    node.style.opacity = '0';
    layer.append(node);
    s.add(() => node.remove());
    // The left hand is the drawing as it is; the right one is its mirror image.
    const pose = (dx: number, tilt: number): string =>
      `translate(${U(x + dir * dx)}, ${U(y)}) rotate(${dir * tilt}deg) scaleX(${-dir})`;
    return { node, pose };
  });
  const ring = el('div', { class: 'hud-highfive-ring' });
  ring.style.opacity = '0';
  layer.append(ring);
  s.add(() => ring.remove());
  const ringAt = (scale: number): string => `translate(${U(x)}, ${U(y - 10)}) scale(${scale})`;

  void (async () => {
    if (motion.reduced) {
      await Promise.all(hands.map((h) => animate(h.node, [{ transform: h.pose(gap, lean), opacity: 0 }, { transform: h.pose(gap, lean), opacity: 1 }], { duration: 400 }, s)));
    } else {
      await Promise.all(
        hands.map((h) =>
          animate(
            h.node,
            [
              { transform: h.pose(apart, 6), opacity: 0 },
              { transform: h.pose(apart - 6, 4), opacity: 1, offset: 0.35 },
              { transform: h.pose(gap, lean), opacity: 1 },
            ],
            { duration: 600, easing: EASE },
            s,
          ),
        ),
      );
      void animate(ring, [{ transform: ringAt(0.4), opacity: 0.9 }, { transform: ringAt(1.5), opacity: 0 }], { duration: 600, easing: EASE }, s);
    }
    await s.wait(1300);
    await Promise.all(hands.map((h) => animate(h.node, [{ opacity: 1 }, { opacity: 0 }], { duration: 500, easing: EASE }, s)));
    s.dispose();
  })();
}

export interface FlyPoint extends Point {
  /** Star width in units (default 30, the rail size). */
  size?: number;
}

const FLY_BASE = 40;

/** A gold star flies along a soft arc between two field points. */
/** The size a flying star has unless it is told another. */
const FLY_REST = 30;
export function flyStar(
  scope: Scope,
  layer: HTMLElement,
  owner: Who,
  from: FlyPoint,
  to: FlyPoint,
  opts: { duration?: number } = {},
): Promise<void> {
  const node = sprite(starSvg(owner, true), FLY_BASE, FLY_BASE, 0.5, 0.5);
  node.classList.add('hud-fly');
  layer.append(node);
  const s = transient(scope);
  s.add(() => node.remove());
  const s0 = (from.size ?? FLY_REST) / FLY_BASE;
  const s1 = (to.size ?? FLY_REST) / FLY_BASE;
  const end = at(to.x, to.y, s1);
  let done: Promise<void>;
  if (motion.reduced) {
    node.style.transform = end;
    done = animate(node, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 }, s);
  } else {
    // Sample a quadratic curve that lifts over the straight line; timing eases in and out.
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    const lift = Math.min(70, 20 + dist * 0.18);
    const mx = (from.x + to.x) / 2;
    const my = Math.max(12, Math.min(from.y, to.y) - lift);
    const steps = 14;
    const frames: Keyframe[] = [];
    for (let i = 0; i <= steps; i++) {
      const lin = i / steps;
      const t = lin * lin * (3 - 2 * lin);
      const x = (1 - t) * (1 - t) * from.x + 2 * (1 - t) * t * mx + t * t * to.x;
      const y = (1 - t) * (1 - t) * from.y + 2 * (1 - t) * t * my + t * t * to.y;
      const grow = 1 + 0.2 * Math.sin(Math.PI * t);
      frames.push({ transform: at(x, y, (s0 + (s1 - s0) * t) * grow), opacity: 1, offset: lin });
    }
    done = animate(node, frames, { duration: opts.duration ?? 900, easing: 'linear' }, s);
  }
  return done.then(() => s.dispose());
}

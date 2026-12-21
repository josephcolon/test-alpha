/**
 * The big button each player owns. A pure view: it shows a state and reports
 * presses. What a press means is decided elsewhere.
 */
import { iconSvg } from '../art';
import { audio } from '../audio';
import { animate, EASE, EASE_OUT, motion } from '../core/anim';
import { el, U } from '../core/dom';
import { onTap } from '../core/input';
import type { Scope } from '../core/time';
import type { PlayerId, Roll, Side, TripDecor } from '../core/types';
import { sideOf } from '../state';
import { characterSvg, photoOf } from '../ui/character';
import { popIn, press as pressFx, wobble as wobbleFx } from '../ui/fx';
import { ZONES } from '../world/layout';
import { once, transient } from './transient';

export type GoState = 'hidden' | 'asleep' | 'buckle' | 'buckled' | 'go' | 'roll' | 'home';

export interface RollOpts {
  /** Show player one's roll as plain dots (the grown-up setting). Player two always gets dots. */
  plainDots: boolean;
}

export interface GoButton {
  readonly el: HTMLButtonElement;
  readonly player: PlayerId;
  readonly state: GoState;
  /** Show a state. `soloReady` brings the glow back on a buckled button. */
  setState(state: GoState, opts?: { soloReady?: boolean }): void;
  /** Fires on every pointer down in every state except hidden. Returns an unsubscribe function. */
  onPress(fn: (ev: PointerEvent) => void): () => void;
  /** The reveal: the button grows, the items appear one by one, it holds, then settles. Leaves state 'roll'. Always resolves. */
  showRoll(roll: Roll, opts: RollOpts): Promise<void>;
  /** Cold start: the roll face at once, with the first `done` items gold. Leaves state 'roll'. */
  setRoll(roll: Roll, done: number, opts: RollOpts): void;
  /** Turn the first `done` items gold. On the last hop a jewel roll shows its total. */
  markHops(done: number): void;
  /** "Not now": two small tilts. */
  wobble(): void;
  /** Tap feedback: a soft press. */
  press(): void;
  /** Centre of the button in field units. */
  center(): { x: number; y: number };
  /** Redraw the portrait and follow a side swap. */
  refresh(decor: TripDecor | null): void;
}

const GLOWS: readonly GoState[] = ['buckle', 'go', 'home'];
const AWAKE_BOB: readonly GoState[] = ['go', 'home'];

/** Belt halves, drawn pointing right (a) and left (b). viewBox 72 x 24. */
const STRAP_A =
  '<svg viewBox="0 0 72 24" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="5" width="52" height="14" rx="3" fill="#8d86a8"/><rect x="0" y="5" width="52" height="5" rx="2.5" fill="#fff" opacity="0.22"/><rect x="46" y="2" width="12" height="20" rx="4" fill="#fffaf0"/><rect x="56" y="7" width="13" height="10" rx="3.5" fill="#fffaf0"/><rect x="60" y="10" width="5" height="4" rx="2" fill="#8d86a8" opacity="0.55"/></svg>';
const STRAP_B =
  '<svg viewBox="0 0 72 24" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="5" width="52" height="14" rx="3" fill="#8d86a8"/><rect x="20" y="5" width="52" height="5" rx="2.5" fill="#fff" opacity="0.22"/><rect x="2" y="0" width="24" height="24" rx="7" fill="#ffd166"/><rect x="2" y="15" width="24" height="9" rx="4.500" fill="#f2b233"/><rect x="8" y="6" width="12" height="7" rx="3.500" fill="#fffaf0"/></svg>';

const JEWEL = (fill: string, shade: string): string =>
  `<svg viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg"><path d="M6.200 1.500 h7.600 a2 2 0 0 1 1.500 .7 l3.500 4.200 a2 2 0 0 1 0 2.600 l-7.300 8.700 a2 2 0 0 1 -3 0 L1.200 9 a2 2 0 0 1 0 -2.600 l3.500 -4.200 a2 2 0 0 1 1.500 -.7 z" fill="${fill}"/><path d="M1 7.700 h18 a2 2 0 0 1 -.2 1.300 l-7.300 8.700 a2 2 0 0 1 -3 0 L1.200 9 a2 2 0 0 1 -.2 -1.300 z" fill="${shade}"/><path d="M6.500 3.500 h4 l-1.500 2.500 h-4.500 z" fill="#fff" opacity="0.6"/></svg>`;
/** Jewel colours for the two groups of a sum (first group, second group). */
const JEWEL_COLORS: ReadonlyArray<[string, string]> = [
  ['#f7a8cf', '#e88bb9'],
  ['#7fd8d4', '#5cc2bd'],
];
const JEWEL_GOLD: [string, string] = ['#ffd166', '#f2b233'];

interface Face {
  roll: Roll;
  items: HTMLElement[];
  /** Things that appear together with item i (the plus sign). */
  extras: Map<number, HTMLElement>;
  text: HTMLElement;
  total: HTMLElement | null;
}

export function createGoButton(scope: Scope, layer: HTMLElement, player: PlayerId): GoButton {
  const portrait = el('span', { class: 'hud-go__portrait' });
  const flip = el('span', { class: 'hud-go__flip' });
  const bob = el('span', { class: 'hud-go__bob' }, [flip]);
  portrait.append(bob);

  const strapA = el('span', { class: 'hud-go__strap hud-go__strap--a' });
  strapA.innerHTML = STRAP_A;
  const strapB = el('span', { class: 'hud-go__strap hud-go__strap--b' });
  strapB.innerHTML = STRAP_B;
  const house = el('span', { class: 'hud-go__house' });
  house.innerHTML = iconSvg('home');
  const ribbon = el('span', { class: 'hud-go__ribbon' }, [el('span', { class: 'hud-go__label' }, ['GO']), house]);
  const clip = el('span', { class: 'hud-go__clip' }, [
    el('span', { class: 'hud-go__wash' }),
    el('span', { class: 'hud-go__belt' }, [strapA, strapB]),
    ribbon,
  ]);
  const check = el('span', { class: 'hud-go__mark hud-go__mark--check' });
  check.innerHTML = iconSvg('check');
  const zz = el('span', { class: 'hud-go__mark hud-go__mark--zz' });
  zz.innerHTML = iconSvg('zz');
  const face = el('span', { class: 'hud-go__face' });
  // The photo badge: big enough to find your own face, on the cushion's inner top corner.
  const photo = el('span', { class: 'hud-go__photo' });
  const pad = el('span', { class: 'hud-go__pad rh-cushion', 'data-player': player }, [
    el('span', { class: 'hud-go__shine' }),
    el('span', { class: 'hud-go__panel' }),
    face,
    el('span', { class: 'hud-go__disc' }),
    portrait,
    clip,
    check,
    zz,
    photo,
  ]);
  const fx = el('span', { class: 'hud-go__fx' }, [pad]);
  const scaleEl = el('span', { class: 'hud-go__scale' }, [fx]);
  const button = el('button', { class: 'hud-go', type: 'button', 'data-tap': 'go', 'data-player': player }, [scaleEl]);
  layer.append(button);
  scope.add(() => button.remove());

  let state: GoState = 'hidden';
  let side: Side = 'left';
  let current: Face | null = null;
  let run: Scope | null = null;
  let settle: (() => void) | null = null;
  const handlers = new Set<(ev: PointerEvent) => void>();

  onTap(
    button,
    (ev) => {
      if (state === 'hidden') return;
      for (const fn of [...handlers]) fn(ev);
    },
    scope,
  );

  const zone = (): { x: number; y: number; w: number; h: number } => (side === 'left' ? ZONES.goLeft : ZONES.goRight);

  /** Stop a running reveal and put the button back to its resting size. */
  const stopReveal = (): void => {
    run?.dispose();
    run = null;
    scaleEl.style.transform = '';
    button.classList.remove('is-grown');
    // An interrupted reveal leaves the finished face, never a half-hidden one.
    if (current) {
      for (const node of [...current.items, ...current.extras.values(), current.text]) {
        node.style.opacity = '';
        node.style.transform = '';
      }
    }
    const done = settle;
    settle = null;
    done?.();
  };

  const apply = (next: GoState, soloReady = false): void => {
    state = next;
    button.dataset.state = next;
    button.disabled = next === 'hidden';
    pad.classList.toggle('rh-glow', GLOWS.includes(next) || (next === 'buckled' && soloReady));
    portrait.classList.toggle('is-asleep', next === 'asleep');
    bob.classList.toggle('rh-bob', AWAKE_BOB.includes(next));
  };

  const item = (kind: 'dot' | 'jewel', group: number, size: number): HTMLElement => {
    const node = el('span', { class: 'hud-roll__item' });
    node.style.setProperty('--s', U(size));
    if (kind === 'dot') {
      node.append(el('span', { class: 'hud-roll__dot' }), el('span', { class: 'hud-roll__dot hud-roll__gold' }));
    } else {
      const base = el('span');
      base.innerHTML = JEWEL(...JEWEL_COLORS[group % JEWEL_COLORS.length]);
      const gold = el('span', { class: 'hud-roll__gold' });
      gold.innerHTML = JEWEL(...JEWEL_GOLD);
      node.append(base, gold);
    }
    return node;
  };

  const build = (roll: Roll, plainDots: boolean): Face => {
    face.textContent = '';
    const row = el('span', { class: 'hud-roll__items' });
    const items: HTMLElement[] = [];
    const extras = new Map<number, HTMLElement>();
    let text: HTMLElement;
    let total: HTMLElement | null = null;
    const parts = roll.parts;
    const jewels = roll.player === 'p1' && !plainDots && !!parts;
    if (jewels && parts) {
      const size = roll.value >= 4 ? 17 : 20;
      parts.forEach((count, g) => {
        if (g === 1) {
          const plus = el('span', { class: 'hud-roll__plus' }, ['+']);
          extras.set(items.length, plus);
          row.append(plus);
        }
        const group = el('span', { class: 'hud-roll__group' });
        for (let i = 0; i < count; i++) {
          const node = item('jewel', g, size);
          items.push(node);
          group.append(node);
        }
        row.append(group);
      });
      total = el('span', { class: 'hud-roll__total', hidden: true }, [`\u00a0=\u00a0${roll.value}`]);
      text = el('span', { class: 'hud-roll__eq' }, [`${parts[0]}\u00a0+\u00a0${parts[1]}`, total]);
    } else {
      const size = roll.value >= 4 ? 18 : 24;
      row.style.gap = U(roll.value >= 4 ? 4 : 6);
      for (let i = 0; i < roll.value; i++) {
        const node = item('dot', 0, size);
        items.push(node);
        row.append(node);
      }
      text = el('span', { class: 'hud-roll__num' }, [String(roll.value)]);
    }
    face.dataset.kind = jewels ? 'jewels' : 'dots';
    face.append(row, text);
    current = { roll, items, extras, text, total };
    return current;
  };

  const mark = (done: number, lively: boolean): void => {
    const f = current;
    if (!f) return;
    f.items.forEach((node, i) => {
      const on = i < done;
      const was = node.classList.contains('is-done');
      node.classList.toggle('is-done', on);
      if (on && !was && lively && !motion.reduced) {
        once(scope, (fx) =>
          animate(
            node,
            [{ transform: 'scale(1)' }, { transform: 'scale(1.25)', offset: 0.45 }, { transform: 'scale(1)' }],
            { duration: 320, easing: EASE, hold: false },
            fx,
          ),
        );
      }
    });
    if (f.total) {
      const show = done >= f.roll.value;
      const was = !f.total.hidden;
      f.total.hidden = !show;
      if (show && !was && lively) {
        const total = f.total;
        once(scope, (fx) => popIn(total, fx, 300));
      }
    }
    button.dataset.hops = String(Math.max(0, Math.min(done, f.items.length)));
  };

  const reveal = async (f: Face, s: Scope): Promise<void> => {
    const hidden: HTMLElement[] = [...f.items, ...f.extras.values(), f.text];
    for (const node of hidden) node.style.opacity = '0';
    button.classList.add('is-grown');
    audio.sfx('roll');
    if (motion.reduced) await s.wait(300);
    else await animate(scaleEl, [{ transform: 'scale(1)' }, { transform: 'scale(1.5)' }], { duration: 450, easing: EASE_OUT }, s);
    for (let i = 0; i < f.items.length; i++) {
      const extra = f.extras.get(i);
      if (extra) void popIn(extra, s, 300);
      void popIn(f.items[i], s, 300);
      await s.wait(340);
    }
    await popIn(f.text, s, 300);
    // Long enough to count the dots (or the jewels) aloud before the button settles.
    await s.wait(1700);
    if (!motion.reduced) {
      await animate(scaleEl, [{ transform: 'scale(1.5)' }, { transform: 'scale(1)' }], { duration: 450, easing: EASE }, s);
    }
  };

  const api: GoButton = {
    el: button,
    player,
    get state() {
      return state;
    },
    setState(next, opts) {
      stopReveal();
      // There is no roll to show until showRoll or setRoll has built one.
      if (next === 'roll' && !current) return;
      apply(next, opts?.soloReady ?? false);
    },
    onPress(fn) {
      handlers.add(fn);
      return () => handlers.delete(fn);
    },
    showRoll(roll, opts) {
      stopReveal();
      const f = build(roll, opts.plainDots);
      mark(0, false);
      apply('roll');
      const s = (run = transient(scope));
      return new Promise<void>((resolve) => {
        settle = resolve;
        void reveal(f, s).then(() => {
          if (run === s) stopReveal();
        });
      });
    },
    setRoll(roll, done, opts) {
      stopReveal();
      build(roll, opts.plainDots);
      mark(done, false);
      apply('roll');
    },
    markHops(done) {
      mark(done, true);
    },
    wobble() {
      once(scope, (s) => wobbleFx(fx, s));
    },
    press() {
      once(scope, (s) => pressFx(fx, s));
    },
    center() {
      const z = zone();
      return { x: z.x + z.w / 2, y: z.y + z.h / 2 };
    },
    refresh(decor) {
      side = sideOf(player);
      const z = zone();
      button.dataset.side = side;
      button.style.left = U(z.x);
      button.style.top = U(z.y);
      portrait.dataset.side = side;
      const pic = photoOf(player);
      flip.innerHTML = characterSvg(player, { decor, photo: !pic });
      photo.style.backgroundImage = pic ? `url("${pic}")` : '';
      photo.classList.toggle('has-photo', !!pic);
    },
  };

  apply('hidden');
  api.refresh(null);
  return api;
}

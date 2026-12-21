/**
 * The arrival: a slow ritual, not a fanfare. The truck is parked and tucked
 * in, the unicorn walks to its stable and hangs up its crown, the five stars
 * settle over the roof and the windows begin to glow.
 *
 * Presentational only: the caller decides when each step plays and what the
 * caption says (see `onBeat`). Every position comes from the art anchors
 * (ARRIVAL, KEEPSAKE_SLOTS) so the scene follows the drawing.
 */
import './arrival.css';
import {
  ARRIVAL,
  arrivalLightsSvg,
  arrivalSvg,
  BLANKET,
  blanketSvg,
  CHAR,
  CROWN,
  crownSvg,
  garageDoorSvg,
  KEEPSAKE_SLOTS,
  keepsakeSvg,
  mirrorX,
  starSvg,
} from '../art';
import { audio } from '../audio';
import { animate, EASE, EASE_OUT, motion } from '../core/anim';
import { at, el, sprite, U } from '../core/dom';
import { stage } from '../core/stage';
import type { Scope } from '../core/time';
import type { KeepsakeKind, TripDecor, Who } from '../core/types';
import { onStateChange, rides, sideOf, state } from '../state';
import { characterSvg } from '../ui/character';
import { FIELD, ZONES } from '../world/layout';

export type ArrivalStep = 'garage' | 'stable' | 'stars' | 'rest';
/**
 * Moments the caller may caption:
 * parked (the truck has stopped), door (the door starts down), blanket (the
 * blanket has landed), stabled (the unicorn has stopped), crown (the crown is
 * on its hook), stars (the first star sets off), glow (the windows light up).
 */
export type ArrivalBeat = 'parked' | 'door' | 'blanket' | 'stabled' | 'crown' | 'stars' | 'glow';

export interface ArrivalScene {
  readonly el: HTMLElement;
  /**
   * Cold start: draw the scene as it is when that step begins (earlier steps
   * already done). `owners` colours the roof stars when starting at 'rest'.
   */
  show(step: ArrivalStep, owners?: Who[]): void;
  enter(): Promise<void>;
  leave(): Promise<void>;
  playGarage(): Promise<void>;
  playStable(): Promise<void>;
  playStars(from: Array<{ x: number; y: number }>, owners: Who[]): Promise<void>;
  /** The resting loop: the window glow breathes very slowly, everyone asleep, stars on the roof. */
  rest(): void;
  /**
   * A keepsake has just been picked: `add` stores it (synchronously), and it
   * floats from `from` (bottom-centre, field units, scale of the 60-unit box)
   * to its slot by the house, where it stays. Resolves when it has landed.
   */
  flyKeepsake(from: { x: number; y: number; scale: number }, add: () => void): Promise<void>;
  /** Resolves once no keepsake is in flight (at once when none is). */
  keepsakeLanded(): Promise<void>;
  /**
   * Softly hide the keepsakes already standing under `box` (field units), so
   * that a card standing over them never leaves a stray corner poking out;
   * null shows them again.
   */
  veilKeepsakes(box: { x0: number; x1: number; y0: number; y1: number } | null): void;
}

const FADE_MS = 800;
const DRIVE_MS = 2000;
const DOOR_MS = 1100;
const BLANKET_MS = 900;
const WALK_MS = 2400;
const CROWN_MS = 1000;
const STAR_MS = 1200;
const STAR_GAP_MS = 300;
const GLOW_MS = 1500;
const KEEPSAKE_FLY_MS = 1500;
/** How high a keepsake's path arcs above the higher of its two ends (field units). */
const KEEPSAKE_ARC = 46;
/** A keepsake lands this much bigger than its slot (never bigger than it was on its tile), then settles to size. */
const KEEPSAKE_LAND_GROW = 1.6;
const KEEPSAKE_SETTLE_MS = 700;
/** It stays big while the ring glows, then settles. */
const KEEPSAKE_SETTLE_DELAY_MS = 600;
/** The soft ring that shows where a keepsake has landed. */
const KEEPSAKE_RING_MS = 1600;
const KEEPSAKE_RING_MIN = 52;

const STAR_BOX = 40;
/** Roof stars are a little smaller than their box so that neighbours never touch. */
const STAR_ROOF_SCALE = 0.8;
const STAR_START_SCALE = 0.62;
/** The crown on its hook, relative to the unicorn's own scale. */
const CROWN_HOOK_SCALE = 0.62;
/** Star owners in the usual order, for a cold start at 'rest' without owners. */
const DEFAULT_OWNERS: Who[] = ['p2', 'p1', 'p2', 'p1', 'both'];

const STEP_NAMES: readonly ArrivalStep[] = ['garage', 'stable', 'stars', 'rest'];
const STEP_INDEX: Record<ArrivalStep, number> = { garage: 0, stable: 1, stars: 2, rest: 3 };

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export function createArrivalScene(
  scope: Scope,
  opts: { decor: TripDecor; onBeat?(beat: ArrivalBeat): void },
): ArrivalScene {
  const mirrored = sideOf('p1') === 'right';
  const mx = (x: number): number => mirrorX(x, mirrored);
  const beat = (b: ArrivalBeat): void => opts.onBeat?.(b);
  /** Pan cues gently towards the side of the house they happen on. */
  const panAt = (x: number): number => clamp((x - FIELD.w / 2) / (FIELD.w / 2), -1, 1) * 0.6;

  /* ---------- Build ---------- */

  const root = el('div', { class: 'rh-arrival-scene', 'data-scene': 'arrival', 'aria-hidden': 'true' });
  root.dataset.mirrored = String(mirrored);

  const bg = el('div', { class: 'stage-fill rh-arrival-bg' });
  bg.innerHTML = arrivalSvg({ mirrored });
  const lights = el('div', { class: 'stage-fill rh-arrival-glow' });
  lights.innerHTML = arrivalLightsSvg({ mirrored });
  const keepsBack = el('div', { class: 'rh-arrival-keeps' });
  const keepsFront = el('div', { class: 'rh-arrival-keeps' });

  // Characters stand on the ground line; they face right unless flipped.
  const charAnchorY = CHAR.groundY / CHAR.h;
  const half = (scale: number): number => (CHAR.w * scale) / 2;
  /**
   * Keep a whole character inside the field, whatever the anchor says, with a
   * little air at the edge: on the smallest screen the field is the whole
   * width, and a tail or ladder flush with the glass reads as cut off.
   */
  const EDGE_AIR = 14;
  const insideX = (x: number, scale: number): number =>
    clamp(x, half(scale) + EDGE_AIR, FIELD.w - half(scale) - EDGE_AIR);

  const truckScale = ARRIVAL.truck.scale;
  const truckFlip = !mirrored; // drives towards the garage
  const truckFrom = at(insideX(mx(ARRIVAL.truck.from.x), truckScale), ARRIVAL.truck.from.y, truckScale, truckFlip);
  const truckParked = at(mx(ARRIVAL.truck.parked.x), ARRIVAL.truck.parked.y, truckScale, truckFlip);
  const truck = sprite(characterSvg('p2', { decor: opts.decor }), CHAR.w, CHAR.h, 0.5, charAnchorY);
  truck.classList.add('rh-arrival-truck');

  const uniScale = ARRIVAL.unicorn.scale;
  const uniFlip = mirrored; // walks towards the stable
  const uniFromX = insideX(mx(ARRIVAL.unicorn.from.x), uniScale);
  const uniStableX = mx(ARRIVAL.unicorn.stable.x);
  const uniFrom = at(uniFromX, ARRIVAL.unicorn.from.y, uniScale, uniFlip);
  const uniStable = at(uniStableX, ARRIVAL.unicorn.stable.y, uniScale, uniFlip);
  const unicorn = sprite('', CHAR.w, CHAR.h, 0.5, charAnchorY);
  unicorn.classList.add('rh-arrival-unicorn');
  const drawUnicorn = (noCrown: boolean): void => {
    unicorn.innerHTML = characterSvg('p1', { decor: opts.decor, noCrown });
  };

  // The door lives in a window the size of the garage opening, so that it can slide in from above.
  const g = ARRIVAL.garage;
  const garage = el('div', { class: 'rh-arrival-garage' });
  garage.style.left = U(mirrored ? FIELD.w - g.x - g.w : g.x);
  garage.style.top = U(g.y);
  garage.style.width = U(g.w);
  garage.style.height = U(g.h);
  const door = el('div', { class: 'rh-arrival-door' });
  door.innerHTML = garageDoorSvg();
  garage.append(door);
  const doorUp = `translateY(${U(-g.h)})`;
  const doorDown = `translateY(${U(-g.h + ARRIVAL.doorDrop)})`;

  const blanket = sprite(blanketSvg(), BLANKET.w, BLANKET.h, 0.5, 0.5);
  blanket.classList.add('rh-arrival-blanket');
  const blanketFrom = { x: mx(ARRIVAL.blanket.from.x), y: ARRIVAL.blanket.from.y };
  const blanketTo = { x: mx(ARRIVAL.blanket.to.x), y: ARRIVAL.blanket.to.y };

  // The crown that travels is the one the unicorn wears.
  const crown = sprite(crownSvg(opts.decor.unicorn.crown ?? 'default', rides().p1), CROWN.w, CROWN.h, 0.5, 0.5);
  crown.classList.add('rh-arrival-crown');
  const hookScale = CROWN_HOOK_SCALE * uniScale;
  const crownOnHook = at(mx(ARRIVAL.crownHook.x), ARRIVAL.crownHook.y, hookScale);

  const roof = ARRIVAL.roofStars.map((p) => ({ x: mx(p.x), y: p.y })).sort((a, b) => a.x - b.x);
  const starLayer = el('div', { class: 'rh-arrival-stars' });
  let stars: HTMLDivElement[] = [];

  root.append(bg, lights, keepsBack, truck, garage, blanket, unicorn, crown, keepsFront, starLayer);
  stage.field.append(root);
  scope.add(() => root.remove());

  /* ---------- Keepsakes ---------- */

  /** Keepsakes from this index on are in flight, and drawn by the flight until they land. */
  let flyingFrom: number | null = null;
  let landing: Promise<void> = Promise.resolve();
  type Box = { x0: number; x1: number; y0: number; y1: number };
  /** While a card stands over the garden, the keepsakes under it are hidden. */
  let veil: Box | null = null;
  const VEIL_MARGIN = 4;
  const underVeil = (x: number, y: number, scale: number): boolean => {
    if (!veil) return false;
    const half = 30 * scale;
    return x + half > veil.x0 - VEIL_MARGIN && x - half < veil.x1 + VEIL_MARGIN && y > veil.y0 - VEIL_MARGIN && y - 60 * scale < veil.y1 + VEIL_MARGIN;
  };

  const underVeilNode = (node: HTMLElement): boolean => {
    const [x = 0, y = 0, sc = 0] = (node.dataset.at ?? '').split(' ').map(Number);
    return underVeil(x, y, sc);
  };

  const drawKeepsakes = (): void => {
    keepsBack.replaceChildren();
    keepsFront.replaceChildren();
    for (const [i, k] of state.progress.keepsakes.entries()) {
      if (flyingFrom !== null && i >= flyingFrom) continue;
      const slot = KEEPSAKE_SLOTS.arrival[k.kind]?.[k.slot];
      if (!slot) continue;
      const s = sprite(keepsakeSvg(k.kind), 60, 60, 0.5, 1);
      s.dataset.keepsake = k.kind;
      s.style.transform = at(mx(slot.x), slot.y, slot.scale);
      s.dataset.at = `${mx(slot.x)} ${slot.y} ${slot.scale}`;
      if (underVeil(mx(slot.x), slot.y, slot.scale)) {
        s.style.opacity = '0';
        s.dataset.veiled = 'true';
      }
      // Things standing in front of the ground line are nearer than the characters.
      (slot.y > ARRIVAL.groundY ? keepsFront : keepsBack).append(s);
    }
  };
  drawKeepsakes();
  scope.add(onStateChange(drawKeepsakes));

  /* ---------- State ---------- */

  let run = scope.child();
  let done = 0; // how many steps have finished (0..3)
  const busy: Partial<Record<'garage' | 'stable' | 'stars', Promise<void>>> = {};
  /** `data-step` always follows `done`, so it can never go backwards when steps overlap. */
  const setDone = (n: number): void => {
    done = n;
    root.dataset.step = STEP_NAMES[n];
  };
  const advance = (n: number): void => setDone(Math.max(done, n));

  const setStars = (owners: Who[], onRoof: boolean): void => {
    starLayer.replaceChildren();
    stars = roof.map((p, i) => {
      const s = sprite(starSvg(owners[i] ?? 'both', true), STAR_BOX, STAR_BOX, 0.5, 0.5);
      s.classList.add('rh-arrival-star');
      s.style.transform = at(p.x, p.y, STAR_ROOF_SCALE);
      s.style.opacity = onRoof ? '1' : '0';
      starLayer.append(s);
      return s;
    });
  };

  const show = (step: ArrivalStep, owners: Who[] = DEFAULT_OWNERS): void => {
    run.dispose();
    run = scope.child();
    for (const k of Object.keys(busy) as Array<keyof typeof busy>) delete busy[k];
    const n = STEP_INDEX[step];
    setDone(n);

    // Garage
    truck.classList.remove('is-rolling');
    truck.classList.toggle('is-lit', n < 1);
    truck.classList.toggle('is-asleep', n >= 1);
    truck.style.transform = n >= 1 ? truckParked : truckFrom;
    door.style.transform = n >= 1 ? doorDown : doorUp;
    blanket.style.transform = at(blanketTo.x, blanketTo.y);
    blanket.style.opacity = n >= 1 ? '1' : '0';

    // Stable
    drawUnicorn(n >= 2);
    unicorn.classList.remove('is-walking');
    unicorn.classList.toggle('is-asleep', n >= 2);
    unicorn.style.transform = n >= 2 ? uniStable : uniFrom;
    crown.style.transform = crownOnHook;
    crown.style.opacity = n >= 2 ? '1' : '0';

    // Stars and glow
    setStars(owners, n >= 3);
    lights.classList.remove('is-resting');
    lights.style.opacity = n >= 3 ? '1' : '0';
    if (n >= 3) lights.classList.add('is-resting');
  };

  /** A slow move. With motion reduced the thing fades out here and in there instead of travelling. */
  const glide = async (node: HTMLElement, keyframes: Keyframe[], duration: number, easing = EASE): Promise<void> => {
    if (!motion.reduced) {
      await animate(node, keyframes, { duration, easing }, run);
      return;
    }
    const last = keyframes[keyframes.length - 1];
    const shown = node.style.opacity !== '0';
    if (shown) await animate(node, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, run);
    node.style.transform = String(last.transform);
    await animate(node, [{ opacity: 0 }, { opacity: 1 }], { duration: 400 }, run);
  };

  /** A small settle on a sprite's drawing (never on the sprite itself, which is placed by its transform). */
  const settle = (node: HTMLElement, keyframes: Keyframe[], duration: number): void => {
    const inner = node.firstElementChild;
    if (!inner || motion.reduced) return;
    void animate(inner, keyframes, { duration, easing: EASE, hold: false }, run);
  };

  /* ---------- Step one: the truck ---------- */

  const garageStep = async (): Promise<void> => {
    const s = run;
    truck.classList.add('is-lit');
    if (!motion.reduced) truck.classList.add('is-rolling');
    await glide(truck, [{ transform: truckFrom }, { transform: truckParked }], DRIVE_MS);
    truck.classList.remove('is-rolling');
    beat('parked');
    await s.wait(500);
    truck.classList.remove('is-lit');
    await s.wait(600);

    beat('door');
    audio.sfx('door', { pan: panAt(mx(ARRIVAL.truck.parked.x)) });
    await animate(door, [{ transform: doorUp }, { transform: doorDown }], { duration: DOOR_MS, easing: EASE }, s);
    await s.wait(500);
    truck.classList.add('is-asleep');
    await s.wait(700);

    const from = at(blanketFrom.x, blanketFrom.y);
    const to = at(blanketTo.x, blanketTo.y);
    if (motion.reduced) {
      blanket.style.transform = to;
      await animate(blanket, [{ opacity: 0 }, { opacity: 1 }], { duration: 400 }, s);
    } else {
      await animate(
        blanket,
        [
          { transform: `${from} rotate(-7deg)`, opacity: 0 },
          { transform: `${at(blanketFrom.x + 5, blanketFrom.y + (blanketTo.y - blanketFrom.y) * 0.4)} rotate(5deg)`, opacity: 1, offset: 0.4 },
          { transform: `${at(blanketTo.x - 3, blanketFrom.y + (blanketTo.y - blanketFrom.y) * 0.8)} rotate(-3deg)`, opacity: 1, offset: 0.75 },
          { transform: to, opacity: 1 },
        ],
        { duration: BLANKET_MS, easing: EASE_OUT },
        s,
      );
    }
    audio.sfx('flump', { pan: panAt(blanketTo.x) });
    beat('blanket');
    settle(blanket, [{ transform: 'scale(1, 1)' }, { transform: 'scale(1.05, 0.9)', offset: 0.4 }, { transform: 'scale(1, 1)' }], 500);
    await s.wait(900);
    advance(1);
  };

  /* ---------- Step two: the unicorn ---------- */

  /** Where the crown the unicorn is wearing sits right now (field units), read from the drawing. */
  const crownOnHead = (): { x: number; y: number; scale: number } => {
    const worn = unicorn.querySelector('.rh-crown');
    if (worn) {
      const r = worn.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        const p = stage.toField(r.left + r.width / 2, r.top + r.height / 2);
        return { x: p.x, y: p.y, scale: clamp(r.width / stage.u / CROWN.w, 0.3, 1.2) };
      }
    }
    const dir = uniFlip ? -1 : 1;
    return {
      x: uniStableX + dir * CHAR.w * uniScale * 0.2,
      y: ARRIVAL.unicorn.stable.y - CHAR.groundY * uniScale * 0.82,
      scale: 0.45 * uniScale,
    };
  };

  const stableStep = async (): Promise<void> => {
    const s = run;
    if (!motion.reduced) unicorn.classList.add('is-walking');
    await glide(unicorn, [{ transform: uniFrom }, { transform: uniStable }], WALK_MS);
    unicorn.classList.remove('is-walking');
    beat('stabled');
    await s.wait(700);

    const head = crownOnHead();
    const onHead = at(head.x, head.y, head.scale);
    const lifted = at(head.x, head.y - 16, head.scale);
    crown.style.transform = onHead;
    crown.style.opacity = '1';
    drawUnicorn(true);
    if (motion.reduced) {
      await glide(crown, [{ transform: onHead }, { transform: crownOnHook }], CROWN_MS);
    } else {
      await animate(
        crown,
        [{ transform: onHead }, { transform: lifted, offset: 0.3 }, { transform: crownOnHook }],
        { duration: CROWN_MS, easing: EASE },
        s,
      );
    }
    audio.sfx('hook', { pan: panAt(mx(ARRIVAL.crownHook.x)) });
    beat('crown');
    settle(
      crown,
      [{ transform: 'rotate(0deg)' }, { transform: 'rotate(-7deg)', offset: 0.3 }, { transform: 'rotate(4deg)', offset: 0.7 }, { transform: 'rotate(0deg)' }],
      900,
    );
    await s.wait(800);
    unicorn.classList.add('is-asleep');
    await s.wait(900);
    advance(2);
  };

  /* ---------- Step three: the stars and the windows ---------- */

  const starsStep = async (from: Array<{ x: number; y: number }>, owners: Who[]): Promise<void> => {
    const s = run;
    setStars(owners, false);
    // Leftmost start goes to the leftmost roof slot, so paths never cross.
    const fallback = { x: ZONES.rail.x + ZONES.rail.w / 2, y: ZONES.rail.y + ZONES.rail.h / 2 };
    const starts = stars.map((_, i) => from[i] ?? fallback);
    const order = starts.map((_, i) => i).sort((a, b) => starts[a].x - starts[b].x);
    const slotOf: number[] = [];
    order.forEach((starIndex, slot) => (slotOf[starIndex] = slot));

    beat('stars');
    const flights = stars.map(async (_, i) => {
      const node = stars[slotOf[i]];
      const p = roof[slotOf[i]];
      const a = at(starts[i].x, starts[i].y, STAR_START_SCALE);
      const b = at(p.x, p.y, STAR_ROOF_SCALE);
      await s.wait(i * STAR_GAP_MS);
      if (motion.reduced) {
        node.style.transform = b;
        await animate(node, [{ opacity: 0 }, { opacity: 1 }], { duration: 500 }, s);
      } else {
        node.style.transform = a;
        node.style.opacity = '1';
        await animate(node, [{ transform: a }, { transform: b }], { duration: STAR_MS, easing: EASE }, s);
      }
      audio.sfx('starLand', { step: i + 1, pan: panAt(p.x) });
      settle(node, [{ transform: 'scale(1)' }, { transform: 'scale(1.14)', offset: 0.45 }, { transform: 'scale(1)' }], 500);
    });
    await Promise.all(flights);
    await s.wait(900);

    beat('glow');
    audio.sfx('home');
    await animate(lights, [{ opacity: 0 }, { opacity: 1 }], { duration: GLOW_MS, easing: EASE }, s);
    advance(3);
  };

  /* ---------- A keepsake floats to the house ---------- */

  const flyKeepsakeTo = async (
    kind: KeepsakeKind,
    a: { x: number; y: number; scale: number },
    b: { x: number; y: number; scale: number },
  ): Promise<void> => {
    // On the scene's own scope, not a step's: the flight outlives the phase that picked it.
    const s = scope.child();
    const node = sprite(keepsakeSvg(kind), 60, 60, 0.5, 1);
    node.classList.add('rh-arrival-keepsake-flying');
    node.dataset.keepsake = kind;
    node.style.transform = at(a.x, a.y, a.scale);
    // A soft gold ring behind the landing spot, so a small keepsake far from the picker is easy to find.
    const big = Math.max(b.scale, Math.min(a.scale, b.scale * KEEPSAKE_LAND_GROW));
    const ringD = Math.max(KEEPSAKE_RING_MIN, 60 * big + 16);
    const ring = el('div', { class: 'rh-arrival-keepsake-ring' });
    ring.style.width = U(ringD);
    ring.style.height = U(ringD);
    ring.style.left = U(b.x - ringD / 2);
    ring.style.top = U(b.y - 30 * b.scale - ringD / 2);
    ring.style.opacity = '0';
    root.append(ring, node);
    const glowRing = (): Promise<void> =>
      animate(
        ring,
        motion.reduced
          ? [{ opacity: 0 }, { opacity: 0.9, offset: 0.3 }, { opacity: 0.9, offset: 0.6 }, { opacity: 0 }]
          : [
              { opacity: 0, transform: 'scale(0.8)' },
              { opacity: 0.9, transform: 'scale(1)', offset: 0.3 },
              { opacity: 0.9, transform: 'scale(1.04)', offset: 0.6 },
              { opacity: 0, transform: 'scale(1.1)' },
            ],
        { duration: KEEPSAKE_RING_MS, easing: EASE },
        s,
      );
    try {
      const end = at(b.x, b.y, b.scale);
      if (motion.reduced) {
        await animate(node, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }, s);
        node.style.transform = end;
        const ringDone = glowRing();
        await animate(node, [{ opacity: 0 }, { opacity: 1 }], { duration: 400 }, s);
        audio.sfx('starLand', { pan: panAt(b.x) });
        await ringDone;
        return;
      } else {
        // A soft arc: up and over, then gently down into the slot.
        const top = Math.min(a.y, b.y) - KEEPSAKE_ARC;
        const frames: Keyframe[] = [];
        const N = 8;
        for (let i = 0; i <= N; i++) {
          const t = i / N;
          const u = 1 - t;
          const x = u * u * a.x + 2 * u * t * ((a.x + b.x) / 2) + t * t * b.x;
          const y = u * u * a.y + 2 * u * t * top + t * t * b.y;
          const sc = a.scale + (big - a.scale) * t;
          frames.push({ transform: at(x, y, sc), offset: t });
        }
        await animate(node, frames, { duration: KEEPSAKE_FLY_MS, easing: EASE }, s);
      }
      audio.sfx('starLand', { pan: panAt(b.x) });
      const ringDone = glowRing();
      settle(node, [{ transform: 'scale(1, 1)' }, { transform: 'scale(1.08, 0.92)', offset: 0.4 }, { transform: 'scale(1, 1)' }], 500);
      // Landed a little big, so everyone sees it; then it settles softly to its own size.
      await animate(node, [{ transform: at(b.x, b.y, big) }, { transform: end }], { duration: KEEPSAKE_SETTLE_MS, delay: KEEPSAKE_SETTLE_DELAY_MS, easing: EASE }, s);
      await ringDone;
    } finally {
      ring.remove();
      node.remove();
      s.dispose();
    }
  };

  /** One step at a time; a second call while a step plays (or after it has played) changes nothing. */
  const once = (key: 'garage' | 'stable' | 'stars', index: number, play: () => Promise<void>): Promise<void> => {
    if (done > index) return Promise.resolve();
    return (busy[key] ??= play());
  };

  show('garage');

  return {
    el: root,
    show,
    enter() {
      root.classList.add('is-shown');
      return animate(root, [{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS, easing: EASE }, scope);
    },
    async leave() {
      await animate(root, [{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS, easing: EASE }, scope);
      root.classList.remove('is-shown');
    },
    playGarage: () => once('garage', 0, garageStep),
    playStable: () => once('stable', 1, stableStep),
    playStars: (from, owners) => once('stars', 2, () => starsStep(from, owners)),
    rest() {
      if (done < 3) show('rest');
      lights.classList.add('is-resting');
    },
    flyKeepsake(from, add) {
      const index = state.progress.keepsakes.length;
      flyingFrom = index;
      try {
        add();
      } catch (err) {
        flyingFrom = null;
        drawKeepsakes();
        throw err;
      }
      const k = state.progress.keepsakes[index];
      const slot = k ? KEEPSAKE_SLOTS.arrival[k.kind]?.[k.slot] : undefined;
      if (!k || !slot) {
        flyingFrom = null;
        drawKeepsakes();
        return Promise.resolve();
      }
      landing = flyKeepsakeTo(k.kind, from, { x: mx(slot.x), y: slot.y, scale: slot.scale }).finally(() => {
        flyingFrom = null;
        drawKeepsakes();
      });
      return landing;
    },
    keepsakeLanded: () => landing,
    veilKeepsakes(box) {
      veil = box;
      const nodes = [...keepsBack.children, ...keepsFront.children] as HTMLElement[];
      for (const node of nodes) {
        const hide = node.dataset.veiled !== 'true' && box !== null && underVeilNode(node);
        const show = node.dataset.veiled === 'true' && (box === null || !underVeilNode(node));
        if (hide) {
          node.dataset.veiled = 'true';
          void animate(node, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: EASE }, scope);
        } else if (show) {
          delete node.dataset.veiled;
          void animate(node, [{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: EASE }, scope).then(() => {
            node.style.opacity = '';
          });
        }
      }
    },
  };
}

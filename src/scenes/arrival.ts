/**
 * The arrival: a slow ritual, not a fanfare. The truck is parked and tucked
 * in, the unicorn walks to its stable and hangs up its crown, the stars
 * settle over the roof and the windows begin to glow.
 *
 * Presentational only: the caller decides when each step plays and what the
 * caption says (see `onBeat`). Every position comes from the art anchors
 * (ARRIVAL, KEEPSAKE_SLOTS) so the scene follows the drawing.
 */
import './arrival.css';
import {
  ARRIVAL,
  roofStars,
  arrivalLightsSvg,
  arrivalSvg,
  BLANKET,
  blanketSvg,
  CHAR,
  CROWN,
  FRIEND,
  garageDoorSvg,
  KEEPSAKE_SLOTS,
  keepsakeSvg,
  mirrorX,
  starSvg,
  TREE,
  treehouseLightsSvg,
  treehouseSvg,
} from '../art';
import { audio } from '../audio';
import { animate, EASE, EASE_OUT, motion } from '../core/anim';
import { at, el, sprite, U } from '../core/dom';
import { stage } from '../core/stage';
import type { Scope } from '../core/time';
import type { PlaceId, TripDecor, Who } from '../core/types';
import { treehouseOf } from '../core/treehouse';
import { onStateChange, sideOf, state } from '../state';
import { characterSvg, headwearSvg } from '../ui/character';
import { starOwners } from '../engine';
import { FIELD, ZONES } from '../world/layout';
import { lawnThings, lastFriend, THING_SIZE, TOY_SIZE, toyOf } from './yard';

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
  /** One of the things on the lawn, the one nearest to that point, gives a small hop. */
  play(x: number, y: number): void;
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

const STAR_BOX = 40;
/** Roof stars are a little smaller than their box so that neighbours never touch. */
const STAR_ROOF_SCALE = 0.8;
const STAR_START_SCALE = 0.62;
/** The crown on its hook, relative to the unicorn's own scale. */
const CROWN_HOOK_SCALE = 0.62;
/** Star owners in the usual order, for a cold start at 'rest' without owners. */
const DEFAULT_OWNERS: Who[] = starOwners(null);

/**
 * What the games made, on show before the house (bottom-centre): four in front,
 * the newest in the middle, and three behind them. All of it stays between the
 * cards that ask "what next" (arrive.ts), whichever side they are on, and above
 * the caption.
 */
const LAWN = [
  { x: 310, y: 336 }, { x: 384, y: 336 }, { x: 236, y: 336 }, { x: 458, y: 336 },
  { x: 347, y: 293 }, { x: 273, y: 293 }, { x: 421, y: 293 },
] as const;
const LAWN_W = 74;
/** The wooden toy stands on the sill of the lit window. */
const TOY_AT = { x: 382, y: 214 } as const;
const TOY_W = 30;
/** A friend in the clothes that were made for them, at the front door. */
const FRIEND_AT = { x: 334, y: 254 } as const;
const FRIEND_H = 62;

const STEP_NAMES: readonly ArrivalStep[] = ['garage', 'stable', 'stars', 'rest'];
const STEP_INDEX: Record<ArrivalStep, number> = { garage: 0, stable: 1, stars: 2, rest: 3 };

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export function createArrivalScene(
  scope: Scope,
  opts: { decor: TripDecor; place?: PlaceId; onBeat?(beat: ArrivalBeat): void },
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
  bg.innerHTML = arrivalSvg({ mirrored, place: opts.place });
  const lights = el('div', { class: 'stage-fill rh-arrival-glow' });
  lights.innerHTML = arrivalLightsSvg({ mirrored, place: opts.place });
  // The tree in the garden on player one's side, and the evening lights in it.
  const treeAt = at(mx(ARRIVAL.tree.x), ARRIVAL.tree.y, ARRIVAL.tree.scale);
  const tree = sprite('', TREE.w, TREE.h, 0.5, TREE.groundY / TREE.h);
  tree.classList.add('rh-arrival-tree');
  tree.style.transform = treeAt;
  const treeShine = el('div', { class: 'rh-arrival-glow rh-arrival-keeps' });
  const treeLights = sprite('', TREE.w, TREE.h, 0.5, TREE.groundY / TREE.h);
  treeLights.style.transform = treeAt;
  treeShine.append(treeLights);
  const glows = [lights, treeShine];
  const keepsBack = el('div', { class: 'rh-arrival-keeps' });
  const keepsFront = el('div', { class: 'rh-arrival-keeps' });
  const madeBack = el('div', { class: 'rh-arrival-keeps' });
  const madeFront = el('div', { class: 'rh-arrival-keeps' });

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

  // The crown (or hat) that travels is the one the unicorn wears.
  const crown = sprite(headwearSvg(opts.decor), CROWN.w, CROWN.h, 0.5, 0.5);
  crown.classList.add('rh-arrival-crown');
  const hookScale = CROWN_HOOK_SCALE * uniScale;
  const crownOnHook = at(mx(ARRIVAL.crownHook.x), ARRIVAL.crownHook.y, hookScale);

  /** One place on the roof for every star of the trip, left to right. */
  let roof: Array<{ x: number; y: number }> = [];
  const starLayer = el('div', { class: 'rh-arrival-stars' });
  let stars: HTMLDivElement[] = [];

  root.append(bg, lights, tree, treeShine, madeBack, keepsBack, truck, garage, blanket, unicorn, crown, madeFront, keepsFront, starLayer);
  stage.field.append(root);
  scope.add(() => root.remove());

  /* ---------- Keepsakes ---------- */

  const drawKeepsakes = (): void => {
    keepsBack.replaceChildren();
    keepsFront.replaceChildren();
    for (const k of state.progress.keepsakes) {
      const slot = KEEPSAKE_SLOTS.arrival[k.kind]?.[k.slot];
      if (!slot) continue;
      const s = sprite(keepsakeSvg(k.kind), 60, 60, 0.5, 1);
      s.dataset.keepsake = k.kind;
      s.style.transform = at(mx(slot.x), slot.y, slot.scale);
      // Things standing in front of the ground line are nearer than the characters.
      (slot.y > ARRIVAL.groundY ? keepsFront : keepsBack).append(s);
    }
  };

  /* The treehouse, as far as it has been built; its lights come on with the windows. */
  let treeKey = '';
  let madeKey = '';
  const drawTree = (): void => {
    const key = JSON.stringify(state.progress.creations.home.pieces);
    if (key === treeKey) return;
    treeKey = key;
    const built = treehouseOf(state.progress.creations.home.pieces);
    tree.innerHTML = treehouseSvg(built, { evening: 0.2 });
    treeLights.innerHTML = treehouseLightsSvg(built);
  };
  /* What the stops left behind: things from the workbench on the lawn, the toy in the window, a friend at the door. */
  const turn = state.progress.tripsCompleted;
  let lawn: Array<{ node: HTMLElement; x: number; y: number }> = [];
  const drawMade = (): void => {
    const c = state.progress.creations;
    const key = JSON.stringify([c.home.pieces, c.wardrobe.friends]);
    if (key === madeKey) return;
    madeKey = key;
    madeBack.replaceChildren();
    madeFront.replaceChildren();
    const put = (parent: HTMLElement, name: string, markup: string, w: number, h: number, x: number, y: number): HTMLElement => {
      const node = sprite(markup, w, h, 0.5, 1);
      node.dataset.made = name;
      node.style.transform = at(mx(x), y, 1);
      parent.append(node);
      return node;
    };
    const toy = toyOf(c.home.pieces);
    if (toy) put(madeBack, 'toy', toy, TOY_W, (TOY_W * TOY_SIZE.h) / TOY_SIZE.w, TOY_AT.x, TOY_AT.y);
    const friend = lastFriend(c);
    if (friend) put(madeBack, 'friend', friend.svg, (FRIEND_H * FRIEND.w) / FRIEND.h, FRIEND_H, FRIEND_AT.x, FRIEND_AT.y).classList.add('rh-arrival-friend');
    lawn = lawnThings(c.home.pieces, LAWN.length, turn).map((t, i) => ({ node: put(madeFront, t.key, t.svg, LAWN_W, (LAWN_W * THING_SIZE.h) / THING_SIZE.w, LAWN[i].x, LAWN[i].y), ...LAWN[i] }));
    // The back row first, so that the front one stands before it.
    madeFront.append(...[...lawn].sort((a, b) => a.y - b.y).map((t) => t.node));
  };
  const drawYard = (): void => {
    drawTree();
    drawMade();
    drawKeepsakes();
  };
  drawYard();
  scope.add(onStateChange(drawYard));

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
    roof = roofStars(owners.length).map((p) => ({ x: mx(p.x), y: p.y })).sort((a, b) => a.x - b.x);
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
    for (const g of glows) {
      g.classList.toggle('is-resting', n >= 3);
      g.style.opacity = n >= 3 ? '1' : '0';
    }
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

  let hopping = false;
  const play = (x: number, y: number): void => {
    if (hopping || !lawn.length) return;
    const far = (t: { x: number; y: number }): number => Math.hypot(mx(t.x) - x, t.y - 24 - y);
    const near = lawn.reduce((a, b) => (far(b) < far(a) ? b : a));
    const inner = near.node.firstElementChild;
    if (!inner) return;
    hopping = true;
    audio.sfx('pick', { pan: panAt(mx(near.x)) });
    const hop: Keyframe[] = motion.reduced
      ? [{ opacity: 1 }, { opacity: 0.6, offset: 0.5 }, { opacity: 1 }]
      : [{ transform: 'none' }, { transform: 'translateY(-16%) rotate(-5deg)', offset: 0.35 }, { transform: 'translateY(-3%) rotate(4deg)', offset: 0.7 }, { transform: 'none' }];
    void animate(inner, hop, { duration: 600, easing: EASE, hold: false }, scope).then(() => (hopping = false));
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
    await Promise.all(glows.map((g) => animate(g, [{ opacity: 0 }, { opacity: 1 }], { duration: GLOW_MS, easing: EASE }, s)));
    advance(3);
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
    play,
    rest() {
      if (done < 3) show('rest');
      for (const g of glows) g.classList.add('is-resting');
    },
  };
}

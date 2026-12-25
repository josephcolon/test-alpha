/**
 * The board view: the hillside, the road with its spaces and star stops, and
 * the convoy (player one's unicorn and player two's truck).
 *
 * Presentational only. It knows where things stand and how they move; the
 * director decides what happens. Every animation returns a promise that is
 * driven by the game clock.
 *
 * Layers (each takes its z-index token, so the HUD and scenes stack above):
 *   world   the static board SVG plus the golden, dusk and lights washes,
 *           which only ever change opacity (the big SVG is never repainted)
 *   road    pads, trip decor (flag hill, rainbow), keepsakes, star stops
 *   tokens  the two characters, and a star while it is lifted
 *
 * For the director:
 *  - place() and setPlan() are resets: they stop the hop in flight and drop
 *    any hops still queued behind it (their promises resolve at once).
 *  - A star stop steps just ahead of the leader when the convoy stands on its
 *    space, so it is never hidden behind a character. Call liftStar() once the
 *    landing hop has resolved (or after place() on a star space) to raise it.
 */
import './board.css';
import {
  boardLightsSvg,
  boardSvg,
  CHAR,
  FLAG_HILL,
  KEEPSAKE_SLOTS,
  keepsakeSvg,
  placeArt,
  PAD,
  padSvg,
  RAINBOW,
  rainbowSvg,
  sceneryBoxes,
  STAR_STOP,
  starStopSvg,
  timeOfDay,
  todLayerSvg,
  TREE,
  treehouseLightsSvg,
  treehouseSvg,
} from '../art';
import { audio } from '../audio';
import { animate, EASE, EASE_OUT, motion } from '../core/anim';
import { at, el, place as placeSprite, sprite } from '../core/dom';
import { stage } from '../core/stage';
import { clock, ms, Scope } from '../core/time';
import { treehouseOf } from '../core/treehouse';
import { other, PLAYERS, type PlaceId, type PlayerId, type TripDecor, type Who } from '../core/types';
import { sideOf, state } from '../state';
import { characterSvg } from '../ui/character';
import { popIn } from '../ui/fx';
import { lawnThings, BRIDGE_BOX, bridgeOf, hillOf, madeBridgeSvg, madeHillSvg, THING_SIZE } from './yard';
import { createPlaceLife } from './place-life';
import { placeOf } from '../world/places';
import { FIELD, ROAD_ROWS, scaleAtY, spaceGap, spacePoint, TOKEN, ZONES, type Rect, type RoadPoint } from '../world/layout';

export interface BoardPlan {
  place: PlaceId;
  spaces: number;
  start: 'school' | 'park';
  stars: Array<{ space: number; owner: Who }>;
}

export interface BoardView {
  readonly el: HTMLElement;
  setPlan(plan: BoardPlan): void;
  /** The place whose road is drawn. */
  placeNow(): PlaceId;
  /** No animation: leader on pos, follower on pos - 1, pads 0..pos lit. */
  place(pos: number, leader: PlayerId): void;
  /** One hop of the convoy. A new leader leapfrogs the other character. */
  hop(toPos: number, leader: PlayerId): Promise<void>;
  /** Star stops 0..earned-1 are gone from the road. */
  setEarned(earned: number): void;
  /** The star the convoy has reached rises above the leader's head and bobs slowly. */
  liftStar(index: number): Promise<void>;
  /** Hides the star and reports its centre and size (field units), so a flying star can take over. */
  releaseStar(index: number): { x: number; y: number; size: number };
  /** Time of day for trip progress f (0 at the start, 1 at home). */
  setProgress(f: number, opts?: { instant?: boolean }): void;
  setDecor(decor: TripDecor): void;
  /** Re-read rides, photos, sides and keepsakes from state. */
  refresh(): void;
  /** A small harmless response when a character is tapped. */
  respond(player: PlayerId): void;
  /** Which character stands near this field point. */
  tokenAt(x: number, y: number): PlayerId | null;
  /** Field point just above the leader. */
  leaderHead(): { x: number; y: number };
  setAsleep(player: PlayerId, asleep: boolean): void;
  /** The road rests: full dusk, windows lit, convoy hidden, pads dim. */
  setResting(on: boolean): void;
  /** Fade the whole board. */
  setVisible(on: boolean): Promise<void>;
}

/* ---------- Motion numbers (design ms and units) ---------- */

const HOP_MS = 480;
const HOP_LIFT = 14;
const FOLLOW_DELAY_MS = 150;
const LEAP_MS = 620;
const LEAP_LIFT = 30;
const TURN_MS = 420;
/** The pad lights as the leader comes down onto it. */
const LAND_AT = 0.8;
const HOP_FRAMES = 14;
const LIFT_STAR_MS = 560;
const STAR_STEP_MS = 320;
const FADE_MS = 600;
const TOD_MS = 1500;
const RESPOND_GAP_MS = 1200;
const RESPOND_HOP_MS = 480;
const TOUCH_RADIUS = 46;

/** Where a character's feet are inside its box (0..1 from the top). */
const FOOT = CHAR.groundY / CHAR.h;
/** Keepsake drawings use a square box of this size, anchored bottom-centre (see art/keepsakes). */
const KEEPSAKE_BOX = 60;
/** The treehouse in the yard beside the house: where its trunk stands. */
const TREE_AT = { x: ZONES.yard.x + 60, y: ZONES.yard.y + 101, scale: 0.46 } as const;
/** Things from the workbench stand on the lawn before the road (bottom-centre), the newest first. */
const BENCH_AT = [{ x: 246, y: 387 }, { x: 196, y: 386 }, { x: 296, y: 386 }, { x: 148, y: 386 }] as const;
const BENCH_W = 48;
/** The hill of an earlier trip is a little smaller; where it stands is the place's (src/world/places.ts). */
const OLD_HILL_SCALE = 0.72;
/** The bridge over the pond. */
const BRIDGE_SCALE = 0.31;
/** Trip decor is drawn a little smaller than the characters so it never crowds them. */
const RAINBOW_SCALE = 0.86;
const FLAG_HILL_SCALE = 0.8;
/** Half the width of the road ribbon, for things that stand beside it. */
const ROAD_HALF = 19;
/** The rainbow's clouds rest on the far kerb, this far above the row's centre line, clear of the pads. */
const RAINBOW_KERB = 13;
/** A lifted star and the rainbow never rise into the HUD strip. */
const STAR_CEILING = ZONES.horizonY + 2;
/**
 * How much of a character's box its drawing fills across, and how far two
 * neighbours' boxes may run into each other (tail over bumper, never a face).
 */
const TOKEN_BODY = 0.9;
const TOKEN_OVERLAP = 1.12;
/**
 * The sign on a star stop, in STAR_STOP box units: the disc's centre and
 * radius, and where the sign ends and the bare peg begins. These follow the
 * drawing in art/board (starStopSvg).
 */
const SIGN = { cx: 22, cy: 16, r: 15, bottom: 33 } as const;

const smooth = (t: number): number => 0.5 - 0.5 * Math.cos(Math.PI * t);

interface Token {
  player: PlayerId;
  el: HTMLDivElement;
  face: HTMLElement;
  /** Road index this character stands on (or is heading for). */
  idx: number;
  facing: 1 | -1;
  asleep: boolean;
  lastRespond: number;
  respondScope: Scope | null;
}

/** A sprite that scales about its anchor, so (x, y) is where the anchor sits at any scale. */
function pin(markup: string, w: number, h: number, ax: number, ay: number): HTMLDivElement {
  const node = sprite(markup, w, h, ax, ay);
  node.style.transformOrigin = `${ax * 100}% ${ay * 100}%`;
  return node;
}

interface Box {
  l: number;
  r: number;
  t: number;
  b: number;
}
const rectBox = (r: Rect): Box => ({ l: r.x, r: r.x + r.w, t: r.y, b: r.y + r.h });
/** True when a circle keeps at least `gap` units away from a box. */
const circleClear = (cx: number, cy: number, radius: number, box: Box, gap: number): boolean =>
  Math.hypot(Math.max(box.l - cx, 0, cx - box.r), Math.max(box.t - cy, 0, cy - box.b)) >= radius + gap;

interface StarStop {
  el: HTMLDivElement;
  space: number;
  owner: Who;
  status: 'road' | 'lifted' | 'gone';
  /** Where the sprite's bottom-centre anchor is right now. */
  x: number;
  y: number;
  scale: number;
}

export function createBoardView(scope: Scope): BoardView {
  const root = el('div', { class: 'board' });
  const world = el('div', { class: 'board__world' });
  const base = el('div', { class: 'stage-fill board__base' });
  const golden = el('div', { class: 'stage-fill board__tod', 'data-tod': 'golden' });
  const dusk = el('div', { class: 'stage-fill board__tod', 'data-tod': 'dusk' });
  const lights = el('div', { class: 'stage-fill board__tod', 'data-tod': 'lights' });
  // The treehouse stands in the yard under the evening washes, and its own lights come on with the windows.
  const treeAt = at(TREE_AT.x, TREE_AT.y, TREE_AT.scale);
  const tree = sprite('', TREE.w, TREE.h, 0.5, TREE.groundY / TREE.h);
  tree.classList.add('board-treehouse');
  tree.style.transform = treeAt;
  const treeShine = el('div', { class: 'board__group board__tod', 'data-tod': 'lights' });
  const treeLights = sprite('', TREE.w, TREE.h, 0.5, TREE.groundY / TREE.h);
  treeLights.style.transform = treeAt;
  treeShine.append(treeLights);
  const made = el('div', { class: 'board__group board-made' });
  const life = createPlaceLife();
  world.append(base, life.el, made, tree, golden, dusk, lights, treeShine);

  const road = el('div', { class: 'board__road' });
  const padLayer = el('div', { class: 'board__group board__pads' });
  const decorLayer = el('div', { class: 'board__group board__decor' });
  const keepsakeLayer = el('div', { class: 'board__group board__keepsakes' });
  const starLayer = el('div', { class: 'board__group board__stars' });
  road.append(padLayer, decorLayer, keepsakeLayer, starLayer);

  const tokenLayer = el('div', { class: 'board__tokens' });
  root.append(world, road, tokenLayer);

  let plan: BoardPlan = { place: 'valley', spaces: 24, start: 'school', stars: [] };
  let pos = 0;
  let leader: PlayerId = state.progress.nextStarter;
  let earned = 0;
  let progress = 0;
  let resting = false;
  let visible = true;
  let decor: TripDecor | null = null;
  let worldKey = '';
  let pads: HTMLDivElement[] = [];
  let stars: StarStop[] = [];
  let rainbowEl: HTMLDivElement | null = null;
  let rainbowKey = '';
  let flagEl: HTMLDivElement | null = null;
  let flagKey = '';
  /** Cancels for moves in flight (see place()). */
  const moving = new Set<() => void>();
  let queue: Promise<void> = Promise.resolve();
  /** Goes up on every reset, so hops queued before it know they are stale. */
  let generation = 0;
  /** Ends the fade in flight: stops it and resolves its promise. */
  let endFade: (() => void) | null = null;
  let fading: Promise<void> | null = null;

  /*
   * Short-lived scopes for single moves. They are kept here rather than made
   * with scope.child(), so a board that lives for a whole sitting does not
   * collect one cleanup per hop.
   */
  const subs = new Set<Scope>();
  const sub = (): Scope => {
    const sc = new Scope();
    subs.add(sc);
    return sc;
  };
  const drop = (sc: Scope): void => {
    subs.delete(sc);
    sc.dispose();
  };
  /** Run one animation in a scope of its own. */
  const once = (run: (sc: Scope) => Promise<void>): Promise<void> => {
    const sc = sub();
    return run(sc).then(() => drop(sc));
  };
  /**
   * A piece of a hop: resolves when it has run, or at once when a reset
   * cancels it (the reset then puts everything where it belongs).
   */
  const task = (run: (sc: Scope) => Promise<void>, tidy?: () => void): Promise<void> =>
    new Promise<void>((resolve) => {
      const sc = sub();
      const done = (): void => {
        if (!moving.delete(done)) return;
        drop(sc);
        tidy?.();
        resolve();
      };
      moving.add(done);
      void run(sc).then(done);
    });

  const point = (index: number): RoadPoint => spacePoint(index, plan.spaces, placeOf(plan.place).road);
  const gapNow = (): number => spaceGap(plan.spaces, placeOf(plan.place).road);
  const mirrored = (): boolean => sideOf('p1') === 'right';
  /**
   * Characters shrink a little on roads with many spaces, so that two
   * neighbours on the near row (where they are drawn largest) still fit.
   */
  const tokenFit = (): number =>
    Math.min(1, (gapNow() * TOKEN_OVERLAP) / (TOKEN.w * TOKEN_BODY * scaleAtY(ROAD_ROWS.near)));
  /** Where a character stands on road index `index`, with the scale it is drawn at. */
  const spot = (index: number): RoadPoint => {
    const p = point(index);
    return { ...p, scale: p.scale * tokenFit() };
  };
  /** The space a character's drawing takes up when it stands on `index`. */
  const tokenBox = (index: number): Box => {
    const p = spot(index);
    const half = TOKEN.w * 0.5 * TOKEN_BODY * p.scale;
    return { l: p.x - half, r: p.x + half, t: p.y - TOKEN.h * FOOT * p.scale, b: p.y };
  };

  /* ---------- Characters ---------- */

  const makeToken = (player: PlayerId): Token => {
    const node = pin('<div class="board-token__face"></div>', TOKEN.w, TOKEN.h, 0.5, FOOT);
    node.classList.add('board-token');
    node.dataset.player = player;
    tokenLayer.append(node);
    return {
      player,
      el: node,
      face: node.firstElementChild as HTMLElement,
      idx: 0,
      facing: 1,
      asleep: false,
      lastRespond: -RESPOND_GAP_MS,
      respondScope: null,
    };
  };
  const tokens: Record<PlayerId, Token> = { p1: makeToken('p1'), p2: makeToken('p2') };
  const tokenKeys: Record<PlayerId, string> = { p1: '', p2: '' };

  const drawTokens = (): void => {
    for (const p of PLAYERS) {
      const markup = characterSvg(p, { decor });
      // Every drawing has fresh ids for its fabrics and clips; they do not make it a different picture.
      const key = markup.replace(/\brh[a-z][0-9a-z]+(?=["')])/g, '');
      if (key === tokenKeys[p]) continue;
      tokenKeys[p] = key;
      tokens[p].face.innerHTML = markup;
    }
  };

  /**
   * Nearer rows overlap farther ones. On the same row the follower is in
   * front: its nose may cover the leader's tail, never the other way round,
   * so both faces always show.
   */
  const depth = (tok: Token, y: number): string => String(Math.round(y) * 2 + (tok.player === leader ? 0 : 1));

  const setFacing = (tok: Token, dir: 1 | -1): void => {
    tok.facing = dir;
    tok.face.style.transform = `scaleX(${dir})`;
  };

  const settle = (tok: Token): void => {
    const p = spot(tok.idx);
    placeSprite(tok.el, p.x, p.y, p.scale);
    tok.el.style.zIndex = depth(tok, p.y);
    setFacing(tok, p.dir);
  };

  /* ---------- World ---------- */

  const drawWorld = (): void => {
    const key = `${plan.place}:${plan.start}:${mirrored()}`;
    if (key === worldKey) return;
    worldKey = key;
    const opts = { place: plan.place, start: plan.start, mirrored: mirrored() };
    base.innerHTML = boardSvg(opts);
    lights.innerHTML = boardLightsSvg(opts);
    golden.innerHTML = todLayerSvg('golden', plan.place);
    dusk.innerHTML = todLayerSvg('dusk', plan.place);
    life.show(placeArt(plan.place).life ?? []);
    world.dataset.place = plan.place;
  };

  const applyTod = (instant: boolean): void => {
    const t = resting ? { golden: timeOfDay(1).golden, dusk: 1, lights: 1 } : timeOfDay(progress);
    life.setProgress(resting ? 1 : progress);
    const layers: Array<[HTMLElement, number]> = [
      [golden, t.golden],
      [dusk, t.dusk],
      [lights, t.lights],
      [treeShine, t.lights],
    ];
    for (const [layer, value] of layers) {
      layer.style.transitionDuration = instant ? '0ms' : `${Math.round(ms(TOD_MS))}ms`;
      layer.style.opacity = String(Math.round(value * 1000) / 1000);
    }
    if (instant) void world.offsetWidth; // commit before a later change turns the transition back on
  };

  /* ---------- Road: pads and star stops ---------- */

  const lightPads = (upTo: number): void => {
    pads.forEach((pad, i) => pad.classList.toggle('is-lit', i <= upTo));
  };

  /** A star stop stands on its pad, or just ahead of the leader while the convoy is on its space. */
  const starSpot = (s: StarStop, ahead: boolean): { x: number; y: number; scale: number } => {
    const stand = (index: number): { x: number; y: number; scale: number } => {
      const p = point(index);
      return { x: p.x, y: p.y + 2 * p.scale, scale: p.scale };
    };
    if (!ahead) return stand(s.space);
    // Along the road until the sign shows clear of the leader (a touch of overlap is fine).
    const lead = tokenBox(s.space);
    const last = Math.min(s.space + 1.2, plan.spaces);
    let here = stand(s.space);
    for (let index = s.space; index <= last; index += 0.05) {
      here = stand(index);
      const cy = here.y - (STAR_STOP.h - SIGN.cy) * here.scale;
      if (circleClear(here.x, cy, SIGN.r * here.scale, lead, -3)) break;
    }
    return here;
  };
  const leaderOn = (s: StarStop): boolean => s.status === 'road' && tokens[leader].idx === s.space;

  const standStar = (s: StarStop, ahead: boolean): void => {
    const p = starSpot(s, ahead);
    s.x = p.x;
    s.y = p.y;
    s.scale = p.scale;
    placeSprite(s.el, s.x, s.y, s.scale);
  };
  const starHome = (s: StarStop): void => standStar(s, leaderOn(s));

  /** Put every star that is on the road where it belongs, without animation. */
  const standStars = (): void => {
    for (const s of stars) if (s.status === 'road') starHome(s);
  };

  /** The star the leader has landed on steps ahead of it. */
  const stepStarAhead = async (s: StarStop, sc: Scope): Promise<void> => {
    if (s.status !== 'road') return;
    const from = at(s.x, s.y, s.scale);
    const p = starSpot(s, true);
    s.x = p.x;
    s.y = p.y;
    s.scale = p.scale;
    const to = at(s.x, s.y, s.scale);
    if (from === to) return;
    if (motion.reduced) {
      placeSprite(s.el, s.x, s.y, s.scale);
      return;
    }
    await animate(s.el, [{ transform: from }, { transform: to }], { duration: STAR_STEP_MS, easing: EASE }, sc);
  };

  const showStar = (s: StarStop, index: number): void => {
    if (s.status === 'lifted') return;
    s.status = index < earned ? 'gone' : 'road';
    s.el.classList.toggle('is-gone', s.status === 'gone');
  };

  const drawRoad = (): void => {
    padLayer.textContent = '';
    pads = [];
    for (let i = 0; i < plan.spaces; i++) {
      const p = point(i);
      const pad = pin(padSvg(), PAD.w, PAD.h, 0.5, 0.5);
      pad.classList.add('board-pad');
      pad.dataset.space = String(i);
      placeSprite(pad, p.x, p.y, p.scale);
      padLayer.append(pad);
      pads.push(pad);
    }
    for (const s of stars) s.el.remove();
    stars = plan.stars.map((def, index) => {
      const node = pin(starStopSvg(def.owner), STAR_STOP.w, STAR_STOP.h, 0.5, 1);
      node.classList.add('board-star');
      node.dataset.owner = def.owner;
      node.dataset.star = String(index);
      starLayer.append(node);
      const s: StarStop = { el: node, space: def.space, owner: def.owner, status: 'road', x: 0, y: 0, scale: 1 };
      starHome(s);
      showStar(s, index);
      return s;
    });
  };

  /* ---------- Trip decor and keepsakes ---------- */

  /**
   * Where the rainbow stands: over the first straight piece of road ahead of
   * where it was painted, never around the convoy and never on a star stop
   * that is still to come. Its clouds rest on the far kerb, so the pads stay
   * clear and the convoy drives past in front of it. When no straight piece
   * is left ahead it spans the short home stretch.
   */
  const rainbowSpot = (from: number): Spot => {
    const gap = gapNow();
    const sameRow = (a: number, b: number): boolean => Math.abs(point(a).y - point(b).y) < 0.5;
    const toCome = plan.stars.filter((st) => st.space > from).map((st) => st.space);
    const stand = (c: number): Spot => {
      const p = point(c);
      const scale = p.scale * RAINBOW_SCALE;
      const y = Math.max(p.y - RAINBOW_KERB * p.scale, STAR_CEILING + RAINBOW.h * scale);
      return { x: p.x, y, scale };
    };
    for (let c = Math.ceil((from + 2) * 2) / 2; c <= plan.spaces; c += 0.5) {
      const half = (RAINBOW.w * 0.5 * point(c).scale * RAINBOW_SCALE) / gap;
      if (c + half > plan.spaces || !sameRow(c - half, c) || !sameRow(c + half, c)) continue;
      if (toCome.some((space) => Math.abs(space - c) <= 1)) continue;
      return stand(c);
    }
    // The home stretch: from where the road levels out again to the house.
    let first = plan.spaces;
    while (first > 0 && sameRow(first - 0.1, plan.spaces) && point(first - 0.1).dir === 1) first -= 0.1;
    return stand((first + plan.spaces) / 2);
  };

  type Spot = { x: number; y: number; scale: number };
  /** The space a bottom-centre anchored drawing takes up. */
  const spotBox = (where: Spot, size: { w: number; h: number }): Box => ({
    l: where.x - (size.w / 2) * where.scale,
    r: where.x + (size.w / 2) * where.scale,
    t: where.y - size.h * where.scale,
    b: where.y,
  });

  /**
   * Where the flag hill stands: on open meadow beside a straight piece of
   * road, as near as it can be to where the convoy made it (a touch ahead
   * wins a tie), on either side of the road. Clear of the convoy, the
   * rainbow, the board's trees, bushes and pond, the house, the yard, the
   * start, the GO buttons and the star stops still to come.
   */
  const flagSpot = (from: number, rainbow: Spot | null): Spot => {
    const gap = gapNow();
    const clamp = (c: number): number => Math.min(plan.spaces, Math.max(0, c));
    const keepOut: Box[] = [
      ...(rainbow ? [spotBox(rainbow, RAINBOW)] : []),
      ...sceneryBoxes(plan.place),
      ...[ZONES.house, ZONES.yard, ZONES.start, ZONES.goLeft, ZONES.goRight].map(rectBox),
      // Stops still to come when it was made (the one it was made at is earned then; earlier ones are gone).
      // From the plan, not the live stops, so the hill stands in the same place after a reload.
      ...plan.stars.filter((st) => st.space > from).map((st) => spotBox(point(st.space), STAR_STOP)),
      ...[-1, -0.5, 0, 0.5].map((d) => tokenBox(clamp(from + d))),
    ];
    /** On the near side of the road (below it) or the far side (above it). */
    const stand = (c: number, below: boolean): Spot => {
      const p = point(c);
      const scale = p.scale * FLAG_HILL_SCALE;
      const y = below ? p.y + (ROAD_HALF + 2) * p.scale + FLAG_HILL.h * scale : p.y - (ROAD_HALF - 3) * p.scale;
      return { x: p.x, y, scale };
    };
    const fits = (c: number, below: boolean): boolean => {
      const here = stand(c, below);
      const half = (FLAG_HILL.w * 0.5 * here.scale) / gap;
      if (c - half < 0 || c + half > plan.spaces) return false;
      if (Math.abs(point(c - half).y - point(c).y) > 0.5 || Math.abs(point(c + half).y - point(c).y) > 0.5) return false;
      const box = spotBox(here, FLAG_HILL);
      if (box.t < STAR_CEILING + 4 || box.b > FIELD.h - 4 || box.l < 4 || box.r > FIELD.w - 4) return false;
      return keepOut.every((k) => box.r + 4 < k.l || box.l - 4 > k.r || box.b + 2 < k.t || box.t - 2 > k.b);
    };
    const at = point(clamp(from));
    let best: Spot | null = null;
    let bestScore = Infinity;
    for (let c = 0; c <= plan.spaces; c += 0.2) {
      for (const below of [true, false]) {
        if (!fits(c, below)) continue;
        const here = stand(c, below);
        const score = Math.hypot(here.x - at.x, here.y - FLAG_HILL.h * here.scale * 0.5 - at.y) + (c < from ? 12 : 0);
        if (score < bestScore) {
          bestScore = score;
          best = here;
        }
      }
    }
    return best ?? stand(clamp(Math.min(from + 0.8, plan.spaces - 1)), point(from).y < (ROAD_ROWS.far + ROAD_ROWS.middle) / 2);
  };

  const drawDecor = (): void => {
    const colors = decor?.rainbow ?? null;
    const rAt = decor?.rainbowAt ?? null;
    const rKey = colors && rAt !== null ? `${plan.place}:${rAt}:${plan.spaces}:${colors.join(',')}` : '';
    if (rKey !== rainbowKey) {
      rainbowKey = rKey;
      rainbowEl?.remove();
      rainbowEl = null;
      if (colors && rAt !== null) {
        const r = rainbowSpot(rAt);
        const node = (rainbowEl = pin(rainbowSvg(colors), RAINBOW.w, RAINBOW.h, 0.5, 1));
        node.classList.add('board-rainbow');
        placeSprite(node, r.x, r.y, r.scale);
        decorLayer.append(node);
        void once((sc) => popIn(node.firstElementChild as Element, sc, 520));
      }
    }

    // The flag hill sits in the meadow beside a straight piece of road, near where it was made (see flagSpot).
    const fAt = decor?.flagHillAt ?? null;
    const hill = hillOf(state.progress.creations.home.pieces);
    const fKey = hill ? `${plan.place}:${fAt}:${plan.spaces}:${fAt !== null ? rKey : ''}:${JSON.stringify(hill)}` : '';
    if (fKey !== flagKey) {
      flagKey = fKey;
      flagEl?.remove();
      flagEl = null;
      if (hill) {
        // Made on this trip it stands near where it was made; one from an earlier trip has its own place.
        const f = fAt === null ? { ...placeOf(plan.place).hill, scale: OLD_HILL_SCALE } : flagSpot(fAt, colors && rAt !== null ? rainbowSpot(rAt) : null);
        const node = (flagEl = pin(madeHillSvg(hill), FLAG_HILL.w, FLAG_HILL.h, 0.5, 1));
        node.classList.add('board-flag-hill');
        placeSprite(node, f.x, f.y, f.scale);
        decorLayer.append(node);
        if (fAt !== null) void once((sc) => popIn(node.firstElementChild as Element, sc, 520));
      }
    }
  };

  /**
   * Keepsakes stand in the yard, on its fence and on the house's centre line.
   * None of those move when the house is drawn mirrored (it flips in place),
   * so the board slots are the same for both seatings.
   */
  const drawKeepsakes = (): void => {
    keepsakeLayer.textContent = '';
    for (const k of state.progress.keepsakes) {
      const slot = KEEPSAKE_SLOTS.board[k.kind]?.[k.slot];
      if (!slot) continue;
      const node = pin(keepsakeSvg(k.kind), KEEPSAKE_BOX, KEEPSAKE_BOX, 0.5, 1);
      node.classList.add('board-keepsake');
      node.dataset.kind = k.kind;
      placeSprite(node, slot.x, slot.y, slot.scale);
      keepsakeLayer.append(node);
    }
  };

  let treeKey = '';
  const drawTree = (): void => {
    const key = `${plan.place}:${JSON.stringify(state.progress.creations.home.pieces)}`;
    if (key === treeKey) return;
    treeKey = key;
    const built = treehouseOf(state.progress.creations.home.pieces);
    tree.innerHTML = treehouseSvg(built);
    treeLights.innerHTML = treehouseLightsSvg(built);
    // What the stops left behind: things from the workbench on the lawn, and the bridge over the pond.
    made.textContent = '';
    lawnThings(state.progress.creations.home.pieces, BENCH_AT.length, state.progress.tripsCompleted).forEach((t, i) => {
      const node = pin(t.svg, BENCH_W, (BENCH_W * THING_SIZE.h) / THING_SIZE.w, 0.5, 1);
      node.dataset.made = t.key;
      placeSprite(node, BENCH_AT[i].x, BENCH_AT[i].y, 1);
      made.append(node);
    });
    const bridge = bridgeOf(state.progress.creations.home.pieces);
    if (bridge) {
      const { water } = placeOf(plan.place);
      const node = pin(madeBridgeSvg(bridge), BRIDGE_BOX.w, BRIDGE_BOX.h, 0.5, 1);
      node.dataset.made = 'bridge';
      placeSprite(node, water.x + 4, water.y + 13, BRIDGE_SCALE);
      made.append(node);
    }
  };

  /* ---------- Moving ---------- */

  const cancelMoves = (): void => {
    for (const cancel of [...moving]) cancel();
  };

  interface MoveOpts {
    duration: number;
    lift: number;
    delay?: number;
    /** Stay in front of everything while in the air (the leapfrog). */
    over?: boolean;
    /** Light the pads up to this space as the character comes down. */
    lightTo?: number;
  }

  const move = (tok: Token, toIdx: number, opts: MoveOpts): Promise<void> => {
    const fromIdx = tok.idx;
    if (fromIdx === toIdx) {
      if (opts.lightTo !== undefined) lightPads(opts.lightTo);
      return Promise.resolve();
    }
    tok.idx = toIdx;
    const a = spot(fromIdx);
    const b = spot(toIdx);
    // On the far row there is little sky under the HUD strip: the arc stays below it.
    const headroom = Math.min(a.y, b.y) - TOKEN.h * FOOT * a.scale - ZONES.horizonY;
    const lift = motion.reduced ? 0 : Math.min(opts.lift, Math.max(HOP_LIFT, headroom + 8));
    const frames: Keyframe[] = [];
    for (let k = 0; k <= HOP_FRAMES; k++) {
      const t = k / HOP_FRAMES;
      const p = spot(fromIdx + (toIdx - fromIdx) * smooth(t));
      frames.push({ transform: at(p.x, p.y - lift * p.scale * Math.sin(Math.PI * t), p.scale), easing: 'linear' });
    }

    return task(
      async (sc) => {
        if (opts.delay) await sc.wait(opts.delay);
        tok.el.classList.add('is-rolling');
        tok.el.style.zIndex = opts.over ? String(FIELD.h * 2 + 2) : depth(tok, Math.max(a.y, b.y));
        if (b.dir !== tok.facing) {
          const fromDir = tok.facing;
          tok.facing = b.dir;
          if (motion.reduced) setFacing(tok, b.dir);
          else {
            void animate(
              tok.face,
              [{ transform: `scaleX(${fromDir})` }, { transform: `scaleX(${b.dir})` }],
              { duration: Math.min(TURN_MS, opts.duration), easing: EASE },
              sc,
            );
          }
        }
        if (opts.lightTo !== undefined) {
          const upTo = opts.lightTo;
          void sc.wait(opts.duration * LAND_AT).then(() => lightPads(upTo));
        }
        await animate(tok.el, frames, { duration: opts.duration, easing: 'linear' }, sc);
        settle(tok);
      },
      () => tok.el.classList.remove('is-rolling'),
    );
  };

  const doHop = (toPos: number, who: PlayerId): Promise<void> => {
    const to = Math.min(Math.max(0, Math.round(toPos)), plan.spaces);
    const passed = who !== leader;
    leader = who;
    pos = to;
    const lead = tokens[who];
    const follow = tokens[other(who)];
    // Motion slows as the day winds down (decision 89): a hop takes 480 ms at noon and 600 ms at dusk.
    const hopMs = Math.round(HOP_MS * (1 + 0.25 * progress));
    const followMs = Math.round(FOLLOW_DELAY_MS * (1 + progress));
    const leadMs = passed ? LEAP_MS : hopMs;
    const jobs: Array<Promise<void>> = [];
    if (passed) {
      // The turn passed: the new leader stands behind and hops over the other.
      follow.el.style.zIndex = depth(follow, point(follow.idx).y);
      jobs.push(move(lead, to, { duration: LEAP_MS, lift: LEAP_LIFT, over: true, lightTo: to }));
    } else {
      jobs.push(move(lead, to, { duration: hopMs, lift: HOP_LIFT, lightTo: to }));
    }
    jobs.push(move(follow, to - 1, { duration: hopMs, lift: HOP_LIFT, delay: followMs }));
    // A star the convoy has left goes back to its pad; one it lands on steps ahead.
    const star = stars.find((s) => s.status === 'road' && s.space === to);
    for (const s of stars) if (s.status === 'road') standStar(s, false);
    if (star) {
      jobs.push(
        task(async (sc) => {
          await sc.wait(leadMs * LAND_AT);
          await stepStarAhead(star, sc);
        }),
      );
    }
    return Promise.all(jobs).then(() => undefined);
  };

  /* ---------- Stars ---------- */

  const headOf = (tok: Token): { x: number; y: number; p: RoadPoint } => {
    const p = spot(tok.idx);
    return { x: p.x, y: p.y - TOKEN.h * FOOT * p.scale, p };
  };

  /** The centre of a star's sign, from where its sprite is anchored (and back). */
  const signUp = (s: StarStop): number => (STAR_STOP.h - SIGN.cy) * s.scale;
  const signAcross = (s: StarStop): number => (SIGN.cx - STAR_STOP.w / 2) * s.scale;

  /**
   * Where a lifted sign floats: just above the leader's head when there is
   * room, otherwise the nearest clear place beside it (a little ahead for
   * choice). It never covers either character, the GO buttons or the HUD strip.
   */
  const liftSpot = (s: StarStop): { cx: number; cy: number } => {
    const radius = SIGN.r * s.scale;
    const lead = tokenBox(tokens[leader].idx);
    const follow = tokenBox(tokens[other(leader)].idx);
    const go = [rectBox(ZONES.goLeft), rectBox(ZONES.goRight)];
    const dir = point(tokens[leader].idx).dir;
    const mid = (box: Box): { x: number; y: number } => ({ x: (box.l + box.r) / 2, y: (box.t + box.b) / 2 });
    const mine = mid(lead);
    const theirs = mid(follow);
    const free = (cx: number, cy: number): boolean =>
      cy - radius >= STAR_CEILING &&
      cx >= radius + 4 &&
      cx <= FIELD.w - radius - 4 &&
      circleClear(cx, cy, radius, lead, 2.5) &&
      circleClear(cx, cy, radius, follow, 4) &&
      go.every((box) => circleClear(cx, cy, radius, box, 4));
    const ideal = { cx: mine.x, cy: lead.t - radius - 3 };
    if (free(ideal.cx, ideal.cy)) return ideal;
    // Otherwise the free place that hugs the leader most closely, and is plainly the leader's.
    let best = { cx: ideal.cx, cy: Math.max(ideal.cy, STAR_CEILING + radius) };
    let bestCost = Infinity;
    for (let cy = STAR_CEILING + radius; cy <= lead.b + radius; cy += 2) {
      for (let dx = -90; dx <= 90; dx += 2) {
        const cx = mine.x + dx;
        if (!free(cx, cy)) continue;
        const near = Math.hypot(dx, cy - mine.y);
        const cost = near - (dx * dir > 0 ? 6 : 0) + (cy > mine.y ? 8 : 0) + (Math.hypot(cx - theirs.x, cy - theirs.y) < near + 12 ? 60 : 0);
        if (cost < bestCost) {
          bestCost = cost;
          best = { cx, cy };
        }
      }
    }
    return best;
  };

  /** The sign of a star stop without its peg (while it floats), or the whole stop again. */
  const clipSign = (node: Element, part: 'sign' | 'peg' | 'all'): void => {
    const svg = node.firstElementChild as SVGElement | null;
    if (!svg) return;
    const cut = Math.round((SIGN.bottom / STAR_STOP.h) * 1000) / 10;
    svg.style.clipPath = part === 'sign' ? `inset(0 0 ${100 - cut}% 0)` : part === 'peg' ? `inset(${cut}% 0 0 0)` : '';
  };

  /** Take a star off the board (it has been won) and put its sprite back in the road layer. */
  const dropStar = (s: StarStop): void => {
    s.el.firstElementChild?.classList.remove('rh-bob');
    s.el.classList.remove('is-lifted');
    s.el.classList.add('is-gone');
    clipSign(s.el, 'all');
    starLayer.append(s.el);
    s.status = 'gone';
    starHome(s);
  };

  /* ---------- Public API ---------- */

  const view: BoardView = {
    el: root,

    placeNow: () => plan.place,

    setPlan(next) {
      generation += 1;
      cancelMoves();
      plan = { place: next.place, spaces: Math.max(2, Math.round(next.spaces)), start: next.start, stars: next.stars.slice() };
      drawWorld();
      drawRoad();
      rainbowKey = '';
      flagKey = '';
      rainbowEl?.remove();
      flagEl?.remove();
      rainbowEl = flagEl = null;
      drawDecor();
      // The bridge stands over the water, and that lies somewhere else in every place.
      drawTree();
      view.place(Math.min(pos, plan.spaces), leader);
    },

    place(toPos, who) {
      generation += 1;
      cancelMoves();
      pos = Math.min(Math.max(0, Math.round(toPos)), plan.spaces);
      leader = who;
      tokens[who].idx = pos;
      tokens[other(who)].idx = pos - 1;
      settle(tokens.p1);
      settle(tokens.p2);
      standStars();
      lightPads(pos);
    },

    hop(toPos, who) {
      // A reset before this hop's turn comes makes it stale: it resolves without moving.
      const mine = generation;
      const run = (): Promise<void> => (mine === generation ? doHop(toPos, who) : Promise.resolve());
      queue = queue.then(run, run);
      return queue;
    },

    setEarned(n) {
      earned = Math.max(0, Math.round(n));
      stars.forEach((s, i) => {
        if (s.status === 'lifted') {
          if (i >= earned) return;
          dropStar(s);
        }
        showStar(s, i);
      });
    },

    async liftStar(index) {
      const s = stars[index];
      if (!s || s.status !== 'road') return;
      const from = at(s.x, s.y, s.scale);
      // The peg and its shadow stay on the road and fade; only the sign rises.
      const peg = s.el.cloneNode(true) as HTMLDivElement;
      peg.classList.add('board-star-peg');
      clipSign(peg, 'peg');
      starLayer.append(peg);
      void once((sc) => animate(peg, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: EASE }, sc)).then(() =>
        peg.remove(),
      );

      s.status = 'lifted';
      const target = liftSpot(s);
      s.x = target.cx - signAcross(s);
      s.y = target.cy + signUp(s);
      clipSign(s.el, 'sign');
      tokenLayer.append(s.el);
      s.el.classList.add('is-lifted');
      await once((sc) =>
        animate(
          s.el,
          [{ transform: from }, { transform: at(s.x, s.y, s.scale) }],
          { duration: motion.reduced ? 300 : LIFT_STAR_MS, easing: EASE_OUT },
          sc,
        ),
      );
      if (s.status === 'lifted') s.el.firstElementChild?.classList.add('rh-bob');
      else placeSprite(s.el, s.x, s.y, s.scale); // won or reset while it rose: it is back on its pad
    },

    releaseStar(index) {
      const s = stars[index];
      if (!s) {
        const head = headOf(tokens[leader]);
        return { x: head.x, y: head.y, size: SIGN.r * 2 };
      }
      // The sign's own centre and width, so a flying star can start exactly on it.
      const where = { x: s.x + signAcross(s), y: s.y - signUp(s), size: SIGN.r * 2 * s.scale };
      dropStar(s);
      return where;
    },

    setProgress(f, opts) {
      progress = Math.min(1, Math.max(0, f));
      applyTod(opts?.instant ?? false);
    },

    setDecor(next) {
      decor = next;
      drawTokens();
      drawDecor();
    },

    refresh() {
      drawWorld();
      drawTokens();
      drawKeepsakes();
      drawTree();
    },

    respond(player) {
      const tok = tokens[player];
      if (tok.asleep || resting || !visible) return;
      const now = clock.now();
      if (now - tok.lastRespond < RESPOND_GAP_MS) return;
      tok.lastRespond = now;
      if (tok.respondScope) drop(tok.respondScope);
      const sc = (tok.respondScope = sub());
      audio.sfx('tap', { gain: 0.3 });
      // A small hop on the spot, so the answer can be seen at token size (not while the convoy is moving).
      if (!motion.reduced && !tok.el.classList.contains('is-rolling')) {
        const dir = tok.facing;
        void animate(
          tok.face,
          [
            { transform: `scaleX(${dir}) translateY(0)` },
            { transform: `scaleX(${dir}) translateY(-9%)`, offset: 0.45 },
            { transform: `scaleX(${dir}) translateY(0)` },
          ],
          { duration: RESPOND_HOP_MS, easing: EASE, hold: false },
          sc,
        );
      }
      if (player === 'p2') {
        // The truck's lights blink twice.
        void (async () => {
          for (let i = 0; i < 2; i++) {
            tok.el.classList.add('is-lit');
            await sc.wait(300);
            tok.el.classList.remove('is-lit');
            await sc.wait(240);
          }
        })();
        sc.add(() => tok.el.classList.remove('is-lit'));
      } else {
        // The unicorn's mane shimmers.
        tok.el.classList.add('is-shimmer');
        sc.add(() => tok.el.classList.remove('is-shimmer'));
        void sc.wait(1000).then(() => tok.el.classList.remove('is-shimmer'));
      }
    },

    tokenAt(x, y) {
      if (resting || !visible) return null;
      let best: PlayerId | null = null;
      let bestD = TOUCH_RADIUS;
      for (const p of PLAYERS) {
        const pt = spot(tokens[p].idx);
        const d = Math.hypot(x - pt.x, y - (pt.y - TOKEN.h * FOOT * pt.scale * 0.5));
        if (d <= bestD) {
          bestD = d;
          best = p;
        }
      }
      return best;
    },

    leaderHead() {
      const head = headOf(tokens[leader]);
      return { x: head.x, y: head.y - 4 * head.p.scale };
    },

    setAsleep(player, asleep) {
      tokens[player].asleep = asleep;
      tokens[player].el.classList.toggle('is-asleep', asleep);
    },

    setResting(on) {
      if (resting === on) return;
      resting = on;
      root.classList.toggle('is-resting', on);
      applyTod(false);
    },

    setVisible(on) {
      if (visible === on) return fading ?? Promise.resolve();
      visible = on;
      // Read where the fade in flight has got to before stopping it, so a
      // reversed fade carries on from there instead of jumping.
      const from = root.classList.contains('is-hidden') ? 0 : Number(getComputedStyle(root).opacity);
      endFade?.();
      root.style.opacity = String(from);
      if (on) root.classList.remove('is-hidden');
      return (fading = new Promise<void>((resolve) => {
        const sc = sub();
        const end = (): void => {
          if (endFade !== end) return;
          endFade = null;
          fading = null;
          drop(sc);
          resolve();
        };
        endFade = end;
        void animate(root, [{ opacity: from }, { opacity: on ? 1 : 0 }], { duration: FADE_MS, easing: EASE }, sc).then(() => {
          root.classList.toggle('is-hidden', !on);
          end();
        });
      }));
    },
  };

  drawWorld();
  drawTokens();
  drawRoad();
  drawKeepsakes();
  drawTree();
  applyTod(true);
  view.place(0, leader);

  stage.field.append(root);
  scope.add(() => {
    cancelMoves();
    for (const sc of [...subs]) drop(sc);
    root.remove();
  });
  return view;
}

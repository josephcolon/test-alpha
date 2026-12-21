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
 */
import './board.css';
import {
  boardLightsSvg,
  boardSvg,
  CHAR,
  FLAG_HILL,
  flagHillSvg,
  KEEPSAKE_SLOTS,
  keepsakeSvg,
  mirrorX,
  PAD,
  padSvg,
  RAINBOW,
  rainbowSvg,
  STAR_STOP,
  starStopSvg,
  timeOfDay,
  todLayerSvg,
} from '../art';
import { audio } from '../audio';
import { animate, EASE, EASE_OUT, motion } from '../core/anim';
import { at, el, place as placeSprite, sprite } from '../core/dom';
import { stage } from '../core/stage';
import { clock, ms, type Scope } from '../core/time';
import { other, PLAYERS, type PlayerId, type TripDecor, type Who } from '../core/types';
import { sideOf, state } from '../state';
import { characterSvg } from '../ui/character';
import { popIn } from '../ui/fx';
import { FIELD, ROAD_ROWS, spacePoint, TOKEN, ZONES, type RoadPoint } from '../world/layout';

export interface BoardPlan {
  spaces: number;
  start: 'school' | 'park';
  stars: Array<{ space: number; owner: Who }>;
}

export interface BoardView {
  readonly el: HTMLElement;
  setPlan(plan: BoardPlan): void;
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
const FADE_MS = 600;
const TOD_MS = 1500;
const RESPOND_GAP_MS = 1200;
const TOUCH_RADIUS = 46;

/** Where a character's feet are inside its box (0..1 from the top). */
const FOOT = CHAR.groundY / CHAR.h;
/** Keepsake drawings use a square box of this size, anchored bottom-centre (see art/keepsakes). */
const KEEPSAKE_BOX = 60;
/** Trip decor is drawn a little smaller than the characters so it never crowds them. */
const RAINBOW_SCALE = 0.86;
const FLAG_HILL_SCALE = 0.8;
/** Half the width of the road ribbon, for things that stand beside it. */
const ROAD_HALF = 19;
/** A lifted star never rises into the HUD strip. */
const STAR_CEILING = ZONES.horizonY + 2;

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
  golden.innerHTML = todLayerSvg('golden');
  dusk.innerHTML = todLayerSvg('dusk');
  world.append(base, golden, dusk, lights);

  const road = el('div', { class: 'board__road' });
  const padLayer = el('div', { class: 'board__group board__pads' });
  const decorLayer = el('div', { class: 'board__group board__decor' });
  const keepsakeLayer = el('div', { class: 'board__group board__keepsakes' });
  const starLayer = el('div', { class: 'board__group board__stars' });
  road.append(padLayer, decorLayer, keepsakeLayer, starLayer);

  const tokenLayer = el('div', { class: 'board__tokens' });
  root.append(world, road, tokenLayer);

  let plan: BoardPlan = { spaces: 24, start: 'school', stars: [] };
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
  let fadeScope: Scope | null = null;

  const point = (index: number): RoadPoint => spacePoint(index, plan.spaces);
  const mirrored = (): boolean => sideOf('p1') === 'right';

  /* ---------- Characters ---------- */

  const makeToken = (player: PlayerId): Token => {
    const node = sprite('<div class="board-token__face"></div>', TOKEN.w, TOKEN.h, 0.5, FOOT);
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
      if (markup === tokenKeys[p]) continue;
      tokenKeys[p] = markup;
      tokens[p].face.innerHTML = markup;
    }
  };

  /** Nearer rows overlap farther ones; on the same row the leader is in front. */
  const depth = (tok: Token, y: number): string => String(Math.round(y) * 2 + (tok.player === leader ? 1 : 0));

  const setFacing = (tok: Token, dir: 1 | -1): void => {
    tok.facing = dir;
    tok.face.style.transform = `scaleX(${dir})`;
  };

  const settle = (tok: Token): void => {
    const p = point(tok.idx);
    placeSprite(tok.el, p.x, p.y, p.scale);
    tok.el.style.zIndex = depth(tok, p.y);
    setFacing(tok, p.dir);
  };

  /* ---------- World ---------- */

  const drawWorld = (): void => {
    const key = `${plan.start}:${mirrored()}`;
    if (key === worldKey) return;
    worldKey = key;
    const opts = { start: plan.start, mirrored: mirrored() };
    base.innerHTML = boardSvg(opts);
    lights.innerHTML = boardLightsSvg(opts);
  };

  const applyTod = (instant: boolean): void => {
    const t = resting ? { golden: timeOfDay(1).golden, dusk: 1, lights: 1 } : timeOfDay(progress);
    const layers: Array<[HTMLElement, number]> = [
      [golden, t.golden],
      [dusk, t.dusk],
      [lights, t.lights],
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

  const starHome = (s: StarStop): void => {
    const p = point(s.space);
    s.x = p.x;
    s.y = p.y + 2 * p.scale;
    s.scale = p.scale;
    placeSprite(s.el, s.x, s.y, s.scale);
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
      const pad = sprite(padSvg(), PAD.w, PAD.h, 0.5, 0.5);
      pad.classList.add('board-pad');
      pad.dataset.space = String(i);
      placeSprite(pad, p.x, p.y, p.scale);
      padLayer.append(pad);
      pads.push(pad);
    }
    for (const s of stars) s.el.remove();
    stars = plan.stars.map((def, index) => {
      const node = sprite(starStopSvg(def.owner), STAR_STOP.w, STAR_STOP.h, 0.5, 1);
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
   * Where the rainbow stands: about two spaces ahead of where it was painted,
   * moved along to the nearest straight piece of road so the arch never
   * straddles a bend.
   */
  const rainbowCentre = (from: number): number => {
    const clampIdx = (c: number): number => Math.min(Math.max(c, 1), plan.spaces - 2);
    const straight = (c: number): boolean => {
      const y = point(c).y;
      return Math.abs(point(c - 1).y - y) < 0.5 && Math.abs(point(c + 1).y - y) < 0.5;
    };
    const ahead = clampIdx(from + 2);
    for (let step = 0; step <= plan.spaces; step += 0.5) {
      for (const c of [ahead + step, ahead - step]) {
        if (c === clampIdx(c) && straight(c)) return c;
      }
    }
    return ahead;
  };

  const drawDecor = (): void => {
    // The rainbow stands over the road just ahead of where it was painted.
    const colors = decor?.rainbow ?? null;
    const rAt = decor?.rainbowAt ?? null;
    const rKey = colors && rAt !== null ? `${rAt}:${plan.spaces}:${colors.join(',')}` : '';
    if (rKey !== rainbowKey) {
      rainbowKey = rKey;
      rainbowEl?.remove();
      rainbowEl = null;
      if (colors && rAt !== null) {
        const p = point(rainbowCentre(rAt));
        const s = p.scale * RAINBOW_SCALE;
        rainbowEl = sprite(rainbowSvg(colors), RAINBOW.w, RAINBOW.h, 0.5, 1);
        rainbowEl.classList.add('board-rainbow');
        placeSprite(rainbowEl, p.x, p.y + 8 * p.scale, s);
        decorLayer.append(rainbowEl);
        void popIn(rainbowEl.firstElementChild as Element, scope, 520);
      }
    }

    // The flag hill sits in the meadow beside the road, on the side with room:
    // below the far row, above everything else, and a little ahead so the
    // convoy does not stand in front of it.
    const fAt = decor?.flagHillAt ?? null;
    const fKey = fAt !== null ? `${fAt}:${plan.spaces}` : '';
    if (fKey !== flagKey) {
      flagKey = fKey;
      flagEl?.remove();
      flagEl = null;
      if (fAt !== null) {
        const p = point(Math.min(fAt + 0.8, plan.spaces - 1));
        const s = p.scale * FLAG_HILL_SCALE;
        const below = p.y < (ROAD_ROWS.far + ROAD_ROWS.middle) / 2;
        const y = below ? p.y + (ROAD_HALF + 2) * p.scale + FLAG_HILL.h * s : p.y - (ROAD_HALF - 3) * p.scale;
        flagEl = sprite(flagHillSvg(), FLAG_HILL.w, FLAG_HILL.h, 0.5, 1);
        flagEl.classList.add('board-flag-hill');
        placeSprite(flagEl, p.x, y, s);
        decorLayer.append(flagEl);
        void popIn(flagEl.firstElementChild as Element, scope, 520);
      }
    }
  };

  const drawKeepsakes = (): void => {
    keepsakeLayer.textContent = '';
    const flip = mirrored();
    for (const k of state.progress.keepsakes) {
      const slot = KEEPSAKE_SLOTS.board[k.kind]?.[k.slot];
      if (!slot) continue;
      const node = sprite(keepsakeSvg(k.kind), KEEPSAKE_BOX, KEEPSAKE_BOX, 0.5, 1);
      node.classList.add('board-keepsake');
      node.dataset.kind = k.kind;
      placeSprite(node, mirrorX(slot.x, flip), slot.y, slot.scale, flip);
      keepsakeLayer.append(node);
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
    const sc = scope.child();
    return new Promise<void>((resolve) => {
      const done = (): void => {
        if (!moving.delete(done)) return;
        sc.dispose();
        tok.el.classList.remove('is-rolling');
        resolve();
      };
      moving.add(done);

      const a = point(fromIdx);
      const b = point(toIdx);
      // On the far row there is little sky under the HUD strip: the arc stays below it.
      const headroom = Math.min(a.y, b.y) - TOKEN.h * FOOT * a.scale - ZONES.horizonY;
      const lift = motion.reduced ? 0 : Math.min(opts.lift, Math.max(HOP_LIFT, headroom + 8));
      const frames: Keyframe[] = [];
      for (let k = 0; k <= HOP_FRAMES; k++) {
        const t = k / HOP_FRAMES;
        const p = point(fromIdx + (toIdx - fromIdx) * smooth(t));
        frames.push({ transform: at(p.x, p.y - lift * p.scale * Math.sin(Math.PI * t), p.scale), easing: 'linear' });
      }

      const run = async (): Promise<void> => {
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
        done();
      };
      void run();
    });
  };

  const doHop = (toPos: number, who: PlayerId): Promise<void> => {
    const to = Math.min(Math.max(0, Math.round(toPos)), plan.spaces);
    const passed = who !== leader;
    leader = who;
    pos = to;
    const lead = tokens[who];
    const follow = tokens[other(who)];
    if (passed) {
      // The turn passed: the new leader stands behind and hops over the other.
      follow.el.style.zIndex = depth(follow, point(follow.idx).y);
      return Promise.all([
        move(lead, to, { duration: LEAP_MS, lift: LEAP_LIFT, over: true, lightTo: to }),
        move(follow, to - 1, { duration: HOP_MS, lift: HOP_LIFT, delay: FOLLOW_DELAY_MS }),
      ]).then(() => undefined);
    }
    return Promise.all([
      move(lead, to, { duration: HOP_MS, lift: HOP_LIFT, lightTo: to }),
      move(follow, to - 1, { duration: HOP_MS, lift: HOP_LIFT, delay: FOLLOW_DELAY_MS }),
    ]).then(() => undefined);
  };

  /* ---------- Stars ---------- */

  const headOf = (tok: Token): { x: number; y: number; p: RoadPoint } => {
    const p = point(tok.idx);
    return { x: p.x, y: p.y - TOKEN.h * FOOT * p.scale, p };
  };

  /** Size of the star glyph inside the star-stop box, and how far its centre is above the anchor. */
  const starBox = (s: StarStop): { size: number; up: number } => ({
    size: (STAR_STOP.w - 4) * s.scale,
    up: (STAR_STOP.h - STAR_STOP.w / 2) * s.scale,
  });

  /** Take a star off the board (it has been won) and put its sprite back in the road layer. */
  const dropStar = (s: StarStop): void => {
    s.el.firstElementChild?.classList.remove('rh-bob');
    s.el.classList.remove('is-lifted');
    s.el.classList.add('is-gone');
    starLayer.append(s.el);
    s.status = 'gone';
    starHome(s);
  };

  /* ---------- Public API ---------- */

  const view: BoardView = {
    el: root,

    setPlan(next) {
      cancelMoves();
      plan = { spaces: Math.max(2, Math.round(next.spaces)), start: next.start, stars: next.stars.slice() };
      drawWorld();
      drawRoad();
      rainbowKey = '';
      flagKey = '';
      rainbowEl?.remove();
      flagEl?.remove();
      rainbowEl = flagEl = null;
      drawDecor();
      view.place(Math.min(pos, plan.spaces), leader);
    },

    place(toPos, who) {
      cancelMoves();
      pos = Math.min(Math.max(0, Math.round(toPos)), plan.spaces);
      leader = who;
      tokens[who].idx = pos;
      tokens[other(who)].idx = pos - 1;
      settle(tokens.p1);
      settle(tokens.p2);
      lightPads(pos);
    },

    hop(toPos, who) {
      const run = (): Promise<void> => doHop(toPos, who);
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
      s.status = 'lifted';
      const head = headOf(tokens[leader]);
      const size = STAR_STOP.h * s.scale;
      // Straight above the head when there is sky for it; on the far row the
      // star stays under the HUD strip and floats just ahead instead.
      let x = head.x;
      let y = head.y - 2 * s.scale;
      const over = STAR_CEILING - (y - size);
      if (over > 0) {
        y += over;
        x += head.p.dir * Math.min(1, over / (size * 0.5)) * (TOKEN.w * 0.5 + STAR_STOP.w * 0.2) * s.scale;
      }
      x = Math.min(Math.max(x, STAR_STOP.w / 2), FIELD.w - STAR_STOP.w / 2);
      const from = at(s.x, s.y, s.scale);
      s.x = x;
      s.y = y;
      tokenLayer.append(s.el);
      s.el.classList.add('is-lifted');
      await animate(
        s.el,
        [{ transform: from }, { transform: at(x, y, s.scale) }],
        { duration: motion.reduced ? 300 : LIFT_STAR_MS, easing: EASE_OUT },
        scope,
      );
      if (s.status === 'lifted') s.el.firstElementChild?.classList.add('rh-bob');
    },

    releaseStar(index) {
      const s = stars[index];
      if (!s) {
        const head = headOf(tokens[leader]);
        return { x: head.x, y: head.y, size: STAR_STOP.w - 4 };
      }
      const box = starBox(s);
      const where = { x: s.x, y: s.y - box.up, size: box.size };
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
    },

    respond(player) {
      const tok = tokens[player];
      if (tok.asleep || resting || !visible) return;
      const now = clock.now();
      if (now - tok.lastRespond < RESPOND_GAP_MS) return;
      tok.lastRespond = now;
      tok.respondScope?.dispose();
      const sc = (tok.respondScope = scope.child());
      audio.sfx('tap', { gain: 0.3 });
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
        const pt = point(tokens[p].idx);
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
      if (visible === on) return Promise.resolve();
      visible = on;
      fadeScope?.dispose();
      const sc = (fadeScope = scope.child());
      if (on) root.classList.remove('is-hidden');
      const from = Number(getComputedStyle(root).opacity);
      return animate(root, [{ opacity: from }, { opacity: on ? 1 : 0 }], { duration: FADE_MS, easing: EASE }, sc).then(
        () => {
          root.classList.toggle('is-hidden', !on);
        },
      );
    },
  };

  drawWorld();
  drawTokens();
  drawRoad();
  drawKeepsakes();
  applyTod(true);
  view.place(0, leader);

  stage.field.append(root);
  scope.add(() => {
    cancelMoves();
    root.remove();
  });
  return view;
}

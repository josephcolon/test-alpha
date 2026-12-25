/**
 * Board view harness (development only; not part of the production build).
 * Open /road-home/dev/board.html while `npx vite` is running.
 *
 * Parameters (all optional):
 *   spaces=22..27   pos=0..spaces   leader=p1|p2   f=0..1 (default pos / spaces)
 *   start=school|park   stars=4:p2,9:p1,13:p2,18:p1,22:both   earned=n
 *   place=valley|farm|seaside|snow|city
 *   mirrored=1   resting=1   asleep=p1|p2   reduced=1   hidden=1
 *   rainbow=<space>   flag=<space>   shiny=1   mane=violet   crown=stars   sticker=heart
 *   unicorn=blossom|starlight|sunny   truck=dump|fire|tow   keepsakes=1
 *   lift=<star index>   zones=1 (reserved zones)   ui=0 (no buttons)
 *   slow=<n> (animations n times slower)   auto=1 (walk the whole road)   every=<ms between hops>
 * Nothing here is saved: settings and progress are changed in memory only.
 * The view is also on window.__board with { view, hop(), pass(), lift(), release() }.
 */
import { boot } from '../src/boot';
import { motion } from '../src/core/anim';
import { el, U } from '../src/core/dom';
import { makeRng } from '../src/core/rng';
import { onTap } from '../src/core/input';
import { stage } from '../src/core/stage';
import { clock, Scope } from '../src/core/time';
import { other, PLACE_IDS, type KeepsakeKind, type PlayerId, type TripDecor, type Who } from '../src/core/types';
import { createBoardView, type BoardPlan } from '../src/scenes/board';
import { state } from '../src/state';
import { SLOTS_PER_KIND } from '../src/art';
import { ZONES, type Rect } from '../src/world/layout';
import { SAMPLE_MADE } from './sample-made';
import { sampleTree } from './sample-tree';

const q = new URLSearchParams(location.search);
const num = (key: string, fallback: number): number => {
  const n = Number(q.get(key));
  return q.has(key) && Number.isFinite(n) ? n : fallback;
};
const pick = <T extends string>(key: string, allowed: readonly T[]): T | null =>
  allowed.find((a) => a === q.get(key)) ?? null;

function defaultStars(spaces: number): BoardPlan['stars'] {
  const owners: Who[] = ['p2', 'p1', 'p2', 'p1', 'both'];
  return owners.map((owner, i) => ({ space: Math.round(((i + 1) * (spaces - 2)) / 6), owner }));
}

function parseStars(text: string): BoardPlan['stars'] {
  return text
    .split(',')
    .map((part) => part.split(':'))
    .filter((pair) => pair.length === 2 && Number.isFinite(Number(pair[0])))
    .map(([space, owner]) => ({
      space: Number(space),
      owner: owner === 'p1' || owner === 'p2' ? owner : ('both' as Who),
    }));
}

async function start(): Promise<void> {
  await boot();
  if (q.has('slow')) clock.animScale = Math.max(0.05, num('slow', 1));
  if (q.get('reduced') === '1') {
    motion.reduced = true;
    document.documentElement.classList.add('reduce-motion');
  }

  // In memory only: nothing is written to this device's saved game.
  if (q.get('mirrored') === '1') state.settings = { ...state.settings, p1Side: 'right' };
  const unicorn = pick('unicorn', ['blossom', 'starlight', 'sunny'] as const);
  const truck = pick('truck', ['dump', 'fire', 'tow'] as const);
  state.progress = {
    ...state.progress,
    rides: { p1: unicorn ?? state.progress.rides.p1, p2: truck ?? state.progress.rides.p2 },
  };
  if (q.get('keepsakes') === '1') {
    const kinds = Object.keys(SLOTS_PER_KIND) as KeepsakeKind[];
    state.progress = {
      ...state.progress,
      keepsakes: kinds.flatMap((kind) =>
        Array.from({ length: SLOTS_PER_KIND[kind] }, (_, slot) => ({ kind, slot, by: 'p1' as PlayerId })),
      ),
    };
  }

  if (q.has('tree')) {
    const pieces = [...sampleTree(makeRng(3), Number(q.get('tree'))), ...(q.get('made') === '1' ? SAMPLE_MADE : [])];
    state.progress = { ...state.progress, creations: { ...state.progress.creations, home: { pieces } } };
  }
  const spaces = Math.round(num('spaces', 24));
  const plan: BoardPlan = {
    place: pick('place', PLACE_IDS) ?? 'valley',
    spaces,
    start: pick('start', ['school', 'park'] as const) ?? 'school',
    stars: q.has('stars') ? parseStars(q.get('stars') ?? '') : defaultStars(spaces),
  };
  let pos = Math.min(spaces, Math.max(0, Math.round(num('pos', 0))));
  let leader: PlayerId = pick('leader', ['p1', 'p2'] as const) ?? 'p2';

  const scope = new Scope();
  const view = createBoardView(scope);
  view.setPlan(plan);
  view.refresh();

  const decor: TripDecor = {
    unicorn: {
      mane: pick('mane', ['pink', 'aqua', 'gold', 'violet', 'rainbow'] as const),
      crown: pick('crown', ['gold', 'flowers', 'stars'] as const),
      sticker: pick('sticker', ['heart', 'star', 'moon', 'flower'] as const),
    },
    rainbow: q.has('rainbow') ? ['#f08a8a', '#ffb070', '#ffd66b', '#8fd49a', '#6fb4ee', '#b99aee'] : null,
    rainbowAt: q.has('rainbow') ? num('rainbow', 0) : null,
    flagHillAt: q.has('flag') ? num('flag', 0) : null,
    truckShiny: q.get('shiny') === '1',
  };
  view.setDecor(decor);

  const earnedAt = (p: number): number => plan.stars.filter((s) => s.space < p).length;
  const sync = (instant = false): void => {
    view.setProgress(num('f', pos / spaces), { instant });
    document.documentElement.dataset.pos = String(pos);
  };
  view.place(pos, leader);
  view.setEarned(num('earned', earnedAt(pos)));
  sync(true);
  const asleep = pick('asleep', ['p1', 'p2'] as const);
  if (asleep) view.setAsleep(asleep, true);
  if (q.get('resting') === '1') view.setResting(true);
  if (q.get('hidden') === '1') void view.setVisible(false);

  let lifted = -1;
  const starHere = (): number => plan.stars.findIndex((s) => s.space === pos);
  const api = {
    view,
    async hop(): Promise<void> {
      if (pos >= spaces) return;
      pos += 1;
      await view.hop(pos, leader);
      if (!q.has('f')) sync();
    },
    pass(): Promise<void> {
      leader = other(leader);
      return api.hop();
    },
    async lift(index = starHere()): Promise<void> {
      if (index < 0) return;
      lifted = index;
      await view.liftStar(index);
    },
    release(): void {
      if (lifted < 0) return;
      const where = view.releaseStar(lifted);
      lifted = -1;
      // Show where a flying star would take over.
      const mark = el('div', { class: 'dev-mark' });
      mark.style.width = mark.style.height = U(where.size);
      mark.style.transform = `translate(${U(where.x - where.size / 2)}, ${U(where.y - where.size / 2)})`;
      stage.field.append(mark);
      void scope.wait(1500).then(() => mark.remove());
    },
  };
  (window as unknown as { __board: typeof api }).__board = api;

  if (q.has('lift')) void api.lift(Math.round(num('lift', 0)));

  // Tapping a character makes it respond.
  scope.listen(stage.root, 'pointerdown', (ev: PointerEvent) => {
    const p = stage.toField(ev.clientX, ev.clientY);
    const who = view.tokenAt(p.x, p.y);
    if (who) view.respond(who);
  });

  if (q.get('zones') === '1') {
    const zone = (r: Rect, name: string): void => {
      const z = el('div', { class: 'dev-zone', 'data-zone': name });
      z.style.cssText = `left:${U(r.x)};top:${U(r.y)};width:${U(r.w)};height:${U(r.h)}`;
      stage.field.append(z);
    };
    zone(ZONES.goLeft, 'go');
    zone(ZONES.goRight, 'go');
    zone(ZONES.bannerLeft, 'hud');
    zone(ZONES.bannerRight, 'hud');
    zone(ZONES.rail, 'hud');
    zone({ x: 0, y: 0, w: 694, h: ZONES.horizonY }, 'band');
  }

  if (q.get('ui') !== '0') {
    const bar = el('div', { class: 'dev-bar' });
    const button = (label: string, fn: () => void): void => {
      const b = el('button', { class: 'dev-btn', 'data-tap': `dev-${label.replace(/\W+/g, '-')}` }, [label]);
      onTap(b, fn, scope);
      bar.append(b);
    };
    button('hop', () => void api.hop());
    button('pass + hop', () => void api.pass());
    button('lift star', () => void api.lift());
    button('release', () => api.release());
    button('asleep', () => {
      const on = !view.el.querySelector('[data-player="p2"].is-asleep');
      view.setAsleep('p1', on);
      view.setAsleep('p2', on);
    });
    button('rest', () => view.setResting(!view.el.classList.contains('is-resting')));
    stage.field.append(bar);
  }

  if (q.get('auto') === '1') {
    const every = num('every', 900);
    let hops = 0;
    while (pos < spaces) {
      await scope.idle(every);
      const index = starHere();
      if (index >= 0 && lifted !== index && earnedAt(pos + 1) > earnedAt(pos)) {
        await api.lift(index);
        await scope.idle(every);
        api.release();
      }
      hops += 1;
      if (hops % 3 === 0) await api.pass();
      else await api.hop();
    }
  }
}

void start();

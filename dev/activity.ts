/**
 * Single-activity harness (development only; not part of the production build).
 * Open /road-home/dev/activity.html while `npx vite` is running.
 *
 *   ?id=<activity id>     which activity (default: the first one found)
 *   &level=1..5           difficulty
 *   &seed=n               deterministic round
 *   &owner=p1|p2|both     whose star it is (default: the activity's own track)
 *   &solo=p1|p2           a solo ride
 *   &trips=n               finished trips, for what is on the shelves (default: this browser's saved count)
 *   &swap=1               player one sits on the right
 *   &mane= &crown= &sticker=   cosmetics already chosen this trip
 *   &shiny=1              the truck has been washed
 *   &fast=1               short animations and idle timers
 *   &list=1               print the pools instead of running
 *   &id=treehouse         building the treehouse at home (not in the pools)
 *   &id=reference         the reference project (dev/reference.ts; not in the pools)
 *
 * What is made is kept like in the game (this origin's storage), so a second
 * visit wears it, and drawn jobs are remembered.
 *
 * When the activity ends, <html data-result> holds the JSON result.
 */
import { boardSvg } from '../src/art';
import { activityKind, activityPools, cancelActivity, runActivity, type ActivityRequest } from '../src/activities';
import { boot } from '../src/boot';
import { el } from '../src/core/dom';
import { flags } from '../src/core/flags';
import { stage } from '../src/core/stage';
import type { CrownKind, ManeColor, PlayerId, StickerKind, TripDecor, Who } from '../src/core/types';
import { rememberJobs } from '../src/core/creations';
import { openActivity } from '../src/activities/host';
import { keepCreations, state, updateProgress } from '../src/state';
import { reference } from './reference';
import { treehouseDef } from '../src/activities/treehouse';
import { TREEHOUSE_ID } from '../src/core/treehouse';

const q = new URLSearchParams(location.search);
const player = (v: string | null): PlayerId | null => (v === 'p1' || v === 'p2' ? v : null);

async function main(): Promise<void> {
  // The harness never touches saved settings: the side swap is for this page load only.
  if (q.get('swap') === '1') state.settings = { ...state.settings, p1Side: 'right' };
  await boot();

  const world = el('div', { class: 'stage-fill' });
  world.innerHTML = boardSvg({ place: 'valley', start: 'school', mirrored: q.get('swap') === '1' });
  stage.field.append(world);

  const pools = activityPools();
  const all = [...pools.p2.learning, ...pools.p2.delight, ...pools.p1.learning, ...pools.p1.delight, ...pools.together, ...pools.both];
  const out = document.getElementById('dev-result') as HTMLElement;
  if (q.get('list') === '1') {
    out.textContent = JSON.stringify(pools);
    document.documentElement.dataset.pools = JSON.stringify(pools);
    return;
  }

  const id = q.get('id') ?? all[0] ?? 'breath';
  const track: Who = id === reference.id ? 'p2' : id === TREEHOUSE_ID ? 'both' : [...pools.both, ...pools.together].includes(id)
    ? 'both'
    : [...pools.p1.learning, ...pools.p1.delight].includes(id)
      ? 'p1'
      : 'p2';
  const owner: Who = q.get('owner') === 'both' ? 'both' : (player(q.get('owner')) ?? track);
  const given = id === reference.id ? reference : id === TREEHOUSE_ID ? treehouseDef() : undefined;
  const decor: TripDecor = {
    unicorn: {
      mane: (q.get('mane') as ManeColor | null) ?? null,
      crown: (q.get('crown') as CrownKind | null) ?? null,
      sticker: (q.get('sticker') as StickerKind | null) ?? null,
    },
    rainbow: null,
    rainbowAt: null,
    flagHillAt: null,
    truckShiny: q.get('shiny') === '1',
  };
  const req: ActivityRequest = {
    activityId: id,
    owner,
    solo: player(q.get('solo')),
    level: Number(q.get('level')) || 1,
    ...(q.has('trips') ? { trips: Number(q.get('trips')) } : {}),
    seed: flags.seed ?? 1,
    decor,
    recentJobs: state.progress.jobs[id],
    keep: keepCreations,
  };
  document.documentElement.dataset.kind = activityKind(id);
  (window as unknown as { __act: unknown }).__act = { cancel: cancelActivity, req };

  const result = await (given ? openActivity(req, given) : runActivity(req));
  updateProgress((p) => ({ ...p, jobs: rememberJobs(p.jobs, id, result.jobs ?? []) }));
  const json = JSON.stringify(result);
  document.documentElement.dataset.result = json;
  out.textContent = `${id}: ${json}`;
}

void main();

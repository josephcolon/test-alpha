/**
 * Single-activity harness (development only; not part of the production build).
 * Open /road-home/dev/activity.html while `npx vite` is running.
 *
 *   ?id=<activity id>     which activity (default: the first one found)
 *   &level=1..3           difficulty
 *   &seed=n               deterministic round
 *   &owner=p1|p2|both     whose star it is (default: the activity's own track)
 *   &solo=p1|p2           a solo ride
 *   &swap=1               player one sits on the right
 *   &mane= &crown= &sticker=   cosmetics already chosen this trip
 *   &shiny=1              the truck has been washed
 *   &fast=1               short animations and idle timers
 *   &list=1               print the pools instead of running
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
import { state } from '../src/state';

const q = new URLSearchParams(location.search);
const player = (v: string | null): PlayerId | null => (v === 'p1' || v === 'p2' ? v : null);

async function main(): Promise<void> {
  // The harness never touches saved settings: the side swap is for this page load only.
  if (q.get('swap') === '1') state.settings = { ...state.settings, p1Side: 'right' };
  await boot();

  const world = el('div', { class: 'stage-fill' });
  world.innerHTML = boardSvg({ start: 'school', mirrored: q.get('swap') === '1' });
  stage.field.append(world);

  const pools = activityPools();
  const all = [...pools.p2.learning, ...pools.p2.delight, ...pools.p1.learning, ...pools.p1.delight, ...pools.both];
  const out = document.getElementById('dev-result') as HTMLElement;
  if (q.get('list') === '1') {
    out.textContent = JSON.stringify(pools);
    document.documentElement.dataset.pools = JSON.stringify(pools);
    return;
  }

  const id = q.get('id') ?? all[0] ?? 'breath';
  const track: Who = pools.both.includes(id)
    ? 'both'
    : [...pools.p1.learning, ...pools.p1.delight].includes(id)
      ? 'p1'
      : 'p2';
  const owner: Who = q.get('owner') === 'both' ? 'both' : (player(q.get('owner')) ?? track);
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
    seed: flags.seed ?? 1,
    decor,
  };
  document.documentElement.dataset.kind = activityKind(id);
  (window as unknown as { __act: unknown }).__act = { cancel: cancelActivity, req };

  const result = await runActivity(req);
  const json = JSON.stringify(result);
  document.documentElement.dataset.result = json;
  out.textContent = `${id}: ${json}`;
}

void main();

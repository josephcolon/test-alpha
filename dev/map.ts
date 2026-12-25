/**
 * The map of places (development only). Open /road-home/dev/map.html while
 * `npx vite` is running.
 *
 *   ?trips=0..9          finished trips: what is still under clouds (default 0)
 *   ?offered=<place>     the one that glows (default valley)
 *   ?opens=snow|city     the moment its clouds drift away instead of the map
 *   ?under=<place>       the board under it (default valley)
 */
import { boot } from '../src/boot';
import { Scope } from '../src/core/time';
import { PLACE_IDS } from '../src/core/types';
import { createBoardView } from '../src/scenes/board';
import { cloudsDrift, openPlaceMap } from '../src/scenes/place-map';

const q = new URLSearchParams(location.search);
const place = (key: string) => PLACE_IDS.find((p) => p === q.get(key)) ?? null;

void (async () => {
  await boot();
  const scope = new Scope();
  const board = createBoardView(scope);
  board.setPlan({ place: place('under') ?? 'valley', spaces: 24, start: 'school', stars: [] });
  board.refresh();
  board.place(0, 'p1');
  const opens = place('opens');
  if (opens) await cloudsDrift(scope, opens);
  else openPlaceMap(scope, { offered: place('offered') ?? 'valley', tripsCompleted: Number(q.get('trips') ?? 0), onPick: (p) => console.info('picked', p) });
  document.documentElement.dataset.done = '1';
})();

/** Road Home Islands: reads the address, starts the app, and opens a window for the tests. */
import { App } from './app/app.ts';
import { installDebug, installHooks } from './app/hooks.ts';
import { ISLES } from './isles/types.ts';
import { loadFont } from './ui/font.ts';

loadFont();
const query = new URLSearchParams(location.search);
const num = (k: string): number | null => {
  const v = Number(query.get(k));
  return query.has(k) && Number.isFinite(v) ? v : null;
};
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const stage = document.getElementById('stage')!;

const app = new App(stage, document.getElementById('view') as HTMLCanvasElement, document.getElementById('ui')!, motion.matches || query.has('calm'), {
  seed: num('seed') ?? 7,
  isle: ISLES.find((id) => id === query.get('isle')) ?? null,
  save: !query.has('nosave'),
  ratio: num('q'),
  day: num('t'),
});
motion.addEventListener?.('change', (e) => { app.reduced = e.matches; });
app.manual = query.has('manual');
installHooks(app);
if (query.has('debug')) installDebug(app, stage);

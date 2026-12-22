/**
 * A quiet dev server for the harness pages, one per person or lane:
 *
 *   RH_PORT=5611 npx vite --config dev/vite.lane.ts
 *
 * Hot reload is off, so somebody else's edit never reloads your page; reload
 * the page yourself to see yours. Each port keeps its own dependency cache.
 */
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mergeConfig } from 'vite';
import base from '../vite.config';

const port = Number(process.env.RH_PORT ?? 5173);

export default mergeConfig(base, {
  cacheDir: join(tmpdir(), `road-home-vite-${port}`),
  server: { port, strictPort: true, hmr: false },
});

/**
 * The first game (the board) as it lies beside the islands, at /road-home/classic/. Same source as
 * the plain build; only its surroundings differ: no manifest and no service worker of its own,
 * because the one of the whole site looks after both games.
 */
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { voManifest } from '../vite-vo-manifest';

const SITE = '/road-home/';
const BASE = `${SITE}classic/`;

function besideTheIslands(): Plugin {
  return {
    name: 'beside-the-islands',
    enforce: 'pre',
    load(id) {
      return /\/src\/pwa\.ts$/.test(id) ? 'export function registerServiceWorker() {}' : null;
    },
    transformIndexHtml: {
      order: 'post',
      // The page names its icons by address; the tag gives the grown-up panel its way back.
      handler: (html) =>
        html
          .replaceAll(`"${SITE}icons/`, `"${BASE}icons/`)
          .replace('</head>', '  <meta name="islands" content="../" />\n  </head>'),
    },
  };
}

export default defineConfig({
  root: fileURLToPath(new URL('../..', import.meta.url)),
  base: BASE,
  build: { target: ['safari16', 'es2020'], assetsInlineLimit: 0 },
  plugins: [voManifest(), besideTheIslands()],
});

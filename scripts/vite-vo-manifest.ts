/**
 * Vite plugin: exposes the list of narrator clips that actually exist in
 * public/audio/vo as the virtual module `virtual:vo-manifest`.
 * The game only ever requests clips named here, so a missing clip is skipped
 * silently and nothing 404s.
 */
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

const VIRTUAL_ID = 'virtual:vo-manifest';
const RESOLVED_ID = '\0' + VIRTUAL_ID;

export function listVoiceClips(root: string): string[] {
  try {
    return readdirSync(resolve(root, 'public/audio/vo'))
      .filter((f) => f.toLowerCase().endsWith('.mp3'))
      .map((f) => f.slice(0, -4))
      .sort();
  } catch {
    return [];
  }
}

export function voManifest(): Plugin {
  let root = process.cwd();
  return {
    name: 'road-home-vo-manifest',
    configResolved(config) {
      root = config.root;
    },
    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : null;
    },
    load(id) {
      if (id !== RESOLVED_ID) return null;
      return `export default ${JSON.stringify(listVoiceClips(root))};`;
    },
    configureServer(server) {
      const dir = resolve(root, 'public/audio/vo');
      server.watcher.add(dir);
      const refresh = (file: string): void => {
        if (!file.startsWith(dir)) return;
        const mod = server.moduleGraph.getModuleById(RESOLVED_ID);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.on('add', refresh);
      server.watcher.on('unlink', refresh);
    },
  };
}

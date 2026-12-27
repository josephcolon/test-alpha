/** The bench by itself: /bench-dev.html?project=truck-garage&players=2&level=3&seed=5. Not part of the game. */
import { NoToneMapping, PCFShadowMap, SRGBColorSpace, WebGLRenderer } from 'three';
import type { Who } from '../core/types.ts';
import { truckRig, unicornRig } from '../play/models.ts';
import { Sound } from '../sound/sound.ts';
import {
  openBench,
  projectIds,
  applyLook,
  type Bench,
  type BenchHost,
  type LookHandle,
  type HeroRig,
} from './index.ts';

const query = new URLSearchParams(location.search),
  num = (k: string, d: number): number => (query.has(k) ? Number(query.get(k)) : d),
  layer = document.getElementById('layer')!,
  canvas = document.getElementById('view') as HTMLCanvasElement;
const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
renderer.outputColorSpace = SRGBColorSpace;
renderer.toneMapping = NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
renderer.setPixelRatio(num('q', Math.min(2, devicePixelRatio || 1)));
const sound = new Sound(),
  store = new Map<string, unknown>(),
  keep = query.has('keep');
if (keep) {
  try {
    for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem('bench-dev') ?? '{}') as object))
      store.set(k, v);
  } catch {
    /* start empty */
  }
}
const looks: Partial<Record<Who, unknown>> = {};
const host: BenchHost = {
  renderer,
  layer,
  sound,
  rig: (w) => (w === 'truck' ? truckRig() : unicornRig()) as HeroRig,
  look: (w) => looks[w] ?? store.get('look:' + w) ?? null,
  save: {
    get: <T>(k: string, d: T): T => (store.has(k) ? (JSON.parse(JSON.stringify(store.get(k))) as T) : d),
    set: (k, v) => {
      store.set(k, v);
      if (keep) localStorage.setItem('bench-dev', JSON.stringify(Object.fromEntries(store)));
    },
  },
  reduced: query.has('calm'),
};
let bench: Bench | null = null,
  last: unknown = null,
  left = 0,
  done = 0,
  visit = num('seed', 7);
const manual = query.has('manual');
function open(o: Partial<Parameters<typeof openBench>[1]> = {}): Bench {
  bench?.dispose();
  const project = o.project ?? query.get('project') ?? projectIds()[0]!;
  bench = openBench(host, {
    players: num('players', 1) === 2 ? 2 : 1,
    left: (query.get('left') as Who) ?? 'truck',
    solo: (query.get('solo') as Who) ?? undefined,
    seed: visit++,
    level: num('level', 2),
    fresh: query.has('fresh'),
    ...o,
    project,
    done: (r) => {
      last = r;
      done++;
      const w = project === 'truck-garage' ? 'truck' : project === 'dressing-tower' ? 'unicorn' : null;
      if (w) {
        looks[w] = r;
        host.save.set('look:' + w, r);
      }
      if (!manual) queueMicrotask(() => open(o));
    },
    leave: () => {
      left++;
      if (!manual) queueMicrotask(() => open(o));
    },
  });
  size();
  return bench;
}
function size(): void {
  renderer.setSize(layer.clientWidth, layer.clientHeight, false);
  bench?.resize();
}
new ResizeObserver(size).observe(layer);
let was = 0;
const frame = (now: number): void => {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - was) / 1000 || 0.016);
  was = now;
  if (manual || !bench) return;
  bench.update(dt);
  bench.draw();
};
requestAnimationFrame(frame);
declare global {
  interface Window {
    __bench: unknown;
  }
}
window.__bench = {
  /** Every project there is. */
  ids: projectIds(),
  open,
  get b() {
    return bench;
  },
  get result() {
    return last;
  },
  get left() {
    return left;
  },
  get done() {
    return done;
  },
  store,
  renderer,
  looks,
  host,
  applyLook: (w: Who, rig: HeroRig, l: unknown): LookHandle | null => applyLook(w, rig, l),
  step(sec: number) {
    const n = Math.round(sec * 60);
    for (let i = 0; i < n; i++) bench?.update(1 / 60);
  },
  draw() {
    renderer.info.reset();
    bench?.draw();
    return {
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      programs: renderer.info.programs?.length,
    };
  },
};
if (!query.has('idle')) open();

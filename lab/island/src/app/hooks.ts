/** window.__island: what tests and curious grown-ups can ask and do. It stays the same object on every isle. */
import { projectIds, projectOf } from '../bench/index.ts';
import type { Who } from '../core/types.ts';
import { ISLES, type IsleId } from '../isles/types.ts';
import { lesson } from '../learn/lessons.ts';
import * as asks from '../life/asks.ts';
import { grownIn } from '../life/grow.ts';
import type { Character } from '../play/character.ts';
import type { App } from './app.ts';

declare global { interface Window { __island: unknown } }

const heap = (): number => (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0;
const round = (v: number): number => +v.toFixed(2);
const hero = (c: Character): unknown => ({
  x: round(c.pos.x), y: round(c.pos.y), z: round(c.pos.z), speed: round(c.speed), depth: round(c.depth),
  air: c.air, busy: c.busy, going: c.going, surface: c.surface, carried: c.carried,
});

export function installHooks(app: App): void {
  window.__island = {
    app,
    /** The Island object of the isle that is open now: ask again after a trip. */
    get island() { return app.world.is; },
    /** Id of the isle that is open. */
    get isle(): IsleId { return app.world.def.id; },
    /** The ready-made wishes, to try one on any isle. */
    asks,
    /** One learning wish by name (haul, sameSound, twoLoads, bunting, matching, namePlate), at the first free friend. */
    lesson: (name: string) => {
      const { is } = app.world, f = asks.idleFriend(is), a = f && lesson(is, name, f);
      if (a) is.wishes.add({ ...a, id: 'lesson-' + name, passing: true });
      return a !== null;
    },
    /** The projects of the workshops: ids, and one by id. */
    projects: { get ids() { return projectIds(); }, of: projectOf },
    get grow() { return app.world.is.grow; },
    get trip() { return app.trip.state(); },
    /** The workshop: phase, project, and the bench's own state while somebody works. window.__island.app.shop.bench is the bench. */
    get shop() { return app.shop.state(); },
    /** The next step as the children see it (guide/guide.ts). */
    get way() { return app.world.ready ? app.world.guide.state() : null; },
    get broken() { return app.world.broken; },
    set manual(v: boolean) { app.manual = v; },
    /** All isles and how far they have grown. */
    get isles() { return Object.fromEntries(ISLES.map((id) => [id, grownIn(app.book.global, id)])); },
    step(sec: number) { for (let i = 0, n = Math.round(sec * 60); i < n; i++) app.step(1 / 60); },
    draw: () => app.draw(),
    start: (count: 1 | 2 = 1, lead: Who = 'truck') => app.play(count, lead),
    /** Be on another isle at once, without the map. The way the children go is island.openMap(). */
    travel: (id: IsleId) => app.trip.jump(id),
    /** Choose on the picture map, as a tap on the little isle does. */
    pick: (id: IsleId | null) => app.trip.pick(id),
    /** Time `sec` of game steps without drawing: ms per step, and heap growth where the browser tells. */
    measure(sec: number) {
      const n = Math.round(sec * 60), m = heap(), a = performance.now();
      for (let i = 0; i < n; i++) app.step(1 / 60);
      return { ms: (performance.now() - a) / n, bytes: (heap() - m) / n };
    },
    get memory() {
      const { memory, programs } = app.renderer.info;
      return { geometries: memory.geometries, textures: memory.textures, programs: programs?.length ?? 0, heap: heap(), elements: document.getElementsByTagName('*').length };
    },
    get state() {
      const { is, terrain } = app.world, { offer } = is.interact, { render } = app.renderer.info;
      return {
        time: is.time, isle: app.world.def.id, stage: is.grow.stage, paused: app.paused, players: is.party.count, lead: is.party.lead,
        truck: hero(is.heroes.truck), unicorn: hero(is.heroes.unicorn),
        offer: { truck: offer.truck?.icon ?? null, unicorn: offer.unicorn?.icon ?? null },
        day: is.day.t, granted: is.wishes.granted, calls: render.calls, triangles: render.triangles, ratio: app.quality.ratio, rows: terrain.rowsSent,
      };
    },
    get toys() {
      const { toys, is } = app.world;
      return { ...Object.fromEntries(toys.map((t) => [t.id, t.state?.() ?? null])), doors: is.doors.state(), grow: is.grow.state() };
    },
  };
}

/** ?debug: frames, calls and triangles in the corner. */
export function installDebug(app: App, stage: HTMLElement): void {
  const e = document.createElement('pre');
  e.style.cssText = 'position:absolute;left:8px;top:8px;margin:0;padding:6px 8px;font:11px/1.35 monospace;background:rgba(255,255,255,.75);border-radius:8px;pointer-events:none;color:#4a4060';
  stage.append(e);
  let since = 0;
  app.onFrame = (ms) => {
    since += ms;
    if (since < 300) return;
    since = 0;
    const r = app.renderer.info.render;
    e.textContent = `${app.quality.fps.toFixed(0)} fps  x${app.quality.ratio}\n${r.calls} calls\n${(r.triangles / 1000).toFixed(1)}k tris\nstep ${app.cpu.toFixed(2)} ms`;
  };
}

/**
 * Quiet pulls. When nothing has really happened for a while, the nearest friend
 * with a wish hops over, points and shows the way with a line of stars, then
 * goes home again. Nothing is asked twice in a hurry, and nothing depends on it.
 */
import { WHO } from '../core/types.ts';
import type { InstallToy } from '../island.ts';
import type { Friend } from './friends.ts';
import type { Wish } from './wishes.ts';
export const installPulls: InstallToy = (is) => {
  let wait = 9, calls = 0, turn = 0, cancel: (() => void) | null = null; const spot = { x: 0, z: 0 };
  /** Something real happened: leave them to it. */
  const played = (): void => { wait = Math.max(wait, 20); };
  for (const e of ['woke', 'painted', 'castle', 'planted', 'boat:ride', 'bridge:piece', 'dressed', 'wish', 'sand'] as const) is.events.on(e, played);
  const idle = new Set(['jump', 'horn', 'off', 'ride']), was = is.interact.onRun; is.interact.onRun = (who, act) => { was(who, act); if (!idle.has((act as { id?: string }).id ?? '')) played(); };
  const nearest = (who: 'truck' | 'unicorn'): Wish | null => { const h = is.heroes[who].pos, p = { x: 0, y: 0, z: 0 }; let best: Wish | null = null, bd = 1e9; for (const w of is.wishes.list) { if (w.granted || !w.bubble?.on) continue; w.at(p); const d = Math.hypot(p.x - h.x, p.z - h.z); if (d < bd) { bd = d; best = w; } } return best; };
  const call = (): void => {
    const who = is.party.count === 2 ? WHO[turn++ % 2]! : is.party.lead, h = is.heroes[who].mount ?? is.heroes[who], w = nearest(who); if (!w) return; calls++; const f = w.by ?? null;
    const show = (): void => { if (w.granted) return; if (w.bubble) is.ui.bounce(w.bubble); is.wishes.onHint(who, w); };
    // Close enough to come over? Then the friend does, says so, and walks back after a while.
    if (f && !f.on && !f.stay && f.swim === null && Math.hypot(f.x - h.pos.x, f.z - h.pos.z) < 45) {
      const a = Math.atan2(f.x - h.pos.x, f.z - h.pos.z); is.ground.nearestOpen(h.pos.x + Math.sin(a) * 3.4, h.pos.z + Math.cos(a) * 3.4, 0.7, spot); f.goTo(spot.x, spot.z, () => { f.hop(3); f.say(1.2); show(); cancel?.(); cancel = is.tasks.after(6, () => { if (!f.on && !f.stay && f.swim === null) f.goTo(f.homeX, f.homeZ); }); });
    } else show();
  };
  /** Somebody waits at the jetty when the ferry comes in, and has a wish at once. */
  let host: Friend | null = null;
  is.events.on('landing', (e) => {
    const d = is.def.dock, x = d.x - Math.sin(d.yaw) * 1.6 + Math.cos(d.yaw) * 2.6, z = d.z - Math.cos(d.yaw) * 1.6 - Math.sin(d.yaw) * 2.6;
    if (e.on) {
      let best = 1e9;
      host = null;
      for (const w of is.wishes.list) {
        const f = w.by;
        if (w.granted || !w.bubble || !f || f.on || f.stay || f.swim !== null) continue;
        const far = Math.hypot(f.x - x, f.z - z);
        if (far < best) { best = far; host = f; }
      }
      if (!host) return;
      is.ground.nearestOpen(x, z, 0.8, spot);
      host.put(spot.x, spot.z, d.yaw);
      return;
    }
    if (!host) return;
    const f = host;
    f.joy(3);
    f.say(1.6);
    const w = is.folk.openWish(f);
    if (w?.bubble) is.ui.bounce(w.bubble);
    wait = Math.max(wait, 18);
    is.tasks.after(20, () => { if (!f.on && !f.stay && !f.going && f.swim === null) f.goTo(f.homeX, f.homeZ); });
  });
  return {
    id: 'pulls',
    update(dt) {
      // With the guide there is one next step, and nobody pulls anywhere else.
      if (is.ui.choosing || !is.party.on || is.adventures.guiding) return; const busy = is.heroes.truck.busy && is.heroes.unicorn.busy; if (is.day.night > 0.3 || is.camera.staged || is.camera.glancing || busy) return;
      wait -= dt; if (wait <= 0) { wait = 24; call(); }
    },
    state: () => ({ calls, wait: +wait.toFixed(1), friends: is.folk.friends.length }),
  };
};

/**
 * Mashing, resting palms and ten fingers at once must never break state or
 * skip a turn (CLAUDE.md, Platform). While the bot plays a trip, storms of
 * pointer downs land everywhere in every phase; the in-page watcher checks on
 * every frame that turns alternate as planned, no roll is hopped past and the
 * convoy only ever moves forward, and the trip must still finish.
 *
 * WebKit: storms are PointerEvents dispatched in the page from many pointer
 * ids. Chromium (@chromium): real multi-touch through CDP
 * Input.dispatchTouchEvent, ten simultaneous touch points (three resting
 * palms plus taps), in every phase.
 */
import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { botRng, expectTripShape, gameState, hooks, openGame, playTrip, tap, type GameLogs, type TripLog } from './bot';
import { installWatch, startStorm, stopStorm, watchReport, type WatchReport } from './lifecycle';

/** Phases every trip passes through and that wait long enough to be stormed from outside the page. */
const MAJOR = ['title', 'announce', 'awaitGo', 'rolling', 'awaitHop', 'hopping', 'starAnnounce', 'activity', 'arriveGarage', 'arriveStable', 'keepsake', 'rest'];

async function checkTrip(page: Page, w: WatchReport, logs: GameLogs, style: string, solo?: 'p1' | 'p2'): Promise<void> {
  const s = await expectTripShape(page, { style, solo });
  expect(w.violations, 'state machine invariants held on every frame').toEqual([]);
  const plan = s.trip!;
  // Every planned roll was made, once, by the planned player, in order.
  expect(w.turns.map((t) => t.rollIndex), 'no turn skipped or repeated').toEqual(plan.rolls.map((_, i) => i));
  expect(w.turns.map((t) => t.turn), 'turns alternate as planned').toEqual(plan.rolls.map((r) => r.player));
  for (const t of w.turns) expect(t.endPos - t.startPos, `roll ${t.rollIndex} moved no further than its ${t.value}`).toBeLessThanOrEqual(t.value);
  expect(w.turns[w.turns.length - 1].endPos).toBe(plan.spaces);
  expect(logs.errors, 'no page or console errors').toEqual([]);
  // The grown-up panel never opened.
  expect(await page.locator('[class^="rhp"]:visible').count()).toBe(0);
}

test('webkit: pointer storms in every phase never skip a turn or hop past a roll', async ({ page }, testInfo) => {
  const logs = await openGame(page, '?fresh=1&fast=1&seed=11&style=mixed&day=weekday');
  await installWatch(page);
  await startStorm(page, { everyMs: 70, perStorm: 12, seed: 11 });
  let trip: TripLog | null = null;
  let err: unknown = null;
  try {
    trip = await playTrip(page, { mode: 'random', seed: 11, testInfo });
  } catch (e) {
    err = e;
  }
  const storm = await stopStorm(page);
  const w = await watchReport(page);
  await testInfo.attach('mash.json', { body: JSON.stringify({ storm, watch: w, trip }, null, 2), contentType: 'application/json' });
  if (err) throw err;
  for (const p of MAJOR) expect(storm.phases, `a storm landed in ${p}`).toContain(p);
  expect(storm.downs).toBeGreaterThan(1000);
  expect(storm.palms).toBeGreaterThan(50);
  await checkTrip(page, w, logs, 'mixed');
});

test('webkit: a single child starts a solo ride by tapping their buckle twice, 6 s apart, then mashes', async ({ page }, testInfo) => {
  const logs = await openGame(page, '?fresh=1&fast=1&seed=31&style=mixed&day=weekday');
  await installWatch(page);
  const go = '[data-tap="go"][data-player="p1"]';
  // First tap buckles (repeated until the title is ready for it, as a child would).
  await expect
    .poll(async () => {
      if ((await page.getAttribute(go, 'data-state')) === 'buckle') await tap(page, go);
      return page.getAttribute(go, 'data-state');
    }, { timeout: 10_000, intervals: [300] })
    .toBe('buckled');
  // Tapping again straight away does not start a ride alone.
  await page.waitForTimeout(150);
  await tap(page, go);
  await page.waitForTimeout(150);
  expect((await gameState(page)).ready, 'an early second tap does nothing').toBeNull();
  // No sign of the other player for over six seconds: the ride alone is offered.
  await page.waitForTimeout(6_500);
  expect((await hooks(page)).phase, 'nothing starts by itself').toBe('title');
  expect((await gameState(page)).buckled.p2).toBeNull();
  expect((await tap(page, go)).ok, 'second tap').toBe(true);
  await page.waitForFunction(() => document.documentElement.dataset.phase !== 'title', null, { timeout: 5_000 });
  expect((await hooks(page)).solo, 'a solo ride for player one').toBe('p1');

  await startStorm(page, { everyMs: 90, perStorm: 8, seed: 31 });
  const trip = await playTrip(page, { mode: 'random', solo: 'p1', seed: 31, testInfo });
  const storm = await stopStorm(page);
  const w = await watchReport(page);
  await testInfo.attach('solo.json', { body: JSON.stringify({ storm, watch: w, trip }, null, 2), contentType: 'application/json' });
  await checkTrip(page, w, logs, 'mixed', 'p1');
});

/* ---------- Chromium: real multi-touch ---------- */

interface Pt {
  x: number;
  y: number;
  id: number;
}

/** Where fingers can land right now: centres of the live targets, the lock to avoid, the viewport. */
async function touchTargets(page: Page): Promise<{ targets: Array<[number, number, number, number]>; lock: [number, number, number, number] | null; w: number; h: number; phase: string }> {
  return page.evaluate(() => {
    const box = (e: Element): [number, number, number, number] => {
      const r = e.getBoundingClientRect();
      return [r.left, r.top, r.width, r.height];
    };
    const targets = [...document.querySelectorAll('[data-tap="go"], [data-tap="half"], [data-tap="choice"], [data-tap="hold"], [data-tap="keepsake"], [data-tap="ride-choice"], [data-activity] [data-tap]')]
      .filter((e) => e.getClientRects().length > 0)
      .map(box)
      .filter(([, , w, h]) => w > 1 && h > 1);
    const lock = document.querySelector('[data-tap="lock"]');
    return { targets, lock: lock ? box(lock) : null, w: innerWidth, h: innerHeight, phase: document.documentElement.dataset.phase ?? '' };
  });
}

interface TouchStormReport {
  storms: number;
  points: number;
  phases: string[];
  maxDown: number;
  errors?: string[];
}

/**
 * Ten fingers at once, over and over, until stopped: three palms rest (and
 * shift now and then) while seven fingers tap the GO buttons, both halves,
 * choices and anywhere else. Never within reach of the grown-up lock.
 */
function cdpStorm(page: Page, cdp: CDPSession, seed: number): { phases: string[]; stop(): Promise<TouchStormReport> } {
  const rng = botRng(seed);
  const rep: TouchStormReport = { storms: 0, points: 0, phases: [], maxDown: 0 };
  let running = true;
  const errors: string[] = [];
  let nextId = 1;
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', pts: Pt[]): Promise<unknown> =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      // A touchEnd lifts exactly the points it lists (an empty list lifts every finger).
      touchPoints: pts.map((p) => ({ x: p.x, y: p.y, id: p.id, radiusX: 12, radiusY: 12, force: 0.5 })),
    });
  const loop = async (): Promise<void> => {
    let palms: Pt[] = [];
    while (running) {
      let t;
      try {
        t = await touchTargets(page);
      } catch {
        break;
      }
      const near = (x: number, y: number): boolean => {
        if (!t.lock) return false;
        const [lx, ly, lw, lh] = t.lock;
        return x > lx - 40 && x < lx + lw + 40 && y > ly - 40 && y < ly + lh + 40;
      };
      const point = (onTarget: boolean): Pt | null => {
        for (let i = 0; i < 8; i++) {
          let x: number;
          let y: number;
          if (onTarget && t.targets.length) {
            const [l, tp, w, h] = t.targets[rng.int(0, t.targets.length - 1)];
            x = l + w * (0.15 + 0.7 * rng.next());
            y = tp + h * (0.15 + 0.7 * rng.next());
          } else {
            x = 4 + (t.w - 8) * rng.next();
            y = 4 + (t.h - 8) * rng.next();
          }
          if (!near(x, y)) return { x: Math.round(x), y: Math.round(y), id: nextId++ };
        }
        return null;
      };
      if (!rep.phases.includes(t.phase)) rep.phases.push(t.phase);
      // Palms: three resting touches, moved to a new spot every few storms.
      if (palms.length === 0 || rng.chance(0.15)) {
        if (palms.length) await send('touchEnd', palms).catch(() => undefined);
        palms = [point(false), point(false), point(true)].filter((p): p is Pt => !!p);
      }
      const taps = Array.from({ length: 10 - palms.length }, () => point(rng.chance(0.7))).filter((p): p is Pt => !!p);
      const all = [...palms, ...taps];
      try {
        await send('touchStart', all);
        rep.maxDown = Math.max(rep.maxDown, all.length);
        rep.points += all.length;
        rep.storms++;
        await page.waitForTimeout(30 + rng.int(0, 60));
        // Lift the tapping fingers; the palms stay down.
        if (taps.length) await send('touchEnd', taps);
      } catch (e) {
        if (running) errors.push(String(e));
        break;
      }
      await page.waitForTimeout(40 + rng.int(0, 80));
    }
    await send('touchEnd', []).catch(() => undefined);
  };
  const done = loop();
  return {
    phases: rep.phases,
    async stop() {
      running = false;
      await done;
      return { ...rep, errors };
    },
  };
}

test('chromium: ten real touches at once in every phase never break the trip @chromium', async ({ page }, testInfo) => {
  const logs = await openGame(page, '?fresh=1&fast=1&seed=12&style=mixed&day=weekday');
  await installWatch(page);
  // Count what the game actually receives from the touch screen.
  await page.evaluate(() => {
    const w = window as unknown as { __rhTouch: { downs: number; ups: number; maxDown: number; down: Set<number> } };
    const c = { downs: 0, ups: 0, maxDown: 0, down: new Set<number>() };
    w.__rhTouch = c;
    addEventListener('pointerdown', (e) => {
      if (!e.isTrusted || e.pointerType !== 'touch') return;
      c.downs++;
      c.down.add(e.pointerId);
      c.maxDown = Math.max(c.maxDown, c.down.size);
    }, true);
    const up = (e: PointerEvent): void => {
      if (!e.isTrusted) return;
      c.ups++;
      c.down.delete(e.pointerId);
    };
    addEventListener('pointerup', up, true);
    addEventListener('pointercancel', up, true);
  });
  const cdp = await page.context().newCDPSession(page);
  const storm = cdpStorm(page, cdp, 12);
  let trip: TripLog | null = null;
  let err: unknown = null;
  try {
    // The bot plays, but lets the fingers in first wherever they have not landed yet.
    for (let leg = 1; ; leg++) {
      trip = await playTrip(page, {
        mode: 'random',
        seed: 12 + leg,
        testInfo,
        stopWhen: (h) => MAJOR.includes(h.phase) && h.phase !== 'rest' && !storm.phases.includes(h.phase),
      });
      const h = await hooks(page);
      if (h.phase === 'rest') break;
      await expect
        .poll(async () => storm.phases.includes(h.phase) || (await hooks(page)).phase !== h.phase, { timeout: 5_000, intervals: [50] })
        .toBe(true);
    }
    // The trip is checked at the rest while the fingers keep coming, then the storm must land in the rest too.
    await checkTrip(page, await watchReport(page), logs, 'mixed');
    await expect.poll(() => storm.phases.includes('rest'), { timeout: 5_000 }).toBe(true);
  } catch (e) {
    err = e;
  }
  const rep = await storm.stop();
  const touch = await page.evaluate(() => {
    const c = (window as unknown as { __rhTouch: { downs: number; ups: number; maxDown: number } }).__rhTouch;
    return { downs: c.downs, ups: c.ups, maxDown: c.maxDown };
  });
  const w = await watchReport(page);
  await testInfo.attach('touch.json', { body: JSON.stringify({ rep, touch, watch: w, trip }, null, 2), contentType: 'application/json' });
  if (err) throw err;
  expect(rep.errors, 'every touch event was accepted').toEqual([]);
  expect(rep.maxDown).toBe(10);
  expect(touch.maxDown, 'the page saw ten fingers down at once').toBeGreaterThanOrEqual(10);
  expect(touch.downs, 'real touches reached the game').toBeGreaterThan(500);
  for (const p of MAJOR) expect(rep.phases, `ten-finger storms landed in ${p}`).toContain(p);
  expect(w.violations, 'state machine invariants held to the end').toEqual([]);
  expect(logs.errors, 'no page or console errors').toEqual([]);
});

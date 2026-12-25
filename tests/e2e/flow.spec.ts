/**
 * Who is playing, playing again, and getting out of a trip.
 *
 * One player (either one) or two, a change of mind on the way, another trip
 * from the rest, and the menu: open in every phase and in the middle of a
 * project, start again, leave and go on, and mashed without losing anything.
 */
import { expect, test, type Page } from '@playwright/test';
import { botRng, expectTripShape, gameState, hooks, openGame, playTrip, readActivity, release, tap, tapWork } from './bot';
import { seedsWith } from './matrix';
import { installWatch, watchReport } from './lifecycle';

const QUERY = '?fast=1&seed=5&style=mixed&day=weekday';

/** Tap until the thing tapped for has happened (a page may still be settling, as it would for a child). */
async function tapUntil(page: Page, selector: string, done: () => Promise<boolean>): Promise<void> {
  await expect
    .poll(
      async () => {
        if (await done()) return true;
        await tap(page, selector);
        await page.waitForTimeout(60);
        return done();
      },
      { timeout: 15_000, intervals: [150] },
    )
    .toBe(true);
}
const menuOpen = (page: Page): Promise<boolean> => page.evaluate(() => document.documentElement.dataset.menu === 'true');
const phaseIs = (page: Page, phase: string) => async (): Promise<boolean> => (await hooks(page)).phase === phase;
const whoIs = (page: Page, who: string) => async (): Promise<boolean> => (await hooks(page)).who === who;
const placeIs = (page: Page, place: string) => async (): Promise<boolean> => (await hooks(page)).place === place;
const openMenu = (page: Page): Promise<void> => tapUntil(page, '[data-tap="menu"]', () => menuOpen(page));
const closeMenu = (page: Page, by = 'menu-keep'): Promise<void> => tapUntil(page, `[data-tap="${by}"]`, async () => !(await menuOpen(page)));
const leave = (page: Page): Promise<void> => tapUntil(page, '[data-tap="menu-title"]', phaseIs(page, 'title'));
/** Everything about a trip that must survive. */
const trip = async (page: Page) => {
  const s = await gameState(page);
  return { phase: s.phase, seed: s.trip?.seed, solo: s.trip?.solo, pos: s.pos, stars: s.starsEarned, rollIndex: s.rollIndex, turn: s.turn, hopsDone: s.hopsDone };
};

/* ---------- One or two players ---------- */

for (const who of ['p1', 'p2'] as const) {
  test(`one player (${who}): one picture, one belt, and every turn and star is theirs @quick`, async ({ page }, testInfo) => {
    const logs = await openGame(page, `${QUERY}&fresh=1`);
    await installWatch(page);
    await expect(page.locator('[data-tap="who"]')).toHaveCount(3);
    await tapUntil(page, `[data-tap="who"][data-who="${who}"]`, whoIs(page, who));
    await expect(page.locator('[data-tap="place"].rh-glow'), 'one place glows').toHaveCount(1);
    await tapUntil(page, '[data-tap="place"].rh-glow', placeIs(page, 'valley'));
    const friend = who === 'p1' ? 'p2' : 'p1';
    await expect(page.locator(`[data-tap="go"][data-player="${who}"]`)).toBeVisible();
    await expect(page.locator(`[data-tap="go"][data-player="${friend}"]`), 'nothing to press for the friend').toBeDisabled();
    await expect(page.locator(`[data-tap="go"][data-player="${friend}"]`)).toHaveCSS('opacity', '0');

    // Both halves of the screen hop for the rider.
    await playTrip(page, { mode: 'right', solo: who, seed: 5, until: 'awaitHop', testInfo });
    await expect(page.locator('[data-tap="half"][data-active="true"]')).toHaveCount(2);
    for (const side of ['left', 'right']) {
      const from = (await gameState(page)).pos;
      const x = side === 'left' ? 200 : 640;
      if ((await gameState(page)).hopsLeft === 0) break;
      await expect
        .poll(async () => {
          await page.mouse.click(x, 250);
          return (await gameState(page)).pos;
        }, { message: `a tap on the ${side} hops`, intervals: [120] })
        .toBeGreaterThan(from);
    }

    await playTrip(page, { mode: 'right', solo: who, seed: 6, testInfo });
    const s = await expectTripShape(page, { solo: who, style: 'mixed' });
    expect(s.trip!.rolls.every((r) => r.player === who), 'every roll').toBe(true);
    expect(s.trip!.stars.every((x) => x.owner === who || x.owner === 'both'), 'every star').toBe(true);
    expect(new Set(s.trip!.stars.map((x) => x.activityId)).size, 'six different stops').toBe(6);
    expect((await watchReport(page)).violations).toEqual([]);
    expect(logs.errors).toEqual([]);
  });
}

test('changing one\'s mind: back from the belts as often as you like, then two players', async ({ page }, testInfo) => {
  const logs = await openGame(page, `${QUERY}&fresh=1`);
  await tapUntil(page, '[data-tap="who"][data-who="p2"]', whoIs(page, 'p2'));
  await tapUntil(page, '[data-tap="who-back"]', whoIs(page, 'none'));
  await tapUntil(page, '[data-tap="who"][data-who="both"]', whoIs(page, 'both'));
  await tapUntil(page, '[data-tap="place"][data-place="farm"]', placeIs(page, 'farm'));
  await tapUntil(page, '[data-tap="map-back"]', placeIs(page, 'none'));
  // Two places are still under their clouds: a tap there is answered and changes nothing.
  await expect(page.locator('[data-tap="cloud"]')).toHaveCount(2);
  await tap(page, '[data-tap="cloud"]');
  expect((await hooks(page)).place).toBe('none');
  await tapUntil(page, '[data-tap="place"][data-place="seaside"]', placeIs(page, 'seaside'));
  // One of the two has buckled already: still easy to undo.
  await tapUntil(page, '[data-tap="go"][data-player="p1"]', async () => (await gameState(page)).buckled.p1 !== null);
  await playTripPicker(page, 'p1');
  await tapUntil(page, '[data-tap="map-back"]', placeIs(page, 'none'));
  expect((await gameState(page)).buckled).toEqual({ p1: null, p2: null });
  await tapUntil(page, '[data-tap="who-back"]', whoIs(page, 'none'));
  await tapUntil(page, '[data-tap="who"][data-who="both"]', whoIs(page, 'both'));
  await playTrip(page, { mode: 'right', seed: 5, place: 'seaside', until: 'awaitGo', testInfo });
  const s = await gameState(page);
  expect(s.trip!.solo).toBeNull();
  expect(s.trip!.place).toBe('seaside');
  expect(new Set(s.trip!.rolls.map((r) => r.player)).size, 'two players take turns').toBe(2);
  expect(logs.errors).toEqual([]);
});

/** The first belt of a ride opens the ride picker: choose the first one. */
async function playTripPicker(page: Page, player: string): Promise<void> {
  const choice = `[data-tap="ride-choice"][data-player="${player}"]`;
  await page.waitForTimeout(400);
  if (await page.locator(choice).count()) await tapUntil(page, choice, async () => (await page.locator(choice).count()) === 0);
}

/* ---------- Playing again ---------- */

test('play again from the rest: same player, same place, a new road; then a change of players; the last choice glows', async ({ page }, testInfo) => {
  const logs = await openGame(page, `${QUERY}&fresh=1`);
  await playTrip(page, { mode: 'right', solo: 'p2', seed: 5, testInfo });
  const first = (await gameState(page)).trip!;
  // The calm ending has the screen to itself first.
  await expect(page.locator('[data-tap="play-again"]')).toHaveCount(0);
  await page.waitForSelector('[data-tap="play-again"]');
  // Nobody touches anything: it goes on resting.
  await page.waitForTimeout(3_000);
  expect((await hooks(page)).phase).toBe('rest');

  await tapUntil(page, '[data-tap="play-again"]', async () => (await hooks(page)).phase !== 'rest');
  const again = (await gameState(page)).trip!;
  expect(again.solo).toBe('p2');
  expect(again.place).toBe(first.place);
  expect([again.seed, ...again.stars.map((s) => s.activityId)]).not.toEqual([first.seed, ...first.stars.map((s) => s.activityId)]);
  await playTrip(page, { mode: 'right', solo: 'p2', seed: 6, testInfo });
  await expectTripShape(page, { solo: 'p2', style: 'mixed' });

  await page.waitForSelector('[data-tap="play-change"]');
  await tapUntil(page, '[data-tap="play-change"]', phaseIs(page, 'title'));
  expect((await hooks(page)).resting, 'two trips in a row and no lock-out').not.toBe('true');
  await expect(page.locator('[data-tap="continue"]'), 'a finished trip is not offered').toHaveCount(0);
  await expect(page.locator('[data-tap="who"][data-who="p2"]')).toHaveClass(/rh-glow/);
  await tapUntil(page, '[data-tap="who"][data-who="both"]', whoIs(page, 'both'));
  expect(logs.errors).toEqual([]);
});

test('going on: every trip leads to a place not seen for longest, and new ones open on the way @quick', async ({ page }, testInfo) => {
  test.setTimeout(600_000); // five whole trips
  const logs = await openGame(page, `${QUERY}&fresh=1`);
  const been: string[] = [];
  for (let n = 0; n < 5; n += 1) {
    await playTrip(page, { mode: 'right', seed: 5 + n, testInfo });
    const s = await expectTripShape(page, { style: 'mixed' });
    been.push(s.trip!.place);
    await page.waitForSelector('[data-tap="play-on"]', { timeout: 30_000 });
    const next = await page.getAttribute('[data-tap="play-on"]', 'data-place');
    if (n === 4) {
      expect(next, 'all five seen: back to the first').toBe(been[0]);
      break;
    }
    expect(been, 'somewhere new').not.toContain(next);
    await tapUntil(page, '[data-tap="play-on"]', async () => (await hooks(page)).phase !== 'rest');
    expect((await hooks(page)).place).toBe(next);
  }
  // Snow opens with the first finished trip and the city with the second; what has just opened is offered first.
  expect(been).toEqual(['valley', 'snow', 'city', 'farm', 'seaside']);
  expect(logs.errors).toEqual([]);
});

/* ---------- The menu ---------- */

/** Phases a trip waits in long enough to be stopped from outside the page. */
const WAITING = ['announce', 'awaitGo', 'rolling', 'awaitHop', 'starAnnounce', 'activity', 'starAward', 'arriveGarage', 'arriveStable', 'arriveStars', 'keepsake', 'rest'];

test('the menu opens in every phase, holds the game still, and closes with a tap outside', async ({ page }, testInfo) => {
  const logs = await openGame(page, `${QUERY}&fresh=1`);
  await expect(page.locator('[data-tap="menu"]'), 'there is no trip to leave on the title').toBeHidden();
  const seen = new Set<string>();
  for (const phase of WAITING) {
    await playTrip(page, { mode: 'right', seed: 5, stopWhen: (h) => h.phase === phase, testInfo });
    // Straight from the page, so that a short phase is caught.
    await openMenu(page);
    const held = await trip(page);
    seen.add(held.phase);
    await page.waitForTimeout(700);
    expect(await trip(page), `${held.phase} waits`).toEqual(held);
    // The space outside the card, left of it.
    await expect
      .poll(async () => {
        await page.mouse.click(30, 200);
        return menuOpen(page);
      })
      .toBe(false);
    const after = await trip(page);
    expect([after.seed, after.stars >= held.stars, after.pos >= held.pos]).toEqual([held.seed, true, true]);
    await page.waitForSelector('.rh-menu', { state: 'detached' });
  }
  for (const p of ['awaitGo', 'awaitHop', 'activity', 'arriveGarage', 'keepsake', 'rest']) expect([...seen]).toContain(p);
  expect(logs.errors).toEqual([]);
});

/** The stops with a draft (decision 123). */
const KEEPS_STEPS = ['outfit-studio', 'print-shop', 'truck-shop', 'workbench'];

/** Play the open project until it is past its first step. */
async function pastFirstStep(page: Page): Promise<number> {
  const rng = botRng(3);
  const step = (): Promise<number> => page.evaluate(() => Number(document.querySelector<HTMLElement>('.act-root')?.dataset.step ?? 0));
  await expect
    .poll(async () => {
      const info = await readActivity(page);
      if ((await step()) < 2 && info?.state === 'play') {
        if (info.right > 0) await tap(page, `[data-activity="${info.id}"] [data-tap="choice"][data-correct="true"]`);
        else await tapWork(page, info, rng);
      }
      return step();
    }, { timeout: 40_000, intervals: [80] })
    .toBeGreaterThanOrEqual(2);
  return step();
}

test('leaving in the middle of a project: the title offers to go on, also after a reload, at the same step', async ({ page }, testInfo) => {
  const logs = await openGame(page, `${QUERY}&fresh=1`);
  // One of the big projects, which keep their finished steps (the short ones begin again).
  const seed = seedsWith(KEEPS_STEPS)[0];
  const own = QUERY.replace('seed=5', `seed=${seed}`);
  await openGame(page, `${own}&fresh=1`, logs);
  await playTrip(page, { mode: 'right', seed: 5, until: 'awaitGo', testInfo });
  const index = (await gameState(page)).trip!.stars.findIndex((x) => KEEPS_STEPS.includes(x.activityId));
  expect(index, 'this trip has a big project').toBeGreaterThanOrEqual(0);
  await playTrip(page, { mode: 'right', seed: 5, stopWhen: (h) => h.phase === 'activity' && h.stars === String(index), testInfo });
  const step = await pastFirstStep(page);
  const act = (await readActivity(page))!.id;

  // The menu in mid-project, closed again: the same project, no step lost.
  await openMenu(page);
  await closeMenu(page);
  expect((await readActivity(page))!.id).toBe(act);

  await openMenu(page);
  const left = await trip(page);
  await leave(page);
  await page.waitForSelector('[data-tap="continue"]');
  // Looking at the players first loses nothing.
  await tapUntil(page, '[data-tap="who"][data-who="p1"]', whoIs(page, 'p1'));
  await tapUntil(page, '[data-tap="who-back"]', whoIs(page, 'none'));
  await openGame(page, own, logs);
  await page.waitForSelector('[data-tap="continue"]');
  await tapUntil(page, '[data-tap="continue"]', phaseIs(page, 'activity'));
  expect(await trip(page)).toEqual(left);
  await page.waitForSelector(`[data-activity="${act}"] .act-root[data-step]`);
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => Number(document.querySelector<HTMLElement>('.act-root')!.dataset.step))).toBeGreaterThanOrEqual(step);
  await playTrip(page, { mode: 'right', seed: 7, testInfo });
  await expectTripShape(page, { style: 'mixed' });
  expect(logs.errors).toEqual([]);
});

test('start again asks once more, then puts the same trip back at its beginning', async ({ page }, testInfo) => {
  const logs = await openGame(page, `${QUERY}&fresh=1`);
  await playTrip(page, { mode: 'right', seed: 5, stopWhen: (h) => h.phase === 'awaitGo' && Number(h.stars) >= 1, testInfo });
  const before = await trip(page);
  const page2 = async (): Promise<boolean> => (await page.locator('.rh-menu[data-page="sure"]').count()) > 0;

  await openMenu(page);
  await tapUntil(page, '[data-tap="menu-again"]', page2);
  // Thought better of it.
  await closeMenu(page);
  expect(await trip(page)).toEqual(before);

  await page.waitForSelector('.rh-menu', { state: 'detached' });
  await openMenu(page);
  await tapUntil(page, '[data-tap="menu-again"]', page2);
  await tapUntil(page, '[data-tap="menu-yes"]', async () => !(await menuOpen(page)));
  const s = await gameState(page);
  expect([s.phase, s.pos, s.starsEarned, s.trip!.seed]).toEqual(['announce', 0, 0, before.seed]);
  await playTrip(page, { mode: 'right', seed: 8, testInfo });
  await expectTripShape(page, { style: 'mixed' });
  expect(logs.errors).toEqual([]);
});

test('the grown-up panel from the menu needs the three-second hold', async ({ page }, testInfo) => {
  // Real speed: ?fast shortens the hold as well.
  await openGame(page, QUERY.replace('fast=1&', '') + '&fresh=1');
  await playTrip(page, { mode: 'right', seed: 5, until: 'awaitGo', testInfo });
  const before = await trip(page);
  await openMenu(page);
  await page.waitForTimeout(600);
  await tap(page, '[data-tap="menu-lock"]');
  await page.waitForTimeout(400);
  await expect(page.locator('.rhp-sheet'), 'a tap is not a hold').toHaveCount(0);
  const t0 = Date.now();
  expect((await tap(page, '[data-tap="menu-lock"]', { up: false, pointerId: 9 })).ok).toBe(true);
  await page.waitForSelector('.rhp-sheet');
  expect(Date.now() - t0).toBeGreaterThan(2_800);
  await release(page, 9);
  // How to start again, and who can play, are explained at the top.
  await expect(page.locator('[data-help="restart"]')).toBeVisible();
  await expect(page.locator('[data-help="players"]')).toBeVisible();
  await page.click('[data-tap="panel-done"]');
  await page.waitForSelector('.rhp-sheet', { state: 'detached' });
  expect(await trip(page)).toEqual(before);
  await playTrip(page, { mode: 'right', seed: 5, until: 'awaitHop', testInfo });
});

/** Mash everywhere in the page, `n` quick taps from fresh fingers (never a hold). */
const mash = (page: Page, n: number, seed: number): Promise<void> =>
  page.evaluate(
    async ({ n, seed }) => {
      let a = seed;
      const rnd = (): number => (a = (a * 48271) % 2147483647) / 2147483647;
      for (let i = 0; i < n; i++) {
        const live = [...document.querySelectorAll('[data-tap]')].filter((e) => e.getClientRects().length > 0 && !e.matches('[data-tap="half"], [data-tap="menu-out"]'));
        const el = live[Math.floor(rnd() * live.length)];
        const r = rnd() < 0.7 && el ? el.getBoundingClientRect() : new DOMRect(0, 0, innerWidth, innerHeight);
        const x = r.left + r.width * (0.1 + 0.8 * rnd());
        const y = r.top + r.height * (0.1 + 0.8 * rnd());
        const hit = document.elementFromPoint(x, y);
        if (hit) for (const type of ['pointerdown', 'pointerup']) hit.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 3000 + i, pointerType: 'touch', clientX: x, clientY: y }));
        await new Promise((res) => setTimeout(res, 25));
      }
    },
    { n, seed },
  );

test('mashing the menu: one burst never loses the trip, and a long one always leaves a playable game', async ({ page }, testInfo) => {
  // Real speed for the bursts: the menu's settling time is the thing being tested.
  const logs = await openGame(page, '?fresh=1&seed=5&style=mixed&day=weekday&debug=1');
  await tapUntil(page, '[data-tap="who"][data-who="p1"]', whoIs(page, 'p1'));
  await tapUntil(page, '[data-tap="place"].rh-glow', placeIs(page, 'valley'));
  await page.evaluate(() => {
    const g = (window as unknown as { __rh: { getState(): { phase: string }; dispatch(e: unknown): void } }).__rh;
    g.dispatch({ type: 'BUCKLE', player: 'p1', at: 0 });
  });
  await page.waitForFunction(() => document.documentElement.dataset.phase !== 'title');
  const seed = (await gameState(page)).trip!.seed;

  // Ten taps on the button and on whatever comes up there: the menu opens and nothing is chosen.
  for (let i = 0; i < 10; i++) {
    await page.evaluate(() => {
      const b = document.querySelector('[data-tap="menu"]')!.getBoundingClientRect();
      for (const [x, y] of [[b.left + b.width / 2, b.top + b.height / 2], [innerWidth / 2, innerHeight / 2], [innerWidth * 0.72, innerHeight * 0.4]]) {
        document.elementFromPoint(x, y)?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 50, pointerType: 'touch', clientX: x, clientY: y }));
      }
    });
    await page.waitForTimeout(20);
  }
  expect(await menuOpen(page)).toBe(true);
  expect((await gameState(page)).trip!.seed).toBe(seed);
  expect(await page.locator('.rh-menu').getAttribute('data-page')).toBe('main');
  await closeMenu(page);

  // Closed and opened again at once: the one that was fading out does not stay behind the new one.
  await page.evaluate(() => {
    const press = (sel: string): unknown => document.querySelector(sel)!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 51, pointerType: 'touch' }));
    press('[data-tap="menu"]');
    return new Promise<void>((ok) => setTimeout(() => {
      press('.rh-menu [data-tap="menu-keep"]');
      press('[data-tap="menu"]');
      ok();
    }, 900));
  });
  await expect(page.locator('.rh-menu')).toHaveCount(1);
  await page.waitForTimeout(700);
  await closeMenu(page);

  // Then anything at all, for a good while.
  await mash(page, 500, 77);
  expect(logs.errors).toEqual([]);
  expect(await page.locator('.rh-menu').count(), 'never two menus').toBeLessThanOrEqual(1);
  if (await menuOpen(page)) await closeMenu(page);
  const s = await gameState(page);
  // Still on a trip, or at the title with one tap back into it.
  const kept = s.trip !== null || (await page.evaluate(() => localStorage.getItem('roadhome.v1.left') !== null));
  expect(kept, 'a trip is still there').toBe(true);
  await page.evaluate(() => location.reload());
  await page.waitForFunction(() => !!document.documentElement.dataset.phase);
  await openGame(page, `${QUERY}&fresh=1`, logs);
  await playTrip(page, { mode: 'right', seed: 5, until: 'awaitHop', testInfo });
  expect(logs.errors).toEqual([]);
});

/* ---------- The resting road ---------- */

test('no lock-out: an old save wakes once; a limit chosen since rests, says how to wake it, and wakes', async ({ page }) => {
  const logs = await openGame(page, `${QUERY}&fresh=1`);
  const save = (version: string | null, limit: number): Promise<void> =>
    page.evaluate(
      ({ version, limit }) => {
        const now = Date.now();
        if (version) localStorage.setItem('roadhome.v1.version', version);
        else localStorage.removeItem('roadhome.v1.version');
        localStorage.setItem('roadhome.v1.settings', JSON.stringify({ tripsPerSitting: limit }));
        localStorage.setItem('roadhome.v1.progress', JSON.stringify({ sitting: { count: 0, lastEndedAt: now, restUntil: now + 500_000 } }));
      },
      { version, limit },
    );
  // Saved by the game as it was: two trips, then a rest, and resting right now.
  await save(null, 2);
  await openGame(page, QUERY, logs);
  expect((await hooks(page)).resting).not.toBe('true');
  await expect(page.locator('[data-tap="who"]')).toHaveCount(3);

  // The same number chosen by a grown-up afterwards is kept.
  await save('2', 2);
  await openGame(page, QUERY, logs);
  expect((await hooks(page)).resting).toBe('true');
  await expect(page.locator('[data-tap="who"]')).toHaveCount(0);
  await expect(page.locator('.rh-wake-note')).toContainText('hold the lock 3 seconds');
  await page.waitForTimeout(300);
  expect((await tap(page, '[data-tap="lock"]', { up: false, pointerId: 7 })).ok).toBe(true);
  await page.waitForSelector('.rhp-sheet');
  await release(page, 7);
  await page.click('[data-tap="panel-wake"]');
  if (await page.locator('.rhp-sheet').count()) await page.click('[data-tap="panel-done"]');
  await expect.poll(async () => (await hooks(page)).resting).not.toBe('true');
  await expect(page.locator('[data-tap="who"]')).toHaveCount(3);
  expect(logs.errors).toEqual([]);
});

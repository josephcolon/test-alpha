/**
 * The trip matrix: complete trips at ?fast=1 in every ride style, at the
 * smallest, middle and largest phones and a 1920x1080 screen, with random and
 * with deliberately wrong inputs, plus solo rides, swapped sides and a weekend
 * start. Each trip must reach the rest with six stars and no errors, and must
 * be exactly the trip the planner predicts (tests/e2e/matrix.ts).
 */
import { expect, test } from '@playwright/test';
import { expectTripShape, gameState, openGame, openPlace, playTrip } from './bot';
import { activityDefs, predictPlan, tripCases, tripQuery, type TripCase } from './matrix';

/** Activities with wrong answers on offer. */
const CHOOSERS = new Set(activityDefs().filter((d) => d.chooser).map((d) => d.id));

const title = (c: TripCase): string => `${c.name} ${c.place} (seed ${c.seed})${c.quick ? ' @quick' : ''}`;

for (const c of tripCases()) {
  test(title(c), async ({ page }, testInfo) => {
    await page.setViewportSize({ width: c.width, height: c.height });
    const query = tripQuery(c);
    const logs = await openGame(page, query);
    const place = c.place ?? 'valley';
    if (await openPlace(page, place)) await openGame(page, query.replace('fresh=1&', ''), logs);

    if (c.swapped) {
      // Player one sits on the right, saved the way the grown-up panel saves it; then a normal load.
      await page.evaluate(() => localStorage.setItem('roadhome.v1.settings', JSON.stringify({ p1Side: 'right' })));
      await openGame(page, query.replace('fresh=1&', ''), logs);
      await expect(page.locator('[data-tap="go"][data-player="p1"]')).toHaveAttribute('data-side', 'right');
      await expect(page.locator('[data-tap="go"][data-player="p2"]')).toHaveAttribute('data-side', 'left');
    }

    const trip = await playTrip(page, { mode: c.mode, solo: c.solo, place, seed: c.seed * 7919 + c.width, testInfo });
    await testInfo.attach('trip.json', { body: JSON.stringify({ case: c, ...trip }, null, 2), contentType: 'application/json' });

    const s = await expectTripShape(page, { solo: c.solo, style: c.style });
    const plan = s.trip!;
    const predicted = predictPlan(c);
    expect(plan.seed).toBe(predicted.seed);
    expect(plan.place, 'where they went').toBe(place);
    expect(plan.spaces, 'road length as predicted').toBe(predicted.spaces);
    expect(plan.rolls, 'rolls as predicted').toEqual(predicted.rolls);
    expect(plan.stars.map((x) => x.activityId), 'activities as predicted').toEqual(predicted.stars.map((x) => x.activityId));
    expect(plan.start).toBe(c.day === 'sat' ? 'park' : 'school');
    expect(await page.evaluate(() => document.documentElement.dataset.solo)).toBe(c.solo ?? 'none');

    // Every star opened its activity, in road order.
    expect(trip.activities, 'activities played').toEqual(plan.stars.map((x) => x.activityId));
    for (const p of ['title', 'announce', 'awaitGo', 'awaitHop', 'starAnnounce', 'activity', 'arriveGarage', 'arriveStable', 'keepsake', 'rest']) {
      expect(trip.phases, `phase ${p} was seen`).toContain(p);
    }
    if (c.mode === 'wrong') {
      // Every stop with a wrong answer on offer took a deliberate wrong tap, which the game
      // answered (wobble and fade), and still awarded its star.
      for (const id of trip.offeredWrong) {
        expect(trip.wrongTaps[id] ?? 0, `the game answered a wrong tap in ${id}`).toBeGreaterThan(0);
      }
      const choosers = plan.stars.map((x) => x.activityId).filter((id) => CHOOSERS.has(id));
      for (const id of choosers) expect(trip.offeredWrong, `${id} offered a wrong choice`).toContain(id);
    }
    expect(trip.covered, 'no tap was blocked by something on top').toEqual([]);
    expect(logs.errors, 'no page or console errors').toEqual([]);

    // The trip is saved as finished: the rest is the same state after a moment.
    const again = await gameState(page);
    expect(again.phase).toBe('rest');
  });
}

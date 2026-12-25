/**
 * Pace: how long a whole trip takes when played at a small child's speed.
 *
 * Not part of the normal run (it takes minutes per trip, at real speed, no
 * ?fast). Run it on purpose:
 *
 *   RH_PACE=1 npx playwright test pace --trace off --workers 2
 *   RH_PACE=1 RH_PACE_SEEDS=3,4,5 RH_PACE_OUT=pace.json npx playwright test pace --trace off
 *
 * The child-speed player (PLAN.md section 1 asks for 8-10 minutes):
 *   - picks "both" 1.5-3 s after the title is up, the glowing place 1.5-3 s after the map, buckles up 1.5-3 s after that, picks a ride 2-4 s after the picker opens;
 *   - taps GO 1.5-3 s after it glows;
 *   - hops at counting pace, a tap every 0.7-1.2 s, the first 0.7-1.2 s after the roll is shown;
 *   - answers an activity 2-4 s after it opens (and 2-4 s after a wrong tap); repeated taps in
 *     a tap-many activity (loading crates, scrubbing, tipping, painting) come at counting pace;
 *   - makes one wrong tap first in 30% of activities that offer one;
 *   - holds the breath button 2-4 s after it glows and lets go when the lantern floats up;
 *   - taps the arrival buttons 2 s after they glow, and builds the treehouse at the pace of a stop.
 */
import { expect, test } from '@playwright/test';
import { botRng, gameState, hooks, openGame, readActivity, release, tap, tapHalf, tapWork, type BotRng } from './bot';

const SEEDS = (process.env.RH_PACE_SEEDS ?? '3,4,5').split(',').map(Number);
const MANY_TAPS = new Set(['load-truck', 'car-wash', 'dump-it', 'rainbow']);

const between = (rng: BotRng, lo: number, hi: number): number => lo + rng.next() * (hi - lo);

const TURN = new Set(['awaitGo', 'rolling', 'awaitHop', 'hopping', 'turnPass']);
const STAR = new Set(['starAnnounce', 'activity', 'starAward']);
const ARRIVAL = new Set(['arriveGarage', 'arriveStable', 'arriveStars', 'keepsake']);

interface PaceLog {
  seed: number;
  /** Title (buckling up, picking rides) until the announcement starts. */
  titleMs: number;
  /** Announcement until the rest: the trip itself. */
  tripMs: number;
  byPhase: Record<string, number>;
  turnsMs: number;
  starsMs: number;
  arrivalMs: number;
  announceMs: number;
  activities: Array<{ id: string; ms: number; wrong: boolean }>;
  rolls: number;
  spaces: number;
}

test.describe('pace @pace', () => {
  test.skip(!process.env.RH_PACE, 'set RH_PACE=1 to measure trip pace at child speed');

  for (const seed of SEEDS) {
    test(`a trip at child speed, mixed seed ${seed}`, async ({ page }, testInfo) => {
      test.setTimeout(15 * 60_000);
      const logs = await openGame(page, `?fresh=1&seed=${seed}&style=mixed&day=weekday`);
      const rng = botRng(seed * 7919);
      const byPhase: Record<string, number> = {};
      const activities: PaceLog['activities'] = [];
      const t0 = Date.now();
      let phase = '';
      let phaseAt = t0;
      let announceAt = 0;
      // One pending action at a time, keyed by what it answers; a new situation replaces it.
      let key = '';
      let due = 0;
      let actCount = 0;
      let actKey = '';
      let actStart = 0;
      let wrongPlan = false;
      let wrongDone = false;
      let lastHopTap = 0;
      const held = new Set<number>();
      const schedule = (k: string, lo: number, hi: number): boolean => {
        if (key !== k) {
          key = k;
          due = Date.now() + between(rng, lo, hi);
        }
        return Date.now() >= due;
      };
      const done = (): void => {
        key = `${key}#done`;
      };

      for (;;) {
        const h = await hooks(page);
        const now = Date.now();
        if (h.phase !== phase) {
          if (phase) byPhase[phase] = (byPhase[phase] ?? 0) + (now - phaseAt);
          if (phase === 'activity') {
            activities[activities.length - 1].ms = now - actStart;
            for (const id of held) await release(page, id);
            held.clear();
          }
          if (h.phase === 'announce' && !announceAt) announceAt = now;
          phase = h.phase;
          phaseAt = now;
        }
        if (h.phase === 'rest') break;
        expect(now - t0, 'a trip at child speed finishes within 15 minutes').toBeLessThan(14 * 60_000);

        switch (h.phase) {
          case 'title': {
            if (h.who === 'none') {
              if (schedule('who', 1500, 3000)) {
                await tap(page, '[data-tap="who"][data-who="both"]');
                done();
              }
              break;
            }
            if (h.place === 'none') {
              if (schedule('place', 1500, 3000)) {
                await tap(page, '[data-tap="place"].rh-glow');
                done();
              }
              break;
            }
            for (const p of ['p1', 'p2'] as const) {
              const picker = `[data-tap="ride-choice"][data-player="${p}"]`;
              if (await page.$(picker)) {
                if (schedule(`ride-${p}`, 2000, 4000)) {
                  await tap(page, picker, { nth: rng.int(0, 2) });
                  done();
                }
                break;
              }
              const st = await page.getAttribute(`[data-tap="go"][data-player="${p}"]`, 'data-state').catch(() => null);
              if (st === 'buckle') {
                if (schedule(`buckle-${p}`, 1500, 3000)) {
                  await tap(page, `[data-tap="go"][data-player="${p}"]`);
                  done();
                }
                break;
              }
            }
            break;
          }
          case 'awaitGo': {
            const st = await page.getAttribute(`[data-tap="go"][data-player="${h.turn}"]`, 'data-state').catch(() => null);
            if (st === 'go' && schedule(`go-${h.pos}-${h.turn}`, 1500, 3000)) {
              await tap(page, `[data-tap="go"][data-player="${h.turn}"]`);
              done();
            }
            break;
          }
          case 'awaitHop':
          case 'hopping': {
            // Counting pace: one tap every 0.7-1.2 s, however the convoy is moving.
            const s = await gameState(page);
            if (s.hopsLeft > 0 && schedule(`hop-${s.rollIndex}-${s.hopsDone}-${lastHopTap}`, 700, 1200)) {
              await tapHalf(page, h.turn, rng);
              lastHopTap = Date.now();
              done();
            }
            break;
          }
          case 'keepsake':
          case 'activity': {
            const info = await readActivity(page);
            if (!info) break;
            const visit = `${h.stars}:${info.id}`;
            if (visit !== actKey) {
              actKey = visit;
              actStart = now;
              actCount = 0;
              wrongPlan = rng.chance(0.3);
              wrongDone = false;
              activities.push({ id: info.id, ms: 0, wrong: false });
            }
            const scope = `[data-activity="${info.id}"]`;
            if (info.holds.length) {
              // Hold once the buttons glow; let go when the lantern floats up (the glow goes).
              const glowing = await page.$$eval(`${scope} [data-tap="hold"]`, (els) => els.map((e) => e.classList.contains('rh-glow')));
              if (glowing.some(Boolean)) {
                if (held.size === 0 && schedule(`hold-${actCount}`, 2000, 4000)) {
                  for (const p of info.holds) {
                    const id = p === 'p1' ? 11 : 12;
                    const r = await tap(page, `${scope} [data-tap="hold"][data-player="${p}"]`, { up: false, pointerId: id });
                    if (r.ok) held.add(id);
                  }
                  actCount++;
                  done();
                }
              } else if (held.size) {
                for (const id of held) await release(page, id);
                held.clear();
              }
              break;
            }
            if (info.state !== 'play' || (info.choices === 0 && !info.work)) break;
            const many = actCount > 0 && (MANY_TAPS.has(info.id) || info.work === 'tool' || info.work === 'region');
            const [lo, hi] = many ? [700, 1200] : [2000, 4000];
            if (!schedule(`act-${visit}-${actCount}-${info.marked}`, lo, hi)) break;
            if (wrongPlan && !wrongDone && info.wrong > 0) {
              const r = await tap(page, `${scope} [data-tap="choice"][data-correct="false"]:not(.is-wrong)`);
              if (r.ok) {
                wrongDone = true;
                activities[activities.length - 1].wrong = true;
                // The next answer comes 2-4 s after the wrong one is answered.
                actCount++;
              }
            } else if (info.right > 0) {
              const r = await tap(page, `${scope} [data-tap="choice"][data-correct="true"]`, { nth: rng.int(0, info.right - 1), jitter: [rng.next(), rng.next()] });
              if (r.ok) actCount++;
            } else if (info.work) {
              if ((await tapWork(page, info, rng, true))?.ok) actCount++;
            }
            done();
            break;
          }
          case 'arriveGarage':
          case 'arriveStable': {
            const who = h.phase === 'arriveGarage' ? 'p2' : 'p1';
            const st = await page.getAttribute(`[data-tap="go"][data-player="${who}"]`, 'data-state').catch(() => null);
            if (st === 'home' && schedule(`home-${who}`, 2000, 2000)) {
              await tap(page, `[data-tap="go"][data-player="${who}"]`);
              done();
            }
            break;
          }
          default:
        }
        await page.waitForTimeout(80);
      }

      const end = Date.now();
      const s = await gameState(page);
      const sum = (set: Set<string>): number => Object.entries(byPhase).filter(([p]) => set.has(p)).reduce((a, [, ms]) => a + ms, 0);
      const out: PaceLog = {
        seed,
        titleMs: announceAt - t0,
        tripMs: end - announceAt,
        byPhase,
        announceMs: byPhase.announce ?? 0,
        turnsMs: sum(TURN),
        starsMs: sum(STAR),
        arrivalMs: sum(ARRIVAL),
        activities,
        rolls: s.trip?.rolls.length ?? 0,
        spaces: s.trip?.spaces ?? 0,
      };
      console.log(`[pace] ${JSON.stringify(out)}`);
      await testInfo.attach('pace.json', { body: JSON.stringify(out, null, 1), contentType: 'application/json' });
      if (process.env.RH_PACE_OUT) {
        const { appendFileSync } = await import('node:fs');
        appendFileSync(process.env.RH_PACE_OUT, JSON.stringify(out) + '\n');
      }
      expect(logs.errors, 'no page errors').toEqual([]);
      expect(s.starsEarned).toBe(6);
    });
  }
});

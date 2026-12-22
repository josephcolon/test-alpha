/**
 * A star stop: the star rises and is announced, its activity plays (it cannot
 * be failed), and the star flies to the rail.
 */
import { runActivity, cancelActivity } from '../activities';
import { audio } from '../audio';
import { lineFor } from '../content/lines';
import type { GameState, PlayerId, StarStop, TripDecor, Who } from '../core/types';
import { effectiveLevel, recordActivity } from '../engine';
import { keepDecor, rememberJobs } from '../core/creations';
import { clearStop, keepCreations, loadStop, saveStop, state as saved, updateProgress } from '../state';
import type { PhaseDef } from './types';
import { caption, convoyUnderCaption, duskMs, during } from './util';

/** The rainbow bridge stands this many spaces ahead of where it was painted. */
const RAINBOW_AHEAD = 2;

const starLine = (owner: Who): string => (owner === 'both' ? 'star_both' : lineFor('star', owner));

function starOf(state: GameState): { index: number; star: StarStop } {
  const index = state.starIndex ?? state.starsEarned;
  const star = state.trip?.stars[index];
  if (!star) throw new Error(`no star ${index}`);
  return { index, star };
}

/** Where on the road an activity's cosmetics belong: the board needs spaces, the activity only knows what was made. */
function placeDecor(state: GameState, made: Partial<TripDecor> | undefined): Partial<TripDecor> | undefined {
  if (!made || !state.trip) return made;
  const out: Partial<TripDecor> = { ...made };
  if (made.rainbow) out.rainbowAt = Math.min(state.pos + RAINBOW_AHEAD, state.trip.spaces - 1);
  if (made.flagHillAt !== undefined && made.flagHillAt !== null) out.flagHillAt = state.pos;
  return out;
}

export const starAnnounce: PhaseDef = {
  scene: 'board',
  watchdogMs: 30000,
  rescue: () => ({ type: 'STAR_ANNOUNCED' }),

  async enter(g, s) {
    const { hud, board } = g;
    const { index, star } = starOf(g.state);
    hud.hand.stop();
    hud.caption.hide();
    hud.halves.setActive(null);
    hud.go.p1.setState('asleep');
    hud.go.p2.setState('asleep');
    s.add(() => hud.card.hideNow());

    audio.sfx('starStop');
    await during(s, board.liftStar(index));
    hud.banner.show(star.owner, 'star');
    await s.wait(duskMs(g, 700, 0.4));
    await during(
      s,
      hud.card.show({
        lineId: starLine(star.owner),
        portrait: star.owner,
        star: star.owner,
        holdMs: duskMs(g, 2800, 0.25),
        low: convoyUnderCaption(g),
      }),
    );
    g.dispatch({ type: 'STAR_ANNOUNCED' });
  },
};

export const activity: PhaseDef = {
  scene: 'activity',
  rescue: () => ({ type: 'ACTIVITY_DONE', assisted: true }),

  async enter(g, s, cold) {
    const { hud, board } = g;
    const st = g.state;
    const { index, star } = starOf(st);
    const trip = st.trip;
    if (!trip) throw new Error('no trip');
    hud.hand.stop();
    hud.caption.hide();
    hud.halves.setActive(null);
    hud.go.p1.setState('asleep');
    hud.go.p2.setState('asleep');
    hud.banner.show(star.owner, 'star');
    // The star of a resumed activity waits above the convoy.
    if (cold) void board.liftStar(index);
    s.add(() => cancelActivity());

    const players: PlayerId[] = star.owner === 'both' ? (trip.solo ? [trip.solo] : ['p1', 'p2']) : [star.owner];
    const level = star.owner === 'both' ? 1 : effectiveLevel(saved.progress, saved.settings, star.owner, star.activityId);
    // A stop that was closed in the middle goes on after its last finished step (project.ts, `draft`).
    const stopKey = `${trip.seed}:${index}:${star.activityId}:${star.seed}:${level}`;
    // Only a stop that is being resumed may find an earlier draft.
    if (!cold) clearStop();
    const result = await during(
      s,
      runActivity({
        activityId: star.activityId,
        owner: star.owner,
        solo: trip.solo,
        level,
        seed: star.seed,
        decor: st.decor,
        recentJobs: saved.progress.jobs[star.activityId],
        keep: keepCreations,
        resume: cold ? loadStop(stopKey) : null,
        saveDraft: (draft) => saveStop(stopKey, draft),
      }),
    );

    clearStop();

    // Quiet adaptation: the next time this activity comes round it may be a little easier or harder.
    for (const p of players) {
      updateProgress((progress) => recordActivity(progress, saved.settings, p, star.activityId, star.kind, result.assisted));
    }
    // The jobs it drew are remembered (so the next trip brings others), and the mane, crown and sticker last too.
    updateProgress((progress) => ({
      ...progress,
      jobs: rememberJobs(progress.jobs, star.activityId, result.jobs ?? []),
      creations: result.decor?.unicorn ? keepDecor(progress.creations, result.decor.unicorn) : progress.creations,
    }));
    const decor = placeDecor(st, result.decor);
    g.dispatch(decor ? { type: 'ACTIVITY_DONE', assisted: result.assisted, decor } : { type: 'ACTIVITY_DONE', assisted: result.assisted });
  },
};

export const starAward: PhaseDef = {
  scene: 'board',
  watchdogMs: 20000,
  rescue: () => ({ type: 'STAR_AWARDED' }),

  async enter(g, s, cold) {
    const { hud, board } = g;
    const { index, star } = starOf(g.state);
    hud.go.p1.setState('asleep');
    hud.go.p2.setState('asleep');
    if (!cold) {
      hud.banner.show(star.owner, 'star');
      await s.wait(450);
      // The star that is won is the one on the road: it turns gold and flies to the rail.
      const from = board.releaseStar(index);
      audio.sfx('star');
      await during(s, hud.flyStar(star.owner, from, { ...hud.rail.slotPoint(index), size: 30 }, { duration: 1000 }));
      hud.rail.land(index);
      caption(g, 'star_earned', { ms: 3000 });
      // Long enough to read "A star for the road home." before the next turn.
      await s.wait(duskMs(g, 2000, 0.3));
    }
    g.dispatch({ type: 'STAR_AWARDED' });
  },
};

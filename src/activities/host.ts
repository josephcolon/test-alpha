/**
 * The scene frame around every activity: a calm full-stage backdrop for the
 * track, the caption, the two characters in the bottom corners, the def's own
 * content, one small celebration, and a clean exit. An activity cannot fail:
 * whatever happens inside, the frame ends it and resolves.
 */
import { audio } from '../audio';
import { animate, fade } from '../core/anim';
import { el } from '../core/dom';
import { TREEHOUSE_ID } from '../core/treehouse';
import { SHARED_ACTIVITY } from '../engine/plan';
import { makeRng } from '../core/rng';
import { stage } from '../core/stage';
import { Scope } from '../core/time';
import { curriculum } from '../state';
import { createDemoHand } from '../ui/hand';
import { popIn } from '../ui/fx';
import { backdropSvg } from './draw';
import type { ActivityRequest, ActivityResult } from './index';
import { createCtx, type ActivityDef, type ActivityOutcome } from './kit';
import { findDef } from './registry';

interface Running {
  cancel(): void;
}

/** What is said at the end of a stop: effort and working together, never being clever. */
const ALONE = ['praise_stay', 'praise_care', 'praise_work'] as const;
const TEAM = ['teamwork', 'praise_helped', 'praise_together'] as const;
let lastPraise = '';
function praiseFor(req: ActivityRequest, track: string, assisted: boolean): string {
  // A stop that took some help: that is what is worth a word.
  const all: readonly string[] = req.solo ? ALONE : track === 'both' ? TEAM : assisted ? ['kept_trying'] : [...TEAM.slice(0, 2), ...ALONE];
  const id = req.solo && assisted ? 'kept_trying' : makeRng(req.seed + 7).pick(all.length > 1 ? all.filter((l) => l !== lastPraise) : all);
  lastPraise = id;
  return id;
}

let running: Running | null = null;

/** Close a running activity at once. Its promise resolves with assisted: true. */
export function cancelRunning(): void {
  running?.cancel();
}

/** `given` runs a def that is not in the pools (the dev harness's reference activity). */
export function openActivity(req: ActivityRequest, given?: ActivityDef): Promise<ActivityResult> {
  cancelRunning();
  const def = given ?? findDef(req.activityId);
  if (!def) {
    if (import.meta.env.DEV) console.warn(`[activities] unknown activity "${req.activityId}"`);
    return Promise.resolve({ assisted: false });
  }

  return new Promise<ActivityResult>((resolve) => {
    const scope = new Scope();
    const track = def.track;
    const scene = el('div', { class: 'act-scene', 'data-activity': def.id, 'data-track': track, 'data-state': 'opening' });
    const backdrop = el('div', { class: 'stage-fill act-backdrop' });
    backdrop.innerHTML = backdropSvg(track, track === 'both' && ![SHARED_ACTIVITY, TREEHOUSE_ID].includes(def.id));
    const root = el('div', { class: 'act-root' });
    const fx = el('div', { class: 'act-fx' });
    const captionEl = el('div', { class: 'rh-caption rh-caption--big rh-caption--top act-caption' });
    captionEl.style.visibility = 'hidden';
    scene.append(backdrop, root, fx, captionEl);
    scene.style.opacity = '0';
    stage.field.append(scene);

    let settled = false;
    const finish = (result: ActivityResult): void => {
      if (settled) return;
      settled = true;
      if (running === me) running = null;
      scope.dispose();
      scene.remove();
      resolve(result);
    };
    const me: Running = { cancel: () => finish({ assisted: true }) };
    running = me;

    const handle = createCtx({
      req,
      def,
      scope,
      root,
      fx,
      captionEl,
      rng: makeRng(req.seed),
      curriculum: curriculum(),
      hand: createDemoHand(fx, scope),
    });
    const { ctx } = handle;

    const play = async (): Promise<void> => {
      void fade(scene, 1, 400, scope);
      let outcome: ActivityOutcome | undefined;
      let failed = false;
      const body = (async () => {
        try {
          // Start the def at once so its picture is there while the frame arrives.
          const pending = def.run(ctx);
          void popIn(root, scope, 420);
          outcome = (await pending) ?? undefined;
        } catch (err) {
          failed = true;
          if (import.meta.env.DEV) console.error(`[activities] "${def.id}" failed`, err);
        }
      })();
      await body;
      if (!scope.alive) return;
      const assisted = failed || handle.assisted();
      const made = outcome as ActivityOutcome | undefined;
      // What was made is saved before anything else happens: closing the app now loses nothing.
      if (made?.creations) req.keep?.(made.creations);

      // One small, slow celebration: praise for effort and teamwork, never for being clever.
      scene.dataset.state = 'celebrate';
      ctx.caption(praiseFor(req, track, assisted));
      audio.sfx('sparkle');
      await ctx.cheer();
      await scope.wait(1250);

      scene.dataset.state = 'closing';
      await animate(scene, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 }, scope);
      const jobs = handle.jobs();
      finish({
        assisted,
        ...(made?.decor ? { decor: made.decor } : {}),
        ...(made?.creations ? { creations: made.creations } : {}),
        ...(jobs.length ? { jobs } : {}),
      });
    };
    scene.dataset.state = 'play';
    void play();
  });
}

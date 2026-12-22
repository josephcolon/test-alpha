/**
 * The shared breath (the fifth star, for both).
 * Both hold their buttons; a lantern, a balloon, a bubble or a seed puff
 * (another one each time) swells for four seconds, then drifts up for four.
 * Twice. Nobody is checked: the picture sets the pace.
 */
import { audio } from '../../audio';
import { animate, EASE, motion } from '../../core/anim';
import { sprite, U } from '../../core/dom';
import { onHold } from '../../core/input';
import type { PlayerId } from '../../core/types';
import { PLAYERS } from '../../core/types';
import { sideOf } from '../../state';
import { BREATH_THINGS, breathThingSvg, isBreathThing, puffSeedSvg } from '../breath-things';
import { haloSvg } from '../draw';
import { cornerRect, portrait, type ActivityDef } from '../kit';

const HOME = { x: 347, y: 262 };
const SKY = { x: 456, y: 150 };

const def: ActivityDef = {
  id: 'breath',
  track: 'both',
  kind: 'both',

  async run(ctx) {
    const { root, scope } = ctx;
    const solo = ctx.req.solo;

    const drawn = ctx.draw(BREATH_THINGS);
    const thing = isBreathThing(drawn) ? drawn : 'lantern';
    root.dataset.thing = thing;
    // The floating thing and its halo are two sprites centred on the same point.
    const halo = sprite(haloSvg(), 200, 200, 0.5, 0.5);
    halo.classList.add('act-halo');
    const floating = sprite(breathThingSvg(thing, ctx.rng), 100, 130, 0.5, 62 / 130);
    floating.classList.add('act-lantern');
    root.append(halo, floating);
    const pose = (x: number, y: number, s: number): string => `translate(${U(x)}, ${U(y)}) scale(${s})`;
    floating.style.transform = pose(HOME.x, HOME.y, 0.7);
    halo.style.transform = pose(HOME.x, HOME.y, 0.7);
    halo.style.opacity = '0.3';

    // Two hold buttons in the corners, each on its player's cushion.
    const held: Record<PlayerId, boolean> = { p1: false, p2: false };
    const counts = (p: PlayerId): boolean => solo === null || solo === p;
    let wake: () => void = () => {};
    const buttons = PLAYERS.map((player) => {
      const { node } = portrait(player, 112, ctx.req.decor, 'button');
      const r = cornerRect(sideOf(player), 112);
      node.classList.add('act-hold');
      node.dataset.tap = 'hold';
      node.style.left = U(r.x);
      node.style.top = U(r.y);
      root.append(node);
      if (!counts(player)) {
        // A solo ride: the teammate's button holds itself.
        node.classList.add('is-held');
        node.dataset.held = 'true';
        return node;
      }
      node.classList.add('rh-glow');
      const set = (on: boolean): void => {
        held[player] = on;
        node.classList.toggle('is-held', on);
        node.dataset.held = on ? 'true' : 'false';
        if (!on) node.dataset.long = 'false';
        if (on) wake();
      };
      const hold = onHold(
        node,
        {
          duration: 2000,
          onStart: () => set(true),
          onDone: () => {
            node.dataset.long = 'true';
            wake();
          },
          onCancel: () => set(false),
        },
        scope,
      );
      const lifted = (): void => {
        if (!hold.isDown()) set(false);
      };
      scope.listen(node, 'pointerup', lifted);
      scope.listen(node, 'pointercancel', lifted);
      return node;
    });

    const everyoneHolding = (): boolean => PLAYERS.filter(counts).every((p) => held[p]);
    const someoneHeldLong = (): boolean => buttons.some((b) => b.dataset.long === 'true' && b.dataset.held === 'true');

    /** The hand presses and holds a glowing button nobody is holding yet (taking turns between the two). */
    let shown = 0;
    const showHold = (): void => {
      const free = buttons.filter((b) => counts(b.dataset.player as PlayerId) && b.dataset.held !== 'true');
      const b = free[shown % Math.max(1, free.length)];
      shown += 1;
      if (!b) return;
      // At the button's inner edge, so the hand hangs over the grass and not the character's face.
      const c = ctx.centreOf(b);
      void ctx.demoHold(b, 1500, { x: c.x + (c.x < 347 ? 44 : -44), y: c.y + 26 });
    };

    /** Wait until both hold, one has held for 2 s, or nobody has for `patience` ms. */
    const ready = (patience: number): Promise<void> =>
      new Promise<void>((resolve) => {
        let over = false;
        const go = (): void => {
          if (over) return;
          over = true;
          wake = () => {};
          cancel();
          cancelShow();
          ctx.demoStop();
          resolve();
        };
        const cancel = scope.after(patience, go);
        let cancelShow = scope.after(3200, function again() {
          showHold();
          cancelShow = scope.after(3200, again);
        });
        wake = () => {
          if (everyoneHolding() || someoneHeldLong()) go();
        };
        wake();
      });

    const breathe = async (last: boolean): Promise<void> => {
      // In: it swells and its glow brightens.
      ctx.caption('breath_in');
      await ready(last ? 3500 : 6000);
      audio.sfx('breathIn');
      const small = pose(HOME.x, HOME.y, 0.7);
      const big = pose(HOME.x, HOME.y, 1.25);
      void animate(halo, [{ transform: small, opacity: 0.3 }, { transform: big, opacity: 1 }], { duration: 4000, easing: EASE }, scope);
      void animate(floating, [{ transform: small }, { transform: big }], { duration: 4000, easing: EASE }, scope);
      await scope.wait(4000);

      // Out: it drifts up, shrinking a little. Nobody is checked for letting go.
      ctx.caption('breath_out');
      audio.sfx('breathOut');
      letSeedsGo();
      for (const b of buttons) b.classList.remove('rh-glow');
      const up = last ? pose(SKY.x, SKY.y, 0.2) : pose(HOME.x, HOME.y - 56, 1);
      const haloUp = last ? pose(SKY.x, SKY.y, 0.26) : pose(HOME.x, HOME.y - 56, 1);
      void animate(halo, [{ transform: big, opacity: 1 }, { transform: haloUp, opacity: last ? 0.9 : 0.55 }], { duration: 4000, easing: EASE }, scope);
      void animate(floating, [{ transform: big }, { transform: up }], { duration: 4000, easing: EASE }, scope);
      await scope.wait(4000);
      if (last) return;

      // Settle back for one more.
      ctx.caption('breath_again');
      void animate(halo, [{ transform: haloUp, opacity: 0.55 }, { transform: small, opacity: 0.3 }], { duration: 1500, easing: EASE }, scope);
      void animate(floating, [{ transform: up }, { transform: small }], { duration: 1500, easing: EASE }, scope);
      await scope.wait(1500);
      for (const b of buttons) if (counts(b.dataset.player as PlayerId)) b.classList.add('rh-glow');
    };

    /** A few seeds leave the puff and drift the way it is going. Still in reduced motion. */
    const letSeedsGo = (): void => {
      if (thing !== 'puff' || motion.reduced) return;
      for (let i = 0; i < 5; i += 1) {
        const node = sprite(puffSeedSvg(), 30, 40, 0.5, 0.85);
        const a = -1.9 + i * 0.75;
        const x = HOME.x + 46 * Math.sin(a);
        const y = HOME.y - 46 * Math.cos(a);
        const at = (dx: number, dy: number, turn: number): string => `translate(${U(x + dx)}, ${U(y + dy)}) rotate(${turn}deg)`;
        const lean = (a * 180) / Math.PI;
        root.append(node);
        void animate(
          node,
          [
            { transform: at(0, 0, lean), opacity: 0 },
            { transform: at(12 + i * 8, -26, lean * 0.6), opacity: 1, offset: 0.35 },
            { transform: at(50 + i * 22, -70 - (i % 3) * 14, 12), opacity: 0 },
          ],
          { duration: 3600, delay: i * 80, easing: EASE },
          scope,
        ).then(() => node.remove());
      }
    };

    ctx.caption('breath_intro');
    // The hand shows the hold straight away: nothing here depends on reading or sound.
    scope.after(300, showHold, 'anim');
    await scope.wait(motion.reduced ? 1600 : 2000);
    await breathe(false);
    await breathe(true);
    ctx.caption('nice_and_slow');
    await scope.wait(1400);
  },
};

export default def;

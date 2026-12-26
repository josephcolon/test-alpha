/**
 * The ice carousel: four little sleds under a striped roof. Hop on, and it turns; the big button gives
 * it a push, and every push plays the next piece of its tune. Friends near by come along for a ride.
 */
import { Group, Mesh, type Object3D } from 'three';
import { damp } from '../../core/math.ts';
import { WHO, other, type Who } from '../../core/types.ts';
import type { InstallToy } from '../../island.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, toyMat } from '../../render/toy.ts';
import { inView } from '../../toys/build/shared.ts';
import { addIcon } from '../../ui/icons.ts';
import { note } from '../../sound/sound.ts';
import { SOFT, hubOf } from './hub.ts';
import type { Seat } from './riders.ts';

addIcon('carousel', '<path d="M4 26 32 6l28 20z" fill="#ff9fc4"/><path d="M18 26 32 6l14 20z" fill="#fff6e8"/><path d="M4 26h56v5H4z" fill="#ffc94d"/><path d="M30 30h4v24h-4z" fill="#c4925f"/><path d="M8 54h48v6H8z" fill="#bfe4fa"/><path d="M10 40h14l3 7H9zM40 40h14l1 7H38z" fill="#7cc8ee"/>');

export const FAIR = { x: -14, z: -11.6 } as const;
const RADIUS = 2.35, TUNE = [0, 2, 4, 2, 5, 4, 2, 0, 1, 3, 5, 3, 4, 2, 1, 0] as const;

export interface Carousel {
  readonly open: boolean;
  /** Whole turns with somebody on it. */
  turns: number;
  ride(w: Who): void;
  found(): Object3D[];
}

export const installCarousel: InstallToy = (is) => {
  const hub = hubOf(is), { x: X, z: Z } = FAIR, turning = new Group(), root = new Group();
  let open = false, angle = 0, speed = 0, played = 0, beat = 0, y = 0, held = 0, glow = -1;
  const seats: Record<Who, Seat> = { truck: seat(0), unicorn: seat(Math.PI) };
  function seat(turn: number): Seat {
    const me: Seat = {
      heading: 0, size: 0.6,
      place(_w, out) { const a = angle + turn; out.set(X + Math.sin(a) * RADIUS, y + 0.62 + Math.sin(angle * 2 + turn) * 0.16, Z + Math.cos(a) * RADIUS); me.heading = a + Math.PI / 2; },
      steer(w, x, z, mag) {
        // A held finger is a wish to go somewhere else.
        if (mag > 0.35 && (held += 1 / 60) > 0.4) { held = 0; const l = Math.hypot(x, z) || 1; leave(w, X + (x / l) * 5, Z + Math.max(-0.2, z / l) * 5); }
      },
      free: () => true,
    };
    return me;
  }
  const on = (w: Who): boolean => hub.riders?.on(w) === seats[w];
  const leave = (w: Who, x: number, z: number): void => {
    hub.riders?.off(w, x, z);
    const o = other(w);
    if (is.party.count === 1 && on(o)) is.tasks.after(0.3, () => { if (on(o)) hub.riders?.off(o, x + 1.6, z + 0.6); });
  };

  const api: Carousel = {
    turns: 0,
    get open() { return open; },
    ride(w) {
      if (!hub.riders?.sit(w, seats[w])) return;
      held = 0;
      speed = Math.max(speed, 0.7);
      is.folk.stay(w, 12);
      const o = other(w);
      if (is.party.count === 1) is.tasks.after(0.4, () => { if (on(w) && !on(o)) hub.riders?.sit(o, seats[o]); });
    },
    found() {
      if (open) return [];
      open = true;
      y = is.ground.height(X, Z);
      const base = new Builder(), t = new Builder();
      base.tube(3.3, 3.5, 0.34, 0xd4ecfb, { at: [0, 0.1, 0], seg: 26 }).ring(3.32, 0.12, 0xffffff, { at: [0, 0.28, 0], rot: [Math.PI / 2, 0, 0], seg: 28 });
      t.tube(0.32, 0.42, 3.6, PAL.cream, { at: [0, 2, 0], seg: 10, pat: 'stripes', color2: PAL.pink });
      for (let i = 0; i < 8; i++) t.lathe([[1.45, 3.72], [1.72, 3.76], [1.68, 3.96], [0.8, 4.6], [0, 5.1]], i % 2 ? PAL.cream : PAL.pink, { seg: 3, rot: [0, (i / 8) * Math.PI * 2, 0], scale: [1 - (i % 2) * 0.01, 1, 1 - (i % 2) * 0.01] });
      t.ball(0.26, PAL.sun, { at: [0, 5.15, 0], seg: 10 }).ring(1.7, 0.08, PAL.sun, { at: [0, 3.76, 0], rot: [Math.PI / 2, 0, 0], seg: 28 });
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; t.ball(0.13, 0xfff2c0, { at: [Math.sin(a) * 1.7, 3.58, Math.cos(a) * 1.7], pat: 'glow', color2: 0xffd070, seg: 7, rings: 5 }); }
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2, x = Math.sin(a) * RADIUS, z = Math.cos(a) * RADIUS, yaw = a + Math.PI / 2;
        // An arm from the middle carries each sled.
        t.pill(0.07, 1.5, PAL.sun, { at: [Math.sin(a) * 1.15, 0.5, Math.cos(a) * 1.15], rot: [Math.PI / 2, 0, -a], seg: 6 });
        t.box(1.15, 0.2, 1.7, 0.09, [PAL.sky, PAL.coral, PAL.mint, PAL.lilac][i]!, { at: [x, 0.52, z], rot: [0, yaw, 0] });
        for (const s of [-1, 1]) t.pill(0.06, 1.7, PAL.sun, { at: [x + Math.sin(a) * 0.44 * s, 0.36, z + Math.cos(a) * 0.44 * s], rot: [Math.PI / 2, 0, -yaw], seg: 6 });
      }
      const still = base.mesh(toyMat, false), move: Mesh = t.mesh(toyMat, false);
      move.position.y = 0.16;
      turning.add(move);
      root.add(still, turning);
      root.position.set(X, y + 0.06, Z);
      is.scene.add(root);
      is.props.stand(root, [0, 0.5, 0], [2.7, 0.4, 2.7]);
      is.ground.addCollider({ id: 'carousel', x: X, z: Z, r: 3.3, top: 4, onBump: () => { speed = Math.max(speed, 0.8); } });
      is.ground.collidersChanged();
      glow = is.fx.addLight(X, y + 2.6, Z, 5, 0xffc070, false, 0.5);
      const act = { icon: 'carousel', can: (w: Who) => !hub.riders?.on(w), run: (w: Who) => api.ride(w) };
      is.interact.add({ id: 'carousel', x: X, y: y + 2, z: Z, size: 2.8, reach: 5.4, rank: 1.3, acts: { truck: act, unicorn: act } });
      for (const w of WHO) is.interact.addVerb({ id: 'whirl', who: w, rank: 3.4, icon: 'carousel', can: () => on(w), run: () => push(w) });
      return [root];
    },
  };
  hub.carousel = api;
  const push = (w: Who): void => {
    speed = Math.min(1.9, speed + 0.45);
    is.folk.stay(w, 10);
    for (let i = 0; i < 4; i++) is.tasks.after(i * 0.17, () => is.sound.play('bellring', { x: X, z: Z, pitch: note(TUNE[played++ % TUNE.length]! + 2) / 1046.5 }));
    is.fx.burst('star', X, y + 4.2, Z, { n: 10, color: SOFT, size: 0.22, out: 3.6, up: 1.2, fall: 0.3, life: 1.1 });
  };
  return {
    id: 'carousel',
    update(dt) {
      if (!open) return;
      const riding = on('truck') || on('unicorn');
      speed = damp(speed, riding ? 0.62 : 0, riding ? 0.35 : 0.8, dt);
      const was = angle;
      angle += speed * dt;
      if (riding) api.turns += (angle - was) / (Math.PI * 2);
      if (riding && (beat += dt * (0.6 + speed)) > 1) { beat = 0; is.sound.play('bellring', { x: X, z: Z, gain: 0.5, pitch: note(TUNE[played++ % TUNE.length]!) / 1046.5 }); }
      turning.rotation.y = angle;
    },
    draw() { if (open) { root.visible = inView(is, X, Z, 4); if (glow >= 0) is.fx.light(glow, X, y + 2.6, Z, 5, 0xffc070, false, 0.5); } },
    state: () => ({ open, turns: +api.turns.toFixed(2), speed: +speed.toFixed(2), on: { truck: on('truck'), unicorn: on('unicorn') } }),
  };
};

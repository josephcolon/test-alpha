/** A see-saw with real weights: whatever sits at the high end flies when somebody drives onto the other. */
import { fixed } from '../../../render/bake.ts';
import { Mesh } from 'three';
import { clamp } from '../../../core/math.ts';
import type { InstallToy } from '../../../island.ts';
import type { Body } from '../../../play/physics.ts';
import { PAL } from '../../../render/palette.ts';
import { Builder, shadeMesh, toyMat } from '../../../render/toy.ts';
import { aboard, inView } from '../../../toys/build/shared.ts';
const X = -13.4, Z = 5.0, L = 2.75, HALF = 0.95, PIVOT = 0.72, MAX = 0.235;
export const installSeesaw: InstallToy = (is) => {
  const y = is.ground.land(X, Z), b = new Builder(); let a = MAX, w = 0, thrown = 0, quiet = 0, slam = 0, weight = 0; const sat = [false, false], mount = [0, 0];
  const stand = new Builder().tube(0.16, 0.16, 2.1, PAL.cream, { at: [0, PIVOT - 0.1, 0], rot: [Math.PI / 2, 0, 0], seg: 10 }); for (const s of [-1, 1]) stand.lathe([[0.62, 0], [0.5, 0.3], [0.24, PIVOT], [0, PIVOT + 0.12]], PAL.lilac, { at: [0, -0.12, s * 0.62], scale: [1, 1, 0.45], seg: 14 });
  const s = fixed(stand.mesh(toyMat, false)); s.position.set(X, y, Z); is.scene.add(s);
  // The board swings only a little: one shadow for all its poses.
  const under = fixed(shadeMesh(new Builder().crate(L * 2 - 0.2, 0.1, HALF * 2 - 0.1))); under.position.set(X, y + PIVOT, Z); is.scene.add(under);
  b.box(L * 2, 0.16, HALF * 2 - 0.1, 0.07, 0xffd98a, { at: [0, -0.08, 0] }); for (const e of [-1, 1]) { b.box(1.35, 0.17, HALF * 2 - 0.08, 0.07, e < 0 ? PAL.coral : PAL.sky, { at: [e * (L - 0.7), -0.075, 0] }); for (const k of [-1, 1]) b.ball(0.12, PAL.cream, { at: [e * (L - 0.16), 0.02, k * 0.72], seg: 8 }); }
  const board = new Mesh(b.build().geometry, toyMat); board.receiveShadow = true; board.position.set(X, y + PIVOT, Z); is.scene.add(board);
  const deck = is.ground.addDeck({ id: 'seesaw', ax: X - L, az: Z, bx: X + L, bz: Z, ya: y, yb: y, half: HALF, on: true });
  const ball = is.props.spawn('beachball', { id: 'sawball', x: X + L - 0.55, z: Z }); let away = 0;
  const lie = (): void => { deck.ya = y + PIVOT - Math.sin(a) * L; deck.yb = y + PIVOT + Math.sin(a) * L; }; lie();
  /** Along the board, or 99 when it is not on it. */
  const at = (x: number, z: number, foot: number): number => { const d = x - X; return Math.abs(d) > L + 0.1 || Math.abs(z - Z) > HALF + 0.15 || Math.abs(foot - (y + PIVOT + Math.sin(a) * d)) > 0.4 ? 99 : d; };
  const throwBody = (o: Body, d: number, f: number): void => { o.vy = 3.5 + f * 2.2 * (Math.abs(d) / L); o.y += 0.1; o.vx += Math.sign(d) * 0.8; o.vz += is.rng.range(0.6, 1.8); if (o.shape !== 'ball') o.vyaw += 4; thrown++; };
  return {
    id: 'seesaw',
    update(dt) {
      quiet -= dt; let m = 0, load = 0, side = 1, close = 6; const H = is.heroes, B = is.physics.bodies;
      for (let i = 0; i < 2; i++) { const h = i ? H.unicorn : H.truck; if (mount[i]! > 0) { mount[i] = mount[i]! - dt; h.speed = Math.min(h.speed, 2.4); } if (h.air || h.carried || aboard[h.who]) continue; const d = at(h.pos.x, h.pos.z, h.pos.y); if (d < 90) { const g = i ? 2.4 : 3.2; m += g * d; load += g; if (!sat[i] && Math.abs(d) > 0.9 && Math.abs(h.speed) > 1.4) slam = Math.sign(d); sat[i] = true; } else { sat[i] = false; const e = Math.sign(h.pos.x - X) * L + X, far = Math.hypot(h.pos.x - e, h.pos.z - Z); if (far < close) { close = far; side = h.pos.x < X ? 1 : -1; }
        // The end in front of you is up because a friend sits on the other one: hop onto it.
        if (far < 1.5 && Math.abs(h.pos.z - Z) < HALF && quiet <= 0 && h.speed > 1 && (X - h.pos.x) * h.vx > 0 && y + PIVOT + Math.sin(a) * (e - X) > h.pos.y + 0.7 && weight > 0) { h.hop(6.9); mount[i] = 0.75; } } }
      for (let i = 0; i < B.length; i++) { const o = B[i]!; if (!o.on || o.held) continue; const d = at(o.x, o.z, o.y - o.r); if (d > 90) continue; m += o.mass * 0.05 * d; if (Math.abs(d) > L - 1.15) { const e = Math.sign(d) * (L - 0.55); o.vx += ((X + e - o.x) * 9 - o.vx * 4) * dt; o.vz += ((Z - o.z) * 9 - o.vz * 4) * dt; } }
      // Nobody on it: the end nearest to you comes down like a ramp.
      if (load === 0) m -= side * 1.5;
      // Driven onto with a bit of speed, the low end thumps down and the far end throws what sits there.
      if (slam) { w -= slam * 2.2; slam = 0; } weight = load;
      const was = a; w += (-(m * 9.5) / (10 + load * 3)) * dt; w *= Math.exp(-0.9 * dt); a += w * dt;
      if (Math.abs(a) > MAX) {
        a = clamp(a, -MAX, MAX); const f = Math.abs(w);
        if (f > 0.9 && quiet <= 0) {
          quiet = 0.5; const high = a > 0 ? 1 : -1; let any = false;
          for (let i = 0; i < 2; i++) { const h = i ? H.unicorn : H.truck; if (h.busy || aboard[h.who]) continue; const d = at(h.pos.x, h.pos.z, h.pos.y); if (d < 90 && d * high > 0.7) { h.hop(Math.min(7.2, 3.4 + f * 1.5)); h.jolt(-1.5); any = true; thrown++; is.fx.burst('star', h.pos.x, h.pos.y + 1.6, h.pos.z, { n: 6, color: [0xffd86e, 0xff9fc4], size: 0.18, out: 1.5, up: 2.4, life: 0.8 }); } }
          for (let i = 0; i < B.length; i++) { const o = B[i]!; if (!o.on || o.held) continue; const d = at(o.x, o.z, o.y - o.r); if (d < 90 && d * high > 0.7) { throwBody(o, d, Math.min(2.6, f)); any = true; } }
          is.sound.play(any ? 'boing' : 'knock', { x: X, z: Z, gain: any ? 1 : 0.6 }); is.fx.burst('dot', X - high * L, y + 0.2, Z, { n: 6, color: 0xe0f2c0, size: 0.24, out: 1.8, up: 0.8, life: 0.5 });
        }
        w *= -0.24;
      }
      if (a !== was) { lie(); board.rotation.z = a; }
      // The ball comes home by itself once nobody is looking.
      const far = Math.hypot(ball.x - X, ball.z - Z) > 7; away = far ? away + dt : 0; if (away > 25 && Math.abs(is.camera.focus.x - X) > 20 && Math.abs(is.camera.focus.x - ball.x) > 20) { const e = a > 0 ? 1 : -1; ball.x = X + e * (L - 0.55); ball.z = Z; ball.y = y + PIVOT + Math.sin(a) * e * (L - 0.55) + ball.r; ball.vx = ball.vy = ball.vz = 0; away = 0; }
    },
    draw() { s.visible = board.visible = inView(is, X, Z); },
    state: () => ({ angle: +a.toFixed(3), thrown }),
  };
};

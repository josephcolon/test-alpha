/**
 * "Drive the field": the tractor draws its furrows. The arrow always stands on the next stretch, right
 * before the wheels, and one press drives it by itself; so does a tap on the field, and a finger leads
 * the tractor wherever it likes. All of it counts. While the step lasts a soft edge keeps the tractor on
 * the field: it glides along it and never ends in the sea. Whoever wants to be off goes out at the gate.
 * The other child walks along and puts seeds into the soil that was turned.
 */
import { WHO, type Who } from '../../core/types.ts';
import type { StepSpec } from '../../guide/types.ts';
import type { Island } from '../../island.ts';
import { letOff, wheel } from '../../toys/machines/ride.ts';
import { CROPS } from './cropmodels.ts';
import { farmOf } from './hub.ts';

/** The way over the field and back again, each point one press from the one before. South of it is the beach. */
const ROWS: readonly (readonly [number, number])[] = [[-9.6, 6.6], [-17, 6.8], [-24, 7.2], [-24.4, 10.4], [-17.2, 10.8], [-10, 10.6]];
/** The soft edge. */
const EDGE = { x0: -26, x1: -8.4, z0: 4.4, z1: 11.9 } as const;
/** So far they drive, all in all, and so near counts as been there. */
const FAR = 24, NEAR = 1.6;
/** Seconds of steering against the gate side until it lets the tractor out. */
const GATE = 1.6;

export function driveField(is: Island, drives: (w: Who) => boolean): StepSpec {
  const farm = farmOf(is), { folk } = is, { crops: C } = farm, by = wheel(is);
  let on = false, k = 0, way = 0, x = NaN, z = NaN, push = 0, out = false, kept = false;
  const pos = (w: Who): { x: number; z: number } => is.heroes[w].pos;
  const inside = (px: number, pz: number): boolean => px > EDGE.x0 - 0.5 && px < EDGE.x1 + 0.5 && pz > EDGE.z0 - 0.5 && pz < EDGE.z1 + 0.5;
  const empty = (i: number): boolean => C.empty(i);
  const driver = (): Who | null => (drives('truck') ? 'truck' : drives('unicorn') ? 'unicorn' : null);

  /** Off the field it goes where the finger leads, only not into the sea: there it turns along the shore. */
  const dry = (px: number, pz: number, dx: number, dz: number, m: number, steer: (x: number, z: number, m: number) => void): void => {
    const l = Math.hypot(dx, dz) || 1, a = Math.atan2(dx, dz);
    for (let i = 0; i < 7; i++) {
      const b = a + ((i + 1) >> 1) * 0.5 * (i % 2 ? 1 : -1), s = Math.sin(b), c = Math.cos(b);
      if (is.ground.depth(px + s * 3.4, pz + c * 3.4) > 0.05) continue;
      if (i) steer(s * l, c * l, m); else steer(dx, dz, m);
      return;
    }
    steer(0, 0, 0);
  };
  for (const w of WHO) {
    const h = is.heroes[w], steer = h.steer.bind(h), go = h.goTo.bind(h);
    h.steer = (dx, dz, m) => {
      if (!on || !drives(w)) { steer(dx, dz, m); return; }
      if (out) { dry(h.pos.x, h.pos.z, dx, dz, m, steer); return; }
      // Once on the field it stays there until it goes out at the gate, however fast it came; and nobody drives past it into the sea.
      kept ||= inside(h.pos.x, h.pos.z);
      if (!kept) { const low = h.pos.z > EDGE.z1 - 3 && dz > 0; dry(h.pos.x, h.pos.z, low && dx === 0 ? -1 : dx, low ? 0 : dz, m, steer); return; }
      // What leads over the edge is taken away, what leads along it stays.
      const l = Math.hypot(dx, dz) || 1, ax = h.pos.x + (dx / l) * Math.min(l, 2.4), az = h.pos.z + (dz / l) * Math.min(l, 2.4);
      push = az < EDGE.z0 && dz < -0.5 * l && m > 0.3 ? push + 1 / 60 : 0;
      if (push > GATE) { out = true; kept = false; }
      let nx = dx, nz = dz;
      if ((ax < EDGE.x0 && dx < 0) || (ax > EDGE.x1 && dx > 0)) nx = 0;
      if ((az < EDGE.z0 && dz < 0) || (az > EDGE.z1 && dz > 0)) nz = 0;
      // Rolled over the edge: back in, whatever the finger says.
      if (h.pos.z > EDGE.z1) nz = -0.6 * l;
      if (h.pos.x < EDGE.x0) nx = 0.6 * l; else if (h.pos.x > EDGE.x1) nx = -0.6 * l;
      const n = Math.hypot(nx, nz);
      // Straight against it: along it then, the way that is open, rather than standing still under a finger.
      if (n < 0.35 * l) { if (nx === 0) { nx = 0; nz = (h.pos.z < 8 ? 1 : -1) * l * 0.6; } else { nx = (h.pos.x < -17 ? 1 : -1) * l * 0.6; nz = 0; } }
      steer(nx, nz, m);
    };
    h.goTo = (gx, gz, o = {}) => {
      // A tap on the beach is a tap on the last furrow before it.
      if (on && !out && !o.then && drives(w) && (kept || inside(h.pos.x, h.pos.z))) { gx = Math.max(EDGE.x0, Math.min(EDGE.x1, gx)); gz = Math.max(EDGE.z0, Math.min(EDGE.z1, gz)); }
      go(gx, gz, o);
    };
  }

  const next = (px: number, pz: number): void => {
    let best = 0, bd = 1e9;
    for (let i = 0; i < ROWS.length; i++) { const d = Math.hypot(ROWS[i]![0] - px, ROWS[i]![1] - pz); if (d < bd) { bd = d; best = i; } }
    k = best;
  };
  /** Called with the step's own look at things: how far it has come, and which stretch is the next. */
  const watch = (): void => {
    const w = driver();
    if (!w) return;
    const p = pos(w);
    if (inside(p.x, p.z)) { const d = Math.hypot(p.x - x, p.z - z); if (d < 4) way += d; if (p.z > EDGE.z0 + 1.5) out = false; }
    x = p.x;
    z = p.z;
    const q = ROWS[k]!;
    if (Math.hypot(p.x - q[0], p.z - q[1]) < NEAR) { k = (k + 1) % ROWS.length; is.sound.play('plip', { x: p.x, z: p.z, pitch: 0.8 + (k % 6) * 0.12 }); }
    // Somewhere else on the field by its own way: from here to the stretch that is nearest now.
    else if (Math.hypot(p.x - q[0], p.z - q[1]) > 11 && inside(p.x, p.z)) next(p.x, p.z);
  };

  return {
    ...by, picture: 'plough', action: (w) => (drives(w) || !driver() ? 'tractor' : 'seeds'), caption: 'drive the field', drive: true,
    can: () => driver() !== null,
    begin: () => { on = true; way = 0; out = kept = false; push = 0; x = z = NaN; const w = driver(); if (w) next(pos(w).x, pos(w).z); },
    done: () => { watch(); return way >= FAR; },
    progress: () => Math.min(1, way / FAR),
    target: (w, o) => {
      const q = ROWS[k]!;
      folk.to(o, q[0], q[1], 1.2, 1);
      const d = driver();
      if (!d || d === w) return;
      // The other one sows where the tractor has been.
      const p = pos(d), i = C.find(p.x, p.z, empty, 8);
      if (i < 0) { folk.to(o, Math.max(EDGE.x0, p.x - 2), Math.min(EDGE.z1, p.z + 2), 2.4, 1); o.then = folk.sign('hello', (v) => { is.interact.onHello(v); is.heroes[v].cheer(); }); return; }
      folk.to(o, C.x(i), C.z(i), 1.6, 1);
      folk.face(o, C.x(i), C.z(i));
      o.then = folk.sign('seeds', (v) => { is.heroes[v].jolt(-0.6); C.sow(C.x(i), C.z(i), 2.2, CROPS.indexOf('carrot'), 0, v); });
    },
    // Everybody climbs down, and what the pig likes stands ripe.
    end: () => { on = false; letOff(is); C.stand('carrot', 6); },
  };
}

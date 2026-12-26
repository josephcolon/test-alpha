/** Models of the snow isle: the lake's rim, the spring, the sled and its run. */
import { BufferAttribute, BufferGeometry } from 'three';
import { Rng } from '../../core/rng.ts';
import { PAL } from '../../render/palette.ts';
import { Builder } from '../../render/toy.ts';
import { LAKE, SPRING } from './land.ts';
import { BELLS, COUNT, LENGTH, RX, RZ, along, headingAt } from './track.ts';

/** Soft heaps of snow all round the ice, with gaps where the sled comes in and goes out. */
export function lakeRim(high: (x: number, z: number) => number): Builder {
  const b = new Builder(), rng = new Rng(17), n = 40;
  for (let i = 0; i < n; i++) {
    const a = ((i + rng.range(-0.25, 0.25)) / n) * Math.PI * 2, x = LAKE.x + Math.cos(a) * LAKE.rx * 1.01, z = LAKE.z + Math.sin(a) * LAKE.rz * 1.015, r = rng.range(0.34, 0.6);
    let near = 9;
    for (let k = 0; k < COUNT; k += 3) near = Math.min(near, Math.hypot(RX[k]! - x, RZ[k]! - z));
    if (near < 1.5) continue;
    b.ball(r, i % 3 ? 0xffffff : 0xeaf2ff, { at: [x, high(x, z) - 0.06, z], scale: [1.5, 0.42, 1.1], rot: [0, -a, 0], seg: 8, rings: 5 });
  }
  return b;
}

/** Round warm stones with snow caps, and an open way in at the front. */
export function springStones(high: (x: number, z: number) => number): Builder {
  const b = new Builder(), n = 17;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, x = SPRING.x + Math.sin(a) * 2.95, z = SPRING.z + Math.cos(a) * 2.95;
    if (Math.cos(a) > 0.72) continue;
    const y = Math.max(high(x, z), SPRING.y) - 0.05, r = 0.46 + (i % 3) * 0.1;
    b.ball(r, i % 2 ? 0xd8cde4 : 0xc6bdd2, { at: [x, y, z], scale: [1, 0.85, 1], seg: 9, rings: 6 }).ball(r * 0.78, 0xffffff, { at: [x, y + r * 0.5, z], scale: [1, 0.42, 1], seg: 8, rings: 4 });
  }
  return b;
}

/** A long wooden sled for two, with curled runners. */
export function sled(): Builder {
  const b = new Builder();
  for (const s of [-1, 1]) {
    b.pill(0.075, 2.7, PAL.sun, { at: [s * 0.52, 0.09, -0.1], rot: [Math.PI / 2, 0, 0], seg: 7 });
    b.ring(0.32, 0.075, PAL.sun, { at: [s * 0.52, 0.4, 1.3], rot: [0, Math.PI / 2, 0], arc: Math.PI * 1.15, seg: 10 });
    for (const z of [-1, 0.1, 0.95]) b.tube(0.05, 0.05, 0.24, PAL.woodDark, { at: [s * 0.46, 0.22, z], seg: 6 });
  }
  for (const x of [-0.42, 0, 0.42]) b.box(0.36, 0.1, 2.9, 0.05, x ? PAL.coral : 0xffa294, { at: [x, 0.36, -0.05] });
  b.box(1.3, 0.34, 0.1, 0.05, PAL.coral, { at: [0, 0.5, -1.45] });
  for (const [z, c] of [[0.72, PAL.sky], [-0.78, PAL.pink]] as const) b.ball(0.52, c, { at: [0, 0.42, z], scale: [1.05, 0.2, 0.9], seg: 12, rings: 5 });
  return b;
}

/** The balloon that carries it back up the hill; its ropes reach down to the sled. */
export function balloon(): Builder {
  const b = new Builder();
  const hues = [PAL.coral, PAL.cream, PAL.sun, PAL.cream, PAL.sky, PAL.cream];
  for (let i = 0; i < 6; i++) b.lathe([[0, 0], [0.55, 0.35], [1.15, 1.2], [1.32, 2.1], [1.05, 2.95], [0.5, 3.4], [0, 3.5]], hues[i]!, { seg: 3, rot: [0, (i / 6) * Math.PI * 2, 0], scale: [1 - (i % 2) * 0.015, 1, 1 - (i % 2) * 0.015] });
  b.tube(0.34, 0.26, 0.22, PAL.lilac, { at: [0, 0.02, 0], seg: 10 });
  for (const [x, z] of [[-0.5, 1.1], [0.5, 1.1], [-0.5, -1.2], [0.5, -1.2]] as const) {
    const l = Math.hypot(x, 2.3, z);
    b.tube(0.022, 0.022, l, PAL.woodDark, { at: [x / 2, -1.15, z / 2], rot: [Math.atan2(-z, 2.3), 0, Math.atan2(x, 2.3)], seg: 4 });
  }
  return b;
}

/** A ramp of snow one unit high, with a rainbow edge at the top. */
export function heap(): Builder {
  const b = new Builder();
  b.ball(1.25, 0xffffff, { at: [0, 0, -0.25], scale: [1.05, 0.98, 1.35], seg: 14, rings: 7 }).ball(1, 0xe4eeff, { at: [0, 0, 0.4], scale: [1.15, 0.72, 0.8], seg: 12, rings: 6 });
  for (const s of [-1, 1]) b.ball(0.5, 0xeef4ff, { at: [s * 1.1, 0, -0.3], scale: [1, 0.8, 1.6], seg: 8, rings: 5 });
  return b;
}

/** Across the run: a groove for the runners between two soft banks. Offset to the side, and height. */
const GROOVE = [[-0.95, 0.07], [-0.5, 0.03], [0, 0.02], [0.5, 0.03], [0.95, 0.07]] as const;
const RUT = [[0.4, 0.045], [0.52, 0.05], [0.64, 0.055]] as const;
const BANK = [[0.9, 0.05], [1.12, 0.2], [1.36, 0.22], [1.62, 0.08], [1.8, -0.12]] as const;

/** One smooth strip along the whole run, left out where it crosses the ice. */
function sweep(profile: readonly (readonly [number, number])[], flip: number, ys: ArrayLike<number>, high: (x: number, z: number) => number): BufferGeometry {
  const pos: number[] = [], idx: number[] = [], w = profile.length;
  let row = -1, last = false;
  for (let i = 0; i < COUNT; i += 2) {
    const a = headingAt((i / (COUNT - 1)) * LENGTH), c = Math.cos(a), n = Math.sin(a), x = RX[i]!, z = RZ[i]!;
    const on = Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) > 1.0;
    if (on) {
      row++;
      for (const [side, up] of profile) {
        const px = x + c * side * flip, pz = z - n * side * flip;
        // Banks follow the ground beside them, the groove its own line.
        pos.push(px, (Math.abs(side) > 1.2 ? high(px, pz) : Math.max(ys[i]!, high(px, pz))) + up, pz);
      }
      if (last) for (let k = 0; k < w - 1; k++) {
        const p = (row - 1) * w + k, q = row * w + k;
        if (flip > 0) idx.push(p, q, p + 1, p + 1, q, q + 1); else idx.push(p, p + 1, q, p + 1, q + 1, q);
      }
    }
    last = on;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** The run, laid over the ground, and posts with bells on both sides. */
export function drawTrack(ys: ArrayLike<number>, high: (x: number, z: number) => number): Builder {
  const b = new Builder();
  b.add(sweep(GROOVE, 1, ys, high), 0xe0ecfc).add(sweep(RUT, 1, ys, high), 0xb9d3f3).add(sweep(RUT, -1, ys, high), 0xb9d3f3).add(sweep(BANK, 1, ys, high), 0xffffff).add(sweep(BANK, -1, ys, high), 0xffffff);
  for (const at of BELLS) for (const e of [-1, 1]) {
    const a = headingAt(at), c = Math.cos(a) * e, n = Math.sin(a) * e, x = along(RX, at) + c * 1.75, z = along(RZ, at) - n * 1.75, y = high(x, z);
    b.tube(0.07, 0.09, 1.7, PAL.woodDark, { at: [x, y + 0.8, z], seg: 6 }).ball(0.1, PAL.coral, { at: [x, y + 1.68, z], seg: 6 });
    b.pill(0.03, 0.34, PAL.woodDark, { at: [x - c * 0.18, y + 1.55, z + n * 0.18], rot: [0, a, Math.PI / 2], seg: 4 });
    b.lathe([[0.36, 0.02], [0.42, 0], [0.27, 0.18], [0.18, 0.47], [0, 0.52]], e < 0 ? PAL.sun : 0xff9fc4, { at: [x - c * 0.34, y + 1, z + n * 0.34], seg: 11 }).ball(0.09, PAL.cream, { at: [x - c * 0.34, y + 0.98, z + n * 0.34], seg: 6 });
  }
  return b;
}

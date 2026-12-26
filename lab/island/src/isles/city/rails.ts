/**
 * Where the tram and the little cars run: a round line through both streets, and a short cut between
 * them that comes later. Six pieces of track, always driven the same way round, with two switches:
 *
 *   high street   Hw --high--> He
 *                   \         ^
 *                  down     up
 *                   v         \
 *   harbour       Gw <--harb-- Ge
 */
import { BufferAttribute, BufferGeometry } from 'three';
import { Builder } from '../../render/toy.ts';
import type { Ground } from '../../world/ground.ts';
import { LOW, TOP } from './land.ts';

export type TrackId = 'west' | 'high' | 'east' | 'harb' | 'down' | 'up';
/** x, z and heading. */
export interface Pose { x: number; z: number; h: number }

const MID = (TOP + LOW) / 2, R = (LOW - TOP) / 2, WX = -26, EX = 26.5;
/** The short cut runs along this x. */
export const CUT = 9;
const BEND = 3;
const GAP = 0.25;

type Pts = [number, number][];
const line = (p: Pts, x: number, z: number): void => {
  const [x0, z0] = p[p.length - 1]!, n = Math.max(1, Math.round(Math.hypot(x - x0, z - z0) / GAP));
  for (let i = 1; i <= n; i++) p.push([x0 + ((x - x0) * i) / n, z0 + ((z - z0) * i) / n]);
};
/** A bend round (cx, cz) by `turn` radians, from where the line ends now. */
const bend = (p: Pts, cx: number, cz: number, turn: number): void => {
  const [x0, z0] = p[p.length - 1]!, r = Math.hypot(x0 - cx, z0 - cz), a = Math.atan2(z0 - cz, x0 - cx), n = Math.round((Math.abs(turn) * r) / GAP);
  for (let i = 1; i <= n; i++) p.push([cx + Math.cos(a + (turn * i) / n) * r, cz + Math.sin(a + (turn * i) / n) * r]);
};

export class Track {
  readonly id: TrackId;
  readonly pts: Pts;
  readonly length: number;
  private readonly at: number[] = [0];

  constructor(id: TrackId, pts: Pts) {
    this.id = id;
    this.pts = pts;
    for (let i = 1; i < pts.length; i++) this.at.push(this.at[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
    this.length = this.at[pts.length - 1]!;
  }

  pose(s: number, out: Pose): Pose {
    const { pts, at } = this, n = pts.length - 1;
    // All steps are nearly the same length, so the first guess is right or next to it.
    let i = Math.min(n - 1, Math.max(0, Math.floor((s / this.length) * n)));
    while (i > 0 && at[i]! > s) i--;
    while (i < n - 1 && at[i + 1]! < s) i++;
    const a = pts[i]!, b = pts[i + 1]!, k = (s - at[i]!) / (at[i + 1]! - at[i]!);
    out.x = a[0] + (b[0] - a[0]) * k;
    out.z = a[1] + (b[1] - a[1]) * k;
    out.h = Math.atan2(b[0] - a[0], b[1] - a[1]);
    return out;
  }

  /** How far along the piece the point nearest to x, z lies. */
  near(x: number, z: number): number {
    let best = 0, bd = 1e9;
    this.pts.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - z); if (d < bd) { bd = d; best = i; } });
    return this.at[best]!;
  }
}

function layTracks(): Record<TrackId, Track> {
  const W = CUT - BEND, E = CUT + BEND, west: Pts = [[W, LOW]], east: Pts = [[E, TOP]], high: Pts = [[W, TOP]], harb: Pts = [[E, LOW]], down: Pts = [[W, TOP]], up: Pts = [[E, LOW]];
  line(west, WX, LOW);
  bend(west, WX, MID, Math.PI);
  line(west, W, TOP);
  line(high, E, TOP);
  line(east, EX, TOP);
  bend(east, EX, MID, Math.PI);
  line(east, E, LOW);
  line(harb, W, LOW);
  bend(down, W, TOP + BEND, Math.PI / 2);
  line(down, CUT, LOW - BEND);
  bend(down, W, LOW - BEND, Math.PI / 2);
  bend(up, E, LOW - BEND, Math.PI / 2);
  line(up, CUT, TOP + BEND);
  bend(up, E, TOP + BEND, Math.PI / 2);
  return { west: new Track('west', west), high: new Track('high', high), east: new Track('east', east), harb: new Track('harb', harb), down: new Track('down', down), up: new Track('up', up) };
}

export const TRACKS: Readonly<Record<TrackId, Track>> = layTracks();
export const LOOP_R = R;

/** Which piece follows; `cut` says whether the switch there points into the short cut. */
export function after(id: TrackId, cut: boolean): TrackId {
  switch (id) {
    case 'west': return cut ? 'down' : 'high';
    case 'high': case 'up': return 'east';
    case 'east': return cut ? 'up' : 'harb';
    default: return 'west';
  }
}

/** Two flat rails that lie on the street. */
export function rails(b: Builder, ids: readonly TrackId[], ground: Ground): Builder {
  for (const id of ids) {
    const { pts } = TRACKS[id], keep = pts.filter((_, i) => i % 4 === 0 || i === pts.length - 1), n = keep.length;
    for (const side of [-0.62, 0.62]) {
      const pos = new Float32Array(n * 6), nor = new Float32Array(n * 6), idx: number[] = [];
      keep.forEach(([x, z], i) => {
        const a = keep[Math.max(0, i - 1)]!, c = keep[Math.min(n - 1, i + 1)]!, l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, nx = (c[1] - a[1]) / l, nz = -(c[0] - a[0]) / l;
        [side - 0.1, side + 0.1].forEach((o, k) => {
          const px = x + nx * o, pz = z + nz * o;
          pos.set([px, ground.land(px, pz) + 0.05, pz], (i * 2 + k) * 3);
          nor.set([0, 1, 0], (i * 2 + k) * 3);
        });
        if (i < n - 1) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
      });
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(pos, 3));
      g.setAttribute('normal', new BufferAttribute(nor, 3));
      // Both windings, so that nobody has to think about the side it is seen from.
      g.setIndex([...idx, ...idx.slice().reverse()]);
      b.add(g, 0xa79fc0);
    }
  }
  return b;
}

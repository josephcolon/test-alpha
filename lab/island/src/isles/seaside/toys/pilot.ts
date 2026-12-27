/**
 * The way of a boat back to the land: over a coarse net of water squares to the place from which one can
 * hop out nearest to where the children want to go. One press, and the boat does the rest.
 */
export interface Berth { x: number; z: number }

const CELL = 2, X0 = -45, Z0 = -33, W = 46, H = 34, N = W * H;
/** A longer way counts a little, so that it is not the whole way round the isle for a few steps on foot. */
const LONG = 0.12;

export class Pilot {
  /** Corners of the way that lie ahead, nearest first; empty: nobody is being brought home. */
  readonly way: Berth[] = [];
  /** Where they want to go in the end, on land. */
  readonly to: Berth = { x: 0, z: 0 };
  /** Seconds under way. */
  t = 0;
  private readonly from = new Int16Array(N);
  private readonly far = new Float32Array(N);
  private readonly queue = new Int16Array(N);
  private readonly room: (x: number, z: number) => number;
  private readonly land: (x: number, z: number) => boolean;

  /** `room`: how much free water; `land`: can one hop out from here? */
  constructor(room: (x: number, z: number) => number, land: (x: number, z: number) => boolean) {
    this.room = room;
    this.land = land;
  }

  get on(): boolean { return this.way.length > 0; }
  drop(): void { this.way.length = 0; }

  /** Lay the way from (x, z). False when there is none: then they hop out where they are. */
  lay(x: number, z: number, tx: number, tz: number): boolean {
    const { from, far, queue, way, to } = this;
    to.x = tx;
    to.z = tz;
    this.t = 0;
    way.length = 0;
    from.fill(-1);
    const c0 = Math.max(0, Math.min(W - 1, Math.round((x - X0) / CELL))), r0 = Math.max(0, Math.min(H - 1, Math.round((z - Z0) / CELL))), start = r0 * W + c0;
    let head = 0, tail = 0, best = -1, bd = 1e9;
    queue[tail++] = start;
    from[start] = start;
    far[start] = 0;
    while (head < tail) {
      const i = queue[head++]!, c = i % W, r = (i / W) | 0, px = X0 + c * CELL, pz = Z0 + r * CELL, d = Math.hypot(px - tx, pz - tz) + far[i]! * LONG;
      if (d < bd && this.land(px, pz)) { bd = d; best = i; }
      for (let k = 0; k < 8; k++) {
        const dc = DX[k]!, dr = DZ[k]!, nc = c + dc, nr = r + dr, j = nr * W + nc;
        if (nc < 0 || nr < 0 || nc >= W || nr >= H || from[j]! >= 0 || this.room(X0 + nc * CELL, Z0 + nr * CELL) < 0.1) continue;
        from[j] = i;
        far[j] = far[i]! + CELL * (dc && dr ? 1.41 : 1);
        queue[tail++] = j;
      }
    }
    if (best < 0) return false;
    for (let i = best; i !== start; i = from[i]!) way.unshift({ x: X0 + (i % W) * CELL, z: Z0 + ((i / W) | 0) * CELL });
    if (!way.length) way.push({ x, z });
    return true;
  }

  /** The next corner for a boat at (x, z), or null: it is there. */
  next(x: number, z: number): Berth | null {
    const { way } = this;
    while (way.length && Math.hypot(way[0]!.x - x, way[0]!.z - z) < (way.length > 1 ? 1.7 : 1.1)) way.shift();
    return way[0] ?? null;
  }
}
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1];

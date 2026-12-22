/**
 * Putting things exactly where one likes: on a cape, on a cake. Pure.
 *
 * The finger decides. A touch beside the shape comes in to its nearest point,
 * and one on top of something already there moves over just enough, so
 * nothing is ever refused and nothing hides anything.
 */
export type Pt = readonly [number, number];

/** Is (x, y) inside the polygon? */
export function within(poly: readonly Pt[], [x, y]: Pt): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * The free place nearest to `want`: inside `poly`, and at least `gap` from
 * everything in `taken`. When there is no room left, the roomiest place there is.
 */
export function freeSpot(want: Pt, taken: readonly Pt[], poly: readonly Pt[], gap: number): [number, number] {
  const clear = (p: Pt): boolean => taken.every(([x, y]) => Math.hypot(x - p[0], y - p[1]) >= gap - 1e-6);
  if (within(poly, want) && clear(want)) return [want[0], want[1]];
  const xs = poly.map((p) => p[0]);
  const ys = poly.map((p) => p[1]);
  const step = gap / 8;
  let best: [number, number] | null = null;
  let bestAt = Infinity;
  let any: [number, number] | null = null;
  let roomiest = -1;
  for (let x = Math.min(...xs); x <= Math.max(...xs); x += step) {
    for (let y = Math.min(...ys); y <= Math.max(...ys); y += step) {
      if (!within(poly, [x, y])) continue;
      const d = Math.hypot(x - want[0], y - want[1]);
      const room = Math.min(...taken.map(([tx, ty]) => Math.hypot(x - tx, y - ty)), gap);
      if (room > roomiest) [any, roomiest] = [[x, y], room];
      if (d < bestAt && clear([x, y])) [best, bestAt] = [[x, y], d];
    }
  }
  return best ?? any ?? [poly[0][0], poly[0][1]];
}

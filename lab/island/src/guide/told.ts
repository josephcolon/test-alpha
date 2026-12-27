/** One hero's half of the way in plain numbers, for tests and for whoever looks into __island.way. */
import type { Island } from '../island.ts';
import type { Side } from './side.ts';

const s = { x: 0, y: 0, z: 0 }, ahead = { x: 0, z: 0, dx: 0, dz: 1 };

export function told(is: Island, a: Side): unknown {
  const p = (is.heroes[a.who].mount ?? is.heroes[a.who]).pos, dots: number[][] = [];
  // As the arrows on the ground are seen: screen points, nearest first.
  if (!a.at) for (let d = 1.5; d < 12; d += 1.35) { if (!a.way.ahead(p.x, p.z, d, ahead)) break; is.camera.toScreen(ahead.x, is.ground.height(ahead.x, ahead.z), ahead.z, s); dots.push([Math.round(s.x), Math.round(s.y)]); }
  is.camera.toScreen(a.point.x, a.point.y + 1, a.point.z, s);
  return { way: a.point.way, at: a.at, icon: a.icon, x: +a.x.toFixed(1), z: +a.z.toFixed(1), left: +a.way.left.toFixed(1), show: +a.show.toFixed(2), tries: a.tries, free: +a.free.toFixed(1), finished: a.finished, dots, arrow: s.z > 1 ? [Math.round(s.x), Math.round(s.y)] : [-999, -999], reached: a.way.reached, then: !!a.goal.then };
}

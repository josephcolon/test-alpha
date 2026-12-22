/**
 * What the workshop has fitted to the truck, drawn on its 120 x 100 box, and
 * each part on its own for trays and pickers (`truckPartSvg`). Internal to
 * the art lane except through characters.ts and index.ts.
 */
import { TRUCK_STYLES } from '../core/creations';
import type { Piece, TruckKind, TruckSlot } from '../core/types';
import { cloth, DYE, dyeDeep, dyeLight } from './fabrics';
import { palette } from './palette';
import { circle, crescent, ellipse, group, n, path, rect, soft, starPath, stroke, svg } from './toy';

/* ---------- Wheels ---------- */

/** A fitted wheel: the rim wears the fabric, and every style shows clearly that it turns. */
export function partWheel(p: Piece, cx: number, cy: number, r: number): string {
  const deep = dyeDeep(p.fabric.color);
  const light = DYE[p.fabric.accent === p.fabric.color ? 'white' : p.fabric.accent];
  let tread = '';
  let hub = '';
  const around = (count: number, fn: (a: number) => string): string =>
    Array.from({ length: count }, (_, i) => fn(((i * 360) / count - 90) * (Math.PI / 180))).join('');
  if (p.style === 'chunky') {
    tread = around(10, (a) => circle(cx + r * 0.98 * Math.cos(a), cy + r * 0.98 * Math.sin(a), r * 0.17, palette.tyre));
    hub = around(5, (a) => circle(cx + r * 0.36 * Math.cos(a), cy + r * 0.36 * Math.sin(a), r * 0.11, deep)) + circle(cx, cy, r * 0.18, light);
  } else if (p.style === 'star') hub = soft(starPath(cx, cy, r * 0.42), light, r * 0.12) + circle(cx, cy, r * 0.1, deep);
  else if (p.style === 'flower') hub = around(5, (a) => circle(cx + r * 0.27 * Math.cos(a), cy + r * 0.27 * Math.sin(a), r * 0.19, light)) + circle(cx, cy, r * 0.16, DYE.gold);
  else hub = around(5, (a) => stroke(`M${n(cx)} ${n(cy)}L${n(cx + r * 0.44 * Math.cos(a))} ${n(cy + r * 0.44 * Math.sin(a))}`, light, r * 0.13)) + circle(cx, cy, r * 0.19, deep) + circle(cx, cy, r * 0.11, light);
  return (
    circle(cx, cy, r, palette.tyre) +
    path(crescent(cx, cy, r, 160, 290, 1.5), palette.tyreLight) +
    group('rh-wheel', circle(cx, cy, r, palette.tyre, { opacity: 0 }) + tread + circle(cx, cy, r * 0.62, deep) + cloth((f) => circle(cx, cy - r * 0.03, r * 0.57, f), p.fabric, { scale: 0.55 }) + hub)
  );
}

/* ---------- Body stripe ---------- */

/** Where a stripe runs on each truck: along the back part, then on over the cab door, stopping short of the face. */
const STRIPE: Record<TruckKind, { x: number; y: number }> = { dump: { x: 14, y: 56 }, fire: { x: 7, y: 56.6 }, tow: { x: 7, y: 61.6 } };

/** One length of stripe from x0 to x1 with its middle on y. */
export function stripeMarkup(p: Piece, x0: number, x1: number, y: number): string {
  const c = p.fabric;
  const deep = dyeDeep(c.color);
  const run = (d: string): string => cloth((f) => path(d, f), c, { scale: 0.7 });
  switch (p.style) {
    case 'double':
      return run(`M${x0} ${y - 4.4}H${x1}V${y - 0.9}H${x0}Z`) + run(`M${x0} ${y + 1.4}H${x1}V${y + 4.9}H${x0}Z`);
    case 'wave': {
      let top = `M${x0} ${y - 2}`;
      let back = '';
      const step = (x1 - x0) / Math.max(1, Math.round((x1 - x0) / 9));
      for (let x = x0, i = 0; x < x1 - 0.1; x += step, i += 1) {
        const k = i % 2 ? 4 : -4;
        top += `Q${n(x + step / 2)} ${n(y - 2 + k)} ${n(x + step)} ${n(y - 2)}`;
        back = `Q${n(x + step / 2)} ${n(y + 3.4 + k)} ${n(x)} ${n(y + 3.4)}${back}`;
      }
      return run(`${top}V${n(y + 3.4)}${back}Z`);
    }
    case 'stars': {
      let out = '';
      const count = Math.max(2, Math.round((x1 - x0) / 10));
      for (let i = 0; i < count; i += 1) out += soft(starPath(x0 + ((i + 0.5) * (x1 - x0)) / count, y, 3.9), DYE[c.color], 1.1);
      return out;
    }
    case 'flames': {
      // Soft round licks that lean back, like a toy's.
      const count = Math.max(1, Math.round((x1 - x0) / 11));
      const w = (x1 - x0) / count;
      let d = `M${x1} ${n(y + 4.6)}H${x0}V${n(y - 0.4)}`;
      for (let i = 0; i < count; i += 1) {
        const x = x0 + i * w;
        d += `C${n(x)} ${n(y - 5)} ${n(x + w * 0.2)} ${n(y - 6.6)} ${n(x + w * 0.1)} ${n(y - 8.4)}C${n(x + w * 0.75)} ${n(y - 6.4)} ${n(x + w * 0.62)} ${n(y - 0.6)} ${n(x + w)} ${n(y + 0.2)}`;
      }
      return run(`${d}Z`);
    }
    default:
      return run(`M${x0} ${y - 3.4}H${x1}V${y + 3.4}H${x0}Z`) + rect(x0, y + 2.6, x1 - x0, 1.2, 0, deep, { opacity: 0.55 });
  }
}
export function stripeOn(kind: TruckKind, p: Piece, part: 'rear' | 'cab'): string {
  const s = STRIPE[kind];
  // On the cab the stripe ends in a round nose behind the cheek, so the smile stays clear.
  return part === 'rear' ? stripeMarkup(p, s.x, kind === 'dump' ? 62 : 68, s.y) : stripeMarkup(p, kind === 'dump' ? 64.6 : 68, 90, s.y);
}

/* ---------- Bumper, lights, horn, flag ---------- */

export function bumperMarkup(p: Piece): string {
  const deep = dyeDeep(p.fabric.color);
  if (p.style === 'round') {
    return [[104.6, 74.4], [111.4, 75], [118, 74.4]].map(([x, y]) => circle(x, y + 1, 5, deep) + cloth((f) => circle(x, y, 4.8, f), p.fabric, { scale: 0.7 }) + circle(x - 1.4, y - 1.7, 1.2, '#ffffff', { opacity: 0.75 })).join('');
  }
  if (p.style === 'grille') {
    let bars = '';
    for (let i = 0; i < 4; i += 1) bars += rect(103.6 + i * 4.4, 65.6, 2.6, 12.4, 1.3, DYE[p.fabric.color]);
    return rect(101.4, 72.6, 20, 7, 3.4, deep) + bars + cloth((f) => rect(101.4, 71.4, 20, 6.4, 3.2, f), p.fabric, { scale: 0.7 }) + rect(102.4, 64.2, 17.6, 3, 1.5, deep);
  }
  return rect(101, 70.4, 21, 9.4, 4.7, deep) + cloth((f) => rect(101, 68.8, 21, 9, 4.5, f), p.fabric, { scale: 0.7 }) + rect(104, 70.2, 10, 1.8, 0.9, '#ffffff', { opacity: 0.55 });
}

/** Roof light. Its glow (`rh-beacon-glow`) comes up softly with the headlights; it never flashes. */
export function lightMarkup(p: Piece): string {
  const c = DYE[p.fabric.color];
  const light = dyeLight(p.fabric.color);
  const glow = (x: number, r: number): string => group('rh-beacon-glow', circle(x, 16.5, r, light, { opacity: 0.6 }), { opacity: 0 });
  const foot = rect(67.4, 20, 18, 3.8, 1.9, palette.slateLight);
  if (p.style === 'bar') {
    return glow(76.4, 13) + foot + [70.6, 76.4, 82.2].map((x, i) => rect(x - 2.7, 13.4, 5.4, 7.6, 2.6, i === 1 ? DYE[p.fabric.accent] : c) + rect(x - 1.5, 14.4, 1.4, 3, 0.7, '#ffffff', { opacity: 0.75 })).join('');
  }
  if (p.style === 'star') return glow(76.4, 14) + foot + soft(starPath(76.4, 13.2, 7), c, 2) + circle(74.4, 11, 1.3, '#ffffff', { opacity: 0.85 });
  return glow(76.4, 13) + path('M68.8 21.2A7.6 8.6 0 0 1 84 21.2Z', c) + path('M71 18.6A5.4 6 0 0 1 76.4 14.2A8 8 0 0 0 71 18.6Z', '#ffffff', { opacity: 0.75 }) + foot;
}

export function hornMarkup(p: Piece): string {
  const deep = dyeDeep(p.fabric.color);
  const c = DYE[p.fabric.color];
  if (p.style === 'bell') {
    return stroke('M95 25V20', palette.slate, 2.4) + path('M88.4 19.4Q89.6 17.4 89.8 13.4Q90.2 8 95 8Q99.8 8 100.2 13.4Q100.4 17.4 101.6 19.4Z', deep, { transform: 'translate(0 1)' }) + cloth((f) => path('M88.4 19.4Q89.6 17.4 89.8 13.4Q90.2 8 95 8Q99.8 8 100.2 13.4Q100.4 17.4 101.6 19.4Z', f), p.fabric, { scale: 0.6 }) + circle(95, 21, 1.9, deep) + circle(95, 7.4, 1.6, deep);
  }
  const one = (y: number, len: number): string =>
    path(`M${90 - len / 4} ${y - 1.6}H${98 + len / 4}Q${102 + len / 4} ${y - 2} ${104 + len / 4} ${y - 5.4}V${y + 5.4}Q${102 + len / 4} ${y + 2} ${98 + len / 4} ${y + 1.6}H${90 - len / 4}Z`, c) +
    ellipse(104 + len / 4, y, 1.9, 5.4, deep) +
    circle(88.6 - len / 4, y, 3.4, deep) +
    circle(88.2 - len / 4, y - 0.5, 2.8, dyeLight(p.fabric.color));
  return rect(93, 18, 3, 7, 1.4, palette.slate) + (p.style === 'twin' ? one(11.6, 0) + one(18.8, 5) : one(16.6, 5));
}

/** Pole and flag, flying back from behind the cab. The pole's foot is hidden by the cab. */
export function flagMarkup(p: Piece): string {
  const deep = dyeDeep(p.fabric.color);
  const d =
    p.style === 'square'
      ? 'M64 -5Q55 -8 46 -5T34 -5V8Q43 5 50 8T64 8Z'
      : p.style === 'swallow'
        ? 'M64 -5Q52 -8 33 -4L40 2L33 9Q52 6 64 8Z'
        : 'M64 -6Q48 -3 32 2Q48 5 64 9Z';
  return (
    rect(63, -7, 3, 48, 1.5, palette.slateLight) +
    circle(64.5, -8, 2.7, DYE.gold) +
    group('rh-flag', path(d, deep, { transform: 'translate(0 1.4)' }) + cloth((f) => path(d, f), p.fabric, { scale: 0.85 }))
  );
}

/* ---------- Parts on their own ---------- */

const BOX: Record<TruckSlot, string> = {
  body: '0 0 60 60', stripe: '0 0 60 24', wheels: '0 0 40 40', bumper: '98 61 27 21', light: '64 3 25 23', horn: '83 4 26 23', flag: '29 -13 40 40',
};

/** A truck part by itself, for a tray, a tile or a workshop shelf. */
export function truckPartSvg(slot: TruckSlot, p: Piece): string {
  const style = (TRUCK_STYLES[slot] as readonly string[]).includes(p.style) ? p.style : TRUCK_STYLES[slot][0];
  const q: Piece = { ...p, style };
  const draw: Record<TruckSlot, () => string> = {
    // A pot of the paint.
    body: () => path('M12 18H48L45 52Q44.6 56 40 56H20Q15.4 56 15 52Z', palette.slateLight) + ellipse(30, 18, 18, 6, palette.slate) + cloth((f) => ellipse(30, 17, 15.6, 4.8, f), q.fabric) + cloth((f) => path('M14 25H46L43.8 47H16.2Z', f), q.fabric),
    stripe: () => stripeMarkup(q, 3, 57, 12),
    wheels: () => partWheel(q, 20, 20, 17),
    bumper: () => bumperMarkup(q),
    light: () => lightMarkup(q),
    horn: () => hornMarkup(q),
    flag: () => flagMarkup(q),
  };
  return svg(BOX[slot], draw[slot](), { className: 'rh-truck-part' });
}

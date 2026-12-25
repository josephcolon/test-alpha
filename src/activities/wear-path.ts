/**
 * Lines to follow with a tool: scissors round a pattern, a needle along a
 * seam, wire round pegs. Pure: SVG path data in, evenly spaced points out.
 * Shared by tailor, jewel-maker and winter-wardrobe.
 */
export interface Pt {
  x: number;
  y: number;
}

/** The points of a path written with absolute M, L, H, V, C, Q and Z only (repeats allowed). Curves become `steps` short lines. */
export function flatten(d: string, steps = 14): Pt[] {
  const words = d.match(/[MLHVCQZ]|-?\d*\.?\d+/g) ?? [];
  const out: Pt[] = [];
  let i = 0;
  let cmd = 'M';
  let at: Pt = { x: 0, y: 0 };
  let start = at;
  const num = (): number => Number(words[i++]);
  const go = (p: Pt): void => {
    out.push(p);
    at = p;
  };
  while (i < words.length) {
    if (/[A-Z]/.test(words[i])) cmd = words[i++];
    if (cmd === 'Z') {
      go(start);
      continue;
    }
    if (cmd === 'M') {
      go({ x: num(), y: num() });
      start = at;
      cmd = 'L';
    } else if (cmd === 'L') go({ x: num(), y: num() });
    else if (cmd === 'H') go({ x: num(), y: at.y });
    else if (cmd === 'V') go({ x: at.x, y: num() });
    else {
      const p0 = at;
      const c = Array.from({ length: cmd === 'C' ? 3 : 2 }, () => ({ x: num(), y: num() }));
      for (let k = 1; k <= steps; k += 1) {
        const t = k / steps;
        const u = 1 - t;
        const mix = (f: (p: Pt) => number): number =>
          c.length === 3
            ? u * u * u * f(p0) + 3 * u * u * t * f(c[0]) + 3 * u * t * t * f(c[1]) + t * t * t * f(c[2])
            : u * u * f(p0) + 2 * u * t * f(c[0]) + t * t * f(c[1]);
        go({ x: mix((p) => p.x), y: mix((p) => p.y) });
      }
    }
  }
  return out;
}

export interface Line {
  length: number;
  /** The place `t` (0..1) of the way along, and which way it is going there (degrees, 0 is to the right). */
  at(t: number): Pt & { angle: number };
}

/** A line to travel along. */
export function lineOf(points: readonly Pt[]): Line {
  const far = [0];
  for (let i = 1; i < points.length; i += 1) far.push(far[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  const length = far[far.length - 1] ?? 0;
  const place = (dist: number): Pt => {
    const want = Math.min(length, Math.max(0, dist));
    let i = 1;
    while (i < far.length - 1 && far[i] < want) i += 1;
    const a = points[i - 1] ?? { x: 0, y: 0 };
    const b = points[i] ?? a;
    const t = far[i] > far[i - 1] ? (want - far[i - 1]) / (far[i] - far[i - 1]) : 0;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  };
  return {
    length,
    at(t) {
      const p = place(t * length);
      // Looking a little ahead and back smooths the corners a tool turns round.
      const a = place(t * length - 6);
      const b = place(t * length + 6);
      return { ...p, angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI };
    },
  };
}

/** Path data for the part of a line from t0 to t1. */
export function stretch(line: Line, t0: number, t1: number, pieces = 10): string {
  return Array.from({ length: pieces + 1 }, (_, i) => {
    const p = line.at(t0 + ((t1 - t0) * i) / pieces);
    return `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
  }).join('');
}

/** Turning on from one angle to the next without ever going the long way round. */
export const nearAngle = (from: number, to: number): number => from + ((((to - from) % 360) + 540) % 360) - 180;

/** Small things the toys share, so that they can work together without importing each other. */
import type { Who } from '../../core/types.ts';
import type { InstallToy, Island, Toy } from '../../island.ts';
import { addIcon } from '../../ui/icons.ts';

declare module '../../core/events.ts' {
  interface IslandEvents {
    /** Somebody sits in a boat, or got out. */
    'boat:ride': { who: Who; on: boolean };
    /** A sand castle stands (or slid back into sand). */
    castle: { x: number; z: number; on: boolean };
    /** A flower was planted. */
    planted: { x: number; z: number };
    /** A hero took on a colour; hex 0 means washed off. */
    ink: { who: Who; hex: number; mixed: boolean };
  }
}
/** Who sits in a boat now. Ground toys leave them alone. */
export const aboard: Record<Who, boolean> = { truck: false, unicorn: false };
/** The colour on hooves, tyres and brush: `left` is how far it still reaches, in steps. bits: 1 red, 2 yellow, 4 blue. */
export interface Ink { bits: number; hex: number; left: number }
export const ink: Record<Who, Ink> = { truck: { bits: 0, hex: 0, left: 0 }, unicorn: { bits: 0, hex: 0, left: 0 } };

/** A new world begins: nobody sits in a boat and the paint is washed off. */
export function resetShared(): void {
  aboard.truck = aboard.unicorn = false;
  for (const w of ['truck', 'unicorn'] as const) { ink[w].bits = 0; ink[w].hex = 0; ink[w].left = 0; }
}

/** Several small toys behind one name of the contract. A part that throws is left out and named in state().broken; the others play on. */
export function together(id: string, ...installs: [string, InstallToy][]): InstallToy {
  return (is) => {
    const parts: [string, Toy][] = [], broken: string[] = [];
    for (const [n, f] of installs) try { parts.push([n, f(is)]); } catch (e) { broken.push(n); console.error('part ' + n + ' did not install', e); }
    return {
      id,
      update(dt) { for (let i = 0; i < parts.length; i++) parts[i]![1].update?.(dt); },
      draw() { for (let i = 0; i < parts.length; i++) parts[i]![1].draw?.(); },
      state: () => ({ broken, ...Object.fromEntries(parts.map(([n, t]) => [n, t.state?.() ?? null])) }),
    };
  };
}
addIcon('castle', '<path d="M8 54V24h8v7h7v-7h8v7h2v-7h8v7h7v-7h8v30z" fill="var(--stuff,#f3cf8c)"/><path d="M26 54V44c0-8 12-8 12 0v10z" fill="#c99a5b"/><path d="M32 24V6l15 6-15 6" fill="#ff8dbd"/><path d="M32 26V6" stroke="#c4925f" stroke-width="4" stroke-linecap="round"/>');
addIcon('paw', '<path d="M6 54c4-14 13-20 24-20 12 0 22 6 28 20z" fill="var(--stuff,#f3cf8c)"/><path d="M20 8h16l3 17c0 5-22 5-22 0z" fill="#fff7fb"/><path d="M17 24h22l2 9c-8 4-18 4-26 0z" fill="#b99aee"/><g fill="var(--stuff,#f3cf8c)"><circle cx="50" cy="22" r="4"/><circle cx="55" cy="33" r="3"/><circle cx="46" cy="32" r="3"/></g>');
addIcon('ducklings', '<path d="M4 46c7-5 12-5 19 0s12 5 19 0 12-5 18 0v12H4z" fill="#7cc8ee"/><g fill="#ffd95e"><circle cx="20" cy="22" r="9"/><ellipse cx="24" cy="36" rx="15" ry="10"/><circle cx="46" cy="29" r="6"/><ellipse cx="49" cy="39" rx="10" ry="7"/></g><path d="m12 22-8 3 8 3zM40 29l-6 2 6 3z" fill="#ff9d57"/><circle cx="18" cy="20" r="2.500" fill="#4a4060"/><circle cx="45" cy="28" r="1.800" fill="#4a4060"/>');
addIcon('shore', '<path d="M4 50c10-14 46-14 56 0v6H4z" fill="var(--stuff,#f3cf8c)"/><path d="M30 46c-2-12 0-20 5-27" stroke="#c4925f" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M35 19C26 8 16 10 12 18c8-2 14-2 23 1zm0 0C44 6 55 9 58 18c-8-3-15-2-23 1zm0 0c-9 0-15 6-16 14 6-4 11-8 16-14zm0 0c9 0 15 6 15 14-5-5-10-8-15-14z" fill="#55b276"/>');
addIcon('seeds', '<path d="M18 22c-10 12-12 32 0 36h28c12-4 10-24 0-36z" fill="#e0b583"/><path d="M16 14h32l-4 10H20z" fill="#c4925f"/><path d="M32 52V38" stroke="#55b276" stroke-width="5" stroke-linecap="round"/><path d="M32 42c-9 1-12-4-12-9 8 0 12 3 12 9zm0-2c1-7 5-10 12-9 0 6-5 9-12 9z" fill="#7fcf7a"/>');
addIcon('cape', '<path d="M22 10h20l12 40c-6 5-10 0-14 4-5 4-11 4-16 0-4-4-8 1-14-4z" fill="#ff8dbd"/><path d="M20 8h24a4 4 0 0 1 0 8H20a4 4 0 0 1 0-8z" fill="#ffc94d"/><circle cx="24" cy="32" r="4" fill="#fff"/><circle cx="38" cy="40" r="4" fill="#fff"/><circle cx="35" cy="25" r="3" fill="#fff"/>');

/** Whether a place can be in the picture now. What is far away is not drawn at all. */
export function inView(is: Island, x: number, z: number, r = 3): boolean { const c = is.camera, w = c.dist * Math.tan((c.cam.fov * Math.PI) / 360) * c.cam.aspect * 1.32 + 2 + r; return Math.abs(x - c.focus.x) < w && z > c.focus.z - w && z < c.focus.z + w * 0.6 + 2; }

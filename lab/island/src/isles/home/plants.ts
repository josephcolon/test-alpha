/** What grows in the garden: how each plant looks as a seedling, half grown and ripe, and what is picked from it. */
import { PAL } from '../../render/palette.ts';
import { Builder, type Model } from '../../render/toy.ts';
import { addIcon } from '../../ui/icons.ts';
import { shapeOf, type Shape } from './pool.ts';

export type PlantId = 'tulip' | 'strawberry' | 'sunflower' | 'carrot' | 'pumpkin' | 'corn';
export interface Kind {
  id: PlantId;
  /** Half grown, and ripe. */
  half: Shape;
  ripe: Shape;
  /** What is picked. */
  fruit: Shape;
  /** Its colour when the seed was sown with clean hands. Only tulips take on paint. */
  color: number;
  /** Comes again after picking; the others leave a free place. */
  again: boolean;
  flower: boolean;
}

const GREEN = 0x6fbf68, LIGHT = 0x9bd77a, DARK = 0x4fa65e, TAU = Math.PI * 2;
const leaf = (b: Builder, a: number, r: number, y: number, len: number, c: number, up = 0.5): Builder =>
  b.ball(len, c, { at: [Math.sin(a) * r, y, Math.cos(a) * r], rot: [-up, a, 0], scale: [0.5, 0.2, 1], seg: 6, rings: 3 });

function berry(b: Builder, x: number, y: number, z: number, r: number): void {
  b.ball(r, 0xff5f5a, { at: [x, y, z], scale: [1, 1.2, 1], seg: 7, rings: 5, pat: 'dots', color2: 0xffd9a0 }).cone(r * 0.75, r * 0.5, GREEN, { at: [x, y + r * 1.1, z], seg: 6 });
}
function carrot(b: Builder, x: number, y: number, z: number, k: number, up: boolean): void {
  b.cone(0.17 * k, 0.72 * k, 0xff9340, { at: [x, y, z], rot: [Math.PI, 0, 0], seg: 7 }).ball(0.17 * k, 0xff9340, { at: [x, y + 0.36 * k, z], scale: [1, 0.5, 1], seg: 7, rings: 3 });
  if (up) for (let i = 0; i < 3; i++) b.cone(0.05 * k, 0.46 * k, GREEN, { at: [x + Math.sin(i * 2.1) * 0.1 * k, y + 0.62 * k, z + Math.cos(i * 2.1) * 0.1 * k], rot: [Math.cos(i * 2.1) * 0.4, 0, -Math.sin(i * 2.1) * 0.4], seg: 5 });
}
function pumpkin(b: Builder, y: number, r: number): void {
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; b.ball(r * 0.62, i % 2 ? 0xff9a3f : 0xffab57, { at: [Math.sin(a) * r * 0.42, y, Math.cos(a) * r * 0.42], scale: [1, 1.22, 1], seg: 7, rings: 5 }); }
  b.tube(r * 0.1, r * 0.15, r * 0.4, DARK, { at: [0, y + r * 0.86, 0], rot: [0.2, 0, 0.2], seg: 6 });
}
function sunHead(b: Builder, y: number, k: number): void {
  for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU; b.ball(0.2 * k, 0xffc929, { at: [Math.sin(a) * 0.36 * k, y + Math.cos(a) * 0.36 * k, 0.06], scale: [0.62, 0.62, 0.3], seg: 5, rings: 3 }); }
  b.ball(0.29 * k, 0x9a6440, { at: [0, y, 0.09], scale: [1, 1, 0.45], seg: 10, rings: 4 });
  // It has a face: it likes to be looked at.
  for (const s of [-1, 1]) b.ball(0.04 * k, PAL.ink, { at: [s * 0.1 * k, y + 0.04 * k, 0.215], seg: 4, rings: 3 });
}
const bloom = (b: Builder, y: number, k: number): Builder => {
  b.part('dye');
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; b.ball(0.2 * k, 0xffffff, { at: [Math.sin(a) * 0.12 * k, y, Math.cos(a) * 0.12 * k], scale: [0.8, 1.35, 0.8], seg: 6, rings: 4 }); }
  b.part('middle').ball(0.09 * k, 0xffe58a, { at: [0, y + 0.2 * k, 0], seg: 6, rings: 4 });
  return b;
};
const shape = (b: Builder): Shape => shapeOf(b.build());

export function plants(): Record<PlantId, Kind> {
  const make = (half: (b: Builder) => void, ripe: (b: Builder) => void, fruit: (b: Builder) => void): { half: Shape; ripe: Shape; fruit: Shape } => {
    const [h, r, f] = [new Builder(), new Builder(), new Builder()];
    half(h); ripe(r); fruit(f);
    return { half: shape(h), ripe: shape(r), fruit: shape(f) };
  };
  return {
    tulip: {
      id: 'tulip', color: 0xff8dbd, again: true, flower: true,
      ...make(
        (b) => { b.tube(0.04, 0.04, 0.50, GREEN, { at: [0, 0.26, 0], seg: 5 }).ball(0.1, LIGHT, { at: [0, 0.55, 0], scale: [1, 1.5, 1], seg: 7 }); leaf(b, 0.6, 0.12, 0.2, 0.26, GREEN, 1); leaf(b, 3.5, 0.12, 0.2, 0.26, GREEN, 1); },
        (b) => { b.tube(0.05, 0.05, 0.72, GREEN, { at: [0, 0.4, 0], seg: 5 }); leaf(b, 0.6, 0.16, 0.3, 0.4, GREEN, 1); leaf(b, 3.5, 0.16, 0.3, 0.4, DARK, 1); bloom(b, 0.98, 1); },
        (b) => { b.tube(0.04, 0.04, 0.50, GREEN, { at: [0, -0.1, 0], seg: 5 }); bloom(b, 0.3, 0.95); },
      ),
    },
    strawberry: {
      id: 'strawberry', color: 0xff5f5a, again: true, flower: false,
      ...make(
        (b) => { for (let i = 0; i < 6; i++) leaf(b, (i / 6) * TAU, 0.24, 0.2, 0.24, i % 2 ? GREEN : DARK, 0.5); for (let i = 0; i < 3; i++) b.ball(0.08, 0xffffff, { at: [Math.sin(i * 2.1) * 0.28, 0.36, Math.cos(i * 2.1) * 0.28], scale: [1, 0.5, 1], seg: 6 }); },
        (b) => { for (let i = 0; i < 7; i++) leaf(b, (i / 7) * TAU, 0.3, 0.28, 0.3, i % 2 ? GREEN : DARK, 0.6); for (let i = 0; i < 4; i++) berry(b, Math.sin(i * 1.7 + 0.4) * 0.44, 0.2 + (i % 2) * 0.12, Math.cos(i * 1.7 + 0.4) * 0.44, 0.14); },
        (b) => berry(b, 0, 0.1, 0, 0.27),
      ),
    },
    sunflower: {
      id: 'sunflower', color: 0xffc929, again: true, flower: true,
      ...make(
        (b) => { b.tube(0.06, 0.06, 1.00, GREEN, { at: [0, 0.5, 0], seg: 5 }).ball(0.17, LIGHT, { at: [0, 1.08, 0], seg: 8 }); leaf(b, 1, 0.22, 0.45, 0.3, GREEN); leaf(b, 4, 0.22, 0.65, 0.28, GREEN); },
        (b) => { b.tube(0.07, 0.07, 1.80, GREEN, { at: [0, 0.95, 0], seg: 5 }); leaf(b, 1, 0.28, 0.6, 0.4, GREEN); leaf(b, 4, 0.28, 0.95, 0.38, DARK); leaf(b, 2.4, 0.22, 1.3, 0.3, GREEN); sunHead(b, 1.98, 1.15); },
        (b) => { b.tube(0.045, 0.045, 0.45, GREEN, { at: [0, -0.2, 0], seg: 5 }); sunHead(b, 0.3, 0.85); },
      ),
    },
    carrot: {
      id: 'carrot', color: 0xff9340, again: false, flower: false,
      ...make(
        (b) => { for (let i = 0; i < 5; i++) b.cone(0.055, 0.44, GREEN, { at: [Math.sin(i * 1.3) * 0.1, 0.2, Math.cos(i * 1.3) * 0.1], rot: [Math.cos(i * 1.3) * 0.4, 0, -Math.sin(i * 1.3) * 0.4], seg: 5 }); },
        (b) => { for (const [x, z] of [[-0.24, 0.1], [0.24, 0.14], [0, -0.22]] as const) carrot(b, x, 0.04, z, 0.95, true); },
        (b) => carrot(b, 0, 0.1, 0, 0.95, true),
      ),
    },
    pumpkin: {
      id: 'pumpkin', color: 0xffa24f, again: false, flower: false,
      ...make(
        (b) => { for (let i = 0; i < 5; i++) leaf(b, (i / 5) * TAU, 0.34, 0.16, 0.3, i % 2 ? GREEN : DARK, 0.3); b.ball(0.16, LIGHT, { at: [0.1, 0.2, 0.1], seg: 8 }).ball(0.14, 0xffd05e, { at: [-0.25, 0.3, 0.2], scale: [1, 0.6, 1], seg: 7 }); },
        (b) => { for (let i = 0; i < 4; i++) leaf(b, (i / 4) * TAU + 0.5, 0.62, 0.12, 0.32, i % 2 ? GREEN : DARK, 0.25); pumpkin(b, 0.42, 0.55); },
        (b) => pumpkin(b, 0.2, 0.36),
      ),
    },
    corn: {
      id: 'corn', color: 0xffd95e, again: true, flower: false,
      ...make(
        (b) => { b.tube(0.06, 0.06, 0.90, GREEN, { at: [0, 0.45, 0], seg: 5 }); for (let i = 0; i < 4; i++) leaf(b, i * 1.7, 0.22, 0.35 + i * 0.16, 0.34, i % 2 ? GREEN : LIGHT, 0.8); },
        (b) => { b.tube(0.07, 0.07, 1.60, GREEN, { at: [0, 0.85, 0], seg: 5 }); for (let i = 0; i < 5; i++) leaf(b, i * 1.7, 0.28, 0.4 + i * 0.27, 0.42, i % 2 ? GREEN : LIGHT, 0.8); for (const s of [-1, 1]) b.pill(0.13, 0.32, 0xffd95e, { at: [s * 0.22, 1.1 + s * 0.16, 0.12], rot: [0, 0, -s * 0.35], seg: 6 }).pill(0.12, 0.14, LIGHT, { at: [s * 0.19, 0.95 + s * 0.16, 0.1], rot: [0, 0, -s * 0.35], seg: 6 }); },
        (b) => { b.pill(0.17, 0.4, 0xffd95e, { at: [0, 0.2, 0], seg: 9, pat: 'checks', color2: 0xffc53a }).pill(0.16, 0.12, LIGHT, { at: [0, -0.05, 0], seg: 8 }); leaf(b, 1, 0.14, 0, 0.26, GREEN, 1.1); leaf(b, 4, 0.14, 0, 0.26, GREEN, 1.1); },
      ),
    },
  };
}
/** The giant, round enough to roll. */
export const bigPumpkin = (): Model => { const b = new Builder(); pumpkin(b, 0, 0.86); return b.build(); };
/** A little heap of earth with something in it, and two first leaves. */
export const mound = (): Shape => shape(new Builder().ball(0.34, 0xb98468, { at: [0, 0.02, 0], scale: [1, 0.42, 1], seg: 9, rings: 6 }).ball(0.09, 0xf3dcae, { at: [0, 0.17, 0], scale: [0.8, 1, 0.8], seg: 6 }));
export const sprout = (): Shape => {
  const b = new Builder().ball(0.32, 0xb98468, { at: [0, 0.02, 0], scale: [1, 0.36, 1], seg: 9, rings: 6 }).pill(0.045, 0.2, LIGHT, { at: [0, 0.24, 0], seg: 5 });
  leaf(b, 1.57, 0.15, 0.42, 0.2, GREEN, 0.4);
  leaf(b, -1.57, 0.15, 0.42, 0.2, LIGHT, 0.4);
  return shape(b);
};

addIcon('p:tulip', '<path d="M32 60V34" stroke="#6fbf68" stroke-width="6" stroke-linecap="round"/><path d="M32 54c-12 0-17-8-17-16 10 0 16 6 17 16zm0 0c12 0 17-8 17-16-10 0-16 6-17 16z" fill="#6fbf68"/><path d="M17 9l8 7 7-11 7 11 8-7v12c0 11-7 17-15 17S17 32 17 21z" fill="#ff8dbd"/>');
addIcon('p:strawberry', '<path d="M32 60C18 52 8 40 9 28c1-9 12-12 23-9 11-3 22 0 23 9 1 12-9 24-23 32z" fill="#ff5f5a"/><path d="M32 23c-9 3-17-1-19-8 6 0 9 0 13 2l3-11h6l3 11c4-2 7-2 13-2-2 7-10 11-19 8z" fill="#6fbf68"/><g fill="#ffe2a0"><circle cx="22" cy="33" r="2.500"/><circle cx="33" cy="37" r="2.500"/><circle cx="43" cy="33" r="2.500"/><circle cx="27" cy="45" r="2.500"/><circle cx="38" cy="46" r="2.500"/></g>');
addIcon('p:sunflower', '<path d="M32 62V40" stroke="#6fbf68" stroke-width="6" stroke-linecap="round"/><g fill="#ffc929"><circle cx="32" cy="8" r="7"/><circle cx="46" cy="14" r="7"/><circle cx="50" cy="28" r="7"/><circle cx="44" cy="41" r="7"/><circle cx="32" cy="46" r="7"/><circle cx="20" cy="41" r="7"/><circle cx="14" cy="28" r="7"/><circle cx="18" cy="14" r="7"/></g><circle cx="32" cy="27" r="14" fill="#9a6440"/><circle cx="27" cy="25" r="2.500" fill="#4a4060"/><circle cx="37" cy="25" r="2.500" fill="#4a4060"/>');
addIcon('p:carrot', '<path d="M14 58C10 48 20 22 34 18c9-2 14 5 11 13-5 13-26 28-31 27z" fill="#ff9340"/><path d="M39 21C38 12 42 6 47 4c2 5 1 9-1 13 4-4 9-6 14-4-2 6-9 11-18 11z" fill="#6fbf68"/>');
addIcon('p:pumpkin', '<path d="M31 18c0-6 2-9 7-12" stroke="#4fa65e" stroke-width="6" stroke-linecap="round" fill="none"/><ellipse cx="16" cy="38" rx="12" ry="19" fill="#ff9a3f"/><ellipse cx="48" cy="38" rx="12" ry="19" fill="#ff9a3f"/><ellipse cx="25" cy="38" rx="11" ry="21" fill="#ffab57"/><ellipse cx="39" cy="38" rx="11" ry="21" fill="#ffab57"/>');
addIcon('p:corn', '<path d="M32 4c10 6 13 20 11 38l-11 16-11-16C19 24 22 10 32 4z" fill="#ffd34f"/><g stroke="#f3b72c" stroke-width="2.500"><path d="M27 12v34M32 8v44M37 12v34M22 24h20M21 33h22M22 42h20"/></g><path d="M32 61C17 57 11 44 12 30c10 4 18 14 20 31zm0 0c15-4 21-17 20-31-10 4-18 14-20 31z" fill="#6fbf68"/>');
addIcon('raincloud', '<path d="M16 38C2 38 2 20 15 20c2-14 24-16 28-3 16-3 20 21 5 21z" fill="#9fd4f5"/><g stroke="#58b4f2" stroke-width="5" stroke-linecap="round"><path d="M20 46l-3 8M33 46l-3 12M46 46l-3 8"/></g><circle cx="25" cy="27" r="2.600" fill="#4a4060"/><circle cx="38" cy="27" r="2.600" fill="#4a4060"/>');
addIcon('raincloud:rest', '<path d="M16 44C2 44 2 26 15 26c2-14 24-16 28-3 16-3 20 21 5 21z" fill="#cfe6f5"/><path d="M21 33c2 2 4 2 6 0M36 33c2 2 4 2 6 0" stroke="#4a4060" stroke-width="3" stroke-linecap="round" fill="none"/>');

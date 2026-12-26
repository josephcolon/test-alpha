/**
 * Buildings for every isle. Foot at y 0, front towards +z, parts by name so that children can paint
 * them ('walls', 'roof', 'door', ...). FRONT gives the wall where a drive-in door belongs:
 *
 *   const b = kit.building('shop', hall(0xffe3c2, 0xff8d7c), { x, z, yaw });
 *   is.door({ id: 'shop', ...b.front, icon: 'hammer' });
 */
import { ExtrudeGeometry, Shape } from 'three';
import { PAL } from '../render/palette.ts';
import { Builder, type Model } from '../render/toy.ts';

export interface Building {
  model: Model;
  /** Footprint and height. */
  w: number;
  d: number;
  h: number;
  parts: readonly string[];
}

const GLASS = 0xbfe6f7;
const LIT = 0xffcf74;

/** A wall shape pulled `d` deep, with soft edges; its middle is at z 0. */
function solid(b: Builder, points: readonly (readonly [number, number])[], d: number, color: number, y = 0.1): void {
  const s = new Shape();
  points.forEach(([x, py], i) => (i ? s.lineTo(x, py) : s.moveTo(x, py)));
  s.closePath();
  const g = new ExtrudeGeometry(s, { depth: d - 0.2, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 1, curveSegments: 1 });
  g.translate(0, 0, -(d - 0.2) / 2);
  b.add(g, color, { at: [0, y, 0] });
}

/** A window with a cream frame that is warm in the evening. `side` -1 / 1 puts it on the left or right wall. */
function pane(b: Builder, x: number, y: number, z: number, w: number, h: number, side = 0, frame: number = PAL.cream): void {
  const rot: [number, number, number] = [0, side * (Math.PI / 2), 0];
  b.box(w + 0.2, h + 0.2, 0.14, 0.1, frame, { at: [x, y, z], rot });
  b.box(w, h, 0.2, 0.08, GLASS, { at: [x, y, z], rot, pat: 'glow', color2: LIT });
}

function porthole(b: Builder, x: number, y: number, z: number, r: number): void {
  b.tube(r + 0.1, r + 0.1, 0.12, PAL.cream, { at: [x, y, z], rot: [Math.PI / 2, 0, 0], seg: 16 });
  b.tube(r, r, 0.18, GLASS, { at: [x, y, z], rot: [Math.PI / 2, 0, 0], seg: 16, pat: 'glow', color2: LIT });
}

/** Two sloping slabs, thick and round, with a ridge. */
function gableRoof(b: Builder, w: number, h: number, g: number, d: number, color: number, thick = 0.28): void {
  const a = Math.atan2(g, w / 2), len = Math.hypot(g, w / 2) + 0.7;
  for (const k of [-1, 1]) b.box(len, thick, d + 0.9, 0.12, color, { at: [k * (w / 4 + 0.14), h + g / 2 + 0.22, 0], rot: [0, 0, -k * a] });
  b.pill(0.19, d + 0.55, color, { at: [0, h + g + 0.32, 0], rot: [Math.PI / 2, 0, 0], seg: 7 });
}

/** A workshop: a broad gabled hall with room for a drive-in door. */
export function hall(wall: number, roof: number, trim: number = PAL.sun): Building {
  const b = new Builder(), w = 5.2, h = 3.1, g = 1.5, d = 3.4, f = d / 2 + 0.03;
  b.part('walls');
  solid(b, [[-w / 2, 0], [w / 2, 0], [w / 2, h], [0, h + g], [-w / 2, h]], d, wall);
  b.part('base').box(w + 0.4, 0.34, d + 0.4, 0.14, PAL.cream, { at: [0, 0.1, 0] });
  b.part('roof');
  gableRoof(b, w, h, g, d, roof);
  b.box(0.6, 1.2, 0.6, 0.12, PAL.cream, { at: [-1.6, h + g * 0.9, -0.7] }).box(0.76, 0.2, 0.76, 0.08, roof, { at: [-1.6, h + g * 0.9 + 0.66, -0.7] });
  b.part('trim');
  porthole(b, 0, h + 0.62, f + 0.02, 0.32);
  for (const s of [-1, 1]) {
    pane(b, s * (w / 2 + 0.02), 1.5, 0, 1.1, 0.95, s);
    b.box(0.26, h, 0.26, 0.1, trim, { at: [s * (w / 2 - 0.02), h / 2 + 0.1, f - 0.05] });
  }
  return { model: b.build(), w, d, h: 4.6, parts: ['walls', 'roof', 'trim', 'base'] };
}

/** A big barn with a hipped roof, a hay loft and white crossed boards. */
export function barn(wall: number, roof: number): Building {
  const b = new Builder(), w = 6.4, d = 5, f = d / 2 + 0.05;
  b.part('walls');
  solid(b, [[-w / 2, 0], [w / 2, 0], [w / 2, 2.8], [w / 2 - 1.1, 4.5], [0, 5.5], [-w / 2 + 1.1, 4.5], [-w / 2, 2.8]], d, wall);
  b.part('base').box(w + 0.35, 0.4, d + 0.35, 0.15, PAL.stone, { at: [0, 0.12, 0] });
  b.part('roof');
  for (const k of [-1, 1]) {
    b.box(2.35, 0.28, d + 0.9, 0.12, roof, { at: [k * (w / 2 - 0.42), 3.72, 0], rot: [0, 0, -k * 0.996] });
    b.box(2.6, 0.28, d + 0.9, 0.12, roof, { at: [k * 1.05, 5.22, 0], rot: [0, 0, -k * 0.444] });
  }
  b.pill(0.2, d + 0.5, roof, { at: [0, 5.86, 0], rot: [Math.PI / 2, 0, 0], seg: 7 });
  b.part('trim');
  b.box(1.5, 1.5, 0.16, 0.08, PAL.cream, { at: [0, 4.0, f] }).box(1.2, 1.2, 0.2, 0.06, 0x9b6f63, { at: [0, 4.0, f + 0.01], pat: 'glow', color2: 0xe59a50 });
  b.ball(0.5, 0xf3d684, { at: [-0.2, 3.62, f + 0.06], scale: [1.1, 0.55, 0.5], seg: 9 });
  for (const s of [-1, 1]) {
    b.box(0.24, 2.9, 0.2, 0.08, PAL.cream, { at: [s * (w / 2 - 0.1), 1.5, f - 0.05] });
    pane(b, s * (w / 2 + 0.02), 1.6, 0.9, 0.8, 0.8, s);
    pane(b, s * (w / 2 + 0.02), 1.6, -0.9, 0.8, 0.8, s);
  }
  return { model: b.build(), w, d, h: 5.6, parts: ['walls', 'roof', 'trim'] };
}

/** A round tower with a pointed roof and a flag. */
export function tower(wall: number, roof: number, flag: number, tall = 5.4): Building {
  const b = new Builder(), r = 1.95;
  b.part('walls').lathe([[r + 0.12, 0], [r, 0.5], [r - 0.18, tall * 0.55], [r - 0.12, tall], [0, tall]], wall, { seg: 22 });
  b.part('base').tube(r + 0.22, r + 0.3, 0.42, PAL.cream, { at: [0, 0.16, 0], seg: 22 });
  b.part('band').tube(r + 0.14, r + 0.02, 0.4, PAL.cream, { at: [0, tall - 0.05, 0], seg: 22 });
  b.part('roof').lathe([[r + 0.5, tall + 0.08], [r + 0.42, tall + 0.3], [r * 0.62, tall + 1.35], [0.3, tall + 2.5], [0, tall + 2.75]], roof, { seg: 22 });
  b.part('trim').tube(0.05, 0.05, 1.1, PAL.woodDark, { at: [0, tall + 3.1, 0], seg: 6 }).ball(0.13, PAL.sun, { at: [0, tall + 3.68, 0], seg: 8 });
  b.box(0.8, 0.44, 0.06, 0.02, flag, { at: [0.42, tall + 3.36, 0] });
  for (const [a, y] of [[0.5, tall * 0.74], [-0.5, tall * 0.74], [1.35, tall * 0.42], [-1.35, tall * 0.42]] as const) {
    const x = Math.sin(a) * (r - 0.1), z = Math.cos(a) * (r - 0.1);
    b.ball(0.42, PAL.cream, { at: [x, y, z], rot: [0, a, 0], scale: [0.9, 1.3, 0.35], seg: 12, rings: 8 });
    b.ball(0.32, GLASS, { at: [x * 1.04, y, z * 1.04], rot: [0, a, 0], scale: [0.9, 1.3, 0.35], seg: 12, rings: 8, pat: 'glow', color2: LIT });
  }
  return { model: b.build(), w: r * 2, d: r * 2, h: tall + 2.4, parts: ['walls', 'roof', 'band', 'trim'] };
}

/** A house of the city: 2 to 4 floors, `top` 0 a pointed gable, 1 a stepped gable, 2 a roof garden, 3 a round top. */
export function townhouse(wall: number, roof: number, floors: number, top: number, shop: number | null = null): Building {
  const b = new Builder(), w = 3.5, d = 3, step = 1.45, h = 0.3 + floors * step, f = d / 2 + 0.03;
  b.part('walls');
  if (top === 0) solid(b, [[-w / 2, 0], [w / 2, 0], [w / 2, h], [0, h + 1.3], [-w / 2, h]], d, wall);
  else if (top === 1) solid(b, [[-w / 2, 0], [w / 2, 0], [w / 2, h], [w / 3, h], [w / 3, h + 0.5], [w / 6, h + 0.5], [w / 6, h + 1], [-w / 6, h + 1], [-w / 6, h + 0.5], [-w / 3, h + 0.5], [-w / 3, h], [-w / 2, h]], d, wall);
  else if (top === 3) solid(b, [[-w / 2, 0], [w / 2, 0], ...Array.from({ length: 9 }, (_, i) => [Math.cos((i / 8) * Math.PI) * (w / 2), h + Math.sin((i / 8) * Math.PI) * 1.05] as const)], d, wall);
  else solid(b, [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]], d, wall);
  b.part('base').box(w + 0.3, 0.32, d + 0.3, 0.12, PAL.cream, { at: [0, 0.1, 0] });
  b.part('roof');
  if (top === 0) gableRoof(b, w, h, 1.3, d, roof, 0.24);
  else if (top === 1) for (const [x, y] of [[0, 1.12], [-w / 4, 0.62], [w / 4, 0.62], [-w * 0.42, 0.12], [w * 0.42, 0.12]] as const) b.box(w / 3 + (y > 1 ? 0.2 : -0.1), 0.2, d + 0.3, 0.08, roof, { at: [x, h + y + 0.08, 0] });
  else if (top === 3) for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * Math.PI; b.box(1.02, 0.22, d + 0.5, 0.09, roof, { at: [Math.cos(a) * (w / 2 + 0.08), h + Math.sin(a) * 1.18 + 0.1, 0], rot: [0, 0, Math.atan2(Math.cos(a) * 1.18, -Math.sin(a) * (w / 2))] }); }
  else {
    b.box(w + 0.35, 0.3, d + 0.35, 0.12, roof, { at: [0, h + 0.15, 0] });
    for (const [x, z, r, c] of [[-1, -0.5, 0.55, 0x7fcf7a], [0.2, -0.7, 0.45, 0x9ce08f], [1.1, -0.2, 0.55, 0x74cb82]] as const) b.ball(r, c, { at: [x, h + 0.5, z], seg: 9, rings: 6 });
    for (let i = 0; i < 5; i++) b.ball(0.15, [PAL.pink, PAL.sun, PAL.white, PAL.lilac, PAL.coral][i]!, { at: [-1.3 + i * 0.65, h + 0.42, 0.9], seg: 6, rings: 4 });
  }
  b.part('windows');
  for (let i = shop === null ? 0 : 1; i < floors; i++) for (const x of [-0.85, 0.85]) {
    if (i === 0 && x > 0) continue;
    pane(b, x, 1.0 + i * step, f, 0.72, 0.8);
    if (i > 0) b.box(0.98, 0.16, 0.26, 0.06, i % 2 ? PAL.mint : PAL.pink, { at: [x, 0.5 + i * step, f + 0.12] });
  }
  if (top !== 2) porthole(b, 0, h + 0.42, f, 0.22);
  for (const s of [-1, 1]) for (let i = 0; i < floors; i++) pane(b, s * (w / 2 + 0.02), 1.0 + i * step, 0, 0.8, 0.72, s);
  b.part('door');
  if (shop === null) b.box(0.94, 1.36, 0.16, 0.3, PAL.cream, { at: [0.85, 0.9, f + 0.03] }).box(0.72, 1.18, 0.2, 0.24, roof, { at: [0.85, 0.86, f + 0.06] }).ball(0.06, PAL.sun, { at: [1.08, 0.86, f + 0.18], seg: 7 });
  else {
    pane(b, -0.55, 0.95, f, 1.7, 0.95);
    b.box(0.72, 1.2, 0.2, 0.2, shop, { at: [1.12, 0.86, f + 0.04] });
    for (let i = 0; i < 7; i++) b.box(0.47, 0.13, 0.95, 0.05, i % 2 ? PAL.cream : shop, { at: [-1.41 + i * 0.47, 1.75, f + 0.4], rot: [0.45, 0, 0] });
  }
  return { model: b.build(), w, d, h: h + 0.9, parts: ['walls', 'roof', 'door', 'windows'] };
}

/** A log cabin under a thick pillow of snow. */
export function cabin(wall: number, door: number, snow: number = 0xf6f8ff): Building {
  const b = new Builder(), w = 4.4, h = 2.4, g = 1.5, d = 3.4, f = d / 2 + 0.05;
  b.part('walls');
  solid(b, [[-w / 2, 0], [w / 2, 0], [w / 2, h], [0, h + g], [-w / 2, h]], d, wall);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    b.pill(0.14, d + 0.1, wall, { at: [s * (w / 2 + 0.06), 0.45 + i * 0.52, 0], rot: [Math.PI / 2, 0, 0], seg: 7 });
    b.tube(0.2, 0.2, 0.12, 0xf0cfa6, { at: [s * (w / 2 + 0.02), 0.45 + i * 0.52, f + 0.04], rot: [Math.PI / 2, 0, 0], seg: 10 });
  }
  b.part('roof');
  gableRoof(b, w, h, g, d, snow, 0.46);
  for (let i = 0; i < 6; i++) b.ball(0.24 + (i % 3) * 0.05, snow, { at: [(i % 2 ? 1 : -1) * (w / 2 + 0.5), h - 0.18, -1.5 + i * 0.62], scale: [1, 0.8, 1.3], seg: 8, rings: 5 });
  b.box(0.66, 1.5, 0.66, 0.12, 0xd9a99a, { at: [1.2, h + g * 0.8, -0.5] }).ball(0.42, snow, { at: [1.2, h + g * 0.8 + 0.8, -0.5], scale: [1, 0.5, 1], seg: 9 });
  b.part('door').box(0.95, 1.5, 0.16, 0.36, PAL.cream, { at: [0, 0.92, f] }).box(0.74, 1.32, 0.2, 0.3, door, { at: [0, 0.88, f + 0.03] }).ball(0.06, PAL.sun, { at: [0.24, 0.88, f + 0.15], seg: 7 });
  b.part('windows');
  for (const s of [-1, 1]) { pane(b, s * 1.4, 1.25, f, 0.74, 0.74); b.ball(0.5, snow, { at: [s * 1.4, 0.78, f + 0.14], scale: [1, 0.3, 0.5], seg: 8, rings: 5 }); pane(b, s * (w / 2 + 0.14), 1.4, 0, 0.9, 0.7, s); }
  porthole(b, 0, h + 0.5, f, 0.26);
  return { model: b.build(), w, d, h: 3.9, parts: ['walls', 'door', 'roof'] };
}

/** A little stall with a striped roof: ice cream, cocoa, flowers. */
export function stall(body: number, stripe: number, sign: 'cone' | 'cup' | 'flower' = 'cone'): Building {
  const b = new Builder(), w = 2.8, d = 1.9;
  b.part('walls').box(w, 1.15, d, 0.18, body, { at: [0, 0.6, 0] }).box(w + 0.3, 0.18, d + 0.3, 0.08, PAL.cream, { at: [0, 1.22, 0] });
  b.part('posts');
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.tube(0.07, 0.07, 1.4, PAL.cream, { at: [x * (w / 2 - 0.12), 1.9, z * (d / 2 - 0.12)], seg: 7 });
  b.part('roof');
  for (let i = 0; i < 8; i++) {
    const x = -w / 2 - 0.02 + (i + 0.5) * ((w + 0.04) / 8), c = i % 2 ? PAL.cream : stripe;
    b.box((w + 0.04) / 8 + 0.01, 0.14, d / 2 + 0.55, 0.05, c, { at: [x, 2.72, d / 4 + 0.12], rot: [0.34, 0, 0] }).box((w + 0.04) / 8 + 0.01, 0.14, d / 2 + 0.55, 0.05, c, { at: [x, 2.72, -d / 4 - 0.12], rot: [-0.34, 0, 0] });
    b.ball((w + 0.04) / 16, c, { at: [x, 2.5, d / 2 + 0.4], scale: [1, 0.9, 0.4], seg: 8, rings: 5 });
  }
  b.part('sign');
  if (sign === 'cone') b.cone(0.3, 0.8, 0xf0c078, { at: [0, 3.2, 0], rot: [Math.PI, 0, 0], seg: 10 }).ball(0.36, PAL.pink, { at: [0, 3.72, 0], seg: 12 }).ball(0.3, PAL.cream, { at: [0, 4.12, 0], seg: 12 }).ball(0.12, PAL.coral, { at: [0, 4.44, 0], seg: 8 });
  else if (sign === 'cup') b.tube(0.42, 0.34, 0.66, PAL.coral, { at: [0, 3.35, 0], seg: 14 }).tube(0.36, 0.36, 0.06, 0x9b6f63, { at: [0, 3.68, 0], seg: 14 }).ring(0.2, 0.07, PAL.coral, { at: [0.5, 3.38, 0], seg: 12 }).ball(0.16, PAL.white, { at: [0.1, 3.76, 0.05], seg: 8 }).ball(0.13, PAL.pink, { at: [-0.14, 3.75, -0.04], seg: 8 });
  else { for (let i = 0; i < 6; i++) b.ball(0.22, PAL.pink, { at: [Math.cos(i * 1.047) * 0.3, 3.5 + Math.sin(i * 1.047) * 0.3, 0], scale: [1, 1, 0.6], seg: 8 }); b.ball(0.2, PAL.sun, { at: [0, 3.5, 0.1], seg: 8 }).tube(0.05, 0.05, 0.6, PAL.leafDark, { at: [0, 2.98, 0], seg: 5 }); }
  return { model: b.build(), w, d, h: 2.9, parts: ['walls', 'roof', 'posts'] };
}

/** One round pavilion with a floor to dance on. The deck is flat enough to drive over. */
export function bandstand(roof: number, trim: number): Building {
  const b = new Builder(), r = 3.1;
  b.part('floor').tube(r, r + 0.15, 0.14, 0xeac596, { at: [0, 0.06, 0], seg: 24 }).tube(r - 0.5, r - 0.5, 0.16, PAL.cream, { at: [0, 0.065, 0], seg: 24 }).tube(r - 1.1, r - 1.1, 0.18, 0xeac596, { at: [0, 0.07, 0], seg: 24 });
  b.part('posts');
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; b.tube(0.1, 0.13, 3.1, PAL.cream, { at: [Math.cos(a) * (r - 0.15), 1.6, Math.sin(a) * (r - 0.15)], seg: 8 }).ball(0.2, 0xfff1cf, { at: [Math.cos(a) * (r + 0.05), 2.75, Math.sin(a) * (r + 0.05)], seg: 8, pat: 'glow', color2: LIT }); }
  b.part('roof').lathe([[r + 0.45, 3.1], [r + 0.35, 3.35], [r * 0.6, 4.1], [0.5, 4.75], [0, 4.85]], roof, { seg: 18 });
  b.part('trim').tube(r + 0.42, r + 0.42, 0.2, trim, { at: [0, 3.12, 0], seg: 18 }).ball(0.26, trim, { at: [0, 5.0, 0], seg: 10 });
  return { model: b.build(), w: r * 2, d: r * 2, h: 4.4, parts: ['roof', 'trim', 'floor'] };
}

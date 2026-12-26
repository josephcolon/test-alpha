/** A small project, kept short on purpose: this is what a new one looks like. A cake for a friend: dip, ice, beads of sugar, candles, a wish. */
import { Group, type Object3D, type Mesh, type MeshStandardMaterial } from 'three';
import { PAL } from '../../render/palette.ts';
import { Builder } from '../../render/toy.ts';
import { addIcon } from '../../ui/icons.ts';
import { HUES, drop, hexOf, model } from '../items.ts';
import { dip, fit, ice, row, string, test } from '../steps/index.ts';
import type { ProjectDef, Shot, V3 } from '../types.ts';

addIcon(
  'cake',
  '<path d="M10 34h44v18a5 5 0 0 1-5 5H15a5 5 0 0 1-5-5z" fill="#ffd9a8"/><path d="M10 38c0-12 44-12 44 0-4 8-9 0-14 4-5 5-9-2-15 1-7 4-12 2-15-5z" fill="#ff9fc4"/><path d="M32 26V13" stroke="#7cc8ee" stroke-width="6" stroke-linecap="round"/><circle cx="32" cy="8" r="4" fill="#ffc94d"/>',
);
addIcon(
  'bn:icing',
  '<path d="M12 10h40L34 50h-4z" fill="#ff9fc4"/><path d="M14 10h36l-3 8H17z" fill="#fff6e4"/><path d="M28 46h8l-2 10h-4z" fill="#b9b3cc"/>',
);
addIcon(
  'bn:beads',
  '<g><circle cx="12" cy="24" r="8" fill="#ff8a7a"/><circle cx="24" cy="38" r="8" fill="#ffc94d"/><circle cx="41" cy="38" r="8" fill="#7cc8ee"/><circle cx="52" cy="24" r="8" fill="#8fdcb4"/></g>',
);
addIcon(
  'bn:candle',
  '<rect x="24" y="26" width="16" height="32" rx="5" fill="#7cc8ee"/><path d="M32 5c6 7 7 10 7 13a7 7 0 0 1-14 0c0-3 1-6 7-13z" fill="#ffc94d"/>',
);
const TOP = 1.42,
  R = 0.62,
  around = (t: number, r: number, y: number): V3 => [Math.sin(t) * r, y, Math.cos(t) * r];

const CANDLES = [PAL.sky, PAL.pink, PAL.sun, PAL.mint, PAL.lilac, PAL.coral];
/** The finished cake again, on a small table for beside the door. One mesh. */
function showCake(c: Record<string, unknown>): Object3D {
  const cream = typeof c.cream === 'number' ? c.cream : 0xffffff,
    beads = Array.isArray(c.beads) ? c.beads.filter((b): b is string => typeof b === 'string').slice(0, 12) : [],
    candles = Math.min(6, Math.max(0, Math.floor(Number(c.candles) || 0))),
    b = new Builder(),
    y = 0.78;
  b.tube(0.66, 0.66, 0.1, PAL.cream, { at: [0, y - 0.05, 0], seg: 18 });
  b.tube(0.1, 0.16, y - 0.1, PAL.wood, { at: [0, (y - 0.1) / 2, 0], seg: 8 });
  b.tube(0.3, 0.36, 0.08, PAL.wood, { at: [0, 0.04, 0], seg: 12 });
  b.tube(0.44, 0.44, 0.34, 0xf6cf98, { at: [0, y + 0.17, 0], seg: 18 });
  b.tube(0.47, 0.47, 0.14, cream, { at: [0, y + 0.37, 0], seg: 18 });
  for (let i = 0; i < 9; i++) b.ball(0.07, i % 2 ? PAL.pink : PAL.cream, { at: around((i / 9) * 6.28, 0.4, y + 0.45), seg: 6 });
  beads.forEach((id, i) => b.ball(0.055, hexOf(id.slice(4)), { at: around((i / beads.length) * 6.28, 0.46, y + 0.2), seg: 6 }));
  for (let i = 0; i < candles; i++) {
    const [x, , z] = around((i / candles) * 6.28 + 0.4, candles > 1 ? 0.22 : 0, 0);
    b.tube(0.035, 0.035, 0.22, CANDLES[i]!, { at: [x, y + 0.54, z], seg: 6 });
    b.ball(0.045, 0xffe9a8, { at: [x, y + 0.7, z], scale: [0.8, 1.4, 0.8], seg: 6, pat: 'glow', color2: 0xffd98a });
  }
  const m = b.mesh(undefined, false);
  m.geometry.scale(1.3, 1.3, 1.3);
  return m;
}

export const cake: ProjectDef = {
  id: 'cake',
  who: 'unicorn',
  room: 'kitchen',
  show: showCake,
  build(b) {
    const plate = new Group(),
      candles = 1 + b.level,
      shot: Shot = { at: [0, 1.3, 0], yaw: 0, pitch: 0.36, w: 2.6, h: 1.4 };
    b.table.add(plate);
    plate.add(
      new Builder()
        .lathe(
          [
            [0.95, 0.94],
            [1.0, 1.0],
            [0.96, 1.01],
            [0, 0.98],
          ],
          PAL.sky,
          { seg: 36 },
        )
        .tube(R, R, 0.42, 0xf6cf98, { at: [0, 1.2, 0], seg: 36 })
        .tube(R + 0.005, R + 0.005, 0.05, PAL.coral, { at: [0, 1.2, 0], seg: 36 })
        .mesh(),
    );
    const top: Mesh = new Builder()
      .lathe(
        [
          [R, -0.17],
          [R + 0.05, -0.14],
          [R + 0.05, 0.0],
          [R - 0.02, 0.06],
          [0, 0.06],
        ],
        0xffffff,
        { seg: 36 },
      )
      .mesh();
    top.position.y = TOP;
    top.scale.setScalar(0.001);
    top.material = (top.material as MeshStandardMaterial).clone();
    (top.material as MeshStandardMaterial).userData.own = true;
    plate.add(top);
    let cream = 0xffffff;
    const dots = row(
      new Builder()
        .ball(0.085, 0xffffff, { seg: 10 })
        .cone(0.05, 0.09, 0xffffff, { at: [0, 0.075, 0], seg: 8 })
        .build().geometry,
      26,
      (t, _i, o) => o.position.set(...around((t - 0.5) * 6.0, R - 0.05, TOP + 0.08)),
      (i) => (i % 2 ? PAL.pink : PAL.cream),
    );
    plate.add(dots.mesh);
    const lit = new Map<string, Mesh>();
    let glow = 0;
    return {
      steps: [
        dip(b, {
          id: 'glaze',
          icon: 'cake',
          shot,
          on: plate,
          at: [0, TOP, 0],
          items: () => b.varyHues('glaze', HUES, 5).map((h) => drop(h)),
          rise: (i, k) => {
            cream = hexOf(i.slice(4));
            (top.material as MeshStandardMaterial).color.setHex(cream);
            top.scale.set(1, 0.2 + k * 0.8, 1).multiplyScalar(Math.max(0.001, k));
          },
        }),
        ice(b, {
          id: 'ice',
          icon: 'bn:icing',
          shot,
          on: plate,
          path: (t, o) => o.set(...around((t - 0.5) * 6.0, R - 0.05, TOP + 0.12)),
          out: [0, 1, 0.2],
          cover: (a, z) => dots.cover(a, z),
          update: (dt) => dots.update(dt),
          end: (now) => {
            if (now) dots.now();
          },
        }),
        string(b, {
          id: 'beads',
          icon: 'bn:beads',
          shot,
          on: plate,
          slots: 5 + b.level,
          slot: (i) => {
            const a = (i / (4 + b.level) - 0.5) * 2.3;
            return [Math.sin(a) * (R + 0.07), 1.14 - Math.cos((a / 1.15) * 1.57) * 0.07, Math.cos(a) * (R + 0.07)];
          },
          open: (h) => [h ? 0.9 : -0.9, 1.3, 0.3],
          items: () =>
            b
              .varyHues('bead', HUES, 6)
              .map((h) => ({ ...drop(h), obj: () => new Builder().ball(0.42, hexOf(h), { seg: 16 }).mesh() })),
          bead: (i) => new Builder().ball(0.07, hexOf(i.slice(4)), { seg: 10 }).mesh(),
          stand: [0, 0, 0],
          arrive: 0.17,
        }),
        fit(b, {
          id: 'candles',
          icon: 'bn:candle',
          shot,
          once: true,
          items: () =>
            Array.from({ length: candles }, (_, i) =>
              model('c' + i, 0.24, [0, 0.12, 0], (k) =>
                k
                  .tube(0.05, 0.05, 0.24, [PAL.sky, PAL.pink, PAL.sun, PAL.mint, PAL.lilac, PAL.coral][i]!, {
                    at: [0, 0.12, 0],
                    seg: 12,
                  })
                  .ball(0.045, 0xffe9a8, {
                    at: [0, 0.29, 0],
                    scale: [0.8, 1.3, 0.8],
                    seg: 10,
                    pat: 'glow',
                    color2: 0xffd98a,
                  }),
              ),
            ),
          places: () =>
            Array.from({ length: candles }, (_, i) => ({
              id: 'p' + i,
              on: plate,
              at: around((i / candles) * 6.28 + 0.4, candles > 1 ? 0.33 : 0, TOP + 0.18),
              r: 0.16,
            })),
          put: (p, id) => {
            const i = Number(id.slice(1)),
              m = new Builder()
                .tube(0.05, 0.05, 0.24, [PAL.sky, PAL.pink, PAL.sun, PAL.mint, PAL.lilac, PAL.coral][i]!, { seg: 12 })
                .ball(0.045, 0xffe9a8, {
                  at: [0, 0.17, 0],
                  scale: [0.8, 1.3, 0.8],
                  seg: 10,
                  pat: 'glow',
                  color2: 0xffd98a,
                })
                .mesh();
            m.position.set(p.at[0], p.at[1], p.at[2]);
            plate.add(m);
            lit.set(p.id, m);
          },
        }),
        test(b, {
          id: 'wish',
          icon: 'sparkle',
          shot,
          lever: { on: plate, at: [0, TOP + 0.1, 0], r: 0.5, show: () => {} },
          start: () => b.sfx('tada'),
          run: (t, _dt, push) => {
            glow = Math.min(1, t);
            plate.rotation.y = t * 0.4;
            for (const m of lit.values())
              m.scale.y = 1 + Math.sin(t * 6 + m.position.x * 9) * (0.05 + push * 0.12) * glow;
          },
        }),
      ],
      result: () => ({ cream, beads: b.store['beads:beads'], candles }),
    };
  },
};

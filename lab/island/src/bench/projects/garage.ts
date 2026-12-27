/** Truck garage: the child's own truck on a lift. Each visit is another job, drawn from the seed and the quiet level. */
import { BufferAttribute, BufferGeometry, Group, Mesh, Vector3 } from 'three';
import { Spring, clamp, easeInOut, lerp } from '../../core/math.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, type PatternId } from '../../render/toy.ts';
import { addIcon } from '../../ui/icons.ts';
import type { Bench } from '../bench.ts';
import { HUE_IDS, hexOf, model, pot, tile } from '../items.ts';
import { toPicture } from '../looks/coat.ts';
import { TruckDress, readTruck } from '../looks/truck.ts';
import { GADGETS, WHEELS, gadgetOf, wheelOf, type GadgetSlot } from '../looks/truckparts.ts';
import { coil, prism, tubeThrough } from '../shapes.ts';
import {
  bolt,
  fit,
  hammer,
  nutMesh,
  paint,
  pump,
  row,
  sand,
  saw,
  screw,
  screwMesh,
  test,
  weld,
  type NutSpec,
  type SprayTarget,
} from '../steps/index.ts';
import type { Project, ProjectDef, Shot, StepDef, V3 } from '../types.ts';

addIcon(
  'bn:wrench',
  '<path d="M14 50 36 28" stroke="#ff8a7a" stroke-width="11" stroke-linecap="round"/><path d="M52 14a13 13 0 1 1-10-5l-5 9 6 6z" fill="#ff8a7a"/>',
);
addIcon(
  'bn:wheel',
  '<circle cx="32" cy="32" r="25" fill="#5b5470"/><circle cx="32" cy="32" r="14" fill="#fff6e4"/><circle cx="32" cy="32" r="6" fill="#ffc94d"/>',
);
addIcon(
  'bn:pump',
  '<path d="M32 10v26" stroke="#b9b3cc" stroke-width="6"/><path d="M16 10h32" stroke="#ff8a7a" stroke-width="9" stroke-linecap="round"/><rect x="22" y="28" width="20" height="28" rx="7" fill="#7cc8ee"/><path d="M12 57h40" stroke="#5b5470" stroke-width="7" stroke-linecap="round"/>',
);
addIcon(
  'bn:screw',
  '<path d="M48 8 30 26" stroke="#ffc94d" stroke-width="15" stroke-linecap="round"/><path d="M28 28 12 52" stroke="#b9b3cc" stroke-width="7" stroke-linecap="round"/>',
);
addIcon(
  'bn:gear',
  '<g fill="#b99aee"><circle cx="32" cy="32" r="18"/><g stroke="#b99aee" stroke-width="10" stroke-linecap="round"><path d="M32 9v46M9 32h46M16 16l32 32M48 16 16 48"/></g></g><circle cx="32" cy="32" r="8" fill="#fff6e4"/>',
);
addIcon(
  'bn:sponge',
  '<rect x="8" y="22" width="48" height="30" rx="12" fill="#ffc94d"/><g fill="#e8a93a"><circle cx="22" cy="34" r="4"/><circle cx="38" cy="40" r="4"/><circle cx="44" cy="31" r="3"/></g><circle cx="20" cy="13" r="7" fill="#bfe8fb"/><circle cx="38" cy="10" r="5" fill="#bfe8fb"/>',
);
addIcon(
  'bn:saw',
  '<path d="M4 26h40l-4 16H8l-3-6 4-3-4-4z" fill="#c9cfdf"/><rect x="40" y="18" width="20" height="30" rx="9" fill="#ff8a7a"/>',
);
addIcon(
  'bn:block',
  '<rect x="8" y="16" width="48" height="24" rx="9" fill="#8fdcb4"/><rect x="6" y="38" width="52" height="10" rx="4" fill="#d6a878"/>',
);
addIcon(
  'bn:torch',
  '<path d="M44 44 26 26" stroke="#7cc8ee" stroke-width="13" stroke-linecap="round"/><path d="M20 20 8 8l2 16zM20 20 24 6z" fill="#ffc94d" stroke="#ffc94d" stroke-width="5" stroke-linejoin="round"/>',
);
addIcon(
  'bn:horn',
  '<path d="M10 27h16l22-13v36L26 37H10z" fill="#ffc94d" stroke="#ffc94d" stroke-width="5" stroke-linejoin="round"/>',
);
addIcon(
  'bn:spray',
  '<rect x="26" y="24" width="24" height="34" rx="8" fill="#7cc8ee"/><rect x="31" y="13" width="14" height="10" rx="4" fill="#ff8a7a"/><g fill="#ff8dbd"><circle cx="16" cy="14" r="4"/><circle cx="8" cy="22" r="4"/><circle cx="18" cy="24" r="3.500"/></g>',
);
addIcon(
  'bn:go',
  '<circle cx="32" cy="32" r="25" fill="#7fcf7a"/><path d="M26 20v24l19-12z" fill="#fffaf0" stroke="#fffaf0" stroke-width="4" stroke-linejoin="round"/>',
);

/** How high the lift holds the truck, and the way from the side. */
const LIFT = 0.5,
  SIDE = Math.PI / 2,
  AXLE = [0.86, -0.86] as const,
  PIVOT: V3 = [0, 0.68, 1.28];
const MODULES = ['wash', 'dent', 'seam', 'engine', 'wheels', 'pump', 'plank', 'gadget', 'paint'] as const;
type ModuleId = (typeof MODULES)[number];
const COST: Record<ModuleId, number> = {
  wash: 1,
  dent: 1,
  seam: 1,
  engine: 2,
  wheels: 3,
  pump: 1,
  plank: 2,
  gadget: 1,
  paint: 1,
};
const v = new Vector3(),
  v2 = new Vector3();

/** The plan of this visit: one big job, something of the child's own making, and small ones until the level is full. */
export function planJobs(b: Pick<Bench, 'vary' | 'order' | 'used' | 'store' | 'level'>): ModuleId[] {
  const kept = b.store['~plan'] as ModuleId[] | undefined;
  if (Array.isArray(kept) && kept.length && kept.every((j) => MODULES.includes(j))) return kept;
  const room = [5, 5, 5, 6, 6][b.level - 1] ?? 5;
  const jobs = new Set<ModuleId>(b.vary('big', ['wheels', 'engine', 'plank'] as const));
  // A sawn plank becomes a roof rack, so a roof thing would take it off again.
  jobs.add(jobs.has('plank') ? 'paint' : b.vary('make', ['paint', 'gadget'] as const)[0]!);
  const full = (): number => [...jobs].reduce((n, j) => n + COST[j], 0);
  const small = ['paint', 'dent', 'pump', 'gadget', 'wash', 'seam', 'engine'] as const;
  for (const j of b.order('more', small)) {
    if (jobs.has(j) || full() + COST[j] > room) continue;
    if (j === 'gadget' && jobs.has('plank')) continue;
    if (j === 'pump' && jobs.has('wheels') && b.level < 4) continue;
    jobs.add(j);
  }
  b.used(
    'more',
    small.filter((j) => jobs.has(j)),
    small.length,
  );
  const plan = MODULES.filter((m) => jobs.has(m));
  b.store['~plan'] = plan;
  return plan;
}

export const garage: ProjectDef = {
  id: 'truck-garage',
  who: 'truck',
  room: 'garage',
  kind: 'truck',
  wears: 'truck',
  build(b: Bench): Project {
    const rig = b.host.rig('truck'),
      look = readTruck(b.host.look('truck')),
      dress = new TruckDress(rig, look, true),
      L = b.level,
      two = b.players === 2;
    // ---- The lift, and the truck on it ----
    const lift = new Group(),
      legs = new Builder().box(0.9, 0.09, 2.3, 0.04, 0xb8adcf, { at: [0, 0.045, 0] }).mesh();
    b.table.add(lift, legs);
    lift.add(
      new Builder()
        .box(0.7, 0.1, 1.05, 0.05, PAL.sky, { at: [0, 0.36, 0] })
        .box(0.8, 0.07, 0.22, 0.03, PAL.cream, { at: [0, 0.42, 0.4] })
        .box(0.8, 0.07, 0.22, 0.03, PAL.cream, { at: [0, 0.42, -0.4] })
        .tube(0.17, 0.17, 0.95, 0xd3d8e6, { at: [0, -0.1, 0.25], seg: 14 })
        .tube(0.17, 0.17, 0.95, 0xd3d8e6, { at: [0, -0.1, -0.25], seg: 14 })
        .mesh(),
      rig.root,
    );
    rig.root.updateMatrixWorld(true);
    const hubs = new Builder();
    for (const z of AXLE)
      hubs
        .tube(0.2, 0.2, 0.1, 0xc9bfd6, { at: [0.6, 0.47, z], rot: [0, 0, SIDE], seg: 18 })
        .tube(0.08, 0.08, 0.3, 0xe9e6f3, { at: [0.72, 0.47, z], rot: [0, 0, SIDE], seg: 12 });
    rig.root.add(hubs.mesh());
    /** Raise or lower: 0 on the floor, 1 up. */
    const raise = (k: number): void => {
      lift.position.y = LIFT * k;
    };
    let spin = 0,
      spun = 0,
      shake = 0,
      run = 0;
    const bounce = [new Spring(0, 190, 10), new Spring(0, 190, 10)],
      sit = new Spring(0, 120, 9),
      leap = new Spring(0, 90, 8);

    // ---- The cab tips forward over its front edge ----
    const pivot = new Group(),
      cab = new Group();
    pivot.position.set(...PIVOT);
    cab.position.set(-PIVOT[0], -PIVOT[1], -PIVOT[2]);
    pivot.add(cab);
    rig.body.add(pivot);
    const skin = rig.skins.find((s) => s.id === 'cab');
    if (skin) {
      const g = skin.model.geometry,
        I = g.getIndex()!,
        up: number[] = [],
        low: number[] = [],
        own = ['cab', 'trim'].map((n) => skin.model.parts[n]).filter((p) => !!p);
      for (let i = 0; i < I.count; i += 3) {
        const a = I.getX(i);
        (own.some((p) => a >= p.start && a < p.start + p.count) ? up : low).push(a, I.getX(i + 1), I.getX(i + 2));
      }
      if (up.length) {
        const h = new BufferGeometry();
        for (const [n, a] of Object.entries(g.attributes)) h.setAttribute(n, a);
        h.setIndex(new BufferAttribute(new Uint16Array(up), 1));
        h.computeBoundingSphere();
        g.setIndex(new BufferAttribute(new Uint16Array(low), 1));
        const m = new Mesh(h, skin.mesh.material);
        m.receiveShadow = true;
        cab.add(m);
        if (rig.parts.eyes) cab.add(rig.parts.eyes);
      }
    }
    dress.roofParent(cab);
    const tilt = new Spring(0, 60, 11);
    let open = 0;

    // ---- What the engine is made of ----
    const engine = new Group();
    rig.body.add(engine);
    engine.add(
      new Builder()
        .box(0.94, 0.5, 0.98, 0.12, 0xa9a0c2, { at: [0, 0.94, 0.62], seg: 2 })
        .box(0.7, 0.14, 0.8, 0.06, 0xc8c0db, { at: [0, 1.22, 0.62], seg: 2 })
        .tube(0.05, 0.05, 0.9, 0x7d7599, { at: [0.38, 1.2, 0.62], rot: [SIDE, 0, 0], seg: 8 })
        .mesh(),
    );
    const PARTS: Record<string, { at: V3; size: number; build(k: Builder): void }> = {
      fan: {
        at: [0.56, 0.98, 0.98],
        size: 0.24,
        build: (k) => {
          for (let i = 0; i < 5; i++) {
            const a = (i / 5) * 6.2832;
            k.ball(0.11, PAL.sky, {
              at: [0.03, Math.cos(a) * 0.12, Math.sin(a) * 0.12],
              rot: [a, 0, 0.35],
              scale: [0.24, 1, 0.62],
              seg: 10,
            });
          }
          k.ball(0.06, PAL.cream, { at: [0.05, 0, 0], seg: 10 });
        },
      },
      gear: {
        at: [0.55, 0.96, 0.5],
        size: 0.26,
        build: (k) => {
          k.add(prism(0.23, 0.08, 0.1, 8, 9, 0.2), PAL.sun, { rot: [0, SIDE, 0] }).ring(0.1, 0.025, PAL.orange, {
            rot: [0, SIDE, 0],
            at: [0.05, 0, 0],
            seg: 14,
          });
        },
      },
      piston: {
        at: [0.14, 1.42, 0.84],
        size: 0.27,
        build: (k) => {
          k.tube(0.13, 0.13, 0.2, PAL.coral, { at: [0, 0.09, 0], seg: 18 })
            .tube(0.05, 0.05, 0.3, 0xe9edf6, { at: [0, -0.08, 0], seg: 10 })
            .tube(0.135, 0.135, 0.04, PAL.cream, { at: [0, 0.12, 0], seg: 18 });
        },
      },
      spring: {
        at: [0.16, 1.3, 0.24],
        size: 0.28,
        build: (k) => {
          k.add(coil(0.12, 0.032, 0.34, 4), PAL.mint, { at: [0, 0, 0] }).tube(0.14, 0.14, 0.04, PAL.cream, {
            at: [0, 0.35, 0],
            seg: 16,
          });
        },
      },
      kettle: {
        at: [0.14, 1.42, 0.54],
        size: 0.26,
        build: (k) => {
          k.ball(0.17, PAL.lilac, { scale: [1, 0.85, 1], seg: 16 })
            .ball(0.05, PAL.sun, { at: [0, 0.17, 0], seg: 10 })
            .add(
              tubeThrough(
                [
                  [0.12, 0, 0.0, 0.05],
                  [0.24, 0.05, 0, 0.04],
                  [0.29, 0.15, 0, 0.045],
                ],
                6,
                8,
              ),
              PAL.lilac,
            );
        },
      },
    };
    const inside = new Map<string, Mesh>();
    const setPart = (id: string): void => {
      if (inside.has(id)) return;
      const k = new Builder(),
        d = PARTS[id];
      if (!d) return;
      d.build(k);
      const m = k.mesh();
      m.position.set(d.at[0], d.at[1], d.at[2]);
      engine.add(m);
      inside.set(id, m);
      if (!look.engine.includes(id)) look.engine.push(id);
    };

    // ---- Shots: from the side, a little from the front for the face ----
    const y = LIFT,
      near: Shot = { at: [0.6, 0.62 + y, 0], yaw: SIDE - 0.12, pitch: 0.12, w: 3.25, h: 1.5 },
      whole: Shot = { at: [0, 1.22 + y, 0.12], yaw: SIDE - 0.1, pitch: 0.12, w: 4.4, h: 2.75 },
      front: Shot = { at: [0, 1.45 + y, 0.1], yaw: SIDE - 0.62, pitch: 0.16, w: 4.3, h: 2.75 },
      under: Shot = { at: [0.2, 1.3 + y, 0.5], yaw: SIDE - 0.34, pitch: 0.34, w: 2.9, h: 1.65 };
    const jobs = planJobs(b),
      steps: StepDef[] = [];
    const add = (...s: StepDef[]): void => {
      steps.push(...s);
    };

    if (jobs.includes('wash')) {
      const n = two ? 4 : Math.min(5, 2 + L),
        spots = Array.from(
          { length: n },
          (_, i): V3 => [0.86, 0.95 + b.rng.next() * 0.35 + (i % 2) * 0.25, 1.0 - (i / (n - 1)) * 2.0],
        );
      const mud = spots.map((p) => {
        const k = new Builder();
        for (let j = 0; j < 7; j++) {
          const a = j * 0.9;
          k.ball(j ? 0.07 + b.rng.next() * 0.06 : 0.17, j % 3 ? 0xb58d63 : 0xa57c54, {
            at: [0, Math.sin(a) * (j ? 0.15 : 0), Math.cos(a) * (j ? 0.18 : 0)],
            scale: [0.3, 1, 1],
            seg: 9,
          });
        }
        const m = k.mesh();
        m.castShadow = false;
        m.position.set(...p);
        m.visible = false;
        rig.body.add(m);
        return m;
      });
      const all = (on: boolean): void => {
        for (const m of mud) m.visible = on;
      };
      add(
        sand(b, {
          id: 'wash',
          icon: 'bn:sponge',
          shot: whole,
          wash: true,
          // The first thing they ever do here: one touch, one spot gone.
          need: L < 3 ? 1 : 4,
          enter: () => all(true),
          exit: () => all(false),
          spots: () =>
            mud.map((m, i) => ({
              on: rig.body,
              at: spots[i]!,
              out: [1, 0, 0],
              r: 0.3,
              show: (p, kick) => {
                // There to be seen until the very last rub: as long as the ring is on it something brown is under it.
                const k = p < 1 ? 1 - p * 0.6 : 0;
                m.visible = k > 0.02;
                m.scale.set(k, k * (1 + kick * 0.1), k * (1 - kick * 0.1));
              },
              // A tap can be seen as well: every one makes foam.
              notch: () => { b.fx.dot(m.getWorldPosition(v), { n: 5, color: [0xffffff, 0xd8f4ff, 0xffe3f0], size: 0.06, out: 0.5, up: 0.5, fall: -0.05, life: 0.8, spread: 0.16 }); sit.v += 0.7; },
              end: (now) => {
                if (!now) {
                  b.fx.dot(m.getWorldPosition(v), {
                    n: 8,
                    color: [0xffffff, 0xd8f4ff, 0xffe3f0],
                    size: 0.07,
                    out: 0.6,
                    up: 0.7,
                    fall: -0.06,
                    life: 1.1,
                    spread: 0.2,
                  });
                  sit.v += 1;
                }
              },
            })),
        }),
      );
    }
    if (jobs.includes('dent')) {
      const at: V3[] =
          b.rng.next() < 0.5
            ? [
                [0.8, 1.2, -0.42],
                [0.76, 1.08, 0.74],
                [0.8, 1.14, -1.05],
              ]
            : [
                [0.76, 0.98, 1.02],
                [0.8, 1.18, -0.75],
                [0.74, 1.62, 0.3],
              ],
        n = two ? 2 : L > 2 ? 3 : 2;
      const lump = at.slice(0, n).map((p) => {
        const [cu, cv] = toPicture(p[2], p[1]),
          m = new Builder()
            .ball(0.24, dress.coat.at(cu, cv, p[2] > 0.1 ? PAL.sun : PAL.coral), { seg: 20 })
            .box(0.06, 0.24, 0.085, 0.028, PAL.cream, { at: [0.225, 0, 0], rot: [0.75, 0, 0] })
            .box(0.06, 0.24, 0.085, 0.028, PAL.cream, { at: [0.228, 0, 0], rot: [-0.75, 0, 0] })
            .mesh();
        m.position.set(...p);
        m.scale.setScalar(0.001);
        (p[2] > 0.1 ? cab : rig.body).add(m);
        return m;
      });
      add(
        hammer(b, {
          id: 'dent',
          icon: 'hammer',
          shot: whole,
          need: L > 3 ? 4 : 3,
          exit: () => lump.forEach((m) => (m.visible = false)),
          spots: () =>
            lump.map((m, i) => ({
              on: rig.body,
              at: [at[i]![0] + 0.16, at[i]![1], at[i]![2]],
              out: [1, 0, 0],
              r: 0.3,
              notch: () => {
                sit.v += 1.4;
              },
              show: (p, kick) => {
                const k = 1 - p,
                  s = 0.82 + p * 0.25;
                m.visible = p < 1;
                m.scale.set(Math.max(0.02, k * (1 - kick * 0.2)), s + kick * 0.14, s + kick * 0.14);
              },
              end: (now) => {
                m.visible = false;
                if (!now) b.fx.star(m.getWorldPosition(v), { n: 8, size: 0.07, out: 1.2, up: 1 });
              },
            })),
        }),
      );
    }
    if (jobs.includes('seam')) {
      const path = (t: number, o: Vector3): void => {
          o.set(0.835, 1.14 + Math.sin(t * 9 + L) * 0.09, -0.02 - t * 1.32);
        },
        crack = new Builder()
          .add(
            tubeThrough(
              Array.from({ length: 12 }, (_, i) => {
                path(i / 11, v);
                return [0.8, v.y, v.z, 0.028] as const;
              }),
              40,
              6,
            ),
            0x7a5a6e,
          )
          .mesh();
      crack.castShadow = false;
      crack.visible = false;
      rig.body.add(crack);
      const bead = row(
        new Builder().ball(0.055, 0xffffff, { seg: 8, scale: [0.6, 1, 1.2] }).build().geometry,
        24,
        (t, _i, o) => {
          path(t, v);
          o.position.copy(v);
        },
        () => 0xffd58a,
      );
      rig.body.add(bead.mesh);
      add(
        weld(b, {
          id: 'seam',
          icon: 'bn:torch',
          shot: { ...whole, at: [0, 1.2 + y, -0.5], w: 2.9, h: 1.6 },
          on: rig.body,
          path,
          out: [1, 0, 0],
          need: 5 + L,
          enter: () => {
            crack.visible = true;
          },
          cover: (a, z) => bead.cover(a, z),
          update: (dt) => bead.update(dt),
          end: (now) => {
            crack.visible = false;
            if (now) {
              bead.now();
              bead.mesh.visible = false;
            } else
              b.after(0.9, () => {
                bead.mesh.visible = false;
                b.fx.star(bead.mesh.getWorldPosition(v).add(v2.set(0.8, 1.14, -0.7)), {
                  n: 10,
                  size: 0.06,
                  out: 1.4,
                  up: 0.8,
                });
              });
          },
        }),
      );
    }
    if (jobs.includes('engine')) {
      const n = two ? 4 : [2, 2, 3, 4, 4][L - 1]!,
        at = (
          [
            [0.77, 0.86, 1.08],
            [0.77, 0.86, 0.32],
            [0.72, 1.5, 0.98],
            [0.72, 1.5, 0.2],
          ] as V3[]
        ).slice(0, n),
        cols = [PAL.sky, PAL.coral, PAL.mint, PAL.pink],
        screws = at.map((_, i) => {
          const m = screwMesh(cols[i]);
          m.visible = false;
          cab.add(m);
          return m;
        }),
        nuts = (): NutSpec[] => screws.map((m, i) => ({ mesh: m, on: rig.body, at: at[i]!, out: [1, 0, 0] }));
      for (const m of screws) rig.body.add(m);
      const swing = (on: boolean, now: boolean): void => {
        open = on ? 1.32 : 0;
        if (now) {
          tilt.x = open;
          tilt.v = 0;
        } else b.sfx('lift');
      };
      add(
        screw(b, {
          id: 'screws',
          icon: 'bn:screw',
          shot: { ...near, at: [0.6, 1.2 + y, 0.62], w: 2.9, h: 1.7 },
          nuts,
          dir: 'out',
          dish: (i) => [1.02, 0.05, -0.4 - i * 0.2],
          enter: () => {
            for (const m of screws) m.visible = true;
          },
          exit: (now) => {
            swing(true, now);
            if (now) for (const m of screws) m.visible = true;
          },
        }),
      );
      const ids = b.vary('parts', Object.keys(PARTS), two ? 4 : [2, 3, 3, 4, 5][L - 1]!);
      add(
        fit(b, {
          id: 'engine',
          icon: 'bn:gear',
          shot: under,
          once: true,
          sound: 'seat',
          items: () =>
            [...ids]
              .sort((p, q) => (two ? PARTS[q]!.at[2] - PARTS[p]!.at[2] : p < q ? -1 : 1))
              .map((id, i) =>
                model(id, PARTS[id]!.size, [0, 0, 0], PARTS[id]!.build, {
                  half: i < ids.length / 2 ? 0 : 1,
                  turn: id === 'piston' || id === 'spring' || id === 'kettle' ? [0.25, 0.2, 0] : [0.15, -1.25, 0],
                }),
              ),
          places: () =>
            [...ids]
              .sort((p, q) => PARTS[q]!.at[2] - PARTS[p]!.at[2])
              .map((id, i) => ({
                id,
                on: engine,
                at: PARTS[id]!.at,
                r: 0.2,
                half: two ? (i < ids.length / 2 ? 0 : 1) : undefined,
                takes: (x: string) => x === id,
              })),
          put: (_p, id, now) => {
            setPart(id);
            if (!now) {
              sit.v += 1.5;
              if (inside.size >= ids.length) {
                run = 1;
                b.sfx('purr');
              }
            }
          },
          enter: (now) => {
            if (!now && open < 0.5) swing(true, true);
            for (const m of inside.values()) engine.remove(m);
            inside.clear();
            look.engine.length = 0;
          },
          exit: (now) => {
            swing(false, now);
            run = 0;
            for (const m of screws) m.visible = false;
          },
        }),
      );
    }
    if (jobs.includes('wheels')) {
      const n = [1, 1, 2, 3, 3][L - 1]!,
        r = n === 1 ? 0 : 0.21,
        cols = [PAL.sun, PAL.pink, PAL.mint],
        nuts: NutSpec[] = [],
        bolts: Mesh[] = [];
      for (const [a, z] of AXLE.entries())
        for (let i = 0; i < n; i++) {
          const m = nutMesh(n === 1 ? PAL.sun : cols[i], n === 1 ? 0.185 : 0.115),
            t = (i / n) * 6.2832 + 0.5;
          m.visible = false;
          rig.root.add(m);
          bolts.push(m);
          nuts.push({
            mesh: m,
            on: rig.root,
            at: [n === 1 ? 1.03 : 1.0, 0.47 + Math.cos(t) * r, z + Math.sin(t) * r],
            out: [1, 0, 0],
            half: a as 0 | 1,
          });
        }
      const dish = (i: number): V3 => [1.0, 0.07, (i < n ? 0.35 : -0.35) - ((i % n) - (n - 1) / 2) * 0.26],
        show = (on: boolean): void => {
          for (const m of bolts) m.visible = on;
        };
      const kinds = b.vary(
          'wheel',
          WHEELS.map((w) => w.id),
          two ? 6 : Math.min(6, 3 + L),
        ),
        off = (now: boolean): void => {
          if (now) {
            dress.gone[0] = dress.gone[1] = 1;
            return;
          }
          b.sfx('squish');
          for (const a of [0, 1] as const) {
            b.fx.dot(v.set(0.9, 0.47 + y, AXLE[a]), {
              n: 8,
              color: 0xfff6e4,
              size: 0.09,
              out: 1,
              up: 0.4,
              fall: 0,
              life: 0.5,
              spread: 0.2,
            });
            b.tween(0.3, (k) => {
              dress.gone[a] = easeInOut(k);
            });
          }
        };
      add(
        bolt(b, {
          id: 'undo',
          icon: 'bn:wrench',
          shot: near,
          nuts: () => nuts,
          dir: 'out',
          dish,
          enter: () => show(true),
          exit: () => show(true),
        }),
      );
      add(
        fit(b, {
          id: 'wheels',
          icon: 'bn:wheel',
          shot: near,
          all: true,
          items: () =>
            kinds.map((id) => {
              const w = wheelOf(id);
              return model(id, w.r * 1.08, [0, 0, 0], (k) => w.build(k), { turn: [0.1, -1.15, 0] });
            }),
          places: () =>
            AXLE.map((z, a) => ({
              id: a ? 'back' : 'front',
              on: rig.root,
              at: [0.72, 0.47, z] as V3,
              r: 0.46,
              half: a as 0 | 1,
            })),
          put: (p, id, now) => {
            const a = p.id === 'back' ? 1 : 0;
            dress.wheel(a, id);
            dress.gone[a] = 0;
            if (!now) {
              bounce[a]!.v = 9;
              sit.v -= 1.4;
            }
          },
          enter: (now) => {
            if (!b.store.wheels) off(now);
            else dress.gone[0] = dress.gone[1] = 1;
          },
        }),
      );
      add(
        bolt(b, {
          id: 'tighten',
          icon: 'bn:wrench',
          shot: near,
          nuts: () => nuts,
          dir: 'in',
          dish,
          enter: () => show(true),
          exit: (now) => {
            if (now) show(false);
            else b.after(0.8, () => show(false));
          },
        }),
      );
    }
    if (jobs.includes('pump')) {
      const pumps = AXLE.map((z, a) => {
        const g = new Group(),
          dz = a ? 0.62 : -0.62,
          body = new Builder()
            .tube(0.1, 0.12, 0.52, PAL.sky, { at: [0, 0.3, 0], seg: 16 })
            .box(0.36, 0.06, 0.42, 0.03, 0x6f6888, { at: [0, 0.03, 0] })
            .tube(0.105, 0.105, 0.05, PAL.cream, { at: [0, 0.55, 0], seg: 16 })
            .add(
              tubeThrough(
                [
                  [-0.02, 0.1, -dz * 0.15, 0.028],
                  [0.05, 0.05, -dz * 0.5, 0.028],
                  [-0.06, 0.14, -dz * 0.75, 0.028],
                  [-0.16, 0.32, -dz * 0.9, 0.028],
                ],
                16,
                7,
              ),
              PAL.coral,
            )
            .mesh(),
          h = new Builder()
            .tube(0.03, 0.03, 0.46, 0xe9edf6, { at: [0, -0.2, 0], seg: 8 })
            .pill(0.052, 0.34, PAL.coral, { rot: [SIDE, 0, 0], seg: 10 })
            .mesh();
        g.add(body, h);
        g.position.set(1.22, -0.04, z + dz);
        g.visible = false;
        rig.root.add(g);
        return { g, h };
      });
      const set = (on: boolean): void => {
        for (const q of pumps) q.g.visible = on;
      };
      add(
        pump(b, {
          id: 'pump',
          icon: 'bn:pump',
          shot: { ...near, at: [0.6, 0.55 + y, 0], h: 1.85 },
          need: 4 + (L > 2 ? 1 : 0),
          enter: () => set(true),
          exit: (now) => {
            if (now) set(false);
            else b.after(0.35, () => set(false));
            dress.air[0] = dress.air[1] = 1;
          },
          spots: () =>
            AXLE.map((z, a) => ({
              on: rig.root,
              at: [1.1, 0.5, z + (a ? 0.36 : -0.36)] as V3,
              out: [1, 0, 0] as V3,
              r: 0.36,
              half: a as 0 | 1,
              show: (p: number, kick: number) => {
                // Slowly at first: full is full, and then the ring goes.
                dress.air[a] = 0.12 + p * p * 0.88;
                bounce[a]!.v += kick * 0.06;
                pumps[a]!.h.position.y = 0.92 - clamp(Math.abs(kick) * 1.5, 0, 1) * 0.27;
              },
              notch: () => {
                bounce[a]!.v += 3;
                b.fx.dot(v.set(1.1, 0.5 + y, z), {
                  n: 2,
                  color: 0xffffff,
                  size: 0.04,
                  out: 0.5,
                  up: 0.5,
                  fall: 0,
                  life: 0.4,
                });
              },
              end: (now: boolean) => {
                if (!now) {
                  bounce[a]!.v = 10;
                  b.sfx('note', 0.5, 1.2);
                }
              },
            })),
        }),
      );
    }
    if (jobs.includes('plank')) {
      const stand = new Group();
      stand.position.set(1.7, 0, 0.1);
      stand.visible = false;
      b.table.add(stand);
      const frame = new Builder();
      for (const s of [-1, 1]) {
        for (const e of [-1, 1])
          frame.box(0.08, 0.95, 0.09, 0.03, PAL.woodDark, { at: [e * 0.17, 0.46, s * 0.62], rot: [0, 0, e * 0.24] });
        frame.box(0.42, 0.1, 0.12, 0.04, PAL.coral, { at: [0, 0.92, s * 0.62] });
      }
      stand.add(frame.mesh());
      const wood = (len: number, z: number): Mesh => {
        const m = new Builder()
          .box(0.5, 0.17, len, 0.04, PAL.wood, { seg: 2 })
          .box(0.505, 0.02, len * 0.82, 0.005, PAL.woodDark, { at: [0, 0.035, 0] })
          .box(0.505, 0.014, len * 0.6, 0.004, PAL.woodDark, { at: [0, -0.04, 0.03] })
          .mesh();
        m.position.set(0, 1.06, z);
        stand.add(m);
        return m;
      };
      const mid = wood(1.5, 0),
        ends = [wood(0.42, 0.965), wood(0.42, -0.965)],
        line = [0.755, -0.755].map((z) => {
          const m = new Builder().box(0.53, 0.2, 0.018, 0.004, PAL.coral).mesh();
          m.position.set(0, 1.06, z);
          m.castShadow = false;
          stand.add(m);
          return m;
        }),
        rough = [0.42, -0.42].map((z) => {
          const k = new Builder();
          for (let i = 0; i < 16; i++)
            k.cone(0.03 + (i % 3) * 0.012, 0.09, 0xc99a63, {
              at: [((i % 4) - 1.5) * 0.115, 0.02, (Math.floor(i / 4) - 1.5) * 0.15],
              rot: [(i % 3) * 0.3 - 0.3, 0, (i % 2) * 0.5 - 0.25],
              seg: 5,
            });
          const m = k.mesh();
          m.position.set(0, 1.15, z);
          stand.add(m);
          m.visible = false;
          return m;
        }),
        shot: Shot = { at: [1.7, 1.15, 0.1], yaw: SIDE - 0.1, pitch: 0.42, w: 3.2, h: 1.4 };
      add(
        saw(b, {
          id: 'saw',
          icon: 'bn:saw',
          shot,
          need: 3 + Math.min(3, L),
          enter: () => {
            stand.visible = true;
          },
          spots: () =>
            [0, 1].map((a) => ({
              on: stand,
              half: a as 0 | 1,
              r: 0.35,
              out: [1, 0, 0] as V3,
              path: (t: number, o: Vector3) => {
                o.set(0.26, 1.2 - t * 0.24, line[a]!.position.z);
              },
              show: (p: number, kick: number) => {
                line[a]!.scale.y = 1 - p;
                line[a]!.position.y = 1.06 - p * 0.1;
                ends[a]!.rotation.x = (a ? 1 : -1) * p * 0.06;
                mid.position.y = 1.06 + kick * 0.006;
              },
              end: (now: boolean) => {
                line[a]!.visible = false;
                const m = ends[a]!,
                  z = m.position.z;
                if (now) {
                  m.visible = false;
                  return;
                }
                b.sfx('seat', 0.8, 0.9);
                b.tween(
                  0.55,
                  (k) => {
                    m.position.y = 1.06 - k * k * 1.0;
                    m.position.z = z + (a ? -1 : 1) * k * 0.25;
                    m.rotation.x = (a ? -1 : 1) * k * 1.1;
                  },
                  () => {
                    b.fx.dot(m.getWorldPosition(v), { n: 5, color: 0xf4dcb4, size: 0.06 });
                    m.visible = false;
                  },
                );
              },
            })),
        }),
      );
      add(
        sand(b, {
          id: 'sand',
          icon: 'bn:block',
          shot: { ...shot, pitch: 0.62 },
          need: 4,
          enter: () => {
            stand.visible = true;
            for (const m of rough) m.visible = true;
          },
          exit: (now) => {
            if (now) {
              stand.visible = false;
              dress.gadget('roof', 'rack');
              return;
            }
            b.sfx('whoosh');
            const p0 = stand.position.clone();
            b.tween(
              0.7,
              (k) => {
                const e = easeInOut(k);
                mid.position.set(
                  lerp(0, -p0.x, e),
                  1.06 + e * (LIFT + 1.3) + Math.sin(e * Math.PI) * 0.5,
                  lerp(0, 0.4, e),
                );
                mid.scale.setScalar(1 - e * 0.35);
              },
              () => {
                stand.visible = false;
                dress.gadget('roof', 'rack');
                sit.v -= 2.4;
                b.sfx('seat');
                b.fx.star(v.set(0, 2.9, 0.5), { n: 12, size: 0.08, out: 1.5, up: 1 });
              },
            );
          },
          spots: () =>
            rough.map((m, a) => ({
              on: stand,
              at: [0, 1.17, m.position.z] as V3,
              out: [0, 1, 0] as V3,
              r: 0.34,
              half: a as 0 | 1,
              show: (p: number) => {
                m.visible = p < 0.98;
                m.scale.set(1, Math.max(0.01, 1 - p), 1);
              },
            })),
        }),
      );
    }
    if (jobs.includes('gadget')) {
      const slots: GadgetSlot[] = two
          ? ['nose', 'tail']
          : L > 2
            ? ['nose', 'roof', 'tail']
            : ['roof', b.vary('slot', ['nose', 'tail'], 1)[0] as GadgetSlot],
        per = two ? 3 : slots.length > 2 ? 2 : 3,
        items = slots.map((s) =>
          b.vary(
            'gad-' + s,
            GADGETS.filter((g) => g.slot === s).map((g) => g.id),
            per,
          ),
        ),
        spot: Record<GadgetSlot, V3> = { roof: [0, 2.4, 0.55], nose: [0.1, 0.85, 1.6], tail: [0.2, 1.5, -1.35] };
      add(
        fit(b, {
          id: 'gadget',
          icon: 'bn:horn',
          shot: front,
          items: () =>
            slots.flatMap((s, i) =>
              items[i]!.map((id, j) => {
                const g = gadgetOf(s, id)!;
                return model(s + ':' + id, g.size, g.mid, (k) => g.build(k), { half: i as 0 | 1, gap: j === 0 });
              }),
            ),
          places: () =>
            slots.map((s, i) => ({
              id: s,
              on: s === 'roof' ? cab : rig.body,
              at: spot[s],
              r: 0.4,
              half: two ? (i as 0 | 1) : undefined,
              takes: (x: string) => x.startsWith(s),
            })),
          put: (p, id, now) => {
            dress.gadget(p.id as GadgetSlot, id.slice(id.indexOf(':') + 1));
            if (!now) {
              sit.v -= 2;
              const m = dress.thing(p.id as GadgetSlot);
              if (m) {
                const mid = gadgetOf(p.id as GadgetSlot, id.slice(id.indexOf(':') + 1))!.mid;
                b.tween(0.45, (k) => {
                  const s = 1 + Math.sin(k * 9.4) * (1 - k) * 0.16;
                  m.scale.set(s, 2 - s, s);
                  m.position.set(mid[0] * (1 - s), mid[1] * (s - 1), mid[2] * (1 - s));
                });
              }
              if (id.endsWith('trumpets')) b.host.sound.play('honk');
            }
          },
        }),
      );
    }
    if (jobs.includes('paint')) {
      const plane = 0.82,
        hues = b.vary(
          'hue',
          HUE_IDS.filter((h) => h !== 'coral' && h !== 'sun'),
          two ? 4 : Math.min(5, 3 + Math.ceil(L / 2)),
        ),
        pats = b.vary('pat', ['stripes', 'dots', 'checks', 'waves', 'stars'], 2) as PatternId[],
        ink = [0xfff6e4, 0xffe28a, 0xfff6e4][b.rng.int(0, 2)]!;
      const target: SprayTarget = {
        hit(q, x, yy, out) {
          const ray = q.rayAt(x, yy).ray,
            t = (plane - ray.origin.x) / (ray.direction.x || -0.001);
          ray.at(t, out.pos);
          rig.body.worldToLocal(v.copy(out.pos));
          v.z = clamp(v.z, -1.5, 1.36);
          v.y = clamp(v.y, 0.72, v.z > 0.1 ? 2.2 : 1.45);
          out.pos.copy(rig.body.localToWorld(v2.set(plane, v.y, v.z)));
          out.out.set(1, 0, 0);
          [out.u, out.v] = toPicture(v.z, v.y);
          out.part = v.z > 0.1 ? 'cab' : 'bed';
          return true;
        },
        middle: (o) => rig.body.localToWorld(o.set(plane, 1.25, 0)),
        place: (i, o) =>
          rig.body.localToWorld(
            o.set(plane, [1.15, 1.1, 1.3, 1.05, 0.95, 1.75][i % 6]!, [0.7, -0.55, 0.4, -1.2, 1.1, 0.6][i % 6]!),
          ),
        spray: (cu, cv, hex, k) => {
          dress.coat.spray(cu, cv, hex, k);
        },
        pattern: (part, id) => {
          dress.coat.pattern(part, id as PatternId, ink);
          look.patterns[part] = [id as PatternId, ink];
          if (part === 'cab') {
            dress.coat.pattern('scoop', id as PatternId, ink);
            look.patterns.scoop = [id as PatternId, ink];
          }
          sit.v += 1.6;
        },
        save: () => ({ coat: dress.coat.save(), patterns: look.patterns }),
        load: (d) => {
          const s = d as { coat?: string; patterns?: typeof look.patterns };
          dress.coat.load(s?.coat);
          for (const [p, q] of Object.entries(s?.patterns ?? {}))
            if (q) {
              dress.coat.pattern(p, q[0], q[1]);
              look.patterns[p] = q;
            }
        },
      };
      add(
        paint(b, {
          id: 'paint',
          icon: 'bn:spray',
          // Nearer than the whole room: small fingers paint what they can see.
          shot: { ...whole, at: [0, 1.2 + y, 0.05], w: 3.3, h: 2.05 },
          target,
          colors: hues.map((id) => ({ id, hex: hexOf(id) })),
          items: () =>
            two
              ? [
                  pot(hues[0]!, { half: 0 }),
                  pot(hues[1]!, { half: 0 }),
                  tile(pats[0]!, PAL.coral, ink, { half: 0 }),
                  pot(hues[2]!, { half: 1 }),
                  pot(hues[3]!, { half: 1 }),
                  tile(pats[1]!, PAL.sky, ink, { half: 1 }),
                ]
              : [
                  ...hues.map((h) => pot(h)),
                  tile(pats[0]!, PAL.coral, ink, { gap: true }),
                  tile(pats[1]!, PAL.sky, ink),
                ],
          after: () => {
            look.spray = dress.coat.save();
          },
        }),
      );
    }
    const post = new Group(),
      knob = new Builder()
        .tube(0.2, 0.23, 0.13, PAL.leaf, { seg: 24 })
        .ball(0.19, PAL.leaf, { at: [0, 0.06, 0], scale: [1, 0.35, 1], seg: 20 })
        .add(prism(0.085, 0, 0.03, 3), PAL.cream, { at: [0, 0.14, 0], rot: [-SIDE, 0, 0] })
        .mesh();
    post.add(
      new Builder()
        .tube(0.09, 0.13, 0.86, PAL.cream, { at: [0, 0.43, 0], seg: 14 })
        .tube(0.29, 0.31, 0.12, PAL.sun, { at: [0, 0.9, 0], seg: 24 })
        .tube(0.32, 0.34, 0.07, 0xb8adcf, { at: [0, 0.035, 0], seg: 20 })
        .mesh(),
      knob,
    );
    post.position.set(1.35, 0, 2.35);
    knob.position.y = 1.02;
    post.visible = false;
    b.table.add(post);
    /** What a honk looks like: stars before its nose. */
    const horn = (): void => { b.fx.star(rig.root.localToWorld(v.set(0.3, 1, 1.9)), { n: 9, size: 0.08, out: 1.1, up: 0.9 }); };
    add(
      test(b, {
        id: 'test',
        icon: 'bn:go',
        shot: { ...whole, at: [0, 1.15 + y, -0.05], w: 4.9, h: 2.7 },
        lever: {
          on: post,
          at: [0, 1.08, 0],
          r: 0.32,
          show: (p, kick) => {
            post.visible = true;
            knob.position.y = 1.02 - p * 0.05 - Math.max(0, kick) * 0.06;
          },
        },
        start: () => {
          run = 1;
          b.sfx('purr');
          b.host.sound.play('honk', { gain: 0.8 });
          leap.v += 6;
          horn();
        },
        // It hops on its lift, and puffs with the horn.
        hop: () => rig.root,
        beat: (i) => {
          leap.v += 7;
          for (const q of bounce) q!.v += 4;
          if (!i) return;
          horn();
          b.host.sound.play('honk', { gain: 0.6, pitch: 1 + i * 0.1 });
        },
        run: (t, dt, push) => {
          spin = Math.min(1, t * 0.6) * (7 + push * 9);
          shake = 0.3 + push;
          if (t % 0.42 < dt) {
            b.fx.dot(rig.slots.pipe ? rig.slots.pipe.getWorldPosition(v) : v.set(-0.6, 2.7, 0), {
              n: 2,
              color: 0xffffff,
              size: 0.11 + push * 0.04,
              out: 0.3,
              up: 0.9,
              fall: -0.03,
              life: 1.1,
            });
          }
        },
        cheer: () => {
          b.host.sound.play('honk', { gain: 0.6, pitch: 0.95 + (Math.floor(b.time * 3) % 4) * 0.08 });
          leap.v += 5;
          horn();
          bounce[0]!.v += 5;
          bounce[1]!.v += 5;
        },
      }),
    );

    const eyes = rig.parts.eyes,
      wheels = ['wheelFL', 'wheelFR', 'wheelBL', 'wheelBR'].map((n) => rig.parts[n]);
    let rolled = 0;
    const roll = (z: number): void => {
      rig.root.position.z = z;
      lift.position.z = 0;
      spun += (z - rolled) / 0.47;
      rolled = z;
    };
    return {
      steps,
      update(dt) {
        const t = b.time;
        if (b.step === null || b.phase !== 'work') {
          spin *= Math.exp(-1.5 * dt);
          if (b.phase !== 'depart') shake *= Math.exp(-2 * dt);
        }
        spun += spin * dt;
        for (const w of wheels) if (w) w.rotation.x = spun;
        for (const a of [0, 1] as const) dress.bounce[a] = clamp(bounce[a]!.step(0, dt), -1.2, 1.2);
        const q = clamp(sit.step(0, dt), -1, 1),
          j = (run + shake) * 0.006 * Math.sin(t * 38) * (b.reduced ? 0.2 : 1);
        // Out of sheer joy: it hops and rocks, so that the end of the work is something to see and not only to hear.
        const up = clamp(leap.step(0, dt), -0.3, 1.2);
        rig.body.position.y = q * 0.05 + Math.max(0, up) * 0.3 + j + Math.sin(t * 1.6) * 0.004;
        rig.body.scale.set(1 - q * 0.02, 1 + q * 0.03, 1 - q * 0.02);
        rig.body.rotation.x = Math.sin(t * 7) * shake * 0.026 * (b.reduced ? 0.3 : 1) - up * 0.06;
        tilt.step(open, dt);
        pivot.rotation.x = Math.max(0, tilt.x);
        if (eyes) {
          const k = (t % 3.7) / 0.17;
          eyes.scale.y = open > 0.5 ? 1.12 : k < 1 ? 1 - Math.sin(k * Math.PI) * 0.88 : 1;
        }
        for (const [id, m] of inside) {
          const on = run * (open > 0.3 || shake > 0.1 ? 1 : 0);
          if (id === 'fan') m.rotation.x += dt * on * 13;
          else if (id === 'gear') m.rotation.x -= dt * on * 4;
          else if (id === 'piston') m.position.y = PARTS.piston!.at[1] + Math.sin(t * 13) * 0.06 * on;
          else if (id === 'spring') m.scale.y = 1 + Math.sin(t * 11) * 0.22 * on;
          else {
            m.rotation.z = Math.sin(t * 17) * 0.08 * on;
            if (on && t % 0.5 < dt)
              b.fx.dot(m.getWorldPosition(v).add(v2.set(0.27, 0.18, 0)), {
                n: 1,
                color: 0xffffff,
                size: 0.07,
                out: 0.15,
                up: 0.6,
                fall: -0.04,
                life: 0.9,
              });
          }
        }
        rig.sync();
      },
      arrive: {
        sec: 2.6,
        run: (k) => {
          const d = clamp(k / 0.62, 0, 1);
          roll(-6.5 * (1 - easeInOut(d)) ** 1.4);
          raise(easeInOut(clamp((k - 0.66) / 0.34, 0, 1)));
          if (k > 0.62 && k < 0.66 && sit.v < 1) sit.v = 3;
        },
      },
      depart: {
        sec: 2.8,
        run: (k) => {
          run = 0;
          shake = 0.2;
          raise(1 - easeInOut(clamp(k / 0.3, 0, 1)));
          const d = clamp((k - 0.34) / 0.66, 0, 1);
          roll(8 * d * d);
          if (k > 0.3 && k < 0.34 && sit.v < 1) {
            sit.v = 3;
            b.host.sound.play('honk');
          }
        },
      },
      result: () => JSON.parse(JSON.stringify(look)) as unknown,
      dispose: () => dress.dispose(),
    };
  },
};

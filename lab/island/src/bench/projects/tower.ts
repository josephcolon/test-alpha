/** Dressing tower: the child's own unicorn on a round stage before a mirror. Everything is free choosing and making. */
import { ownChoice, ownSwatch } from '../fabrics.ts';
import { tintTray } from '../crafts/parts.ts';
import { Color, Group, Mesh, Vector3 } from 'three';
import { Spring, clamp, damp, easeInOut, turn } from '../../core/math.ts';
import { PAL } from '../../render/palette.ts';
import { Builder } from '../../render/toy.ts';
import { addIcon } from '../../ui/icons.ts';
import type { Bench } from '../bench.ts';
import { HUES, HUE_IDS, drop, hexOf, model, stamper, swatch } from '../items.ts';
import { ClothBuilder, FABRICS, PRINTS, type FabricId, type PrintId } from '../looks/fabric.ts';
import {
  COLLARS,
  GARMENTS,
  HEMS,
  TRIMS,
  addTrim,
  buildCollar,
  buildGarment,
  buildWarmer,
  nearHem,
  onGarment,
  type CollarId,
  type Garment,
  type GarmentKind,
  type HemId,
  type Sewn,
  type TrimId,
} from '../looks/garments.ts';
import { Hair, STYLES, lockAt, type HairLook, type StyleId } from '../looks/hair.ts';
import { HATS, gem, gemAt, hatOf } from '../looks/hats.ts';
import { UnicornDress, readUnicorn } from '../looks/unicorn.ts';
import { Mirror } from '../mirror.ts';
import { SHAPE_IDS, shapeBadge, type ShapeId } from '../shapes.ts';
import { cloth, comb, dip, effort, fit, pick, sew, snip, stamp, test, touchMesh, type Print } from '../steps/index.ts';
import { TOOLS } from '../tools.ts';
import type { TraySpec } from '../tray.ts';
import type { Half, Project, ProjectDef, Shot, StepDef, V3 } from '../types.ts';

addIcon(
  'bn:cape',
  '<path d="M24 12h16l14 38c-8-4-14 6-22 0-8 6-14-4-22 0z" fill="#ff8dbd"/><path d="M22 12a10 7 0 0 0 20 0z" fill="#ffc94d"/>',
);
addIcon(
  'bn:scissors',
  '<path d="M20 8 40 42M44 8 24 42" stroke="#b9b3cc" stroke-width="7" stroke-linecap="round"/><circle cx="19" cy="49" r="8" fill="none" stroke="#ff8a7a" stroke-width="7"/><circle cx="45" cy="49" r="8" fill="none" stroke="#ff8a7a" stroke-width="7"/>',
);
addIcon(
  'bn:fabric',
  '<rect x="10" y="12" width="44" height="40" rx="8" fill="#b99aee"/><path d="M10 24h44M10 38h44M24 12v40M40 12v40" stroke="#d9c6fa" stroke-width="5"/>',
);
addIcon(
  'bn:sock',
  '<path d="M24 8h20v26c0 4 2 6 5 9 6 6 1 13-6 13H25c-9 0-13-9-6-14 4-3 5-5 5-9z" fill="#b99aee"/><path d="M22 8h24v9H22z" fill="#fff6e4"/><path d="M24 25h20M24 33h20" stroke="#d9c6fa" stroke-width="4"/>',
);
addIcon(
  'bn:print',
  '<rect x="10" y="12" width="44" height="40" rx="8" fill="#8fdcb4"/><g fill="#fff6e4"><circle cx="22" cy="24" r="5"/><circle cx="42" cy="24" r="5"/><circle cx="32" cy="38" r="5"/></g>',
);
addIcon(
  'bn:stamp',
  '<rect x="24" y="6" width="16" height="22" rx="8" fill="#e0b583"/><path d="M14 30h36v10H14z" fill="#c4925f"/><path d="m32 42 4 7 8 1-6 6 1 8-7-4-7 4 1-8-6-6 8-1z" fill="#ffc94d"/>',
);
addIcon(
  'bn:needle',
  '<path d="M52 10 14 50" stroke="#b9b3cc" stroke-width="6" stroke-linecap="round"/><path d="M50 14c-20-10-10 24-34 14S8 50 20 56" stroke="#ff8dbd" stroke-width="5" fill="none" stroke-linecap="round"/>',
);
addIcon(
  'bn:button',
  '<circle cx="32" cy="32" r="24" fill="#ff8a7a"/><circle cx="32" cy="32" r="16" fill="#ffa79a"/><g fill="#fff6e4"><circle cx="26" cy="26" r="4"/><circle cx="38" cy="26" r="4"/><circle cx="26" cy="38" r="4"/><circle cx="38" cy="38" r="4"/></g>',
);
addIcon(
  'bn:comb',
  '<ellipse cx="38" cy="22" rx="18" ry="14" fill="#b99aee" transform="rotate(-40 38 22)"/><path d="M26 36 10 56" stroke="#b99aee" stroke-width="10" stroke-linecap="round"/><path d="m32 18 12 12M37 13l12 12" stroke="#fff0f6" stroke-width="4" stroke-linecap="round"/>',
);
addIcon(
  'bn:braid',
  '<g fill="#ffc94d"><ellipse cx="26" cy="13" rx="11" ry="8" transform="rotate(30 26 13)"/><ellipse cx="26" cy="35" rx="10" ry="7" transform="rotate(30 26 35)"/></g><g fill="#ff9fc4"><ellipse cx="38" cy="24" rx="11" ry="8" transform="rotate(-30 38 24)"/><ellipse cx="37" cy="45" rx="9" ry="7" transform="rotate(-30 37 45)"/></g><circle cx="32" cy="55" r="5" fill="#7cc8ee"/>',
);
addIcon(
  'bn:dye',
  '<path d="M32 6c12 16 18 24 18 33a18 18 0 0 1-36 0C14 30 20 22 32 6z" fill="#ff8dbd"/><path d="M23 38c0 6 4 9 8 10" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none"/>',
);
addIcon(
  'bn:crown',
  '<path d="M10 48 6 18l14 12L32 10l12 20 14-12-4 30z" fill="#ffc94d" stroke="#ffc94d" stroke-width="4" stroke-linejoin="round"/><circle cx="32" cy="40" r="5" fill="#ff8dbd"/>',
);
addIcon(
  'bn:gem',
  '<path d="M18 12h28l12 16-26 28L6 28z" fill="#7cc8ee"/><path d="M18 12 32 28l14-16M6 28h52M32 28v28" stroke="#dff3fd" stroke-width="4" fill="none"/>',
);
addIcon(
  'bn:twirl',
  '<path d="M32 54c-16 0-24-6-24-12s9-10 24-10 20 5 20 9-7 8-19 8-13-4-13-6" stroke="#ff8dbd" stroke-width="6" fill="none" stroke-linecap="round"/><path d="m32 4 4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z" fill="#ffc94d"/>',
);

const JOBS = [
  'comb',
  'plait',
  'style',
  'dye',
  'garment',
  'snip',
  'cloth',
  'print',
  'stamps',
  'sew',
  'buttons',
  'legs',
  'hat',
  'gems',
] as const;
type JobId = (typeof JOBS)[number];
/** What this visit is about: a garment, or her hair; then other jobs that go with it until the level is full. */
export function planDress(b: Pick<Bench, 'vary' | 'order' | 'used' | 'store' | 'level'>): JobId[] {
  const kept = b.store['~plan'] as JobId[] | undefined;
  if (Array.isArray(kept) && kept.length && kept.every((j) => JOBS.includes(j))) return kept;
  const n = [4, 4, 5, 6, 6][b.level - 1] ?? 4;
  const hair = b.vary('focus', ['garment', 'hair', 'garment2'] as const)[0] === 'hair';
  const jobs = new Set<JobId>(
    hair ? ['comb', b.vary('hairdo', ['plait', 'style'] as const)[0]!] : ['garment', 'cloth'],
  );
  const more: readonly JobId[] = hair
    ? ['dye', 'hat', 'gems', 'legs', 'garment']
    : ['print', 'stamps', 'sew', 'buttons', 'snip', 'hat', 'dye', 'legs'];
  const key = hair ? 'more-hair' : 'more-cloth';
  for (const j of b.order(key, more)) {
    if (jobs.size >= n) break;
    if (jobs.has(j)) continue;
    if (j === 'gems') {
      // gems need a hat to sit on
      if (jobs.size + (jobs.has('hat') ? 1 : 2) > n) continue;
      jobs.add('hat');
    }
    // A print and stamps on one small cloth are too much at first.
    if (b.level < 3 && ((j === 'print' && jobs.has('stamps')) || (j === 'stamps' && jobs.has('print')))) continue;
    jobs.add(j);
  }
  b.used(
    key,
    more.filter((j) => jobs.has(j)),
    more.length,
  );
  const plan = JOBS.filter((j) => jobs.has(j));
  b.store['~plan'] = plan;
  return plan;
}
/** A small unicorn that shows how clothes hang: white coat, big head, golden horn, pink mane and tail. */
const dummy = (): Mesh => {
  const coat = 0xfffdf8, mane = 0xff9fc4;
  const k = new Builder()
    .ball(0.52, coat, { at: [0, 1, -0.05], scale: [1, 1, 1.5], seg: 9 })
    .pill(0.25, 0.3, coat, { at: [0, 1.42, 0.62], rot: [0.5, 0, 0], seg: 6 })
    .ball(0.38, coat, { at: [0, 1.82, 0.84], scale: [0.95, 0.95, 1.05], seg: 9 })
    .ball(0.24, 0xffe0d2, { at: [0, 1.7, 1.18], scale: [1, 0.8, 0.9], seg: 7 })
    .cone(0.11, 0.5, 0xffc94d, { at: [0, 2.34, 0.96], rot: [0.3, 0, 0], seg: 6 })
    .ball(0.21, mane, { at: [0, 2.16, 0.72], seg: 6 })
    .ball(0.22, mane, { at: [0, 1.96, 0.5], seg: 6 })
    .ball(0.21, mane, { at: [0, 1.7, 0.36], seg: 6 })
    .ball(0.26, mane, { at: [0, 1.12, -0.95], scale: [0.8, 1.5, 0.8], seg: 7 });
  for (const x of [-0.33, 0.33])
    k.ball(0.07, 0x4a4060, { at: [x, 1.86, 1.04], seg: 6 }).cone(0.09, 0.24, coat, { at: [x * 0.7, 2.18, 0.8], seg: 6 });
  for (const x of [-0.26, 0.26])
    for (const z of [-0.5, 0.42]) k.tube(0.14, 0.15, 0.62, coat, { at: [x, 0.34, z], seg: 6 });
  return k.mesh();
};
const tone = new Color(),
  v = new Vector3(),
  v2 = new Vector3(),
  v3 = new Vector3(),
  LEFT = -1.12;

export const tower: ProjectDef = {
  id: 'dressing-tower',
  who: 'unicorn',
  room: 'tower',
  kind: 'outfit',
  wears: 'unicorn',
  build(b: Bench): Project {
    const rig = b.host.rig('unicorn'),
      look = readUnicorn(b.host.look('unicorn')),
      L = b.level,
      two = b.players === 2,
      hue = (key: string, n: number): string[] => b.varyHues(key, HUES, n);
    const dress = new UnicornDress(rig, look),
      mats = dress.mats;
    const stage = new Group(),
      rise = 0.2;
    b.table.add(stage);
    stage.add(
      new Builder()
        .tube(1.18, 1.26, 0.14, PAL.cream, { at: [0, 0.07, 0], seg: 32 })
        .tube(1.08, 1.08, 0.09, 0xffc2da, { at: [0, 0.155, 0], seg: 32 })
        .mesh(undefined, false),
    );
    const beads = new Builder();
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * 6.2832;
      beads.ball(0.055, i % 2 ? PAL.sun : PAL.lilac, { at: [Math.cos(a) * 1.24, 0.09, Math.sin(a) * 1.24], seg: 6 });
    }
    stage.add(beads.mesh(undefined, false), rig.root);
    rig.root.position.y = rise;
    const mirror = new Mirror(rig.root, 1.5, -1.3, -0.5);
    b.scene.add(mirror.root);
    mirror.renew();
    const renew = (): void => {
      dress.dress();
      mirror.renew();
    };
    const g0 = look.garment;
    const garment: Garment = g0 ?? {
      kind: 'cape',
      hem: 'round',
      fabric: 'felt',
      hex: hexOf(
        b.vary(
          'first',
          HUE_IDS.filter((h) => h !== 'cream' && h !== 'sun' && h !== 'peach'),
          1,
        )[0]!,
      ),
      print: 'plain',
      hex2: 0xfff6e4,
      trim: null,
      trimHex: 0xffc94d,
      sewn: [],
    };
    let yaw = LEFT,
      want = LEFT,
      spinning = 0,
      hop = 0;
    const squash = new Spring(0, 170, 11),
      flourish = (at: V3 | null = null): void => {
        squash.v += 2.4;
        b.fx.star(at ? v.set(...at) : v.set(0, 1.5 + rise, 0), { n: 9, size: 0.07, out: 1.5, up: 1.1, spread: 0.5 });
      };

    // ---- Shots ----
    const body: Shot = { at: [0.2, 1.42 + rise, 0], yaw: 0, pitch: 0.14, w: 4.3, h: 2.95 },
      flank: Shot = { at: [0.12, 1.02 + rise, 0.2], yaw: 0, pitch: 0.12, w: 3.1, h: 1.75 },
      head: Shot = { at: [-0.3, 2.5 + rise, 0.2], yaw: 0, pitch: 0.16, w: 3.7, h: 2.6 },
      hairS: Shot = { at: [0.1, 1.45 + rise, 0], yaw: 0, pitch: 0.12, w: 4.0, h: 2.65 };
    /** Along the hem, wherever the chosen garment ends: moved each time a step begins. */
    const hemS: Shot = { at: [0.1, 1, 0.2], yaw: 0, pitch: 0.12, w: 2.8, h: 1.7 };
    const face: Partial<Record<string, number>> = {
      comb: -1.35,
      plait: -1.45,
      style: -1.35,
      dye: -1.35,
      hat: -1.0,
      gems: -1.2,
      legs: -1.0,
      snip: -1.4,
      sew: -1.4,
      stamps: -1.45,
      buttons: -1.4,
      twirl: -0.7,
    };
    const jobs = planDress(b),
      steps: StepDef[] = [];
    /** Spots are measured while she stands as she will for this step, not as she stands now. */
    const add = (s: StepDef): void => {
      steps.push({
        ...s,
        make: () => {
          nearHem(garment, 0.45, v);
          hemS.at = [0.1, v.y + rise + 0.12, 0.2];
          const was = rig.root.rotation.y;
          rig.root.rotation.y = face[s.id] ?? LEFT;
          rig.root.updateMatrixWorld(true);
          const m = s.make();
          rig.root.rotation.y = was;
          return m;
        },
      });
    };
    const hexes = (id: string): number => hexOf(id.slice(id.indexOf(':') + 1)),
      word = (id: string): string => id.slice(id.indexOf(':') + 1);
    /** Two children: one has the things on the left, the other the colours on the right. */
    const pair = (a: TraySpec[], c: TraySpec[]): TraySpec[] => [
      ...a.map((s) => ({ ...s, half: 0 as Half })),
      ...c.map((s, i) => ({ ...s, half: 1 as Half, gap: i === 0 })),
    ];
    const hair = (): HairLook => (look.hair ??= { style: 'loose', hues: [0xff9fc4, 0xffd98a, 0x9fd8f5], tip: null });

    // ---- Hair ----
    if (jobs.includes('comb')) {
      const spots: { on: Mesh; at: V3 }[] = [],
        H = rig.parts.head as Mesh,
        T = rig.parts.tail as Mesh;
      const seat = (p: 'mane' | 'tail', i: number, u: number, out: number): void => {
        const q = lockAt(p, i, u);
        spots.push({ on: p === 'mane' ? H : T, at: [q[0] + out, q[1], q[2]] });
      };
      seat('mane', 5, 0.3, 0.16);
      seat('tail', 1, 0.42, 0.16);
      seat('mane', 5, 0.72, 0.13);
      if (L > 1 || two) seat('tail', 1, 0.75, 0.1);
      if (L > 2) seat('mane', 3, 0.5, 0.26);
      if (L > 4) seat('tail', 0, 0.2, 0.2);
      const knots = spots.map((s, i) => {
        const k = new Builder();
        for (let j = 0; j < 5; j++) {
          const a = j * 1.26 + i;
          k.ball(0.1, [PAL.leaf, PAL.sun, PAL.leafDark, PAL.orange, PAL.mint][(j + i) % 5]!, {
            at: [0.03, Math.sin(a) * 0.09, Math.cos(a) * 0.09],
            rot: [a, 0, 0],
            scale: [0.35, 0.6, 1.25],
            seg: 6,
          });
        }
        k.add(shapeBadge('flower', 0.085, 0.04, 9), i % 2 ? PAL.white : PAL.pink, {
          at: [0.06, 0, 0],
          rot: [0, Math.PI / 2, 0],
        });
        const m = k.mesh();
        m.position.set(...s.at);
        m.visible = false;
        s.on.add(m);
        return m;
      });
      add(
        comb(b, {
          id: 'comb',
          icon: 'bn:comb',
          shot: hairS,
          need: 3,
          enter: () => {
            for (const m of knots) m.visible = true;
          },
          exit: () => {
            for (const m of knots) m.visible = false;
          },
          spots: () =>
            knots.map((m, i) => ({
              on: spots[i]!.on,
              at: spots[i]!.at,
              out: [1, 0, 0],
              r: 0.28,
              show: (p, kick) => {
                m.position.set(spots[i]!.at[0] + kick * 0.03, spots[i]!.at[1] - p * 0.3, spots[i]!.at[2] - p * 0.05);
                m.rotation.x = p * 2 + kick * 0.3;
                m.scale.setScalar(Math.max(0.01, 1 - p * p));
              },
              end: (now) => {
                m.visible = false;
                if (!now) {
                  b.fx.dot(m.getWorldPosition(v), {
                    n: 7,
                    color: [PAL.leaf, PAL.sun, PAL.pink],
                    size: 0.05,
                    out: 0.7,
                    up: 0.8,
                    fall: 0.2,
                    life: 1,
                  });
                  squash.v += 1;
                }
              },
            })),
        }),
      );
    }
    let growing = 0;
    const old: Mesh[] = [],
      clearOld = (): void => {
        for (const m of old) {
          m.removeFromParent();
          m.geometry.dispose();
        }
        old.length = 0;
      }; /** Another style runs down the hair from root to tip. */
    const restyle = (st: StyleId, now: boolean): void => {
      const h = hair(),
        was = h.style,
        me = ++growing;
      clearOld();
      h.style = st;
      dress.hair();
      if (now || was === st) {
        mirror.renew();
        return;
      }
      const M = dress.mane!,
        T = dress.tail!,
        a = new Hair('mane', st),
        c = new Hair('tail', st),
        o = new Hair('mane', was),
        q = new Hair('tail', was);
      for (const x of [o, q]) x.color(h.hues, h.tip);
      const one = new Mesh(o.geometry, M.material),
        two = new Mesh(q.geometry, M.material);
      M.parent!.add(one);
      T.parent!.add(two);
      old.push(one, two);
      mirror.renew();
      a.color(h.hues, h.tip);
      c.color(h.hues, h.tip);
      M.geometry.dispose();
      T.geometry.dispose();
      M.geometry = a.geometry;
      T.geometry = c.geometry;
      b.tween(0.75, (k) => {
        if (me !== growing) return;
        a.show(0, k);
        c.show(0, k);
        o.show(k, 1);
        q.show(k, 1);
        if (k >= 1) {
          clearOld();
          mirror.renew();
        }
      });
    };
    if (jobs.includes('plait')) {
      const st = b.vary(
          'plait',
          STYLES.filter((s) => s !== 'loose'),
          1,
        )[0] as StyleId,
        H = rig.parts.head!,
        T = rig.parts.tail!;
      let a: Hair | null = null,
        c: Hair | null = null,
        la: Hair | null = null,
        lc: Hair | null = null,
        extra: Mesh[] = [];
      add(
        effort(b, {
          id: 'plait',
          icon: 'bn:braid',
          shot: hairS,
          motion: 'line',
          tool: TOOLS.curler,
          sound: 'combing',
          need: 5,
          handle: (aim, s) => {
            aim.roll = s.p * 16;
          },
          enter: () => {
            const h = hair();
            h.style = 'loose';
            dress.hair();
            a = new Hair('mane', st);
            c = new Hair('tail', st);
            la = new Hair('mane', 'loose');
            lc = new Hair('tail', 'loose');
            for (const q of [a, c, la, lc]) q.color(h.hues, h.tip);
            for (const [m, q] of [
              [dress.mane!, la],
              [dress.tail!, lc],
            ] as const) {
              m.geometry.dispose();
              m.geometry = q.geometry;
            }
            extra = [new Mesh(a.geometry, dress.mane!.material), new Mesh(c.geometry, dress.mane!.material)];
            H.add(extra[0]!);
            T.add(extra[1]!);
            a.show(0, 0);
            c.show(0, 0);
            mirror.renew();
          },
          exit: () => {
            for (const m of extra) {
              m.removeFromParent();
              m.geometry.dispose();
            }
            extra = [];
            hair().style = st;
            dress.hair();
            mirror.renew();
          },
          spots: () => [
            {
              on: H,
              half: 0,
              out: [1, 0, 0],
              r: 0.4,
              path: (t, o) => {
                const q = lockAt('mane', 5, 0.12 + t * 0.85);
                o.set(q[0] + 0.2, q[1], q[2]);
              },
              show: (p) => {
                a?.show(0, p);
                la?.show(p, 1);
              },
            },
            {
              on: T,
              half: 1,
              out: [1, 0, 0],
              r: 0.4,
              path: (t, o) => {
                const q = lockAt('tail', 1, 0.1 + t * 0.87);
                o.set(q[0] + 0.18, q[1], q[2]);
              },
              show: (p) => {
                c?.show(0, p);
                lc?.show(p, 1);
              },
            },
          ],
        }),
      );
    }
    /** A lock on the tray that shows a style. */
    const styleItem = (st: string, more: Partial<TraySpec> = {}): TraySpec => ({
      id: 'style:' + st,
      size: 0.62,
      turn: [0, 0, 0],
      obj: () => {
        const h = new Hair('tail', st as StyleId, 1, 0.7); // in the tray it is small: fewer rings do
        h.color(hair().hues, null);
        const m = new Mesh(h.geometry, new Builder().ball(0.1, 0, { seg: 4 }).mesh().material);
        m.geometry.translate(0, 0.32, 0.4);
        m.rotation.y = -1.2;
        const g = new Group();
        g.add(m);
        g.rotation.y = 0;
        return g;
      },
      ...more,
    });
    /** A colour, its light sister and its neighbour round the colour circle: always clear, never mud. */
    const triad = (hex: number): [number, number, number] => {
      tone.setHex(hex).offsetHSL(0.09, 0.04, 0.03);
      return [hex, mixHex(hex, 0xffffff, 0.42), tone.getHex()];
    };
    if (jobs.includes('style')) {
      const hs = hue('style-hue', 3);
      add(
        pick(b, {
          id: 'style',
          icon: 'bn:braid',
          shot: hairS,
          on: rig.parts.head!,
          at: [0.3, 0.3, -0.4],
          sound: 'cloth',
          items: () => {
            const all = b.vary('styles', STYLES, two ? 3 : 4).map((s) => styleItem(s));
            return two
              ? pair(
                  all,
                  hs.map((h) => drop(h)),
                )
              : all;
          },
          enter: () => {
            hair();
            dress.hair();
            mirror.renew();
          },
          show: (id, now) => {
            if (id.startsWith('hue')) recolor(triad(hexes(id)), now);
            else restyle(word(id) as StyleId, now);
            if (!now) flourish();
          },
        }),
      );
    }
    let dyeRun = 0;
    const recolor = (to: [number, number, number], now: boolean): void => {
      const h = hair(),
        from = [...h.hues],
        me = ++dyeRun;
      if (!dress.mane) dress.hair();
      h.hues = to;
      if (now) {
        dress.hair();
        mirror.renew();
        return;
      }
      h.tip = null;
      const st = h.style;
      const M = new Hair('mane', st),
        T = new Hair('tail', st);
      M.change(from, to, 0);
      T.change(from, to, 0);
      dress.mane!.geometry.dispose();
      dress.tail!.geometry.dispose();
      dress.mane!.geometry = M.geometry;
      dress.tail!.geometry = T.geometry;
      mirror.renew();
      b.tween(0.9, (k) => {
        if (me === dyeRun) {
          M.change(from, to, k);
          T.change(from, to, k);
        }
      });
    };
    if (jobs.includes('dye')) {
      const mains = hue('dye', two ? 3 : 4),
        tips = hue('dye-tip', 3);
      let M: Hair | null = null,
        T: Hair | null = null;
      add(
        dip(b, {
          id: 'dye',
          icon: 'bn:dye',
          shot: hairS,
          on: rig.parts.head!,
          at: [0.3, 0.1, -0.5],
          items: () =>
            pair(
              mains.map((h) => drop(h)),
              tips.map((h) => ({ ...styleTip(h), id: 'tip:' + h })),
            ),
          enter: () => {
            hair();
            dress.hair();
            mirror.renew();
          },
          rise: (id, k) => {
            const h = hair();
            if (id.startsWith('hue')) {
              if (k <= 0 || k >= 1) {
                if (k <= 0) recolor(triad(hexes(id)), false);
                else if (h.hues[0] !== hexes(id)) recolor(triad(hexes(id)), true);
              }
              return;
            }
            if (k <= 0 || !M) {
              h.tip = hexes(id);
              dyeRun++;
              M = new Hair('mane', h.style);
              T = new Hair('tail', h.style);
              if (!dress.mane) dress.hair();
              dress.mane!.geometry.dispose();
              dress.tail!.geometry.dispose();
              dress.mane!.geometry = M.geometry;
              dress.tail!.geometry = T.geometry;
              mirror.renew();
            }
            h.tip = hexes(id);
            M.color(h.hues, h.tip, k);
            T!.color(h.hues, h.tip, k);
            if (k >= 1) M = T = null;
          },
        }),
      );
    }
    // ---- The garment ----
    const wear = (): Garment => (look.garment = garment);
    const mini = (kind: string, hex: number): TraySpec => ({
      id: 'kind:' + kind,
      size: 1.02,
      turn: [0.12, -1.2, 0],
      obj: () => {
        const k = new ClothBuilder();
        buildGarment(
          k,
          {
            ...garment,
            kind: kind as GarmentKind,
            hex,
            hem: 'round',
            fabric: garment.fabric === 'fur' ? 'felt' : garment.fabric,
            trim: null,
            sewn: [],
          },
          true,
          true,
        );
        const m = new Mesh(k.build(), mats.flat),
          g = new Group();
        g.add(m, dummy());
        for (const o of g.children) o.position.set(0, -0.95, 0.12);
        const out = new Group();
        out.add(g);
        return out;
      },
    });
    const collarItem = (id: string, h: number): TraySpec => ({
      id: 'collar:' + id,
      size: 0.6,
      turn: [0.35, 0, 0],
      obj: () => {
        const k = new ClothBuilder();
        buildCollar(k, id as CollarId, { fabric: 'silk', hex: h, print: 'plain', hex2: 0xfff6e4 });
        const m = new Mesh(k.build(), mats.flat);
        m.geometry.translate(0, id === 'ruff' ? -1.36 : -1.3, -0.5);
        return m;
      },
    });
    if (jobs.includes('garment')) {
      const ch = hexOf(hue('collar', 1)[0]!), kindsNow = b.vary('kind', GARMENTS, two ? 3 : 4 + (L > 2 ? 1 : 0)), dyes = hue('kinds', kindsNow.length + 1).filter((h) => h !== 'cream').map((h) => hexOf(h));
      add(
        cloth(b, {
          id: 'garment',
          icon: 'bn:cape',
          shot: body,
          on: rig.body,
          at: [0, 1.2, 0],
          items: () => {
            const kinds = kindsNow.map((k, i) => mini(k, dyes[i]!)),
              cs = b.vary('collars', COLLARS, two ? 3 : 2).map((c) => collarItem(c, ch));
            return two ? pair(kinds, cs) : kinds.length > 4 ? kinds : pair(kinds, cs);
          },
          show: (id, now) => {
            if (id.startsWith('collar'))
              look.collar = { id: word(id) as CollarId, fabric: 'silk', hex: ch, print: 'plain', hex2: 0xfff6e4 };
            else {
              // Each in a colour of its own: in one colour they all looked like the same little unicorn.
              wear().kind = word(id) as GarmentKind;
              garment.hex = dyes[kindsNow.indexOf(garment.kind)] ?? garment.hex;
              garment.sewn = [];
            }
            renew();
            if (!now) flourish();
          },
          exit: () => {
            wear();
            if (!look.garment) renew();
          },
        }),
      );
    }
    const cloths = jobs.some((j) => ['snip', 'cloth', 'print', 'stamps', 'sew', 'buttons'].includes(j));
    const ensure = (): void => {
      if (cloths && !look.garment) {
        wear();
        renew();
      }
    };
    if (jobs.includes('snip')) {
      const hem = b.vary(
        'hem',
        HEMS.filter((h) => h !== 'round'),
        1,
      )[0] as HemId;
      let scrap: Mesh | null = null,
        all = 0;
      const take = (): void => {
        scrap?.removeFromParent();
        scrap?.geometry.dispose();
        scrap = null;
      };
      add(
        snip(b, {
          id: 'snip',
          icon: 'bn:scissors',
          shot: hemS,
          on: rig.body,
          out: [1, 0, 0],
          need: 6,
          path: (t, o) => {
            nearHem(garment, t, o);
            o.x += 0.03;
          },
          enter: () => {
            ensure();
            take();
            garment.hem = hem;
            renew();
            const k = new ClothBuilder();
            k.sheet(
              40,
              3,
              (u, w, o) => {
                onGarment(garment.kind, hem, u, 1, v2, 0);
                onGarment(garment.kind, hem === 'long' ? 'long' : 'round', u, 1, v3, hem === 'long' ? 0.16 : 0.26);
                o.lerpVectors(v2, v3, w);
                o.x += 0.008;
              },
              (u, w) => [u * 2, w * 0.3, 0],
              { fabric: 'felt', hex: 0xfffaf0, print: 'stripes', hex2: 0xffd3e2 },
            );
            scrap = new Mesh(k.build(), mats.flat);
            all = scrap.geometry.getIndex()!.count;
            rig.body.add(scrap);
          },
          cover: (a, z) => {
            if (!scrap) return;
            const s = Math.floor((a * all) / 18) * 18,
              e = Math.floor(((1 - z) * all) / 18) * 18;
            scrap.geometry.setDrawRange(s, Math.max(0, e - s));
          },
          end: (now) => {
            garment.hem = hem;
            take();
            renew();
            if (!now) flourish();
          },
        }),
      );
    }
    const fabs = b.vary(
      'fabric',
      FABRICS.filter((f) => f !== 'felt'),
      two ? 3 : Math.min(4, 2 + Math.ceil(L / 2)),
    ) as FabricId[];
    if (jobs.includes('cloth')) {
      const own = ownChoice(b, 1),
        hs = hue('cloth-hue', two ? 3 : 3 + (L > 3 ? 0 : 1));
      add(
        cloth(b, {
          id: 'cloth',
          icon: 'bn:fabric',
          shot: body,
          on: rig.body,
          at: [0.5, 1.0, -0.2],
          items: () =>
            pair(
              [
                ...fabs.slice(0, fabs.length - own.length).map((f) => swatch('fab:' + f, { fabric: f, hex: garment.hex }, mats)),
                // Cloth from the loom or the needles lies among the others.
                ...own.map((o) => ownSwatch(o, mats)),
              ],
              hs.map((h) => drop(h)),
            ),
          enter: ensure,
          show: (id, now) => {
            ensure();
            const mine = id.startsWith('own:') ? own.find((o) => o.id === word(id)) : undefined;
            garment.own = mine ?? null;
            if (mine) garment.fabric = mine.fabric;
            else if (id.startsWith('fab')) garment.fabric = word(id) as FabricId;
            else {
              garment.hex = hexes(id);
              // The samples take the colour on, so that they show what one gets.
              if (!now) tintTray(b, ['fab'], garment.hex);
            }
            renew();
            if (!now) flourish();
          },
        }),
      );
    }
    if (jobs.includes('print')) {
      const ps = b.vary(
          'print',
          PRINTS.filter((p) => p !== 'plain'),
          two ? 3 : 4,
        ) as PrintId[],
        hs = hue('print-hue', 3);
      add(
        cloth(b, {
          id: 'print',
          icon: 'bn:print',
          shot: body,
          on: rig.body,
          at: [0.5, 1.0, -0.2],
          items: () =>
            pair(
              ps.map((p) => swatch('print:' + p, { fabric: 'felt', hex: garment.hex, print: p, hex2: 0xfff6e4 }, mats)),
              hs.map((h) => drop(h)),
            ),
          enter: ensure,
          show: (id, now) => {
            ensure();
            garment.own = null;
            if (id.startsWith('print')) garment.print = word(id) as PrintId;
            else {
              garment.hex2 = hexes(id);
              if (!now) tintTray(b, ['print'], garment.hex, garment.hex2);
              if (garment.print === 'plain') garment.print = ps[0]!;
            }
            renew();
            if (!now) flourish();
          },
        }),
      );
    }
    if (jobs.includes('stamps')) {
      const ss = b.vary('stamp', SHAPE_IDS, two ? 4 : 3) as ShapeId[],
        hs = hue('stamp-hue', two ? 2 : 3);
      const items = (): TraySpec[] =>
        two
          ? [
              stamper(ss[0]!, PAL.sky, { half: 0 }),
              stamper(ss[1]!, PAL.sky, { half: 0 }),
              drop(hs[0]!, { half: 0 }),
              stamper(ss[2]!, PAL.coral, { half: 1 }),
              stamper(ss[3]!, PAL.coral, { half: 1 }),
              drop(hs[1]!, { half: 1 }),
            ]
          : [...ss.map((s) => stamper(s, PAL.coral)), ...hs.map((h, i) => drop(h, { gap: i === 0 }))];
      const press = (p: readonly Print[]): void => {
        garment.sewn = [
          ...garment.sewn.filter((s) => s.button),
          ...p.map(
            (q): Sewn => ({
              shape: SHAPE_IDS.includes(q.shape as ShapeId) ? (q.shape as ShapeId) : 'star',
              hex: hexOf(q.hue),
              u: q.u,
              v: q.v,
              size: 0.13,
            }),
          ),
        ];
      };
      const mid = (o: Vector3): Vector3 => {
        onGarment(garment.kind, garment.hem, 0.5, 0.78, o);
        return rig.body.localToWorld(o);
      };
      add(
        stamp(b, {
          id: 'stamps',
          icon: 'bn:stamp',
          shot: flank,
          first: { shape: ss[0]!, hue: hs[0]! },
          items,
          surface: (x, y, out) => {
            ensure();
            rig.root.updateMatrixWorld(true);
            return touchMesh(b, dress.sheets, x, y, mid(v), out);
          },
          middle: mid,
          place: (i, o) => {
            onGarment(
              garment.kind,
              garment.hem,
              0.16 + ((i * 0.382 + 0.3) % 1) * 0.68,
              0.66 + ((i * 0.618) % 1) * 0.24,
              o,
            );
            return rig.body.localToWorld(o);
          },
          max: 26,
          show: (p, now) => {
            ensure();
            press(p);
            renew();
            if (!now) squash.v += 1.4;
          },
        }),
      );
    }
    if (jobs.includes('sew')) {
      const kind = b.vary('trim', TRIMS, 1)[0] as TrimId,
        h = hexOf(hue('trim-hue', 1)[0]!);
      let band: Mesh | null = null,
        all = 0;
      const take = (): void => {
        band?.removeFromParent();
        band?.geometry.dispose();
        band = null;
      };
      add(
        sew(b, {
          id: 'sew',
          icon: 'bn:needle',
          shot: hemS,
          on: rig.body,
          out: [1, 0, 0],
          need: 7,
          path: (t, o) => {
            nearHem(garment, t, o);
            o.x += 0.05;
          },
          enter: () => {
            ensure();
            take();
            garment.trim = null;
            renew();
            garment.trim = kind;
            garment.trimHex = h;
            const k = new ClothBuilder();
            addTrim(k, garment, 0.64, 1);
            const g = k.build();
            all = g.getIndex()!.count;
            g.addGroup(0, 0, 0);
            g.addGroup(0, 0, 1);
            band = new Mesh(g, [mats.flat, mats.flat]);
            band.frustumCulled = false;
            rig.body.add(band);
          },
          cover: (a, z) => {
            if (!band) return;
            const [p, q] = band.geometry.groups as [{ start: number; count: number }, { start: number; count: number }];
            p.count = Math.floor((a * all) / 3) * 3;
            q.count = Math.floor((z * all) / 3) * 3;
            q.start = all - q.count;
          },
          end: (now) => {
            take();
            garment.trim = kind;
            garment.trimHex = h;
            renew();
            if (!now) flourish();
          },
        }),
      );
    }
    if (jobs.includes('buttons')) {
      const n = two ? 4 : 2 + Math.min(3, L),
        kinds = b.vary('button', SHAPE_IDS, two ? 4 : 5) as ShapeId[],
        hs = hue('button-hue', kinds.length),
        at = Array.from({ length: n }, (_, i) => [0.12 + (0.76 * i) / (n - 1), 0.84] as const);
      /** Small clothes get smaller buttons, so that they never touch. */
      const big = (): number => {
        onGarment(garment.kind, garment.hem, at[0]![0], 0.84, v);
        onGarment(garment.kind, garment.hem, at[1]![0], 0.84, v2);
        return clamp(v.distanceTo(v2) * 0.4, 0.05, 0.105);
      };
      add(
        fit(b, {
          id: 'buttons',
          icon: 'bn:button',
          shot: flank,
          sound: 'squish',
          items: () =>
            kinds.map((s, i) => ({
              id: `btn:${s}-${hs[i]!}`,
              size: 0.55,
              turn: [0.2, -0.3, 0] as V3,
              obj: () =>
                new Builder()
                  .add(shapeBadge(s, 0.46, 0.2, 26), hexOf(hs[i]!))
                  .ball(0.06, 0x6d5f80, { at: [-0.13, 0, 0.2], seg: 8 })
                  .ball(0.06, 0x6d5f80, { at: [0.13, 0, 0.2], seg: 8 })
                  .mesh(),
            })),
          arrive: 0.24,
          places: () =>
            at.map(([u, w], i) => {
              onGarment(garment.kind, garment.hem, u, w, v);
              return { id: 'b' + i, on: rig.body, at: [v.x + 0.03, v.y, v.z] as V3, r: 0.17 };
            }),
          stand: [0, Math.PI / 2, 0],
          enter: ensure,
          put: (p, id, now) => {
            ensure();
            const i = Number(p.id.slice(1)),
              [s, h] = word(id).split('-') as [ShapeId, string],
              [u, w] = at[i]!;
            garment.sewn = [
              ...garment.sewn.filter((q) => !(q.button && Math.abs(q.u - u) < 0.02)),
              { shape: s, hex: hexOf(h), u, v: w, size: big(), button: true },
            ];
            renew();
            if (!now) squash.v += 1.6;
          },
        }),
      );
    }
    // ---- Legs, hat, gems ----
    if (jobs.includes('legs')) {
      const hs = hue('leg-hue', 3),
        fs = b.vary('leg-fabric', ['knit', 'fur', 'velvet', 'sparkle', 'denim'] as const, two ? 3 : 4);
      const ex = (): NonNullable<typeof look.legs> =>
        (look.legs ??= { fabric: 'knit', hex: hexOf(hs[0]!), print: 'plain', hex2: 0xfff6e4 });
      add(
        cloth(b, {
          id: 'legs',
          icon: 'bn:sock',
          shot: { ...body, at: [0.1, 0.75 + rise, 0], w: 3.4, h: 1.8 },
          on: rig.body,
          at: [0.35, 0.45, 0.4],
          items: () =>
            pair(
              fs.map((f) => ({
                id: 'leg:' + f,
                size: 0.27,
                turn: [0.3, 0.2, 0] as V3,
                obj: () => {
                  const k = new ClothBuilder();
                  buildWarmer(k, { fabric: f, hex: hexOf(hs[0]!), print: 'plain', hex2: 0xfff6e4 });
                  const m = new Mesh(k.build(), mats.flat);
                  m.geometry.translate(0, 0.26, 0);
                  return m;
                },
              })),
              hs.map((h) => drop(h)),
            ),
          show: (id, now) => {
            const e = ex();
            if (id.startsWith('leg')) e.fabric = word(id) as FabricId;
            else e.hex = hexes(id);
            renew();
            if (!now) flourish([0, 0.7, 0.4]);
          },
        }),
      );
    }
    const hatIn = b.vary(
      'hat',
      HATS.filter((h) => !(two || jobs.includes('gems')) || h.gems.length > 0).map((h) => h.id),
      two ? 3 : 5,
    );
    // Two children, one hat: one chooses it, the other the stones on it. With a step for the stones it is the last one only.
    const stones = jobs.includes('gems');
    let stone: number | null = null;
    const studded = (): (number | null)[] => (stone === null ? [] : (hatOf(look.hat)?.gems ?? []).map((_g, i, all) => (!stones || i === all.length - 1 ? stone : null)));
    if (jobs.includes('hat'))
      add(
        pick(b, {
          id: 'hat',
          icon: 'bn:crown',
          shot: head,
          on: rig.slots.hat!,
          at: [0, 0.15, 0],
          r: 0.45,
          arrive: 1,
          stand: [-0.2, 0, 0],
          sound: 'seat',
          items: () => [
            ...hatIn.map((id) =>
              model(
                id,
                id === 'princess' ? 0.78 : id === 'sunhat' ? 0.8 : 0.58,
                [0, id === 'princess' ? 0.45 : 0.2, 0],
                hatOf(id)!.build,
                { turn: [0.22, -0.3, 0], ...(two ? { half: 0 as const } : {}) },
              ),
            ),
            ...(two
              ? hue('hat-stone', 3).map((h) => model('gem:' + h, 0.5, [0, 0, 0], (k) => { gem(k, hexOf(h), [0, 0, 0], 0, 0.42); }, { half: 1 }))
              : []),
          ],
          show: (id, now) => {
            if (id.startsWith('gem:')) stone = hexes(id);
            else look.hat = id;
            if (!hatOf(look.hat)?.gems.length && two) look.hat = hatIn[0]!;
            look.gems = studded();
            dress.hats();
            mirror.renew();
            if (!now) {
              flourish([-0.3, 2.9, 0.5]);
              b.sfx('note', 0.6, 1.3);
            }
          },
        }),
      );
    if (jobs.includes('gems')) {
      const hs = hue('gem-hue', 6);
      add(
        fit(b, {
          id: 'gems',
          icon: 'bn:gem',
          shot: { ...head, at: [-0.5, 2.55 + rise, 0.3], w: 2.3, h: 1.3 },
          sound: 'clink',
          arrive: 0.16,
          items: () =>
            hs.slice(0, two ? 6 : 5).map((h) => ({
              id: 'gem:' + h,
              size: 0.5,
              obj: () => {
                const k = new Builder();
                gem(k, hexOf(h), [0, 0, 0], 0, 0.42);
                return k.mesh();
              },
            })),
          places: () => {
            const h = hatOf(look.hat) ?? HATS[0]!;
            return h.gems.slice(0, two && jobs.includes('hat') ? -1 : undefined).map((_g, i) => {
              const p = gemAt(h, i);
              return { id: 'g' + i, on: rig.slots.hat!, at: [p[0], p[1], p[2]] as V3, r: 0.1 };
            });
          },
          enter: () => {
            if (!hatOf(look.hat)?.gems.length) {
              look.hat = 'crown';
              dress.hats();
              mirror.renew();
            }
          },
          put: (p, id, now) => {
            look.gems[Number(p.id.slice(1))] = hexes(id);
            for (let i = 0; i < look.gems.length; i++) look.gems[i] ??= null;
            dress.hats();
            mirror.renew();
            if (!now) squash.v += 1;
          },
        }),
      );
    }
    // ---- Twirl ----
    const bell = new Builder()
      .tube(0.2, 0.24, 0.1, PAL.cream, { at: [0, 0.05, 0], seg: 22 })
      .lathe(
        [
          [0.17, 0.1],
          [0.15, 0.14],
          [0.13, 0.26],
          [0.06, 0.34],
          [0, 0.35],
        ],
        PAL.sun,
        { seg: 22 },
      )
      .ball(0.045, PAL.coral, { at: [0, 0.37, 0], seg: 10 })
      .mesh();
    bell.position.set(-1.35, 0, 1.0);
    bell.visible = false;
    b.table.add(bell);
    add(
      test(b, {
        id: 'twirl',
        icon: 'bn:twirl',
        shot: { ...body, at: [0.1, 1.62, 0], w: 4.0, h: 3.1 },
        lever: {
          on: bell,
          at: [0, 0.22, 0],
          r: 0.62,
          show: (_p, kick) => {
            bell.visible = true;
            bell.scale.set(2 + kick * 0.2, 2 - kick * 0.32, 2 + kick * 0.2);
          },
        },
        start: () => {
          spinning = 5.2;
          hop = 1;
          b.sfx('tada', 0.7);
        },
        run: (t, dt, push) => {
          spinning = damp(spinning, push * 5.5, 0.55, dt);
          if (t % 0.3 < dt && spinning > 0.5)
            b.fx.star(v.set(Math.sin(t * 5) * 1.1, 0.5 + (t % 2), Math.cos(t * 5) * 1.1), {
              n: 2,
              size: 0.07,
              out: 0.4,
              up: 0.8,
            });
        },
        cheer: () => {
          hop = Math.max(hop, 0.9);
          b.host.sound.play('whinny', { gain: 0.5 });
        },
      }),
    );

    const headP = rig.parts.head!,
      tail = rig.parts.tail!,
      eyes = rig.parts.eyes;
    let walk = 0;
    return {
      steps,
      update(dt) {
        const t = b.time,
          calm = b.reduced ? 0.3 : 1,
          id = b.step ? steps[b.index]!.id : '';
        if (id) want = face[id] ?? LEFT;
        if (id !== 'twirl') spinning *= Math.exp(-3 * dt);
        if (spinning > 0.35) {
          yaw += spinning * dt * calm;
        } else if (b.phase !== 'depart') yaw += turn(yaw, want) * (1 - Math.exp(-4.5 * dt));
        dress.flare = clamp(spinning / 5, 0, 1);
        if (hop > 0) {
          hop -= dt * 1.8;
          if (hop <= 0) squash.v -= 3;
        }
        const q = clamp(squash.step(0, dt), -1, 1),
          up = hop > 0 ? Math.sin(clamp(hop, 0, 1) * Math.PI) * 0.36 * calm : 0;
        rig.root.rotation.y = yaw;
        stage.children[1]!.rotation.y = yaw;
        rig.root.position.y = rise + up + Math.abs(Math.sin(walk * 9)) * 0.12 * (walk > 0 ? 1 : 0);
        rig.body.scale.set(1 - q * 0.035, 1 + q * 0.05 + Math.sin(t * 1.7) * 0.005, 1 - q * 0.035);
        const busy = id === 'gems' || id === 'hat' || id === 'comb' || id === 'plait' ? 0.25 : 1;
        headP.rotation.set(
          Math.sin(t * 0.9) * 0.035 * busy,
          Math.sin(t * 0.43) * 0.14 * busy,
          Math.sin(t * 0.7) * 0.03 * busy,
        );
        tail.rotation.y = Math.sin(t * 1.2) * 0.1 * busy;
        tail.rotation.x = Math.sin(t * 0.8) * 0.04 * busy;
        if (eyes) {
          const k = (t % 4.3) / 0.17;
          eyes.scale.y = k < 1 ? 1 - Math.sin(k * Math.PI) * 0.88 : 1;
        }
        for (const [i, n] of ['legFL', 'legFR', 'legBL', 'legBR'].entries()) {
          const o = rig.parts[n];
          if (o)
            o.rotation.x =
              walk > 0
                ? Math.sin(walk * 18 + (i === 1 || i === 2 ? Math.PI : 0)) * 0.5
                : damp(o.rotation.x, up > 0.05 ? 0.35 : 0, 12, dt);
        }
        rig.sync();
        dress.update(dt);
        mirror.update();
      },
      arrive: {
        sec: 1.9,
        run: (k) => {
          const d = easeInOut(clamp(k / 0.85, 0, 1));
          rig.root.position.x = 3.6 * (1 - d);
          walk = k < 0.85 ? k * 1.9 + 0.001 : 0;
          yaw = want = LEFT;
          if (k >= 1) squash.v -= 2;
        },
      },
      depart: {
        sec: 1.9,
        run: (k) => {
          hop = k < 0.05 ? 1 : hop;
          rig.body.rotation.x = Math.sin(clamp((k - 0.35) / 0.65, 0, 1) * Math.PI) * 0.2;
          yaw += turn(yaw, -0.4) * 0.08;
        },
      },
      result: () => JSON.parse(JSON.stringify(look)) as unknown,
      dispose: () => {
        dress.dispose();
      },
    };
    function styleTip(h: string): TraySpec {
      return {
        id: 'tip:' + h,
        size: 0.52,
        obj: () =>
          new Builder()
            .cone(0.2, 0.42, 0xd6a878, { at: [0, -0.02, 0], rot: [Math.PI, 0, 0], seg: 16 })
            .ball(0.25, hexOf(h), { at: [0, 0.2, 0], scale: [1, 0.8, 1], seg: 18 })
            .ball(0.13, hexOf(h), { at: [0.05, 0.42, 0], seg: 14 })
            .mesh(),
      };
    }
  },
};
const mixHex = (a: number, b: number, k: number): number => {
  let o = 0;
  for (const s of [16, 8, 0]) {
    const x = (a >> s) & 255,
      y = (b >> s) & 255;
    o |= Math.round(x + (y - x) * k) << s;
  }
  return o;
};

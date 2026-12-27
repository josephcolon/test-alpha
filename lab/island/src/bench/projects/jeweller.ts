/**
 * The jeweller. A grey stone is tapped until it opens and shows its crystal, dusty shells are rubbed
 * until they shine, beads run onto the string, wire bends into a crown, and lines scratched into a
 * medal turn into flowers. Every visit makes another piece: a necklace, a tiara or a medal.
 */
import { Group, Mesh, Vector3, type Object3D } from 'three';
import type { Who } from '../../core/types.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, toyMat } from '../../render/toy.ts';
import { addIcon } from '../../ui/icons.ts';
import type { Bench } from '../bench.ts';
import { finale } from '../crafts/finale.ts';
import { Hero, withCraft } from '../crafts/hero.ts';
import { drawn, drop as fall, planJobs, swap } from '../crafts/parts.ts';
import { Dull, Geode, Wire, cushion, cutStone } from '../crafts/stones.ts';
import { HUES, hexOf, model } from '../items.ts';
import { BEADS, TIARA_GEMS, buildBead, buildPendant, buildTiara, readBeads, readTiara, wireAt, type Beads, type Crafts, type Pendant, type Tiara } from '../looks/craft.ts';
import { TOP, shade } from '../rooms-craft.ts';
import { SHAPE_IDS, shapeBadge, tubeThrough, type ShapeId } from '../shapes.ts';
import { profile, scribe } from '../steps/draw.ts';
import { cloth, cover, effort, fit, hammer, string } from '../steps/index.ts';
import { mix } from '../steps/mix.ts';
import { TOOLS, type ToolSpec } from '../tools.ts';
import type { TraySpec } from '../tray.ts';
import type { Project, ProjectDef, Shot, StepDef, V3 } from '../types.ts';

addIcon('bn:geode', '<path d="M10 38c0-16 10-26 22-26s22 10 22 26-8 18-22 18S10 54 10 38z" fill="#a8a2b4"/><path d="M22 38l5-12 5 7 5-9 6 14-11 11z" fill="#b48cf0"/><path d="M27 26l5 7-10 5z" fill="#d6bffa"/>');
addIcon('bn:polish', '<path d="M32 54C14 48 8 30 10 18c10-4 34-4 44 0 2 12-4 30-22 36z" fill="#ff9fc4"/><path d="M32 52V17M22 48l-6-30M42 48l6-30" stroke="#ffd3e4" stroke-width="4" stroke-linecap="round"/><path d="M50 40l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#ffd23f"/>');
addIcon('bn:wire', '<path d="M8 50h48" stroke="#ffc94d" stroke-width="7" stroke-linecap="round"/><path d="M8 48c2-20 8-20 12-6s8-28 12-28 8 42 12 28 10-14 12 6" stroke="#ffc94d" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>');
addIcon('bn:engrave', '<circle cx="30" cy="34" r="22" fill="#ffc94d"/><circle cx="30" cy="34" r="16" fill="#7cc8ee"/><path d="M30 22c6 8 6 16 0 24-6-8-6-16 0-24zM18 34c8-6 16-6 24 0-8 6-16 6-24 0z" fill="#fff0c0"/><path d="M42 24L56 8" stroke="#8a94a8" stroke-width="6" stroke-linecap="round"/>');
addIcon('bn:medal', '<path d="M18 6l14 20L46 6" stroke="#ff8a7a" stroke-width="8" fill="none"/><circle cx="32" cy="40" r="18" fill="#ffc94d"/><circle cx="32" cy="40" r="11" fill="#fff0c0"/>');

type Kind = 'necklace' | 'tiara' | 'medal';
const PLAN: Record<Kind, { jobs: readonly string[]; always: readonly string[] }> = {
  necklace: { jobs: ['geode', 'polish', 'thread', 'shape', 'enamel', 'engrave', 'wear'], always: ['thread', 'shape', 'engrave', 'wear'] },
  tiara: { jobs: ['shape', 'geode', 'polish', 'beat', 'bend', 'gems', 'wear'], always: ['shape', 'bend', 'gems', 'wear'] },
  medal: { jobs: ['geode', 'shape', 'beat', 'enamel', 'engrave', 'gems', 'wear'], always: ['shape', 'engrave', 'wear'] },
};
const METALS: Record<string, number> = { gold: PAL.sun, silver: 0xdfe5f2, rose: 0xf7b59c };
const v = new Vector3(), Q = Math.PI / 2;
const word = (id: string): string => id.slice(id.indexOf(':') + 1);
/** A pointed burin. */
const POINT: ToolSpec = { id: 'point', grip: 'glide', lean: [0.7, 0.5, 0], build: (k) => { k.tube(0.02, 0.006, 0.2, 0xd3d8e6, { at: [0, 0, 0.1], rot: [Q, 0, 0], seg: 8 }).ball(0.09, PAL.lilac, { at: [0, 0, 0.27], scale: [1, 1, 1.4], seg: 14 }); } };
const CLOTH: ToolSpec = { id: 'cloth', grip: 'follow', build: (k) => { k.ball(0.2, PAL.sky, { at: [0, 0, 0.08], scale: [1.1, 0.8, 0.45], seg: 14 }); for (let i = 0; i < 5; i++) k.ball(0.09, i % 2 ? 0xa9dcf6 : PAL.sky, { at: [Math.cos(i * 1.26) * 0.17, Math.sin(i * 1.26) * 0.12, 0.07], scale: [1, 1, 0.6], seg: 8 }); } };

interface Piece { kind: Kind; who: Who; neck: Beads | null; tiara: Tiara | null }
const craftOf = (p: Piece): Crafts => (p.kind === 'tiara' ? { tiara: p.tiara } : { neck: p.neck });
function readPiece(d: unknown): Piece {
  const x = (d && typeof d === 'object' ? d : {}) as Partial<Piece>, kind: Kind = x.kind === 'tiara' || x.kind === 'medal' ? x.kind : 'necklace';
  const seven = ['round-ff9fc4', 'shell-fff3d8', 'round-7cc8ee', 'star-ffc94d', 'round-7cc8ee', 'shell-fff3d8', 'round-ff9fc4'];
  return {
    kind,
    who: x.who === 'truck' ? 'truck' : 'unicorn',
    neck: readBeads(x.neck) ?? { beads: seven, pendant: { shape: 'heart', metal: PAL.sun, enamel: PAL.sky, gem: PAL.pink, lines: [], turns: 5 } },
    tiara: readTiara(x.tiara) ?? { metal: PAL.sun, wire: [1, 0.55, 0.3, 0.6, 0.35, 0.15, 0.35, 0.15, 0.1], gems: [PAL.pink, PAL.sky, PAL.sky, PAL.mint, PAL.mint, null, null] },
  };
}
/** Beads in a curve, from (−w, 0) down to `deep` and up again. */
const curve = (t: number, wide: number, deep: number): V3 => [(t - 0.5) * 2 * wide, -Math.sin(t * Math.PI) * deep, 0];

export const jeweller: ProjectDef = {
  id: 'jeweller',
  who: 'unicorn',
  room: 'gems',
  show: (c): Object3D => {
    const p = readPiece(c), k = new Builder();
    if (p.kind === 'tiara') {
      cushion(k, PAL.lilac);
      buildTiara(k, p.tiara!, 0.72, 0, 1.25);
    } else {
      // On a velvet board, leaning back.
      k.box(1.3, 1.35, 0.12, 0.1, 0x8f7fd0, { at: [0, 0.72, -0.12], rot: [-0.12, 0, 0], seg: 2 }).box(0.9, 0.1, 0.5, 0.04, PAL.wood, { at: [0, 0.05, -0.1] });
      const n = p.neck!, m = n.beads.length;
      if (p.kind === 'necklace') n.beads.forEach((id, i) => { const q = curve((i + 0.5) / m, 0.46, 0.42), y = 1.2 + q[1]; buildBead(k, id, [q[0], y, 0.01 - (y - 0.72) * 0.12], 0.15); });
      else k.add(tubeThrough([[-0.4, 1.3, 0, 0.05], [0, 0.95, 0.05, 0.05], [0.4, 1.3, 0, 0.05]], 14, 6), PAL.coral);
      if (n.pendant) buildPendant(k, n.pendant, [0, p.kind === 'medal' ? 0.6 : 0.5, 0.08], p.kind === 'medal' ? 0.32 : 0.22, true);
    }
    return k.mesh(undefined, false);
  },
  home(is, result) {
    const r = result as Partial<Piece> | null;
    if (!r || (!r.neck && !r.tiara)) return null;
    const p = readPiece(r);
    is.looks.set(p.who, withCraft(is.looks.get(p.who), craftOf(p)), true);
    return p.who;
  },
  build,
};

function build(b: Bench): Project {
  const two = b.players === 2, L = b.level, stage = new Group(), steps: StepDef[] = [];
  const kind: Kind = typeof b.store['~kind'] === 'string' && b.store['~kind'] in PLAN ? (b.store['~kind'] as Kind) : b.vary('kind', ['necklace', 'tiara', 'medal'] as const, 1)[0]!;
  b.store['~kind'] = kind;
  const plan = PLAN[kind], jobs = planJobs<string>(b, plan.jobs, plan.always, [6, 6, 7, 7, 7]), has = (j: string): boolean => jobs.includes(j);
  stage.position.set(0, TOP, 0);
  b.table.add(stage);
  const hues = b.varyHues('gem', HUES, 6).map(hexOf), secret = hues[5]!;
  const p: Piece = { kind, who: kind === 'medal' ? 'truck' : 'unicorn', neck: null, tiara: null };
  const plate: Pendant = { shape: 'dot', metal: PAL.sun, enamel: hexOf(b.varyHues('enamel', HUES, 1)[0]!), gem: null, lines: [], turns: Number(b.vary('turns', ['4', '5', '6', '8'], 1)[0]) };
  const crown: Tiara = { metal: PAL.sun, wire: [0.35, 0.3, 0.25, 0.2, 0.2, 0.15, 0.12, 0.1, 0.08], gems: [null, null, null, null, null, null, null] };
  const wide: Shot = { at: [0, TOP + 0.62, 0], yaw: 0, pitch: 0.16, w: 2.7, h: 1.6 };
  const here = (id: string): boolean => b.project?.steps[b.index]?.id === id;
  const finds: { shape: 'shell' | 'stone' | 'star'; hex: number }[] = b.vary('finds', ['shell', 'stone', 'star'] as const, 2).map((shape, i) => ({ shape, hex: hues[3 + i]! }));
  const clean = (): void => { for (const o of [...stage.children]) stage.remove(o); };

  const add: Record<string, () => void> = {
    // ---- A stone like any other, until it opens ----
    geode: () => {
      const rocks = (two ? [-0.72, 0.72] : [0]).map((x) => { const g = new Geode(secret); g.root.position.set(x, 0.42, 0.1); return g; });
      steps.push(effort(b, {
        id: 'geode', icon: 'bn:geode', shot: { ...wide, at: [0, TOP + 0.5, 0], w: two ? 3.1 : 2.2, h: 1.35 }, motion: 'tap', tool: TOOLS.hammer, sound: 'bonk', need: 9, fine: 1,
        enter: () => { clean(); for (const g of rocks) { stage.add(g.root); fall(b, g.root, 0.42); } },
        spots: () => rocks.map((g, i) => ({
          on: stage, at: [g.root.position.x, 0.62, 0.42] as V3, out: [0, 0.6, 1] as V3, r: 0.4, half: i as 0 | 1,
          show: (q, kick) => g.show(q, kick),
          notch: (n) => b.noteUp(n, 0.5),
          end: (now) => {
            if (now) return;
            b.sfx('tada', 0.6, 1.1);
            b.fx.star(g.root.getWorldPosition(v), { n: 16, size: 0.07, out: 1.5, up: 1.6, spread: 0.3 });
          },
        })),
        sparks: (bb, s) => bb.fx.dot(s.world, { n: 5, color: [0xb8b2c4, 0x9a94a8], size: 0.03, out: 0.8, up: 0.8, fall: 0.8, life: 0.6 }),
      }));
    },
    // ---- Dust off ----
    polish: () => {
      const things = finds.map((f, i) => { const d = new Dull(f.shape, f.hex); d.mesh.position.set(i ? 0.68 : -0.68, 0.62, 0.1); d.mesh.rotation.x = -0.15; return d; }), n = things[0]!.cells.length;
      steps.push(cover(b, {
        id: 'polish', icon: 'bn:polish', shot: { ...wide, at: [0, TOP + 0.62, 0], w: 3.0, h: 1.5 }, on: stage, r: 0.18, out: [0, 0, 1], tool: CLOTH, sound: 'scrub',
        cells: () => things.flatMap((d) => d.cells.map((c): V3 => [c[0] + d.mesh.position.x, c[1] + 0.62, 0.4])),
        show: (i, k) => things[Math.floor(i / n)]!.shine(i % n, k),
        hit: (i, at) => { if (i % 4 === 0) b.fx.star(at, { n: 1, size: 0.05, out: 0.4, up: 0.5 }); },
        enter: () => { clean(); for (const d of things) stage.add(d.mesh); },
        update: () => things.forEach((d, i) => { d.mesh.rotation.y = Math.sin(b.time * 1.2 + i * 2) * 0.08; }),
      }));
    },
    // ---- What it is made of, and for whom ----
    shape: () => {
      const m = new Mesh(new Builder().build().geometry, toyMat);
      m.castShadow = true;
      const shapes = b.vary('shape', SHAPE_IDS.filter((s) => s !== 'moon' && s !== 'star'), two ? 2 : 3) as ShapeId[], metals = two ? ['gold', 'rose'] : ['gold', 'silver', 'rose'];
      const again = (now: boolean): void => {
        const k = new Builder();
        if (kind === 'tiara') { cushion(k, p.who === 'truck' ? PAL.sky : PAL.lilac); buildTiara(k, { ...crown, gems: [] }, 0.7, 0, 1.4); }
        else buildPendant(k, { ...plate, enamel: shade(plate.metal, 1.25) }, [0, 0.72, 0], 0.46, true);
        swap(m, k.build().geometry);
        if (!now) b.tween(0.4, (q) => m.scale.setScalar(1 + Math.sin(q * Math.PI) * 0.08));
      };
      const metalItem = (id: string): TraySpec => model('metal:' + id, 0.46, [0, 0, 0], (k) => { for (let i = 0; i < 3; i++) k.box(0.7, 0.24, 0.34, 0.07, METALS[id]!, { at: [i === 2 ? 0 : (i - 0.5) * 0.36, i === 2 ? 0.26 : 0, i === 2 ? 0 : (i - 0.5) * 0.3], rot: [0, i * 0.3, 0], seg: 2 }); });
      steps.push(cloth(b, {
        id: 'shape', icon: kind === 'tiara' ? 'bn:crown' : 'bn:medal', shot: { ...wide, at: [0, TOP + 0.7, 0] }, on: stage, at: [0, 0.75, 0.2], r: 0.6, arrive: 0.5, sound: 'clank',
        items: () => {
          const a = kind === 'tiara' ? (['unicorn', 'truck'] as const).map((w) => model('who:' + w, 0.6, [0, 0, 0], (k) => little(k, w))) : shapes.map((s) => model('cut:' + s, 0.5, [0, 0, 0], (k) => k.add(shapeBadge(s, 0.52, 0.2, 40), PAL.lilac, { at: [0, 0, -0.08] })));
          const z = metals.map(metalItem);
          return two ? [...a.map((q) => ({ ...q, half: 1 as const })), ...z.map((q) => ({ ...q, half: 0 as const }))] : [...a, ...z.map((q, i) => ({ ...q, gap: i === 0 }))];
        },
        enter: () => { clean(); stage.add(m); again(true); },
        show: (id, now) => {
          const w = word(id);
          if (id.startsWith('metal:')) crown.metal = plate.metal = METALS[w] ?? PAL.sun;
          else if (id.startsWith('who:')) p.who = w === 'truck' ? 'truck' : 'unicorn';
          else plate.shape = w as ShapeId;
          again(now);
        },
      }));
    },
    // ---- Hammered smooth on the anvil ----
    beat: () => {
      const lump = new Group(), anvil = drawn((k) => k.box(1.5, 0.22, 0.7, 0.08, 0x9aa3b8, { at: [0, 0.36, 0], seg: 2 }).box(0.6, 0.26, 0.5, 0.06, 0x8791a8, { at: [0, 0.14, 0] }).cone(0.2, 0.5, 0x9aa3b8, { at: [0.95, 0.38, 0], rot: [0, 0, -Q], seg: 12 }));
      let metal: Mesh | null = null;
      const xs = two ? [-0.4, 0.4] : [-0.42, 0, 0.42], done = xs.map(() => 0);
      lump.position.set(0, 0.5, 0);
      steps.push(hammer(b, {
        id: 'beat', icon: 'bn:mallet', shot: { ...wide, at: [0, TOP + 0.4, 0], w: 2.2, h: 1.2, pitch: 0.35 }, need: two ? 6 : 4,
        enter: () => { clean(); metal = drawn((k) => { for (let i = 0; i < 9; i++) k.ball(0.17, i % 2 ? crown.metal : shade(crown.metal, 1.15), { at: [(i / 8 - 0.5) * 1.1, 0.08 + (i % 3) * 0.03, Math.sin(i * 2) * 0.05], seg: 12 }); }); lump.add(metal); stage.add(anvil, lump); },
        spots: () => xs.map((x, i) => ({
          on: stage, at: [x, 0.7, 0.05] as V3, out: [0, 1, 0.3] as V3, r: 0.26,
          show: (q, kick) => {
            done[i] = q;
            const all = done.reduce((s, d) => s + d, 0) / done.length;
            lump.scale.set(1 + all * 0.24, 1 - all * 0.72 - kick * 0.05, 1 + all * 0.5);
          },
          notch: (n) => b.noteUp(n + i * 2, 0.5),
        })),
      }));
    },
    // ---- Wire that follows the finger, the same on both sides ----
    bend: () => {
      const wire = { it: null as Wire | null }, K = 1.55, Y = 0.55, R = 0.42, base = new Group();
      steps.push(profile(b, {
        id: 'bend', icon: 'bn:wire', shot: { at: [0, TOP + 0.85, 0], yaw: 0, pitch: 0.06, w: 2.6, h: 1.75 }, on: stage, n: 17, min: 0, max: 1, twin: (i) => 16 - i, sound: 'ratchet',
        first: () => Array.from({ length: 17 }, (_, i) => crown.wire[Math.abs(i - 8)]!),
        at: (i, value, q) => { const a = ((i - 8) / 8) * 1.45; q.set(Math.sin(a) * R * K, Y + (0.1 + value * 0.62) * K, Math.cos(a) * R * K); },
        enter: () => {
          clean();
          wire.it = new Wire(crown.metal);
          wire.it.mesh.position.y = Y;
          base.clear();
          base.add(drawn((k) => { cushion(k, p.who === 'truck' ? PAL.sky : PAL.lilac); k.ring(R * K, 0.05, crown.metal, { at: [0, Y + 0.08, 0], rot: [Q, 0, 0], seg: 40 }); }));
          stage.add(base, wire.it.mesh);
        },
        show: (line) => {
          for (let i = 0; i < 9; i++) crown.wire[i] = Math.round(line[8 + i]! * 100) / 100;
          wire.it?.draw(crown, R, K, 0.045);
        },
      }));
    },
    // ---- Stones: into the crown, or one in the middle of the medal ----
    gems: () => {
      const K = 1.55, Y = 0.55, back = new Group(), set = new Group(), n = kind === 'medal' ? 1 : L > 3 || two ? 7 : 5;
      steps.push(fit(b, {
        id: 'gems', icon: 'bn:gem', shot: kind === 'medal' ? { ...wide, at: [0, TOP + 0.7, 0], w: 2.2, h: 1.5 } : { at: [0, TOP + 0.85, 0], yaw: 0, pitch: 0.06, w: 2.5, h: 1.75 }, end: 'tick', arrive: 0.32, sound: 'seat',
        items: () => (has('geode') ? [secret, ...hues.slice(0, two ? 5 : 4)] : hues.slice(0, two ? 6 : 5)).slice(0, two ? 6 : 5).map((h, i) => model((kind === 'medal' && two && i % 2 ? 'rim:' : 'gem:') + h, 0.46, [0, 0, 0], (k) => {
          if (kind !== 'medal' || !two || i % 2 === 0) { cutStone(k, h, 0.46); return; }
          for (let j = 0; j < 6; j++) k.ball(0.15, h, { at: [Math.sin(j * 1.047) * 0.34, Math.cos(j * 1.047) * 0.34, 0], seg: 12 });
        })),
        places: () => TIARA_GEMS.slice(0, n).map((s, i) => {
          if (kind === 'medal') return { id: 'g0', on: stage, at: [0, 0.72, 0.16] as V3, r: 0.3 };
          wireAt(crown, s, 0.44, v);
          return { id: 'g' + i, on: stage, at: [v.x * K, Y + v.y * K, v.z * K] as V3, r: 0.17, half: two ? ((s > 0 || (s === 0 && b.seed % 2)) ? 1 : 0) as 0 | 1 : undefined };
        }),
        // Two children and one medal: the big stone is hers, the little ones round it are his.
        enter: () => {
          clean();
          back.clear();
          back.add(drawn((k) => {
            if (kind === 'medal') { buildPendant(k, plate, [0, 0.72, 0], 0.5, true); return; }
            cushion(k, p.who === 'truck' ? PAL.sky : PAL.lilac);
            buildTiara(k, crown, Y, 0, K);
          }));
          stage.add(back, set);
        },
        put: (q, item) => {
          const i = Number(q.id.slice(1)), hex = Number(word(item));
          if (item.startsWith('rim:')) {
            plate.rim = hex;
            const plain = back.children[0] as Mesh | undefined, k = new Builder();
            buildPendant(k, { ...plate, gem: null }, [0, 0.72, 0], 0.5, true);
            if (plain) swap(plain, k.build().geometry);
            return;
          }
          if (kind === 'medal') plate.gem = hex;
          else crown.gems[i] = hex;
          const old = set.children.find((c) => c.userData.i === i);
          if (old) set.remove(old);
          const s = kind === 'medal' ? 0 : TIARA_GEMS[i]!, m = drawn((k) => cutStone(k, hex, 0.15));
          m.position.set(...q.at);
          m.rotation.y = s * 1.45;
          m.userData.i = i;
          set.add(m);
        },
      }));
    },
    // ---- Beads ----
    thread: () => {
      const n = two ? 10 : 7 + Math.min(3, Math.floor(L / 2)), kinds = b.vary('bead', BEADS, 4), deep = 0.62, wideS = 0.95, y = 1.32;
      const ids = [...finds.filter(() => has('polish')).map((f) => (f.shape === 'stone' ? 'round' : f.shape) + '-' + hex6(f.hex)), ...(has('geode') ? ['heart-' + hex6(secret)] : []), ...kinds.map((k, i) => k + '-' + hex6(hues[i]!))].slice(0, two ? 6 : 6);
      const posts = drawn((k) => { for (const s of [-1, 1]) k.tube(0.045, 0.06, y, PAL.woodDark, { at: [s * (wideS + 0.08), y / 2, 0], seg: 10 }).ball(0.1, PAL.sun, { at: [s * (wideS + 0.08), y + 0.03, 0], seg: 12 }).tube(0.2, 0.24, 0.07, PAL.wood, { at: [s * (wideS + 0.08), 0.035, 0], seg: 14 }); k.add(tubeThrough(Array.from({ length: 13 }, (_, i) => { const q = curve(i / 12, wideS, deep); return [q[0], y + q[1], 0, 0.014] as const; }), 40, 5), 0xfff6e4); });
      steps.push(string(b, {
        id: 'thread', icon: 'bn:beads', shot: { ...wide, at: [0, TOP + 0.78, 0], w: 2.6, h: 1.55 }, on: stage, slots: n, r: 0.16, sound: 'bead',
        slot: (i) => { const q = curve(0.07 + ((i + 0.5) / n) * 0.86, wideS, deep); return [q[0], y + q[1], 0]; },
        open: (h) => [h ? wideS : -wideS, y, 0],
        items: () => ids.map((q) => model(q, 0.46, [0, 0, 0], (k) => buildBead(k, q, [0, 0, 0], 0.92, 18))),
        bead: (q) => drawn((k) => buildBead(k, q, [0, 0, 0], 0.23, 14)),
        enter: () => { clean(); stage.add(posts); },
      }));
    },
    // ---- A colour for the enamel, mixed by hand ----
    enamel: () => {
      const cup = drawn((k) => k.lathe([[0.3, 0], [0.56, 0.12], [0.66, 0.38], [0.7, 0.41], [0.64, 0.4], [0.54, 0.14], [0, 0.08]], 0xf7f0ff, { seg: 30 }).ring(0.67, 0.04, PAL.sun, { at: [0, 0.4, 0], rot: [Q, 0, 0], seg: 30 }));
      let back: Mesh | null = null, seen = -1;
      steps.push(mix(b, {
        id: 'enamel', icon: 'bn:mix', shot: { at: [0, TOP + 0.62, 0], yaw: 0, pitch: 0.6, w: 2.5, h: 1.5 }, on: stage, at: [0, 0.32, 0], r: 0.6, base: 0xfaf6ff,
        enter: () => { clean(); stage.add(cup); },
        tone: (hex, _k, now) => {
          plate.enamel = hex;
          if (now || !here('enamel') || (hex === seen && back)) return;
          // The plate hangs over the cup and takes the colour on.
          seen = hex;
          back?.removeFromParent();
          back = drawn((q) => buildPendant(q, { ...plate, lines: [], gem: null }, [0, 0, 0], 0.3, true));
          back.position.set(-1.15, 0.75, -0.2);
          back.rotation.x = -0.4;
          stage.add(back);
        },
        exit: clean,
      }));
    },
    // ---- Lines that become flowers ----
    engrave: () => {
      const face = new Mesh(new Builder().build().geometry, toyMat), hang = new Group();
      face.castShadow = true;
      const again = (): void => {
        const k = new Builder();
        buildPendant(k, { ...plate, gem: null }, [0, 0, 0], 0.6, true);
        swap(face, k.build().geometry);
      };
      hang.position.set(0, 0.82, 0);
      hang.add(face, drawn((k) => k.box(0.1, 0.5, 0.06, 0.02, PAL.coral, { at: [-0.09, 0.98, -0.02], rot: [0, 0, 0.3] }).box(0.1, 0.5, 0.06, 0.02, PAL.sun, { at: [0.09, 0.98, -0.02], rot: [0, 0, -0.3] })));
      const tone = b.varyHues('tone', HUES, two ? 4 : 5);
      steps.push(scribe(b, {
        id: 'engrave', icon: 'bn:engrave', shot: { at: [0, TOP + 0.85, 0], yaw: 0, pitch: 0.02, w: 2.0, h: 1.6 }, on: hang, z: 0.12, r: 0.43, turns: plate.turns, max: 46,
        enter: () => { clean(); stage.add(hang); again(); },
        items: () => [...(has('enamel') ? Object.keys(METALS).slice(0, two ? 2 : 3).map((m) => model('metal:' + m, 0.42, [0, 0, 0], (k) => k.ring(0.32, 0.1, METALS[m]!, { seg: 24 }), two ? { half: 0 } : {})) : []), ...(has('enamel') ? (two ? tone.slice(2) : []) : tone).map((h) => tone.indexOf(h)).map((i) => [tone[i]!, two && i > 1 ? 1 : 0] as const).map(([h, ink]) => model((ink ? 'ink:' : 'hue:') + h, 0.46, [0, 0, 0], (k) => k.lathe([[0.34, 0], [0.42, 0.34], [0.36, 0.36], [0, 0.28]], 0xf7f0ff, { at: [0, -0.18, 0], seg: 18 }).tube(0.36, 0.34, 0.05, hexOf(h), { at: [0, 0.13, 0], seg: 20 }), { turn: [0.7, 0, 0], ...(two ? { half: ink as 0 | 1 } : {}) }))],
        // Two children: one colours the plate, the other the lines.
        picked: (_h, g, q) => { if (g === 'metal') plate.metal = METALS[q] ?? plate.metal; else if (g === 'ink') plate.ink = hexOf(q); else plate.enamel = hexOf(q); b.store['~tone'] = [plate.metal, plate.enamel, ...(plate.ink === undefined ? [] : [plate.ink])]; again(); b.sfx('drip', 0.6, 1.2); },
        show: (lines) => { plate.lines = [...lines]; if (hang.parent) again(); },
        update: () => { hang.rotation.y = Math.sin(b.time * 0.8) * 0.05; },
        exit: () => { const t = b.store['~tone']; if (Array.isArray(t)) { plate.metal = Number(t[0]) || plate.metal; plate.enamel = Number(t[1]) || plate.enamel; if (typeof t[2] === 'number') plate.ink = t[2]; } },
      }));
    },
    wear: () => {
      steps.push(end.def);
    },
  };
  let hero: Hero | null = null;
  const finished = (): Piece => {
    if (kind === 'tiara') p.tiara = { ...crown, wire: [...crown.wire], gems: [...crown.gems] };
    else {
      const kept = b.store['thread:beads'], beads = Array.isArray(kept) ? kept.filter((q): q is string => typeof q === 'string') : [];
      p.neck = { beads: kind === 'medal' ? [] : beads, pendant: { ...plate, lines: [...plate.lines] } };
    }
    return p;
  };
  const end = finale(b, {
    id: 'wear', icon: 'bn:twirl', shot: { at: [0, TOP + (kind === 'necklace' ? 0.9 : 1.02), 0], yaw: 0, pitch: 0.1, w: 2.7, h: kind === 'necklace' ? 1.95 : 2.2 }, stage, at: [0, 0.22, 0.8],
    enter: clean,
    parcel: () => drawn((k) => { k.box(0.7, 0.3, 0.55, 0.09, 0x8f7fd0, { seg: 2 }).box(0.72, 0.05, 0.57, 0.02, PAL.sun, { at: [0, 0.04, 0] }).ball(0.07, PAL.sun, { at: [0, 0.03, 0.3], seg: 10 }); }),
    cast: () => {
      hero = new Hero(b, p.who, p.who === 'unicorn' ? -0.3 : 0.35);
      hero.root.scale.setScalar(p.who === 'unicorn' ? 0.6 : 0.54);
      hero.root.position.set(0, 0, -0.1);
      return { hero };
    },
    wear: () => hero?.wear(withCraft(b.host.look(p.who), craftOf(finished()))),
  });
  for (const j of jobs) add[j]?.();
  return {
    steps,
    update: (dt) => end.update(dt),
    result: () => { const q = finished(); return { kind, who: q.who, neck: q.neck, tiara: q.tiara }; },
    dispose: () => end.dispose(),
  };
}
const hex6 = (n: number): string => n.toString(16).padStart(6, '0');
/** Whose crown it will be: a small head. */
function little(k: Builder, who: Who): void {
  if (who === 'unicorn') {
    k.ball(0.42, 0xffffff, { at: [0, -0.05, 0], seg: 18 }).ball(0.26, 0xffdfe8, { at: [0, -0.22, 0.25], scale: [1.1, 0.85, 1], seg: 14 }).cone(0.08, 0.38, PAL.sun, { at: [0, 0.48, 0.16], rot: [0.35, 0, 0], seg: 10 });
    for (const s of [-1, 1]) k.eye(0.09, [s * 0.2, 0.02, 0.35], { rot: [-0.05, s * 0.45, 0] }).cone(0.11, 0.24, 0xffffff, { at: [s * 0.28, 0.35, 0], rot: [0, 0, -s * 0.35], seg: 8 });
  } else {
    k.box(0.95, 0.7, 0.7, 0.15, PAL.sun, { at: [0, -0.08, 0], seg: 2 }).box(0.78, 0.34, 0.1, 0.06, 0xd9edf7, { at: [0, 0.03, 0.34] }).box(1.0, 0.1, 0.76, 0.05, 0xfff6e4, { at: [0, 0.32, 0] });
    for (const s of [-1, 1]) k.eye(0.09, [s * 0.18, 0.03, 0.38]).ball(0.1, 0xfff6e4, { at: [s * 0.32, -0.3, 0.34], seg: 8 });
  }
}

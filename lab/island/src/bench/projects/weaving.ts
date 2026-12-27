/**
 * The loom. Wool is fluffed and spun, coloured in the pot, and then the shuttle flies: one throw, one
 * row, in whatever yarn and pattern is in hand just now. The cloth becomes a cape, a flag or a picnic
 * rug, and it stays on the shelf of fabrics for every other project.
 */
import { Group, Mesh, Vector3, type Object3D } from 'three';
import { clamp, easeInOut } from '../../core/math.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, toyMat } from '../../render/toy.ts';
import { addIcon } from '../../ui/icons.ts';
import type { Bench } from '../bench.ts';
import { Animal, KINDS } from '../crafts/animal.ts';
import { finale } from '../crafts/finale.ts';
import { Hero, withCraft } from '../crafts/hero.ts';
import { CROSS_IDS, drawn, drop as fall, embroidered, hanging, motifTile, ownBoard, planJobs, recolor, sampleOwn, swap, weaveTile } from '../crafts/parts.ts';
import { keepFabric } from '../fabrics.ts';
import { HUES, drop, hexOf, mixedId, model } from '../items.ts';
import { FabricMats } from '../looks/fabric.ts';
import { readOwn, type Own } from '../looks/own.ts';
import { TOP, shade, woolBall } from '../rooms-craft.ts';
import { effort } from '../steps/effort.ts';
import { StitchField, WEAVE_IDS, loom, weftPillow } from '../steps/grid.ts';
import { drive, pick, stamp, touchMesh, type DriveSpec, type Print } from '../steps/index.ts';
import { mix } from '../steps/mix.ts';
import { TOOLS } from '../tools.ts';
import type { TraySpec } from '../tray.ts';
import type { Project, ProjectDef, Shot, StepDef } from '../types.ts';

addIcon('bn:loom', '<rect x="10" y="8" width="44" height="8" rx="4" fill="#d6a878"/><rect x="10" y="48" width="44" height="8" rx="4" fill="#d6a878"/><path d="M18 16v32M26 16v32M38 16v32M46 16v32" stroke="#fff3d8" stroke-width="4"/><path d="M14 44h36M14 36h36" stroke="#ff8a7a" stroke-width="6" stroke-linecap="round"/><path d="M14 28h26" stroke="#7cc8ee" stroke-width="6" stroke-linecap="round"/>');
addIcon('bn:wheel', '<circle cx="32" cy="30" r="21" fill="none" stroke="#d6a878" stroke-width="7"/><path d="M32 10v40M12 30h40" stroke="#e9c194" stroke-width="4"/><circle cx="32" cy="30" r="6" fill="#ff8a7a"/><path d="M14 58h36" stroke="#b9824f" stroke-width="6" stroke-linecap="round"/>');
addIcon('bn:mix', '<path d="M8 28h48c0 18-10 28-24 28S8 46 8 28z" fill="#fff3d8"/><ellipse cx="32" cy="28" rx="24" ry="7" fill="#c9b0f7"/><path d="M36 28L50 6" stroke="#d6a878" stroke-width="6" stroke-linecap="round"/><circle cx="16" cy="12" r="6" fill="#ff6f6f"/><circle cx="30" cy="8" r="5" fill="#ffd23f"/>');
addIcon('bn:tassel', '<path d="M8 12h48" stroke="#ff8a7a" stroke-width="9" stroke-linecap="round"/><path d="M18 18v30M32 18v36M46 18v30" stroke="#ffc94d" stroke-width="9" stroke-linecap="round"/>');
addIcon('bn:cross', '<rect x="8" y="8" width="48" height="48" rx="10" fill="#fff3d8"/><path d="M20 18h8v8h8v-8h8v8h4v8h-8v8h-8v6h-4v-6h-4v-8h-8v-8h4z" fill="#ff7f9f"/>');
addIcon('bn:wool', '<circle cx="32" cy="32" r="22" fill="#ff9fc4"/><path d="M14 24c10-6 26-6 36 2M12 36c12-6 28-4 38 4M24 12c-4 12-2 28 6 40" stroke="#e87fae" stroke-width="4" fill="none" stroke-linecap="round"/>');
addIcon('bn:woven', '<path d="M22 8h20l12 44c-14 6-30 6-44 0z" fill="#7cc8ee"/><path d="M18 26h28M15 38h34" stroke="#ffc94d" stroke-width="5"/>');

const THINGS = ['cape', 'flag', 'rug'] as const;
type Thing = (typeof THINGS)[number];
const JOBS = ['thing', 'card', 'spin', 'dye', 'weave', 'stitch', 'tassels', 'try'] as const;
const W = 16, CELL = 0.106, ROW = 0.085, LOW = 0.24;
const v = new Vector3();

/** What it will be, small: for choosing, and to stand beside the door. */
function thingModel(k: Builder, id: Thing, own: Own, y = 0): void {
  if (id === 'rug') {
    ownBoard(k, own, 1.5, 1.1, (x, q, back, o) => o.set(x, y + (back ? 0.02 : 0.05) + Math.sin(x * 5) * 0.012, -q));
    k.lathe([[0.17, 0], [0.24, 0.2], [0.21, 0.22]], PAL.wood, { at: [0.36, y + 0.05, -0.2], seg: 12 }).ring(0.18, 0.025, PAL.woodDark, { at: [0.36, y + 0.24, -0.2], arc: Math.PI, seg: 10 }).ball(0.09, PAL.coral, { at: [0.3, y + 0.26, -0.16], seg: 8 }).ball(0.09, PAL.leaf, { at: [0.43, y + 0.26, -0.22], seg: 8 });
    return;
  }
  const x0 = id === 'flag' ? -0.5 : 0;
  k.tube(0.05, 0.05, 1.45, PAL.cream, { at: [x0, y + 0.72, 0], seg: 8 }).tube(0.26, 0.3, 0.08, PAL.wood, { at: [x0, y + 0.04, 0], seg: 14 }).ball(0.1, PAL.sun, { at: [x0, y + 1.5, 0], seg: 10 });
  if (id === 'flag') ownBoard(k, own, 1.05, 0.72, (x, q, back, o) => o.set(x + 0.06, y + 1.05 + q, Math.sin(x * 6) * 0.07 + (back ? -0.008 : 0.008)));
  else {
    // A cape on a stand, clasped in front.
    ownBoard(k, own, 1, 1, (x, q, back, o) => { const t = 0.5 - q, a = Math.PI + x * 4.7, r = (0.13 + t * 0.36) * (1 + Math.sin(x * 26) * 0.05 * t) - back * 0.008; o.set(-Math.sin(a) * r, y + 1.3 - t * 1.0, Math.cos(a) * r); });
    k.ball(0.07, PAL.sun, { at: [0, y + 1.27, 0.14], seg: 8 });
  }
}
const showWeaving = (c: Record<string, unknown>): Object3D => {
  const k = new Builder();
  thingModel(k, THINGS.includes(c.thing as Thing) ? (c.thing as Thing) : 'cape', readOwn(c.own) ?? sampleOwn('felt'));
  return k.mesh(undefined, false);
};

export const weaving: ProjectDef = {
  id: 'weaving',
  who: 'unicorn',
  room: 'wool',
  show: showWeaving,
  home(is, result) {
    const r = result as { thing?: Thing; own?: unknown }, own = readOwn(r?.own);
    if (!own) return null;
    if (r.thing === 'flag') {
      is.looks.set('truck', withCraft(is.looks.get('truck'), { flag: own }));
      return 'truck';
    }
    if (r.thing !== 'cape') return null;
    is.looks.set('unicorn', { ...(is.looks.get('unicorn') ?? { v: 1 }), garment: capeOf(own) }, true);
    return 'unicorn';
  },
  build,
};
const capeOf = (own: Own): Record<string, unknown> => ({ kind: 'cape', hem: 'scallop', fabric: 'felt', hex: own.hues[0], print: 'plain', hex2: 0xfff6e4, trim: 'fringe', trimHex: own.hues[own.hues.length - 1], sewn: [], own });

function build(b: Bench): Project {
  const jobs = planJobs(b, JOBS, ['thing', 'spin', 'weave', 'try'], [6, 6, 7, 7, 7]), two = b.players === 2, L = b.level, H = 11 + L;
  const mats = new FabricMats(), stage = new Group(), steps: StepDef[] = [], has = (j: (typeof JOBS)[number]): boolean => jobs.includes(j);
  stage.position.set(0, TOP, 0);
  b.table.add(stage);
  const wide: Shot = { at: [0, TOP + 0.75, 0], yaw: 0, pitch: 0.16, w: 3.1, h: 1.75 };
  let thing: Thing = 'cape', base: Own = sampleOwn('felt'), own = base, yarn = 0xfff3d8;
  let first: number | null = null;
  const id = 'w' + b.seed, warpHue = b.varyHues('warp', HUES, 1)[0]!;

  // ---- What shall it be? ----
  const form = new Mesh(new Builder().build().geometry, toyMat);
  form.castShadow = form.receiveShadow = true;
  const plain = sampleOwn('felt', 0xfff8ea, 0xf6e6cc, 0xefd9b8);
  steps.push(pick(b, {
    id: 'thing', icon: 'bn:woven', shot: wide, on: stage, at: [0, 0.7, 0], r: 0.6, arrive: 0.6, sound: 'cloth',
    // Two children: one says what it will be, the other brings the first colour.
    items: () => [...b.vary('thing', THINGS, 3).map((t) => model(t, 0.85, [0, t === 'rug' ? 0.1 : 0.75, 0], (k) => thingModel(k, t, sampleOwn('felt', t === 'cape' ? PAL.pink : t === 'flag' ? PAL.sky : PAL.mint)), { ...(t === 'rug' ? { turn: [0.9, -0.3, 0] as const } : {}), ...(two ? { half: 0 as const } : {}) })), ...(two ? b.varyHues('firsthue', HUES, 3).map((h) => ballItem(h, 1)) : [])],
    enter: () => { stage.add(form); },
    show: (i, now) => {
      if (i.startsWith('hue:')) {
        const h = i.slice(4), to = has('dye') ? 1 : 2, was = weaveHues.indexOf(h);
        if (was >= 0) weaveHues[was] = weaveHues[to]!;
        weaveHues[to] = h;
        first = hexOf(h);
      } else thing = i as Thing;
      const k = new Builder();
      thingModel(k, thing, first === null ? plain : sampleOwn('felt', first, 0xf6e6cc, 0xefd9b8));
      swap(form, k.build().geometry);
      if (!now) b.tween(0.4, (q) => form.scale.setScalar(0.7 + 0.3 * easeInOut(q) + Math.sin(q * Math.PI) * 0.12));
    },
    exit: () => { form.removeFromParent(); },
  }));

  // ---- Wool: brushed until it is a cloud, then spun ----
  if (has('card')) {
    const clouds = [-0.62, 0.62].map((x) => { const m = drawn((k) => { for (let i = 0; i < 16; i++) { const a = i * 2.4, y = (i / 15) * 2 - 1, r = Math.sqrt(1 - y * y) * 0.3; k.ball(0.17, i % 3 ? 0xfffaf0 : 0xf3e8d6, { at: [Math.cos(a) * r, y * 0.22, Math.sin(a) * r], seg: 8 }); } }); m.position.set(x, 0.3, 0.1); return m; });
    const curls = clouds.map((m) => { const c = drawn((k) => { for (let i = 0; i < 9; i++) k.ring(0.09, 0.035, 0xe9d9bf, { at: [Math.sin(i * 2.1) * 0.24, (i / 9 - 0.5) * 0.4, 0.22 + Math.cos(i) * 0.05], rot: [i, i * 2, 0], seg: 8 }); }); m.add(c); return c; });
    steps.push(effort(b, {
      id: 'card', icon: 'bn:comb', shot: { ...wide, at: [0, TOP + 0.4, 0], w: 2.6, h: 1.3 }, motion: 'rub', tool: TOOLS.comb, sound: 'combing', need: 7,
      enter: () => { stage.add(...clouds); },
      exit: () => { for (const m of clouds) m.removeFromParent(); },
      spots: () => clouds.map((m, i) => ({
        on: stage, at: [m.position.x, 0.42, 0.42] as const, out: [0, 0.5, 1] as const, r: 0.36,
        show: (p, kick) => {
          m.scale.set(0.8 + p * 0.45 + kick * 0.03, 0.62 + p * 0.75 - kick * 0.05, 0.8 + p * 0.4);
          m.position.y = 0.24 + p * 0.14;
          curls[i]!.scale.setScalar(Math.max(0.001, 1 - p));
        },
      })),
      sparks: (bb, s) => bb.fx.dot(s.world, { n: 4, color: 0xfffaf0, size: 0.05, out: 0.5, up: 0.7, fall: -0.03, life: 0.9, spread: 0.2 }),
    }));
  }
  if (has('spin')) steps.push(spinning(b, stage, two, L, wide));

  // ---- A colour nobody else has ----
  if (has('dye')) {
    const pot = drawn((k) => { k.lathe([[0.3, 0], [0.62, 0.1], [0.72, 0.42], [0.76, 0.46], [0.7, 0.44], [0.6, 0.12], [0, 0.06]], PAL.sky, { seg: 30 }).ring(0.73, 0.045, PAL.cream, { at: [0, 0.45, 0], rot: [Math.PI / 2, 0, 0], seg: 30 }); });
    const skein = drawn((k) => { for (let i = 0; i < 4; i++) k.ring(0.2 + i * 0.02, 0.05, 0xffffff, { at: [0, 0, (i - 1.5) * 0.06], scale: [0.8, 1.35, 1], seg: 20 }); });
    skein.position.set(0, 1.25, -0.35);
    recolor(skein, 0xfffaf0);
    steps.push(mix(b, {
      id: 'dye', icon: 'bn:mix', shot: { at: [0, TOP + 0.62, 0], yaw: 0, pitch: 0.62, w: 2.6, h: 1.55 }, on: stage, at: [0, 0.36, 0], r: 0.66, base: 0xf4fbff,
      enter: () => { stage.add(pot, skein); },
      tone: (hex, k) => { yarn = hex; recolor(skein, hex); skein.position.y = 1.25 - Math.sin(clamp(k, 0, 1) * Math.PI) * 0.45; },
      exit: () => { for (const o of [...stage.children]) if (o !== form) stage.remove(o); },
    }));
  }

  // ---- The loom ----
  const frame = new Group(), cloth = new Group(), warp = hexOf(warpHue), pillow = weftPillow(CELL, ROW);
  frame.rotation.x = -0.14;
  const comb = drawn((k) => { k.box(2.0, 0.09, 0.12, 0.04, PAL.coral, { at: [0, 0.16, 0.06], seg: 2 }).box(1.86, 0.06, 0.08, 0.03, PAL.coral, { at: [0, -0.02, 0.06] }); for (let i = 0; i <= 16; i++) k.box(0.02, 0.17, 0.03, 0.008, 0xfff6e4, { at: [(i - 8) * CELL, 0.06, 0.06] }); });
  const boats = [0, 1].map(() => {
    const g = new Group(), hull = drawn((k) => k.ball(0.5, PAL.wood, { scale: [0.62, 0.19, 0.19], seg: 14 }).box(0.3, 0.06, 0.12, 0.03, PAL.woodDark, { at: [0, 0.05, 0.03] })), coil = drawn((k) => k.ball(0.075, 0xffffff, { at: [0, 0.03, 0.075], scale: [1.7, 1, 1], seg: 10 }));
    g.add(hull, coil);
    return { g, coil };
  });
  const buildFrame = (): void => {
    const k = new Builder();
    for (const s of [-1, 1]) k.box(0.13, 1.85, 0.16, 0.05, PAL.wood, { at: [s * 1.03, 0.92, 0], seg: 2 }).box(0.16, 0.1, 0.7, 0.04, PAL.woodDark, { at: [s * 1.03, 0.05, 0.05], seg: 2 }).ball(0.1, PAL.sun, { at: [s * 1.03, 1.9, 0], seg: 12 });
    k.tube(0.1, 0.1, 2.0, warp, { at: [0, 1.66, 0], rot: [0, 0, Math.PI / 2], seg: 14 }).tube(0.09, 0.09, 2.0, PAL.wood, { at: [0, LOW - 0.1, 0], rot: [0, 0, Math.PI / 2], seg: 12 });
    for (let i = 0; i < W; i++) k.tube(0.014, 0.014, 1.5, shade(warp, 1.35), { at: [(i - 7.5) * CELL, 0.92, 0], seg: 4 });
    frame.add(k.mesh(), cloth, comb);
  };
  const weaveHues = b.varyHues('yarn', HUES.filter((h) => h.id !== warpHue), two ? 4 : 4), pats = b.vary('weave', WEAVE_IDS, two ? 2 : 2);
  steps.push(loom(b, {
    id: 'weave', icon: 'bn:loom', shot: { at: [0, TOP + 0.86, 0], yaw: 0, pitch: 0.1, w: 3.0, h: 1.95 }, name: id, w: W, h: H, on: frame, warp, reach: 1.2,
    items: () => {
      const hues = has('dye') ? [mixedId(yarn), ...weaveHues.slice(0, 3)] : weaveHues;
      if (!two) return [...hues.map((h) => ballItem(h)), ...pats.map((p, i) => ({ ...weaveTile(p), gap: i === 0 }))];
      return ([0, 1] as const).flatMap((h) => [ballItem(hues[h * 2]!, h), ballItem(hues[h * 2 + 1]!, h), { ...weaveTile(pats[h]!), half: h }]);
    },
    field: () => {
      const f = new StitchField(pillow, W, H, (x, y, o) => o.set((x - 7.5) * CELL, LOW + y * ROW, (x + y) % 2 ? 0.03 : 0.012));
      cloth.add(f.mesh);
      return f;
    },
    enter: () => {
      if (!frame.children.length) buildFrame();
      stage.add(frame);
      frame.add(boats[0]!.g);
      if (two) frame.add(boats[1]!.g);
      fall(b, frame, 0);
    },
    rowY: (r) => LOW + r * ROW,
    beat: (k, y) => { comb.position.y = y + 0.36 - k * 0.3; comb.position.z = 0.03 + k * 0.03; },
    shuttle: (h, x, y, hex, lift) => {
      const o = boats[h]!;
      o.g.position.set(x * 1.24, y + 0.06 + (h ? 0.0 : 0.0), 0.16 + lift * 0.08);
      o.g.rotation.z = Math.sin(b.time * 2 + h) * 0.05 * (1 - lift);
      recolor(o.coil, hex);
    },
    done: (o) => {
      base = own = o;
      frame.removeFromParent();
    },
  }));

  // ---- Off the loom: it hangs on a rod ----
  const rack = new Group(), rod = drawn((k) => { k.tube(0.045, 0.045, 2.2, PAL.wood, { at: [0, 1.62, 0], rot: [0, 0, Math.PI / 2], seg: 10 }); for (const s of [-1, 1]) k.ball(0.09, PAL.sun, { at: [s * 1.1, 1.62, 0], seg: 12 }).tube(0.04, 0.05, 1.62, PAL.woodDark, { at: [s * 1.02, 0.81, -0.08], seg: 8 }).box(0.12, 0.08, 0.6, 0.03, PAL.woodDark, { at: [s * 1.02, 0.04, -0.05] }); });
  let sheet: Mesh | null = null;
  rack.add(rod);
  const CW = 1.75, CH = 1.12;
  const hang = (): void => {
    sheet?.removeFromParent();
    sheet?.geometry.dispose();
    sheet = hanging(own, mats, CW, CH);
    sheet.position.set(0, 1.6, 0.05);
    rack.add(sheet);
  };
  const rackIn = (instant: boolean): void => {
    hang();
    if (rack.parent) return;
    stage.add(rack);
    if (!instant) fall(b, rack, 0);
  };
  const rackShot: Shot = { at: [0, TOP + 0.92, 0], yaw: 0, pitch: 0.1, w: 2.8, h: 1.7 };
  if (has('stitch')) {
    const ms = b.vary('motif', CROSS_IDS, two ? 4 : 3), hs = b.varyHues('motif-hue', HUES.filter((q) => !weaveHues.includes(q.id) && q.id !== warpHue), two ? 2 : 3);
    const sew = (p: readonly Print[]): void => {
      own = embroidered(base, p.map((q) => ({ shape: q.shape, hex: hexOf(q.hue), u: q.u, v: q.v })), id);
      hang();
    };
    steps.push(stamp(b, {
      id: 'stitch', icon: 'bn:cross', shot: rackShot, max: 8, first: { shape: ms[0]!, hue: hs[0]! },
      items: () => {
        rackIn(false);
        return two
          ? ([0, 1] as const).flatMap((h) => [{ ...motifTile(ms[h * 2]!, PAL.coral), half: h }, { ...motifTile(ms[h * 2 + 1]!, PAL.coral), half: h }, ballItem(hs[h]!, h)])
          : [...ms.map((m) => motifTile(m, PAL.coral)), ...hs.map((h, i) => ({ ...ballItem(h), gap: i === 0 }))];
      },
      surface: (x, y, out) => !!sheet && (sheet.updateWorldMatrix(true, false), touchMesh(b, [sheet], x, y, stage.localToWorld(v.set(0, 1.05, 0.05)), out)),
      middle: (o) => stage.localToWorld(o.set(0, 1.05, 0.08)),
      place: (i, o) => stage.localToWorld(o.set((((i * 5) % 7) / 6 - 0.5) * CW * 0.62, 1.05 + (((i * 3) % 4) / 3 - 0.5) * CH * 0.45, 0.08)),
      show: (p) => { if (!sheet) rackIn(true); sew(p); },
    }));
  }
  if (has('tassels')) {
    const n = two ? 6 : 3 + Math.ceil(L / 2), tufts = Array.from({ length: n }, (_, i) => {
      const m = drawn((k) => { k.ball(0.06, 0xffffff, { at: [0, -0.02, 0], seg: 10 }); for (let j = 0; j < 7; j++) k.pill(0.02, 0.2, 0xffffff, { at: [Math.sin(j * 0.9) * 0.04, -0.17, Math.cos(j * 0.9) * 0.04], rot: [Math.cos(j * 0.9) * -0.12, 0, Math.sin(j * 0.9) * 0.12], seg: 5 }); });
      m.position.set(((i + 0.5) / n - 0.5) * CW, 0, 0.05);
      return m;
    });
    const at = 1.6 - CH;
    steps.push(drive(b, {
      id: 'tassels', icon: 'bn:tassel', shot: { at: [0, TOP + 0.62, 0], yaw: 0, pitch: 0.08, w: 2.7, h: 1.35 }, sound: 'cloth',
      enter: () => {
        rackIn(false);
        tufts.forEach((m, i) => { recolor(m, own.hues[i % own.hues.length]!); rack.add(m); });
      },
      drives: (): DriveSpec[] => tufts.map((m) => ({
        mode: 'pull', on: stage, at: [m.position.x, at, 0.08], r: 0.26, need: 1, dir: [0, -1, 0],
        show: (pos, p) => { m.position.y = at - pos * 0.12; m.scale.set(1 + p * 0.25 - pos * 0.2, 0.35 + p * 0.75 + pos * 0.6, 1 + p * 0.25 - pos * 0.2); },
        end: (now) => { if (!now) b.sfx('bead', 0.9, 1 + m.position.x * 0.25); },
      })),
      exit: (now) => { if (now) { rackIn(true); tufts.forEach((m, i) => { recolor(m, own.hues[i % own.hues.length]!); rack.add(m); }); } },
    }));
  }

  // ---- And now it is used ----
  let hero: Hero | null = null, guests: Animal[] = [];
  const end = finale(b, {
    id: 'try', icon: 'bn:twirl', shot: { at: [0, TOP + 0.9, 0], yaw: 0, pitch: 0.12, w: 2.8, h: 2.0 }, stage, at: [0, 0.2, 0.75], sec: 4,
    enter: () => { rack.removeFromParent(); },
    parcel: () => drawn((k) => { k.tube(0.2, 0.2, 0.9, own.hues[0]!, { rot: [0, 0, Math.PI / 2], seg: 16 }); for (let i = 0; i < 4; i++) k.tube(0.205, 0.205, 0.1, own.hues[(i + 1) % own.hues.length]!, { at: [-0.33 + i * 0.22, 0, 0], rot: [0, 0, Math.PI / 2], seg: 16 }); }),
    cast: () => {
      if (thing === 'rug') guests = b.vary('guests', KINDS, 2).map((q, i) => { const a = new Animal(q, null, i * 2); a.root.scale.setScalar(0.56); a.root.position.set(i ? 0.95 : -0.95, 0, -0.3); a.root.rotation.y = i ? -0.5 : 0.5; return a; });
      else {
        hero = new Hero(b, thing === 'cape' ? 'unicorn' : 'truck', thing === 'cape' ? -0.95 : 0.6);
        hero.root.scale.setScalar(thing === 'cape' ? 0.58 : 0.5);
        hero.root.position.set(0, 0, -0.05);
      }
      return { hero, animals: guests };
    },
    wear: () => {
      if (hero) {
        const was = b.host.look(hero.who);
        hero.wear(thing === 'cape' ? { ...((was as object) ?? { v: 1 }), garment: capeOf(own) } : withCraft(was, { flag: own }));
      } else picnic();
    },
  });
  steps.push(end.def);
  const picnic = (): void => {
    const m = drawn((k) => { ownBoard(k, own, 1.9, 1.35, (x, q, back, o) => o.set(x, 0.02 + (back ? 0 : 0.02) + Math.sin(x * 4) * 0.008, -q)); });
    m.position.z = 0.15;
    const food = drawn((k) => { k.tube(0.26, 0.22, 0.04, PAL.white, { at: [0, 0.06, 0.2], seg: 18 }); for (let i = 0; i < 5; i++) k.ball(0.07, [PAL.coral, PAL.sun, PAL.leaf, PAL.pink, PAL.orange][i]!, { at: [Math.sin(i * 1.26) * 0.12, 0.13, 0.2 + Math.cos(i * 1.26) * 0.12], seg: 9 }); });
    stage.add(m, food);
    guests.forEach((g, i) => b.tween(0.7, (k) => { g.root.position.x = (i ? 1 : -1) * (0.95 - 0.38 * easeInOut(k)); g.root.position.y = Math.abs(Math.sin(k * Math.PI * 2)) * 0.12; }, () => g.joy()));
  };
  return {
    steps,
    update: (dt) => end.update(dt),
    result: () => {
      const t = (b.store.thing as { it?: Record<string, string> } | undefined)?.it?.[''] ?? 'cape';
      const made = { thing: t, own: { ...own, id } };
      if (b.phase === 'depart') keepFabric(b.host.save, made.own);
      return made;
    },
    dispose: () => { end.dispose(); mats.dispose(); pillow.dispose(); },
  };
}
const ballItem = (hue: string, half?: 0 | 1): TraySpec => ({
  ...drop(hue, half === undefined ? {} : { half }),
  size: 0.46,
  obj: () => { const k = new Builder(); woolBall(k, 0.42, hexOf(hue), [0, 0, 0], 16); return k.mesh(); },
});
/** The spinning wheel: one child turns it, the other feeds the wool. Alone, the wheel is all there is to do. */
function spinning(b: Bench, stage: Group, two: boolean, level: number, wide: Shot): StepDef {
  const g = new Group(), wheel = new Group(), hub: [number, number] = [0.42, 0.78];
  g.add(drawn((k) => {
    k.box(1.9, 0.09, 0.34, 0.04, PAL.wood, { at: [-0.1, 0.26, 0], rot: [0, 0, 0.06], seg: 2 });
    for (const [x, z] of [[-0.85, 0.12], [-0.85, -0.12], [0.75, 0]] as const) k.tube(0.035, 0.05, 0.28, PAL.woodDark, { at: [x, 0.12, z], seg: 8 });
    for (const z of [-0.11, 0.11]) k.tube(0.03, 0.04, 0.55, PAL.woodDark, { at: [hub[0], 0.53, z], seg: 8 });
    k.tube(0.03, 0.04, 0.5, PAL.woodDark, { at: [-0.62, 0.48, 0], seg: 8 }).tube(0.02, 0.02, 0.36, 0xc3cade, { at: [-0.62, 0.74, 0.1], rot: [Math.PI / 2, 0, 0], seg: 6 });
  }));
  wheel.add(drawn((k) => {
    k.ring(0.54, 0.05, PAL.coral, { seg: 36 }).ring(0.46, 0.02, PAL.cream, { seg: 30 }).tube(0.1, 0.1, 0.14, PAL.sun, { rot: [Math.PI / 2, 0, 0], seg: 14 });
    for (let i = 0; i < 8; i++) k.tube(0.018, 0.026, 0.46, i % 2 ? PAL.cream : PAL.sun, { at: [Math.sin(i * 0.785) * 0.28, Math.cos(i * 0.785) * 0.28, 0], rot: [0, 0, -i * 0.785], seg: 6 });
    k.ball(0.075, PAL.sky, { at: [0, 0.4, 0.12], seg: 12 });
  }));
  wheel.position.set(hub[0], hub[1], 0);
  const bobbin = drawn((k) => { for (let i = 0; i < 5; i++) k.ring(0.16, 0.06, 0xfff3dc, { at: [0, 0, (i - 2) * 0.045], seg: 16 }); }), cloud = drawn((k) => { for (let i = 0; i < 14; i++) { const a = i * 2.4, y = (i / 13) * 2 - 1, r = Math.sqrt(1 - y * y) * 0.24; k.ball(0.15, 0xfffaf0, { at: [Math.cos(a) * r, y * 0.3, Math.sin(a) * r], seg: 8 }); } });
  const thread = drawn((k) => k.tube(0.012, 0.012, 1, 0xfff3dc, { at: [0, -0.5, 0], seg: 5 }));
  bobbin.position.set(-0.62, 0.74, 0.12);
  cloud.position.set(-1.05, 1.12, 0.1);
  thread.position.set(-1.0, 1.0, 0.1);
  thread.rotation.z = 0.97;
  thread.scale.y = 0.46;
  g.add(wheel, bobbin, cloud, thread);
  let a = 0, z = two ? 0 : 1;
  const grown = (): void => {
    const p = two ? (a + z) / 2 : a;
    bobbin.scale.set(0.45 + p * 0.85, 0.45 + p * 0.85, 1);
    cloud.scale.setScalar(1.1 - p * 0.72);
  };
  return drive(b, {
    id: 'spin', icon: 'bn:wheel', shot: { ...wide, at: [-0.15, TOP + 0.66, 0], w: 2.9, h: 1.5 }, sound: 'purr',
    enter: () => { stage.add(g); fall(b, g, 0); },
    exit: () => g.removeFromParent(),
    drives: () => {
      const turnIt: DriveSpec = { mode: 'turn', on: stage, at: [hub[0], hub[1], 0.1], r: 0.5, need: 6 + level, half: 1, show: (pos, p) => { wheel.rotation.z = -pos; bobbin.rotation.z = -pos * 2; a = p; grown(); }, beat: () => b.fx.dot(stage.localToWorld(v.set(-0.62, 0.9, 0.2)), { n: 1, color: 0xfffaf0, size: 0.03, out: 0.2, up: 0.3, fall: 0, life: 0.7 }) };
      if (!two) return [turnIt];
      return [{ mode: 'pull', on: stage, at: [-1.05, 1.12, 0.3], r: 0.4, need: 6, dir: [0.6, -0.8, 0], half: 0, show: (pos, p) => { cloud.position.set(-1.05 + pos * 0.12, 1.12 - pos * 0.16, 0.1); z = p; grown(); } }, turnIt];
    },
  });
}

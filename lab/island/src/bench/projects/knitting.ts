/**
 * Knitting: the yarn is pulled from the skein into a ball, the stitches pop along the needles under
 * the finger and the cloth slides down; the colour may change at any stitch, and small pictures turn
 * up by themselves. A pompom is wound and cut until it jumps open. Then it snows, and it is warm.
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
import { drawn, drop as fall, ownBoard, planJobs, recolor, sampleOwn, swap } from '../crafts/parts.ts';
import { keepFabric } from '../fabrics.ts';
import { HUES, hexOf, model } from '../items.ts';
import { buildCap, stitched } from '../looks/craft.ts';
import { FabricMats } from '../looks/fabric.ts';
import { plainOutfit, readOutfit, type Outfit } from '../looks/outfit.ts';
import { ownMain, readOwn, type Own } from '../looks/own.ts';
import { TOP, shade, woolBall } from '../rooms-craft.ts';
import { MOTIF_IDS, StitchField, knit, knitLoop } from '../steps/grid.ts';
import { cloth, drive, pick, row, sew, snip, type DriveSpec } from '../steps/index.ts';
import type { Seam } from '../steps/effort.ts';
import type { TraySpec } from '../tray.ts';
import type { Project, ProjectDef, Shot, StepDef } from '../types.ts';

addIcon('bn:needles', '<path d="M8 52L42 14M56 52L22 14" stroke="#d6a878" stroke-width="6" stroke-linecap="round"/><circle cx="8" cy="54" r="5" fill="#ff8a7a"/><circle cx="56" cy="54" r="5" fill="#ff8a7a"/><rect x="16" y="16" width="32" height="22" rx="7" fill="#7cc8ee"/><path d="M18 24h28M18 31h28" stroke="#fff3d8" stroke-width="3" stroke-dasharray="4 3"/>');
addIcon('bn:pompom', '<circle cx="32" cy="32" r="20" fill="#ff9fc4"/><path d="M32 6v9M32 49v9M6 32h9M49 32h9M14 14l6 6M44 44l6 6M50 14l-6 6M20 44l-6 6" stroke="#ff9fc4" stroke-width="7" stroke-linecap="round"/><circle cx="26" cy="26" r="5" fill="#ffd3e4"/>');
addIcon('bn:knitcap', '<path d="M12 44c0-20 8-28 20-28s20 8 20 28z" fill="#7cc8ee"/><rect x="8" y="42" width="48" height="12" rx="6" fill="#fff3d8"/><circle cx="32" cy="12" r="8" fill="#ff9fc4"/>');
addIcon('bn:snow', '<path d="M32 8v48M11 20l42 24M53 20L11 44" stroke="#8fd0f2" stroke-width="6" stroke-linecap="round"/><circle cx="32" cy="32" r="6" fill="#fff"/>');

const THINGS = ['cap', 'roofcap', 'scarf', 'jumper'] as const;
type Thing = (typeof THINGS)[number];
const JOBS = ['thing', 'wind', 'knit', 'sew', 'wrap', 'snip', 'buttons', 'try'] as const;
const W = 16, CELL = 0.115, ROW = 0.088, NEEDLE = 1.42;
const v = new Vector3(), Q = Math.PI / 2;

/** The thing itself, standing on the table: what came from the needles, sewn together. */
function form(k: Builder, id: Thing, own: Own, pom: number | null, buttons: number | null, mid: number | null = null): void {
  if (id === 'cap' || id === 'roofcap') {
    k.tube(0.3, 0.36, 0.3, PAL.wood, { at: [0, 0.15, 0], seg: 18 });
    buildCap(k, { own, pom: null, dots: buttons, mid }, 0.28, 0, 1.5);
    if (pom !== null) fluff(k, 0.24, pom, [0, 1.24, 0], 40);
  } else if (id === 'scarf') {
    k.tube(0.05, 0.05, 1.7, PAL.wood, { at: [0, 1.28, 0], rot: [0, 0, Q], seg: 8 });
    for (const s of [-1, 1]) k.tube(0.05, 0.06, 1.28, PAL.woodDark, { at: [s * 0.8, 0.64, 0], seg: 8 }).box(0.14, 0.07, 0.6, 0.03, PAL.woodDark, { at: [s * 0.8, 0.035, 0] });
    ownBoard(k, own, 1.2, 0.95, (x, y, back, o) => o.set(x, 0.86 + y, 0.07 + (back ? -0.03 : 0) + Math.sin(x * 6) * 0.025));
    for (let i = 0; i < 12; i++) k.pill(0.032, 0.13, own.hues[i % own.hues.length]!, { at: [(i - 5.5) * 0.1, 0.3, 0.07 + Math.sin((i - 5.5) * 0.6) * 0.025], seg: 6 });
    // The pompom belongs on a cap from the same wool.
    if (pom !== null) buildCap(k, { own, pom, dots: buttons, mid }, 0.03, 0.62, 0.72, 0.95);
  } else {
    // A jumper on a stand.
    k.tube(0.05, 0.05, 0.5, PAL.woodDark, { at: [0, 0.2, 0], seg: 8 }).tube(0.32, 0.36, 0.07, PAL.wood, { at: [0, 0.035, 0], seg: 18 });
    stitched(k, own, 32, 12, (u, q, o) => { const a = (0.25 - u) * Math.PI * 2, r = 0.3 + Math.sin(Math.min(1, q * 2.2) * Q) * 0.2 - q * 0.02; o.set(Math.sin(a) * r, 1.18 - q * 0.82, Math.cos(a) * r * 0.72); }, 1, 1);
    for (const s of [-1, 1]) stitched(k, own, 12, 8, (u, q, o) => { const a = -u * Math.PI * 2 * s, r = 0.15; o.set(s * (0.4 + q * 0.34) + Math.cos(a) * r * 0.8, 1.0 - q * 0.42 + Math.sin(a) * r * 0.5, Math.sin(a) * r); }, 1, 0.8);
    k.ring(0.27, 0.075, own.hues[0]!, { at: [0, 1.19, 0], rot: [Q, 0, 0], scale: [1, 0.75, 1], seg: 24 }).ring(0.45, 0.06, own.hues[0]!, { at: [0, 0.37, 0], rot: [Q, 0, 0], scale: [1, 0.72, 1], seg: 28 });
    if (pom !== null) for (const s of [-1, 1]) fluff(k, 0.09, pom, [s * 0.13, 0.98, 0.37], 12);
  }
  if (buttons !== null && id === 'jumper') for (const p of BUTTONS) k.tube(0.075, 0.075, 0.05, p === BUTTONS[1] ? mid ?? buttons : buttons, { at: p, rot: [Q, 0, 0], seg: 14 }).ball(0.02, 0xfff7e8, { at: [p[0], p[1], p[2] + 0.03], seg: 6 });
}
const BUTTONS = [0, 1, 2].map((i): [number, number, number] => [0, 0.88 - i * 0.17, 0.385]);
/** A ball of cut ends. */
function fluff(k: Builder, r: number, hex: number, at: readonly [number, number, number], n = 34, two = 0xfff6e4): void {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, y = ((i + 0.5) / n) * 2 - 1, q = Math.sqrt(1 - y * y);
    k.ball(r * 0.4, i % 4 === 3 ? two : i % 2 ? hex : shade(hex, 1.15), { at: [at[0] + Math.cos(a) * q * r * 0.75, at[1] + y * r * 0.75, at[2] + Math.sin(a) * q * r * 0.75], seg: 6 });
  }
}
/** Her head, small. */
function pony(k: Builder, y: number, q: number): void {
  k.ball(0.4 * q, 0xffffff, { at: [0, y, 0], seg: 18 }).ball(0.25 * q, 0xffdfe8, { at: [0, y - 0.17 * q, 0.24 * q], scale: [1.1, 0.85, 1], seg: 14 }).cone(0.075, 0.36, PAL.sun, { at: [0, y + 0.5 * q, 0.2 * q], rot: [0.35, 0, 0], seg: 10 });
  for (const s of [-1, 1]) k.eye(0.085 * q, [s * 0.19 * q, y + 0.06 * q, 0.33 * q], { rot: [-0.05, s * 0.45, 0] }).cone(0.11, 0.24, 0xffffff, { at: [s * 0.27 * q, y + 0.38 * q, 0], rot: [0, 0, -s * 0.35], seg: 8 }).ball(0.03, 0xd98aa0, { at: [s * 0.08, y - 0.13 * q, 0.48 * q], seg: 6 });
  for (let i = 0; i < 4; i++) k.ball(0.14, i % 2 ? PAL.lilac : PAL.pink, { at: [0.05 - i * 0.02, y + (0.4 - i * 0.13) * q, (-0.1 - i * 0.09) * q], seg: 8 });
}
/** For the tray: the thing on the one who will wear it. */
function little(k: Builder, id: Thing, hex?: number): void {
  const own = sampleOwn('knit', hex ?? { cap: PAL.pink, roofcap: PAL.sky, scarf: PAL.mint, jumper: PAL.coral }[id]);
  const eyes = (y: number, z: number, x = 0.2): void => { for (const s of [-1, 1]) k.ball(0.07, PAL.ink, { at: [s * x, y, z], seg: 8 }); };
  if (id === 'cap') {
    pony(k, -0.05, 1.12);
    buildCap(k, { own, pom: PAL.sun }, 0.16, -0.06, 0.98);
  } else if (id === 'roofcap') {
    k.box(0.9, 0.62, 0.7, 0.14, PAL.sun, { at: [0, -0.15, 0], seg: 2 }).box(0.74, 0.3, 0.1, 0.06, 0xd9edf7, { at: [0, -0.06, 0.34] }).ball(0.1, 0xfff6e4, { at: [-0.3, -0.36, 0.34], seg: 8 }).ball(0.1, 0xfff6e4, { at: [0.3, -0.36, 0.34], seg: 8 });
    eyes(-0.05, 0.4, 0.17);
    buildCap(k, { own, pom: PAL.coral }, 0.12, 0, 0.98);
  } else if (id === 'scarf') {
    pony(k, 0.12, 1);
    k.tube(0.2, 0.3, 0.4, 0xffffff, { at: [0, -0.4, -0.05], seg: 14 }).ring(0.27, 0.12, own.hues[0]!, { at: [0, -0.3, 0], rot: [Q, 0, 0], seg: 18 }).box(0.2, 0.36, 0.1, 0.04, own.hues[0]!, { at: [0.14, -0.5, 0.34], rot: [-0.1, 0, 0.1] }).box(0.21, 0.07, 0.11, 0.02, own.hues[2]!, { at: [0.15, -0.6, 0.35], rot: [-0.1, 0, 0.1] });
  } else {
    k.ball(0.32, 0xd9b48e, { at: [0, 0.3, 0], seg: 14 });
    for (const s of [-1, 1]) k.ball(0.12, 0xd9b48e, { at: [s * 0.24, 0.55, 0], seg: 8 }).ball(0.13, own.hues[1]!, { at: [s * 0.46, -0.16, 0.08], scale: [1, 1.6, 1], rot: [0, 0, s * 0.6], seg: 8 });
    eyes(0.32, 0.29, 0.13);
    stitched(k, own, 20, 8, (u, q, o) => { const a = -u * Math.PI * 2, r = 0.24 + Math.sin(Math.min(1, q * 1.6) * Q) * 0.18; o.set(Math.sin(a) * r, 0.08 - q * 0.62, Math.cos(a) * r * 0.85); }, 2, 1);
  }
}
interface Made { thing: Thing; own: Own; pom: number | null; buttons: number | null; /** The one in the middle, when two sewed them on. */ mid?: number | null; friend: string | null }
const readMade = (d: unknown): Made => {
  const x = (d && typeof d === 'object' ? d : {}) as Partial<Made>;
  return { thing: THINGS.includes(x.thing as Thing) ? (x.thing as Thing) : 'cap', own: readOwn(x.own) ?? sampleOwn('knit', PAL.pink), pom: typeof x.pom === 'number' ? x.pom : null, buttons: typeof x.buttons === 'number' ? x.buttons : null, mid: typeof x.mid === 'number' ? x.mid : null, friend: typeof x.friend === 'string' ? x.friend : null };
};
const outfitOf = (m: Made): Outfit => ({ ...plainOutfit(), cut: 'jumper', fabric: 'knit', hex: ownMain(m.own), own: m.own, pins: m.buttons === null ? [] : [0, 1, 2].map((i) => ({ shape: 'dot' as const, hex: (i === 1 ? m.mid : null) ?? m.buttons!, u: 0.5, v: 0.24 + i * 0.2 })), hat: m.pom === null ? null : { id: 'knit', hex: m.pom, own: m.own } });
const lookOf = (was: unknown, m: Made): Record<string, unknown> =>
  m.thing === 'scarf' ? { ...(m.pom === null ? ((was as object) ?? { v: 1 }) : withCraft(was, { cap: { own: m.own, pom: m.pom, dots: m.buttons, mid: m.mid } })), collar: { id: 'scarf', fabric: 'knit', hex: ownMain(m.own), print: 'plain', hex2: 0xfff6e4, own: m.own } } : withCraft(was, { cap: { own: m.own, pom: m.pom, dots: m.buttons, mid: m.mid } });
const wearer = (t: Thing): 'unicorn' | 'truck' | null => (t === 'jumper' ? null : t === 'roofcap' ? 'truck' : 'unicorn');

export const knitting: ProjectDef = {
  id: 'knitting',
  who: 'unicorn',
  room: 'wool',
  show: (c): Object3D => {
    const m = readMade(c), k = new Builder();
    if (!c.own) m.pom = PAL.sun;
    form(k, m.thing, m.own, m.pom, m.buttons, m.mid);
    return k.mesh(undefined, false);
  },
  home(is, result) {
    if (!readOwn((result as { own?: unknown } | null)?.own)) return null;
    const m = readMade(result), who = wearer(m.thing);
    if (who) is.looks.set(who, lookOf(is.looks.get(who), m), true);
    else if (m.friend) {
      const was = is.folk.wardrobe.of(m.friend);
      is.folk.dress(m.friend, readOutfit({ ...(was ?? {}), ...outfitOf(m), hat: m.pom === null ? was?.hat ?? null : outfitOf(m).hat, shoes: was?.shoes ?? null, bag: was?.bag ?? null }));
    }
    return who;
  },
  build,
};

const yarnItem = (hue: string, more: Partial<TraySpec> = {}): TraySpec => ({ id: 'hue:' + hue, size: 0.46, obj: () => { const k = new Builder(); woolBall(k, 0.42, hexOf(hue), [0, 0, 0], 16); return k.mesh(); }, ...more });

function build(b: Bench): Project {
  const two = b.players === 2, L = b.level, H = [11, 12, 13, 15, 16][L - 1]!, stage = new Group(), mats = new FabricMats(), steps: StepDef[] = [];
  const jobs = planJobs(b, JOBS, L > 1 ? ['thing', 'knit', 'wrap', 'snip', 'try'] : ['thing', 'wind', 'knit', 'try'], [6, 6, 7, 7, 7]), has = (j: (typeof JOBS)[number]): boolean => jobs.includes(j);
  stage.position.set(0, TOP, 0);
  b.table.add(stage);
  const wide: Shot = { at: [0, TOP + 0.72, 0], yaw: 0, pitch: 0.16, w: 3.0, h: 1.75 };
  const hues = b.varyHues('yarn', HUES, 4), motif = L > 1 ? b.vary('motif', MOTIF_IDS, 1)[0]! : null, motifHue = b.varyHues('motif-hue', HUES.filter((h) => !hues.includes(h.id)), 1)[0]!;
  const m: Made = readMade({}), folk = (b.host.friends?.() ?? []).filter((k) => (KINDS as readonly string[]).includes(k));
  m.friend = typeof b.store['~friend'] === 'string' ? (b.store['~friend'] as string) : b.vary('friend', folk.length ? folk : KINDS, 1)[0]!;
  b.store['~friend'] = m.friend;

  // The thing on the table, drawn anew with everything that is added.
  const body = new Mesh(new Builder().build().geometry, toyMat);
  body.castShadow = body.receiveShadow = true;
  const again = (instant = true): void => {
    const k = new Builder();
    form(k, m.thing, m.own, m.pom, m.buttons, m.mid);
    swap(body, k.build().geometry);
    if (!instant) b.tween(0.4, (q) => body.scale.setScalar(1 + Math.sin(q * Math.PI) * 0.08));
  };
  const put = (): void => {
    again();
    if (!body.parent) stage.add(body);
  };

  const sketch = drawn(() => {});
  let first: number | undefined;
  steps.push(pick(b, {
    id: 'thing', icon: 'bn:knitcap', shot: wide, on: stage, at: [0, 0.65, 0], r: 0.6, arrive: 0.7, sound: 'cloth',
    // Two children: one says what it will be, the other in which wool.
    items: () => [...b.vary('thing', THINGS, 3).map((t) => model(t, 0.8, [0, 0, 0], (k) => little(k, t), two ? { half: 0 } : {})), ...(two ? b.varyHues('firsthue', HUES, 3).map((h) => yarnItem(h, { half: 1 })) : [])],
    enter: () => stage.add(sketch),
    show: (i, now) => {
      if (i.startsWith('hue:')) {
        const h = i.slice(4), was = hues.indexOf(h);
        if (was >= 0) hues[was] = hues[1]!;
        hues[1] = h;
        first = hexOf(h);
      } else m.thing = i as Thing;
      const k = new Builder();
      little(k, m.thing, first);
      swap(sketch, k.build().geometry);
      sketch.scale.setScalar(1.05);
      sketch.position.y = 0.72;
      if (!now) b.tween(0.4, (q) => sketch.scale.setScalar(1.05 * (0.7 + 0.3 * easeInOut(q) + Math.sin(q * Math.PI) * 0.12)));
    },
    exit: () => sketch.removeFromParent(),
  }));
  if (has('wind')) {
    // Its wool is known only when the step begins.
    const wind = winding(b, stage, hues, two, L);
    steps.push({ ...wind, make: () => winding(b, stage, hues, two, L).make() });
  }

  // ---- The needles ----
  const frame = new Group(), loop = knitLoop(CELL, ROW), tips = [0, 1].map((i) => {
    const g = drawn((k) => { k.tube(0.035, 0.03, 1.3, i ? PAL.coral : PAL.sun, { at: [0, 0.65, 0], seg: 10 }).cone(0.034, 0.12, i ? PAL.coral : PAL.sun, { at: [0, -0.05, 0], rot: [Math.PI, 0, 0], seg: 10 }).ball(0.075, PAL.cream, { at: [0, 1.32, 0], seg: 12 }); });
    return g;
  }), balls = [0, 1].map((i) => { const g = drawn((k) => woolBall(k, 0.17, 0xffffff, [0, 0, 0], 12)); g.position.set(i ? 1.25 : -1.25, 0.17, 0.35); return g; });
  const rod = drawn((k) => { k.tube(0.04, 0.04, 2.3, PAL.wood, { at: [0, NEEDLE + 0.07, -0.03], rot: [0, 0, Q], seg: 10 }); for (const s of [-1, 1]) k.ball(0.08, PAL.sun, { at: [s * 1.17, NEEDLE + 0.07, -0.03], seg: 12 }).tube(0.045, 0.055, NEEDLE, PAL.woodDark, { at: [s * 1.1, NEEDLE / 2, -0.08], seg: 8 }).box(0.13, 0.08, 0.6, 0.03, PAL.woodDark, { at: [s * 1.1, 0.04, -0.05] }); });
  const slid = { slide: 0 };
  let gear: { slide: number } = slid;
  frame.add(rod, ...tips, balls[0]!);
  if (two) frame.add(balls[1]!);
  steps.push(knit(b, {
    id: 'knit', icon: 'bn:needles', shot: { at: [0, TOP + 0.8, 0], yaw: 0, pitch: 0.08, w: 2.9, h: 1.95 }, name: 'k' + b.seed, w: W, h: H, on: frame, motif, motifHex: hexOf(motifHue),
    items: () => hues.map((h, i) => yarnItem(h, two ? { half: (i % 2) as 0 | 1 } : {})),
    field: () => {
      const f = new StitchField(loop, W, H, (x, y, o) => o.set((x - 7.5) * CELL, NEEDLE - (gear.slide - y) * ROW, 0.03));
      frame.add(f.mesh);
      return f;
    },
    enter: () => { stage.add(frame); fall(b, frame, 0); },
    needles: (h, x, busy, hex) => {
      if (h === 1 && !two) {
        // The second needle holds against the first one.
        tips[1]!.position.set(x * 0.93 + 0.09, NEEDLE - 0.02, 0.14);
        tips[1]!.rotation.set(0.5, 0, -0.95 + Math.sin(b.time * 24 + 1) * 0.12 * busy);
        return;
      }
      const s = two ? (h ? -1 : 1) : 1;
      tips[h]!.position.set(x * 0.93 - 0.05 * s, NEEDLE + 0.02 + Math.sin(b.time * 24) * 0.05 * busy, 0.18);
      tips[h]!.rotation.set(0.6, 0, s * (0.75 + Math.sin(b.time * 24) * 0.16 * busy));
      recolor(balls[h]!, hex);
      balls[h]!.rotation.z -= busy * 0.12 * s;
      balls[h]!.position.y = 0.17 + Math.abs(Math.sin(b.time * 9)) * 0.05 * busy;
    },
    done: (own) => { m.own = own; frame.removeFromParent(); },
  }, (s) => { gear = s; }));

  // ---- Sewn together: a zigzag up the front ----
  const formShot: Shot = { at: [0, TOP + 0.66, 0], yaw: 0, pitch: 0.12, w: 2.5, h: 1.55 };
  if (has('sew')) {
    let seam: Seam | null = null;
    const thread = hexOf(b.varyHues('thread', HUES.filter((h) => !hues.includes(h.id)), 1)[0]!);
    // Along the brim, the fringe or the hem: always from left to right, so that two can begin at its ends.
    const way = (t: number, o: Vector3): void => {
      const s = t * 2 - 1;
      if (m.thing === 'scarf') o.set(s * 0.56, 0.42, 0.12);
      else if (m.thing === 'jumper') o.set(Math.sin(s * 1.0) * 0.52, 0.5, Math.cos(s * 1.0) * 0.38);
      else o.set(Math.sin(s * 1.0) * 0.7, 0.58, Math.cos(s * 1.0) * 0.7);
    };
    steps.push(sew(b, {
      id: 'sew', icon: 'bn:needle', shot: formShot, on: stage, out: [0, 0.2, 1], path: way, need: 14,
      enter: () => { put(); fall(b, body, 0); },
      cover: (a, z) => {
        if (!seam) {
          put();
          const k = new Builder().pill(0.018, 0.09, 0xffffff, { seg: 6 }).build().geometry;
          seam = row(k, 26, (t, i, o) => { way(t, o.position); o.rotation.z = i % 2 ? 0.7 : -0.7; }, () => thread);
          body.add(seam.mesh);
        }
        seam.cover(a, z);
      },
      update: (dt) => seam?.update(dt),
      end: (now) => { if (now) seam?.now(); },
    }));
  }

  // ---- The pompom: wound on a ring, cut, and it jumps open ----
  const card = new Group(), ring = drawn((k) => k.ring(0.42, 0.09, PAL.cream, { seg: 32 })), turns: Mesh[] = [], pomHues = b.varyHues('pom', HUES, 3).map(hexOf);
  card.add(ring);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, t = drawn((k) => { for (let j = 0; j < 3; j++) k.ring(0.13, 0.05, shade(pomHues[i % pomHues.length]!, j === 1 ? 1.12 : 1), { at: [0, 0, (j - 1) * 0.07], seg: 12 }); });
    t.position.set(Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0);
    t.rotation.set(Q, 0, 0);
    t.rotation.order = 'ZYX';
    t.rotation.set(Q, 0, a);
    card.add(t);
    turns.push(t);
  }
  card.position.set(0, 0.72, 0.1);
  let pop: Mesh | null = null;
  const cardShot: Shot = { at: [0, TOP + 0.72, 0], yaw: 0, pitch: 0.08, w: 2.3, h: 1.45 };
  const wind = (p: number): void => turns.forEach((t, i) => { const k = clamp(p * 12 - i, 0, 1); t.scale.setScalar(Math.max(0.001, k * (0.8 + 0.35 * p))); });
  wind(0);
  if (has('wrap')) {
    const parts = [0, 0];
    steps.push(drive(b, {
      id: 'wrap', icon: 'bn:wool', shot: cardShot, sound: 'purr',
      enter: () => { body.removeFromParent(); stage.add(card); fall(b, card, 0.72); },
      drives: () => (two ? [0, 1] : [0]).map((h): DriveSpec => ({
        mode: 'turn', on: stage, at: two ? [h ? 0.75 : -0.75, 0.72, 0.1] : [0, 0.72, 0.1], r: two ? 0.32 : 0.5, need: two ? 6 : 9, half: h as 0 | 1,
        show: (pos, p) => { parts[h] = p; if (h === 0 || !two) card.rotation.z = pos * (two ? 0.5 : 1); wind(two ? (parts[0]! + parts[1]!) / 2 : p); },
        beat: (i) => { if (i % 2 === 0) b.noteUp((i / 2) % 8, 0.4); },
      })),
      exit: () => { wind(1); },
    }));
  }
  if (has('snip')) steps.push(snip(b, {
    id: 'snip', icon: 'bn:pompom', shot: cardShot, on: stage, out: [0, 0, 1], need: 13,
    path: (t, o) => { const a = Math.PI + t * Math.PI; o.set(Math.cos(a) * 0.56, 0.74 + Math.sin(a) * 0.56, 0.26); },
    enter: () => { if (!card.parent) { stage.add(card); } wind(1); },
    cover: (a, z) => { card.scale.setScalar(1 + (a + z) * 0.08); },
    end: (now) => {
      m.pom = pomHues[0]!;
      card.removeFromParent();
      pop = drawn((k) => fluff(k, 0.52, pomHues[0]!, [0, 0, 0], 90, pomHues[1]!));
      if (now) return;
      pop.position.set(0, 0.72, 0.1);
      stage.add(pop);
      b.sfx('pop', 1, 0.9);
      b.fx.dot(stage.localToWorld(v.set(0, 0.72, 0.2)), { n: 26, color: pomHues, size: 0.05, out: 1.5, up: 1.2, fall: 0.5, life: 0.9, spread: 0.2 });
      const q = pop;
      b.tween(0.9, (k) => { q.scale.setScalar(0.5 + Math.min(1, k * 3) * 0.5 + Math.sin(k * Math.PI * 3) * 0.14 * (1 - k)); q.position.y = 0.72 + Math.abs(Math.sin(k * Math.PI * 2)) * 0.25 * (1 - k); });
    },
  }));
  let outer = false;
  if (has('buttons')) steps.push(cloth(b, {
    id: 'buttons', icon: 'bn:button', shot: formShot, on: stage, at: [0, 0.75, 0.3], r: 0.6, arrive: 0.3, sound: 'bead',
    enter: () => { pop?.removeFromParent(); card.removeFromParent(); put(); fall(b, body, 0); },
    items: () => b.varyHues('button', HUES, two ? 4 : 5).map((h, i) => model((two && i % 2 ? 'mid:' : 'btn:') + h, 0.5, [0, 0, 0], (k) => { k.tube(0.42, 0.42, 0.16, hexOf(h), { rot: [Q, 0, 0], seg: 22 }).ring(0.38, 0.07, shade(hexOf(h), 0.9), { at: [0, 0, 0.06], seg: 22 }); for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) k.ball(0.055, 0xfff7e8, { at: [x * 0.12, y * 0.12, 0.09], seg: 8 }); })),
    show: (i, now) => {
      // Two children: his button in the middle, hers above and below.
      const hex = hexOf(i.slice(4));
      if (i.startsWith('mid:')) { m.mid = hex; if (!outer) m.buttons = hex; } else { m.buttons = hex; outer = true; }
      again(now);
    },
  }));

  // ---- Snow, and somebody who is warm now ----
  let hero: Hero | null = null, friend: Animal | null = null, flake = 0;
  const end = finale(b, {
    id: 'try', icon: 'bn:snow', shot: { at: [0, TOP + 0.95, 0], yaw: 0, pitch: 0.12, w: 2.9, h: 2.1 }, stage, at: [0, 0.2, 0.75],
    enter: () => { body.removeFromParent(); pop?.removeFromParent(); card.removeFromParent(); },
    parcel: () => { const p = drawn((k) => { k.box(0.6, 0.4, 0.5, 0.08, ownMain(m.own), { seg: 2 }).box(0.12, 0.42, 0.52, 0.03, m.own.hues[1] ?? 0xfff6e4, {}).ball(0.12, m.pom ?? PAL.sun, { at: [0, 0.24, 0], seg: 10 }); }); return p; },
    cast: () => {
      const who = wearer(m.thing);
      if (who) {
        hero = new Hero(b, who, who === 'unicorn' ? -0.45 : 0.6);
        hero.root.scale.setScalar(who === 'unicorn' ? 0.6 : 0.52);
        hero.root.position.set(0, 0, -0.1);
        return { hero };
      }
      friend = new Animal(m.friend!, mats);
      friend.root.scale.setScalar(0.95);
      friend.root.rotation.y = 0.25;
      return { animals: [friend] };
    },
    wear: () => {
      if (hero) hero.wear(lookOf(b.host.look(hero.who), m));
      else friend?.wear(outfitOf(m));
    },
  });
  steps.push(end.def);
  return {
    steps,
    update(dt) {
      end.update(dt);
      if (!hero && !friend) return;
      // Snow in the air: soft, slow, and only here.
      flake += dt;
      if (flake > 0.16 && b.phase !== 'over') {
        flake = 0;
        b.fx.dot(v.set((b.time * 1.37 % 1) * 3.4 - 1.7, TOP + 1.95, 0.1 + (b.time * 2.71 % 1) * 0.7), { n: 1, color: 0xffffff, size: 0.05, out: 0.12, up: -0.25, fall: 0.1, life: 2.6 });
      }
    },
    result: () => {
      if (b.phase === 'depart') keepFabric(b.host.save, { ...m.own });
      return { ...m, friend: m.thing === 'jumper' ? m.friend : null };
    },
    dispose: () => { end.dispose(); mats.dispose(); loop.dispose(); },
  };
}

/** A skein hangs on two pegs; each pull at the yarn makes the ball fatter. Two children wind two balls. */
function winding(b: Bench, stage: Group, hues: readonly string[], two: boolean, level: number): StepDef {
  const g = new Group(), sides = two ? [-0.78, 0.78] : [0];
  const sets = sides.map((x, i) => {
    const hex = hexOf(hues[i]!), skein = drawn((k) => { for (let j = 0; j < 4; j++) k.ring(0.24 + j * 0.025, 0.055, shade(hex, 1 + (j % 2) * 0.12), { at: [0, 0, (j - 1.5) * 0.07], scale: [0.85, 1.25, 1], seg: 22 }); });
    const ball = drawn((k) => woolBall(k, 0.36, hex, [0, 0, 0], 18)), post = drawn((k) => k.tube(0.035, 0.05, 1.45, PAL.woodDark, { at: [0, 0.72, -0.12], seg: 8 }).tube(0.04, 0.04, 0.4, PAL.wood, { at: [0, 1.36, 0], rot: [Q, 0, 0], seg: 8 }).tube(0.22, 0.25, 0.07, PAL.wood, { at: [0, 0.035, -0.12], seg: 14 }));
    const yarn = drawn((k) => k.tube(0.016, 0.016, 1, hex, { at: [0, -0.5, 0], seg: 6 }));
    skein.position.set(x - 0.3, 1.1, 0);
    post.position.x = x - 0.3;
    ball.position.set(x + 0.35, 0.3, 0.2);
    yarn.position.set(x - 0.12, 0.85, 0.05);
    g.add(skein, ball, post, yarn);
    return { x, skein, ball, yarn };
  });
  return drive(b, {
    id: 'wind', icon: 'bn:wool', shot: { at: [0, TOP + 0.66, 0], yaw: 0, pitch: 0.12, w: 2.7, h: 1.55 }, sound: 'purr',
    enter: () => { stage.add(g); fall(b, g, 0); },
    exit: () => g.removeFromParent(),
    drives: () => sets.map((s, i): DriveSpec => ({
      mode: 'pull', on: stage, at: [s.x + 0.1, 0.7, 0.2], r: 0.45, need: two ? 7 : 7 + Math.ceil(level / 2), dir: [0.75, -0.6, 0], half: i as 0 | 1,
      show: (pos, p) => {
        const r = 0.35 + p * 0.65 + pos * 0.06;
        s.ball.scale.setScalar(r);
        s.ball.position.set(s.x + 0.35 + pos * 0.2, 0.36 * r, 0.2);
        s.ball.rotation.z = -(p * 9 + pos * 2.5);
        s.skein.scale.set(1 - p * 0.55, 1 - p * 0.25, 1 - p * 0.7);
        s.skein.rotation.z = Math.sin(pos * 3) * 0.12;
        // The yarn runs from the skein to the ball.
        const dx = s.ball.position.x - s.yarn.position.x, dy = s.ball.position.y + 0.1 - s.yarn.position.y;
        s.yarn.scale.y = Math.hypot(dx, dy);
        s.yarn.rotation.z = Math.atan2(dx, -dy);
      },
      beat: (n) => b.noteUp(n, 0.5),
    })),
  });
}

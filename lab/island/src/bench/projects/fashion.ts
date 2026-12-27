/**
 * The fashion house: a friend from the isle wants something to wear. It is measured with the tape,
 * the hem is drawn with the finger, the cloth is cut along that very line, sewn on the machine, and
 * there are a hat, shoes and a bag to go with it. Then the curtain, the runway, and everyone looks.
 */
import { Group, Mesh, Vector3, type Object3D } from 'three';
import { clamp, easeInOut, smoothstep } from '../../core/math.ts';
import { lookOf } from '../../life/friends.ts';
import { PAL } from '../../render/palette.ts';
import { Builder } from '../../render/toy.ts';
import { addIcon } from '../../ui/icons.ts';
import type { Bench } from '../bench.ts';
import { PaperCut, SewingMachine, bolt, cutItem, cutWay, flatPiece, isCut, stand } from '../crafts/atelier.ts';
import { Animal, KINDS } from '../crafts/animal.ts';
import { drawn, planJobs, tintTray } from '../crafts/parts.ts';
import { ownChoice, ownSwatch } from '../fabrics.ts';
import { HUES, drop, hexOf, model, swatch } from '../items.ts';
import { FABRICS, FabricMats, PRINTS, type FabricId, type PrintId } from '../looks/fabric.ts';
import { BAGS, FCUTS, FHATS, FTRIMS, HEM_POINTS, SHOES, buildBag, buildFriendHat, buildHemTrim, buildShoes, onOutfit, plainOutfit, readOutfit, type Bag, type FCut, type FHat, type FTrim, type Outfit, type Shoe } from '../looks/outfit.ts';
import { CUT_X, STAGE, TOP } from '../rooms-craft.ts';
import { profile } from '../steps/draw.ts';
import { cloth, drive, effort, pick, row, test, type DriveSpec } from '../steps/index.ts';
import { line, type Seam } from '../steps/effort.ts';
import type { ToolSpec } from '../tools.ts';
import type { Project, ProjectDef, Shot, StepDef, V3 } from '../types.ts';

addIcon('bn:tape', '<rect x="8" y="22" width="48" height="20" rx="6" fill="#ffd23f"/><path d="M16 22v9M24 22v13M32 22v9M40 22v13M48 22v9" stroke="#b9824f" stroke-width="4" stroke-linecap="round"/>');
addIcon('bn:draw', '<path d="M12 10h40l-4 30c-10 8-22 8-32 0z" fill="#fff1cf"/><path d="M14 42c6 8 10-4 18 3s12-7 18-2" stroke="#3b82c4" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M44 50l10-18 5 3-10 18-6 3z" fill="#ff8a7a"/>');
addIcon('bn:machine', '<path d="M12 14h34c6 0 8 4 8 9v21H42V30H24v8H12z" fill="#7fd6b8"/><rect x="6" y="46" width="52" height="9" rx="4" fill="#fff3d8"/><circle cx="51" cy="34" r="6" fill="#ff8a7a"/><path d="M18 38v8" stroke="#8a94a8" stroke-width="3"/>');
addIcon('bn:hatshoe', '<ellipse cx="32" cy="26" rx="26" ry="6" fill="#ffd88a"/><path d="M18 25c0-12 6-17 14-17s14 5 14 17z" fill="#ffd88a"/><path d="M18 22h28" stroke="#ff8a7a" stroke-width="5"/><path d="M8 54V40h12c2 6 8 6 12 8v6zM36 54V40h10c2 6 6 6 10 8v6z" fill="#7cc8ee"/>');
addIcon('bn:runway', '<path d="M22 10h20l14 44H8z" fill="#ffb7d1"/><path d="M32 22l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z" fill="#ffd23f"/>');
addIcon('bn:lace', '<path d="M6 20h52v10H6z" fill="#ff9fc4"/><g fill="#ffc94d"><circle cx="12" cy="38" r="7"/><circle cx="32" cy="38" r="7"/><circle cx="52" cy="38" r="7"/></g><g fill="#fff6e4"><circle cx="22" cy="38" r="7"/><circle cx="42" cy="38" r="7"/></g>');
addIcon('bn:who', '<circle cx="32" cy="34" r="18" fill="#d9b48e"/><circle cx="17" cy="19" r="8" fill="#d9b48e"/><circle cx="47" cy="19" r="8" fill="#d9b48e"/><circle cx="25" cy="32" r="3" fill="#4a4063"/><circle cx="39" cy="32" r="3" fill="#4a4063"/><path d="M26 41c4 4 8 4 12 0" stroke="#4a4063" stroke-width="3" fill="none" stroke-linecap="round"/>');

const JOBS = ['customer', 'measure', 'draw', 'cloth', 'scissors', 'machine', 'trim', 'extras', 'runway'] as const;
const v = new Vector3(), w = new Vector3(), Q = Math.PI / 2;
const word = (id: string): string => id.slice(id.indexOf(':') + 1);
/** Table to body: how big the cut lies on the table. */
const FLAT = 1.05;
/** A big pair of scissors in the hand of a tailor. */
const TAPE: ToolSpec = { id: 'tape', grip: 'glide', build: (k) => { k.tube(0.15, 0.15, 0.1, PAL.sun, { at: [0, 0.05, 0.12], rot: [Q, 0, 0], seg: 20 }).tube(0.07, 0.07, 0.11, PAL.coral, { at: [0, 0.05, 0.12], rot: [Q, 0, 0], seg: 14 }); } };
const SHEARS: ToolSpec = { id: 'shears', grip: 'glide', build: (k) => {
  for (const s of [-1, 1]) k.box(0.08, 0.5, 0.03, 0.014, 0xd3d8e6, { at: [s * 0.06, 0.16, 0.06 + s * 0.016], rot: [0, 0, s * 0.2] }).ring(0.13, 0.04, PAL.lilac, { at: [-s * 0.15, 0.6, 0.06], seg: 18 }).box(0.06, 0.2, 0.035, 0.014, PAL.lilac, { at: [-s * 0.06, 0.44, 0.06], rot: [0, 0, s * 0.34] });
  k.ball(0.045, PAL.sun, { at: [0, 0.35, 0.1], seg: 10 });
} };

interface Show { friend: string; outfit: Outfit }
const sample = (): Outfit => ({ ...plainOutfit(), cut: 'dress', hex: PAL.sky, print: 'dots', trim: 'pompoms', trimHex: PAL.coral, hat: null });

export const fashionHouse: ProjectDef = {
  id: 'fashion-house',
  who: 'unicorn',
  room: 'salon',
  show: (c): Object3D => {
    const k = new Builder();
    stand(k, readOutfit((c as Partial<Show>).outfit) ?? sample());
    return k.mesh(undefined, false);
  },
  home(is, result) {
    const r = result as Partial<Show> | null, o = readOutfit(r?.outfit);
    if (o && r && typeof r.friend === 'string') is.folk.dress(r.friend, o);
    return null;
  },
  build,
};

function build(b: Bench): Project {
  const two = b.players === 2, L = b.level, mats = new FabricMats(), stage = new Group(), steps: StepDef[] = [], o: Outfit = plainOutfit();
  const jobs = planJobs(b, JOBS, ['customer', 'draw', 'cloth', 'scissors', 'runway'], [6, 7, 7, 7, 7]), has = (j: (typeof JOBS)[number]): boolean => jobs.includes(j);
  stage.position.set(0, STAGE, 0.1);
  b.table.add(stage);
  const body: Shot = { at: [0, STAGE + 0.95, 0.1], yaw: 0.1, pitch: 0.1, w: 3.0, h: 2.35 }, bench: Shot = { at: [CUT_X, TOP + 0.05, 0.12], yaw: 0, pitch: 0.92, w: 3.3, h: 1.9 };
  // Whoever lives on this isle comes first: what is made can be seen on them right outside the door.
  const n = two ? 4 : 3, isle = [...new Set((b.host.friends?.() ?? []).filter((k) => (KINDS as readonly string[]).includes(k)))], near = isle.length ? b.vary('customer', isle, Math.min(n, isle.length)) : [];
  const guests = near.length < n ? [...near, ...b.vary('visitor', KINDS.filter((k) => !isle.includes(k)), n - near.length)] : near;
  const wish = b.vary('cut', FCUTS, 3) as FCut[], wishHue = b.varyHues('wish', HUES, 1)[0]!;
  o.cut = wish[0]!;
  o.hex = hexOf(wishHue);
  o.trimHex = hexOf(b.varyHues('trim', HUES.filter((h) => h.id !== wishHue), 1)[0]!);

  /** Is this the step being worked on now, not one that is only shown again? */
  const at = (id: string): boolean => b.project?.steps[b.index]?.id === id;

  // ---- The customer ----
  let who = guests[0]!, star: Animal | null = null, bubble: Mesh | null = null, dressed = false;
  const paper = new PaperCut();
  paper.mesh.visible = false;
  const enterStage = (kind: string, now: boolean): void => {
    star?.root.removeFromParent();
    who = kind;
    const a = star = new Animal(kind, mats);
    a.root.rotation.y = 0.12;
    stage.add(a.root);
    a.body.add(paper.mesh);
    if (dressed) a.wear(o);
    if (now) return;
    b.tween(0.6, (k) => { a.root.position.set(1.5 * (1 - easeInOut(k)), Math.abs(Math.sin(k * Math.PI * 2)) * 0.14, -0.3 * (1 - k)); a.root.rotation.y = -0.9 * (1 - easeInOut(k)) + 0.12; }, () => a.joy(0.7));
  };
  const here = (): Animal => { if (!star) enterStage(who, true); return star!; };
  /** Draw the clothes anew. */
  const wear = (now = true): void => {
    dressed = true;
    here().wear(o);
    if (!now) star!.poke(1);
  };
  let dream: FCut = wish[0]!;
  const wishes = (): void => {
    bubble?.removeFromParent();
    // What it dreams of: a picture, not an order.
    bubble = drawn((k) => {
      k.tube(0.52, 0.52, 0.05, 0xffffff, { at: [0, 0, -0.12], rot: [Q, 0, 0], seg: 32 }).ball(0.1, 0xffffff, { at: [-0.46, -0.48, -0.1], scale: [1, 1, 0.4], seg: 12 }).ball(0.06, 0xffffff, { at: [-0.62, -0.62, -0.1], scale: [1, 1, 0.4], seg: 10 });
    });
    const small = new Builder();
    stand(small, { ...o, cut: dream, trim: 'gold' });
    const m = small.mesh();
    m.scale.setScalar(0.52);
    m.position.set(0, -0.36, 0.06);
    bubble.add(m);
    bubble.position.set(1.12, 1.35, 0.1);
    stage.add(bubble);
  };
  steps.push(pick(b, {
    id: 'customer', icon: 'bn:who', shot: body, on: stage, at: [0, 0.8, 0], r: 0.7, sound: 'pick',
    // Two children: one asks a friend in, the other says what it dreams of.
    items: () => [...guests.slice(0, two ? 3 : 4).map((k) => ({ id: k, size: 0.5, ...(two ? { half: 0 as const } : {}), obj: () => { const l = lookOf(k)!, h = l.head; const e = new Builder(), [x, y, z, r] = l.eyes; for (const s of [-1, 1]) e.eye(r, [s * x, y, z], { rot: [-0.08, s * 0.42, 0] }); const m = h.mesh(); m.geometry.translate(0, -0.3, 0); const eyes = e.mesh(undefined, false); eyes.position.y = -0.3; m.add(eyes); m.geometry.computeBoundingSphere(); return m; } })), ...(two ? wish.map((c) => ({ ...cutItem(c), half: 1 as const })) : [])],
    show: (i, now) => {
      const c = i.replace(/^.*:/, '');
      if (isCut(c)) { dream = o.cut = c; here(); } else enterStage(i, now);
      if (at('customer')) wishes();
    },
    exit: () => { here(); bubble?.removeFromParent(); },
  }));

  // ---- The tape: how tall, how round, how long the arm ----
  if (has('measure')) {
    const tapes: Seam[] = [], flat = (): import('three').BufferGeometry => new Builder().box(0.1, 0.105, 0.012, 0.004, PAL.sun, {}).box(0.05, 0.014, 0.014, 0.003, PAL.woodDark, { at: [-0.02, 0, 0.004] }).build().geometry;
    const ways: { path(t: number, q: Vector3): void; out: V3; half: 0 | 1 }[] = [
      { path: (t, q) => { onOutfit('dress', plainOutfit().hem, 0.36, 1, q, 0.1, here().fit); q.set(q.x, 0.04 + t * here().neck * 1.05, q.z); }, out: [0, 0, 1], half: 0 },
      { path: (t, q) => onOutfit('jumper', plainOutfit().hem, 0.27 + t * 0.46, 0.62, q, 0.06, here().fit), out: [0, 0, 1], half: 1 },
      { path: (t, q) => { const a = -1.1 + t * 2.2; q.set(Math.sin(a) * 0.5, here().neck + 0.42 + Math.cos(a) * 0.12, Math.cos(a) * 0.46); }, out: [0, 0.4, 1], half: 1 },
    ];
    steps.push(effort(b, {
      id: 'measure', icon: 'bn:tape', shot: body, motion: 'line', tool: TAPE, sound: 'ratchet', need: 5,
      enter: () => { here(); },
      spots: () => ways.slice(0, two ? 3 : L > 2 ? 3 : 2).map((s, i) => {
        const a = here(), seam = row(flat(), 14, (t, _j, q) => { s.path(t, q.position); s.path(Math.min(1, t + 0.04), w); s.path(Math.max(0, t - 0.04), v); w.sub(v); q.rotation.set(0, i === 0 ? 0 : Math.atan2(q.position.x, q.position.z), Math.abs(w.y) > Math.abs(w.x) ? 0 : Q); }, () => 0xffffff);
        a.body.add(seam.mesh);
        tapes[i] = seam;
        return { on: a.body, at: [0, 0.6, 0.6] as V3, out: s.out, r: 0.34, half: s.half, path: (t, q) => { s.path(t, q); }, show: (p, kick) => { seam.cover(p, 0); a.gaze = kick * 0.3; }, end: (now) => { if (!now) { a.poke(1.6); b.noteUp(2 + i * 2, 0.8); } else seam.now(); } };
      }),
      update: (dt) => { for (const s of tapes) s.update(dt); },
      exit: () => { for (const s of tapes) s?.mesh.removeFromParent(); },
    }));
  }

  // ---- Drawing the cut: the paper follows the finger ----
  const FRONT = 11, first = (HEM_POINTS - FRONT) / 2;
  const hemOf = (line: readonly number[]): void => {
    for (let i = 0; i < HEM_POINTS; i++) o.hem[i] = line[clamp(i - first, 0, FRONT - 1)]!;
  };
  steps.push(profile(b, {
    id: 'draw', icon: 'bn:draw', shot: { ...body, at: [0, STAGE + 0.88, 0.1] }, on: stage, n: FRONT, min: -1, max: 1, sound: 'pick',
    at: (i, value, q) => { const f = first + i, was = o.hem[f]!; o.hem[f] = value; onOutfit(o.cut!, o.hem, f / (HEM_POINTS - 1), 1, q, 0.05, here().fit); o.hem[f] = was; },
    first: () => new Array<number>(FRONT).fill(0),
    items: () => (two ? [] : wish.map((c) => cutItem(c))),
    picked: (_h, _g, c) => { if (isCut(c)) { o.cut = c; paper.draw(c, o.hem, here().fit); here().poke(1); b.store['~cut'] = c; } },
    enter: () => { here(); paper.mesh.visible = true; paper.draw(o.cut!, o.hem, star!.fit); },
    show: (line) => { hemOf(line); if (star && paper.mesh.visible) paper.draw(o.cut!, o.hem, star.fit); },
    exit: () => { paper.mesh.visible = false; dressed = true; },
  }));
  if (isCut(String(b.store['~cut']))) o.cut = b.store['~cut'] as FCut;

  // ---- The cloth ----
  const own = ownChoice(b, two ? 1 : 2), fabs = b.vary('fabric', FABRICS.filter((f) => f !== 'fur'), own.length ? 1 : 2) as FabricId[], prints = b.vary('print', PRINTS.filter((q) => q !== 'plain'), two || own.length > 1 ? 1 : 2) as PrintId[], hues = b.varyHues('hue', HUES, 3);
  steps.push(cloth(b, {
    id: 'cloth', icon: 'bn:fabric', shot: body, on: stage, at: [0, 0.75, 0.3], r: 0.6,
    items: () => {
      const left = hues.map((h) => drop(h)), right = [...fabs.map((f) => swatch('fab:' + f, { fabric: f, hex: o.hex }, mats)), ...prints.map((q) => swatch('print:' + q, { fabric: 'felt', hex: o.hex, print: q, hex2: 0xfff6e4 }, mats)), ...own.map((q) => ownSwatch(q, mats))];
      return two ? [...left.map((s) => ({ ...s, half: 0 as const })), ...right.map((s) => ({ ...s, half: 1 as const }))] : [...left, ...right.map((s, i) => ({ ...s, gap: i === 0 }))];
    },
    enter: () => { wear(); star!.poke(1.5); },
    show: (id, now) => {
      const q = word(id);
      if (id.startsWith('own:')) o.own = own.find((x) => x.id === q) ?? null;
      else {
        o.own = null;
        if (id.startsWith('fab:')) o.fabric = q as FabricId;
        else if (id.startsWith('print:')) o.print = o.print === q && !now ? 'plain' : (q as PrintId);
        else o.hex = hexOf(q);
      }
      if (at('cloth')) tintTray(b, ['fab', 'print'], o.hex);
      wear(now);
    },
  }));

  // ---- Big scissors, along the line that was drawn ----
  const table = new Group();
  table.position.set(CUT_X, TOP + 0.01, 0.12);
  b.table.add(table);
  {
    let sheet: Mesh | null = null, piece: Mesh | null = null, marks: Seam | null = null, cut: Seam | null = null;
    const lay = (): void => {
      if (sheet) return;
      sheet = bolt(o, mats, 2.7, 1.5);
      piece = flatPiece(o, mats, FLAT, true);
      piece.position.y = 0.02;
      const dash = new Builder().box(0.07, 0.012, 0.022, 0.004, 0xffffff, {}).build().geometry, turnTo = (t: number, q: Object3D): void => {
        cutWay(o.cut!, o.hem, t, FLAT, q.position);
        cutWay(o.cut!, o.hem, Math.min(1, t + 0.01), FLAT, w);
        cutWay(o.cut!, o.hem, Math.max(0, t - 0.01), FLAT, v);
        q.position.y = 0.04;
        q.rotation.y = -Math.atan2(w.z - v.z, w.x - v.x);
      };
      marks = row(dash, 34, (t, _i, q) => { turnTo(t, q); q.scale.setScalar(0.9); }, () => 0x3b82c4);
      cut = row(new Builder().box(0.1, 0.012, 0.04, 0.005, 0xffffff, {}).build().geometry, 60, (t, _i, q) => { turnTo(t, q); q.position.y = 0.05; }, () => PAL.coral);
      marks.cover(1, 1);
      marks.now();
      table.add(sheet, piece, marks.mesh, cut.mesh);
    };
    steps.push(line(b, {
      id: 'scissors', sound: 'snip', handle: (a, q) => { a.roll = Math.sin(q.p * q.need * 6.2832) * 0.16; a.press = 1; }, icon: 'bn:scissors', shot: bench, on: table, out: [0, 1, 0.25], need: 13, tool: SHEARS,
      path: (t, q) => { cutWay(o.cut!, o.hem, t, FLAT, q); q.y = 0.06; },
      enter: lay,
      cover: (a, z) => cut?.cover(a, z),
      update: (dt) => cut?.update(dt),
      end: (now) => {
        if (now || !sheet) return;
        // The rest of the cloth goes away, and the cut piece jumps up.
        const rest = sheet, pattern = piece!, done = flatPiece(o, mats, FLAT, false);
        done.position.y = 0.03;
        table.add(done);
        marks!.mesh.visible = cut!.mesh.visible = false;
        b.sfx('whoosh', 0.6, 1.1);
        b.fx.star(table.getWorldPosition(v), { n: 16, size: 0.06, out: 1.6, up: 1.4, spread: 0.6 });
        b.tween(0.9, (k) => {
          rest.position.x = easeInOut(k) * 3.4;
          pattern.position.set(-easeInOut(k) * 3, 0.02 + Math.sin(k * Math.PI) * 0.4, 0);
          done.position.y = 0.03 + Math.sin(k * Math.PI) * 0.35;
          done.rotation.x = Math.sin(k * Math.PI) * 0.25;
        });
      },
    }));
    const clear = (): void => { table.clear(); };
    // ---- The machine ----
    if (has('machine')) {
      let m: SewingMachine | null = null;
      const part = [0, 0];
      steps.push(drive(b, {
        id: 'machine', icon: 'bn:machine', shot: { at: [CUT_X - 0.02, TOP + 0.66, 0.12], yaw: 0, pitch: 0.24, w: 2.9, h: 1.6 }, sound: 'stitch',
        enter: () => { clear(); m = new SewingMachine(o, mats, o.trimHex); table.add(m.root); b.sfx('seat', 0.7, 0.9); },
        exit: () => clear(),
        update: (dt) => m?.update(dt),
        drives: (): DriveSpec[] => {
          const wheel: DriveSpec = { mode: 'turn', on: table, at: [0.72, 0.62, 0.4], r: 0.32, need: two ? 7 : 9, half: 1, show: (pos, p) => { part[1] = p; m?.run(pos, two ? (part[0]! + part[1]!) / 2 : p); } };
          return two ? [{ mode: 'pull', on: table, at: [-0.85, 0.24, 0.25], r: 0.45, need: 6, dir: [-1, 0, 0], half: 0, show: (pos, p) => { part[0] = p + pos * 0.02; } }, wheel] : [wheel];
        },
      }));
    }
  }

  // ---- A border along the hem ----
  const fit = (): Animal['fit'] => here().fit;
  if (has('trim')) {
    o.trim = null;
    const kinds = b.vary('trim-kind', FTRIMS, 1) as FTrim[];
    let trim: Mesh | null = null, shown = -1, a1 = 0, z1 = 0;
    const lace = (a: number, z: number): void => {
      const n = Math.round(a * 22) * 100 + Math.round(z * 22);
      if (n === shown || !dressed) return;
      shown = n;
      const k = new Builder(), q = { ...o, trim: kinds[0]! };
      if (a > 0.02) buildHemTrim(k, q, 0.2, 0.2 + a * 0.6, true, fit());
      if (z > 0.02) buildHemTrim(k, q, 0.8 - z * 0.6, 0.8, true, fit());
      trim?.removeFromParent();
      trim?.geometry.dispose();
      trim = a + z > 0.02 ? k.mesh() : null;
      if (trim) here().body.add(trim);
    };
    steps.push(line(b, {
      id: 'trim', sound: 'bead', icon: 'bn:lace', shot: { ...body, at: [0, STAGE + 0.72, 0.1], w: 2.6, h: 1.95 }, on: stage, out: [0, 0, 1], need: 9, tool: NEEDLE,
      path: (t, q) => { onOutfit(o.cut!, o.hem, 0.24 + t * 0.52, 1, q, 0.13, fit()); },
      enter: () => { table.clear(); wear(); },
      cover: (a, z) => { a1 = a; z1 = z; },
      update: () => lace(a1, z1),
      end: (now) => { o.trim = kinds[0]!; if (now) return; b.after(0.3, () => { trim?.removeFromParent(); trim = null; wear(false); }); },
    }));
  }

  // ---- Hat, shoes, bag ----
  if (has('extras')) {
    const hats = b.vary('hat', FHATS.filter((h) => h !== 'knit'), 2) as FHat[], shoes = b.vary('shoes', SHOES, two ? 3 : 2) as Shoe[], bags = b.vary('bag', BAGS, two ? 1 : 2) as Bag[], hh = b.varyHues('extra', HUES, 6).map(hexOf);
    const items = [
      ...hats.map((h, i) => model('hat:' + h, 0.52, [0, 0.2, 0], (k) => buildFriendHat(k, { id: h, hex: hh[i]!, own: null }, 0, 16))),
      ...shoes.map((h, i) => model('shoe:' + h, 0.5, [0, 0.16, 0.25], (k) => buildShoes(k, h, hh[2 + i]!, 14))),
      ...bags.map((h, i) => model('bag:' + h, 0.5, [0.68, 0.36, 0.34], (k) => buildBag(k, h, hh[4 + i]!, 14, false), { turn: [0.15, -1.0, 0] })),
    ];
    steps.push(cloth(b, {
      id: 'extras', icon: 'bn:hatshoe', shot: { ...body, at: [0, STAGE + 1.1, 0.1], h: 2.75 }, on: stage, at: [0, 0.8, 0.3], r: 0.7, sound: 'pick',
      items: () => (two ? items.map((q) => ({ ...q, half: (q.id.startsWith('shoe') ? 1 : 0) as 0 | 1 })) : items),
      enter: () => { table.clear(); wear(); },
      show: (id, now) => {
        const q = word(id);
        if (id.startsWith('hat:')) o.hat = { id: q as FHat, hex: hh[Math.max(0, hats.indexOf(q as FHat))]!, own: null };
        else if (id.startsWith('shoe:')) o.shoes = { id: q as Shoe, hex: hh[2 + Math.max(0, shoes.indexOf(q as Shoe))]! };
        else o.bag = { id: q as Bag, hex: hh[4 + Math.max(0, bags.indexOf(q as Bag))]! };
        if (!now || dressed) wear(now);
        if (!now) star?.joy(0.6);
      },
    }));
  }

  // ---- The runway ----
  let crowd: Animal[] = [], walk = -1, pose = 0, spin = 0, seen = 0;
  const cloak = new Group();
  const show = test(b, {
    id: 'runway', icon: 'bn:runway', shot: { at: [0, STAGE + 1.16, 0.1], yaw: 0, pitch: 0.12, w: 4.4, h: 2.65 }, sec: 6,
    lever: { on: stage, at: [0, 0.8, 0.6], r: 0.6, show: (_p, k) => { if (walk < 0) cloak.scale.setScalar(1 + k * 0.03); } },
    start: () => {
      walk = 0;
      b.sfx('tada', 0.8);
      b.tween(0.7, (k) => { cloak.children.forEach((c, i) => { c.position.x = (i ? 1 : -1) * (0.62 + easeInOut(k) * 1.6); c.scale.x = 1 - easeInOut(k) * 0.72; }); }, () => cloak.removeFromParent());
    },
    run: (t, dt, push) => {
      walk = t;
      if (push > 0.8 && spin < 0.2) spin = 1;
      if (t % 0.5 < dt) b.fx.dot(v.set(Math.sin(t * 5) * 1.6, STAGE + 2.1, 0.5), { n: 2, color: [PAL.pink, PAL.sun, PAL.mint, PAL.sky], size: 0.06, out: 0.5, up: 0.1, fall: 0.25, life: 1.6 });
      if (Math.floor(t / 1.3) !== seen) { seen = Math.floor(t / 1.3); crowd[seen % crowd.length]?.joy(0.8); }
    },
    cheer: () => { pose++; spin = 1; star?.joy(0.9); crowd[pose % Math.max(1, crowd.length)]?.joy(); b.noteUp(pose, 0.6); },
  }), makeShow = show.make;
  show.make = () => {
    table.clear();
    wear();
    const wardrobe = b.host.save.get<Record<string, unknown>>('outfits', {});
    crowd = guests.filter((g) => g !== who).slice(0, 2).map((g, i) => {
      const a = new Animal(g, null, i * 2 + 1);
      a.wear(readOutfit(wardrobe?.[g]));
      a.root.scale.setScalar(0.68);
      a.root.position.set(i ? 1.85 : -1.85, STAGE, 0.35);
      a.root.rotation.y = i ? -0.95 : 0.95;
      b.table.add(a.root);
      return a;
    });
    cloak.add(...[-1, 1].map((s) => { const c = drawn((k) => { for (let i = 0; i < 5; i++) k.pill(0.17, 1.9, i % 2 ? PAL.coral : 0xffa08f, { at: [(i - 2) * 0.27, 1.05, 0], seg: 10 }); }); c.position.set(s * 0.62, 0, 0.95); return c; }));
    stage.add(cloak);
    star!.root.position.set(0, 0, -0.45);
    return makeShow();
  };
  steps.push(show);
  return {
    steps,
    update(dt) {
      if (b.phase === 'over') return;
      const calm = b.reduced ? 0.4 : 1;
      if (star && walk >= 0) {
        // Forward to the edge, a turn for everybody, back again: over and over.
        const c = (walk % 7) / 7, fwd = smoothstep(0, 0.35, c) - smoothstep(0.65, 1, c);
        star.root.position.z = -0.45 + fwd * 0.95;
        star.root.position.y = Math.abs(Math.sin(walk * 5)) * 0.05 * calm * (c < 0.35 || c > 0.65 ? 1 : 0);
        spin = Math.max(0, spin - dt * 0.9);
        const round = c > 0.38 && c < 0.62 ? (c - 0.38) / 0.24 : 0;
        star.root.rotation.y = (easeInOut(round) + easeInOut(1 - spin) * (spin > 0 ? 1 : 0)) * Math.PI * 2;
        for (const a of crowd) a.gaze = clamp((star.root.position.z - 0.35) * (a.root.position.x < 0 ? 0.6 : -0.6), -0.5, 0.5);
      }
      star?.update(b.time, dt, calm);
      for (const a of crowd) a.update(b.time, dt, calm);
    },
    result: (): Show => ({ friend: String((b.store.customer as { it?: Record<string, string> } | undefined)?.it?.[''] ?? who), outfit: { ...o, hem: o.hem.map((q) => Math.round(q * 100) / 100 + 0) } }),
    dispose: () => mats.dispose(),
  };
}
const NEEDLE: ToolSpec = { id: 'trimmer', grip: 'glide', lean: [0.4, 0.4, 0], build: (k) => { k.tube(0.13, 0.13, 0.16, PAL.sun, { at: [0, 0, 0.2], rot: [Q, 0, 0], seg: 16 }).tube(0.16, 0.16, 0.03, PAL.cream, { at: [0, 0, 0.11], rot: [Q, 0, 0], seg: 16 }).tube(0.16, 0.16, 0.03, PAL.cream, { at: [0, 0, 0.29], rot: [Q, 0, 0], seg: 16 }); } };

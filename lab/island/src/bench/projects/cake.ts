/**
 * A cake, from the egg to the last crumb: eggs crack into the bowl, two colours are stirred into a new
 * one, the tin goes into the oven and the cake grows in its window, icing is spread with the finger and
 * runs down the side, fruit goes wherever it is put. Only the knife shows what is inside. Then friends eat it.
 */
import { Group, Mesh, Vector3, type Object3D } from 'three';
import { clamp, damp } from '../../core/math.ts';
import { PAL } from '../../render/palette.ts';
import { Builder } from '../../render/toy.ts';
import { addIcon } from '../../ui/icons.ts';
import type { Bench } from '../bench.ts';
import { Animal, KINDS } from '../crafts/animal.ts';
import { DOTS, Icing, SWEETS, TALL, TINS, blend, buildCake, candle, candleAngle, dotAngle, readCake, rim, sweet, type CakeLook, type Sweet, type Tin } from '../crafts/bakery.ts';
import { finale } from '../crafts/finale.ts';
import { drawn, drop as fall, planJobs } from '../crafts/parts.ts';
import { HUES, hexOf, model } from '../items.ts';
import { readOutfit } from '../looks/outfit.ts';
import { shade } from '../rooms-craft.ts';
import { cover, drive, effort, fit, ice, pick, row, stamp, touchMesh } from '../steps/index.ts';
import { mix } from '../steps/mix.ts';
import type { ToolSpec } from '../tools.ts';
import type { Project, ProjectDef, Shot, StepDef, V3 } from '../types.ts';

addIcon('cake', '<path d="M10 34h44v18a5 5 0 0 1-5 5H15a5 5 0 0 1-5-5z" fill="#ffd9a8"/><path d="M10 38c0-12 44-12 44 0-4 8-9 0-14 4-5 5-9-2-15 1-7 4-12 2-15-5z" fill="#ff9fc4"/><path d="M32 26V13" stroke="#7cc8ee" stroke-width="6" stroke-linecap="round"/><circle cx="32" cy="8" r="4" fill="#ffc94d"/>');
addIcon('bn:icing', '<path d="M12 10h40L34 50h-4z" fill="#ff9fc4"/><path d="M14 10h36l-3 8H17z" fill="#fff6e4"/><path d="M28 46h8l-2 10h-4z" fill="#b9b3cc"/>');
addIcon('bn:beads', '<g><circle cx="12" cy="24" r="8" fill="#ff8a7a"/><circle cx="24" cy="38" r="8" fill="#ffc94d"/><circle cx="41" cy="38" r="8" fill="#7cc8ee"/><circle cx="52" cy="24" r="8" fill="#8fdcb4"/></g>');
addIcon('bn:candle', '<rect x="24" y="26" width="16" height="32" rx="5" fill="#7cc8ee"/><path d="M32 5c6 7 7 10 7 13a7 7 0 0 1-14 0c0-3 1-6 7-13z" fill="#ffc94d"/>');
addIcon('bn:egg', '<path d="M12 30c0-14 9-24 20-24s20 10 20 24l-7-5-6 6-7-6-7 6-6-6z" fill="#fff0dc"/><path d="M12 38l7-5 6 6 7-6 7 6 6-6 7 5c0 10-9 17-20 17S12 48 12 38z" fill="#ffe3c4"/><circle cx="32" cy="36" r="7" fill="#ffc94d"/>');
addIcon('bn:tin', '<path d="M32 54C10 40 8 28 12 20c4-9 16-8 20 0 4-8 16-9 20 0 4 8 2 20-20 34z" fill="#ffd9a8" stroke="#aab4c8" stroke-width="6" stroke-linejoin="round"/>');
addIcon('bn:oven', '<rect x="8" y="8" width="48" height="48" rx="8" fill="#ff8a7a"/><rect x="15" y="24" width="34" height="25" rx="5" fill="#ffd98a"/><path d="M22 47c0-14 20-14 20 0z" fill="#c98a4e"/><circle cx="18" cy="16" r="3.5" fill="#fff6e4"/><circle cx="29" cy="16" r="3.5" fill="#fff6e4"/>');
addIcon('bn:layers', '<rect x="10" y="42" width="44" height="12" rx="5" fill="#ffd9a8"/><rect x="12" y="35" width="40" height="8" rx="4" fill="#ff7f98"/><rect x="10" y="24" width="44" height="12" rx="5" fill="#ffd9a8"/><rect x="12" y="17" width="40" height="8" rx="4" fill="#fff6e4"/><rect x="10" y="8" width="44" height="10" rx="5" fill="#ffd9a8"/>');
addIcon('bn:spread', '<path d="M6 44c4-12 48-12 52 0-4 8-9 1-14 5-6 5-10-2-16 0-9 4-18 4-22-5z" fill="#ff9fc4"/><path d="M20 32L48 8" stroke="#c4cbdc" stroke-width="9" stroke-linecap="round"/><path d="M42 13l10-8" stroke="#c98a4e" stroke-width="10" stroke-linecap="round"/>');
addIcon('bn:berry', '<path d="M32 58C16 48 10 34 14 24c8-6 28-6 36 0 4 10-2 24-18 34z" fill="#f0475c"/><path d="M32 24L16 16l10-2 6-8 6 8 10 2z" fill="#5fbf6a"/><g fill="#ffe08a"><circle cx="25" cy="34" r="2"/><circle cx="38" cy="33" r="2"/><circle cx="32" cy="43" r="2"/></g>');
addIcon('bn:slice', '<path d="M8 44L56 30v16L8 58z" fill="#ffd9a8"/><path d="M8 50l48-14v5L8 55z" fill="#ff7f98"/><path d="M8 44C16 26 40 18 56 22v9L8 45z" fill="#fff6e4"/><circle cx="42" cy="17" r="6" fill="#e0384f"/>');
addIcon('bn:eat', '<circle cx="32" cy="36" r="22" fill="#ffd9a8"/><circle cx="24" cy="30" r="4" fill="#4a4460"/><circle cx="40" cy="30" r="4" fill="#4a4460"/><path d="M20 40c4 12 20 12 24 0z" fill="#ff8a7a"/><path d="M44 12l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#ffc94d"/>');

const TOP = 0.93, STAND = 0.36, R = 0.62, Q = Math.PI / 2;
const FILLS: Record<string, number> = { berry: 0xff5f7e, cream: 0xfff6e4, lemon: 0xffd84d, choco: 0x9a6442, blue: 0x7a86e8 };
const word = (id: string): string => id.slice(id.indexOf(':') + 1);
/** A long flat knife for icing, seen from its side. */
const SPATULA: ToolSpec = { id: 'spatula', grip: 'follow', build: (k) => { k.box(0.13, 0.5, 0.03, 0.014, 0xd3d8e6, { at: [0.1, 0.16, 0.07], rot: [-0.5, 0, -0.5], seg: 2 }).pill(0.06, 0.3, PAL.wood, { at: [0.36, 0.55, -0.12], rot: [-0.5, 0, -0.5], seg: 8 }); } };
const KNIFE: ToolSpec = { id: 'cakeknife', grip: 'follow', build: (k) => { k.box(0.035, 0.2, 0.75, 0.015, 0xd3d8e6, { at: [0, 0.1, 0.1] }).box(0.075, 0.13, 0.36, 0.04, PAL.coral, { at: [0, 0.14, 0.64], seg: 2 }); } };

export const cake: ProjectDef = {
  id: 'cake',
  who: 'unicorn',
  room: 'kitchen',
  /** On a small table beside the door; one slice is already gone, so that the inside shows. */
  show: (c): Object3D => {
    const k = new Builder(), y = 0.98;
    k.tube(0.86, 0.86, 0.12, PAL.cream, { at: [0, y - 0.08, 0], seg: 20 }).tube(0.13, 0.2, y - 0.14, PAL.wood, { at: [0, (y - 0.14) / 2, 0], seg: 8 }).tube(0.38, 0.46, 0.1, PAL.wood, { at: [0, 0.05, 0], seg: 12 });
    buildCake(k, readCake(c), 0.64, { from: 0.62, to: 0.1 + Math.PI * 2, seg: 32, at: [0, y - 0.02, 0] });
    return k.mesh(undefined, false);
  },
  build,
};

function build(b: Bench): Project {
  const two = b.players === 2, L = b.level, stage = new Group(), steps: StepDef[] = [];
  const jobs = planJobs(b, ['eggs', 'batter', 'tin', 'bake', 'layers', 'spread', 'pipe', 'deco', 'candles', 'cut', 'eat'] as const, ['batter', 'bake', 'spread', 'cut', 'eat'], [7, 7, 7, 7, 7]);
  const creams = b.varyHues('glaze', HUES.filter((h) => distinct(h.hex)), 3), look: CakeLook = { tin: b.vary('tin', TINS, 1)[0]! as Tin, batter: 0xffe3a6, fill: [FILLS.berry!, FILLS.cream!], cream: blend(hexOf(creams[0]!), 0xffffff, 0.2), pipe: hexOf(b.varyHues('pipe', HUES, 1)[0]!), piped: false, tops: [], candles: 0 };
  stage.position.set(0, TOP, 0);
  b.table.add(stage);
  const here = (id: string): boolean => b.project?.steps[b.index]?.id === id, clean = (): void => { for (const o of [...stage.children]) stage.remove(o); };
  const near: Shot = { at: [0, TOP + STAND + 0.32, 0], yaw: 0, pitch: 0.72, w: 2.2, h: 1.3 }, front: Shot = { at: [0, TOP + 0.6, 0], yaw: 0, pitch: 0.3, w: 2.5, h: 1.4 };
  const stand = drawn((k) => k.lathe([[0.26, 0], [0.3, 0.03], [0.08, 0.09], [0.08, 0.24], [0.5, 0.3], [0.86, 0.31], [0.9, 0.35], [0.86, STAND], [0, STAND]], PAL.sky, { seg: 40 }));
  const bowl = drawn((k) => k.lathe([[0.32, 0], [0.62, 0.14], [0.76, 0.44], [0.8, 0.47], [0.74, 0.46], [0.6, 0.18], [0, 0.1]], PAL.mint, { seg: 34 }).ring(0.77, 0.035, 0xfff6e4, { at: [0, 0.46, 0], rot: [Q, 0, 0], seg: 34 }));
  /** The cake as it is by now, on its stand. */
  const dish = new Group();
  const serve = (o: Parameters<typeof buildCake>[3] = {}): void => {
    clean();
    dish.clear();
    dish.position.set(0, STAND, 0);
    dish.add(drawn((k) => buildCake(k, look, R, o)));
    stage.add(stand, dish);
  };
  const topY = (TALL + 0.07) * R;
  let icing: Icing | null = null;

  const add: Record<string, () => void> = {
    eggs: () => {
      const n = two ? 4 : 3, eggs: { root: Group; halves: Mesh[]; crack: Mesh; yolk: Mesh; x: number }[] = [];
      for (let i = 0; i < n; i++) {
        const hex = [0xfff0dc, 0xf6cfa4, 0xd9ecf6, 0xffe0d8][i % 4]!, root = new Group(), x = (i - (n - 1) / 2) * (two ? 0.54 : 0.62);
        const halves = [0, 1].map((u) => drawn((k) => {
          const g = new Builder().ball(0.26, hex, { seg: 18, rings: 14 }).build().geometry, P = g.getAttribute('position');
          for (let j = 0; j < P.count; j++) { const y = P.getY(j), a = Math.atan2(P.getX(j), P.getZ(j)), z = (Math.round(a * 3) % 2 ? 0.02 : -0.02); if (u ? y < z : y > z) { P.setXYZ(j, P.getX(j) * 0.96, z, P.getZ(j) * 0.96); } else P.setY(j, y * 1.22); }
          k.add(g, hex);
        }));
        const crack = drawn((k) => { for (let j = -3; j <= 3; j++) k.box(0.014, 0.085, 0.014, 0.004, 0xa07f62, { at: [Math.sin(j * 0.36) * 0.262, 0, Math.cos(j * 0.36) * 0.262], rot: [0, j * 0.36, j % 2 ? 0.75 : -0.75] }); });
        const yolk = drawn((k) => k.ball(0.19, 0xfdf6e6, { scale: [1.25, 0.35, 1.25], seg: 16 }).ball(0.12, PAL.sun, { at: [0, 0.05, 0], seg: 14 }));
        crack.visible = yolk.visible = false;
        root.add(...halves, crack);
        root.position.set(x, 0.95, 0.1);
        eggs.push({ root, halves, crack, yolk, x });
      }
      const full = drawn((k) => k.tube(0.6, 0.55, 0.04, 0xfff3d6, { at: [0, 0.27, 0], seg: 30 }));
      steps.push(effort(b, {
        id: 'eggs', icon: 'bn:egg', shot: { ...front, at: [0, TOP + 0.72, 0], pitch: 0.36, w: two ? 3.1 : 2.5, h: 1.6 }, motion: 'tap', sound: 'tick', need: 3, fine: 1,
        enter: () => { clean(); stage.add(bowl, full); for (const e of eggs) { stage.add(e.root, e.yolk); fall(b, e.root, 0.95); } },
        spots: () => eggs.map((e) => ({
          on: stage, at: [e.x, 0.95, 0.36] as V3, r: 0.28,
          show: (q, kick) => { e.crack.visible = q > 0.2 && q < 1; e.crack.scale.y = 0.5 + q; e.root.rotation.z = kick * 0.12; e.root.scale.setScalar(1 + kick * 0.04); },
          notch: (i) => b.noteUp(i, 0.4),
          end: (now) => {
            if (now) return;
            e.crack.visible = false;
            e.yolk.visible = true;
            const to = e.x * 0.42;
            b.tween(0.75, (k) => {
              const t = clamp(k * 1.5, 0, 1);
              e.halves.forEach((h, i) => { h.position.y = (i ? 1 : -1) * 0.12 * t; h.rotation.z = (i ? 1 : -1) * 0.9 * t; h.position.x = (i ? 0.16 : -0.16) * t; h.scale.setScalar(Math.max(0.001, 1 - Math.max(0, k - 0.65) / 0.35)); });
              e.yolk.position.set(e.x + (to - e.x) * k, 0.92 - 0.6 * k * k, 0.1);
            }, () => { b.sfx('plop', 0.7); b.fx.dot(e.yolk.getWorldPosition(v), { n: 6, color: 0xfff3d6, size: 0.03, out: 0.5, up: 0.9, fall: 1, life: 0.5 }); });
          },
        })),
      }));
    },
    batter: () => steps.push(mix(b, {
      id: 'batter', icon: 'bn:mix', shot: { at: [0, TOP + 0.62, 0], yaw: 0, pitch: 0.62, w: 2.6, h: 1.5 }, on: stage, at: [0, 0.36, 0], r: 0.67, base: 0xffecc0,
      enter: () => { clean(); stage.add(bowl); },
      tone: (hex) => { look.batter = hex; },
      exit: clean,
    })),
    tin: () => {
      const m = new Group(), tins = b.vary('tins', TINS, two ? 2 : 3) as Tin[];
      const again = (now: boolean): void => {
        m.clear();
        m.add(drawn((k) => { wall(k, look.tin, R * 1.08, 0.34); pool(k, look.tin, R * 1.05, 0.24, look.batter); k.ball(0.16, look.cream, { at: [1.0, 0.16, 0.25], seg: 16 }).lathe([[0.14, 0], [0.26, 0.12], [0.3, 0.2], [0.24, 0.16], [0, 0.06]], 0xfff6e4, { at: [1.0, 0, 0.25], seg: 20 }); }));
        if (!now) b.tween(0.4, (q) => m.scale.set(1 + Math.sin(q * Math.PI) * 0.05, 1 - Math.sin(q * Math.PI) * 0.08, 1 + Math.sin(q * Math.PI) * 0.05));
      };
      steps.push(pick(b, {
        id: 'tin', icon: 'bn:tin', shot: { ...near, at: [0.1, TOP + 0.3, 0], w: 2.5 }, on: stage, at: [0, 0.2, 0], r: 0.7, sound: 'clank',
        items: () => {
          const t = tins.map((q) => model('tin:' + q, 0.56, [0, 0, 0], (k) => { wall(k, q, 0.42, 0.2); pool(k, q, 0.4, 0.13, 0xffe3a6); }, { turn: [0.85, 0, 0] })), h = creams.slice(0, two ? 2 : 3).map((q) => model('cream:' + q, 0.5, [0, 0, 0], (k) => { const c = blend(hexOf(q), 0xffffff, 0.2); k.ball(0.4, c, { scale: [1, 0.6, 1], seg: 18 }).ball(0.28, c, { at: [0, 0.24, 0], scale: [1, 0.7, 1], seg: 16 }).cone(0.15, 0.26, c, { at: [0, 0.48, 0], seg: 12 }); }));
          return two ? [...t.map((q) => ({ ...q, half: 0 as const })), ...h.map((q) => ({ ...q, half: 1 as const }))] : [...t, ...h.map((q, i) => ({ ...q, gap: i === 0 }))];
        },
        enter: () => { clean(); stage.add(m); again(true); },
        show: (id, now) => { if (id.startsWith('tin:')) look.tin = word(id) as Tin; else look.cream = blend(hexOf(word(id)), 0xffffff, 0.2); again(now); },
      }));
    },
    bake: () => steps.push(oven(b, stage, look, clean)),
    layers: () => {
      const gaps = 0.62, fills = b.vary('fill', Object.keys(FILLS), two ? 4 : 4);
      let given = 0;
      const again = (gap: number): void => { dish.clear(); dish.add(drawn((k) => buildCake(k, { ...look, fill: [given & 1 ? look.fill[0] : shade(look.batter, 1.05), given & 2 ? look.fill[1] : shade(look.batter, 1.05)] }, R, { iced: false, gap }))); };
      steps.push(fit(b, {
        id: 'layers', icon: 'bn:layers', shot: { ...front, at: [0, TOP + 0.9, 0], pitch: 0.3, w: 2.5, h: 1.75 }, end: 'tick', sound: 'squish',
        items: () => fills.map((f) => model('fill:' + f, 0.5, [0, 0, 0], (k) => k.lathe([[0.26, 0], [0.38, 0.1], [0.38, 0.46], [0.3, 0.54], [0, 0.54]], FILLS[f]!, { at: [0, -0.32, 0], seg: 18 }).tube(0.34, 0.34, 0.14, PAL.coral, { at: [0, 0.28, 0], seg: 18 }).ball(0.1, 0xffffff, { at: [-0.18, 0.02, 0.32], seg: 8 }))),
        places: () => [0, 1].map((i) => ({ id: 'f' + i, on: dish, at: [0, (0.23 + i * 0.255 + gaps * (0.62 + i)) * R, R * 0.75] as V3, r: 0.4, half: two ? (i as 0 | 1) : undefined })),
        enter: () => { serve({ iced: false, gap: gaps }); again(gaps); },
        put: (p, item, now) => { const i = Number(p.id.slice(1)); look.fill[i] = FILLS[word(item)] ?? look.fill[i]!; given |= 1 << i; if (!now) { again(gaps); b.fx.dot(dish.localToWorld(v.set(...p.at)), { n: 8, color: look.fill[i]!, size: 0.035, out: 0.8, up: 0.4, fall: 1, life: 0.5 }); } },
      }));
    },
    spread: () => steps.push(cover(b, {
      id: 'spread', icon: 'bn:spread', shot: { ...near, h: 1.25, w: 1.9 }, on: dish, r: 0.13, out: [0, 1, 0.4], tool: SPATULA, sound: 'squish',
      cells: () => { icing = new Icing(look.tin, look.cream, R); dish.position.set(0, STAND, 0); return icing.cells; },
      enter: () => { serve({ iced: false }); dish.add(icing!.mesh); },
      show: (i, k) => icing!.set(i, k),
      update: () => icing!.update(),
    })),
    pipe: () => {
      const dots = row(new Builder().ball(0.085, 0xffffff, { seg: 10 }).cone(0.05, 0.09, 0xffffff, { at: [0, 0.075, 0], seg: 8 }).build().geometry, DOTS, (_t, i, o) => { const a = dotAngle(i), r = (rim(look.tin, a) - 0.07) * R; o.position.set(Math.sin(a) * r, topY + 0.02, Math.cos(a) * r); }, (i) => (i % 2 ? look.pipe : 0xfff6e4));
      steps.push(ice(b, {
        id: 'pipe', icon: 'bn:icing', shot: near, on: dish, out: [0, 1, 0.2],
        path: (t, o) => { const a = (t - 0.5) * Math.PI * 1.94, r = (rim(look.tin, a) - 0.07) * R; o.set(Math.sin(a) * r, topY + 0.06, Math.cos(a) * r); },
        cover: (a, z) => dots.cover(a, z),
        enter: () => { serve(); dish.add(dots.mesh); },
        update: (dt) => dots.update(dt),
        end: (now) => { look.piped = true; if (now) dots.now(); },
      }));
    },
    deco: () => {
      const kinds = b.vary('sweet', SWEETS, two ? 6 : 6) as Sweet[], bed = { it: null as Mesh | null };
      const m = new Group(), middle = new Vector3();
      steps.push(stamp(b, {
        id: 'deco', icon: 'bn:berry', shot: near, max: 18, first: { shape: kinds[0]!, hue: '' },
        items: () => kinds.map((q) => model('shape:' + q, 0.5, [0, 0, 0], (k) => sweet(k, q, [0, -0.32, 0], 0.72, 14))),
        surface: (x, y, out) => {
          if (!bed.it) {
            serve();
            m.clear();
            dish.add(m);
            const ghost = new Icing(look.tin, look.cream, R);
            ghost.cells.forEach((_c, i) => ghost.set(i, 1));
            ghost.update();
            // The icing itself is what the finger lands on; it is drawn too.
            bed.it = ghost.mesh;
            dish.add(bed.it);
            dish.updateWorldMatrix(true, true);
          }
          return touchMesh(b, [bed.it], x, y, dish.localToWorld(middle.set(0, topY, 0)), out);
        },
        middle: (o) => dish.localToWorld(o.set(0, topY, 0)),
        place: (i, o) => { const a = i * 2.4 + 0.5, r = (0.18 + ((i * 5) % 7) * 0.08) * R; return dish.localToWorld(o.set(Math.sin(a) * r, topY, Math.cos(a) * r)); },
        show: (prints, now, _h) => {
          look.tops = prints.map((p) => { const x = (p.u - 0.5) * 3, z = (p.v - 0.5) * 3, l = Math.hypot(x, z), most = rim(look.tin, Math.atan2(x, z)) - (look.piped ? 0.24 : 0.14), k = l > most ? most / l : 1; return { id: p.shape as Sweet, x: Math.round(x * k * 100) / 100, z: Math.round(z * k * 100) / 100 }; });
          if (!here('deco')) return;
          // One mesh for each, so that the last one can land by itself.
          while (m.children.length > look.tops.length || (!now && prints.length === 18 && m.children.length === 18)) m.remove(m.children[0]!);
          look.tops.forEach((t, i) => {
            if (m.children[i]) return;
            const o = drawn((k) => sweet(k, t.id, [0, 0, 0], 0.27 * 0.62 * (R / 0.62)));
            o.position.set(t.x * R, topY, t.z * R);
            m.add(o);
            if (!now) b.tween(0.35, (k) => { o.position.y = topY + (1 - k) * (1 - k) * 0.5; o.scale.set(1 + Math.sin(k * Math.PI) * 0.2, 1 + Math.sin(k * 6) * 0.12 * (1 - k), 1 + Math.sin(k * Math.PI) * 0.2); }, () => { o.position.y = topY; o.scale.setScalar(1); });
          });
        },
      }));
      // The scene is there from the first picture on, not from the first touch.
      const def = steps[steps.length - 1]!, make = def.make;
      def.make = () => { bed.it = null; const s = make(), enter = s.enter?.bind(s); s.enter = () => { serve(); m.clear(); dish.add(m); enter?.(); }; return s; };
    },
    candles: () => {
      const n = Math.min(two ? 6 : 5, 2 + L);
      steps.push(fit(b, {
        id: 'candles', icon: 'bn:candle', shot: { ...near, pitch: 0.5, at: [0, TOP + STAND + 0.42, 0] }, once: true,
        items: () => Array.from({ length: n }, (_, i) => model('c' + i, 0.3, [0, 0, 0], (k) => candle(k, i, [0, -0.15, 0], 1.1))),
        places: () => Array.from({ length: n }, (_, i) => { const a = candleAngle(i, n), r = 0.42 * R; return { id: 'p' + i, on: dish, at: [Math.sin(a) * r, topY, Math.cos(a) * r] as V3, r: 0.16 }; }),
        enter: () => serve(),
        put: (p, id, now) => {
          look.candles = Math.max(look.candles, 0);
          if (now) { look.candles = n; return; }
          const m = drawn((k) => candle(k, Number(id.slice(1)), [0, 0, 0]));
          m.position.set(...p.at);
          dish.add(m);
          b.fx.star(dish.localToWorld(v.set(p.at[0], p.at[1] + 0.35, p.at[2])), { n: 4, size: 0.04, out: 0.4, up: 0.5 });
        },
        exit: () => { look.candles = n; },
      }));
    },
    cut: () => {
      const pieces: Mesh[] = [], lines: Mesh[] = [], done = [0, 0, 0], away = { k: 0 };
      steps.push(effort(b, {
        id: 'cut', icon: 'bn:slice', shot: { ...near, pitch: 0.6, at: [0, TOP + STAND + 0.32, 0.1], w: 2.3, h: 1.35 }, motion: 'rub', tool: KNIFE, sound: 'sawing', need: 4,
        enter: () => {
          serve();
          dish.clear();
          pieces.push(...slices(look));
          dish.add(...pieces);
          for (let i = 0; i < 3; i++) { const m = drawn((k) => k.box(0.055, 0.03, R * 2.05, 0.012, shade(look.cream, 0.62), { at: [0, topY + 0.004, 0] })); m.rotation.y = cutAngle(i); m.scale.setScalar(0.001); lines.push(m); dish.add(m); }
        },
        spots: () => [0, 1, 2].map((i) => {
          const a = cutAngle(i);
          return {
            on: dish, at: [Math.sin(a) * R * 0.62, topY + 0.1, Math.cos(a) * R * 0.62] as V3, out: [0, 1, 0.5] as V3, r: 0.22, half: two && i !== 1 ? ((i ? 1 : 0) as 0 | 1) : undefined,
            show: (q: number) => { done[i] = q; const m = lines[i]; if (m) m.scale.set(1, 1, Math.max(0.001, q)); },
            notch: (n: number) => b.noteUp(n + i * 2, 0.35),
          };
        }),
        sparks: (bb, s) => bb.fx.dot(s.world, { n: 2, color: [blend(look.batter, 0xffffff, 0.3), look.cream], size: 0.03, out: 0.5, up: 0.5, fall: 1, life: 0.5 }),
        update: (dt) => {
          // With every stroke the pieces part a little more: that is what one sees when the knife is gone.
          away.k = damp(away.k, (done[0]! + done[1]! + done[2]!) / 3, 6, dt);
          pieces.forEach((m, i) => { const a = cutAngle(i) + Math.PI / 6; m.position.set(Math.sin(a) * 0.13 * away.k, 0, Math.cos(a) * 0.13 * away.k); });
          for (const m of lines) m.visible = away.k < 0.6;
        },
      }));
    },
    eat: () => steps.push(end.def),
  };

  // ---- Friends at the table ----
  const guests = b.vary('guest', KINDS, 3), plates: Group[] = [], bites = [0, 0, 0];
  let animals: Animal[] = [];
  const end = finale(b, {
    id: 'eat', icon: 'bn:eat', shot: { at: [0, TOP + 0.62, 0.1], yaw: 0, pitch: 0.24, w: 3.0, h: 1.65 }, stage, at: [0, 0, 0.55], sec: 6,
    enter: clean,
    parcel: () => {
      const g = new Group(), s = new Group();
      s.scale.setScalar(0.62);
      const st = stand.clone();
      s.add(st, ...slices(look).map((m, i) => { const a = cutAngle(i) + Math.PI / 6; m.position.set(Math.sin(a) * 0.1, STAND, Math.cos(a) * 0.1); return m; }));
      g.add(s);
      return g;
    },
    cast: () => {
      const saved = b.host.save.get<Record<string, unknown>>('outfits', {});
      animals = guests.map((id, i) => {
        const a = new Animal(id, null, i * 1.7);
        a.root.scale.setScalar(0.62);
        a.root.position.set((i - 1) * 1.02, 0, i === 1 ? -0.42 : -0.15);
        a.root.rotation.y = -(i - 1) * 0.3;
        a.wear(readOutfit(saved?.[id]), false);
        return a;
      });
      return { animals };
    },
    wear: () => {
      const s = slices(look);
      for (let i = 0; i < 3; i++) {
        const g = new Group(), plate = drawn((k) => k.lathe([[0.2, 0], [0.34, 0.05], [0.36, 0.07], [0.2, 0.035], [0, 0.03]], [PAL.sky, PAL.pink, PAL.mint][i]!, { seg: 28 })), m = s[i]!;
        // Lying with its open side towards the child: the colours inside are the surprise.
        const hold = new Group();
        m.position.set(-Math.sin(cutAngle(i) + Math.PI / 6) * R * 0.55, 0.03, -Math.cos(cutAngle(i) + Math.PI / 6) * R * 0.55);
        hold.add(m);
        hold.rotation.y = -(cutAngle(i) + Math.PI / 6) + 2.3;
        hold.scale.setScalar(0.85);
        g.add(plate, hold);
        g.position.set((i - 1) * 0.92, 0, 0.62 + (i === 1 ? 0.12 : 0));
        stage.add(g);
        plates.push(g);
        b.tween(0.45, (k) => { g.scale.setScalar(Math.max(0.001, k * (1 + Math.sin(k * Math.PI) * 0.25))); });
      }
    },
    show: (t, _dt, push) => {
      plates.forEach((g, i) => {
        // Four bites each, one after the other; touching makes them eat faster.
        const n = clamp(Math.floor((t + push * 0.6 - 1.7 - i * 0.28) / 0.85) + 1, 0, 4), hold = g.children[1]!;
        if (n > bites[i]!) {
          bites[i] = n;
          b.sfx('crunch', 0.5, 0.95 + i * 0.12);
          animals[i]?.poke(0.8);
          if (n === 4) animals[i]?.joy();
          b.fx.dot(g.getWorldPosition(v), { n: 6, color: [blend(look.batter, 0xffffff, 0.3), look.cream], size: 0.035, out: 0.6, up: 1, fall: 1, life: 0.6 });
        }
        const s = 0.85 * [1, 0.8, 0.58, 0.34, 0.001][bites[i]!]!;
        hold.scale.setScalar(hold.scale.x + (s - hold.scale.x) * 0.2);
      });
    },
  });
  for (const j of jobs) add[j]?.();
  return {
    steps,
    update: (dt) => end.update(dt),
    result: () => ({ ...look, fill: [...look.fill], tops: look.tops.map((t) => ({ ...t })) }),
    dispose: () => end.dispose(),
  };
}
const v = new Vector3();
/** Icing that can be told from the baked cake below it: no sand, no straw. */
const distinct = (hex: number): boolean => { const r = hex >> 16, g = (hex >> 8) & 255, bl = hex & 255; return !(r > 225 && g > 170 && bl < 235); };
const cutAngle = (i: number): number => ((i - 1) * Math.PI) / 3;
const slices = (q: CakeLook): Mesh[] => Array.from({ length: 6 }, (_, i) => drawn((k) => buildCake(k, q, R, { from: cutAngle(i), to: cutAngle(i + 1), seg: 60 })));

/** The wall of a tin and what is poured into it. */
function wall(k: Builder, tin: Tin, r: number, h: number): void {
  const n = 40;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, c = ((i + 1) / n) * Math.PI * 2, x = Math.sin(a) * rim(tin, a) * r, z = Math.cos(a) * rim(tin, a) * r, x2 = Math.sin(c) * rim(tin, c) * r, z2 = Math.cos(c) * rim(tin, c) * r, l = Math.hypot(x2 - x, z2 - z);
    k.box(l + 0.02, h, 0.035, 0.012, 0xb9c3d6, { at: [(x + x2) / 2, h / 2, (z + z2) / 2], rot: [0, Math.atan2(-(z2 - z), x2 - x), 0] });
  }
}
function pool(k: Builder, tin: Tin, r: number, y: number, hex: number): void {
  buildCake(k, { tin, batter: hex, fill: [hex, hex], cream: hex, pipe: hex, piped: false, tops: [], candles: 0 }, r * 0.98, { bare: true, at: [0, y - TALL * r * 1.05, 0], seg: 40 });
}
/** The oven: turning its knob makes it warm, and in its window the cake grows. */
function oven(b: Bench, stage: Group, look: CakeLook, clean: () => void): StepDef {
  const two = b.players === 2, box = new Group(), inside = new Group(), H = 1.5, W = 1.9, Y = 0.62;
  const shell = drawn((k) => {
    k.box(W, 0.4, 1.0, 0.08, PAL.coral, { at: [0, H - 0.2, 0], seg: 2 }).box(W, 0.2, 1.0, 0.06, PAL.coral, { at: [0, 0.1, 0], seg: 2 }).box(W - 0.1, 1.2, 0.08, 0.03, 0x8a5548, { at: [0, 0.7, -0.45] });
    for (const s of [-1, 1]) k.box(0.26, 1.2, 1.0, 0.06, PAL.coral, { at: [s * (W / 2 - 0.13), 0.7, 0], seg: 2 }).tube(0.07, 0.09, 0.12, 0x6b6478, { at: [s * 0.75, -0.03, 0.3], seg: 10 });
    // The rack.
    for (let i = -5; i <= 5; i++) k.pill(0.014, 0.8, 0xd3d8e6, { at: [i * 0.13, 0.3, 0], rot: [Q, 0, 0], seg: 5 });
    k.box(W * 0.8, 0.06, 1.06, 0.03, 0xfff6e4, { at: [0, H + 0.02, 0] });
  });
  const lampLight = drawn((k) => k.box(W - 0.5, 1.0, 0.03, 0.01, 0xffb45e, { at: [0, 0.68, -0.39], pat: 'glow', color2: 0xffcf7a }));
  const door = new Group(), knobs = (two ? [-0.6, 0.6] : [0.55]).map((x) => { const m = drawn((k) => k.tube(0.17, 0.19, 0.1, 0xfff6e4, { rot: [Q, 0, 0], seg: 20 }).box(0.06, 0.3, 0.09, 0.025, PAL.sun, { at: [0, 0.03, 0.06], seg: 2 })); m.position.set(x, H - 0.2, 0.55); return m; });
  door.add(drawn((k) => { const w = W - 0.44, h = 0.96; for (const s of [-1, 1]) k.box(0.1, h, 0.08, 0.03, 0xe8705f, { at: [s * (w / 2 - 0.05), h / 2, 0] }).box(w, 0.1, 0.08, 0.03, 0xe8705f, { at: [0, s < 0 ? 0.05 : h - 0.05, 0] }); k.pill(0.035, w * 0.7, PAL.sun, { at: [0, h - 0.05, 0.1], rot: [0, 0, Q], seg: 8 }); }));
  door.position.set(0, 0.2, 0.5);
  let sponge: Mesh | null = null, warm = 0;
  const p = [0, 0], heat = (): number => clamp(two ? (p[0]! + p[1]!) / 2 : p[0]!, 0, 1);
  return drive(b, {
    id: 'bake', icon: 'bn:oven', shot: { at: [0, TOP + 0.76, 0.2], yaw: 0, pitch: 0.12, w: 2.1, h: 1.6 }, sound: 'ratchet',
    enter: () => {
      clean();
      inside.clear();
      const r = 0.55;
      sponge = drawn((k) => buildCake(k, look, r, { iced: false, seg: 56 }));
      const tin = drawn((k) => wall(k, look.tin, r * 1.05, 0.2));
      inside.add(sponge, tin);
      inside.position.set(0, 0.32, 0);
      box.add(shell, lampLight, inside, door, ...knobs);
      stage.add(box);
      fall(b, box, 0);
    },
    drives: () => knobs.map((m, i) => ({
      mode: 'turn' as const, on: box, at: [m.position.x, m.position.y, 0.62] as V3, r: 0.22, need: 4, half: two ? (i as 0 | 1) : undefined,
      show: (pos: number, q: number) => { m.rotation.z = -pos; p[i] = q; },
      beat: (n: number) => { if (n % 2 === 0) b.noteUp(Math.floor(n / 2), 0.35); },
      end: (now: boolean) => {
        if (now || heat() < 0.999) return;
        b.sfx('ding', 0.7);
        b.tween(1.0, (k) => { const e = k * k * (3 - 2 * k); door.rotation.x = Math.min(1, e * 1.6) * 1.45; inside.position.set(0, 0.32 + 0.05 * e, 0.62 * Math.max(0, e * 1.5 - 0.5)); });
        b.fx.dot(box.localToWorld(v.set(0, Y + 0.3, 0.7)), { n: 14, color: 0xffffff, size: 0.09, out: 0.5, up: 1.2, life: 1.2 });
      },
    })),
    update: (dt) => {
      warm = damp(warm, heat(), 3, dt);
      // Dough lies low and flat; warm, it climbs over the edge of its tin and gets a round back.
      const puff = 1 + Math.sin(b.time * 3) * 0.012 * (b.reduced ? 0 : 1) * warm * (1 - warm) * 4;
      sponge?.scale.set(1, (0.3 + 0.75 * warm) * puff, 1);
      lampLight.scale.y = 0.4 + 0.6 * warm;
      lampLight.visible = warm > 0.02;
      if (!b.reduced) box.rotation.z = Math.sin(b.time * 9) * 0.004 * warm * (1 - warm) * 4;
    },
  });
}

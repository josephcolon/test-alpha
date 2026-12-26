/**
 * Dressing up: a hat tree, a rack of capes that fly in the wind, and the rainbow
 * arch. Either hero may wear anything; it is kept.
 */
import { fixed } from '../../render/bake.ts';
import { Group, Mesh, PlaneGeometry, type BufferGeometry } from 'three';
import { WHO, type Who } from '../../core/types.ts';
import type { Spot } from '../../isles/types.ts';
import type { InstallToy } from '../../island.ts';
import type { Act } from '../../play/interact.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, shadeMesh, toyMat } from '../../render/toy.ts';
import { addArch } from './arch.ts';
import { Cloth } from './cloth.ts';
import { CAPES, HATS } from './hats.ts';
/** The same shapes with fewer corners, for the small hats on the tree. */
class Small extends Builder {
  override ball(r: number, color: number, o?: Parameters<Builder['ball']>[2]): this { return super.ball(r, color, { ...o, seg: Math.max(5, Math.round((o?.seg ?? 14) * 0.42)) }); }
  override tube(rTop: number, rBottom: number, h: number, color: number, o?: Parameters<Builder['tube']>[4]): this { return super.tube(rTop, rBottom, h, color, { ...o, seg: Math.max(6, Math.round((o?.seg ?? 14) * 0.65)) }); }
  override lathe(points: Parameters<Builder['lathe']>[0], color: number, o?: Parameters<Builder['lathe']>[2]): this { return super.lathe(points, color, { ...o, seg: Math.max(8, Math.round((o?.seg ?? 18) * 0.6)) }); }
  override ring(r: number, thick: number, color: number, o?: Parameters<Builder['ring']>[3]): this { return super.ring(r, thick, color, { ...o, seg: Math.max(5, Math.round((o?.seg ?? 18) * 0.42)) }); }
}
interface Wear { hat: string | null; cape: string | null }
export interface DressPlan { /** The hat tree. */ hats: Spot; /** The cape rack. */ capes: Spot; /** A rainbow arch over a road that runs north and south. */ arch?: Spot }
/** Hats and capes. What the heroes wear is kept for all isles; every isle has a tree and a rack of its own. */
export const installDress = (plan: DressPlan): InstallToy => (is) => {
  const HX = plan.hats.x, HZ = plan.hats.z, CX = plan.capes.x, CZ = plan.capes.z;
  const T = is.heroes.truck, U = is.heroes.unicorn, saved = is.global.get<Partial<Record<Who, Partial<Wear>>>>('wear', {});
  const known = (list: readonly { id: string }[], v: unknown): string | null => (list.some((h) => h.id === v) ? (v as string) : null);
  const wear = {} as Record<Who, Wear>; for (const w of WHO) wear[w] = { hat: known(HATS, saved?.[w]?.hat), cape: known(CAPES, saved?.[w]?.cape) };
  // The hat tree: every hat is there to see, on a peg of its own.
  const y = is.ground.height(HX, HZ), t = new Small(); t.tube(0.5, 0.58, 0.14, PAL.cream, { at: [0, 0.06, 0] }).tube(0.075, 0.1, 2.0, PAL.woodDark, { at: [0, 1.05, 0], seg: 8 });
  HATS.forEach((h, i) => { const a = i * 1.257 + 0.5, low = i % 2, r = i === 0 ? 0 : low ? 0.62 : 0.56, py = i === 0 ? 2.02 : low ? 0.78 : 1.36, px = Math.sin(a) * r, pz = Math.cos(a) * r; if (i) t.tube(0.045, 0.045, r, PAL.wood, { at: [px / 2, py - 0.02, pz / 2], rot: [Math.PI / 2, 0, -a], seg: 6 }).ball(0.13, PAL.cream, { at: [px, py, pz], seg: 7 }); h.build(t, px, py + 0.04, pz, i ? 0.62 : 0.8); });
  const tree = t.mesh(undefined, false), treeRoot = new Group(); tree.add(fixed(shadeMesh(new Builder().tube(0.1, 0.1, 2, 0, { at: [0, 1, 0], seg: 6 }).ball(0.75, 0, { at: [0, 1.2, 0], scale: [1, 0.9, 1], seg: 8 }).tube(0.3, 0.5, 0.4, 0, { at: [0, 2.2, 0], seg: 8 })))); treeRoot.position.set(HX, y, HZ); treeRoot.add(tree); is.scene.add(treeRoot);
  // The cape rack.
  const cy = is.ground.height(CX, CZ), c = new Builder(); for (const s of [-1, 1]) c.tube(0.07, 0.09, 1.9, PAL.woodDark, { at: [s * 1.25, 0.92, 0], seg: 8 }).ball(0.13, PAL.sun, { at: [s * 1.25, 1.95, 0], seg: 8 }).tube(0.22, 0.28, 0.12, PAL.cream, { at: [s * 1.25, 0.05, 0], seg: 12 }); c.tube(0.05, 0.05, 2.5, PAL.wood, { at: [0, 1.78, 0], rot: [0, 0, Math.PI / 2], seg: 7 });
  CAPES.forEach((k, i) => { for (let r = 0; r < 6; r++) for (let j = 0; j < 6; j++) { const w = 0.07 + r * 0.007; for (const q of [0, Math.PI]) c.add(new PlaneGeometry(w * 1.02, 0.205), k.cell(j, r, 6, 6), { at: [-0.87 + i * 0.58 + (j - 2.5) * w, 1.66 - r * 0.2, (q ? -0.02 : 0.02) + Math.sin(j * 1.9 + i) * 0.035 * (r / 3)], rot: [0, q, 0] }); } });
  const rack = c.mesh(undefined, false), rackRoot = new Group(); rack.add(fixed(shadeMesh(new Builder().crate(2.4, 1.2, 0.1, { at: [0, 1.15, 0] }).crate(0.12, 1.9, 0.12, { at: [-1.25, 0.95, 0] }).crate(0.12, 1.9, 0.12, { at: [1.25, 0.95, 0] })))); rackRoot.position.set(CX, cy, CZ); rackRoot.rotation.y = 0.12; rackRoot.add(rack); is.scene.add(rackRoot);
  let sway = 0, swayC = 0; is.ground.addCollider({ id: 'hatstand', x: HX, z: HZ, r: 0.5, onBump: () => { sway = 1; is.sound.play('knock', { x: HX, z: HZ, pitch: 1.2 }); } }); for (const s of [-0.9, 0, 0.9]) is.ground.addCollider({ id: 'caperack', x: CX + s, z: CZ - s * 0.12, r: 0.42, onBump: () => { swayC = 1; is.sound.play('rustle', { x: CX, z: CZ, pitch: 0.8 }); } });
  // What they wear.
  const shapes = new Map<string, BufferGeometry>(); for (const h of HATS) { const b = new Builder(); h.build(b, 0, 0, 0, 1); shapes.set(h.id, b.build().geometry); }
  const hatOf = {} as Record<Who, Mesh>, clothOf = {} as Record<Who, Cloth>;
  for (const w of WHO) { const m = new Mesh(shapes.get('crown'), toyMat); m.castShadow = true; m.receiveShadow = true; is.heroes[w].slot.hat!.add(m); if (w === 'unicorn') { m.rotation.x = -0.2; m.position.set(0, -0.05, -0.02); } hatOf[w] = m; }
  clothOf.truck = new Cloth(T, { body: T.rig.body, w: 0.52, y: 2.2, z: 0.02, bend: 0, hem: 0.86, len: 1.9 }, is.ground); clothOf.unicorn = new Cloth(U, { body: U.rig.body, w: 0.36, y: 1.5, z: 0.12, bend: 0.12, hem: 0.72, len: 1.45 }, is.ground); is.scene.add(clothOf.truck.mesh, clothOf.unicorn.mesh);
  const pop = { truck: 0, unicorn: 0 }; const show = (w: Who): void => { const h = wear[w].hat; hatOf[w].visible = h !== null; if (h) hatOf[w].geometry = shapes.get(h)!; clothOf[w].wear(CAPES.find((k) => k.id === wear[w].cape) ?? null); }; for (const w of WHO) show(w);
  // Something new from a workshop takes the place of an older hat or cape.
  is.events.on('look', (e) => { if (!e.made) return; const now = is.global.record<Partial<Wear>>('wear')[e.who]; wear[e.who].hat = known(HATS, now?.hat); wear[e.who].cape = known(CAPES, now?.cape); show(e.who); });
  /** The next in the row; after the last one comes nothing, and then the first again. */
  const next = (list: readonly { id: string }[], now: string | null): string | null => { for (let i = 0; i < list.length; i++) if (list[i]!.id === now) return i + 1 < list.length ? list[i + 1]!.id : null; return list[0]!.id; };
  const act = (slot: 'hat' | 'cape', list: readonly { id: string }[]): Act => {
    const names = new Map<string | null, string>([[null, 'bare']]); for (const l of list) names.set(l.id, `${slot}:${l.id}`);
    return {
      icon: (w) => names.get(next(list, wear[w][slot]))!,
      run: (w) => { const h = is.heroes[w], n = next(list, wear[w][slot]); wear[w][slot] = n; show(w); if (slot === 'hat') { pop[w] = 1; sway = 0.7; } else swayC = 0.7; is.global.set('wear', wear); is.sound.play('pop', { pitch: n ? 1.1 : 0.8 }); if (n) is.sound.play('sparkle', { gain: 0.6 }); h.cheer(); h.mate?.gaze(h.pos.x, h.pos.z, 2.5); is.fx.burst('star', h.pos.x, h.pos.y + 2.6, h.pos.z, { n: 9, color: [0xffe28a, 0xc9b0f7, 0xffb9d6], size: 0.15, up: 2.4, out: 1.8, fall: 0.3 }); is.events.emit('dressed', { who: w, slot, item: n }); },
    };
  };
  const hats = act('hat', HATS), capes = act('cape', CAPES);
  is.interact.add({ id: 'hatstand', x: HX, y: y + 1.2, z: HZ, size: 1.1, reach: 2.5, acts: { truck: hats, unicorn: hats } }); is.interact.add({ id: 'caperack', x: CX, y: cy + 1.1, z: CZ + 0.1, size: 1.2, reach: 2.6, acts: { truck: capes, unicorn: capes } });
  const arch = plan.arch ? addArch(is, plan.arch) : null;
  return {
    id: 'dress',
    update(dt) {
      arch?.update(dt); const w = is.reduced ? 0.3 : 1; clothOf.truck.step(dt, is.time, w); clothOf.unicorn.step(dt, is.time + 3, w);
      sway = Math.max(0, sway - dt * 1.1); swayC = Math.max(0, swayC - dt * 1.1); treeRoot.rotation.z = Math.sin(sway * 20) * sway * 0.12; rackRoot.rotation.x = Math.sin(swayC * 18) * swayC * 0.12;
      for (let i = 0; i < 2; i++) { const k = WHO[i]!, m = hatOf[k], big = k === 'truck' ? 1.42 : 1.02; if (pop[k] > 0) pop[k] = Math.max(0, pop[k] - dt * 2.2); const e = pop[k]; m.scale.setScalar(big * (1 + Math.sin(e * Math.PI) * 0.22)); m.position.y = (k === 'truck' ? 0 : -0.05) + e * e * 0.9 + Math.min(0.16, Math.max(0, -is.heroes[k].vy * 0.03)); }
    },
    // Loose cloth stays out of the title's background, where its wearers are not.
    draw() { const l = is.ui.choosing ? 1 : 0; clothOf.truck.mesh.layers.set(l); clothOf.unicorn.mesh.layers.set(l); if (l) return; clothOf.truck.draw(); clothOf.unicorn.draw(); },
    state: () => ({ worn: wear, arch: arch?.state() ?? null }),
  };
};

/**
 * The shelf of cloth the children made: every project may offer it. See "Own cloth" in README.md.
 * Kept for the whole journey under the key `fabrics`, newest first.
 */
import { Mesh } from 'three';
import type { Bench } from './bench.ts';
import { ClothBuilder, type FabricMats } from './looks/fabric.ts';
import { ownMain, readOwn, type Own } from './looks/own.ts';
import type { TraySpec } from './tray.ts';

const KEY = 'fabrics';
const MOST = 12;
type Drawer = { get<T>(key: string, fallback: T): T; set(key: string, value: unknown): void };

export function ownFabrics(save: Drawer): Own[] {
  const d = save.get<unknown>(KEY, []);
  return Array.isArray(d) ? d.map(readOwn).filter((o): o is Own => !!o).slice(0, MOST) : [];
}
export function keepFabric(save: Drawer, own: Own): void {
  save.set(KEY, [own, ...ownFabrics(save).filter((o) => o.id !== own.id && o.px + o.hues.join() !== own.px + own.hues.join())].slice(0, MOST));
}
/** A small cushion of own cloth for the tray; its id is `own:<id>`. */
export const ownSwatch = (o: Own, mats: FabricMats, more: Partial<TraySpec> = {}): TraySpec => ({
  id: 'own:' + o.id,
  size: 0.5,
  turn: [0.12, -0.3, 0.06],
  obj: () => {
    const b = new ClothBuilder(), r = 0.46;
    b.sheet(
      12, 10,
      (u, v, p) => {
        const a = (u - 0.5) * 2, c = (v - 0.5) * 2, k = Math.sqrt(Math.max(0, 1 - a ** 4)) * Math.sqrt(Math.max(0, 1 - c ** 4));
        p.set(a * r * (1 - 0.1 * c * c), c * r * (1 - 0.1 * a * a), k * 0.2);
      },
      (u, v) => [u * 0.62, v * 0.62, 0],
      { fabric: o.fabric, hex: ownMain(o), own: o },
    );
    return new Mesh(b.build(), mats.flat);
  },
  ...more,
});
/** Up to `n` own fabrics as they were when this visit began, so that a draft finds the same ones again. */
export function ownChoice(b: Bench, n: number): Own[] {
  const was = b.store['~own'];
  const all = Array.isArray(was) ? was.map(readOwn).filter((o): o is Own => !!o) : ownFabrics(b.host.save).slice(0, 4);
  b.store['~own'] = all;
  return all.slice(0, n);
}

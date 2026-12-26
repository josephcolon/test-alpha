/** The workshop's front door: everything the game and project authors need. The written contract is README.md. */
import { Bench } from './bench.ts';
import type { BenchHost, OpenOpts, ProjectDef } from './types.ts';
import { cake } from './projects/cake.ts';
import { garage } from './projects/garage.ts';
import { boatYard } from './projects/boat.ts';
import { tractorShop } from './projects/tractor.ts';
import { snowMachine } from './projects/snow.ts';
import { tallMachine } from './projects/crane.ts';
import { workbench } from './projects/workbench.ts';
import { tower } from './projects/tower.ts';
import { CRAFTS } from './projects/crafts.ts';

const projects = new Map<string, ProjectDef>();
/** Add a project. An id may be used once; a later one replaces it. */
export function registerProject(p: ProjectDef): void {
  projects.set(p.id, p);
}
for (const p of [garage, tower, cake, tractorShop, boatYard, snowMachine, tallMachine, workbench]) registerProject(p);
for (const p of CRAFTS) registerProject(p);
export const projectOf = (id: string): ProjectDef | null => projects.get(id) ?? null;
export const projectIds = (): string[] => [...projects.keys()];
/** Is a half-made thing waiting? */
export const hasDraft = (host: BenchHost, id: string): boolean => {
  const d = host.save.get<{ v?: number } | null>(`bench:draft:${id}`, null);
  return !!d && d.v === 1;
};
/** Open a workshop. Call `update(dt)` each step, `draw()` instead of the island's picture, `resize()` when the layer changes, and `dispose()` when it is over. */
export function openBench(host: BenchHost, o: OpenOpts): Bench {
  const p = projects.get(o.project);
  if (!p) throw new Error('bench: no project ' + o.project);
  return new Bench(host, p, o);
}

export { Bench } from './bench.ts';
export { Chooser } from './chooser.ts';
export {
  applyLook,
  applyTruckLook,
  applyUnicornLook,
  type LookHandle,
  type TruckLook,
  type UnicornLook,
} from './looks/index.ts';
export type * from './types.ts';

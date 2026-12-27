/** The last step of every craft: somebody is waiting, one touch, and what was made is worn and shown off. */
import { Vector3, type Group, type Object3D } from 'three';
import { test } from '../steps/index.ts';
import type { Bench } from '../bench.ts';
import type { Shot, StepDef, V3 } from '../types.ts';
import type { Animal } from './animal.ts';
import { Hero } from './hero.ts';

export interface FinaleOpts {
  id: string;
  icon: string;
  shot: Shot;
  stage: Group;
  /** Who is there. Called when the step begins; they are put on the stage by this. */
  cast(): { hero?: Hero | null; animals?: Animal[] };
  /** What lies there to be put on; it flies up and is gone. */
  parcel(): Object3D;
  at: V3;
  /** Put it on. */
  wear(): void;
  enter?(): void;
  sec?: number;
  /** Every frame after it is worn; `push` springs up with each touch. */
  show?(t: number, dt: number, push: number): void;
}
const v = new Vector3();
export function finale(b: Bench, o: FinaleOpts): { def: StepDef; update(dt: number): void; dispose(): void } {
  let hero: Hero | null = null, animals: Animal[] = [], parcel: Object3D | null = null, on = false, next = 0;
  const def = test(b, {
    id: o.id, icon: o.icon, shot: o.shot, sec: o.sec ?? 4.5,
    lever: { on: o.stage, at: o.at, r: 0.5, show: (_p, k) => { if (!on) parcel?.scale.setScalar(1 + k * 0.08); } },
    start: () => {
      on = true;
      b.sfx('tada', 0.8);
      const roll = parcel!, y = roll.position.y;
      b.tween(0.5, (k) => { roll.position.y = y + Math.sin(k * Math.PI) * 0.6; roll.scale.setScalar(Math.max(0.001, 1 - k)); }, () => {
        roll.visible = false;
        o.wear();
        b.fx.star(v.set(0, o.stage.position.y + 0.9, 0.3), { n: 18, size: 0.07, out: 1.6, up: 1.4, spread: 0.4 });
        hero?.joy();
        if (hero) hero.spin = 3.4;
        for (const a of animals) a.joy();
      });
    },
    beat: () => { if (hero) hero.joy(); for (const a of animals) a.joy(); },
    run: (t, dt, push) => {
      if (hero) hero.spin = Math.max(hero.spin, push * 3);
      if (push > 0.6) for (const a of animals) a.joy(0.8);
      if (t % 0.4 < dt) b.fx.star(v.set(Math.sin(t * 4) * 1.1, o.stage.position.y + 0.5 + ((t * 0.7) % 1.2), 0.3), { n: 2, size: 0.05, out: 0.4, up: 0.6 });
      o.show?.(t, dt, push);
    },
    cheer: () => {
      hero?.joy();
      if (animals.length) animals[next++ % animals.length]!.joy();
    },
  }), make = def.make;
  def.make = () => {
    o.enter?.();
    parcel = o.parcel();
    parcel.position.set(...o.at);
    o.stage.add(parcel);
    const c = o.cast();
    hero = c.hero ?? null;
    animals = c.animals ?? [];
    if (hero) {
      o.stage.add(hero.root);
      // The hero cannot stand on the table and watch beside it.
      if (b.friend) b.friend.rig.root.visible = b.solo === hero.who;
    }
    for (const a of animals) o.stage.add(a.root);
    return make();
  };
  return {
    def,
    update(dt) {
      if (b.phase === 'over') return;
      hero?.update(dt);
      for (const a of animals) a.update(b.time, dt, b.reduced ? 0.4 : 1);
    },
    dispose: () => hero?.dispose(),
  };
}

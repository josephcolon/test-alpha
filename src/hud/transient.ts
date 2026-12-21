/**
 * Short-lived scopes for one-shot HUD effects.
 *
 * The HUD scope lives for a long time, and everything registered on it stays
 * registered until it is disposed. A press, a wobble or a count pop therefore
 * runs in its own small scope, which is thrown away when the effect ends. The
 * parent holds a single cleanup for all of them, so it does not grow with use.
 */
import { Scope } from '../core/time';

const pools = new WeakMap<Scope, Set<Scope>>();

/** A scope that dies with `parent`, or earlier when the caller disposes it. */
export function transient(parent: Scope): Scope {
  const s = new Scope();
  if (!parent.alive) {
    s.dispose();
    return s;
  }
  let live = pools.get(parent);
  if (!live) {
    const set = (live = new Set<Scope>());
    pools.set(parent, set);
    parent.add(() => {
      for (const child of [...set]) child.dispose();
    });
  }
  const set = live;
  set.add(s);
  s.add(() => set.delete(s));
  return s;
}

/** Run one effect in its own scope and drop the scope when the effect has finished. */
export function once(parent: Scope, fn: (s: Scope) => Promise<unknown>): void {
  const s = transient(parent);
  void fn(s).then(() => s.dispose());
}

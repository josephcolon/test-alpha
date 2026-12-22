/**
 * Fix the truck is a puzzle of shapes on a wooden toy vehicle; its planner is
 * tested in deepen-two.test.ts. Here: every stop of player two that became a
 * project says what it is, in short captions, and has at least three steps.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import lines from '../../src/content/voice-lines.json';

const STOPS = [
  ['load-truck', 'learning', 4],
  ['color-garage', 'learning', 2],
  ['find-name', 'learning', 4],
  ['fix-truck', 'learning', 4],
  ['dump-it', 'delight', 5],
  ['car-wash', 'delight', 5],
] as const;

describe("player two's projects", () => {
  for (const [id, kind, steps] of STOPS) {
    it(`${id}: a ${kind} project with short captions that exist`, () => {
      const src = readFileSync(join(__dirname, `../../src/activities/defs/${id}.ts`), 'utf8');
      expect(src).toMatch(new RegExp(`id: '${id}',\\s*track: 'p2',\\s*kind: '${kind}'`));
      // (Color garage has these two after one step for every car.)
      expect(src.match(/\n {8}id: '/g)?.length ?? 0).toBeGreaterThanOrEqual(steps);
      const used = [...src.matchAll(/caption(?:: |\()'(\w+)'/g)].map((m) => m[1]);
      expect(used.length).toBeGreaterThanOrEqual(3);
      for (const u of used) {
        const text = (lines as Array<{ id: string; text: string }>).find((l) => l.id === u)?.text;
        expect(text, u).toBeTruthy();
        expect(text?.split(/\s+/).length).toBeLessThanOrEqual(6);
      }
    });
  }
});

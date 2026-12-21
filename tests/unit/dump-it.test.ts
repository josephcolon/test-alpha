/**
 * Dump it: a delight with nothing to get right. The pure pieces: how far each
 * tap tips the bed, how the hill grows and the load empties, where the dirt
 * leaves the bed, and what the board is told.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DUMP_HINGE, DUMP_REAR, dumpLip, dumpOutcome, HILL_GROWTH, LOAD_LEFT, TIPS } from '../../src/activities/draw-jojo-b';
import lines from '../../src/content/voice-lines.json';

describe('dump-it', () => {
  it('is a player two delight with a short caption', () => {
    const src = readFileSync(join(__dirname, '../../src/activities/defs/dump-it.ts'), 'utf8');
    expect(src).toMatch(/id: 'dump-it',\s*track: 'p2',\s*kind: 'delight'/);
    expect(src).toContain("ctx.caption('act_dump_it')");
    const caption = (lines as Array<{ id: string; text: string }>).find((l) => l.id === 'act_dump_it');
    expect(caption?.text.split(/\s+/).length).toBeLessThanOrEqual(6);
    // Every tap counts: the whole scene is one pad that is always right.
    expect(src).toMatch(/choice\(root, [^)]*, true, 'act-dump-pad'\)/);
  });

  it('takes three or four gentle taps, each tipping a little further', () => {
    expect(TIPS.length).toBeGreaterThanOrEqual(3);
    expect(TIPS.length).toBeLessThanOrEqual(4);
    let last = 0;
    for (const t of TIPS) {
      expect(t).toBeLessThan(last);
      expect(last - t).toBeLessThanOrEqual(15);
      last = t;
    }
    expect(last).toBeGreaterThanOrEqual(-50);
  });

  it('grows the hill to full size and empties the bed by the last tap', () => {
    expect(HILL_GROWTH).toHaveLength(TIPS.length);
    expect(LOAD_LEFT).toHaveLength(TIPS.length);
    for (let i = 1; i < TIPS.length; i += 1) {
      expect(HILL_GROWTH[i]).toBeGreaterThan(HILL_GROWTH[i - 1]);
      expect(LOAD_LEFT[i]).toBeLessThan(LOAD_LEFT[i - 1]);
    }
    expect(HILL_GROWTH[TIPS.length - 1]).toBe(1);
    expect(LOAD_LEFT[TIPS.length - 1]).toBe(0);
    expect(HILL_GROWTH[0]).toBeGreaterThan(0);
  });

  it('pours from the back of the bed, lower and further back as it tips', () => {
    const flat = dumpLip(0);
    // Just outside the rear top corner: behind the bed and level with its top, never on its side wall.
    expect(flat.x).toBeLessThan(DUMP_REAR.x);
    expect(Math.abs(flat.y - DUMP_REAR.y)).toBeLessThan(4);
    let prev = flat;
    for (const t of TIPS) {
      const p = dumpLip(t);
      expect(p.x).toBeLessThan(prev.x);
      expect(p.y).toBeGreaterThan(prev.y);
      // Never below the hinge: the dirt leaves above the chassis.
      expect(p.y).toBeLessThan(DUMP_HINGE.y);
      // Always behind the rear wall as it swings (the bed lies towards +x from it).
      const a = (t * Math.PI) / 180;
      const ex = (DUMP_REAR.x - DUMP_HINGE.x) * Math.cos(a) - (DUMP_REAR.y - DUMP_HINGE.y) * Math.sin(a);
      const ey = (DUMP_REAR.x - DUMP_HINGE.x) * Math.sin(a) + (DUMP_REAR.y - DUMP_HINGE.y) * Math.cos(a);
      const cross = ex * (p.y - DUMP_HINGE.y) - ey * (p.x - DUMP_HINGE.x);
      expect(cross).toBeLessThan(0);
      prev = p;
    }
  });

  it('tells the board a flag hill was made (the director places it)', () => {
    const out = dumpOutcome();
    expect(typeof out.decor.flagHillAt).toBe('number');
    expect(out.decor.flagHillAt).not.toBeNull();
    expect(Object.keys(out.decor)).toEqual(['flagHillAt']);
  });
});

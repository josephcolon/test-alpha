/**
 * The engine must stay pure: no DOM, no timers, no clock and no randomness of
 * its own. This reads the source so that a slip is caught even where no other
 * test happens to run the line.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as engine from '../../src/engine';

const dir = join(__dirname, '../../src/engine');
const files = readdirSync(dir).filter((f) => f.endsWith('.ts'));
/** Source with comments removed, so the rules may be talked about in prose. */
const code = (file: string): string =>
  readFileSync(join(dir, file), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

const FORBIDDEN: Array<[string, RegExp]> = [
  ['Math.random', /Math\.random/],
  ['Date.now', /Date\.now/],
  ['new Date', /new Date\b/],
  ['performance.now', /performance\./],
  ['timers', /\b(setTimeout|setInterval|requestAnimationFrame|queueMicrotask)\b/],
  ['the DOM', /\b(document|window|navigator|localStorage|sessionStorage|globalThis)\b/],
  ['crypto', /\bcrypto\b/],
  ['console', /\bconsole\./],
];

describe('engine purity', () => {
  it('has the five modules and an index', () => {
    expect(files.sort()).toEqual(['adapt.ts', 'index.ts', 'plan.ts', 'reduce.ts', 'resume.ts', 'sitting.ts']);
  });

  for (const file of files) {
    it(`${file} uses no clock, timers, DOM or randomness of its own`, () => {
      const source = code(file);
      for (const [name, pattern] of FORBIDDEN) expect(pattern.test(source), `${file} uses ${name}`).toBe(false);
    });

    it(`${file} imports only from the engine and the pure contracts`, () => {
      const imports = [...code(file).matchAll(/from '([^']+)'/g)].map((m) => m[1]);
      for (const from of imports) {
        expect(['../core/types', '../core/rng', './plan', './reduce', './adapt', './resume', './sitting'], `${file} imports ${from}`).toContain(from);
      }
    });
  }

  it('the index re-exports everything the rest of the game is promised', () => {
    const promised = [
      'MIN_SPACES', 'MAX_SPACES', 'MIN_ROLLS', 'MAX_ROLLS', 'STAR_COUNT', 'isWeekend', 'starOwners', 'planTrip', 'simulate',
      'SOLO_WAIT_MS', 'defaultDecor', 'initialState', 'reduce', 'currentRoll', 'starOwner', 'nextStar', 'isAuto', 'progressFraction',
      'LEVEL_MIN', 'LEVEL_MAX', 'newSkill', 'adapt', 'skillKey', 'effectiveLevel', 'recordActivity',
      'RESUME_WINDOW_MS', 'resumeOrFresh',
      'REST_MS', 'SITTING_GAP_MS', 'MAX_KEEPSAKES', 'canStartTrip', 'recordTripStarted', 'recordTripFinished', 'wakeRoad', 'keepsakeChoices', 'addKeepsake',
    ];
    for (const name of promised) expect(engine, name).toHaveProperty(name);
    expect([engine.MIN_SPACES, engine.MAX_SPACES, engine.MIN_ROLLS, engine.MAX_ROLLS, engine.STAR_COUNT]).toEqual([22, 26, 9, 12, 5]);
    expect(engine.SOLO_WAIT_MS).toBe(6000);
  });
});

import { describe, expect, it } from 'vitest';
import type { SkillState } from '../../src/core/types';
import { LEVEL_MAX, LEVEL_MIN, adapt, effectiveLevel, newSkill, recordActivity, skillKey } from '../../src/engine';
import { deepFreeze, progress, settings } from './helpers';

/** Apply a run of completions: 'u' unassisted, 'a' assisted. */
const after = (start: SkillState, run: string): SkillState => [...run].reduce((skill, c) => adapt(skill, c === 'a'), start);
const at = (level: number, streak = 0, assists = 0): SkillState => ({ level, streak, assists });

describe('adapt', () => {
  it('a new skill starts at the gentlest level', () => {
    expect(newSkill()).toEqual({ level: 1, streak: 0, assists: 0 });
    expect(newSkill()).not.toBe(newSkill());
    expect([LEVEL_MIN, LEVEL_MAX]).toEqual([1, 3]);
  });

  it('steps up after three unassisted in a row', () => {
    expect(after(newSkill(), 'u')).toEqual(at(1, 1));
    expect(after(newSkill(), 'uu')).toEqual(at(1, 2));
    expect(after(newSkill(), 'uuu')).toEqual(at(2, 0, 0));
    expect(after(newSkill(), 'uuuuuu')).toEqual(at(3, 0, 0));
  });

  it('never goes above the top level, and three in a row there clear the assists', () => {
    expect(after(newSkill(), 'uuuuuuuuuuuu')).toEqual(at(3, 0, 0));
    expect(after(at(3), 'a')).toEqual(at(3, 0, 1));
    expect(after(at(3), 'auu')).toEqual(at(3, 2, 1));
    expect(after(at(3), 'auuu')).toEqual(at(3, 0, 0));
    // So occasional help at the top never adds up to a step down.
    expect(after(at(3), 'auuuauuua')).toEqual(at(3, 0, 1));
  });

  it('an assisted completion breaks the streak', () => {
    expect(after(newSkill(), 'uua')).toEqual(at(1, 0, 1));
    expect(after(newSkill(), 'uuauu')).toEqual(at(1, 2, 1));
    expect(after(newSkill(), 'uuauuu')).toEqual(at(2, 0, 0));
  });

  it('steps down after two assisted since the last change, in a row or not', () => {
    expect(after(at(2), 'a')).toEqual(at(2, 0, 1));
    expect(after(at(2), 'aa')).toEqual(at(1, 0, 0));
    expect(after(at(3), 'auua')).toEqual(at(2, 0, 0));
    expect(after(at(3), 'aaaa')).toEqual(at(1, 0, 0));
  });

  it('never goes below the gentlest level', () => {
    expect(after(newSkill(), 'aa')).toEqual(at(1, 0, 0));
    expect(after(newSkill(), 'aaaaaaa')).toEqual(at(1, 0, 1));
  });

  it('a level change resets both counters', () => {
    expect(after(at(1, 2, 1), 'u')).toEqual(at(2, 0, 0));
    expect(after(at(2, 2, 1), 'a')).toEqual(at(1, 0, 0));
  });

  it('assists survive unassisted completions short of a step up', () => {
    expect(after(at(2), 'auu')).toEqual(at(2, 2, 1));
    expect(after(at(2), 'auua')).toEqual(at(1, 0, 0));
  });

  it('stays within bounds through any run', () => {
    for (let n = 0; n < 4096; n++) {
      const run = n.toString(2).padStart(12, '0').replace(/0/g, 'u').replace(/1/g, 'a');
      let skill = newSkill();
      for (const c of run) {
        skill = adapt(skill, c === 'a');
        expect(skill.level).toBeGreaterThanOrEqual(LEVEL_MIN);
        expect(skill.level).toBeLessThanOrEqual(LEVEL_MAX);
        expect(skill.streak).toBeGreaterThanOrEqual(0);
        expect(skill.streak).toBeLessThan(3);
        expect(skill.assists).toBeGreaterThanOrEqual(0);
        expect(skill.assists).toBeLessThan(2);
      }
    }
  });

  it('returns a new object and leaves its input alone', () => {
    const skill = deepFreeze(at(2, 1, 1));
    expect(adapt(skill, false)).not.toBe(skill);
    expect(adapt(skill, true)).not.toBe(skill);
    expect(skill).toEqual(at(2, 1, 1));
  });

  it('repairs a damaged stored skill instead of spreading it', () => {
    const broken = { level: 9, streak: NaN, assists: -4 } as SkillState;
    expect(adapt(broken, false)).toEqual(at(3, 1, 0));
    expect(adapt({ level: 'x' } as unknown as SkillState, true)).toEqual(at(1, 0, 1));
  });
});

describe('skillKey', () => {
  it('is player, colon, activity', () => {
    expect(skillKey('p1', 'sound-gems')).toBe('p1:sound-gems');
    expect(skillKey('p2', 'load-truck')).toBe('p2:load-truck');
  });
});

describe('effectiveLevel', () => {
  const stored = progress({ skills: { 'p1:sound-gems': at(3), 'p2:load-truck': at(2) } });

  it('auto: the stored level, or 1 when nothing is stored', () => {
    expect(effectiveLevel(stored, settings(), 'p1', 'sound-gems')).toBe(3);
    expect(effectiveLevel(stored, settings(), 'p2', 'load-truck')).toBe(2);
    expect(effectiveLevel(stored, settings(), 'p1', 'word-bridge')).toBe(1);
    expect(effectiveLevel(progress(), settings(), 'p2', 'fix-truck')).toBe(1);
  });

  it('skills belong to one player', () => {
    expect(effectiveLevel(stored, settings(), 'p2', 'sound-gems')).toBe(1);
  });

  it('a fixed level wins over the stored one, for that player only', () => {
    for (const fixed of [1, 2, 3] as const) {
      const s = settings({ level: { p1: fixed, p2: 'auto' } });
      expect(effectiveLevel(stored, s, 'p1', 'sound-gems')).toBe(fixed);
      expect(effectiveLevel(stored, s, 'p1', 'word-bridge')).toBe(fixed);
      expect(effectiveLevel(stored, s, 'p2', 'load-truck')).toBe(2);
    }
  });

  it('a damaged stored level is brought within bounds', () => {
    const odd = progress({ skills: { 'p1:a': at(7), 'p1:b': at(-2), 'p1:c': at(NaN) } });
    expect(effectiveLevel(odd, settings(), 'p1', 'a')).toBe(3);
    expect(effectiveLevel(odd, settings(), 'p1', 'b')).toBe(1);
    expect(effectiveLevel(odd, settings(), 'p1', 'c')).toBe(1);
  });
});

describe('recordActivity', () => {
  it('a learning activity is remembered and adapts its skill', () => {
    let p = progress();
    p = recordActivity(p, settings(), 'p1', 'sound-gems', 'learning', false);
    expect(p.recent).toEqual({ p1: ['sound-gems'], p2: [] });
    expect(p.skills).toEqual({ 'p1:sound-gems': at(1, 1, 0) });
    p = recordActivity(p, settings(), 'p1', 'sound-gems', 'learning', false);
    p = recordActivity(p, settings(), 'p1', 'sound-gems', 'learning', false);
    expect(p.skills['p1:sound-gems']).toEqual(at(2, 0, 0));
    expect(effectiveLevel(p, settings(), 'p1', 'sound-gems')).toBe(2);
    p = recordActivity(p, settings(), 'p1', 'sound-gems', 'learning', true);
    p = recordActivity(p, settings(), 'p1', 'sound-gems', 'learning', true);
    expect(p.skills['p1:sound-gems']).toEqual(at(1, 0, 0));
  });

  it('skills are kept apart per player and activity', () => {
    let p = progress();
    p = recordActivity(p, settings(), 'p1', 'sound-gems', 'learning', false);
    p = recordActivity(p, settings(), 'p2', 'load-truck', 'learning', true);
    p = recordActivity(p, settings(), 'p1', 'word-bridge', 'learning', false);
    expect(p.skills).toEqual({ 'p1:sound-gems': at(1, 1, 0), 'p2:load-truck': at(1, 0, 1), 'p1:word-bridge': at(1, 1, 0) });
    expect(p.recent).toEqual({ p1: ['sound-gems', 'word-bridge'], p2: ['load-truck'] });
  });

  it('delights are remembered but have no skill; the shared activity leaves no trace', () => {
    let p = progress({ skills: { 'p1:sound-gems': at(2, 1, 0) } });
    const skills = p.skills;
    p = recordActivity(p, settings(), 'p1', 'rainbow', 'delight', false);
    p = recordActivity(p, settings(), 'p1', 'breath', 'both', true);
    p = recordActivity(p, settings(), 'p2', 'breath', 'both', true);
    expect(p.skills).toBe(skills);
    expect(p.recent).toEqual({ p1: ['rainbow'], p2: [] });
  });

  it('a fixed level switches adaptation off for that player only', () => {
    const fixed = settings({ level: { p1: 2, p2: 'auto' } });
    let p = progress({ skills: { 'p1:sound-gems': at(3, 2, 1) } });
    p = recordActivity(p, fixed, 'p1', 'sound-gems', 'learning', false);
    p = recordActivity(p, fixed, 'p1', 'word-bridge', 'learning', true);
    expect(p.skills).toEqual({ 'p1:sound-gems': at(3, 2, 1) });
    expect(p.recent.p1).toEqual(['sound-gems', 'word-bridge']);
    p = recordActivity(p, fixed, 'p2', 'load-truck', 'learning', false);
    expect(p.skills['p2:load-truck']).toEqual(at(1, 1, 0));
  });

  it('the recent list keeps the last twelve, oldest first, repeats included', () => {
    let p = progress();
    const played = ['x', 'y', 'c', 'a', 'd', 'e', 'f', 'g', 'a', 'b', 'h', 'i', 'j', 'k'];
    for (const id of played) p = recordActivity(p, settings(), 'p2', id, 'delight', false);
    expect(p.recent.p2).toEqual(played.slice(2));
    expect(p.recent.p1).toEqual([]);
    for (let i = 0; i < 50; i++) p = recordActivity(p, settings(), 'p2', `x${i}`, 'learning', false);
    expect(p.recent.p2).toHaveLength(12);
    expect(p.recent.p2[11]).toBe('x49');
  });

  it('returns a new Progress and never mutates the old one', () => {
    const before = deepFreeze(progress({ recent: { p1: ['rainbow'], p2: [] }, skills: { 'p1:sound-gems': at(1, 2, 0) } }));
    const next = recordActivity(before, deepFreeze(settings()), 'p1', 'sound-gems', 'learning', false);
    expect(next).not.toBe(before);
    expect(before.recent.p1).toEqual(['rainbow']);
    expect(before.skills['p1:sound-gems']).toEqual(at(1, 2, 0));
    expect(next.skills['p1:sound-gems']).toEqual(at(2, 0, 0));
    // Everything else is carried over untouched.
    expect({ ...next, recent: before.recent, skills: before.skills }).toEqual(before);
  });

  it('copes with a recent list that is missing', () => {
    const odd = progress({ recent: {} as never });
    expect(recordActivity(odd, settings(), 'p1', 'rainbow', 'delight', false).recent.p1).toEqual(['rainbow']);
  });
});

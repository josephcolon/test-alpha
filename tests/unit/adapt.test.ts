import { describe, expect, it } from 'vitest';
import type { SkillState } from '../../src/core/types';
import { LEVEL_MAX, LEVEL_MIN, FIRST_VISIT_MAX, PLAYS_FOR_LEVEL, TOGETHER_KEPT, TRIPS_FOR_LEVEL, adapt, effectiveLevel, grownLevel, makingLevel, newSkill, playsFromRecent, recordActivity, skillKey } from '../../src/engine';
import { deepFreeze, progress, settings } from './helpers';

/** Apply a run of completions: 'u' unassisted, 'a' assisted. */
const after = (start: SkillState, run: string): SkillState => [...run].reduce((skill, c) => adapt(skill, c === 'a'), start);
const at = (level: number, streak = 0, assists = 0): SkillState => ({ level, streak, assists });

describe('adapt', () => {
  it('a new skill starts at the gentlest level', () => {
    expect(newSkill()).toEqual({ level: 1, streak: 0, assists: 0 });
    expect(newSkill()).not.toBe(newSkill());
    expect([LEVEL_MIN, LEVEL_MAX]).toEqual([1, 5]);
  });

  it('steps up after two unassisted in a row', () => {
    expect(after(newSkill(), 'u')).toEqual(at(1, 1));
    expect(after(newSkill(), 'uu')).toEqual(at(2, 0, 0));
    expect(after(newSkill(), 'uuuu')).toEqual(at(3, 0, 0));
  });

  it('never goes above the top level, and two in a row there clear the assists', () => {
    expect(after(newSkill(), 'uuuuuuuuuu')).toEqual(at(5, 0, 0));
    expect(after(at(5), 'a')).toEqual(at(5, 0, 1));
    expect(after(at(5), 'au')).toEqual(at(5, 1, 1));
    expect(after(at(5), 'auu')).toEqual(at(5, 0, 0));
    // So occasional help at the top never adds up to a step down.
    expect(after(at(5), 'auuauua')).toEqual(at(5, 0, 1));
  });

  it('an assisted completion breaks the streak', () => {
    expect(after(newSkill(), 'ua')).toEqual(at(1, 0, 1));
    expect(after(newSkill(), 'uau')).toEqual(at(1, 1, 1));
    expect(after(newSkill(), 'uauu')).toEqual(at(2, 0, 0));
  });

  it('steps down after two assisted since the last change, in a row or not', () => {
    expect(after(at(2), 'a')).toEqual(at(2, 0, 1));
    expect(after(at(2), 'aa')).toEqual(at(1, 0, 0));
    expect(after(at(3), 'aua')).toEqual(at(2, 0, 0));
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
    expect(after(at(2), 'au')).toEqual(at(2, 1, 1));
    expect(after(at(2), 'aua')).toEqual(at(1, 0, 0));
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
        expect(skill.streak).toBeLessThan(2);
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
    expect(adapt(broken, false)).toEqual(at(5, 1, 0));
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
    expect(effectiveLevel(stored, settings(), 'p1', 'sound-gems', 'learning')).toBe(3);
    expect(effectiveLevel(stored, settings(), 'p2', 'load-truck', 'learning')).toBe(2);
    expect(effectiveLevel(stored, settings(), 'p1', 'word-bridge', 'learning')).toBe(1);
    expect(effectiveLevel(progress(), settings(), 'p2', 'fix-truck', 'learning')).toBe(1);
  });

  it('skills belong to one player', () => {
    expect(effectiveLevel(stored, settings(), 'p2', 'sound-gems', 'learning')).toBe(1);
  });

  it('a fixed level wins over the stored one, for that player only', () => {
    for (const fixed of [1, 2, 3, 4, 5] as const) {
      const s = settings({ level: { p1: fixed, p2: 'auto' } });
      expect(effectiveLevel(stored, s, 'p1', 'sound-gems', 'learning')).toBe(fixed);
      expect(effectiveLevel(stored, s, 'p1', 'word-bridge', 'learning')).toBe(fixed);
      expect(effectiveLevel(stored, s, 'p2', 'load-truck', 'learning')).toBe(2);
    }
  });

  it('a damaged stored level is brought within bounds', () => {
    const odd = progress({ skills: { 'p1:a': at(7), 'p1:b': at(-2), 'p1:c': at(NaN) } });
    expect(effectiveLevel(odd, settings(), 'p1', 'a', 'learning')).toBe(5);
    expect(effectiveLevel(odd, settings(), 'p1', 'b', 'learning')).toBe(1);
    expect(effectiveLevel(odd, settings(), 'p1', 'c', 'learning')).toBe(1);
  });
});

describe('recordActivity', () => {
  it('a learning activity is remembered and adapts its skill', () => {
    let p = progress();
    p = recordActivity(p, settings(), 'p1', 'sound-gems', 'learning', false);
    expect(p.recent).toEqual({ p1: ['sound-gems'], p2: [] });
    expect(p.skills).toEqual({ 'p1:sound-gems': at(1, 1, 0) });
    p = recordActivity(p, settings(), 'p1', 'sound-gems', 'learning', false);
    expect(p.skills['p1:sound-gems']).toEqual(at(2, 0, 0));
    expect(effectiveLevel(p, settings(), 'p1', 'sound-gems', 'learning')).toBe(2);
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
    p = recordActivity(p, settings(), 'both', 'breath', 'both', true);
    p = recordActivity(p, settings(), 'p2', 'breath', 'both', true);
    expect(p.skills).toBe(skills);
    expect(p.recent).toEqual({ p1: ['rainbow'], p2: [] });
    expect(p.plays).toEqual({ 'p1:rainbow': 1 });
    expect(p.recentTogether).toEqual([]);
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

  it('the recent list keeps the last twenty, oldest first, repeats included', () => {
    let p = progress();
    const played = ['x', 'y', 'c', 'a', 'd', 'e', 'f', 'g', 'a', 'b', 'h', 'i', 'j', 'k'];
    for (const id of played) p = recordActivity(p, settings(), 'p2', id, 'delight', false);
    expect(p.recent.p2).toEqual(played);
    expect(p.recent.p1).toEqual([]);
    for (let i = 0; i < 50; i++) p = recordActivity(p, settings(), 'p2', `x${i}`, 'learning', false);
    expect(p.recent.p2).toHaveLength(20);
    expect(p.recent.p2[19]).toBe('x49');
  });

  it('returns a new Progress and never mutates the old one', () => {
    const before = deepFreeze(progress({ recent: { p1: ['rainbow'], p2: [] }, skills: { 'p1:sound-gems': at(1, 1, 0) } }));
    const next = recordActivity(before, deepFreeze(settings()), 'p1', 'sound-gems', 'learning', false);
    expect(next).not.toBe(before);
    expect(before.recent.p1).toEqual(['rainbow']);
    expect(before.skills['p1:sound-gems']).toEqual(at(1, 1, 0));
    expect(next.skills['p1:sound-gems']).toEqual(at(2, 0, 0));
    // Everything else is carried over untouched.
    expect({ ...next, recent: before.recent, skills: before.skills }).toEqual(before);
  });

  it('copes with a recent list that is missing', () => {
    const odd = progress({ recent: {} as never });
    expect(recordActivity(odd, settings(), 'p1', 'rainbow', 'delight', false).recent.p1).toEqual(['rainbow']);
  });
});

describe('growing by being played', () => {
  it('a delight opens at level 1 and reaches 5 on its fifth visit, helped or not', () => {
    let p = progress();
    const levels: number[] = [];
    for (let i = 0; i < 9; i++) {
      levels.push(effectiveLevel(p, settings(), 'p2', 'car-wash', 'delight'));
      p = recordActivity(p, settings(), 'p2', 'car-wash', 'delight', i % 2 === 0);
    }
    expect(levels).toEqual([1, 2, 3, 4, 5, 5, 5, 5, 5]);
    expect(p.skills).toEqual({});
    expect(PLAYS_FOR_LEVEL).toHaveLength(LEVEL_MAX);
    expect(effectiveLevel(p, settings(), 'p1', 'car-wash', 'delight')).toBe(1);
  });

  it('finished trips open the making too, a first look never above level 3, the questions not at all', () => {
    const seen = progress({ plays: { 'p1:tailor': 1, 'both:garland': 1 } });
    const levels = (id: string, kind: 'delight' | 'both' | 'learning'): number[] =>
      TRIPS_FOR_LEVEL.flatMap((n) => [Math.max(0, n - 1), n]).map((tripsCompleted) => effectiveLevel({ ...seen, tripsCompleted }, settings(), kind === 'both' ? 'both' : 'p1', id, kind));
    expect(levels('tailor', 'delight')).toEqual([2, 2, 2, 2, 2, 3, 3, 4, 4, 5]);
    expect(levels('garland', 'both')).toEqual([2, 2, 2, 2, 2, 3, 3, 4, 4, 5]);
    expect(levels('rainbow', 'delight')).toEqual([1, 1, 1, 2, 2, 3, 3, 3, 3, 3]);
    expect(FIRST_VISIT_MAX).toBe(3);
    expect(levels('sound-gems', 'learning')).toEqual(Array(10).fill(1));
    for (const odd of [NaN, -2, 'x', undefined]) expect(effectiveLevel({ ...seen, tripsCompleted: odd as number }, settings(), 'p1', 'rainbow', 'delight')).toBe(1);
  });

  it("a learning stop's making grows with the trips, and a level a grown-up set holds for it too", () => {
    const old = progress({ tripsCompleted: 9, skills: { 'p1:sound-gems': at(2) } });
    expect(makingLevel(old, settings(), 'p1', 'sound-gems', 'learning')).toBe(4);
    expect(makingLevel(progress({ skills: { 'p1:sound-gems': at(5) } }), settings(), 'p1', 'sound-gems', 'learning')).toBe(5);
    expect(makingLevel(old, settings({ level: { p1: 1, p2: 'auto' } }), 'p1', 'sound-gems', 'learning')).toBe(1);
    expect(makingLevel(old, settings(), 'p1', 'tailor', 'delight')).toBe(3);
  });

  it('a game done together grows for everyone, whoever plays it', () => {
    let p = progress();
    p = recordActivity(p, settings(), 'both', 'garland', 'both', false);
    p = recordActivity(p, settings(), 'p1', 'garland', 'both', true);
    expect(p.recentTogether).toEqual(['garland', 'garland']);
    expect(p.recent).toEqual({ p1: [], p2: [] });
    for (const who of ['both', 'p1', 'p2'] as const) expect(effectiveLevel(p, settings(), who, 'garland', 'both')).toBe(3);
    for (let i = 0; i < 20; i++) p = recordActivity(p, settings(), 'both', `t${i}`, 'both', false);
    expect(p.recentTogether).toHaveLength(TOGETHER_KEPT);
  });

  it('a fixed level counts for a shared game once everybody riding has one: the gentler', () => {
    const p = progress({ plays: { 'both:garland': 9 } });
    expect(effectiveLevel(p, settings({ level: { p1: 2, p2: 'auto' } }), 'both', 'garland', 'both')).toBe(5);
    expect(effectiveLevel(p, settings({ level: { p1: 2, p2: 4 } }), 'both', 'garland', 'both')).toBe(2);
    expect(effectiveLevel(p, settings({ level: { p1: 2, p2: 'auto' } }), 'p1', 'garland', 'both')).toBe(2);
  });

  it('an odd count is level 1, and an old save counts what it still remembers', () => {
    for (const odd of [undefined, -3, NaN, 'x', 1.5]) expect(grownLevel(odd)).toBe(1);
    expect(playsFromRecent({ p1: ['rainbow', 'rainbow'], p2: ['car-wash'] })).toEqual({ 'p1:rainbow': 2, 'p2:car-wash': 1 });
  });
});

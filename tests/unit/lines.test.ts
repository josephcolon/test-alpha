/**
 * Captions and voice slots: name substitution, the clip skip rule, and the
 * same data checks that `npm run vo:check` applies to the voice-line files.
 * The last block checks the sound effect recipes by arithmetic (levels,
 * lengths and pitch range), since a test run cannot listen.
 */
import { describe, expect, it } from 'vitest';
import type { VoiceLine } from '../../src/core/types';
import {
  captionFor,
  clipUsable,
  findLine,
  MAX_LINE_WORDS,
  NUMBER_LINE_IDS,
  playerLineId,
  playersNamed,
  SCRIPT_NAMES,
  substituteNames,
  wordCount,
  type Names,
} from '../../src/content/lines-core';
import { LINES } from '../../src/content/all-lines';
import { duration, PAD_NAMES, peakBound, recipe, sfxNames, SFX_NAMES, type SfxName } from '../../src/audio/recipes';

const DEFAULTS: Names = { ...SCRIPT_NAMES };
const get = (id: string): VoiceLine => {
  const l = findLine(LINES, id);
  if (!l) throw new Error(`missing line ${id}`);
  return l;
};

describe('name substitution', () => {
  it('leaves the text alone with the default names', () => {
    expect(substituteNames('Lina, your turn.', DEFAULTS)).toBe('Lina, your turn.');
    expect(captionFor(LINES, 'turn_p2', DEFAULTS)).toBe('Jojo, your turn.');
  });

  it('uses a changed name', () => {
    const names: Names = { p1: 'Lina', p2: 'Sam' };
    expect(captionFor(LINES, 'turn_p2', names)).toBe('Sam, your turn.');
    expect(captionFor(LINES, 'act_find_name', names)).toBe('Find your name, Sam.');
    expect(captionFor(LINES, 'turn_p1', names)).toBe('Lina, your turn.');
  });

  it('replaces both names in one line', () => {
    const text = 'Lina and Jojo ride home.';
    expect(substituteNames(text, { p1: 'Ada', p2: 'Sam' })).toBe('Ada and Sam ride home.');
  });

  it('swaps the two names without replacing twice', () => {
    expect(substituteNames('Lina and Jojo.', { p1: 'Jojo', p2: 'Lina' })).toBe('Jojo and Lina.');
  });

  it('only replaces whole words, and every occurrence', () => {
    expect(substituteNames('Jojo! Jojos? Jojo.', { p1: 'Lina', p2: 'Sam' })).toBe('Sam! Jojos? Sam.');
  });

  it('falls back to the script name when a name is blank', () => {
    expect(substituteNames('Jojo, your turn.', { p1: '', p2: '   ' })).toBe('Jojo, your turn.');
  });

  it('trims the display name and survives regex characters in it', () => {
    expect(substituteNames('Jojo, your turn.', { p1: 'Lina', p2: '  $& Max ' })).toBe('$& Max, your turn.');
  });

  it('gives an empty caption for an unknown id', () => {
    expect(captionFor(LINES, 'no_such_line', DEFAULTS)).toBe('');
  });

  it('builds per-player ids', () => {
    expect(playerLineId('turn', 'p2')).toBe('turn_p2');
    expect(playerLineId('starts', 'p1')).toBe('starts_p1');
    for (const base of ['starts', 'next', 'turn', 'star']) {
      for (const p of ['p1', 'p2'] as const) expect(findLine(LINES, playerLineId(base, p))).toBeDefined();
    }
  });

  it('knows which players a line names', () => {
    expect(playersNamed('Tap to hop.')).toEqual([]);
    expect(playersNamed('This star is for Jojo.')).toEqual(['p2']);
    expect(playersNamed('Jojo and Lina.')).toEqual(['p1', 'p2']);
  });
});

describe('clip skip rule', () => {
  const manifest = ['turn_p1', 'turn_p2', 'tap_to_hop'];

  it('skips a line with no clip in the manifest', () => {
    expect(clipUsable(get('off_we_go'), DEFAULTS, manifest)).toBe(false);
    expect(clipUsable(get('off_we_go'), DEFAULTS, [])).toBe(false);
  });

  it('plays a clip that is present', () => {
    expect(clipUsable(get('tap_to_hop'), DEFAULTS, manifest)).toBe(true);
    expect(clipUsable(get('turn_p2'), DEFAULTS, manifest)).toBe(true);
  });

  it('skips a clip that speaks a name the grown-up has changed', () => {
    const names: Names = { p1: 'Lina', p2: 'Sam' };
    expect(clipUsable(get('turn_p2'), names, manifest)).toBe(false);
    // The other player's clip and clips without a name still play.
    expect(clipUsable(get('turn_p1'), names, manifest)).toBe(true);
    expect(clipUsable(get('tap_to_hop'), names, manifest)).toBe(true);
  });

  it('does not mind case or spaces in an unchanged name, or a blank name', () => {
    expect(clipUsable(get('turn_p2'), { p1: 'Lina', p2: ' jojo ' }, manifest)).toBe(true);
    expect(clipUsable(get('turn_p2'), { p1: 'Lina', p2: '' }, manifest)).toBe(true);
  });

  it('skips a line naming both players when either name changed', () => {
    const both: VoiceLine = { id: 'both', text: 'Lina and Jojo.', when: 'test' };
    expect(clipUsable(both, DEFAULTS, ['both'])).toBe(true);
    expect(clipUsable(both, { p1: 'Ada', p2: 'Jojo' }, ['both'])).toBe(false);
    expect(clipUsable(both, { p1: 'Lina', p2: 'Sam' }, ['both'])).toBe(false);
  });

  it('skips an unknown line', () => {
    expect(clipUsable(undefined, DEFAULTS, manifest)).toBe(false);
  });
});

describe('the voice lines', () => {
  it('has 45 to 420 lines', () => {
    expect(LINES.length).toBeGreaterThanOrEqual(45);
    expect(LINES.length).toBeLessThanOrEqual(420);
  });

  it('has unique, well-formed ids', () => {
    const ids = LINES.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9_]+$/);
  });

  it('keeps every line to 8 words or fewer, with text and a "when"', () => {
    for (const l of LINES) {
      expect(l.text.trim().length, l.id).toBeGreaterThan(0);
      expect(l.when.trim().length, l.id).toBeGreaterThan(0);
      expect(wordCount(l.text), `${l.id}: "${l.text}"`).toBeLessThanOrEqual(MAX_LINE_WORDS);
    }
  });

  it('keeps every line short enough to be a caption or card: 6 words or fewer', () => {
    // Every line's text is also shown on screen (a caption, or the star card), and those hold 6 words at most.
    for (const l of LINES) expect(wordCount(l.text), `${l.id}: "${l.text}"`).toBeLessThanOrEqual(6);
  });

  it('has the numbers one to five', () => {
    expect(NUMBER_LINE_IDS).toEqual(['one', 'two', 'three', 'four', 'five']);
    for (const id of NUMBER_LINE_IDS) expect(findLine(LINES, id), id).toBeDefined();
  });

  it('uses both names somewhere', () => {
    expect(LINES.some((l) => playersNamed(l.text).includes('p1'))).toBe(true);
    expect(LINES.some((l) => playersNamed(l.text).includes('p2'))).toBe(true);
  });

  it('never says "smart"', () => {
    for (const l of LINES) expect(l.text.toLowerCase(), l.id).not.toContain('smart');
  });
});

describe('sound effect recipes', () => {
  const steps = (name: SfxName): number[] =>
    name === 'step' || name === 'count'
      ? [1, 2, 3, 4, 5]
      : ['paint', 'ratchet', 'screw', 'hammer', 'pump', 'brush'].includes(name)
        ? [1, 2, 3, 4, 5, 6, 7]
        : name.includes('.')
          ? [1, 4, 7]
          : [1];
  // The shared effects and every lane's own.
  const variants = sfxNames().flatMap((name) =>
    steps(name).flatMap((step) =>
      (name === 'bubble' ? [0, 1, 2, 3, 4, 5, 6] : [0]).map((v) => ({ name, step, parts: recipe(name, step, v) })),
    ),
  );

  it('covers every effect', () => {
    expect(SFX_NAMES.length).toBe(37);
    expect(new Set(SFX_NAMES).size).toBe(37);
    for (const v of variants) expect(v.parts.length, v.name).toBeGreaterThan(0);
  });

  it('answers an unknown name with silence, never an error', () => {
    expect(recipe('nobody.home')).toEqual([]);
  });

  it('keeps every effect quiet: summed peak at most 0.18 before the limiter', () => {
    for (const v of variants) {
      const peak = peakBound(v.parts);
      expect(peak, `${v.name} step ${v.step}`).toBeLessThanOrEqual(0.18);
      expect(peak, `${v.name} step ${v.step}`).toBeGreaterThanOrEqual(0.05);
    }
  });

  it('keeps the breath pads the softest of all', () => {
    for (const name of PAD_NAMES) expect(peakBound(recipe(name))).toBeLessThanOrEqual(0.08);
  });

  it('keeps every effect short', () => {
    for (const v of variants) {
      const d = duration(v.parts);
      const limit = PAD_NAMES.includes(v.name) ? 4.05 : v.name === 'star' ? 1.5 : 1.2;
      expect(d, v.name).toBeLessThanOrEqual(limit);
    }
  });

  it('starts every part softly (no instant attacks)', () => {
    for (const v of variants) for (const p of v.parts) expect(p.a, v.name).toBeGreaterThanOrEqual(0.002);
  });

  it('stays in the mid-to-high range and never relies on a low sound', () => {
    for (const v of variants) {
      const pitches = v.parts.flatMap((p) => (p.to === undefined ? [p.f] : [p.f, p.to]));
      for (const f of pitches) {
        expect(f, v.name).toBeGreaterThanOrEqual(190);
        expect(f, v.name).toBeLessThanOrEqual(4800);
      }
      // The loudest part of every effect sits where a phone speaker is clear.
      const loudest = [...v.parts].sort((a, b) => b.g - a.g)[0];
      expect(Math.max(loudest.f, loudest.to ?? 0), v.name).toBeGreaterThanOrEqual(390);
    }
  });

  it('climbs with each step', () => {
    for (const name of ['step', 'count', 'paint'] as const) {
      const pitches = steps(name).map((s) => recipe(name, s)[0].f);
      for (let i = 1; i < pitches.length; i++) expect(pitches[i], name).toBeGreaterThan(pitches[i - 1]);
    }
    // Out-of-range steps are clamped rather than failing.
    expect(recipe('step', 0)[0].f).toBe(recipe('step', 1)[0].f);
    expect(recipe('step', 99)[0].f).toBeGreaterThan(recipe('step', 5)[0].f);
    expect(recipe('step', Number.NaN)[0].f).toBe(recipe('step', 1)[0].f);
  });

  it('varies the bubble a little from call to call', () => {
    expect(recipe('bubble', 0, 0)[0].f).not.toBe(recipe('bubble', 0, 1)[0].f);
  });
});

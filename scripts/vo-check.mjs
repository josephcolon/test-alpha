/**
 * npm run vo:check
 * Checks the voice script and the recorded clips. Plain node, no dependencies.
 *
 *  - validates src/content/voice-lines.json and each lane's src/content/voice/<lane>.json
 *  - lists lines whose clip has not been recorded yet (fine: they are skipped in the game)
 *  - lists clips in public/audio/vo that match no line ("unused")
 *  - warns when VOICE_LINES.md is out of date
 *
 * Exit code 1 only for a validation error or an unused clip.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { CLIP_DIR, readLines, renderScript, SCRIPT_PATH } from './vo-script.mjs';

const MIN_LINES = 45;
const MAX_LINES = 420;
/** Every line is also a caption, and a caption holds six. */
const MAX_WORDS = 6;
const NUMBERS = ['one', 'two', 'three', 'four', 'five'];
const NAMES = ['Lina', 'Jojo'];

const words = (text) => text.trim().split(/\s+/).filter(Boolean).length;

/** Returns a list of problems; empty when the file is sound. */
export function validate(lines) {
  const errors = [];
  if (!Array.isArray(lines)) return ['the voice lines must be an array'];
  if (lines.length < MIN_LINES || lines.length > MAX_LINES) {
    errors.push(`expected ${MIN_LINES}-${MAX_LINES} lines, found ${lines.length}`);
  }
  const seen = new Set();
  lines.forEach((l, i) => {
    const where = typeof l?.id === 'string' && l.id ? `"${l.id}"` : `entry ${i + 1}`;
    if (typeof l?.id !== 'string' || !/^[a-z0-9_]+$/.test(l.id)) {
      errors.push(`${where}: id must match /^[a-z0-9_]+$/`);
    } else if (seen.has(l.id)) {
      errors.push(`${where}: id is used more than once`);
    } else {
      seen.add(l.id);
    }
    if (typeof l?.text !== 'string' || !l.text.trim()) errors.push(`${where}: text is missing`);
    else if (words(l.text) > MAX_WORDS) errors.push(`${where}: ${words(l.text)} words (at most ${MAX_WORDS}): "${l.text}"`);
    if (typeof l?.when !== 'string' || !l.when.trim()) errors.push(`${where}: "when" is missing`);
  });
  for (const n of NUMBERS) if (!seen.has(n)) errors.push(`the number line "${n}" is missing`);
  for (const name of NAMES) {
    const used = lines.some((l) => typeof l?.text === 'string' && new RegExp(`\\b${name}\\b`).test(l.text));
    if (!used) errors.push(`no line uses the name ${name}`);
  }
  return errors;
}

function main() {
  let lines;
  try {
    lines = readLines();
  } catch (err) {
    console.error(`The voice lines could not be read: ${err.message}`);
    process.exit(1);
  }

  const errors = validate(lines);
  const ids = new Set(Array.isArray(lines) ? lines.map((l) => l?.id) : []);

  const files = existsSync(CLIP_DIR) ? readdirSync(CLIP_DIR).filter((f) => !f.startsWith('.')) : [];
  const clips = new Set();
  const unused = [];
  const ignored = [];
  for (const f of files.sort()) {
    if (f.endsWith('.mp3')) {
      const id = f.slice(0, -4);
      if (ids.has(id)) clips.add(id);
      else unused.push(f);
    } else if (f.toLowerCase().endsWith('.mp3')) {
      errors.push(`clip "${f}": the extension must be lowercase .mp3`);
    } else {
      ignored.push(f);
    }
  }
  const missing = Array.isArray(lines) ? lines.filter((l) => !clips.has(l?.id)) : [];

  const total = Array.isArray(lines) ? lines.length : 0;
  console.log(`Voice lines: ${total}`);
  console.log(`Clips present: ${clips.size} of ${total}`);

  if (missing.length > 0) {
    console.log(`\nNot recorded yet (${missing.length}); these lines show as captions only:`);
    for (const l of missing) console.log(`  ${`${l.id}.mp3`.padEnd(24)} ${l.text}`);
  } else if (total > 0) {
    console.log('\nEvery line has a clip.');
  }

  if (ignored.length > 0) {
    console.log(`\nWarning: files in public/audio/vo that are not .mp3 and will not be used:`);
    for (const f of ignored) console.log(`  ${f}`);
  }

  let stale = false;
  if (errors.length === 0) {
    const current = existsSync(SCRIPT_PATH) ? readFileSync(SCRIPT_PATH, 'utf8') : null;
    stale = current !== renderScript(lines);
    if (stale) {
      console.log(
        `\nWarning: VOICE_LINES.md is ${current === null ? 'missing' : 'out of date'}. Run "npm run vo:script".`,
      );
    }
  }

  if (unused.length > 0) {
    console.error(`\nUnused clips (${unused.length}); no line has these ids:`);
    for (const f of unused) console.error(`  ${f}`);
  }
  if (errors.length > 0) {
    console.error(`\nProblems in the voice lines or the clips (${errors.length}):`);
    for (const e of errors) console.error(`  ${e}`);
  }

  if (errors.length > 0 || unused.length > 0) {
    console.error('\nvo:check failed.');
    process.exit(1);
  }
  console.log(`\nvo:check passed${stale ? ' (with a warning)' : ''}.`);
}

main();

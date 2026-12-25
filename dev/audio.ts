/**
 * Sound audition page (development only; not part of the production build).
 * Open /road-home/dev/audio.html while `npx vite` is running.
 */
import manifest from 'virtual:vo-manifest';
import { audio, type SfxName } from '../src/audio';
import { duration, peakBound, recipe, sfxNames, type CoreSfx } from '../src/audio/recipes';
import { allLines, clipAvailable, line } from '../src/content/lines';
import { onStateChange, state, updateSettings } from '../src/state';

const NOTES: Record<CoreSfx, string> = {
  tap: 'any accepted tap',
  wobble: 'a tap that does nothing, or a wrong choice',
  buckle: 'seat-belt click',
  go: 'GO button pressed',
  roll: 'the roll appears',
  step: 'one hop (1 to 5)',
  count: 'counting things (1 to 5)',
  starStop: 'the convoy lands on a star',
  right: 'the right choice',
  glow: 'a hint appears',
  star: 'the star is awarded',
  starLand: 'the star lands in the rail',
  pop: 'a small pop',
  bubble: 'car wash bubbles (pitch varies)',
  splash: 'short soft water',
  crate: 'a crate lands in the truck',
  tip: 'the dump bed tips',
  chime2: "the fire truck's two-note chime",
  sparkle: 'unicorn sparkle',
  paint: 'a rainbow stripe fills (1 to 7)',
  breathIn: 'breathe in (4 s)',
  breathOut: 'breathe out (4 s)',
  door: 'the garage door comes down',
  flump: 'the blanket lands',
  hook: 'the crown goes on its hook',
  home: 'home together',
  pick: 'choosing a ride or keepsake',
  ratchet: 'a bolt turns one part-turn (1 to 7)',
  screw: 'a screw turns one part-turn (1 to 7)',
  hammer: 'the hammer taps (1 to 7)',
  seat: 'a screw, bolt or nail is all the way in (or out)',
  pump: 'one push of the pump (1 to 7)',
  sand: 'one rub',
  snip: 'scissors',
  brush: 'a region is painted (1 to 7)',
  rustle: 'cloth moves',
  fit: 'a part snaps into place',
};

const STEPS: Partial<Record<SfxName, number>> = { step: 5, count: 5, paint: 7, ratchet: 7, screw: 7, hammer: 7, pump: 7, brush: 7 };

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', cls = ''): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};

const pan = (): number => Number($<HTMLSelectElement>('pan').value) || 0;

function effectCard(name: SfxName): HTMLElement {
  const card = make('div', '', 'fx-card');
  card.append(make('strong', name));
  const parts = recipe(name);
  card.append(make('small', `${NOTES[name as CoreSfx] ?? "a lane's own"} · peak ${peakBound(parts).toFixed(2)} · ${duration(parts).toFixed(2)} s`));
  const row = make('div', '', 'row');
  const count = STEPS[name];
  if (count) {
    for (let step = 1; step <= count; step++) {
      const b = make('button', String(step), 'step');
      b.dataset.tap = 'sfx';
      b.dataset.name = name;
      b.dataset.step = String(step);
      b.addEventListener('click', () => audio.sfx(name, { step, pan: pan() }));
      row.append(b);
    }
  } else {
    const b = make('button', 'play');
    b.dataset.tap = 'sfx';
    b.dataset.name = name;
    b.addEventListener('click', () => audio.sfx(name, { pan: pan() }));
    row.append(b);
  }
  card.append(row);
  return card;
}

function renderLines(): void {
  const body = $('lines');
  body.textContent = '';
  let usable = 0;
  for (const l of allLines()) {
    const present = manifest.includes(l.id);
    const ok = clipAvailable(l.id);
    if (ok) usable++;
    const tr = make('tr');
    tr.dataset.line = l.id;
    tr.dataset.clip = present ? (ok ? 'present' : 'skipped') : 'missing';
    const mark = make('td', present ? (ok ? 'yes' : 'yes, skipped (name changed)') : 'no');
    const id = make('td');
    id.append(make('code', l.id));
    const play = make('button', 'play');
    play.dataset.tap = 'say';
    play.dataset.line = l.id;
    play.disabled = !ok;
    play.addEventListener('click', () => {
      play.textContent = 'playing';
      void audio.say(l.id).then(() => {
        play.textContent = 'play';
      });
    });
    const last = make('td');
    last.append(play);
    tr.append(mark, id, make('td', line(l.id)), make('td', l.when, 'when'), last);
    body.append(tr);
  }
  $('voice-summary').textContent =
    `${allLines().length} lines, ${manifest.length} clips found in public/audio/vo, ${usable} can play now. ` +
    'A line without a clip is shown as a caption only.';
}

function renderSettings(): void {
  $<HTMLInputElement>('set-effects').checked = state.settings.effects;
  $<HTMLInputElement>('set-voice').checked = state.settings.voice;
  $<HTMLInputElement>('set-music').checked = state.settings.music;
}

function start(): void {
  const fx = $('effects');
  for (const name of sfxNames()) fx.append(effectCard(name));

  for (const key of ['effects', 'voice', 'music'] as const) {
    $<HTMLInputElement>(`set-${key}`).addEventListener('change', (ev) => {
      updateSettings({ [key]: (ev.target as HTMLInputElement).checked });
      audio.syncMusic();
    });
  }
  $('stop-voice').addEventListener('click', () => audio.stopVoice());

  audio.onAvailability((ok) => {
    const pill = $('status');
    pill.dataset.ok = String(ok);
    pill.textContent = ok ? 'sound: on' : 'sound: waiting for a tap';
  });

  document.addEventListener('pointerdown', () => audio.unlock(), true);
  document.addEventListener('visibilitychange', () => audio.setHidden(document.hidden));

  onStateChange(() => {
    renderSettings();
    renderLines();
  });
  renderSettings();
  renderLines();

  (window as unknown as { __audio: typeof audio }).__audio = audio;
}

start();

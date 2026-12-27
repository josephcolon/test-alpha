/**
 * The grown-up panel. CONTRACT: the lock in the HUD calls openPanel() after a
 * 3 second hold; isPanelOpen() is true until "Done" is pressed, and the game
 * clock is paused for as long as it is.
 *
 * This is the one screen for grown-ups: plain sentences, ordinary 44 px
 * controls, native scrolling and clicks (a press acts on release, so starting
 * a scroll never flips a switch). Every change is written through src/state at
 * once, persists on the device, and the game picks it up from there: names,
 * sides, photos and sound straight away, ride style for the next trip and the
 * curriculum for the next activity.
 */
import './panel.css';
import { iconSvg } from '../art';
import { audio } from '../audio';
import { BASE_CURRICULUM } from '../content/curriculum';
import { el } from '../core/dom';
import { clock, Scope } from '../core/time';
import { type LevelSetting, type PlayerId, type RideStyle } from '../core/types';
import { applyTripLimit, wakeRoad } from '../engine';
import {
  curriculum,
  DEFAULT_SETTINGS,
  nameOf,
  onStateChange,
  resetOnReload,
  setPhoto,
  sideOf,
  state,
  updatePatch,
  updateProgress,
  updateSettings,
} from '../state';
import { plateNameFor } from '../activities/draw-jojo-a';
import { characterSvg } from '../ui/character';
import {
  addLetter,
  addSightWord,
  ALPHABET,
  cleanName,
  cleanPlate,
  cleanSightWord,
  curriculumWarnings,
  letterStatus,
  makeNewest,
  MAX_NAME,
  MAX_PLATE,
  MAX_WORD,
  pictureCount,
  removeLetter,
  removeSightWord,
  restStatus,
  TRIP_CHOICES,
} from './edit';
import { badgeFromFile } from './photo';

let openScope: Scope | null = null;

/** Open the panel (does nothing if it is already open). */
export function openPanel(): void {
  if (openScope) return;
  const scope = new Scope();
  openScope = scope;
  clock.pause('panel');
  buildPanel(scope);
}

/** True while the panel is open (the game clock is paused). */
export function isPanelOpen(): boolean {
  return openScope !== null;
}

/** Close the panel; the game carries on where it was. */
export function closePanel(): void {
  const scope = openScope;
  if (!scope) return;
  openScope = null;
  scope.dispose();
  clock.resume('panel');
}

/* ---------- Small building blocks ---------- */

type Updater = () => void;

const STYLE_TEXT: Record<RideStyle, { label: string; text: string }> = {
  cozy: { label: 'Cozy', text: 'Only play stops: no letters, words or sums.' },
  mixed: { label: 'Mixed', text: 'Each child gets one learning stop and one play stop.' },
  school: { label: 'School', text: 'Learning stops with this week’s school work, and now and then a stop that belongs to the place.' },
};

const PLAYER_TEXT: Record<PlayerId, string> = { p1: 'Player one (unicorn)', p2: 'Player two (truck)' };

function button(tap: string, label: string, attrs: Record<string, string> = {}, cls = 'rhp-btn'): HTMLButtonElement {
  return el('button', { type: 'button', class: cls, 'data-tap': tap, ...attrs }, [label]);
}

/** Run a handler on click (a press that ends on the same control). */
function onClick(scope: Scope, node: Element, fn: () => void): void {
  scope.listen(node, 'click', (ev: Event) => {
    ev.preventDefault();
    fn();
  });
}

/** A row of mutually exclusive choices. */
function segmented<T extends string | number>(
  scope: Scope,
  tap: string,
  options: Array<{ value: T; label: string }>,
  get: () => T,
  set: (v: T) => void,
  attrs: Record<string, string> = {},
): { node: HTMLElement; update: Updater } {
  const node = el('div', { class: 'rhp-seg', role: 'radiogroup', ...attrs });
  const buttons = options.map((o) => {
    const b = button(tap, o.label, { 'data-value': String(o.value), role: 'radio' }, 'rhp-seg__opt');
    for (const [k, v] of Object.entries(attrs)) if (k.startsWith('data-')) b.setAttribute(k, v);
    onClick(scope, b, () => set(o.value));
    node.append(b);
    return { b, value: o.value };
  });
  const update = (): void => {
    const now = get();
    for (const { b, value } of buttons) {
      const on = value === now;
      b.setAttribute('aria-checked', String(on));
      b.classList.toggle('is-on', on);
    }
  };
  return { node, update };
}

/** An on/off switch with a label and an optional note underneath. */
function toggle(
  scope: Scope,
  tap: string,
  label: string,
  note: string | (() => string),
  get: () => boolean,
  set: (on: boolean) => void,
): { node: HTMLElement; update: Updater } {
  const sw = el('button', { type: 'button', class: 'rhp-switch', role: 'switch', 'data-tap': tap, 'aria-label': label }, [
    el('span', { class: 'rhp-switch__knob' }),
  ]);
  const noteEl = el('span', { class: 'rhp-note' });
  const node = el('div', { class: 'rhp-row' }, [
    el('div', { class: 'rhp-row__text' }, [el('span', { class: 'rhp-row__label' }, [label]), noteEl]),
    sw,
  ]);
  onClick(scope, sw, () => set(!get()));
  const update = (): void => {
    const on = get();
    sw.setAttribute('aria-checked', String(on));
    sw.classList.toggle('is-on', on);
    noteEl.textContent = typeof note === 'function' ? note() : note;
  };
  return { node, update };
}

function section(title: string, ...children: Array<Node | null>): HTMLElement {
  return el('section', { class: 'rhp-section' }, [el('h2', { class: 'rhp-h2' }, [title]), ...children]);
}

const osReducedMotion = (): boolean =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const clockTime = (ms: number): string => {
  const d = new Date(ms);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/* ---------- The panel ---------- */

function buildPanel(scope: Scope): void {
  const updaters: Updater[] = [];
  const keep = (u: { node: HTMLElement; update: Updater }): HTMLElement => {
    updaters.push(u.update);
    return u.node;
  };

  const doneBtn = button('panel-done', 'Done', {}, 'rhp-btn rhp-btn--done');
  onClick(scope, doneBtn, closePanel);
  const header = el('header', { class: 'rhp-header' }, [
    el('div', { class: 'rhp-title' }, [el('span', { class: 'rhp-title__icon', 'aria-hidden': 'true' }), 'For grown-ups']),
    doneBtn,
  ]);
  (header.querySelector('.rhp-title__icon') as HTMLElement).innerHTML = iconSvg('lock');

  // Two columns on big screens; on a phone they simply follow each other.
  const colA = el('div', { class: 'rhp-col' }, [
    howToSection(scope, updaters),
    playersSection(scope, updaters),
    section(
      'Ride style',
      keep(
        segmented<RideStyle>(
          scope,
          'panel-style',
          (['cozy', 'mixed', 'school'] as const).map((v) => ({ value: v, label: STYLE_TEXT[v].label })),
          () => state.settings.rideStyle,
          (v) => updateSettings({ rideStyle: v }),
        ),
      ),
      keep(styleNote()),
    ),
    levelsSection(scope, updaters),
    tripsSection(scope, updaters),
    section(
      'Motion',
      keep(
        toggle(
          scope,
          'panel-motion',
          'Reduce motion',
          () =>
            osReducedMotion()
              ? 'The phone’s own Reduce Motion setting is on, so motion is already reduced.'
              : 'Fewer moving parts. The phone’s own Reduce Motion setting is honoured too.',
          () => state.settings.reduceMotion,
          (on) => updateSettings({ reduceMotion: on }),
        ),
      ),
    ),
  ]);
  const colB = el('div', { class: 'rhp-col' }, [
    schoolSection(scope, updaters),
    section(
      'Sound',
      keep(toggle(scope, 'panel-voice', 'Voice', 'The narrator reads the captions aloud.', () => state.settings.voice, (on) => sound({ voice: on }))),
      keep(toggle(scope, 'panel-effects', 'Sound effects', 'Soft chimes and taps.', () => state.settings.effects, (on) => sound({ effects: on }))),
      keep(toggle(scope, 'panel-music', 'Music', 'A slow music box. Off unless you turn it on.', () => state.settings.music, (on) => sound({ music: on }))),
      el('p', { class: 'rhp-note rhp-note--block' }, ['The game is fully playable on mute: every sound has a picture.']),
    ),
    resetSection(scope),
  ]);
  const body = el('div', { class: 'rhp-body' }, [
    colA,
    colB,
    el('p', { class: 'rhp-footer' }, ['Everything here stays on this phone. Nothing is sent anywhere.']),
  ]);

  const sheet = el('div', { class: 'rhp-sheet' }, [header, body]);
  const root = el(
    'div',
    { class: 'rh-panel', 'data-scene': 'panel', 'data-native': '', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'For grown-ups' },
    [sheet],
  );
  // The sheet is the scroll container, so a finger anywhere on it scrolls.
  sheet.setAttribute('data-scroll', '');
  // Taps in the panel never reach the game underneath.
  scope.listen(root, 'pointerdown', (ev: Event) => ev.stopPropagation());
  scope.listen(document, 'keydown', (ev: KeyboardEvent) => {
    if (ev.key === 'Escape') closePanel();
  });

  const refresh = (): void => {
    for (const u of updaters) u();
  };
  refresh();
  scope.add(onStateChange(refresh));
  // The game clock is paused while the panel is open, so time-based text (the resting road)
  // is re-read on every touch of the sheet and when the phone comes back to this page.
  scope.listen(root, 'pointerdown', refresh, { capture: true });
  scope.listen(document, 'visibilitychange', () => {
    if (document.visibilityState === 'visible') refresh();
  });

  document.body.append(root);
  document.documentElement.dataset.panel = 'open';
  scope.add(() => {
    root.remove();
    document.documentElement.dataset.panel = 'closed';
  });
}

function sound(patch: { voice?: boolean; effects?: boolean; music?: boolean }): void {
  updateSettings(patch);
  audio.syncMusic();
  if (patch.voice === false) audio.stopVoice();
}

function styleNote(): { node: HTMLElement; update: Updater } {
  const node = el('p', { class: 'rhp-note rhp-note--block' });
  return {
    node,
    update: () => {
      node.textContent = `${STYLE_TEXT[state.settings.rideStyle].text} Starts with the next trip; the trip ends with a game together and the shared breath.`;
    },
  };
}

/* ---------- Players: names, sides, photo badges ---------- */

function playersSection(scope: Scope, updaters: Updater[]): HTMLElement {
  const cards: Record<PlayerId, HTMLElement> = { p1: playerCard(scope, 'p1', updaters), p2: playerCard(scope, 'p2', updaters) };
  const row = el('div', { class: 'rhp-players' });
  const swap = button('panel-swap', '⇄  Swap sides', {}, 'rhp-btn rhp-btn--swap');
  onClick(scope, swap, () => updateSettings({ p1Side: state.settings.p1Side === 'left' ? 'right' : 'left' }));
  updaters.push(() => {
    const left: PlayerId = sideOf('p1') === 'left' ? 'p1' : 'p2';
    const right: PlayerId = left === 'p1' ? 'p2' : 'p1';
    if (row.firstChild !== cards[left] || row.lastChild !== cards[right]) row.replaceChildren(cards[left], swap, cards[right]);
  });
  return section(
    'Players and seats',
    row,
    el('p', { class: 'rhp-note rhp-note--block' }, [
      'Each child sits at one end of the phone and presses the big button on their side. A photo shows as a small round badge on their character.',
    ]),
  );
}

function playerCard(scope: Scope, p: PlayerId, updaters: Updater[]): HTMLElement {
  const sideLabel = el('span', { class: 'rhp-card__side' });
  const portrait = el('div', { class: 'rhp-card__portrait', 'aria-hidden': 'true' });
  const input = el('input', {
    class: 'rhp-input',
    type: 'text',
    maxlength: String(MAX_NAME),
    autocomplete: 'off',
    autocapitalize: 'words',
    spellcheck: 'false',
    'data-input': `name-${p}`,
    'aria-label': `${PLAYER_TEXT[p]} name`,
    placeholder: DEFAULT_SETTINGS.names[p],
  });
  scope.listen(input, 'input', () => {
    const v = cleanName(input.value);
    if (v !== input.value) input.value = v;
    updateSettings({ names: { ...state.settings.names, [p]: v } });
  });
  // A name left empty shows the default again.
  scope.listen(input, 'blur', () => {
    if (!input.value.trim()) updateSettings({ names: { ...state.settings.names, [p]: DEFAULT_SETTINGS.names[p] } });
  });

  const file = el('input', { type: 'file', accept: 'image/*', class: 'rhp-file', 'data-input': `photo-${p}`, tabindex: '-1' });
  const add = button('panel-photo-add', 'Add photo', { 'data-player': p });
  const remove = button('panel-photo-remove', 'Remove photo', { 'data-player': p }, 'rhp-btn rhp-btn--quiet');
  const status = el('span', { class: 'rhp-note', 'aria-live': 'polite' });
  onClick(scope, add, () => file.click());
  onClick(scope, remove, () => setPhoto(p, null));
  scope.listen(file, 'change', async () => {
    const f = file.files?.[0];
    file.value = '';
    if (!f) return;
    status.textContent = 'Making the badge…';
    const url = await badgeFromFile(f);
    if (!scope.alive) return;
    if (url) {
      setPhoto(p, url);
      status.textContent = '';
    } else status.textContent = 'That picture could not be read. Try another one.';
  });

  let lastPortrait = '';
  updaters.push(() => {
    sideLabel.textContent = sideOf(p) === 'left' ? 'Left end' : 'Right end';
    const markup = characterSvg(p);
    // Redraw only when something it shows changed (each drawing has fresh ids).
    const key = JSON.stringify([state.progress.rides[p], state.photos[p]?.length ?? 0, state.photos[p]?.slice(-32), state.progress.creations]);
    if (key !== lastPortrait) {
      lastPortrait = key;
      portrait.innerHTML = markup;
    }
    if (document.activeElement !== input) input.value = state.settings.names[p];
    const has = state.photos[p] !== null;
    add.textContent = has ? 'Change photo' : 'Add photo';
    remove.hidden = !has;
  });

  return el('div', { class: 'rhp-card', 'data-player': p }, [
    el('div', { class: 'rhp-card__top' }, [portrait, el('div', { class: 'rhp-card__who' }, [sideLabel, el('span', { class: 'rhp-card__track' }, [PLAYER_TEXT[p]])])]),
    el('label', { class: 'rhp-field' }, [el('span', { class: 'rhp-field__label' }, ['Name']), input]),
    el('div', { class: 'rhp-card__photo' }, [add, remove, file]),
    status,
  ]);
}

/* ---------- Levels ---------- */

function levelsSection(scope: Scope, updaters: Updater[]): HTMLElement {
  const rows = (['p1', 'p2'] as const).map((p) => {
    const label = el('span', { class: 'rhp-row__label' });
    updaters.push(() => (label.textContent = `${nameOf(p)}`));
    const seg = segmented<LevelSetting>(
      scope,
      'panel-level',
      [
        { value: 'auto', label: 'Auto' },
        { value: 1, label: '1' },
        { value: 2, label: '2' },
        { value: 3, label: '3' },
        { value: 4, label: '4' },
        { value: 5, label: '5' },
      ],
      () => state.settings.level[p],
      (v) => updateSettings({ level: { ...state.settings.level, [p]: v } }),
      { 'data-player': p },
    );
    updaters.push(seg.update);
    return el('div', { class: 'rhp-row' }, [el('div', { class: 'rhp-row__text' }, [label]), seg.node]);
  });
  const dots = toggle(
    scope,
    'panel-dots',
    'Player one’s roll as plain dots',
    'Off: the roll shows two small groups to add. On: one row of dots.',
    () => state.settings.plainDotsRoll,
    (on) => updateSettings({ plainDotsRoll: on }),
  );
  updaters.push(dots.update);
  return section(
    'Level',
    ...rows,
    el('p', { class: 'rhp-note rhp-note--block' }, [
      'Auto lets every game grow by itself. Learning steps up after three wins in a row without help and down after two that needed help; making and building grow each time they are played. 1 is the gentlest, 5 the richest.',
    ]),
    dots.node,
  );
}

/* ---------- This week at school ---------- */

function schoolSection(scope: Scope, updaters: Updater[]): HTMLElement {
  /* Letters */
  let selected: string | null = null;
  const grid = el('div', { class: 'rhp-letters', role: 'group', 'aria-label': 'Letters' });
  const letterButtons = ALPHABET.map((l) => {
    const b = el('button', { type: 'button', class: 'rhp-letter', 'data-tap': 'panel-letter', 'data-letter': l }, [l]);
    onClick(scope, b, () => {
      selected = selected === l ? null : l;
      update();
    });
    grid.append(b);
    return b;
  });
  const actionText = el('span', { class: 'rhp-letter-info__text' });
  const addBtn = button('panel-letter-add', 'Add as newest');
  const newestBtn = button('panel-letter-newest', 'Mark as newest');
  const removeBtn = button('panel-letter-remove', 'Remove', {}, 'rhp-btn rhp-btn--quiet');
  const actions = el('div', { class: 'rhp-letter-info', 'aria-live': 'polite' }, [actionText, el('div', { class: 'rhp-letter-info__btns' }, [addBtn, newestBtn, removeBtn])]);
  onClick(scope, addBtn, () => selected && updatePatch(addLetter(state.patch, BASE_CURRICULUM, selected)));
  onClick(scope, newestBtn, () => selected && updatePatch(makeNewest(state.patch, selected)));
  onClick(scope, removeBtn, () => selected && updatePatch(removeLetter(state.patch, BASE_CURRICULUM, selected)));

  const update = (): void => {
    const c = curriculum();
    letterButtons.forEach((b, i) => {
      const l = ALPHABET[i];
      b.dataset.status = letterStatus(c, l);
      b.classList.toggle('is-selected', l === selected);
      b.setAttribute('aria-pressed', String(l === selected));
    });
    if (!selected) {
      actionText.textContent = `Newest letter: ${c.playerOne.newestLetter || 'none'}. Tap a letter to add it, mark it newest or remove it.`;
      addBtn.hidden = newestBtn.hidden = removeBtn.hidden = true;
      return;
    }
    const st = letterStatus(c, selected);
    const few = pictureCount(c, selected) < 3;
    const words: Record<typeof st, string> = {
      newest: 'the newest letter.',
      taught: 'taught.',
      earlier: 'seen before: still asked now and then, and used as a wrong choice.',
      none: 'not taught yet.',
    };
    actionText.textContent =
      `“${selected}” is ${words[st]}` +
      (few && st !== 'none' ? ' It has too few pictures to be asked about, so it appears only as a wrong choice.' : '');
    addBtn.hidden = st === 'newest' || st === 'taught';
    newestBtn.hidden = st !== 'taught';
    removeBtn.hidden = st === 'none';
  };
  updaters.push(update);

  /* Sight words */
  const chips = el('div', { class: 'rhp-chips' });
  const wordInput = el('input', {
    class: 'rhp-input rhp-input--word',
    type: 'text',
    // Room for a longer word so it is refused with a note, not silently cut short.
    maxlength: String(MAX_WORD * 2),
    autocomplete: 'off',
    autocapitalize: 'none',
    autocorrect: 'off',
    spellcheck: 'false',
    enterkeyhint: 'done',
    'data-input': 'sight-word',
    'aria-label': 'New sight word',
    placeholder: 'new word',
  });
  const wordAdd = button('panel-word-add', 'Add word');
  const wordNote = el('span', { class: 'rhp-note' });
  const addWord = (): void => {
    const w = cleanSightWord(wordInput.value);
    if (!w) {
      wordNote.textContent = wordInput.value.trim() ? `One word, letters only, up to ${MAX_WORD} (longer words do not fit on a plank).` : '';
      return;
    }
    updatePatch(addSightWord(state.patch, BASE_CURRICULUM, w));
    wordInput.value = '';
    wordNote.textContent = `Added “${w}”.`;
  };
  onClick(scope, wordAdd, addWord);
  scope.listen(wordInput, 'keydown', (ev: KeyboardEvent) => {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      addWord();
    }
  });
  let lastWords = '';
  updaters.push(() => {
    const words = curriculum().playerOne.sightWords;
    const key = words.join(' ');
    if (key === lastWords) return;
    lastWords = key;
    chips.replaceChildren(
      ...words.map((w) => {
        const x = el('button', { type: 'button', class: 'rhp-chip__x', 'data-tap': 'panel-word-remove', 'data-word': w, 'aria-label': `Remove ${w}` }, ['×']);
        onClick(scope, x, () => {
          updatePatch(removeSightWord(state.patch, BASE_CURRICULUM, w));
          wordNote.textContent = `Removed “${w}”.`;
        });
        return el('span', { class: 'rhp-chip', 'data-word': w }, [el('span', { class: 'rhp-chip__word' }, [w]), x]);
      }),
    );
  });

  /* Sums */
  const sums = segmented<5 | 10>(
    scope,
    'panel-sums',
    [
      { value: 5, label: 'To 5' },
      { value: 10, label: 'To 10' },
    ],
    () => curriculum().playerOne.math.sumsTo,
    (v) => updatePatch({ sumsTo: v }),
  );
  updaters.push(sums.update);

  /* Player two's printed name */
  const plate = el('input', {
    class: 'rhp-input rhp-input--plate',
    type: 'text',
    maxlength: String(MAX_PLATE),
    autocomplete: 'off',
    autocapitalize: 'characters',
    autocorrect: 'off',
    spellcheck: 'false',
    'data-input': 'plate',
    'aria-label': 'Player two’s printed name',
    placeholder: BASE_CURRICULUM.playerTwo.name,
  });
  scope.listen(plate, 'input', () => {
    const v = cleanPlate(plate.value);
    const shown = v ?? '';
    if (plate.value !== shown) plate.value = shown;
    updatePatch({ playerTwoName: v });
  });
  updaters.push(() => {
    // With no printed name set, show what the plate really says (it follows the display name: decision 60).
    if (document.activeElement !== plate) plate.value = state.patch.playerTwoName ?? plateNameFor(curriculum(), null, nameOf('p2'));
  });

  /* Too few letters or words left for player one's stops: say so plainly. */
  const letterWarn = el('p', { class: 'rhp-warn', 'data-warn': 'letters', role: 'status' });
  const wordWarn = el('p', { class: 'rhp-warn', 'data-warn': 'words', role: 'status' });
  updaters.push(() => {
    const w = curriculumWarnings(curriculum());
    letterWarn.textContent = w.letters ?? '';
    letterWarn.hidden = !w.letters;
    wordWarn.textContent = w.words ?? '';
    wordWarn.hidden = !w.words;
  });

  const p1 = (): string => nameOf('p1');
  const p2 = (): string => nameOf('p2');
  const lettersHead = el('h3', { class: 'rhp-h3' });
  const wordsHead = el('h3', { class: 'rhp-h3' });
  const sumsHead = el('h3', { class: 'rhp-h3' });
  const plateHead = el('h3', { class: 'rhp-h3' });
  updaters.push(() => {
    lettersHead.textContent = `Letters (${p1()})`;
    wordsHead.textContent = `Sight words (${p1()})`;
    sumsHead.textContent = `Adding (${p1()})`;
    plateHead.textContent = `Printed name (${p2()})`;
  });

  return section(
    'This week at school',
    el('p', { class: 'rhp-note rhp-note--block' }, ['Changes are used from the next activity.']),
    lettersHead,
    grid,
    el('div', { class: 'rhp-legend', 'aria-hidden': 'true' }, [
      el('span', { class: 'rhp-legend__item', 'data-status': 'newest' }, ['newest']),
      el('span', { class: 'rhp-legend__item', 'data-status': 'taught' }, ['taught']),
      el('span', { class: 'rhp-legend__item', 'data-status': 'earlier' }, ['seen before']),
      el('span', { class: 'rhp-legend__item', 'data-status': 'none' }, ['not yet']),
    ]),
    actions,
    letterWarn,
    wordsHead,
    chips,
    el('div', { class: 'rhp-inline' }, [wordInput, wordAdd, wordNote]),
    wordWarn,
    sumsHead,
    el('div', { class: 'rhp-row' }, [el('div', { class: 'rhp-row__text' }, [el('span', { class: 'rhp-note' }, ['Sums in the add-up stop go up to'])]), sums.node]),
    plateHead,
    el('div', { class: 'rhp-inline' }, [plate, el('span', { class: 'rhp-note' }, ['Shown on the licence plate to find. Capital letters.'])]),
  );
}

/* ---------- Trips per sitting, the resting road ---------- */

/** The two things a grown-up looks for first: how to begin again, and who is playing. A resting road is woken here as well. */
function howToSection(scope: Scope, updaters: Updater[]): HTMLElement {
  const wake = button('panel-wake', 'Wake the road');
  const asleep = el('div', { class: 'rhp-inline', hidden: true }, [
    el('span', { class: 'rhp-note' }, ['The road is resting. Wake it to play again now.']),
    wake,
  ]);
  onClick(scope, wake, () => updateProgress(wakeRoad));
  updaters.push(() => {
    asleep.hidden = !restStatus(state.progress, Date.now()).resting;
  });
  // Only where this game lies beside the islands (scripts/release/classic.config.ts): an app on the Home Screen has no back button.
  const islands = document.querySelector<HTMLMetaElement>('meta[name="islands"]')?.content;
  const back = islands ? el('a', { class: 'rhp-btn', style: 'display:inline-flex;align-items:center;text-decoration:none', href: islands, 'data-tap': 'panel-islands' }, ['To the islands']) : null;
  return section(
    'Playing',
    back && el('div', { class: 'rhp-inline' }, [back]),
    asleep,
    el('p', { class: 'rhp-note rhp-note--block', 'data-help': 'restart' }, [
      'To start again: tap the pause button at the top of a trip, or “Play again” once everyone is home.',
    ]),
    el('p', { class: 'rhp-note rhp-note--block', 'data-help': 'players' }, [
      `One player or two: the start screen asks who is riding. Pick ${nameOf('p1')}, ${nameOf('p2')}, or both.`,
    ]),
  );
}

function tripsSection(scope: Scope, updaters: Updater[]): HTMLElement {
  const trips = segmented<number>(
    scope,
    'panel-trips',
    TRIP_CHOICES.map((n) => ({ value: n, label: n === 0 ? 'No limit' : String(n) })),
    () => state.settings.tripsPerSitting,
    (v) => {
      updateSettings({ tripsPerSitting: v });
      // A sitting that has already had this many trips rests now.
      updateProgress((p) => applyTripLimit(p, state.settings, Date.now()));
    },
  );
  updaters.push(trips.update);

  const status = el('p', { class: 'rhp-note rhp-note--block', 'data-status': 'road' });
  // Leaving a trip half way: it is cleared on the next load, and the game reloads at the title.
  const newTrip = button('panel-newtrip', 'Start a new trip', {}, 'rhp-btn rhp-btn--quiet');
  const confirmBox = el('div', { class: 'rhp-confirm', hidden: true }, [
    el('span', { class: 'rhp-note' }, ['Leave this trip and go back to the start?']),
  ]);
  const yes = button('panel-newtrip-yes', 'Yes, start again');
  const no = button('panel-newtrip-no', 'Keep playing', {}, 'rhp-btn rhp-btn--quiet');
  confirmBox.append(el('div', { class: 'rhp-confirm__btns' }, [no, yes]));
  onClick(scope, newTrip, () => {
    confirmBox.hidden = false;
    newTrip.hidden = true;
  });
  onClick(scope, no, () => {
    confirmBox.hidden = true;
    newTrip.hidden = false;
  });
  onClick(scope, yes, () => {
    resetOnReload('trip');
    location.reload();
  });

  updaters.push(() => {
    const now = Date.now();
    const rest = restStatus(state.progress, now);
    const inTrip = (document.documentElement.dataset.phase ?? 'title') !== 'title';
    newTrip.hidden = !inTrip || !confirmBox.hidden;
    if (!inTrip) confirmBox.hidden = true;
    if (rest.resting) status.textContent = `The road is resting until about ${clockTime(rest.until)}. Wake it at the top of this page to play now.`;
    else if (status.textContent?.startsWith('The road is resting') || !status.textContent) status.textContent = 'The road is open.';
  });

  return section(
    'Trips',
    el('div', { class: 'rhp-row' }, [
      el('div', { class: 'rhp-row__text' }, [
        el('span', { class: 'rhp-row__label' }, ['Trips in a row']),
        el('span', { class: 'rhp-note' }, ['With a number, the road rests for 10 minutes after that many trips. No limit: they can always play again.']),
      ]),
      trips.node,
    ]),
    status,
    el('div', { class: 'rhp-inline' }, [newTrip]),
    confirmBox,
  );
}

/* ---------- Reset ---------- */

function resetSection(scope: Scope): HTMLElement {
  const start = button('panel-reset', 'Reset everything…', {}, 'rhp-btn rhp-btn--quiet');
  const yes = button('panel-reset-yes', 'Yes, clear everything', {}, 'rhp-btn rhp-btn--danger');
  const no = button('panel-reset-no', 'Cancel', {}, 'rhp-btn rhp-btn--quiet');
  const box = el('div', { class: 'rhp-confirm', hidden: true }, [
    el('span', { class: 'rhp-note' }, [
      'This clears names, seats, settings, levels, school words, photos, rides, the treehouse and everything made or collected, and ends the trip.',
    ]),
    el('div', { class: 'rhp-confirm__btns' }, [no, yes]),
  ]);
  onClick(scope, start, () => {
    box.hidden = false;
    start.hidden = true;
  });
  onClick(scope, no, () => {
    box.hidden = true;
    start.hidden = false;
  });
  onClick(scope, yes, () => {
    // Cleared on the next load, before anything is read, so nothing saved while the page closes survives.
    resetOnReload('all');
    location.reload();
  });
  return section('Start over', el('div', { class: 'rhp-inline' }, [start]), box);
}

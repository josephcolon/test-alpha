/**
 * Harness for the arrival scene, the ride picker and the portrait overlay
 * (development only; not part of the production build).
 * Open /road-home/dev/scenes.html while `npx vite` is running.
 *
 *   ?step=garage|stable|stars|rest    cold start of an arrival step
 *   ?play=garage|stable|stars|all     play from that step (all: the whole ritual, then rest)
 *   ?mirrored=1                       player one sits on the right
 *   ?crown=gold|flowers|stars         the unicorn wears a crown as in saves from before the outfit studio
 *   ?ride1=blossom|starlight|sunny  ?ride2=dump|fire|tow
 *   ?tree=0..12                       that many pieces of the treehouse
 *   ?made=1                           with ?tree: one of everything the games leave on the lawn
 *   ?place=farm|seaside|snow|city     the land around the house
 *   ?keepsakes=1                      every keepsake slot filled
 *   ?picker=p1|p2|both                open the ride picker(s) over a plain field
 *   ?portrait=1                       mount the portrait overlay (use an upright viewport)
 *   ?hud=0                            hide the placeholder HUD
 *   ?reduce=1                         reduced motion
 * Nothing here is saved: settings and progress are changed in memory only.
 */
import { boot } from '../src/boot';
import { ARRIVAL, SLOTS_PER_KIND } from '../src/art';
import { line } from '../src/content/lines';
import { el, U } from '../src/core/dom';
import { makeRng } from '../src/core/rng';
import { stage } from '../src/core/stage';
import { Scope } from '../src/core/time';
import type { CrownKind, Keepsake, KeepsakeKind, PlaceId, PlayerId, TripDecor, TruckKind, UnicornLook, Who } from '../src/core/types';
import { createArrivalScene, type ArrivalBeat, type ArrivalStep } from '../src/scenes/arrival';
import { mountPortraitOverlay } from '../src/scenes/portrait';
import { closeRidePickers, openRidePicker } from '../src/scenes/ride-picker';
import { sideOf, state } from '../src/state';
import { ZONES, type Rect } from '../src/world/layout';
import { SAMPLE_MADE } from './sample-made';
import { sampleTree } from './sample-tree';

const q = new URLSearchParams(location.search);
const oneOf = <T extends string>(key: string, all: readonly T[]): T | null => all.find((v) => v === q.get(key)) ?? null;

const STEPS: readonly ArrivalStep[] = ['garage', 'stable', 'stars', 'rest'];
const OWNERS: Who[] = ['p2', 'p1', 'p2', 'p1', 'both'];

function setUp(): void {
  if (q.get('mirrored') === '1') state.settings = { ...state.settings, p1Side: 'right' };
  const ride1 = oneOf<UnicornLook>('ride1', ['blossom', 'starlight', 'sunny']);
  const ride2 = oneOf<TruckKind>('ride2', ['dump', 'fire', 'tow']);
  const keepsakes: Keepsake[] = [];
  if (q.get('keepsakes') === '1') {
    for (const kind of Object.keys(SLOTS_PER_KIND) as KeepsakeKind[]) {
      for (let slot = 0; slot < SLOTS_PER_KIND[kind]; slot++) keepsakes.push({ kind, slot, by: slot % 2 ? 'p1' : 'p2' });
    }
  }
  state.progress = {
    ...state.progress,
    rides: { p1: ride1 ?? state.progress.rides.p1, p2: ride2 ?? state.progress.rides.p2 },
    keepsakes,
  };
  if (q.has('tree')) {
    const pieces = [...sampleTree(makeRng(3), Number(q.get('tree'))), ...(q.get('made') === '1' ? SAMPLE_MADE : [])];
    state.progress = { ...state.progress, creations: { ...state.progress.creations, home: { pieces } } };
  }
  // boot() reads this setting and sets motion.reduced and the reduce-motion class from it.
  if (q.get('reduce') === '1') state.settings = { ...state.settings, reduceMotion: true };
}

const box = (r: Rect, cls: string, extra = ''): HTMLElement => {
  const d = el('div', { class: cls });
  d.style.cssText = `position:absolute;left:${U(r.x)};top:${U(r.y)};width:${U(r.w)};height:${U(r.h)};${extra}`;
  return d;
};

/** Plain stand-ins for the HUD: two 112-unit GO buttons, the turn banners and the star rail. */
function placeholderHud(): void {
  if (q.get('hud') === '0') return;
  const left = sideOf('p1') === 'left' ? 'p1' : 'p2';
  const right = left === 'p1' ? 'p2' : 'p1';
  const go = (r: Rect, player: PlayerId): HTMLElement => {
    const b = box(r, 'rh-cushion', 'z-index:var(--z-hud);');
    b.dataset.player = player;
    return b;
  };
  const ghost = 'z-index:var(--z-top);border-radius:2.2rem;background:rgba(255,250,240,0.55);';
  stage.field.append(
    go(ZONES.goLeft, left),
    go(ZONES.goRight, right),
    box(ZONES.bannerLeft, '', ghost),
    box(ZONES.bannerRight, '', ghost),
    box(ZONES.rail, '', ghost),
  );
}

const railPoints = (): Array<{ x: number; y: number }> =>
  OWNERS.map((_, i) => ({ x: ZONES.rail.x + (ZONES.rail.w * (i + 0.5)) / OWNERS.length, y: ZONES.rail.y + ZONES.rail.h / 2 }));

async function arrival(scope: Scope): Promise<void> {
  const crown = oneOf<CrownKind>('crown', ['gold', 'flowers', 'stars']);
  const decor: TripDecor = {
    unicorn: { mane: null, crown, sticker: null },
    rainbow: null,
    rainbowAt: null,
    flagHillAt: null,
    truckShiny: false,
  };

  // The caption sits where the art says, between the two buttons.
  const caption = el('div', { class: 'rh-caption' });
  caption.style.cssText = `position:absolute;left:${U(ARRIVAL.caption.x)};top:${U(ARRIVAL.caption.y)};transform:translate(-50%,-50%);z-index:var(--z-top);opacity:0;`;
  stage.field.append(caption);
  const say = (id: string | null): void => {
    caption.textContent = id ? line(id) : '';
    caption.style.opacity = id ? '1' : '0';
  };
  const captions: Partial<Record<ArrivalBeat, string>> = {
    blanket: 'tucked_in',
    crown: 'crown_up',
    stars: 'stars_home',
    glow: 'home_together',
  };
  const beats: string[] = [];
  const scene = createArrivalScene(scope, {
    decor,
    place: oneOf<PlaceId>('place', ['valley', 'farm', 'seaside', 'snow', 'city']) ?? undefined,
    onBeat(beat) {
      beats.push(beat);
      document.documentElement.dataset.beats = beats.join(' ');
      if (captions[beat]) say(captions[beat] as string);
    },
  });

  const play = oneOf('play', ['garage', 'stable', 'stars', 'all'] as const);
  const step = oneOf<ArrivalStep>('step', STEPS) ?? (play && play !== 'all' ? play : 'garage');
  scene.show(step, OWNERS);
  const waiting: Record<ArrivalStep, string> = { garage: 'park_p2', stable: 'stable_p1', stars: 'stars_home', rest: 'all_done' };
  say(waiting[step]);
  await scene.enter();
  if (step === 'rest') scene.rest();
  if (!play) return;

  await scope.wait(600);
  const from = STEPS.indexOf(step);
  const runs: Array<() => Promise<void>> = [
    () => scene.playGarage(),
    async () => {
      say('stable_p1');
      await scope.wait(play === 'all' ? 1200 : 0);
      await scene.playStable();
    },
    () => scene.playStars(railPoints(), OWNERS),
  ];
  for (let i = from; i < runs.length; i++) {
    await runs[i]();
    if (play !== 'all') break;
  }
  if (play === 'all' || play === 'stars') {
    await scope.wait(2500);
    say('all_done');
    scene.rest();
  }
  document.documentElement.dataset.done = 'true';
}

function pickers(scope: Scope): void {
  const which = oneOf('picker', ['p1', 'p2', 'both'] as const);
  const backdrop = el('div', { class: 'stage-fill' });
  backdrop.style.background = '#bfe0c2';
  stage.field.append(backdrop);
  const players: PlayerId[] = which === 'both' ? ['p1', 'p2'] : [which as PlayerId];
  // For the console and the test scripts: window.__scenes.closeRidePickers()
  (window as unknown as { __scenes: unknown }).__scenes = { closeRidePickers };
  for (const p of players) {
    void openRidePicker(p, scope).then((ride) => {
      document.documentElement.dataset[`picked${p}`] = String(ride);
    });
  }
}

async function main(): Promise<void> {
  setUp();
  await boot();
  const scope = new Scope();
  if (q.get('portrait') === '1') mountPortraitOverlay();
  placeholderHud();
  if (q.has('picker')) pickers(scope);
  else await arrival(scope);
}

void main();

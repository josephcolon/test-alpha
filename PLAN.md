# Road Home: plan

A cooperative board game for two small players on one phone held sideways. One convoy (a unicorn and a truck), one winding road, five star stops, and a slow arrival at home. The rules of taste are in `CLAUDE.md`; calls made along the way are in `DECISIONS.md`.

## 1. The trip in one page

1. **Title.** The board is visible with the convoy at the start (school on weekdays, park on weekends). Each player buckles up by tapping their own big button. First time only (and later from a small button) each picks a ride with one tap. If only one buckles up and taps again after 6 seconds, a solo ride starts.
2. **Announce.** "Jojo starts today. Lina starts next time." The starter alternates every trip.
3. **Turn loop.** The active player's button glows (`awaitGo`), they tap it, a roll appears on the button (`rolling`), then they tap anywhere on their half once per hop (`awaitHop` / `hopping`). Each hop moves the convoy one space, lights the space, shows the count and plays a step tone. A stalled hop is taken automatically after about 5 seconds. Then the turn passes (`turnPass`).
4. **Star stops.** Landing on a star always stops the convoy and drops leftover hops. Stars belong to players in fixed order (player two, player one, player two, player one, both). The star is announced, a 10-20 second activity opens, and the star always flies to the star rail.
5. **Arrival.** Player two taps: the truck parks, the garage door comes down, a blanket lands. Player one taps: the unicorn walks to the stable, the crown goes on its hook. The five stars settle over the roof, the windows glow, "Home together. High five!". Then the scene rests: "All done. See you next time." No play-again button.
6. **Keepsake** (after arrival): one player, alternating, picks one of three small decorations for the house.

One trip is 22-26 spaces, 9-12 rolls, 5 stars, 5-7 minutes.

## 2. Screen layout

Everything is laid out in **design units** on a play field of **694 x 390**, origin top-left, with `1rem = 10 units` (`src/core/stage.ts`, `U()` in `src/core/dom.ts`). The field is always fully visible and centred. Wider screens show up to 75.5 units of scenery bleed per side (`STAGE_VIEWBOX`), never controls.

```
 0        194   252      442   500        694
 +---------+-----+--------+-----+---------+  y=0
 | banner L|     |lock/rail|    | banner R|  sky band (HUD), y < 62
 +---------+-----+--------+-----+---------+
 | start *==== far row (y=120) =========\  |
 | (school/park)                         ) | right turn
 |      /==== middle row (y=224) =======/  |
 |     (                                   |
 | [GO] \==> [ house ]   yard        [GO]  | near row (y=328)
 +-----------------------------------------+  y=390
   10..122                        572..684     GO buttons: 112 x 112, y 254..366
```

- The board is a hillside: far away at the top, close at the bottom. The road starts far away at the top left, crosses twice and comes home to the house at the bottom centre, between the two players. Geometry (road path, space positions, perspective scale, reserved zones) lives in `src/world/layout.ts`.
- Each player owns one end of the screen: a 112-unit button in their bottom corner. Player one sits left by default (swappable).
- The grown-up lock is a small icon at top centre, with the five-slot star rail just below it and a muted-speaker icon beside it when audio is unavailable.
- The convoy is one position. The leader stands on space `pos`, the follower one space behind. When the turn changes, the new leader leapfrogs the other on its first hop.

## 3. Architecture

```
src/
  boot.ts / main.ts       boot: guards, stage, clock, fonts (dev pages reuse boot), then startGame()
  core/                   CONTRACT. types, flags, rng, time (clock + Scope), dom, anim, input, stage, store
  world/layout.ts         CONTRACT. board geometry and reserved zones (pure)
  state/index.ts          CONTRACT. settings, progress, curriculum patch, photos, session (persisted)
  ui/                     CONTRACT. shared look and motion: ui.css (caption, cushion, tile, glow), fx, demo hand, characterSvg
  content/                curriculum.json, voice-lines.json, curriculum.ts (patching, pure), lines.ts (captions)
  engine/                 pure game logic: plan, reduce, adapt, resume, sitting  (unit tested)
  art/                    all SVG art: characters, board, arrival, sprites, icons, drawn pictures, keepsakes
  audio/                  synth effects, limiter, music box, voice slots, iOS unlock
  activities/             kit (shared framework), host (scene frame), registry, draw.ts (shared scene art),
                          defs/<id>.ts (one per activity), draw-<track>-a/b.ts (pure round planning + SVG for
                          the defs, kept apart so unit tests can import it without the audio module)
  hud/                    GO buttons, turn banner, star rail, lock, roll face, count pop, demo hand
  scenes/                 board (title + trip), arrival, rest, portrait overlay, ride picker, keepsake picker (keepsake.ts)
  game/                   director: maps engine phases to scenes, animation and input; persistence
  panel/                  grown-up panel: index.ts (sheet and sections), edit.ts (pure curriculum edits and
                          warnings), photo.ts (photo badge from a picked file), panel.css
scripts/                  vo-check, vo-script, make-icons, vite-vo-manifest
tests/unit/               vitest: engine, adaptation, resume, layout, curriculum, demo hand, panel, keepsake,
                          and one file per activity's round planning (<id>.test.ts)
tests/e2e/                Playwright (WebKit, plus Chromium for multi-touch and offline): trip bots, layout
                          audit, mashing, resume, offline (section 3.7)
dev/                      lane harness pages (art sheet, single activity), dev only
```

### 3.1 Engine (pure, serialisable, unit tested)

`GameState`, `GameEvent`, `TripPlan`, `Phase` are defined in `src/core/types.ts`.

- `planTrip(input)` draws the whole trip up front from a seed: number of spaces (22-26), five star stops with owners and activities, and the full sequence of rolls. Because activities never change movement, the plan is simulated at planning time and re-drawn until it needs 9-12 rolls.
- `reduce(state, event)` is the only way state changes. An event that is not valid in the current phase returns the same state object, which is what makes mashing harmless.
- `adapt(skill, assisted)` steps a skill up after three unassisted completions in a row and down after two assisted ones, within 1-3.
- `resumeOrFresh(saved, now)` resumes the same turn, or starts fresh at the title after 30 minutes.
- `canStartTrip` / `recordTripFinished` implement trips-per-sitting and the 10 minute rest.

Phase flow:

```
title -> announce -> awaitGo -> rolling -> awaitHop <-> hopping -> turnPass -> awaitGo ...
                                               hopping -> starAnnounce -> activity -> starAward -> turnPass
                                               hopping -> arriveGarage -> arriveStable -> arriveStars -> keepsake -> rest -> title
```

### 3.2 Director (`src/game`)

Holds the current `GameState`, persists it on every change, mirrors it to `<html data-phase data-turn data-pos data-stars data-scene>` and runs one `enterPhase` routine per phase. Each routine sets up what is on screen and which inputs are live, then dispatches the next event when its animation or input completes. Every phase can be entered cold, which is how resume works. In a solo ride the director plays the absent player's turns automatically.

### 3.3 Activities (`src/activities`)

Every star opens an activity built on one shared kit:

- a caption of 6 words or fewer, an animated hand that demonstrates, an optional voice line;
- two or three big choices, or one simple action;
- **no fail state**: a wrong tap wobbles and fades that choice; after two misses or about 8 seconds idle the teammate's character hints and the answer glows; after one more, the game demonstrates ("Let's do it together"); the star is always awarded;
- one small, slow celebration (2 seconds at most).

`kit.ts` exports the `ActivityDef` / `ActivityCtx` types, the building blocks (`choice`, `box`, `row`, `portrait`) and the interaction helpers (`chooseOne`, `tapEach`, `freePlay`, `pickAny`, `hopBy`), which carry the shared help rhythm (decision 59). `host.ts` draws the scene frame (backdrop, caption strip, the actor's and the helper's characters in the bottom corners), runs a def, celebrates and cleans up. `registry.ts` discovers `defs/*.ts` with `import.meta.glob`, so adding an activity is adding one file.

| id | track | kind | what happens |
| --- | --- | --- | --- |
| `load-truck` | p2 | learning | tap crates to load N, counted on screen and aloud |
| `color-garage` | p2 | learning | a car arrives; tap the garage door of the same colour |
| `fix-truck` | p2 | learning | pick the wheel or window shape that fits |
| `find-name` | p2 | learning | tap the licence plate with the player's name |
| `car-wash` | p2 | delight | bubbles scrub a muddy truck clean |
| `dump-it` | p2 | delight | tip the dump bed; the dirt becomes a hill with a flag |
| `sound-gems` | p1 | learning | a picture; tap the gem with its first letter |
| `word-bridge` | p1 | learning | tap the right plank: sight-word match, or picture to CVC word |
| `royal-add-up` | p1 | learning | two groups of jewels and the equation; tap the total |
| `crown-pattern` | p1 | learning | finish a repeating pattern of gems on a crown |
| `decorate` | p1 | delight | choose a mane colour, crown or sticker; it stays on |
| `rainbow` | p1 | delight | tap stripes to paint a rainbow; it stands over the road ahead |
| `breath` | both | both | both hold their buttons; a lantern swells and drifts up, twice |

Ride style decides the mix: **cozy** is delights only, **mixed** (default) gives each player one learning star and one delight, **school** is learning only. The fifth star is always the breath.

### 3.4 Art (`src/art`)

Pure functions returning SVG markup strings, exported from `src/art/index.ts`. Characters share one box (`viewBox="0 0 120 100"`, facing right, standing on y=92) and expose class hooks (`.rh-wheel`, `.rh-lights`, `.rh-mane`, `.rh-eyes-open`, ...) so behaviour can animate them with CSS state classes (`.is-lit`, `.is-asleep`, `.is-shimmer`, `.is-rolling`). Full-stage scenes use `STAGE_VIEWBOX`. Time of day is three stacked layers whose opacity changes (never a repaint of the big scene).

### 3.5 Audio (`src/audio`)

`audio.sfx(name)`, `audio.say(lineId)`, `audio.music`, `audio.unlock()`, `audio.available()`. One AudioContext, one master limiter, effects synthesized from oscillators and filtered noise. Voice clips are found at build time (`virtual:vo-manifest`) so missing clips are never requested.

### 3.6 Test hooks

- `<html data-phase data-turn data-pos data-stars data-scene data-solo data-resting>` reflects the engine on every change (`data-solo` is the rider or `none`; `data-resting` is `true` while the title shows the resting road).
- `window.__rh.getState()` returns the current `GameState`; `window.__rh.dispatch(event)` exists in development and with `?fast=1` or `?debug=1`.
- Buttons: `[data-tap="go"][data-player][data-side][data-state]`, `[data-tap="lock"]`, activity choices `[data-tap="choice"][data-correct]`, the activity root `[data-activity="<id>"]`.
- URL flags: `?seed=`, `?fast=1`, plus `?fresh=1`, `?day=weekday|weekend`, `?style=cozy|mixed|school`, `?safe=l,r,b` for the bots.

### 3.7 Tests

Unit tests (`tests/unit`, vitest, `npm test`) cover the pure code: the engine reducer, planner, adaptation, sitting and trip limits, resume, saved-state loading, layout geometry, curriculum and panel edits, keepsakes, voice lines and captions, the demo hand, a purity check (no DOM in pure modules) and one file per activity's round planning.

End-to-end tests (`tests/e2e`, Playwright) run the production build through `vite preview`. The config builds and serves it itself. Two projects: `webkit` (every spec not tagged `@chromium`; WebKit automation is single-touch, so the bot dispatches PointerEvents in the page) and `chromium-touch` (only `@chromium` specs: real multi-touch through CDP, and the network-off trip).

| Spec | What it covers |
| --- | --- |
| `coverage.spec.ts` | No browser. The trip matrix, as the pure planner predicts it, opens all thirteen activities and plays each one wrong-first somewhere; every matrix trip has a sound plan. |
| `trips.spec.ts` | Whole trips at `?fast=1` in cozy, mixed and school at 667x375, 844x390, 932x430 and 1920x1080, with random and deliberately wrong inputs; solo rides for each player, swapped sides, a weekend start. Each must reach the rest with five stars, no errors, and exactly the planned road and activities. |
| `layout.spec.ts` | Three trips (all thirteen activities) at each size, and at 844x390 and 932x430 with simulated safe-area insets. Every new screen is measured: targets >= 80 units, GO >= 104, gaps >= 18, grown-up controls >= 44 px, no text overflow, captions of six words or fewer, and with insets every target clear of them and 24 units above the bottom. Plus the portrait "turn me sideways" card. `RH_LAYOUT_SHOTS=1` saves a screenshot per screen. |
| `mash.spec.ts` | WebKit: pointer storms in every phase while a trip plays; an in-page watcher checks turns alternate, no roll is hopped past and the convoy only moves forward. A single child starting a solo ride and mashing. Chromium (`@chromium`): ten real touches at once in every phase. |
| `resume.spec.ts` | Reloading at every kind of moment resumes the same turn and the trip completes; more than 30 minutes away starts fresh, less resumes; backgrounding pauses and coming back carries on. |
| `offline.spec.ts` | Online, a whole trip requests nothing from any other origin; the precache holds everything a trip loads (WebKit). Chromium (`@chromium`): the precached build plays a whole trip with the network off. |
| `pace.spec.ts` | Skipped unless `RH_PACE=1`. Plays trips at a small child's speed at real timing (minutes each) and reports how long each part takes. |

Helpers: `bot.ts` (the trip bot), `matrix.ts` (the trip matrix and the planner's prediction), `lifecycle.ts` (backgrounding, freezing, the invariant watcher, pointer storms).

How to run:

```
npm run typecheck && npm test && npm run vo:check
npx playwright test --trace off --workers 2             # everything, both projects (about 18 min on 4 shared cores)
npm run e2e:quick                                       # the @quick subset in WebKit
npx playwright test trips --trace off --project=webkit  # one spec
RH_PACE=1 npx playwright test pace --trace off          # the child-speed pace run
```

Settings: `RH_PORT` (preview port, default 4173; outside CI a server already on that port is reused, so pick a free one), `RH_OUTDIR` (build somewhere other than `dist/`), `RH_RESULTS` (results folder, default `test-results/e2e`; runs side by side need one each). Playwright's WebKit and Chromium must be installed (`npx playwright install webkit chromium`).

## 4. Order of work

1. **Foundation**: scaffold, contracts in `src/core`, `src/world/layout.ts`, `src/state`, content files, this plan.
2. **Vertical slice**: engine with unit tests; audio and voice slots; art direction and the art library; the shell (title, buckle up, full turn loop, arrival); the activity kit with one learning and one delight activity per track, plus the breath. Run it in WebKit at 844x390, screenshot every screen, and review critically before going wider.
3. **Going wider**: the remaining activities; the grown-up panel and curriculum editing; ride picker; photo badges; PWA layer, icons and deploy workflow; keepsakes last.
4. **Breaking it**: Playwright (WebKit) bots that play complete trips in all three ride styles at 667x375, 844x390, 932x430 and 1920x1080 with random and deliberately wrong inputs, a multi-touch mashing run and a solo ride; automated checks for target sizes, overflow and safe areas; a mute audit from screenshots; an offline check.
5. **Polish and ship**: review final screenshots, fix anything cramped or unfinished, write the README, deploy to GitHub Pages.

If something has to be cut: keepsakes first, then photo badges, then activities beyond two per pool.

# Road Home: plan

Road Home is two games on one site. **The islands** (`lab/island`, three.js) are the main game; their plan is `lab/island/DESIGN.md` and their manual `lab/island/README.md`. **The classic** is the first game, a board game; sections 1 to 4 here describe it. Section 5 says how both become one site.

The classic: a cooperative board game for two small players on one phone held sideways. One convoy (a unicorn and a truck), a winding road through one of five places, six star stops, and a slow arrival at home. The rules of taste are in `CLAUDE.md`; calls made along the way are in `DECISIONS.md`.

## 1. The trip in one page

1. **Title.** The board is visible with the convoy at the start (school on weekdays, park on weekends). Three big pictures ask who is playing: the unicorn alone, both together, the truck alone. The last choice glows. Then a picture map asks **where to** (3.11): five places, one of them glowing, so one tap is enough. Then a belt for each one playing: two players buckle up as a pair, a lone rider taps once and is off. An arrow goes back one step. First time only (and later from a small button) each picks a ride with one tap. A trip that was left half way waits under the pictures as "Go on with your trip".
2. **Announce.** "Jojo starts today. Lina starts next time." The starter alternates every trip. (Skipped on a one-player trip.)
3. **Turn loop.** The active player's button glows (`awaitGo`), they tap it, a roll appears on the button (`rolling`), then they tap anywhere on their half once per hop (`awaitHop` / `hopping`). Each hop moves the convoy one space, lights the space, shows the count and plays a step tone. A stalled hop is taken automatically after about 5 seconds. Then the turn passes (`turnPass`). **One player** takes every roll and turn: no waiting, no turn cards, a tap anywhere on the screen hops, all six stars and both arrival jobs are theirs, and the friend rides along as company.
4. **Star stops.** Landing on a star always stops the convoy and drops leftover hops. Stars belong to players in fixed order: player two, player one, player two, player one, then a game done together, then the breath, close to home. The star is announced, a little project opens (3 to 6 steps, 30-60 seconds), and the star always flies to the star rail.
5. **Arrival.** Player two taps: the truck parks, the garage door comes down, a blanket lands. Player one taps: the unicorn walks to the stable, the crown goes on its hook. The six stars settle over the roof, the windows glow, "Home together. High five!". Then the scene rests: "All done. See you next time." After about six calm seconds three pictures come up: on to another place (big and glowing), here again (a new trip through the same place), and "Change who is playing" (the title). When this trip has opened a place, its clouds drift away first, on that big picture. With no tap the scene simply goes on resting.
6. **The treehouse** (after the stars, before the rest): one more piece goes up every trip. Player two picks and fixes it, player one paints it, and both light it. (The engine phase is still called `keepsake`.)

One trip is 24-27 spaces, 10-13 rolls, 6 stars, about 8-10 minutes with stops of 30-60 seconds each. Measured with scripted child-paced players on fresh saves, which never linger: 7.8 and 8.4 minutes from the first card to the goodnight, and about 20 seconds more on the title; stops 28-57 seconds, the breath 27, the treehouse about 24. At level 3 the same kind of player takes 10.2 minutes as a pair and 9.7 alone; at level 5 up to about 11 (decision 173).

**The menu.** A small pause button right of the lock (`ZONES.menu`) is on every screen of a trip. It pauses the game and offers: keep playing, start this trip again (asks once more), stop or change players (back to the title, where the trip waits), and the hold into the grown-up panel. A tap outside closes it.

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

- The board is a hillside: far away at the top, close at the bottom. Every road starts far away at the top left, crosses twice and comes home to the house at the bottom centre, between the two players; how it winds in between belongs to the place (3.11; the drawing above is the valley). The geometry (building a road, space positions along it, perspective scale, reserved zones) lives in `src/world/layout.ts`.
- Each player owns one end of the screen: a 112-unit button in their bottom corner. Player one sits left by default (swappable).
- The grown-up lock is a small icon at top centre, with the six-slot star rail just below it and a muted-speaker icon beside it when audio is unavailable.
- The convoy is one position. The leader stands on space `pos`, the follower one space behind. When the turn changes, the new leader leapfrogs the other on its first hop.

## 3. Architecture

```
src/
  boot.ts / main.ts       boot: guards, stage, clock, fonts (dev pages reuse boot), then startGame()
  core/                   CONTRACT. types, flags, rng, time (clock + Scope), dom, anim, input, stage, store,
                          creations (what players make: vocabulary, safe loading, merging; pure),
                          supplies (what is on the shelf at a level or after some trips; pure)
  world/layout.ts         CONTRACT. board geometry and reserved zones (pure)
  world/places.ts         CONTRACT. the five places: road, water, hill, landmark room, when each opens, which one glows (pure)
  state/index.ts          CONTRACT. settings, progress, curriculum patch, photos, session (persisted)
  ui/                     CONTRACT. shared look and motion: ui.css (caption, cushion, tile, glow), fx, demo hand, characterSvg
  content/                curriculum.json, voice-lines.json and voice/<lane>.json (all-lines.ts merges them), curriculum.ts (patching, pure), lines.ts (captions)
  engine/                 pure game logic: plan, reduce, adapt, resume, sitting  (unit tested)
  art/                    all SVG art: characters, board, arrival, sprites, icons, drawn pictures, keepsakes,
                          places/<id>.ts (one file per place, contract.ts and kit.ts beside them)
  audio/                  synth effects (recipes.ts, parts.ts, and lanes/<lane>.ts), limiter, music box, voice slots, iOS unlock
  activities/             CONTRACT: kit (shared framework), hands (turning, hammering, fitting, painting),
                          project (steps, done button), together (two jobs side by side). Also host (scene frame), registry, draw.ts (shared scene art),
                          defs/<id>.ts (one per activity), draw-<track>-a/b.ts (pure round planning + SVG for
                          the defs, kept apart so unit tests can import it without the audio module)
  hud/                    GO buttons, turn banner, star rail, lock, roll face, count pop, demo hand
  scenes/                 board (title + trip), arrival, rest, portrait overlay, ride picker, who-picker.ts, place-map.ts, trip-menu.ts, made/<lane>.ts
                          (things games leave on the lawn), yard.ts (what the
                          stops left behind, drawn from the saved pieces; pure)
  game/                   director: maps engine phases to scenes, animation and input; persistence
  panel/                  grown-up panel: index.ts (sheet and sections), edit.ts (pure curriculum edits and
                          warnings), photo.ts (photo badge from a picked file), panel.css
scripts/                  vo-check, vo-script, make-icons, vite-vo-manifest, activity-check (plays one activity in many ways)
tests/unit/               vitest: engine, adaptation, resume, layout, curriculum, demo hand, panel, keepsake,
                          and one file per activity's round planning (<id>.test.ts)
tests/e2e/                Playwright (WebKit, plus Chromium for multi-touch and offline): trip bots, layout
                          audit, mashing, resume, offline (section 3.7)
dev/                      lane harness pages (art sheet, creations sheet, single activity), the reference project
                          (reference.ts), a quiet dev server config (vite.lane.ts); dev only
```

### 3.1 Engine (pure, serialisable, unit tested)

`GameState`, `GameEvent`, `TripPlan`, `Phase` are defined in `src/core/types.ts`.

- `planTrip(input)` draws the whole trip up front from a seed: number of spaces (24-27), six star stops with owners and activities, and the full sequence of rolls. Because activities never change movement, the plan is simulated at planning time and re-drawn until it needs 10-13 rolls.
- `reduce(state, event)` is the only way state changes. An event that is not valid in the current phase returns the same state object, which is what makes mashing harmless.
- `adapt(skill, assisted)` steps a learning skill up after two unassisted completions in a row and down after two assisted ones, within 1-5. Delights and games done together grow by being played, one level a visit (`PLAYS_FOR_LEVEL`), or by finished trips (level 2, 3, 4, 5 after 2, 5, 9 and 14: `TRIPS_FOR_LEVEL`), whichever is further; a first visit opens at 3 at most (`FIRST_VISIT_MAX`). `effectiveLevel` gives the level of a visit, `makingLevel` that of the free-making steps inside a learning stop (`ctx.making`); a level set in the grown-up panel wins.
- `rollerAt(firstRoller, index, solo)` says whose roll it is: alternating for two, always the rider for one. `planTrip({ solo })` gives the rider all the rolls and stars, six different stops.
- `CHOOSE` sets `GameState.who`, `PLACE` sets `GameState.place`, and `UNCHOOSE` takes back the last of the two (from the belts to the map, from the map to the pictures); the last `BUCKLE` that is needed makes the trip ready; `START` is accepted from `title` and `rest`; `RESTART` puts the same plan back at its beginning; `CONTINUE { state }` puts a trip that was left back on the road.
- Trips saved before there were places and a sixth stop (five stars, 22-26 spaces, no `place`) load, stay in the valley and finish with their five stars.
- `resumeOrFresh(saved, now, windowMs?)` resumes the same turn, or starts fresh at the title after 30 minutes. A trip left through the menu uses `LEFT_WINDOW_MS` (24 hours). One-player saves from before the rider took every turn are handed over to the rider.
- `canStartTrip` / `recordTripFinished` implement trips-per-sitting and the 10 minute rest. Off by default (`tripsPerSitting: 0`); a grown-up can choose 1 to 4.
- Saved data has a version (`SAVE_VERSION` in `src/state/index.ts`). `migrate()` runs once per version: version 2 moves the old default limit of 2 to no limit and wakes a resting road.

Phase flow:

```
title -> announce -> awaitGo -> rolling -> awaitHop <-> hopping -> turnPass -> awaitGo ...
                                               hopping -> starAnnounce -> activity -> starAward -> turnPass
                                               hopping -> arriveGarage -> arriveStable -> arriveStars -> keepsake -> rest -> title | announce (play again)
any phase of a trip: RESTART -> announce, RESET -> title, and CONTINUE from the title back again
```

### 3.2 Director (`src/game`)

Holds the current `GameState`, persists it on every change, mirrors it to `<html data-phase data-turn data-pos data-stars data-scene>` and runs one `enterPhase` routine per phase. Each routine sets up what is on screen and which inputs are live, then dispatches the next event when its animation or input completes. Every phase can be entered cold, which is how resume works. It also owns the menu (`openMenu`, clock paused under the reason `menu`), leaving (`leaveTrip` saves the trip under `left`) and going on (`goOn`).

### 3.3 Activities (`src/activities`)

Every star opens an activity built on one shared kit:

- a caption of 6 words or fewer, an animated hand that demonstrates, an optional voice line;
- a little project of 3 to 6 steps (3.9), or two or three big choices;
- **no fail state**: a wrong tap wobbles and fades that choice; after two misses or about 8 seconds idle the teammate's character hints and the answer glows; after one more, the game demonstrates ("Let's do it together"); the star is always awarded;
- one small, slow celebration (2 seconds at most).

`kit.ts` exports the `ActivityDef` / `ActivityCtx` types, the building blocks (`choice`, `box`, `row`, `portrait`) and the interaction helpers (`chooseOne`, `tapEach`, `freePlay`, `pickAny`, `hopBy`), which carry the shared help rhythm (decision 59). `host.ts` draws the scene frame (backdrop, caption strip, the actor's and the helper's characters in the bottom corners), runs a def, celebrates and cleans up. `registry.ts` discovers `defs/*.ts` with `import.meta.glob`, so adding an activity is adding one file.

| id | track | kind | what happens |
| --- | --- | --- | --- |
| `fix-it-wheel` | p2 | learning, F C | the shop: change or mend a wheel, tighten it, fit a bar or new spokes for a visitor |
| `workbench` | p2 | learning, F C | build one of six things: saw, sand or screw, fit the pieces, hammer, paint, try it |
| `fix-truck` | p2 | learning, F | a wooden toy: fit the shapes, count the wheels on, hammer, drive it to a friend |
| `load-truck` | p2 | learning | load a counted cargo, strap it down, drive, unload |
| `color-garage` | p2 | learning | cars come home to the door of their colour; mix a paint for the last one |
| `find-name` | p2 | learning | find the plate with the name, build the name, bolt the plate on |
| `fix-it-panel` | p2 | delight, F | the shop: gears or an engine under a lid, a headlight, a dented bumper |
| `truck-shop` | p2 | delight, F | choose and fasten two parts for one's own truck, paint it, drive off |
| `dump-it` | p2 | delight | dig, drive, tip, pat a hill into shape, put things on top |
| `car-wash` | p2 | delight | scrub, foam, rinse and dry a dirty truck |
| `paint-mix` | p1 | learning, F C | guess and mix paints, find the missing one, dip something to wear |
| `sound-gems` | p1 | learning, N | first letters win gems; each goes where the player puts it on a cape, saddle or necklace |
| `crown-pattern` | p1 | learning, N C | finish two patterns, make one of one's own, choose the crown |
| `word-bridge` | p1 | learning | match or build words as planks, paint each plank, decorate the bridge, cross it |
| `royal-add-up` | p1 | learning | add up treats for two guests, decorate the cake, choose party shoes |
| `outfit-studio` | p1 | delight, F | dress the unicorn or a storybook friend: shape, colour, cloth, trim, show |
| `print-shop` | p1 | delight, F | stamps, inks, a repeating rule, roll out the cloth, make something of it |
| `rainbow` | p1 | delight | mix colours, paint the rainbow, find what lies at its end |
| `garland` | both | delight | the flag line: one side picks and hangs flags, the other hammers the pegs in, up it goes |
| `puppet-show` | both | delight | two puppets and a stage, then the show |
| `bake-house` | both | delight | one cake, baked and dressed from two ends, then a party table |
| `parade-float` | both | delight | one float, built and decorated from two ends, then the parade |
| `tractor-shop` | p2 | delight, farm | change the parts of a tractor, oil it, hitch its load, start it |
| `boat-yard` | p2 | delight, seaside | pull off old boards, nail and caulk, paint the hull, launch |
| `engine-room` | p2 | delight, city | pipes, gears and gauges bring a tram back to life |
| `snow-plough` | p2 | delight, snow | fit a blade, clear and grit the road, give back what lay under the snow |
| `digger-site` | p2 | delight, F | dig, fill in layers, roll flat, build a thing for the playground, try it |
| `track-builder` | p2 | farm, city | lay the line, hammer the pins, order the wagons, load, ride |
| `tailor` | p1 | delight, F | measure, choose cloth, cut, sew, press, trim: a garment a friend goes on wearing |
| `jewel-maker` | p1 | delight, seaside | find treasures, polish, string and wear them |
| `winter-wardrobe` | p1 | delight, snow | knit, fold and button warm clothes for a family |
| `room-maker` | p1 | delight | furnish a tower room for a friend: paper, cloth, lights (from level 4), little things, bedtime |
| `hair-salon` | p1 | delight, city | wash, style and colour, cheeks (from level 4), clips, a picture in a frame |
| `flower-studio` | p1 | delight, farm | plant, water and pick, arrange, wake the buds (from level 4), wrap, give |
| `breath` | both | both | both hold their buttons; a lantern swells and drifts up, twice |

F favourite, N near favourite, C also on cozy trips: plain fields at the top of each def (`favourite`, `cozy`, `hasWrong`, `places`), read by the planner and the test matrix.

Ride style decides the mix: **cozy** is delights plus the learning stops that are making first, **mixed** (default) gives each player one learning star and one delight, **school** is learning, but a special stop of the place may stand in for one. A player's stops are chosen together (`engine/plan.ts`): nothing twice, a favourite, then the ones played longest ago. A stop of the place comes at once to a child who has not met it; after that it takes its turn with the rest, and only the trip as a whole must hold one (`chooseOwn`). A stop left out for ten of a player's stops counts as a favourite (`OVERDUE_AFTER`). Nothing is ever played twice while there is another. The fifth star is a game done together (track `both`), the sixth always the breath.

The star's data passes like this: `star.ts` calls `runActivity({ ..., recentJobs, keep })`; the def returns `{ decor?, creations? }`; `host.ts` hands `creations` to `keep` the moment the def finishes (before the celebration), and the drawn jobs come back in the result to be remembered. `resume` and `saveDraft` carry a stop over a reload (3.9).

### 3.4 Art (`src/art`)

Pure functions returning SVG markup strings, exported from `src/art/index.ts`. Characters share one box (`viewBox="0 0 120 100"`, facing right, standing on y=92) and expose class hooks (`.rh-wheel`, `.rh-lights`, `.rh-mane`, `.rh-eyes-open`, ...) so behaviour can animate them with CSS state classes (`.is-lit`, `.is-asleep`, `.is-shimmer`, `.is-rolling`). Full-stage scenes use `STAGE_VIEWBOX`. Time of day is three stacked layers whose opacity changes (never a repaint of the big scene).

### 3.5 Audio (`src/audio`)

`audio.sfx(name)`, `audio.say(lineId)`, `audio.music`, `audio.unlock()`, `audio.available()`. One AudioContext, one master limiter, effects synthesized from oscillators and filtered noise. Voice clips are found at build time (`virtual:vo-manifest`) so missing clips are never requested.

### 3.6 Test hooks

- `<html data-phase data-turn data-pos data-stars data-scene data-who data-place data-solo data-resting data-menu>` reflects the engine on every change (`data-who` is the choice on the title: `p1`, `p2`, `both` or `none`; `data-place` is the place of the trip, or of the title's road, `none` while the map asks; `data-solo` is the rider or `none`; `data-menu` is there only while the menu is open; `data-resting` is `true` while the title shows the resting road).
- `window.__rh.getState()` returns the current `GameState`; `window.__rh.dispatch(event)` exists in development and with `?fast=1` or `?debug=1`.
- Buttons: `[data-tap="go"][data-player][data-side][data-state]`, `[data-tap="lock"]`, activity choices `[data-tap="choice"][data-correct]`, the activity root `[data-activity="<id>"]`.
- On the title: `[data-tap="who"][data-who]`, `[data-tap="place"][data-place]` (the proposed one has `rh-glow`), `[data-tap="cloud"]` (a place that is not open; a tap only makes the cloud sway), `who-back`, `map-back`. At the end: `play-on` (with `data-place`), `play-again`, `play-change`.
- Hands-on work, set by `hands.ts` and `project.ts` (never by hand in a def):

  | attribute | meaning for a bot |
  | --- | --- |
  | `data-tap="tool"` | tap again and again until `data-done="true"` |
  | `data-tap="part"` | tap once; `data-done="true"` once it is on its way |
  | `data-tap="region"` | tap to fill; `data-filled` goes from `false` to `true` and it stays tappable |
  | `data-tap="swatch"` | optional; `data-picked="true"` on the one in the hand |
  | `data-tap="done"` | ends open-ended making |
  | `data-tap="helper"` | the waiting player's character; never needed |
  | on `.act-root` | `data-step`, `data-steps`, `data-step-id`; `data-progress` goes up with every bit of work; `data-helps` |
- URL flags: `?seed=`, `?fast=1`, plus `?fresh=1`, `?day=weekday|weekend`, `?style=cozy|mixed|school`, `?safe=l,r,b` for the bots.

### 3.7 Tests

Unit tests (`tests/unit`, vitest, `npm test`) cover the pure code: the engine reducer, planner, adaptation, sitting and trip limits, resume, saved-state loading, layout geometry, curriculum and panel edits, keepsakes, voice lines and captions, the demo hand, a purity check (no DOM in pure modules) and one file per activity's round planning.

End-to-end tests (`tests/e2e`, Playwright) run the production build through `vite preview`. The config builds and serves it itself. Two projects: `webkit` (every spec not tagged `@chromium`; WebKit automation is single-touch, so the bot dispatches PointerEvents in the page) and `chromium-touch` (only `@chromium` specs: real multi-touch through CDP, and the network-off trip).

| Spec | What it covers |
| --- | --- |
| `coverage.spec.ts` | No browser. The trip matrix, as the pure planner predicts it, opens every activity and plays each chooser wrong-first somewhere; every matrix trip has a sound plan. |
| `trips.spec.ts` | Whole trips at `?fast=1` in cozy, mixed and school at 667x375, 844x390, 932x430 and 1920x1080, with random and deliberately wrong inputs; solo rides for each player, swapped sides, a weekend start. The cases take the five places in turn, and pick their own seeds so that together they open every def on disk: a new game needs no edit here. Each must reach the rest with six stars, no errors, and exactly the planned road and activities. |
| `layout.spec.ts` | Trips that between them open every activity and go through every place, at each size, and at 844x390 and 932x430 with simulated safe-area insets. Every new screen (menu, play again and "go on" included) is measured: targets >= 80 units, GO >= 104, gaps >= 18, grown-up controls >= 44 px, no text overflow, captions of six words or fewer, and with insets every target clear of them and 24 units above the bottom. Plus the portrait "turn me sideways" card. `RH_LAYOUT_SHOTS=1` saves a screenshot per screen. |
| `flow.spec.ts` | One player (each) and two, a change of mind on the map, play again, going on through all five places as they open, start again, leaving mid-project and going on after a reload, the menu in every phase, its three-second hold, mashing the menu, and the resting road: the migration, its words and waking it. |
| `mash.spec.ts` | WebKit: pointer storms in every phase while a trip plays; an in-page watcher checks turns go as planned, no roll is hopped past and the convoy only moves forward. The same on a one-player ride. Chromium (`@chromium`): ten real touches at once in every phase. |
| `resume.spec.ts` | Reloading at every kind of moment resumes the same turn and the trip completes; more than 30 minutes away starts fresh, less resumes; backgrounding pauses and coming back carries on. |
| `gestures.spec.ts` | Shaky, imprecise motions on real stops: circles both ways, a twist to and fro, a swipe, a scribble, holding, starting beside it; parts dropped short, flicked, taken away; rubbing half the surface. Chromium (`@chromium`): two real fingers twisting, a cancelled touch, a resting palm. |
| `projects.spec.ts` | Reloading after every step of every stop that keeps a draft comes back at that step, each half of the games done together too; damaged and foreign drafts start the stop again; half an hour away forgets it. |
| `creations.spec.ts` | What was made is worn on the title and in a stop, also after a reload; old and damaged saves open the title; the helper is harmless and absent on a solo ride. |
| `offline.spec.ts` | Online, a whole trip requests nothing from any other origin; the precache holds everything a trip loads (WebKit). Chromium (`@chromium`): the precached build plays a whole trip with the network off. |
| `pace.spec.ts` | Skipped unless `RH_PACE=1`. Plays trips at a small child's speed at real timing (minutes each) and reports how long each part takes. |

Helpers: `bot.ts` (the trip bot), `matrix.ts` (the trip matrix and the planner's prediction), `lifecycle.ts` (backgrounding, freezing, the invariant watcher, pointer storms).

How to run:

```
npm run typecheck && npm test && npm run vo:check
npx playwright test --trace off --workers 2             # everything, both projects (about 40 min on 4 shared cores)
npm run e2e:quick                                       # the @quick subset in WebKit
npx playwright test trips --trace off --project=webkit  # one spec
RH_PACE=1 npx playwright test pace --trace off          # the child-speed pace run
```

Settings: `RH_PORT` (preview port, default 4173; outside CI a server already on that port is reused, so pick a free one), `RH_OUTDIR` (build somewhere other than `dist/`), `RH_RESULTS` (results folder, default `test-results/e2e`; runs side by side need one each). Playwright's WebKit and Chromium must be installed (`npx playwright install webkit chromium`).

### 3.8 Creations: things that last

`Progress.creations` (types in `core/types.ts`, everything else in `core/creations.ts`) holds the wardrobe (outfit, up to six saved looks, the mane, crown and sticker last chosen), the truck build, and the pieces of the shared build at home. Everything is made of one thing, a `Piece`: a `style` (its shape), a `fabric` (colour, accent colour, pattern, texture) and a `trim`.

```ts
import { fabric, piece } from '../../core/creations';
const cape = piece('cape', fabric('blue', { pattern: 'stars', texture: 'velvet' }), { kind: 'lace', color: 'gold' });

return { creations: { outfit: { cape }, saveLook: true } };              // from a def's run()
return { creations: { truck: { wheels: piece('star', fabric('red')) } } };
return { creations: { home: [{ id: 'treehouse.roof', by: 'both', ...piece('round', fabric('green')) }] } };
ctx.keep({ truck: { flag } });                                            // or at once, in the middle
```

- Only the slots named in a patch change; `null` takes a piece off. Applying a patch twice is harmless. A home piece with the same `id` is replaced, so give each place one id.
- Styles per slot are `OUTFIT_STYLES` and `TRUCK_STYLES`. A new style needs an entry there and a drawing in `art/wear.ts` or `art/truck-parts.ts`. An unknown style in an old save falls back to the first. Home styles are free text (letters, digits, `.` and `-`): the lane that draws them must draw something sensible for one it does not know.
- `characterSvg(player)` wears the saved creations everywhere. In a fitting room pass `outfit` or `build` to draw what is being tried on; read the saved ones from `state.progress.creations`.
- `cloth((fill) => path(d, fill), fabric, { scale })` covers any shape; `fabricPaint` gives the bare fills; `swatchSvg`, `clothSampleSvg` and `dyeSvg` are button pictures; `garmentSvg(slot, piece)` and `truckPartSvg(slot, piece)` draw one thing alone; `trimAlong(points, trim)` edges anything; `mixDyes(a, b)` stirs two paints. See them all at `dev/creations.html`.
- A stripe in the body's own colour does not show. Offer colours that differ from `state.progress.creations.truck.body`.

### 3.9 Hands-on projects

`dev/reference.ts` is the example to copy: every mechanic once, in one project (`dev/activity.html?id=reference`).

```ts
await project(ctx, [
  { id: 'bolts', caption: 'tighten_bolts', icon: TOOL_PICTURES.spanner(), async run() {
      const bolts = [260, 370].map((x) => makeFastener(ctx, ctx.root, { x, y: 230, kind: 'bolt', dir: 'in', turns: 4 }));
      await workAll(ctx, bolts, { onDone: (b, k) => ctx.count(k, b.el) });   // counting inside the job
  } },
  { id: 'fit', caption: 'fit_parts', icon: wheel, async run() {
      await fitParts(ctx, [makePart(ctx.root, { rect: tray, to: place, markup: wheel })]);
  } },
  { id: 'paint', caption: 'your_way', icon: dyeSvg('red'), async run() {
      const making = openMaking(ctx, { ready: () => painter.full(), next: () => painter.next() });
      const painter = paintRegions(ctx, making.scope, making.touch, { swatches, regions });
      await making.finished;
  } },
]);
// then use it or show it off, and return { creations }
```

| helper | what a tap does | the finger way |
| --- | --- | --- |
| `makeFastener` (`screw`/`bolt`, `in`/`out`) | a third of a turn, one step in or out (3 by default) | any movement on or near it, or staying down; it always turns the right way |
| `makeNail` | the hammer swings, the nail sinks a step | the same |
| `makePump` | one push; `onAir(0..1)` inflates something | the same |
| `makeRub` (`sander`/`cloth`/`brush`) | rubs the nearest spot cleaner | the same; the tool goes with the finger, the last bit cleans itself |
| `fitParts` | the part goes to its place | drag or flick it: let go anywhere, it goes to its place |
| `paintRegions` | a swatch is picked up; a region fills | slide over the pale regions; carry a swatch towards one |

- **Any honest effort counts** (`gesture.ts`, pure). `workAll` follows every finger that lands on a thing or within 60 units of one (the nearest, never past another control): the touch is one step, then each `stride` units of travel in any direction is another, and a finger lying still makes one every 640 ms. Two fingers add up. Steps on one thing stay 130 ms apart, and at most two are saved up, so mashing cannot rush a stop. A `Handy` of your own gets all this for nothing; it may add `stride`, `show(progress)` (move the picture along with fractions), `drag(at)` (the tool follows the finger), `tail` (last steps that do themselves) and `way` (what the hand demonstrates after the tap).
- `carrySwatch` gives a swatch of your own the tap and the carrying over; `meant` says which of several things a finger near them means.
- Anything else that follows a finger uses `onFingers` or `onDrag` (`core/input.ts`), which end every finger exactly once, also when the phone takes it away or forgets to say so. A finger that is lost must leave things as a lifted one would.
- The first four are worked with `workAll(ctx, things)`: any order, one tool that moves along, done when all are done. `fitParts` and `workAll` leave their buttons where they are; the def removes them or appends them to its picture.
- A fastener's button is `size` units (88), its hole sits 0.16 x size below its middle, and a spanner sweeps 0.9 x size around it. A nail's wood surface sits 0.28 x size below its middle. A raised driver reaches 1.15 x size above `y` and a raised hammer 1.05 x size, and the caption ends at 112: keep `y` at 214 or more for a screw and 206 or more for a nail.
- The strip of step pictures sits above the actor's portrait (`y` 146..238 there): keep it clear, or pass `strip`. The done button is 104 units, at the bottom of PLAY on the actor's side; `doneAt` moves it. Regions and swatches must stay 18 clear of it.
- Help is built in and escalates in every helper. After nobody has answered for a whole step, the next ones come sooner, so a stop left alone still finishes.
- `ctx.draw(['a', 'b', 'c'])` picks this visit's job by the seed, avoiding the last few across trips. Give each draw in one activity ids of its own.
- `ctx.onHelp((m) => m.send(TOOL_PICTURES.bolt()))` says what the waiting player's tap does, and a step's own `help` replaces it for that step. It takes turns with the light (or sparkles) and a little tune, and every tap hangs a flag on the bunting (`helping.ts`). Without it the truck shines its lights on the work and the unicorn sends sparkles there. `ctx.focus(el)` says where the work is; the hands-on helpers do it themselves. Never let help finish a step or point at the right answer of a question.
- `stepAside(ctx)` hides the corner portrait while the player's own character is on the stage. The answer brings it back.
- Leave the result on the stage: not calling the answer of `stepAside` back is fine, the cheer waits.
- `project(ctx, steps, { draft: { save, load } })` lets a stop go on after a reload. `save` gives plain data after every step; `load(data, done)` must check it, draw the scene as it was after `done` steps, and answer false when it cannot. The steps must come out the same from the same seed.
- `freeSpot` (`place-free.ts`) puts a thing exactly where it was touched, or as near as there is room.
- Call `progressed(ctx)` for real work that does not go through these helpers.

What was made stands about again: four things on the board, seven at home, chosen by `lawnThings` (the newest of each game, both players represented, older ones taking turns by trip). At home a tap on one makes it hop while the house rests (`[data-tap="show"]`).

Home pieces and who draws them again (`scenes/yard.ts`, `scenes/made/`): `bench.<thing>`, `hill` and `hill.1-3`, `toy`, `bridge.1-3` and `bridge.top`, and `treehouse.<place>` (`core/treehouse.ts`).

### 3.10 Working in parallel

**Adding a game is adding files.** Everything below is found by itself (`import.meta.glob`); nothing shared needs an edit. A dev server has to be restarted to see a new file in one of these folders.

| what | file | what it holds |
| --- | --- | --- |
| the game | `src/activities/defs/<id>.ts` | the default-exported `ActivityDef`, with `places` when it belongs to some |
| its rounds and drawings | `src/activities/draw-<id>.ts` | pure functions, so unit tests can import them |
| its looks, if any | `src/activities/<id>.css` | imported by the def |
| its lines | `src/content/voice/<id>.json` | `[{ id, text, when }]`: 6 words or fewer, ids starting `act_<id>`, unique over all files |
| its sounds, if any | `src/audio/lanes/<id>.ts` | `export const sfx`, played as `audio.sfx('<id>.<name>')`; build from `../parts` |
| what stands on the lawn after it | `src/scenes/made/<id>.ts` | `export const made: Made[]` (`made/contract.ts`) |
| its own shelves | beside the game, or `src/activities/shelf-<lane>.ts` | `shelf(name, items)` (3.12) |
| its tests | `tests/unit/<id>.test.ts` | the rounds at every level |

`garland` is a complete example of every row but the CSS and the sounds; `src/audio/lanes/places.ts` shows the sounds.

**Shared lists are only ever added to**, one whole line at the end, and only when a game cannot do without: `PATTERNS`, `TEXTURES`, `TRIMS`, `OUTFIT_STYLES` and `TRUCK_STYLES` (`core/creations.ts`, with the type in `core/types.ts` and the drawing in `art/`), and the shared shelves in `core/supplies.ts`. A new entry never comes first (the first is what an unknown saved value falls back to) and never changes what is there. Give it a `level` and `trips` on its shelf; the unit test asks that every pattern, texture, trim and colour is on one. Home pieces need no entry anywhere: `id`, `style` and `fabric` are free, and `made/<id>.ts` draws them.

A lane owns its own files and nobody else's. Read a shared file again just before adding to it. `npm run vo:script` rewrites `VOICE_LINES.md` from all the files: run it only when nobody else is editing. There is room for 420 lines. Every lane checks its game with:

```
RH_PORT=<yours> npx vite --config dev/vite.lane.ts --bypass-lock
node scripts/activity-check.mjs --port <yours> --id <activity> --level 1,3,5 --shots <scratch folder>
node scripts/activity-check.mjs --port <yours> --id <activity> --slow --modes tap     # the feel, at real speed
```

It plays the activity by tapping, by tapping any right thing instead of the first, untouched, by mashing, by dragging, across a pause, with a busy helper, solo, with sides swapped and (done together) with one side left alone, and checks sizes and gaps throughout. `--id all` plays every def on disk. By hand: `dev/activity.html?id=<activity>&seed=&level=1..5&trips=&solo=p1|p2&swap=1&fast=1`.

### 3.11 Places

Five places: `valley`, `farm`, `seaside`, `snow`, `city` (`PlaceId`). The same in every one: the start building's spot, the house and its yard, the GO buttons, the HUD, and where the road begins and ends.

- `src/world/places.ts` (pure) has what the game needs to know: `road`, `water` (at least 100 x 40, a bridge can stand over it), `hill`, `landmark` (room kept free), `lineId`, `opensAfter`. Roads are made with `makeRoad((pen) => pen.along(x).ease(dy, w).bend(y)...)`; `tests/unit/places.test.ts` holds every road to the zones, the gaps between rows and even spaces.
- `src/art/places/<id>.ts` has what it looks like: `export const art: PlaceArt` (`contract.ts`): sky, ground, water, the tones of the road, props, the start building, the landmark, and the picture on the map (180 x 120). `kit.ts` has trees, shrubs, terraces and small hills. `tests/unit/place-art.test.ts` holds every prop to the road and the zones. Day, golden hour and dusk are washes that `art/board.ts` lays over any place; a place may bring its own (`wash`), and draws what shines at dusk in the `lights` mode of its start and landmark; a prop may bring its own lights (`Prop.lights`). Optional: `life` (at most two small sprites that turn, rock or glide over the still board; they slow to 40% near home and stop with reduced motion), `lawn` (its colours) and `onHouse` (snow on the roofs). Required: `home` (`HomeArt`), what lies behind, on and in front of the same house in the arrival scene.
- See one at `dev/board.html?place=farm`, the pictures at `dev/art.html?place=farm`, the map at `dev/map.html`, the arrival at `dev/scenes.html?step=rest&hud=0&tree=12&made=1&place=farm`; `made=1` puts things on the lawn, here and on the board.
- **Opening.** Valley, farm and seaside are open from the first day, snow after one finished trip and the city after two (`opensAfter`; trips finished before there were places count). A place that is not open is a soft cloud on the map: no lock, no number. `justOpened` tells the end of a trip which clouds to blow away.
- **Which one glows.** `proposePlace(visited, trips)`: open and never seen (the one that opened last first), else the one left out longest. `Progress.places` keeps the order of visits.
- **Special stops.** A def with `places: ['farm']` is met on the farm and nowhere else; without `places` it is met everywhere. Every trip holds at least one, and a child who has not met the place's own stop gets it at once (3.3).

### 3.12 Growing

Every game grows over five quiet levels. Nothing on the screen says so.

- `ctx.level` is 1..5. Level 1 is small and understood at a glance; each level adds something a child can see or hold: one more part, a new tool, a richer job. Never less help, never a longer way to do the same thing: at every level 3 to 6 steps and about a minute.
- **Shelves** (`core/supplies.ts`) say what is there: `shelf('tool', [{ id: 'wrench' }, { id: 'pump', level: 2 }, { id: 'drill', level: 4, trips: 6 }])`. A thing is in reach from its level of this game, or after that many finished trips, whichever comes first; with neither it was always there. `ctx.supplies(TOOLS)` gives the ids in shelf order, and jobs work the same way: `ctx.draw(ctx.supplies(JOBS))`. The shared ones are `COLOURS`, `PATTERNS_SHELF`, `TEXTURES_SHELF` and `TRIMS_SHELF`.
- **Something new.** `ctx.somethingNew(TOOLS, 'pump', element)` when a thing comes on stage: the first time ever it gets a small sparkle and is remembered (`Progress.seen`). Safe to call every time. Never announce what is still to come.

```ts
const PARTS: Record<Level, number> = { 1: 2, 2: 3, 3: 3, 4: 4, 5: 5 };
const JOBS = shelf('hay', [{ id: 'cart' }, { id: 'barn' }, { id: 'loft', level: 3, trips: 4 }]);
const job = ctx.draw(ctx.supplies(JOBS));
```

### 3.13 Games done together

A def with `track: 'both'` is the fifth stop of a trip. `sideBySide(ctx, { p1, p2 })` (`activities/together.ts`) runs its middle; `defs/garland.ts` is the example.

- Two jobs, one at each child's end, on one thing they share. **Both can be worked at the same moment, and neither ever waits for the other.** If one child does nothing, that job gets done by the usual help while the other plays on.
- **Never a race.** Nothing shows who was first. Whoever is done can tap their character, which sends sparkles to the other side.
- Each job is `{ lineId, set(side, area) { draw; return () => work } }`. `side` is a whole ctx of its own: pass it, not `ctx`, to `workAll`, `fitParts`, `paintRegions` and the rest, and draw into `side.root`. Positions are field units, inside `area.above` (328 x 144, over the portrait) or `area.beside` (212 x 246). Which side is left follows the grown-up's setting, so use the areas and never fixed x values.
- Make every `draw` and `rng` call in `set`, or before, not in the work: two children working at once must not change what the seed gives.
- Do not use `project`, `openMaking` or a done button inside a side; a side ends when its work is done.
- A side of several steps returns `{ stages, draft }` instead (`SideStages`): each stage has its picture in a small strip over that half and a `restore` that draws it done, so a half comes back where it was after a reload.
- The halves stand in a room (`draw-workshop.ts`: kitchen, theatre, garage) with one end in each child's colour.
- Afterwards `await halves.clear()`, put the halves together in `ctx.root` and show it off, both characters watching. Two or three steps after that may be done by either child.
- **One player** does both jobs, their own end first, then the other, each under its `lineId`. Nothing extra to write.

## 4. Order of work

1. **Foundation**: scaffold, contracts in `src/core`, `src/world/layout.ts`, `src/state`, content files, this plan.
2. **Vertical slice**: engine with unit tests; audio and voice slots; art direction and the art library; the shell (title, buckle up, full turn loop, arrival); the activity kit with one learning and one delight activity per track, plus the breath. Run it in WebKit at 844x390, screenshot every screen, and review critically before going wider.
3. **Going wider**: the remaining activities; the grown-up panel and curriculum editing; ride picker; photo badges; PWA layer, icons and deploy workflow; keepsakes last.
4. **Breaking it**: Playwright (WebKit) bots that play complete trips in all three ride styles at 667x375, 844x390, 932x430 and 1920x1080 with random and deliberately wrong inputs, a multi-touch mashing run and a solo ride; automated checks for target sizes, overflow and safe areas; a mute audit from screenshots; an offline check.
5. **Depth**: saved creations, wearable art, the hands-on kit and the helper role first (3.8-3.10); then the lanes, side by side, each turning activities into projects or adding new ones: player one track's dressing and making, player two track's fixing and building, the learning stops of both tracks, the shared build at home, and the trip around them; then one pass over the whole trip.
6. **Polish and ship**: review final screenshots, fix anything cramped or unfinished, write the README, deploy to GitHub Pages.

7. **More places**: the foundation of 3.10-3.13 first, then the lanes side by side: the drawings of the places, each track's new games, the games done together, and the older games grown to five levels.

If something has to be cut: photo badges first, then activities beyond two per pool.

## 5. The site: two games, one folder

```
/road-home/                    the islands: index.html, assets/, icons/isles-*.png, manifest.webmanifest
/road-home/sw.js               one service worker for everything below
/road-home/classic/            the first game, without a worker or manifest of its own
```

| File | What it does |
|---|---|
| `scripts/release-build.mjs` | `npm run release:build`: type checks, builds both into `site/` (or `--out DIR`), lists every file with its hash in the worker, then checks that the pages point only to files that are there |
| `lab/island/vite.config.ts` | `--mode site`: files instead of one page, `public/`, Home Screen tags, `<meta name="classic">`, registers the worker. Without the mode the build is the single page for the private preview: no manifest, no worker, nothing from `public/` |
| `scripts/release/classic.config.ts` | the first game with base `/road-home/classic/`; its own worker is left out, and `<meta name="islands">` makes its grown-up panel show the way back |
| `scripts/release/sw.js` | the worker, before the list of files is filled in |
| `scripts/release/serve.mjs` | serves a folder as GitHub Pages does |
| `scripts/release/upgrade-check.mjs` | `npm run release:test -- <old site> <new site> [chromium\|webkit] [upgrade\|later]`: the release in a real browser, with real touches |
| `scripts/release/icons.mjs` | the icons, taken from the game |

**The upgrade of an installed phone.** The first game registered `/road-home/sw.js` and shows itself from that worker's cache.

1. The app is opened: still the first game, from its cache. In the background the phone asks for `sw.js` again and finds another one.
2. The new worker loads every file past the browser's own cache and checks each hash. If one is missing or wrong it gives up, and the phone keeps the version before.
3. It takes over at once, deletes the old game's cache (only the one with exactly this scope: other sites of the same address have caches too) and moves the open page on to the islands.
4. `localStorage` is never touched. The first game finds its keys again under `classic/`, because the origin is the same.

Later releases load only files whose hash changed, and never disturb an open page: the new version is there at the next start. Neither game loads parts of itself later on, so an open page has all it needs when the cache goes. **Keep it that way**, or keep the cache of the version before.

**The way back** is the old site at the same address: its worker takes over in the same manner, and the saves of both games stay.

**Known limits.** A phone shows the old game for the first seconds of the first start with a connection. iPhones keep the old picture of the icon. Without a connection an installed phone stays on the version it has. Unknown addresses lead to the game they lie under.

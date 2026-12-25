# Road Home: working rules

Road Home is a calm, cooperative board game for two small players sharing one phone held sideways. Lina rides a unicorn (player one track: letters, words, sums). Jojo drives a truck (player two track: colours, shapes, counting, his printed name). They travel as one convoy along a winding road to their house, through one of five places chosen on a picture map (valley, farm, seaside, snow, city), taking turns to roll and hop, stopping at six stars for little projects: four of their own, one done together, then a shared breath. They always arrive, together, and may go on to another place. Nobody can lose and there is no score.

The game has one job: **a calm ten minutes that two tired children can share without fighting.** They clash when bored or competing and get along when each has their own job inside one shared goal. Every choice serves that. One player may also ride alone: then the whole trip is theirs and the friend comes along as company (never a robot that takes turns). Read `PLAN.md` for the architecture and `DECISIONS.md` for calls already made (add to it when you make a new one).

## Feel (never break these)

- Calm is the brief. Animations run 300-600 ms with ease-in-out. Nothing flashes, shakes or counts down.
- No timers, scores, lives, streaks, levels shown to children, red Xs or failure sounds. No fail states: a wrong tap makes that choice wobble and fade; help escalates (the answer glows, then the game demonstrates); the star is always awarded.
- No competition: one shared convoy position, never two tokens to compare, never compare the players.
- The trip winds down: bright afternoon, golden hour, warm dusk with lit windows at home. Motion slows with it.
- Look: flat pastel shapes, chunky and rounded, soft shadows, **no hard black outlines**. Friendly vehicles and animals with big simple eyes. World and characters are original art drawn in SVG. Emoji only for the small picture cards inside activities, and only when unambiguous; a picture a child would name with a different word is worse than no picture.
- No insects or spiders anywhere, backgrounds included. No storms, no scary faces, no blaring sirens (the fire truck's light may turn; its sound is a soft two-note chime).
- Praise effort and teamwork, briefly ("You kept trying." "Good teamwork."). Never "smart".
- Children see very little text. Captions are 6 words or fewer. All text uses the self-hosted Andika font (single-storey a and g). Learning text (letters, words, planks, gems) is lowercase by default; captions are short sentences in sentence case (DECISIONS 82). Text colour is the soft `--ink`, never pure black.
- Everything is original (or CC0 with the licence noted). No existing characters, brands, logos or licensed music.

## Depth (what a stop is)

- **A stop is a little project**: a beginning, middle and end, 3 to 6 satisfying steps, about 30 to 60 seconds at a child's pace, ending with the result being used or shown off. A whole trip is about 8 to 10 minutes, up to about 11 when the projects have grown.
- **Toys, not quizzes.** The fun is in the direct feel of the thing. Learning sits inside the job (count the bolts, match the shape, mix the paint), never in front of it. Making is open-ended: nobody judges the result.
- **Things last.** What a child makes is saved at once, kept across trips, and seen again on the board, in the stops, on the title and at home (`Creations`, PLAN 3.8).
- **Everything grows, quietly.** Every game has five levels (`ctx.level`, and `ctx.making` for the free-making steps of a learning stop): more parts, tools, cloths and steps, never less help and never a sign of a level on the screen. What is not here yet is never shown as locked; a place that is not open is a soft cloud.
- **Places have their own stops.** A def with `places` is met only there; everything else is met everywhere (PLAN 3.11).
- **Done together is never a race.** Both halves can be worked at once, neither waits, and nothing shows who was first (PLAN 3.13).
- **The result stays on the stage for the praise.** A stop that keeps nothing for later still ends with what was made in sight.
- **A project that takes several steps keeps a draft** (`project(..., { draft })`), so a phone call loses nothing.
- **Every trip differs.** Each activity draws its job, parts, colours and layout with `ctx.draw` and `ctx.rng`, and does not repeat the last ones.
- **The waiting child has a small job.** Tapping their own character in the corner helps in a visible, harmless way. It never finishes the owner's step, takes a turn or changes the owner's choices, and there is no helper button on a solo ride.
- Original work only: never recreate the screens, characters, names or levels of an existing app.

## Sound

- **Nothing depends on sound.** Every instruction is a caption plus an animated demonstration, and every audio cue has a visible twin. The game must be fully playable on mute.
- Effects are synthesized in code: soft, short, mid-to-high pitched, through a limiter. Nothing sudden or loud. A low rumble is never the only signal.
- Music is off by default; when on it is a slow music-box loop that drops to silence under voice.
- Voice is slots, not speech: lines live in `src/content/voice-lines.json` (`{id, text, when}`, 8 words or fewer). `public/audio/vo/<id>.mp3` plays when it exists and is skipped silently when it does not. No text-to-speech. The same `text` is the on-screen caption.

## Platform

- iPhone Safari 16+, **landscape only**, installed to the Home Screen as a PWA. 667x375 up to 932x430 CSS px, scaling cleanly to 1920x1080. Portrait shows a "turn me sideways" picture.
- Layout uses design units: the play field is 694 x 390 units, always fully visible and centred; **1rem = 10 units** (`U(n)` in `src/core/dom.ts`). All controls live inside the field; wider screens show scenery bleed only, which keeps controls clear of the notch. Keep controls at least 24 units above the bottom edge (home-indicator strip; see `--safe-b`).
- Touch: Pointer Events, true multi-touch, act on pointer down (`onTap`). Real sizes: targets >= 72 px, GO buttons >= 96 px, >= 16 px apart. The smallest screen scales units by 0.96, so in design units use **targets >= 80, GO >= 104, gaps >= 18**. The grown-up panel, the lock and the menu button are the only exceptions (>= 44 px).
- **A tap always works**, for every step. Dragging or turning with a finger may be offered as a second way to do the same thing: never required, never punished, and any honest movement counts (DECISIONS 130 on): a part let go anywhere goes to its place, and only a wrong choice glides back. No double tap, and no long press is ever required: the shared breath and the grown-up lock are the only steps that need a hold (holding a screw also turns it, as an extra).
- **Never stuck, never lost.** The menu button is on every screen of a trip. One stray tap loses nothing: leaving keeps the trip, and starting again asks once more. After the rest, "play again" is offered calmly and never presses itself. A trip limit is off unless a grown-up sets one, and a resting road says how to wake it.
- Mashing, resting palms and ten fingers at once must never break state or skip a turn: every input becomes an engine event, and invalid events are ignored.
- Zoom, text selection, callouts, pull-to-refresh and rubber-banding are disabled (`installGuards`).
- Fully offline: everything is precached, fonts and audio included. **No network calls at runtime**, no analytics, no external fonts or CDNs, no links out, no ads.
- State is saved continuously. The same turn resumes after backgrounding; after 30 minutes away the game starts fresh at the title.
- Honour `prefers-reduced-motion` and the grown-up setting (`motion.reduced`).
- Performance: hold 60 fps on an iPhone 12. Animate **only `transform` and `opacity`**. Big SVG backgrounds are static; anything that moves is its own sprite element. No SVG filters or masks; gradients need unique ids (`uid()`).
- Stack: Vite + TypeScript, DOM + SVG, CSS transforms, minimal dependencies. `?seed=` gives a deterministic trip; `?fast=1` shortens animations and idle timers for tests.

## Privacy (the repository is public)

- The only personal details allowed anywhere (code, docs, commit messages, voice script, test names) are the first names **Lina** and **Jojo**. No surname, school, town, birthday, age, grade, photo, or anything about either child beyond what the game displays.
- Write docs in terms of "player one track" and "player two track".
- Photo badges are stored only on the device. Never commit photos.
- Never commit the original build prompt.

## Code conventions

- TypeScript strict. No frameworks. Pure logic (`src/engine`, `src/world/layout.ts`, `src/content/*.ts`) has no DOM access and is unit tested.
- All timing goes through `src/core/time.ts`: use a `Scope` (`scope.wait`, `scope.idle`, `scope.after`, `scope.listen`) so scenes clean up after themselves and `?fast=1` and pausing work. Never use bare `setTimeout`, and never wait on `transitionend` / `animationend` for logic.
- One-shot motion uses `animate()` from `src/core/anim.ts`; looping decoration uses CSS classes. Check `motion.reduced`.
- All randomness goes through `Rng` (`src/core/rng.ts`). Never `Math.random()` in game code.
- Sound goes through `src/audio` (`audio.sfx`, `audio.say`). Text shown to children comes from `voice-lines.json` via `line(id)` so captions and clips cannot drift apart.
- Shared look and motion live in `src/ui`: `ui.css` (`rh-caption`, `rh-cushion`, `rh-tile`, `rh-card`, `rh-glow`, `is-hint`, `is-wrong`), `fx.ts` (`wobble`, `press`, `popIn`, `popOut`, `bounce`), `hand.ts` (the demo hand) and `character.ts` (`characterSvg(player)`). Use them instead of inventing new ones.
- Every tappable element is a `<button data-tap="...">`; activity choices also carry `data-correct="true|false"` so the test bots can play right and wrong on purpose. Hands-on work uses the kinds `tool`, `part`, `region`, `swatch` and `done` (PLAN 3.6), so the bots need no special case per activity.
- Each module imports its own CSS file. Do not edit another lane's files; shared contracts are `src/core/*`, `src/world/layout.ts`, `src/state/index.ts`, `src/ui/*`, `src/art/index.ts`, `src/audio/index.ts`, `src/activities/kit.ts`, `src/activities/hands.ts`, `src/activities/project.ts`, `src/core/creations.ts`.
- Checks: `npm run typecheck`, `npm test` (unit), `npm run e2e` (Playwright, WebKit), `npm run vo:check`.

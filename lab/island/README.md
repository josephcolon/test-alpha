# Road Home Island (demo)

A separate experiment: Road Home as a small 3D island. Nothing here is used by the live game, and nothing outside this folder knows about it (the root typecheck, tests and build only look at their own folders). It has its own `package.json`; run `npm install` here.

| Command | What it does |
|---|---|
| `npm run dev` | dev server on port 6011 |
| `npm run build` | typecheck, then one self-contained `dist/index.html` |
| `npm run preview` | serves the build on port 6011 |
| `npm run unit` | sand, water, paths, floating (no browser) |
| `node tests/toys.mjs [webkit]`, `node tests/mash.mjs [webkit]` | plays every toy; four minutes of ten-finger mashing, three times |
| `npm run smoke` / `node tests/smoke.mjs webkit` | plays the build with real touches (`PORT=` to use another port) |
| `node tests/reach.mjs [webkit]` | a held finger gets everywhere: over the bridge from all sides, 72 drives across the island |
| `node tests/play.mjs truck\|unicorn\|two` | live, real time, real touches from the title over the bridge and home; nobody is placed |
| `node tests/frame.mjs` | strict sandbox, budgets at 13 places by day and at dusk (two players far apart too), step time (uses port 6012) |
| `node tests/story.mjs [webkit]` | title to lanterns with taps only, one and two players, in a sandboxed frame with a strict policy and no storage (port 6013, `STORY_PORT=`) |
| `node tests/shot.mjs <dir> <query> '<steps>'` | pictures; steps are `[{"name":"a","js":"I.start(2);I.step(3)"}]` with `I = __island`, `is = I.island` |

## Rules for everybody

- Edit only files you own (table below). Need something from the core? Say so; do not patch it from outside.
- No network, no `Math.random` (use `is.rng`), no `setTimeout` (use `is.tasks`), no storage except `is.save`.
- Nothing is allocated in `update` or `draw`: keep scratch objects at module level.
- Everything answers a touch at once, with movement **and** a sound; it must be clear on mute.
- **Nobody is ever stuck.** Nothing may block a road until a job is done, and a held finger always gets on (`around()` in `character.ts` finds the way). Test with fingers held in real time, not only by placing heroes.
- No timers, scores, failure, insects, storms, scary things. No names of people.
- Budgets, whole picture with shadows: at most 100 draw calls and about 150k triangles. Now 46 to 94 calls and 65k to 154k triangles; the most is two heroes far apart at dusk, so **anything you add near the square needs something else trimmed**. Small things get a stand-in for their shadow (`props.stand`, `shadeMesh`, `Builder.crate`), and grass, flowers and far sand thin out as the camera rises (`draw()` in `main.ts`).

## Who owns what

| Owner | Files | Now |
|---|---|---|
| core | everything not listed here | done |
| build | `src/toys/dig.ts`, `src/toys/bridge.ts`, new files in `src/toys/build/` | built. dig: shovel, duck pond, castles, see-saw. bridge: always open, boards hop up ahead of you, bolts are a treat; boats |
| paint | `src/toys/paint.ts`, `src/toys/dress.ts`, new files in `src/toys/paint/` | built. paint: dye puddles, mixing, brush, seeds. dress: hats and capes, in `src/toys/dress/` |
| life | `src/life/residents.ts`, `src/life/ending.ts`, new files in `src/life/` (not `wishes.ts`) | built. Friends with wishes (`friends.ts`), the evening and its lanterns |

Keep the exported names (`installDig`, `installBridge`, `installPaint`, `installDress`, `installResidents`, `installEnding`): `main.ts` calls them in the order bridge, dig, paint, dress, residents, ending. A toy that throws while installing is skipped and listed in `__island.broken`.

## The shape of a toy

```ts
import type { InstallToy } from '../island.ts';
export const installDig: InstallToy = (is) => {
  // build models, register things and verbs, read is.save
  return { id: 'dig', update(dt) {}, draw() {}, state: () => ({}) };
};
```

`is` is the `Island` in `src/island.ts`. `update` runs every step, `draw` once a picture, `state()` shows up as `__island.toys.dig` for tests.

## World

- x runs east, z runs south (towards the camera), y up, sea level 0. The world is 96 x 72: x -48..48, z -36..36. A hero is about 2.5 long.
- `PLACES` in `world/land.ts`: start, square, hill, beach, bridgeWest, bridgeEast, lighthouse, isle, pierLand, pierEnd.
- Heading 0 faces the camera (+z), `Math.PI / 2` faces east.

`is.ground`
- `height(x, z, y?)` floor including decks (pass your own y so a deck overhead does not count), `land(x, z)` without decks, `depth(x, z)` still water depth, `surface(x, z)` grass, sand, path or wood, `open(x, z, y, r)` may a hero stand here, `nearestOpen(x, z, r, out)`.
- `addDeck({ id, ax, az, bx, bz, ya, yb, half, on })` a floor from a to b. Set `deck.on` at any time. The bridge deck has id `bridge` and belongs to `bridge.ts`; the pier is always there.
- `addCollider({ id, x, z, r, top?, onBump? })` round obstacle; `onBump(who, dx, dz, force)`. After moving one or changing `on`, call `collidersChanged()`.

`is.sand` covers x -20..8, z 6..24
- `dig(x, z, radius, depth)` and `pour(x, z, radius, volume)` return the volume moved; `pile(x, z, radius, height)`; `diggable(x, z)`; `sample(is.sand.h, x, z)` height, `sample(is.sand.w, x, z)` water.
- Slopes settle to something the heroes can drive over; water runs in from the sea by itself; holes are never too deep to wade. Always emit `sand` afterwards: that is also what saves it.

`is.physics.water(x, z)` is the moving surface, the same wave the shader draws plus rings. `is.ripples.poke(x, z, amount, radius)` makes rings (amounts of 0.02 to 0.2).

`is.scenery`: `houses[0..2]`, `lighthouse`, `boats[].paint`, `decor.mill` (the windmill on the hill, grey at first; its sails turn once it is awake), `decor.parasols[0..1]`, `flowers`, `trees`, `beam.lit`. The first house starts awake; the others, the lighthouse, two boats and most flower meadows start grey.

## Heroes

`is.heroes.truck`, `is.heroes.unicorn` (`Character`)
- Read `pos`, `heading`, `fx`/`fz` (forward), `speed`, `depth`, `surface`, `air`, `busy`, `idle`; `ahead(distance, out)`.
- `goTo(x, z, { stop, then })` finds its way; `then` also runs when only a nearer spot could be reached. `halt()`, `face(x, z, dt)`, `hop()`, `cheer()`, `jolt(pitch, roll, down)`.
- `hold()` locks steering while an action plays; **always** pair it with `release()`.
- Moving parts, `hero.part`: truck `bed`, `scoop`, `load`, `cab`, `eyes`, `wheelFL/FR/BL/BR` (`bed.rotation.x` 0 to -0.95 tips backwards; `scoop.rotation.x` 0.55 down to -1.8 up; `load` is the sand heap, hidden at first); unicorn `torso`, `head`, `tail`, `eyes`, `legFL/FR/BL/BR` (head, tail and legs are animated by the core every step).
- Anchors for things you attach, `hero.slot`: both `hat` and `back`; truck `bed`, `scoop`, `flag`; unicorn `neck`, `horn`.
- Never write `pos` yourself except through `put(x, z, heading)`.

`is.party`: `count`, `lead`, `steered(who)`, `fetch(hero)` (the bubble). The core does tether, following and swapping.

## Doing things

One big button per child, plus taps on the thing itself.

```ts
is.interact.add({ id: 'crate', x, y, z, size: 0.8, reach: 2.6,
  acts: { truck: { icon: 'plank', can: () => !full, run: (who) => {} }, unicorn: { icon: 'brush', run() {} } } });
is.interact.addVerb({ id: 'scoop', who: 'truck', icon: 'scoop', rank: 1, can: () => true, run() {} });
```

- A **thing** has a place (change `x`, `y`, `z` or `on` whenever you like). `size` is for tapping, `reach` is how near a hero must be, `rank` (default 1) beats distance. A tap walks there and runs it. `reach` must be larger than any collider at the same spot plus about 1.
- A **verb** goes with a hero anywhere its `can` allows. Give it rank 1 or less so things win when near.
- `icon` may be a function. Optional `held(who, dt)` while the button is down and `end(who)`.
- `can` is called every step: keep it cheap.
- `is.input.startWork(who, (amount, kind) => {})` turns every gesture of that child (tap, swipe, twist, hold) into work until you call the function it returns. An amount of 1 is about three taps, one good swipe or a second of holding. Pair it with `hero.hold()`, and end it by itself if the child does nothing for some seconds, so nobody is stuck.

## Loose things

```ts
is.props.define('plank', model, { r: 0.5, shape: 'barrel', mass: 1.2, sink: 0.4 }, 12);
const b = is.props.spawn('plank', { id: 'plank0', x, z, tint: 0xffffff });
```

Shapes: `ball`, `barrel` (long along x), `wobble`, `float` (stays upright). `sink` is the share under water; above 1 it sinks. `b.held = true` while carried (then set `b.x/y/z` and `b.qx..qw` yourself), `b.on = false` hides it, `b.onBump = (who, force) => {}`. The model is centred on the middle of the body. A kind cannot hold more than its last argument.

## Looks

- `new Builder()` with `box`, `ball`, `pill`, `tube`, `cone`, `ring`, `lathe`, `eye`, `add(geometry, colour)`; each takes `{ at, rot, scale, seg, pat, color2 }`. `.part('roof')` names what follows. `.mesh()` for one, `instances(builder.build(), max)` for many. `pat: 'glow'` lights up at dusk in `color2`; `pat: 'fixed'` ignores an instance's tint.
- Keep `seg` low (6 to 12): small things are a few pixels.
- Materials: `toyMat`, `bigMat` (opens a window when a hero is behind it), `leafMat` (sways). Do not make new ones for ordinary things, and do not put a material on both plain and instanced meshes: `instances()` takes care of that.
- Colours: `PAL` and `DYES` in `render/palette.ts`.
- `is.fx.burst('star', x, y, z, { n, color, size, out, up, fall, life })`: dot, drop, star, heart, petal, ring. `is.fx.addLight(x, y, z, size, colour, flat)` glows at dusk (64 in all, 23 used).
- `is.camera.glance(x, z, seconds, distance)` shows something and comes back. `is.camera.shot = { x, y, z, dist, pitch, yaw }` holds a view until set to `null`.
- `is.day.to(t, seconds)`: 0 afternoon, 0.5 golden hour, 1 dusk. `is.day.night` 0..1.

## Colour

- `is.paint.add({ id, mesh, model, parts, grey, reach })` makes anything paintable; the model must not be shared with another mesh. `near(x, z)`, `get(id)`, `wake(thing, who, from)`, `paint(thing, { color, pattern, color2 }, who, part, from)`. Colour runs over it from the point `from` and is saved by the core.
- Heroes are paintable too: ids `truck:cab`, `truck:bed`, `truck:scoop`, `unicorn:torso`, `unicorn:head`, `unicorn:tail`, `unicorn:legs`. Patterns: plain, stripes, dots, checks, waves, stars.
- `is.dye.dab(x, z, radius, colour, strength)`, `is.dye.wash(...)`, `is.dye.amount(x, z)` for the ground; saved by the core.
- `is.scenery.flowers.each(x, z, r, fn)`, `.wake(i, tint?)`, `.setTint(i, hex)`, `.shake(i, dx, dz)`. Which flowers woke is **not** saved yet: that belongs to `paint.ts`.

## Residents and wishes

`is.wishes.add({ id, icon, at(out), done, grant(again) })`. The bubble floats at `at`; `done` is asked twice a second; `grant(false)` changes the island with a show, `grant(true)` does it at once on a later visit. `is.wishes.granted` counts them.

## Sound, pictures, memory, events

- `is.sound.play('pop', { x, z, gain, pitch })`. There are: tap, pop, boop, knock, rustle, splash, plip, hoof, pad, sand, sparkle, chime, honk, whinny, whoosh. New: `is.sound.define('hammer', (k, t, o) => { k.tone(t, 500, 0.1, 0.15 * o.gain); })` with `k.tone`, `k.hiss`, `k.bell` and `note(i)`.
- New button or wish picture: `addIcon('kite', '<path .../>')` from `ui/icons.ts`, 64 x 64, no outlines.
- `is.save.get('slot', fallback)`, `is.save.set('slot', json)`. Taken: `sand`, `ground`, `coats`, `wishes`, `bridge`, `hat`. Check what comes back: it may be old or odd.
- `is.events.on / emit`: painted, woke, sand, bump, splash, dressed, wish, dusk, players, bridge:mended, bridge:piece, boat:ride, castle, planted, ink. Add your own by declaration merging (see `bridge.ts` and `build/shared.ts`). Save slots the toys use: bridge (0 to 4 pieces), castles, boats, flowers, seeds. A toy made of parts (`together()` in `build/shared.ts`) nests its state: `__island.toys.dig.pond.open`; its own `broken` list names parts that threw.
- `is.tasks.after(s, fn)`, `tween(s, k => {}, done)`, `await wait(s)`, `await glide(s, k => {})`.

## Test hooks

`?seed=7`, `?debug` (fps, calls, triangles, step time), `?manual` (time only moves with `__island.step(seconds)`), `?nosave`, `?q=1` (fixed pixel ratio), `?t=0..1` (time of day), `?calm` (reduced motion).
`window.__island`: `island`, `state`, `toys`, `broken`, `start(players, lead)`, `step(seconds)`, `draw()`, `measure(seconds)`.

## How the core works

`main.ts` builds everything, then runs `step(dt)` and `draw()`. `world/` is pure numbers (land, sand, waves, ripples, ground), `render/` draws it, `play/` moves heroes and bodies. `world/plants.ts` holds the plant models, `world/decor.ts` the windmill, parasols, bunting, buoys and shells, `world/critters.ts` the gulls, crabs and fish, `render/sky.ts` the sky for low views. The wave table in `world/waves.ts` writes its own GLSL, so shader and physics cannot differ. The sand is six tiles over one vertex buffer; only touched rows are sent again.

## Characters (added by the characters lane)

- Friends (`src/life/friends.ts`, `residents.ts`): rabbit, otter, hedgehog, puffin. `friends` is exported for the evening. A `Friend` has `goTo(x, z, then)`, `joy(sec)`, `hop(n)`, `home(x, z)`, `put`, `board(hero)`, `leave(x, z)`, `stay`, `swim`. A wish that follows another is added inside the first one's `grant`; declare what it uses before the first `wishes.add`, because `grant(true)` runs at once on a later visit.
- Riding: `heroes.unicorn.board(heroes.truck)`, `.mount`, `.alight()`. A verb with `aboard: true` is offered while riding.
- `character.gaze(x, z, sec)` looks at a place. The horn emits `hello { who, x, z }`.
- `ground.open(x, z, y, r, over)` ignores colliders not higher than `over` (used for leaps).
- Title: `src/ui/stage.ts` draws the live heroes behind the three cards; `ui.choosing` is true meanwhile.
- Dressing up: `src/toys/dress/` (hats, cloth capes, hat tree, cape rack, rainbow arch). Save slots: `wear`, `arch`, `pool`.
- `node tests/touch.mjs [chromium|webkit]`: palms, ten fingers, lost fingers, two fingers in one half, riding, two minutes of mashing.

## Quiet guidance

- **A wish picture is a button.** Tapping it (or its friend) runs the wish's `goal(who, out)`: where to go, what to look at, and `then`, what to do there. `Goal.friend` sends the friend when nobody plays it. Every wish can be granted by tapping pictures alone.
- `src/life/pulls.ts`: after a while with no toy, the nearest friend with a wish hops over and points.
- `src/life/coast.ts`: five singing shells in the north, a whale in the west.
- `src/toys/build/kick.ts`: balls in front of a hero can be kicked; one meant for the rabbit always gets there.
- `src/play/ribbon.ts` and `Party.stretch`: two children who pull apart stretch a ribbon that springs them back.
- `src/life/ending.ts`: the first evening waits for 215 s of play. For its first minute both buttons let lanterns go; morning comes with a tap on the lantern, from the menu, or by itself after 150 s when wishes are left.
- The little hand (`guide` in `src/ui/ui.ts`) shows once how a finger leads.

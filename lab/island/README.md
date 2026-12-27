# Road Home Islands

Road Home as five small 3D isles and a ferry between them. Nothing here is used by the live game yet. It has its own `package.json`; run `npm install` here. `DESIGN.md` is the plan; this is the manual for everybody who adds something.

| Command | What it does |
|---|---|
| `npm run dev`, `npm run build`, `npm run preview` | dev server; typecheck and one self-contained `dist/index.html`; serve it (port 6011) |
| `ISLAND_OUT=<dir> npx vite build` | your own build, so lanes do not overwrite each other. `frame.mjs` and `story.mjs` read `ISLAND_OUT` too |
| `npm run unit` | sand, water, paths, floating (no browser) |
| `node tests/way.mjs [isle] [truck\|unicorn\|two] [seconds] [dir]` | **run this after any change to a step, a wish or steering.** A finger that knows nothing: it follows the arrows, presses the pulsing button, touches the isle with the bird. Real time, from the title. `GROW=2 DONE=a,b` begins later in an isle's story, `LOOK=1300` waits before each picture. No isle: all 15 combinations. `DONE=garage,tower` and `WON=home,farm` start later in the game, `TRACE=1` tells where everybody went, `ONLY=buttons` is a child that never steers, and the query `"&t=0.95"` plays bedtime: home, sleep, the sun. Standing at the place without a button counts as not knowing, and no step may take 45 s |
| `node tests/meant.mjs [name ...] [webkit]` | what a child touches is what was meant: the crane itself, any drum, any part of the river, one touch for the egg, arrows under a corner button, dusk in the middle of a story |
| `node tests/first.mjs [dir]` | a new game by taps on the card and the button alone; and the setting "never" |
| `node tests/hold.mjs` | a finger that presses the arrow at the edge and stays there leads the hero |
| `node tests/isles.mjs [isle ...] [webkit]` | **run this after any change to an isle.** All dry land reachable, 30 held-finger drives per hero, every wish by taps alone, doors in and out, evening, budgets |
| `node tests/travel.mjs [webkit]` | ferry, map, landing, what travels along, 20 trips without a leak, odd saves |
| `node tests/work.mjs [webkit]` | **run this after any change to a door or a workshop.** Every workshop door for one and two players: in with a finger, out by the arrow, draft, finished by taps, worn; boats, riding, reload, odd saves, mashing, twenty visits |
| `node tests/wishes.mjs [isle ...] [webkit]` | **run this after any change to a wish, a house or the field.** Every house painted, holes, a ball far out at sea, by impatient taps on the picture |
| `node tests/city-way.mjs [truck] [unicorn] [two]` | the seven stories of the city, tram to ferry, by a child who presses without a pause |
| `node tests/stages.mjs [isle ...] [webkit]` | a robot that only taps wishes: no wish gets stuck, all three stages come, endless wishes follow (`LOG=1` lists every wish and its seconds) |
| `node tests/keep.mjs [webkit]` | saves: a new island is saved again, the clock and the evening survive a reload, bedtime, slides that begin on a button, the three-second hold |
| `node tests/two.mjs [webkit]` | two players: nobody is taken into a workshop, out of it or onto the ferry by the other |
| `node tests/journey.mjs truck\|unicorn\|two home snow ... [--out dir]` | real time, real touches, from the title: into a workshop, make, wear it, onto the ferry, the next isle |
| `node tests/snow.mjs [webkit]` | every toy of the snow isle, how they work on each other, and that all of it is there tomorrow |
| `node tests/tales.mjs [isle ...]` | the adventures and endless stories of farm and snow as data: number of steps, three words at most, pictures, variety |
| `node tests/snow-play.mjs truck\|unicorn\|two [844x390] [dir]` | its first minutes in real time with real touches: landing, a snow friend, the ice, the sled |
| `node tests/budget.mjs [isle ...]` | the heaviest pictures of every isle at every stage, both heroes in full dress |
| `node tests/traps.mjs [isle ...] [step=1.7]` | **nobody gets stuck**: put down anywhere on an isle, bridges and piers too, a tap leads away again |
| `node tests/smoke.mjs`, `toys.mjs`, `reach.mjs`, `touch.mjs`, `mash.mjs` | the seaside in depth |
| `node tests/play.mjs truck\|unicorn\|two` | real time, real touches, from the title; nobody is placed |
| `node tests/frame.mjs`, `node tests/story.mjs` | strict sandbox, budgets, step time; title to lanterns with taps only (`FRAME_PORT=`, `STORY_PORT=`) |
| `node tests/shot.mjs <dir> 'isle=farm&nosave' '<steps>'` | pictures; steps are `[{"name":"a","js":"I.start(2);I.step(3)"}]` with `I = __island`, `is = I.island`; `r = ...` prints |

All of them talk to a running preview; set `PORT=`. Vite allows one `vite preview` per project at a time: `--bypass-lock` for a second one.

## Rules for everybody

- Edit only files you own. An isle's lane owns `src/isles/<id>/`; new shared toys go into their own folder in `src/toys/`.
- No network, no `Math.random` (use `is.rng`), no `setTimeout` (use `is.tasks`), no storage except `is.save` and `is.global`.
- Nothing is allocated in `update` or `draw`: keep scratch objects at module level.
- Everything answers a touch at once, with movement **and** a sound; it must be clear on mute.
- **Nobody is ever stuck.** Nothing blocks a road until a job is done; leave gaps of at least 2.6 units between solid things; every wish can be granted by tapping its picture.
- No timers, scores, failure, insects, storms, scary things. No names of people.
- Budgets, any view, shadows included: 100 draw calls, 150k triangles, step under 3 ms. Nobody has an exception. The most that `tests/budget.mjs` finds at any stage: home 80 calls / 116k (the party), farm 88 / 127k, snow 81 / 130k, city 91 / 142k, seaside 92 / 134k. **City and seaside are nearly full**: trim there before you add. How to save is under "Saving pictures".

## Where things are

| Folder | |
|---|---|
| `src/main.ts` | starts the app, nothing else |
| `src/app/` | `app.ts` the shell and the loop; `world.ts` one isle, built and thrown away; `trip.ts` ferry, map, sailing; `workshop.ts` the bench inside the game; `map.ts` the picture map; `hooks.ts` `window.__island` |
| `src/isles/` | `types.ts` (**what an isle is, every field explained**), `index.ts` the list, `shape.ts` tools for `land()`, `looks.ts` lights and greens, `mini.ts`, and one folder per isle |
| `src/world/` | land, sand, water, ground, doors, ferry, `kit.ts`, `buildings.ts`, `toybox.ts` (loose things) |
| `src/guide/` | showing the way: adventures, bird, trail, card (see "Showing the way") |
| `src/life/` | friends, wishes, asks, growing, made things, evening, `looks.ts` what the heroes wear from the workshops |
| `src/bench/` | the workshops themselves; they have a manual of their own there |
| `src/toys/` | toys that work on any isle: `build/` shovel, castles, kicking; `paint/` brush, seeds; `dress/` hats and capes |
| `src/assets/fonts/` | Andika, handed to the page as bytes by `src/ui/font.ts` (a strict page refuses fonts from an address) |
| `src/play/`, `src/render/`, `src/ui/`, `src/sound/`, `src/core/` | heroes and touch; drawing; screen; sound; small tools |

The world is 96 x 72: x runs east (-48..48), z south towards the camera (-36..36), y up, sea level 0. Heading 0 faces the camera, `Math.PI / 2` east. A hero is about 2.5 long.

## An isle lives and dies

Only one isle exists at a time. When the ferry leaves, its `World` is disposed: scene, geometry, textures, materials, tasks, events, bubbles, sounds. The renderer, camera, audio, UI, `is.session` and `is.global` go on. So:

- **Never keep anything of an isle at module level** (no lists of things, no `is` in a closure that outlives it). A plain shared state object has to be reset at the top of its `install`. Module-level scratch vectors are fine. `tests/travel.mjs` finds what you forget: one isle left behind is 4 to 10 MB.
- Listeners on `window`, elements, render targets, workers: hand their clean-up to `is.onLeave(fn)`.
- Ask `window.__island.island` again after a trip.

## An isle

`IsleDef` in `types.ts`. In short:

- `land(x, z, out)` returns height, grass, path and `stuff` for a point. Look at `home/land.ts`: an `inland()` coast, `coastHeight()`, hills with `bump()`, roads with `roadCover()`, the field with `patch()`, and `drownRim()` last. Beaches must be shallow enough to walk out of.
- `places` are kept free by all planting; `start` is where lost things come back to. Every place is tested for being reachable.
- `field: { x0, z0, stuff }` is the one 28 x 18 patch that can be dug. `stuff` sets kind, colours, slope of repose, depth, tracks, whether holes fill with water, relief, and how much driving ploughs it. Where `land()` returns `stuff: 0` inside the rectangle it is plain shore, so the patch may have any outline. Not diggable where `grass` is high.
- `look`: shore, turf, water, three times of day, leaves, dust. Start from `SUMMER` in `looks.ts` and change a few.
- `dock`: the jetty runs from land along `yaw`; keep it between about 0.6 and 1.3 so that the ferry is seen, with 9 units of deep water behind its end.
- `build(is)` makes the scenery with a `Kit` and returns `kit.finish({ batches, update, greet })`.
- `mini(b, high, stage)` draws its buildings on the picture map in world units, about twice their size.
- `toys`, in order. The last ones are always `stages`, `pulls`, `ending` (`installEvening`), `bedtime` (`installBedtime`). `wishes`: ids by stage. `title`, `lantern`.
- `start`: put it so that a workshop is up the picture from there, at most 14 away: the camera leans up to its sign. When none is near (seaside) the camera shows the nearest one once.

`Kit` (`world/kit.ts`): `new Kit(is, capacity)`, then `building(id, model, { x, z, yaw })` returning `{ mesh, paint, front }`, `house`, `block`, `wall`, `tree(0 round | 1 pine | 2 palm, x, z, size)`, `lamp`, `bush`, `rock`, `fence(x0, z0, x1, z1, colour)`, `meadow(x, z, r, n, awake, colours)`, `scatterBushes / Rocks / Tufts`, `loose(kind, spots, { name, tints, scale })`, `boat`. Loose things whose id starts with `ball` are balls: they can be kicked and asked for. `kit.still` takes meshes that never move, `kit.shade` their shadows.

Buildings (`world/buildings.ts`): `hall(wall, roof, trim)` and `barn(wall, roof)` with room for a door, `tower(wall, roof, flag, tall)`, `townhouse(wall, roof, floors, top, shop)`, `cabin(wall, door, snow)`, `stall(body, stripe, 'cone' | 'cup' | 'flower')`, `bandstand(roof, trim)`. Later in the game: `raiseBuilding(is, id, model, x, z, yaw, { grey, solid })` from `world/late.ts`.

## Doors: where a workshop attaches

```ts
const shed = kit.building('garage', hall(0xcfe8fb, 0xffc94d, PAL.coral), { x, z, yaw: 0.1 });
is.door({ id: 'garage', ...shed.front, icon: 'hammer', color: PAL.coral });
is.bench.at(is.doors.get('garage')!, 'truck-garage');   // that is all: any project of src/bench by its id
is.bench.at(door, ['boat-yard', 'jeweller']);            // a list: the room opens with pictures to choose from
```

Roll in or tap. A door with a workshop takes **both** heroes in (the friend follows, or comes by bubble when it is far away; one who sits in a boat stays there). With two players the other child is asked first, see "Two children". Then the buttons go, the camera comes closer, a soft sheet closes and the bench opens over it. The isle stands still and is not drawn meanwhile. Afterwards both stand side by side in front of the door, facing away, and the door takes neither in again before they went away and let go.

What was made is saved, worn at once, added to `is.made` with the project's `kind`, and event `worked { project, who, thing }` follows when everybody is outside. A project with `show` (the cake) puts its result on a table beside the door. `is.bench.open(projectId, who)` opens a bench without a door; `is.bench.busy`. Level and variation come from how often something was made; nothing to pass in.

For something that is not a bench: `door.open = (who) => ...`, and then **call `door.leave()` when finished**, always. With no `open` it is a short look inside for one hero. `door.inside` says who is in; event `door { id, who, inside }`. Doors standing now, all with a workshop: home `garage`, `tower`; farm `barn` (`truck-garage`), `kitchen`; snow `shop`, `cabin`; city `garage`, `bakery`, `station` (`dressing-tower`); seaside `garage`. **Never put a sign on a door with nothing behind it.**

`door.tuck(who, then)` lets one hero in to sleep and keeps the door shut until `door.wake()`. `is.doors.ahead(x, z)` is 0..1, how much the camera should show a sign from there; `is.doors.nearest(x, z)` the closest door or null.

## Two children

What moves both heroes is never decided by one child alone:

```ts
is.together.ask({ who, icon: 'cape', x, z, go: () => { ... } });
```

With one player, when the other child has not steered for 5 s, when it is less than 5 units away, or when one rides on the other, `go` runs at once. Otherwise the other child gets a round button with this picture; `go` runs when it is pressed, when that child comes near or when it stops steering. It lapses when the asker goes more than 9 away, or after 40 s, and can be asked again. `is.together.asking`, `.drop()`. Doors, ferry and map use it; a new thing that takes both must too. At the bench the arrow asks in the same way with a second arrow.

## Friends

```ts
const dog = is.folk.add('dog', 5.2, 3.6, 0.2);   // kind, x, z, heading; at most 14 per isle
```

Kinds: rabbit, otter, hedgehog, puffin (`life/friends.ts`), fox, cat, dog, mouse, sheep, goose (`life/animals.ts`: import that file for its side effect). New: `defineFriend('seal', () => ({ body, head, neck, eyes, tall, voice, crown }))`. A `Friend` has `goTo(x, z, then)`, `joy(sec)`, `hop(n)`, `say(pitch)`, `home(x, z)`, `put`, `board(hero)`, `leave(x, z)`, `stay`, `swim`. `is.folk.by('dog')` finds the friend of a kind who moved in at an earlier stage. A friend with an open wish waits at the jetty when the ferry lands (event `landing { on }`). They greet, stroll, watch, invite children to their wish (`life/pulls.ts`) and come to the lantern in the evening by themselves.

## Wishes

A wish is an id, a picture, a test and what it leaves behind. The usual ones are ready in `life/asks.ts`:

```ts
is.folk.wish(dog, { id: 'fetch', ...bring(is, dog, ['ball0', 'ball1'], 'ball') });
```

| | |
|---|---|
| `bring(is, f, ids, icon, near)` | one of these loose things to the friend; balls are kicked, others pushed; one that drifts at sea hops back when it is asked for |
| `carry(is, f, to, icon, near)` | give the friend a ride to a place |
| `paint(is, f, paintable, icon)` | colour this; the hero goes to a spot it can reach the wall from, door or not |
| `dig(is, f, at, icon, deep)` | a hole; a negative `deep` asks for a heap |
| `hole(is, f)` | a hole somewhere in the field that **both** heroes can dig, or null |
| `hop(is, f, icon)` / `visit(is, f, to, icon, near)` | hop together / be at a place |
| `seek(is, f, to)` | hide and seek: the friend hides there, find it |

Each is a plain object, so override what you like, above all `grant: (again) => {}`: `grant(false)` changes the isle with a show, `grant(true)` puts it there at once on a later visit. `thanks(is, f)(again)` is the small cheer. `is.folk.rise(builder, x, z, again, yaw)` lets a new thing pop up for good.

By hand: `{ id, icon, by?, at(out), done(), goal(who, o), grant(again) }`. `done` is asked twice a second. **`goal` is what a tap on the picture does** and has to be enough: `is.folk.to(o, x, z, stop)`, `face(o, x, z)`, then `o.then = is.folk.doing('scoop', 2.4)`; or `digAt(who, o, x, z, lookX, lookZ, sec)`, `paintAt(who, o, x, z, y, paintable)`.  `o.friend = true` sends the other hero when nobody plays it. It may take two or three taps, never more thought than that. An icon `'a|b'` turns between two pictures.

**Send a hero only where it can do the job from.** `life/stand.ts`: `standBy(is, who, x, z, { near, far, ok }, out)` finds a free, reachable spot at that distance, `standToDig(is, who, x, z, out)` one from which this hero's shovel or hooves meet (x, z), `leads(is, x0, z0, x1, z1)` says whether there is a way. All return false when there is none.

**Give it a `help(who)`** when it depends on where things are: after three set-offs that did not end in a grant it runs, and has to make the wish true in plain sight (the friend paints along, the ball hops over: `toss(is, body, x, z, sec, then)`). All ready-made asks have one.

Inside a `then` that goes on for a while: `is.folk.whenFree(who, fn)` waits for the hero to finish what it does, `is.folk.stay(who, sec)` keeps it on its errand, `is.folk.onErrand(who)` asks. The usual steering of a child ends an errand at once.

`call: true` points to the wish from the edge of the screen all the time (only bedtime). Without it the screen shows an arrow to the nearest wish when none has been in sight for a second. `passing: true` counts for nothing and is not kept.

## Showing the way

"They don't understand where to go." (DESIGN 9.) At any second there is **one** next step, and nothing else glows or points. `src/guide/`:

| File | |
|---|---|
| `adventures.ts` | which adventure, which step; saved per isle (slot `adventures`) |
| `steps.ts` | ready-made steps, `each(is, has)` for "both have done it" |
| `types.ts` | `AdventureSpec`, `StepSpec`, every field explained |
| `words.ts` | the three words for a wish, by its icon. **A new wish icon needs a line here** |
| `guide.ts`, `side.ts`, `lead.ts` | shows the step; `side.ts` is one hero's half (place, way, icon, strays or not), `lead.ts` how a finger is led and where one stands |
| `trail.ts`, `bird.ts`, `flight.ts`, `card.ts`, `mapbird.ts` | the arrows, ring and beam (one draw call), the bird (one) and how it flies, the card, the bird on the map |
| `point.ts`, `both.ts`, `hush.ts` | where the big arrow is seen; two children and one thing; other wishes keep quiet |
| `touch.ts`, `frame.ts` | what counts as pressing the thing itself (tap, hold, trail), the friend who steps aside; the camera that keeps the thing clear of card, button and edges |
| `thread.ts` | the five lanterns, over all isles (global slot `lanterns`) |

An adventure is data. `isles/home/adventures.ts` is the model:

```ts
const { step } = is.adventures, pig = () => is.folk.by('pig');
is.adventures.add({
  id: 'pig', friend: pig, suits: 'truck', order: 1,
  lantern: true,                                  // its last step wins the lantern of this isle
  steps: [
    step.hello(pig, { picture: 'face:pig', caption: 'say hello' }),
    step.wish('firstcrop'),                       // any wish of the isle: place, act and help come from its goal
    step.workshop('barn', 'tractor-shop', { picture: 'wagon', caption: 'build a tractor' }),   // door, project
    { picture: 'pie', action: 'gift', caption: 'share the pie',                                // or your own
      target: (who, o) => { is.folk.to(o, x, z, 2); o.then = (w) => give(w); }, done: () => given, help: (w) => give(w) },
  ],
  payoff: () => pig().hop(4),
});
```

- `target` is asked five times a second and may lead from place to place (seeds, bed, water). `o.then` is what the big button does; without it, being there is enough and the button says hello. `button: 'id'` uses the act of a Thing or Verb instead, which can be held.
- `done` true at the beginning means ticked and skipped. `can` false: skipped for now. `help` does it for them in plain sight. `own`: only a child decides (the ferry).
- The next one is chosen by `order`, turns between `suits`, a friend who was not just helped, and nearness. **An isle without adventures works too**: up to three near wishes make one, three finished ones win its lantern, then the ferry. With a `lantern` adventure of its own only that one does.
- When the authored ones are done: `is.adventures.endless('seek', () => spec or null)`, a small story of 2 to 4 steps made afresh each time. Two of them, then a round of open wishes (the learning ones are among them), and so on.
- `step.ask(words, () => ask)`: any ask of `life/asks.ts` as a step, made when the step begins (`null`: skipped). A **ball** has to be a wish (`step.wish`): only then does it fly to the friend.
- `src/guide/tales.ts`: `commonTales(is, shops, hiding places)` gives an isle its make, seek, colour and treasure stories; `hopWith`, `showTo` and `fetchPaint` are steps for the end and the beginning of others. `src/guide/faces.ts`: `faceOf(kind)`, the head of a friend as a picture. `isles/home/growing.ts`: from a seed to a present in five steps.
- `aboard: true` on a step: it is done from the boat or machine they sit in, and its picture is on the big button all the way.
- A step with a wish brings it forward (`is.wishes.first`), whatever else that friend was thinking of.
- The card takes a finger that stays down as well (`ui.leads`): it leads like any other. Without that the hero stood still under it (`tests/hold.mjs`).
- `drive: true` on a step: the way itself is what is done, in a machine (no button; a touch on the card drives without hopping off). `src/guide/parts.ts` has what most steps need: `once`/`grew` (a count from now on), `route` (several places), `part` (a wish of `asks.ts` as a step), `someone`, `anyone`, `answer` (wishes that a story has fulfilled on its way), `nightfall` (a short evening for the last story; whoever sails then arrives in a new morning).
- A story may let a place rise as its reward: `is.grow.to(stage)` in `payoff`, and the next one asks `when: () => is.grow.stage >= stage`. Do not ask there for the toy itself: it stands a second later, and something else would be told in between. `isles/farm/` and `isles/snow/` keep their steps in `parts.ts`, the authored stories in `adventures.ts`, the endless ones in `tales.ts`. What takes long (a seed, a sheep that runs away) is ready when its step begins.
- **One button, all the way.** While a step is shown the big button is always there, always in the same corner, with a hand on it. Far from the place it is the picture of the step with a nose that points there: a press walks. At the place it does the act. While the hero is at it, or one of two has done its part, it stays but does not call. Buttons of other things show only between two adventures; what else could be done here is done by a touch on the hero or the thing. The big arrow stands where the hero goes, never at something farther than 9 away that is only looked at (except from a machine).
- **Where one stands.** Give the thing itself with `folk.face(o, x, z)`: the hero is sent to its left or right side (`beside`), never in front of it. Near enough already, and the good side a long way round: then here is good. Neighbours who stand on it step away.
- **Pressing the thing itself** is the main way (small children do that first): a tap within 90 px of thing, ring, beam or arrow, or on its house, walks there and does it, and so does one on the trail. One that comes while the hero is still busy is kept and done afterwards. A finger held on it arrives and stops, and steers again when it slides 46 px away or stays for long. `ONLY=thing` and `ONLY=hold` of `tests/way.mjs` measure it.
- **What the picture shows counts, not only what stands under the arrow** (`also` on a step). The crane itself and not just its pad, any drum, any muddy sheep, the whole river: `also: (who, at) => at.on(x, y, z, r)` says yes, or returns a `Choice` (`(out) => { folk.to(out, ...); return stillPossible; }`), and the arrow moves to the one the child has chosen. Whenever there is more than one of a thing, or the arrow stands beside it, write one.
- **Nothing lies hidden under a button.** The camera keeps the thing out of the corners, and where the way or the thing still runs behind the small picture or the menu button these fade, and a press there is meant for the way (`cornered`, `behind`; the fourth press in a row is meant for the button).
- **Any step can be the first one.** The game may be closed in the middle of a story and begin again right there: what an earlier step prepares, `begin` has to be able to prepare as well (`tests/resume.mjs` starts each of them).
- **There is always one whole arrow to press** (`point.ts`). Over the thing when that lies clear in the picture; else, because it is far away, behind a round button or cut off by the rim, at the last point of the way that can be seen, and a press on it there means the same. What is far away is shown once when its step begins (a look over there and back; any finger that steers ends it).
- **Two children, one thing** (`both.ts`): what is for both wears the colours of both, half and half as they sit, and a touch on it sends both, unless the other one has a finger down, has just done something or plays elsewhere. Two things side by side: the colour of the arrow says whose it is, not the half of the picture. On the ferry a stray tap on the land takes nobody off again.
- **One touch is enough.** `onward: true` on a step whose first place is only a means (fetch the cloud, then rain; fill the tank, then spray): the hero goes on to the second place by itself as soon as `action` shows another picture. Better still, have the means ready in `begin`, so that the arrow stands on what the picture shows.
- **The picture shows where to go.** `step.workshop` puts what is made there into a little house in the colour of its door: the thing alone (a truck) often stands right beside the child.
- `rides: () => boolean` on a step: it goes on by itself just now (sled, balloon), so no arrow and no hand asks for a press.
- Two heroes are never sent to the very same spot: give each a place of its own, or they stand in each other's way (`fetchPaint`).
- The evening never takes anybody away in the middle of a story: the lantern party and the call to bed wait for its end.
- **Between two adventures** nothing glows for 9 seconds (`BREATH` in `adventures.ts`); within one there is never a gap.
- **A machine lets go when its step is over.** Nothing of it may be offered in the next one. Machines from `toys/machines/ride.ts`: spread `...wheel(is)` into the step that drives (the big button then drives the next stretch by itself) and call `letOff(is)` in its `end`. Posts of the city (crane, tram, wall, wheel) are left by themselves when the next step is elsewhere. A boat: end with `back()` (`isles/seaside/adventures.ts`), one press by either child, aboard or on land, and both get out. The treehouse does the same: down the slide when the next step is elsewhere.
- **Arriving** holds a hero for a second, so that nobody shoots past. A finger that lies well beyond the place only passes by.
- `progress: () => 0..1` on a step draws a ring round its button, for what takes several presses (cuddles, a shower). Presses that move it never count as tries that changed nothing.
- `o.then = is.folk.sign('icon', fn)` when the act of a goal needs a picture of its own. `'hand'` says nothing: use the thing.
- Bedtime waits for the end of a story, and so does what a story made grow (`is.grow.rise`). In the evening the way leads home from every isle, and the bird on the map carries a bed. With two, the second one's choice on the map is kept for the next trip (`is.session.later`).
- A touched picture of another wish becomes the next step; the interrupted adventure waits. Pictures over other friends show only to somebody beside them.
- Nobody is stuck: after 13 s at the place the button's act happens by itself, after three presses that changed nothing the friend helps, a step without `help` is let go after two such rounds, after 40 s of trying help comes anywhere, after 150 s the step is let go.
- A finger that points along the arrows is led round corners by them (`character.lane`); any other direction is its own. Two children whose places are far apart are led to the same one.
- Whoever plays something else is left alone: the way fades to a third. Grown-ups choose always, softly or never ("Show the way"). With never everything is as it was before, with a picture over every friend.

`__island.way` (null while an isle is built) has the step, both heroes' places and the arrows as points of the screen.

## Growing

```ts
wishes: [['fetch', 'bone'], ['hut', 'swing', 'treat'], ['fair']]   // in the def: what counts, by stage

is.grow.at(1, { x, z, dist: 28, build: (again) => {                 // in a toy
  const hut = raiseBuilding(is, 'hut', cabin(...), x, z, 0.1, { grey: true });
  const cat = is.folk.add('cat', x + 2, z + 2);
  is.folk.wish(cat, { id: 'hut', ...paint(is, cat, hut.paint, 'greyhouse|house') });
  return hut.mesh;                                                   // rises out of the ground
} });
is.grow.endless({ id: 'picnic', make: () => ask or null });
```

When 60 % of the wishes of a stage are granted the isle blooms to the next one: the camera looks, the parts rise, friends hop, event `bloom`. A bloom waits until nobody is busy or on a trip. `build` runs at once on later visits with `again` true. An isle whose adventures lead through its wishes says how many a stage needs instead: `enough: [3, 2, 2]` in the def. Put all colliders and wishes of a stage inside `build`. After the last stage that has wishes, `endless` templates keep two wishes open; `commonEndless(is)` adds seven that fit everywhere (`hop`, `ballagain`, `repaint`, `trip`, `seek`, `heap`, `hole`). A template may return null; then another one is asked. `is.grow.stage`, `is.grow.of(isle)`, `is.grow.journey` (all isles).

All five isles have three stages. Look at `isles/home/stages.ts`, the shortest: `RISES` holds the places, so that `index.ts` keeps its planting off them; `installStages` has one `grow.at` per stage and `commonEndless(is)` last. `raisePavilion(is, id, bandstand(...), x, z)` is `raiseBuilding` for something one can walk under. Up to twelve raised things per isle throw a shadow. These stages are the first layer: **a robot that taps without pause sees everything of an isle in 45 to 80 s (seaside 120 to 140 s)**, and only then the endless wishes. More wishes per stage is the best thing a content lane can add.

## Things made, and what is saved

- `is.made.add(kind, choices)`, `.of(kind)`, `.last(kind)`, `.change(id, choices)`, `.list`: things from workshops, known on every isle. `choices` is plain JSON that is enough to build the thing again. Twelve of a kind are kept. Event `made`.
- `is.global.get / set(slot, value)`: for the whole journey. Taken: `clock` (`{ play, day, at }`, the time of day; taken up again within 30 minutes), `looks` (from the workshops: `{ truck, unicorn }`), `visits`, `bench:*` (drafts), `coats` (heroes only), `wear`, `arch`, `made`, `grow`, `isle`. Settings and learning go here too, in slots of their own.
- `is.save.get / set(slot, value)`: this isle only. Taken: `sand`, `ground`, `coats`, `wishes`, `flowers`, `seeds`, `castles`, `pool`, `bridge`, `boats`.
- `is.looks.get(who)`, `.set(who, look, made?)`: what the heroes wear from the workshops. The newest thing wins: a hat from the tree covers the workshop hat, a new workshop result takes the tree's hat off, a brush goes over sprayed paint. Event `look { who, made }`.
- **Always check what comes back**: it may be old or odd. Keys are `road-home-islands-2` and `road-home-islands-2:<isle>`; a save of the first demo (`road-home-island-1`) is taken over once. "New island" in the menu (three seconds of holding) clears only the isle that is open, with `Save.renew()`: the drawer is empty and goes on being used. `Save.clear()` closes a drawer for good.

## The shape of a toy

```ts
import type { InstallToy } from '../island.ts';
export const installDig: InstallToy = (is) => {
  // build models, register things and verbs, read is.save
  return { id: 'dig', update(dt) {}, draw() {}, state: () => ({}) };
};
```

`is` is the `Island` in `src/island.ts`. `update` runs every step, `draw` once a picture, `state()` shows up as `__island.toys.dig`. A toy that throws while installing is left out and listed in `__island.broken`. `together('dig', ['shovel', a], ['castles', b])` nests several.

Ready for every isle: `installShovel`, `installCastles`, `installKick`, `installBrush({ x, z })` (dye puddles there), `installSeeds({ x, z })`, `installDress({ hats, capes })`, `installPulls`, `installEvening`, `installBedtime`.

**Bedtime** (`life/bedtime.ts`): 50 s into the evening the wish `bed` calls the heroes home. On another isle it leads to the ferry. At home the truck sleeps behind the door `garage` and the unicorn behind `tower` (an isle with both ids gets the whole bedtime), the lights are low, and after a while a sun button offers the morning; it never presses itself. Event `bed { on }`.

## Ground, sand, water

`is.ground`
- `height(x, z, y?)` floor including decks (pass your own y so a deck overhead does not count), `land(x, z)` without decks, `depth(x, z)`, `surface(x, z)`, `open(x, z, y, r, over?)` may a hero stand here, `nearestOpen(x, z, r, out)`, `path(...)`.
- `addDeck({ id, ax, az, bx, bz, ya, yb, half, step?, on })`. `step` is how far below one may still climb up from the side (default 0.75). Beside a beach use 1.5, or its edge is a wall that catches children.
- `addCollider({ id, x, z, r, top?, onBump? })`. After moving one or changing `on`, call `collidersChanged()`.

`is.sand`, inside the field (`SAND.x0..x1`, `z0..z1` from `world/land.ts`, valid for the open isle)
- `dig(x, z, radius, depth)` and `pour(x, z, radius, volume)` return the volume moved; `pile`; `diggable(x, z)`; `sample(is.sand.h, x, z)` height, `sample(is.sand.w, x, z)` water; `room(x, z)` how deep one can still dig there. Always emit `sand` afterwards: that is also what saves it.

`is.physics.water(x, z)` is the moving surface; `is.ripples.poke(x, z, amount, radius)` makes rings. `is.scenery`: `houses`, `boats`, `flowers`, `trees`, `greet(x, z)`.

## Heroes

`is.heroes.truck`, `is.heroes.unicorn` (`Character`)
- Read `pos`, `heading`, `fx`/`fz` (forward), `speed`, `depth`, `surface`, `air`, `busy`, `idle`; `ahead(distance, out)`.
- `goTo(x, z, { stop, then })` finds its way; `then` also runs when only a nearer spot could be reached. `halt()`, `face(x, z, dt)`, `hop()`, `cheer()`, `jolt(pitch, roll, down)`.
- `hold()` locks steering while an action plays; **always** pair it with `release()`.
- Moving parts, `hero.part`: truck `bed`, `scoop`, `load`, `cab`, `eyes`, `wheelFL/FR/BL/BR` (`bed.rotation.x` 0 to -0.95 tips backwards; `scoop.rotation.x` 0.55 down to -1.8 up; `load` is the sand heap, hidden at first); unicorn `torso`, `head`, `tail`, `eyes`, `legFL/FR/BL/BR` (head, tail and legs are animated by the core every step).
- Anchors for things you attach, `hero.slot`: both `hat` and `back`; truck `bed`, `scoop`, `flag`; unicorn `neck`, `horn`.
- Never write `pos` yourself except through `put(x, z, heading)`.

`is.party`: `count`, `lead`, `steered(who)`, `fetch(hero)` (the bubble). A hero on its way to something a child touched is not called back to its friend; `waits` is the hero who waits for the other. The core does tether, following and swapping. In deep water heroes float with their faces out.

`is.input.active(who)`: a finger of this child is on the glass. A thumb that starts on a big button and slides more than 18 px steers from there, so the buttons are never dead corners; the friend button swaps on a short tap only.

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

Shapes: `ball`, `barrel` (long along x), `wobble`, `float` (stays upright). `sink` is the share under water; above 1 it sinks. `b.held = true` while carried (then set `b.x/y/z` and `b.qx..qw` yourself), `b.on = false` hides it, `b.onBump = (who, force) => {}`. The model is centred on the middle of the body. A kind cannot hold more than its last argument. A ball out of reach at sea for a while comes back by itself (`is.physics.onLost(body)`).

## Looks

- `new Builder()` with `box`, `ball`, `pill`, `tube`, `cone`, `ring`, `lathe`, `eye`, `add(geometry, colour)`; each takes `{ at, rot, scale, seg, pat, color2 }`. `.part('roof')` names what follows. `.mesh()` for one, `instances(builder.build(), max)` for many. `pat: 'glow'` lights up at dusk in `color2`; `pat: 'fixed'` ignores an instance's tint.
- Keep `seg` low (6 to 12): small things are a few pixels.
- Materials: `toyMat`, `bigMat` (opens a window when a hero is behind it: for everything taller than a hero that one can walk behind), `leafMat` (sways). Do not make new ones for ordinary things, and do not put a material on both plain and instanced meshes: `instances()` takes care of that.
- Colours: `PAL` and `DYES` in `render/palette.ts`.
- `is.fx.burst('star', x, y, z, { n, color, size, out, up, fall, life })`: dot, drop, star, heart, petal, ring. `is.fx.addLight(x, y, z, size, colour, flat)` glows at dusk (64 in all, 23 used).
- `is.camera.glance(x, z, seconds, distance)` shows something and comes back. `is.camera.shot = { x, y, z, dist, pitch, yaw }` holds a view until set to `null`. `is.camera.lean` belongs to the world (towards the land when they swim, up to the door signs); under a finger it always goes back to nothing, because a picture that moves with the place would lead the hero in circles.
- `is.day.to(t, seconds)`: 0 afternoon, 0.5 golden hour, 1 dusk. `is.day.night` 0..1.

## Saving pictures

- Small things get a stand-in for their shadow: `shadeMesh`, `Builder.crate`; many moving ones share `shadeBoxes(max)`.
- `fixed(mesh)` from `render/bake.ts` marks what never moves, changes colour, hides or is thrown away: after building, all of these near each other become one mesh. Keep no hand on it. `Kit` does it for its own scenery.
- `stayPut(instancedMesh, x, y, z, r)`: all of its instances stay within `r` of there, so it costs nothing out of sight.
- Round things: `seg` 6 to 9 is enough. A ball with 14 has 336 triangles, twice that with its shadow.

## Colour

- `is.paint.add({ id, mesh, model, parts, grey, reach })` makes anything paintable; the model must not be shared with another mesh. `near(x, z)`, `get(id)`, `wake(thing, who, from)`, `paint(thing, { color, pattern, color2 }, who, part, from)`. Colour runs over it from the point `from` and is saved by the core (heroes for the whole journey, everything else for its isle).
- Heroes are paintable too: ids `truck:cab`, `truck:bed`, `truck:scoop`, `unicorn:torso`, `unicorn:head`, `unicorn:tail`, `unicorn:legs`. Patterns: plain, stripes, dots, checks, waves, stars.
- `is.dye.dab(x, z, radius, colour, strength)`, `is.dye.wash(...)`, `is.dye.amount(x, z)` for the ground; saved by the core.
- `is.scenery.flowers.each(x, z, r, fn)`, `.wake(i, tint?)`, `.setTint(i, hex)`, `.shake(i, dx, dz)`. Which flowers woke is saved by the brush.

## Sound, pictures, events

- `is.sound.play('pop', { x, z, gain, pitch })`. There are: tap, pop, boop, knock, rustle, splash, plip, hoof, pad, sand, sparkle, chime, honk, whinny, whoosh. New: `is.sound.define('hammer', (k, t, o) => { k.tone(t, 500, 0.1, 0.15 * o.gain); })` with `k.tone`, `k.hiss`, `k.bell` and `note(i)`.
- Buttons over the picture: `is.ui.offer(icon, label, yes)` one big button in the middle, `is.ui.invite(who, icon, yes)` one on a child's side; both return a function that takes it away. `is.ui.stuff(hex)` gives scoop, heap, castle and paw the colour of the ground (set by the world from `field.stuff`; use `var(--stuff,#f3cf8c)` in an icon of your own).
- New button or wish picture: `addIcon('kite', '<path .../>')` from `ui/icons.ts`, 64 x 64, no outlines.
- A sound you define is forgotten when the isle closes, so define it inside your toy, never at module level.
- `is.events.on(name, fn)` (returns a function that stops it) and `emit`: painted, woke, sand, bump, splash, dressed, wish, dusk, players, hello, castle, planted, ink, door, look, worked, bloom, made, landing, bed, and at the seaside bridge:mended, bridge:piece, boat:ride. Add your own by declaration merging (see `life/made.ts`).
- `is.tasks.after(s, fn)`, `tween(s, k => {}, done)`, `await wait(s)`, `await glide(s, k => {})`.

## Learning, inside the play

`src/learn`. Every isle has the learning wishes already: `installLessons` runs once when a world is built and adds them as endless wishes, as often as the grown-ups chose. For your own toy or bench:

```ts
const n = is.learn.count(who);              // how many, for this child now
const { letter, word, twin } = is.learn.letter(who);
const { a, b, total } = is.learn.sum(who);  // also .word .pattern .colour .shape .shapes
is.learn.note('count', who, clean);         // it went well, or with help: the next one adapts, unseen
```

Text and dots become pictures in `labels.ts` (Andika, lowercase); `job.ts` is anything of the kind "bring these things to those places" and `asks.ts` shows six of them. `node tests/learn.mjs` plays all of them on every isle.

## For grown-ups

`src/shell`: settings (`is.settings.all`, `is.settings.names`, saved globally), their page behind a hold of three seconds, the evening limit, the music box, the sign that sound still sleeps. Names live only there. The link to the first game appears when the page is built with `VITE_CLASSIC=../classic/` or has `<meta name="classic" content="classic/">`. `node tests/shell.mjs` goes through it with real fingers.

## Home

`garden.ts` (soil, plants that also grow while they are away), `hands.ts` (carry, hug, give), `pets.ts`, `treehouse.ts` (a storey for each isle that has grown), `lawn.ts` (everything from `is.made`, to carry and set going), `gifts.ts` (window boxes, lanterns, feasts), `adventures.ts` (what they do here one after the other, from the first ten seconds to the party; the model for every isle), `life/lullaby.ts` (stars at bedtime). All loose things there are drawn by `pool.ts` in one call: `poolOf(is).slot(corners)`, then `wear(shape)` and `put(...)`.

## City

`isles/city/adventures.ts` holds the seven stories (tram, house, water, parade, picture, treasure, wheel with the lantern), `tales.ts` the endless ones, `ways.ts` the steps both are made of: `board`, `passengers`, `visit`, `intoCrane`, `lift`, `front`, `splash`, `washHouse`, `music`, `lead`, `wheel` and others. For a story the crane has a plan (`crane.plan`): the magnet glides to the right place by itself and the child presses, once to take and once to let go. Without a plan it is steered by hand as before.

## Travel

Driving onto the ferry (or tapping it, or the map picture in the menu) starts a trip: it casts off, the camera rises to the picture map, a touched isle is sailed to, the new isle is built piece by piece meanwhile, and both roll ashore. The arrow stays here. The time of day goes on; the evening comes after about ten minutes of play (620 s, workshops included) and `is.session` counts it, also over a closed page. The map has the light of the hour and a ring round the isle where they are. A hero boards by a finger that leads it onto the deck or a tap on the ferry, never on its way to something else. `is.openMap()` does the same from code.

## Far pictures

When the camera stands back (over 21 units) ground, plants and models get coarser by themselves (`render/far.ts`): corners closer than 0.1 melt together (0.065 for the heroes; a coarser `GRID` leaves cracks). Nothing to do for it, as long as models come from `Builder` and do not use `setDrawRange`.

## Test hooks

`?isle=farm` starts there, `?seed=7`, `?debug`, `?manual` (time only moves with `__island.step(seconds)`), `?nosave`, `?q=1` (fixed pixel ratio), `?t=0..1` (time of day), `?calm` (reduced motion).
`window.__island` survives trips: `island`, `isle`, `isles` (stage of each), `grow`, `state`, `toys` (with `doors` and `grow`), `broken`, `asks` (everything in `life/asks.ts`), `trip`, `shop` (the workshop: `phase` out, closing, in, leaving), `app` (`app.shop.bench` is the open bench), `memory`, `start(players, lead)`, `step(seconds)`, `draw()`, `measure(seconds)`, `travel(id)` (at once), `pick(id | null)` (on the map), `manual`.

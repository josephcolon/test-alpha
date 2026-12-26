# Road Home Islands: the full game

The demo island becomes the real game. This file is the plan and the contract between lanes; `README.md` stays the engine manual. `CLAUDE.md` at the repo root holds the rules of feel, sound, touch and privacy, and they all still apply (its board-game parts describe the classic game).

## 1. The game in one page

Two small players share one phone held sideways. Player two drives a truck (fixing, digging, hauling, building). Player one rides a unicorn (colour, cloth, dressing, making things beautiful). They live on **Home** island and sail by ferry to **Seaside, Farm, Snow** and **City**. All five are open from the first minute. On every island friends have picture wishes, buildings can be driven into, the ground can be reshaped, and what they do changes the place for good. In the evening the lanterns rise, and the ferry takes them home to a house that fills up with what they made. One child alone gets everything; the friend tags along.

What was wrong with the board game and must not come back: a fixed path, still pictures with a caption and a list of taps, stops that have nothing to do with each other.

### Pillars
1. **You really drive, and you are never stuck.** No road is ever closed until a job is done. A held finger always gets on.
2. **He builds it, she makes it beautiful, and then it works.** The best jobs have a part for each; each can also be done alone by either (the friend does the other half).
3. **Everything answers.** Each thing in sight does something when touched, bumped or driven over.
4. **Things combine.** Colour on wheels paints roads, water carries things, snow and soil keep shapes, anything loose can be hauled.
5. **Places grow.** That is what a level is here (section 4).
6. **Calm.** No timers, scores, failure, locks, or text a child must read.

## 2. Islands (`src/isles/<id>/`)

An `IsleDef` (contract in `src/isles/types.ts`) says: `id`, `land(x, z, out)` height/grass/path, `places`, `roads`, `field` (origin of the soft ground), `look` (ground, grass, field, water, sky and fog colours, plants), `build(is)` scenery, `toys` (list of `[name, InstallToy]`), `wishes` by stage, `dock` (where the ferry lands), `start`, `minimap` colours.
World size stays 96 x 72. The **soft field** stays 28 x 18 units at 0.25 but its origin moves, and its stuff differs: sand (seaside), garden soil (home), ploughland (farm: furrows), snow (snow: deep, ploughs into banks, rolls into balls), building ground (city). Ground is open sea around, so an isle always ends in water.

| Isle | Mood | The big things to do (outdoors) | Workshops (section 3) |
|---|---|---|---|
| **home** | cosy, evening-gold, one house with a garage on one side and a tower on the other | the garden (soil: dig beds, plant, water, things grow while they are away), a treehouse that gains a storey each time an isle grows, a shelf/lawn where made things stand, pets that followed them home, bedtime | truck garage (own truck), dressing tower (own unicorn) |
| **seaside** | the demo isle | everything there now, plus growth: a harbour, a lighthouse festival, a surf bay with big waves to ride | boat yard, shell jeweller |
| **farm** | meadows, barn, windmill, river with a ford and mill wheel | plough and seed furrows, water them, harvest and haul; herd sheep and wash/dye their wool; hay bales to stack and tumble; a little railway round the isle that carries what they load | tractor shop, wool and weaving room |
| **snow** | pale blue and pink, warm windows, northern lights in the evening | plough paths through deep snow, roll balls into snow friends and dress them, sled run, frozen lake that shows skate and tyre tracks, hot-spring | snow-machine shop, knitting cabin |
| **city** | small and toy-like, not grey: pastel blocks, trams, a park | a building site (crane, girders, digger), tram line, delivery round, car wash, murals on walls, a stage in the park | tall-machine hall (crane, tram), fashion house and bakery |

Farm, snow and city have at least **4 friends** each (new animals: sheep, cow, goose, pig; fox, penguin, bear cub, seal; cat, dog, pigeon, mouse; no insects or spiders) with their own voices and little habits.

### Travel
Every isle has a dock with a ferry (deck collider; drive on, or tap it). The view lifts to a **picture map**: five little isles in the sea, drawn live, each showing how far it has grown, never a lock or number. Tap one: the ferry sails off (2 to 4 s, waves, gulls; the world is rebuilt under cover of it) and arrives. An arrow stays here. The title goes to where they were last, or home the first time. In-page: no reload, no leaked GPU memory, sound goes on.

## 3. Workshops (`src/bench/`)

Drive into a building: the door opens, and the picture becomes a **cosy 3D room seen from close up**, its own scene, with the thing being made big in the middle. Hands work directly on it.
- **Steps**, each a real motion that also works by tapping: `bolt` (turn), `screw` (in and out, with a driver), `hammer`, `saw`, `sand`, `pump`, `fit` (carry a part to its place; let go anywhere and it flies home), `weld` (soft sparkles, not flashes), `paint`, `dip`, `cloth` (choose cut, fabric, pattern, trim), `stamp`, `sew`, `string` (beads), `ice` (cake), `test` (switch it on and see it work). Any honest movement counts; tapping always works; nothing locks; no wrong result.
- A **project** is a list of steps built from a seed, a level and what was chosen, 60 to 120 s, always different. Beginning (what is it? a customer or a plan as a picture), middle (hands on), end (it wakes up and is used outside: it drives, floats, is worn).
- **Two at once:** each child has a half of the work on their own side; neither waits. Alone, one does both halves.
- **Leave any time** with the big arrow; the draft is kept.
- What is made is saved in `is.made` (kind, choices) and turns up in the world: on the hero, at home, on friends, on the ferry.

## 4. How it grows

`is.grow`: each isle has stages 0..3. Wishes are declared with the stage they belong to. When most wishes of a stage are true, the isle **blooms**: for a few seconds the camera shows a new part of the place rise (a street, a jetty, a fair), new friends move in, new wishes and tools appear. After stage 3 there are **endless wishes** drawn from templates (haul this there, build that, dress me for...), so there is always something new. Workshop projects have quiet levels 1 to 5: more parts, tools, cloths and combinations, never less help. No number, bar or lock is ever shown. Heroes gain toys for good (snow blade, trailer, crane arm, paint sprayer, wings of cloth, a lasso of ribbon), which open more ways to play on every isle; no wish depends on one from another isle.

Depth target: about 12 wishes and 2 workshops with 3 or more project families per isle, plus endless wishes; at least 4 hours before the hand-made part runs out.

## 5. Learning, lightly

Lives inside wishes and workshops, from `src/learn/curriculum.ts` (seeded from the classic `src/content/curriculum.json`) and the grown-up panel. Player two: count 1 to 5 things to haul (dots and numeral), colours, shapes that fit, their printed name on the plate. Player one: first sounds on parcels to deliver, short words on signs and cakes, sums as loads to put together, repeating patterns in bunting and beads. Style (cozy, mixed, school) sets how many. Help climbs by itself; never a wrong noise.

## 6. Evening and home

About ten to twelve minutes in, afternoon turns to dusk, lanterns rise, friends gather (as now), and the ferry glows. Sailing home leads to **bedtime**: truck into the garage and under its blanket, unicorn into the tower and crown on the hook, windows warm, stars. It rests, with a calm "morning" sun picture to go on. They may also stay up as long as they like. Optional limit in the grown-up panel, off by default.

## 7. Shell

Title with three live cards (unicorn, both, truck); menu (keep playing, who plays, map, sound, morning/evening); grown-up panel behind a three-second hold: names, sides, style, letters/words/sums, sound, reduce motion, limit, start fresh, **classic game**. Installable, offline, no network at runtime. The classic board game stays at `classic/`.

## 8. Limits that hold everywhere

- iPhone 12 at 60 fps: at most 100 draw calls and 150k triangles in any view, step under 3 ms on a desktop core, no allocation in `update`/`draw`, resolution scales itself. A workshop: at most 60 calls, 80k triangles.
- Touch targets at least 72 px on a 667 x 375 screen, 16 px apart, clear of notch and home bar.
- Every state survives closing the page. An old or odd save breaks nothing.
- A new thing is finished only when a **real held finger in real time** has played it from the title (`tests/play.mjs` style), in one and two player mode, and somebody has looked at the pictures.

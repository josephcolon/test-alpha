# The workshop (src/bench)

A small 3D room with its own scene and camera, where one or two children make a thing in 5 to 7 hands-on steps.
A project is one declarative file. `projects/cake.ts` is the short example; `garage.ts` and `tower.ts` are the
full-size ones.

## For the engine: opening a workshop

```ts
import { openBench, hasDraft, applyLook, type BenchHost } from './bench/index.ts';

const bench = openBench(host, {
  project: 'truck-garage',      // 'dressing-tower', 'cake', or anything registered
  players: 2, left: 'unicorn',  // who sits on the left; with players: 1 give `solo` instead
  seed, level: 3,               // level 1 to 5, never shown
  done(result) { ... },         // once, after the last step
  leave() { ... },              // the big arrow; the draft is already saved
});
```

| Call | When |
| --- | --- |
| `update(dt)` | each fixed step, instead of the island |
| `draw()` | each frame, instead of the island's picture |
| `resize()` | when the layer changes size |
| `leave()` | to close from outside (also when the page hides): saves the draft and calls `leave` |
| `saveDraft()` | saves without closing; it also happens by itself every second or so while something changes |
| `dispose()` | after `done` or `leave`: frees everything and takes the buttons away |

Call `dispose()` on the next step, not inside `done` or `leave`.

In the game all of this is done by `src/app/workshop.ts`; an isle only writes `is.bench.at(door, projectId)`.
Several projects behind one door: `is.bench.at(door, ['truck-garage', 'workbench'])`. The room then opens with each of them on a
round stand (`chooser.ts`), one touch takes one, the half-made one comes first. Ids that are not registered are left out with a
warning. `poster(host)` of a `ProjectDef` is its model there (any size); without it `show({})` is taken, so **`show` must look good
with an empty object**, or the hero who `wears` the result; `icon` is the last resort.

Three optional fields of a `ProjectDef` tell the game what to do with a result: `kind` (its name in `is.made`; default the
project id), `wears` (`'truck'` or `'unicorn'`: the result is a look for that hero) and `show(result)` (an object to stand beside
the door). `made(result)` in the options comes at the start of the good-bye, so that a page closed right then loses nothing.

`BenchHost` (types.ts) is all the bench asks of the game:

| Field | Meaning |
| --- | --- |
| `renderer`, `layer` | the shared WebGL renderer; an element exactly over the canvas |
| `sound.play / define / unlock` | the game's sound; the bench defines its own voices as `bench:*` and also plays the game's `tap`, `whoosh`, `honk` and `whinny` |
| `rig(who)` | a NEW copy of a hero model (`Rig` of src/play/models.ts fits); the bench owns and frees it |
| `look(who)` | the saved look, or null |
| `save.get / set` | keys `bench:draft:<project>` and `bench:lately:<project>:<list>` |
| `reduced` | reduced motion |

## Looks: wearing the result anywhere

`truck-garage` returns a `TruckLook`, `dressing-tower` a `UnicornLook`. Both are plain JSON. Save them, then:

```ts
const worn = applyLook('truck', rig, savedLook); // null when there is no look
worn?.update(dt);                                // each step, after the hero moved: cloth trails behind
worn?.dispose();                                 // before applying another one
```

Odd or old JSON is read leniently: unknown parts are left out. The hat goes into the rig's `hat` slot and garments
on its `body`, so an older wardrobe must not fill the same places at the same time.

## A new project

```ts
export const kite: ProjectDef = {
  id: 'kite', who: 'truck', room: 'garage',
  build(b) {
    const kite = new Group();
    b.table.add(kite); // stand things on b.table; it is freed for you
    const shot: Shot = { at: [0, 1.2, 0], yaw: 0, pitch: 0.3, w: 2.4, h: 1.5 };
    return {
      steps: [
        dip(b, { id: 'color', icon: 'cake', shot, on: kite, at: [0, 1.2, 0],
          items: () => b.vary('color', HUE_IDS, 5).map((h) => drop(h)),
          rise: (item, k) => tint(item, k) }),
        // ... 4 to 7 steps, ending with test()
      ],
      result: () => ({ color: b.store.color }),
    };
  },
};
registerProject(kite);
```

Rules that keep it good:

- Vary with `b.vary(key, list, n)`: it leaves out what came up lately and stays the same when a draft is opened.
  `b.order` and `b.used` do the same for plans of steps. Use `b.rng` for anything else, never `Math.random`.
- Colours come from `b.varyHues(key, hues, n)` (`hues` are `{ id, hex }`): like `vary`, but each looks clearly different, so there are never three blues in one tray.
- Keep choices in `b.store` (plain JSON). Everything in it is in the draft.
- `show`, `put` and `end` get `instant`: true when a draft is opened. Then only show the state, without sound or motion.
- Read `b.level` for more parts and tools, never for less help. Read `b.players` to give each half its own places.
- Small previews in a tray need a body that reads at 60 px: garments sit on a little white unicorn (`dummy()` in tower.ts). Pale things show on the darker hollow.
- `Shot` w and h must fit the thing with its surroundings; the tray's room is already taken off.
- At most 60 draw calls and 80 000 triangles, mirror and shadows included. Join static shapes in one `Builder`.
- A material made for one project needs `userData.own = true`, so that it is freed. A mesh that shares its geometry
  with something else needs `userData.shared = true`.

## Step kinds (steps/index.ts)

| Kind | The job | Main options |
| --- | --- | --- |
| `bolt`, `screw` | turn out or in | `nuts()`, `dir`, `dish(i)` |
| `hammer`, `pump`, `sand`, `saw`, `comb` | work at spots | `spots()`: `on, at, out, r, need, half, path, show(p, kick), end` |
| `weld`, `sew`, `snip`, `ice`, `curl` | work along a line | `on, path(t, out), cover(a, z), need, end` |
| `fit` | parts to places | `items(), places(), put(place, item, instant), once, all, end` |
| `pick`, `cloth` | one thing, many versions | `items(), on, at, show(item, instant)` |
| `dip` | colour that creeps up | `items(), on, at, rise(item, front)` |
| `string` | beads on a string | `items(), slots, slot(i), open(half), bead(item)` |
| `paint` | spray freely | `target` (a `Coat`), `colors`, `items()` |
| `stamp` | press shapes | `items(), surface(x, y, out), middle, place(i), show(prints), first, max` |
| `test` | switch it on and play | `lever, start(), run(t, dt, push), cheer, hop(), beat(i)` |

`effort(b, {...})` and `line(b, {...})` are the general forms, for a new tool from tools.ts.
Tray items come from items.ts: `pot`, `drop`, `tile`, `stamper`, `swatch`, `model`. An item id is `group:name`; a place
holds one of each group, so a dress can have a fabric and a colour.

What every kind gives you without asking:

- **Never dull**: however many places a step has and whatever `need` says, one child has it done after about 4 touches at levels 1 and 2 and 9 later (one for each spot at least) (`mostWork` in effort.ts); `loom`, `knit`, `drive` and `pipes` keep to it too. `need` only shares the work out.
- **Work steps**: a tap is one notch (three by default). Any movement counts, in any direction. Holding works by itself.
- **Choosing steps**: a tap sends the thing to its place, and so does letting go anywhere. Let go right at a place and it goes there.
  Nobody ever chooses for the child: the hand shows how, and the step waits. Only `once` parts that each have exactly one place left are put in by the friend.
- **What now?** A card at the top holds the picture of the step and what to do in three words at most (`words.ts`, by the step's icon: a new
  icon needs its words there). From the first moment exactly one thing glows for each child, in that child's colour, and after 0.8 s a hand shows
  the motion on it. Both wait while the child works (`PATIENCE` in bench.ts), and come at once when a finger hits nothing. After free making it is the tick that calls.
- **A long pause**: the friend helps until it is done (work only, never a choice).
- **Two children**: each finger belongs to the half it came down on. A child who is finished may help on the other side.
  Choices are dealt out evenly: with an odd number one thing is left out, so both trays hold the same count. `once` parts are all dealt.
- **What one child made stays**, whatever the other one presses (`tests/bench.mjs share`). Places, parts to paint, stamps and lines belong to whoever filled them. So a
  step where only one thing fits needs **two jobs**: give the children different groups (`thing:` to the one, `hue:` to the other, both `half`) or a place each (a tool in front, one behind).
  A child that has not had its turn yet still sees its hand when the other one is ready (`Step.idle`).
- **Two hands for one thing** stand side by side in the colours of the two children, never on top of one another.
- **It works!** `test` and `finale` open rays behind the thing, let it hop three times (`hop` gives the object, `beat` adds a horn or puffs) and throw paper stars for about three seconds (`steps/party.ts`).
- **The top 72 px** belong to the card and the row of steps beside it. Nothing that is to be touched may lie there (`tests/bench.mjs brief`).
- **Every tap leaves a trace.** After each blow, stroke or turn something looks different and stays so, also with the tool out of the way: a wedge slides sideways, a stone gapes. What moves straight towards or away from the eye is not seen (`tests/bench.mjs trace`).
- **Leaving with two**: the arrow leaves at once when the other child has not touched anything for 5 s. Otherwise that child gets a second
  arrow (`data-tap="bench-exit-too"`) on its side; pressing it, or 5 s of rest, agrees; working on, by whoever asked, takes it back.
- **Free steps** end with the green tick; with two, both say so, or one does and the other has stopped for a while (6 s, or 10 s when it has not had its turn). While a pressed tick waits, the friend's face stands beside it. Whoever has pressed gets no hand any more; the other one's tick gets it a second later.

### More kinds, for machines

| Kind | The job | File |
| --- | --- | --- |
| `drive` | turn a wheel (`turn`), work a lever (`rock`), pull and let spring back (`pull`), `need` times | `steps/drive.ts` |
| `cover` | plane, sweep, spread: every place the hand has been is done | `steps/surface.ts` |
| `tint` | a pot in the hand, and whole parts take the colour | `steps/surface.ts` |
| `pipes` | turn pieces until water runs from end to end | `steps/links.ts` |
| `wires` | plugs into lamps, each lights up in the colour of its plug | `steps/links.ts` |

`pieces.ts` has gears, pipes, cables, `flatten` and `scrap`, and readers for odd saves; `kit.ts` more tools for the hand; `moreRooms.ts`
the barn, boathouse, snow shed, hall and den. `b.friend.seat = object` makes the friend hop on and ride along (null lets it off).
What only one machine needs (gearbox, water, grabbers) is in `projects/machines/`.

### Machines outside

`outside: 'farm'` in a project says that a toy of that isle uses the result, so it is not also shown beside the door.
`src/toys/machines/` has them: `ride.ts` is a made machine that can be driven by either hero, `index.ts` what it does on the way
(tractor: ploughs, sows, waters, harvests; snow machine: prints its pictures; crane: lifts what lies about), and `sail.ts` puts
the made boat in the place of a boat of the scenery. Each costs one drawing call and about 1200 triangles (prints: one more a kind).

## Trying it

```sh
ISLAND_OUT=/tmp/bench npx vite build --config tests/bench.vite.mjs
npx vite preview --config tests/bench.vite.mjs --outDir /tmp/bench --port 6102 --strictPort
```

Open `/bench-dev.html?project=dressing-tower&players=2&level=4&seed=7`. More: `solo`, `left`, `fresh`, `keep` (drafts survive
a reload), `calm` (reduced motion), `idle` (opens nothing), `manual` (no clock; `__bench.step(sec)`), `q` (pixel ratio).

`node tests/bench.mjs [part ...]` plays everything with real pointer events: `tap swipe scribble hold drop two idle draft
mash budget live share brief trace`. `trace`: every tap that counts leaves something one can still see. `share`: nobody undoes what the other made. `brief`: no step drags on, nothing lies under the card, hands stand apart. `BENCH_BROWSER=webkit` runs it in WebKit (not `budget` and `live`). Every kind of hand must finish every step of every project. `idle` touches nothing, except one tap at a time where a choice waits for more than a minute.
`BENCH_URL` is the page, by default `http://127.0.0.1:6102/bench-dev.html`. The margins are thin: 60 of 60 calls (garage, paint) and 79k of 80k triangles (tower, hat). A new project is added to `PROJECTS` there.

## Crafts: cloth, clothes, jewels, cake

`projects/crafts.ts` lists `weaving`, `knitting`, `fashion-house` and `jeweller`; `cake` stands beside them. Each is a plan of
4 to 7 jobs drawn by `planJobs(b, all, always, [n per level])` (`crafts/parts.ts`), kept in the draft.

**Own cloth.** What is woven or knitted is a small picture of stitches (`looks/own.ts`: `Own { id, fabric, w, h, px, hues }`) and goes
onto a shelf shared by all projects, at most twelve, newest first (`fabrics.ts`):

| | |
|---|---|
| `ownFabrics(save)`, `keepFabric(save, own)` | read the shelf, put cloth on it (`b.host.save`, or `is.global` outside) |
| `ownChoice(b, n)` | up to `n` of them, the same ones again when a draft is taken up |
| `ownSwatch(own, mats)` | a cushion for the tray, id `own:<id>` |
| `garment.own`, `collar.own`, `outfit.own` | cut from it; it wins over `fabric`, `hex` and `print`. Set it to `null` when another cloth is chosen |
| `ownBoard`, `hanging`, `stitched` | show it: outside in toy material, on the bench as real cloth, on any surface |

**Who wears it.** `ProjectDef.home(is, result)` is called once when the work is kept. It dresses somebody and may return the hero to
look at. Friends: `is.folk.dress(kind, outfit)` (`looks/outfit.ts`, kept for the journey, no extra draw call, light clothes when the
camera is far away). Heroes: `is.looks.set(who, withCraft(is.looks.get(who), { cap | neck | tiara | flag }), true)`.
`b.host.friends?.()` names the friends of this isle; ask for them first, so that the result is met outside the door.

**Steps** of these projects, free for others (`steps/`): `loom`, `knit` (grid.ts), `profile` (pull a line into shape, `twin` mirrors it),
`scribe` (scratch lines that repeat round a middle), both draw.ts, and `mix` (drops and a spoon make a new colour; `mixedId(hex)` turns
it into a hue id that `hexOf` understands).

**Helpers** (`crafts/`): `Animal` and `Hero` stand on the bench and wear things, `finale` is the last step (one touch, it is worn, all
are glad), `tintTray(b, ['fab'], hex, hex2)` lets the samples in the tray take the chosen colour, `bakery.ts` builds cakes and slices,
`stones.ts` geodes, dull shells and bending wire, `atelier.ts` paper patterns, bolts and the sewing machine. Rooms: `wool`, `salon`, `gems`.

`BENCH_ONLY=cake,weaving node tests/bench.mjs tap` plays only those; `node tests/crafts.mjs` makes each in the real game and looks who wears it.

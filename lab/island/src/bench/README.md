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
| `test` | switch it on and play | `lever, start(), run(t, dt, push), cheer` |

`effort(b, {...})` and `line(b, {...})` are the general forms, for a new tool from tools.ts.
Tray items come from items.ts: `pot`, `drop`, `tile`, `stamper`, `swatch`, `model`. An item id is `group:name`; a place
holds one of each group, so a dress can have a fabric and a colour.

What every kind gives you without asking:

- **Work steps**: a tap is one notch (three by default). Any movement counts, in any direction. Holding works by itself.
- **Choosing steps**: a tap sends the thing to its place, and so does letting go anywhere. Let go right at a place and it goes there.
  Nobody ever chooses for the child: the hand shows how, and the step waits. Only `once` parts that each have exactly one place left are put in by the friend.
- **A pause**: the next thing glows, then a small hand shows the motion, then the friend helps until it is done (work only, never a choice).
- **Two children**: each finger belongs to the half it came down on. A child who is finished may help on the other side.
  Choices are dealt out evenly: with an odd number one thing is left out, so both trays hold the same count. `once` parts are all dealt.
- **Leaving with two**: the arrow leaves at once when the other child has not touched anything for 5 s. Otherwise that child gets a second
  arrow (`data-tap="bench-exit-too"`) on its side; pressing it, or 5 s of rest, agrees; working on, by whoever asked, takes it back.
- **Free steps** end with the green tick; with two, both say so, or one does and the other has stopped for a while.

## Trying it

```sh
ISLAND_OUT=/tmp/bench npx vite build --config tests/bench.vite.mjs
npx vite preview --config tests/bench.vite.mjs --outDir /tmp/bench --port 6102 --strictPort
```

Open `/bench-dev.html?project=dressing-tower&players=2&level=4&seed=7`. More: `solo`, `left`, `fresh`, `keep` (drafts survive
a reload), `calm` (reduced motion), `idle` (opens nothing), `manual` (no clock; `__bench.step(sec)`), `q` (pixel ratio).

`node tests/bench.mjs [part ...]` plays everything with real pointer events: `tap swipe scribble hold drop two idle draft
mash budget live`. `BENCH_BROWSER=webkit` runs it in WebKit (not `budget` and `live`). Every kind of hand must finish every step of every project. `idle` touches nothing, except one tap at a time where a choice waits for more than a minute.
`BENCH_URL` is the page, by default `http://127.0.0.1:6102/bench-dev.html`. The margins are thin: 60 of 60 calls (garage, paint) and 79k of 80k triangles (tower, hat). A new project is added to `PROJECTS` there.

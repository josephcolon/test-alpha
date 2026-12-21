# Mute audit

The rule (CLAUDE.md, Sound): nothing depends on sound. Every instruction is a caption plus an animated demonstration, and every audio cue has a visible twin.

This audit looks at every screen a child sees, with the sound off, and asks one question: **what tells a child what to do?** Most players cannot read yet, so a caption alone does not count. Something has to move or glow on the thing they should touch.

## How the screens were made

- `node scripts/screens.mjs` (after `npm run build`). It runs the production build through `vite preview` in WebKit at 844x390, device scale 1, at real speed (no `?fast`). It writes the PNGs and `screens.json` into `docs/screens/`. `screens.json` lists what was visible in each frame: captions, the demo hand, glowing targets and button states.
- The script fast-forwards with `?fast=1`, then reloads the same saved trip at real speed. A trip resumes in the same turn, and an open activity restarts from the beginning.
- **Every activity is left alone on purpose**, so the whole help rhythm shows: as it opens, the hand showing how (about 3 s), the hint (about 10 s: the answer glows and the hand taps it) and "let's do it together" (about 18 s). Two choosers were shot after one deliberate wrong tap instead.
- Trips used: mixed seed 4 (the board, car wash, decorate, load the truck, crown pattern, breath, arrival, keepsake, rest), mixed seed 1 (fix the truck, sound gems, dump it, rainbow), school seed 2 (find your name, royal add-up, colour garage, word bridge). There is also a 390x844 portrait frame.
- A still frame can land between two hand gestures. The hand loops on every waiting screen (title 3.2 s, GO 4 s, hop 2.6 s, arrival 3.6 s), so a frame without the hand is not a missing hand. The "hand" column says whether the hand gestures on that screen, not only whether it is in that one frame.

## Screens

| Screen | What tells a child what to do with the sound off | Verdict |
| --- | --- | --- |
| [01 title, first run](screens/01-title-first-run.png) | Both big buttons glow with a soft ring. The caption is only the title for 1.8 s, and the hand starts 2.6 s in. | pass |
| [02 title, hand](screens/02-title-hand.png) | The hand taps each unbuckled button in turn; both glow; caption "Buckle up. Tap your button." | pass |
| [03 ride picker](screens/03-ride-picker-hand.png) | Three big ride cards. After 5 s with no tap the hand taps one. It closes by itself after 12 s and changes nothing (decision 39). | pass |
| [04 one buckled](screens/04-title-one-buckled.png) | A check mark and belt on the buckled button. The other button still glows and the hand keeps showing it. | pass |
| [05 ride alone offered](screens/05-title-solo-offered.png) | After 6 s the buckled button glows again, and the hand shows it after the empty seat. | pass |
| [06 announce: who starts](screens/06-announce-starts.png) | Nothing to do. The card shows the starter's own ride big, then a second card shows the other player's. Both check marks stay on. | pass |
| [08 off we go](screens/08-announce-off-we-go.png) | Nothing to do. A caption only, then the first turn starts by itself. | pass |
| [09 GO, first turns](screens/09-await-go.png) | Only the roller's button is awake: it glows, shows "GO" and its ride, and the hand taps it at 1.8 s. The other sleeps (grey, "zz"). The name banner shows whose turn it is. | pass |
| [10 GO, still waiting](screens/10-await-go-reminder.png) | Glow and hand loop (every 4 s), plus the caption "Tap your big button." at 9 s. It waits for ever, as it should. | pass |
| [11 the roll](screens/11-rolling.png) | Nothing to do. The button grows and shows dots and the number. | pass |
| [12 tap to hop](screens/12-await-hop.png) | The hand taps the middle of the roller's half (0.5 s in on the first turns, 2.6 s later). The roll stays on the button as a tracker, and a hop is taken by itself after 5 s. | pass |
| [13 hop count](screens/13-hop-count.png) | The count pops above the convoy and a dot on the button turns gold: the visible twin of the counting voice. | pass |
| [15 player one's roll](screens/15-await-hop-p1.png) | Same as 12. The roll is two jewel groups and the sum ("2 + 1"). | pass |
| [17 star stop](screens/17-star-announce.png) | Nothing to do. The convoy stops, the star lifts, and a card shows the owner's ride beside a star in their colour. Both buttons sleep. | pass |
| [19 star earned](screens/19-star-earned.png) | Nothing to do. The star turns gold and flies to its rail slot. | pass |
| [20 almost home](screens/20-almost-home.png) | Nothing to do. A caption, and the lit road shows how far is left. | pass |
| [21 a later turn](screens/21-golden-hour-go.png) | From the third turn on, the hand comes at 7 s instead of 1.8 s. Until then the glowing GO button and the name banner say whose turn it is. | pass |
| [22 dusk, last turn](screens/22-dusk-go.png) | Same as 21, at dusk. | pass |
| [30 car wash: start](screens/30-car-wash-1-start.png) | The muddy truck is the whole target; the caption names it. | pass |
| [30 car wash: show how](screens/30-car-wash-2-show-how.png) | The hand scrubs a patch of mud and bubbles appear. | pass |
| [30 car wash: hint](screens/30-car-wash-3-hint.png) | The hand keeps scrubbing; each scrub clears a patch. | pass |
| [30 car wash: finishes](screens/30-car-wash-4-together.png) | It finishes the wash by itself; the star still comes. | pass |
| [31 decorate: start](screens/31-decorate-1-start.png) | Three big round choices under the unicorn. Every choice is right. | pass |
| [31 decorate: show how](screens/31-decorate-2-show-how.png) | The hand glides over the choices. | pass |
| [31 decorate: hint](screens/31-decorate-3-hint.png) | A hint gesture at 8 s (between gestures in this frame), then an automatic pick at 14 s (decision 75). | pass |
| [31 decorate: picked](screens/31-decorate-4-together.png) | The picked mane glows and the unicorn wears it. | pass |
| [32 load the truck: start](screens/32-load-truck-1-start.png) | The sign shows "2" and two dots, and there are two empty dashed spaces on the trailer. | pass |
| [32 load the truck: show how](screens/32-load-truck-2-show-how.png) | The hand taps a crate. | pass |
| [32 load the truck: hint](screens/32-load-truck-3-hint.png) | The next crate glows and the hand taps it. | pass |
| [32 load the truck: together](screens/32-load-truck-4-together.png) | The hand loads the crates one counting beat apart, and a big count pops on each. | pass |
| [33 crown pattern: start](screens/33-crown-pattern-1-start.png) | The pattern on the crown, a dashed empty gem, and two choices. The gems differ in shape as well as colour (decision 70). | pass |
| [33 crown pattern: show how](screens/33-crown-pattern-2-show-how.png) | The hand glides over the choices without giving the answer away. | pass |
| [33 crown pattern: hint](screens/33-crown-pattern-3-hint.png) | The answer glows and the hand taps it. | pass |
| [33 crown pattern: together](screens/33-crown-pattern-4-together.png) | The hand puts the gem in the gap. | pass |
| [34 breath: start](screens/34-breath-1-start.png) | Both buttons glow; the hand presses and holds one (1.5 s), alternating between the two every 3.2 s. | pass |
| [34 breath: breathe in](screens/34-breath-2-show-how.png) | Glowing buttons; the hand's hold loops. With nobody holding, the lantern swells by itself after 6 s. | pass |
| [34 breath: lantern](screens/34-breath-3-hint.png) | The lantern swells and its glow brightens: the visible twin of the breath sound. | pass |
| [34 breath: second breath](screens/34-breath-4-together.png) | The buttons glow again for the second breath. It goes ahead by itself after 3.5 s. | pass |
| [40 arrival: park](screens/40-arrive-garage-wait.png) | Only player two's button is awake: it glows and shows a little house, and the hand taps it from 2.6 s. It goes ahead by itself after 8 s. | pass |
| [42 arrival: stable](screens/42-arrive-stable-wait.png) | The same for player one; the hand taps the button. | pass |
| [44 stars come home](screens/44-arrive-stars.png) | Nothing to do. The rail's stars fly to the roof. | pass |
| [45 home together](screens/45-home-together.png) | Nothing to do. The windows glow, and two open hands meet on the path: the visible "high five" (decision 50). | pass |
| [46 keepsake](screens/46-keepsake.png) | The card stands at the picker's end, in their colour and in place of their button, with three big tiles. | pass |
| [47 keepsake: hand](screens/47-keepsake-hand.png) | The hand taps a tile. With no tap it picks the middle one after 15 s. | pass |
| [48 rest](screens/48-rest.png) | Nothing to do and no buttons at all. The picked keepsake stands by the house. | pass |
| [49 resting road](screens/49-resting-road.png) | Dusk, both buttons asleep ("zz"), and nothing glows. Nothing invites a tap. | pass |
| [50 fix the truck: start](screens/50-fix-truck-1-start.png) | A dashed shape on the truck and two shape tiles; one of them matches it. | pass |
| [50 fix the truck: show how](screens/50-fix-truck-2-show-how.png) | The hand glides over the tiles. | pass |
| [50 fix the truck: hint](screens/50-fix-truck-3-hint.png) | The answer glows and the hand taps it. | pass |
| [50 fix the truck: together](screens/50-fix-truck-4-together.png) | The tile flies into the dashed space. | pass |
| [51 sound gems: start](screens/51-sound-gems-1-start.png) | A clear picture (a duck) and three letter gems. On mute the child names the picture to themselves; the word is never written, because that would give the answer away. | pass |
| [51 sound gems: after a wrong tap](screens/51-sound-gems-2-wrong.png) | The wrong gem wobbled and faded. No X, no sound needed, no other mark. | pass |
| [51 sound gems: hint](screens/51-sound-gems-3-hint.png) | The answer glows and the hand taps it. | pass |
| [51 sound gems: together](screens/51-sound-gems-4-together.png) | The hand taps the answer. | pass |
| [52 dump it: start](screens/52-dump-it-1-start.png) | A full dump truck as the target, with the caption. | pass |
| [52 dump it: show how](screens/52-dump-it-2-show-how.png) | The hand taps the dump bed. | pass |
| [52 dump it: hint](screens/52-dump-it-3-hint.png) | Each tap tips the bed further and dirt falls out. | pass |
| [52 dump it: done](screens/52-dump-it-4-together.png) | The dirt becomes a hill with a flag. | pass |
| [53 rainbow: start](screens/53-rainbow-1-start.png) | A big empty arch over two clouds. The unpainted stripes are very faint until the hand paints the first one at about 2 s (see note 3). | pass |
| [53 rainbow: show how](screens/53-rainbow-2-show-how.png) | The hand taps a stripe. | pass |
| [53 rainbow: hint](screens/53-rainbow-3-hint.png) | The outer stripe is painted and the hand shows the next one. The rest fill by themselves 15 s after the first tap. | pass |
| [60 find your name: start](screens/60-find-name-1-start.png) | Two cars with number plates; one plate shows the player's printed name. | pass |
| [60 find your name: show how](screens/60-find-name-2-show-how.png) | The hand glides over the plates. | pass |
| [60 find your name: hint](screens/60-find-name-3-hint.png) | The right car glows and the hand taps it. | pass |
| [60 find your name: together](screens/60-find-name-4-together.png) | The plate lights up in the player's colour, one letter at a time. | pass |
| [61 royal add-up: start](screens/61-royal-add-up-1-start.png) | The sum as numerals and as jewels on two cushions, a "?" and three number tiles. | pass |
| [61 royal add-up: show how](screens/61-royal-add-up-2-show-how.png) | The hand glides over the tiles. | pass |
| [61 royal add-up: hint](screens/61-royal-add-up-3-hint.png) | The jewels are counted with a number on each (the visible twin of the counting voice), then the answer glows and the hand taps it. | pass |
| [61 royal add-up: together](screens/61-royal-add-up-4-together.png) | The "?" becomes the answer. | pass |
| [62 colour garage: start](screens/62-color-garage-1-start.png) | An orange car and two doors, each with a coloured dot. | pass |
| [62 colour garage: after a wrong tap](screens/62-color-garage-2-wrong.png) | The wrong door and its dot faded. | pass |
| [62 colour garage: hint](screens/62-color-garage-3-hint.png) | The matching door glows and the hand taps it. | pass |
| [62 colour garage: together](screens/62-color-garage-4-together.png) | The hand taps the door, then the car drives in. | pass |
| [63 word bridge: start](screens/63-word-bridge-1-start.png) | A word on the sign, a gap in the bridge, and two planks. Matching the word is a visual task. | pass |
| [63 word bridge: show how](screens/63-word-bridge-2-show-how.png) | The hand glides over the planks. | pass |
| [63 word bridge: hint](screens/63-word-bridge-3-hint.png) | The right plank glows and the hand taps it. | pass |
| [63 word bridge: together](screens/63-word-bridge-4-together.png) | The plank drops into the gap. | pass |
| [90 portrait](screens/90-portrait.png) | A drawn phone turning sideways, with arrows, and a caption. | pass |

Two screens are not in the folder, to keep it near 6 MB. They were seen during the audit and match their neighbours: the second announce card (the other player's ride, "starts next time") and the arrival right after each tap. A plain hop that stalls is covered by row 12.

## Result

**No screen depends on sound.** On every waiting screen, something glows on the target (`rh-glow` / `is-hint`) and the demo hand taps it, on top of the caption. Every counted or spoken number has a drawn twin: the roll on the button, the count pop, the gold dots, the load-the-truck sign, the numbered jewels. Every activity reaches "let's do it together", or finishes by itself, with no input at all, and the star is always awarded. A wrong tap shows only the wobble and fade, with nothing red and no X. On screens with nothing to do, the buttons sleep (grey, "zz") and nothing glows, so a child is never invited to tap and then ignored.

Notes. None of these break the mute rule, so I fixed none of them; they are for the lanes that own the files:

1. **After an arrival tap, the instruction caption stays up for about 3 s.** After player two taps, "Jojo, park the truck." stays until the blanket beat replaces it; "Lina, walk your unicorn home." does the same until the crown beat. The button already sleeps, so nothing invites a second tap. If it is wanted, it is a one-line change: hide the caption in `awaitTap`'s `start()` in `src/game/arrive.ts`. That file is the director's lane.
2. **Captions are in sentence case** ("Road Home.", "Buckle up. Tap your button."). CLAUDE.md says text is "lowercase by default". If that means all lowercase, it is a change to `voice-lines.json` or the caption CSS, and nothing about it is mute-specific.
3. **The unpainted rainbow stripes are very faint** (cream on cream) for the first 2 s, before the hand paints the first one. A slightly stronger stripe outline would make the target clear before the hand arrives (`src/activities/draw-lina-b.ts`).
4. The muted-speaker icon next to the lock (audio unavailable in headless WebKit) appears in some frames and not others. It is a grown-up indicator; children are not asked to read it.

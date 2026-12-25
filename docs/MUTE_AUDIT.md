# Mute audit

The rule (CLAUDE.md, Sound): nothing depends on sound. Every instruction is a caption plus an animated demonstration, and every audio cue has a visible twin.

This audit looks at every screen a child sees, with the sound off, and asks one question: **what tells a child what to do?** Most players cannot read yet, so a caption alone does not count. Something has to move or glow on the thing they should touch.

## How the screens were made

- `node scripts/screens.mjs` (after `npm run build`). It runs the production build through `vite preview` in WebKit at 844x390, device scale 1, at real speed (no `?fast`). It writes the PNGs and `screens.json` into `docs/screens/`. `screens.json` lists what was visible in each frame: captions, the demo hand, glowing targets and button states. The PNGs were then reduced to 256 colours to keep the folder small (`mogrify -dither None -colors 256 PNG8:*.png`).
- The script fast-forwards with `?fast=1`, then reloads the same saved trip at real speed, which resumes in the same turn.
- **The first step of every stop is left alone for ten seconds** (`-1-start`, `-2-hint`), so the help shows. The rest is played, with a picture of up to three later steps and of the ending (`-9-end`). Sound gems is shot after one deliberate wrong tap instead (`-2-wrong`).
- Trips used: mixed seed 1 (the board, workbench, paint mixing, car wash, rainbow, breath, arrival, treehouse, rest), mixed seed 5 (wheel shop, sound gems, truck workshop, print shop), mixed seed 65 (find your name, word bridge, panel shop, outfit studio), school seed 25 (load the truck, royal add-up, fix the truck, crown pattern), mixed seed 8 (dump it) and mixed seed 15 (colour garage): all nineteen stops and the breath. There is also a 390x844 portrait frame.
- A still frame can land between two hand gestures. The hand loops on every waiting screen (title 3.2 s, GO 4 s, hop 2.6 s, arrival 3.6 s), so a frame without the hand is not a missing hand. The "hand" column says whether the hand gestures on that screen, not only whether it is in that one frame.

## Screens

| Screen | What tells a child what to do with the sound off | Verdict |
| --- | --- | --- |
| [01 title, first run](screens/01-title-first-run.png) | Three big pictures: the unicorn, both, the truck. One glows. The caption is only the title for 1.8 s, and the hand starts 2.6 s in. | pass |
| [02 title, hand](screens/02-title-hand.png) | The hand taps the glowing picture. Each picture shows exactly who will ride. | pass |
| [02b one player](screens/02b-title-one-player.png) | One big button glows with an open belt; caption "Buckle up. Tap your button." The way back is a picture of the two riders with an arrow. | pass |
| [03 ride picker](screens/03-ride-picker-hand.png) | Three big ride cards. After 5 s with no tap the hand taps one. It closes by itself after 12 s and changes nothing (decision 39). | pass |
| [04 one buckled](screens/04-title-one-buckled.png) | A check mark and belt on the buckled button. The other button still glows and the hand keeps showing it. | pass |
| [06 announce: who starts](screens/06-announce-starts.png) | Nothing to do. The card shows the starter's own ride big, then a second card shows the other player's. Both check marks stay on. | pass |
| [08 off we go](screens/08-announce-off-we-go.png) | Nothing to do. A caption only, then the first turn starts by itself. | pass |
| [09 GO, first turns](screens/09-await-go.png) | Only the roller's button is awake: it glows, shows "GO" and its ride, and the hand taps it at 1.8 s. The other sleeps (grey, "zz"). The name banner shows whose turn it is. | pass |
| [10 GO, still waiting](screens/10-await-go-reminder.png) | Glow and hand loop (every 4 s), plus the caption "Tap your big button." at 9 s. It waits for ever, as it should. | pass |
| [10b the menu](screens/10b-menu.png) | Opened with the small pause button. The play arrow glows; the round arrow starts again; the riders lead to the title. A tap outside closes it. | pass |
| [10c start again?](screens/10c-menu-sure.png) | "Keep playing" glows again; the check mark says yes, and is not where the first tap was. | pass |
| [11 the roll](screens/11-rolling.png) | Nothing to do. The button grows and shows dots and the number. | pass |
| [12 tap to hop](screens/12-await-hop.png) | The hand taps the middle of the roller's half (0.5 s in on the first turns, 2.6 s later). The roll stays on the button as a tracker, and a hop is taken by itself after 5 s. | pass |
| [13 hop count](screens/13-hop-count.png) | The count pops above the convoy and a dot on the button turns gold: the visible twin of the counting voice. | pass |
| [15 player one's roll](screens/15-await-hop-p1.png) | Same as 12. The roll is two jewel groups and the sum ("2 + 1"). | pass |
| [17 star stop](screens/17-star-announce.png) | Nothing to do. The convoy stops, the star lifts, and a card shows the owner's ride beside a star in their colour. Both buttons sleep. | pass |
| [19 star earned](screens/19-star-earned.png) | Nothing to do. The star turns gold and flies to its rail slot. | pass |
| [20 almost home](screens/20-almost-home.png) | Nothing to do. A caption, and the lit road shows how far is left. | pass |
| [21 a later turn](screens/21-golden-hour-go.png) | From the third turn on, the hand comes at 7 s instead of 1.8 s. Until then the glowing GO button and the name banner say whose turn it is. | pass |
| [22 dusk, last turn](screens/22-dusk-go.png) | Same as 21, at dusk. | pass |
| [40 arrival: park](screens/40-arrive-garage-wait.png) | Only player two's button is awake: it glows and shows a little house, and the hand taps it from 2.6 s. It goes ahead by itself after 8 s. | pass |
| [42 arrival: stable](screens/42-arrive-stable-wait.png) | The same for player one; the hand taps the button. | pass |
| [44 stars come home](screens/44-arrive-stars.png) | Nothing to do. The rail's stars fly to the roof. | pass |
| [45 home together](screens/45-home-together.png) | Nothing to do. The windows glow, and two open hands meet on the path: the visible "high five" (decision 50). | pass |
| [46 treehouse: pick](screens/46-treehouse-pick.png) | Two pieces on big paper tiles beside the tree. The one whose job it is stands in a warm pool of light. The hand taps a piece. | pass |
| [46 treehouse: fix](screens/46-treehouse-fix.png) | The tree comes close, the hammer hangs over the nail that is next. | pass |
| [46 treehouse: paint](screens/46-treehouse-paint.png) | The pool of light moves to the other player. Paints and cloths lie round the piece; every tap shows on it at once. | pass |
| [46 treehouse: light](screens/46-treehouse-light.png) | Both buttons glow, and each lights a half of the tree. | pass |
| [48 rest](screens/48-rest.png) | Nothing to do and no big buttons for the first six seconds. The treehouse stands in the garden with its lights on, and things from the workbench on the lawn. | pass |
| [48b play again](screens/48b-rest-play-again.png) | A round arrow glows on the big tile; the other shows the riders. Neither has to be pressed. | pass |
| [49 resting road](screens/49-resting-road.png) | Dusk, both buttons asleep ("zz"), and nothing glows. Nothing invites a tap. A line for grown-ups says how to wake it. | pass |
| [90 portrait](screens/90-portrait.png) | A drawn phone turning sideways, with arrows, and a caption. | pass |

### The stops

Each has a caption, a strip of pictures of its steps (the one that is on wears a gold ring), the hand after 2 seconds, the glow and the hand after 8, and "let's do it together" after 8 more. Left alone, every stop ends by itself.

| Stop | Screens | What tells a child what to do with the sound off | Verdict |
| --- | --- | --- | --- |
| Workbench | [start](screens/30-workbench-1-start.png), [hint](screens/30-workbench-2-hint.png), [fit](screens/30-workbench-3-fit.png), [paint](screens/30-workbench-4-paint.png), [try](screens/30-workbench-5-try.png), [end](screens/30-workbench-9-end.png) | The saw lies on a dotted line. Dashed places on the wagon show the size of the missing wheels. The hammer hangs over the next nail. Paints lie beside the thing. At the end it is used. | pass |
| Paint mixing | [start](screens/31-paint-mix-1-start.png), [hint](screens/31-paint-mix-2-hint.png), [mix](screens/31-paint-mix-3-mix.png), [find1](screens/31-paint-mix-4-find1.png), [dip](screens/31-paint-mix-5-dip.png), [end](screens/31-paint-mix-9-end.png) | Two pots, a plus, an arrow and an empty cloud: the question is a picture. The bowl waits for the paint. A dashed pot shows which one is missing. The scarf hangs over the pots it can be dipped in. | pass |
| Car wash | [start](screens/32-car-wash-1-start.png), [hint](screens/32-car-wash-2-hint.png), [soap](screens/32-car-wash-3-soap.png), [rinse](screens/32-car-wash-4-rinse.png), [dry](screens/32-car-wash-5-dry.png), [end](screens/32-car-wash-9-end.png) | The mud is on the truck and the hose points at it. The bubbles in the hand wear a gold ring. Drops, then the cloth, show what is left to do. | pass |
| Rainbow | [start](screens/33-rainbow-1-start.png), [hint](screens/33-rainbow-2-hint.png), [mix2](screens/33-rainbow-3-mix2.png), [paint](screens/33-rainbow-4-paint.png), [find](screens/33-rainbow-5-find.png), [end](screens/33-rainbow-9-end.png) | Two pots under an empty bowl. Unpainted stripes show a faint wash of their colour. Three finds under the rainbow; the unicorn tries on each. | pass |
| Breath | [start](screens/34-breath-1-start.png), [hint](screens/34-breath-2-hint.png), [end](screens/34-breath-9-end.png) | Both buttons glow and the hand presses and holds one. The bubble swells and shrinks: the visible twin of the breath sound. | pass |
| Wheel shop | [start](screens/50-fix-it-wheel-1-start.png), [hint](screens/50-fix-it-wheel-2-hint.png), [patch](screens/50-fix-it-wheel-3-patch.png), [pump](screens/50-fix-it-wheel-4-pump.png), [cap](screens/50-fix-it-wheel-5-cap.png), [end](screens/50-fix-it-wheel-9-end.png) | The visitor rolls in with a sad face, and the broken place comes close. Mud spots, a hole in the shape of its patch, a pump with its handle up, a cap with a spanner on it. | pass |
| Sound gems | [start](screens/51-sound-gems-1-start.png), [wrong](screens/51-sound-gems-2-wrong.png), [gem2](screens/51-sound-gems-3-gem2.png), [gem4](screens/51-sound-gems-4-gem4.png), [finish](screens/51-sound-gems-5-finish.png), [end](screens/51-sound-gems-9-end.png) | A clear picture and three letter gems. The word is written only after the answer, because it would give it away. The wrong gem wobbled and faded. Then the place where the gem can go glows. | pass |
| Truck workshop | [start](screens/52-truck-shop-1-start.png), [hint](screens/52-truck-shop-2-hint.png), [fixwheels](screens/52-truck-shop-3-fixwheels.png), [fixflag](screens/52-truck-shop-4-fixflag.png), [test](screens/52-truck-shop-5-test.png), [end](screens/52-truck-shop-9-end.png) | Three parts on paper tiles; a tap puts one on the truck at once. In the close-up the tool stands on the bolt, screw or nail that is next. The gold tick ends each choice. | pass |
| Print shop | [start](screens/53-print-shop-1-start.png), [hint](screens/53-print-shop-2-hint.png), [ink](screens/53-print-shop-3-ink.png), [next](screens/53-print-shop-4-next.png), [make](screens/53-print-shop-5-make.png), [end](screens/53-print-shop-9-end.png) | Two empty places for two stamps. The colours in the hand wear a ring. The next place in the row is dashed. The clothes to choose from are cut from the cloth just made. | pass |
| Find your name | [start](screens/60-find-name-1-start.png), [hint](screens/60-find-name-2-hint.png), [build](screens/60-find-name-3-build.png), [bolt](screens/60-find-name-4-bolt.png), [paint](screens/60-find-name-5-paint.png), [end](screens/60-find-name-9-end.png) | Two cars with number plates; one shows the printed name. Faint letters show where each tile goes, then two bolts, then paints for the bumper. | pass |
| Word bridge | [start](screens/61-word-bridge-1-start.png), [hint](screens/61-word-bridge-2-hint.png), [plank1](screens/61-word-bridge-3-plank1.png), [plank3](screens/61-word-bridge-4-plank3.png), [top](screens/61-word-bridge-5-top.png), [end](screens/61-word-bridge-9-end.png) | Gaps in the bridge and a cloud with the word or picture. Matching is a visual task. Then paints under the plank just laid, and three things to hang over the bridge. | pass |
| Panel shop | [start](screens/62-fix-it-panel-1-start.png), [hint](screens/62-fix-it-panel-2-hint.png), [oldbulb](screens/62-fix-it-panel-3-oldbulb.png), [wipe](screens/62-fix-it-panel-4-wipe.png), [screwin](screens/62-fix-it-panel-5-screwin.png), [end](screens/62-fix-it-panel-9-end.png) | A dark lamp under a ring with two screws and the screwdriver on the first. The empty socket has the shape of the bulb that fits. Dust spots, then the screws again. | pass |
| Outfit studio | [start](screens/63-outfit-studio-1-start.png), [hint](screens/63-outfit-studio-2-hint.png), [shape](screens/63-outfit-studio-3-shape.png), [cloth](screens/63-outfit-studio-4-cloth.png), [trim](screens/63-outfit-studio-5-trim.png), [end](screens/63-outfit-studio-9-end.png) | Three big cards to choose from. Paint drops mark the parts that have no colour yet. The swatch in the hand wears a gold ring; the arrow with coloured dots brings more. | pass |
| Load the truck | [start](screens/70-load-truck-1-start.png), [hint](screens/70-load-truck-2-hint.png), [tie](screens/70-load-truck-3-tie.png), [drive](screens/70-load-truck-4-drive.png), [unload](screens/70-load-truck-5-unload.png), [end](screens/70-load-truck-9-end.png) | The sign shows the number as a numeral and as dots, and there are as many dashed places on the trailer. The friend at the stall holds up the same number. | pass |
| Royal add-up | [start](screens/71-royal-add-up-1-start.png), [hint](screens/71-royal-add-up-2-hint.png), [order2](screens/71-royal-add-up-3-order2.png), [cake](screens/71-royal-add-up-4-cake.png), [shoes](screens/71-royal-add-up-5-shoes.png), [end](screens/71-royal-add-up-9-end.png) | The sum in the colours of its two groups, dashed places for what is still to come, a basket to tap. Later a "?" and three numerals; the jewels are counted with a number on each. Then an empty cake and four treats. | pass |
| Fix the truck | [start](screens/72-fix-truck-1-start.png), [hint](screens/72-fix-truck-2-hint.png), [wheels](screens/72-fix-truck-3-wheels.png), [nails](screens/72-fix-truck-4-nails.png), [drive](screens/72-fix-truck-5-drive.png), [end](screens/72-fix-truck-9-end.png) | The gap that is asked for glows in its shape. The wheels lie ready, the hammer hangs over the nail, and a friend waits at the end of the road. | pass |
| Crown pattern | [start](screens/73-crown-pattern-1-start.png), [hint](screens/73-crown-pattern-2-hint.png), [finish2](screens/73-crown-pattern-3-finish2.png), [own](screens/73-crown-pattern-4-own.png), [color](screens/73-crown-pattern-5-color.png), [end](screens/73-crown-pattern-9-end.png) | Gems that differ in shape as well as colour, and a dashed empty place. Three big places and three small ones on the own crown: what goes in the big ones follows in the small ones. | pass |
| Colour garage | [start](screens/80-color-garage-1-start.png), [hint](screens/80-color-garage-2-hint.png), [car2](screens/80-color-garage-3-car2.png), [mix](screens/80-color-garage-4-mix.png), [paint](screens/80-color-garage-5-paint.png), [end](screens/80-color-garage-9-end.png) | A car and doors, each with a sample of its colour. Three pots and a tub, then the white car and the brush. | pass |
| Dump it | [start](screens/82-dump-it-1-start.png), [hint](screens/82-dump-it-2-hint.png), [drive](screens/82-dump-it-3-drive.png), [shape](screens/82-dump-it-4-shape.png), [top](screens/82-dump-it-5-top.png), [end](screens/82-dump-it-9-end.png) | The digger beside the pile and the truck, the spade on the heap, four things on tiles for the top. | pass |

Two screens are not in the folder, to keep it small. They were seen during the audit and match their neighbours: the second announce card (the other player's ride, "starts next time") and the arrival right after each tap. A plain hop that stalls is covered by row 12.

## Result

**No screen depends on sound.** On every waiting screen, something glows on the target (`rh-glow` / `is-hint`) and the demo hand taps it, on top of the caption. Every counted or spoken number has a drawn twin: the roll on the button, the count pop, the gold dots, the load-the-truck sign, the numbered jewels, the counted nails and bolts. Every activity reaches "let's do it together", or finishes by itself, with no input at all, and the star is always awarded. A wrong tap shows only the wobble and fade, with nothing red and no X. On screens with nothing to do, the buttons sleep (grey, "zz") and nothing glows, so a child is never invited to tap and then ignored.

Notes.

1. The muted-speaker icon next to the lock (audio unavailable in headless WebKit) appears in some frames and not others. It is a grown-up indicator; children are not asked to read it.
2. Three `-2-hint` frames (paint mixing, word bridge, outfit studio) fell between two gestures. These are choices where everything is right: the hand glides over them at 2 s, taps one at 8 s and picks it at 14 s.
3. The waiting player's help is seen as well as heard: something flies over, a pool of light, notes, and a flag on the bunting. These screens show nobody helping, so the bunting is not in them.
4. This audit was done from screenshots of an automated run, not on a phone with a child.

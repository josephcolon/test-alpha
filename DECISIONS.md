# Decisions

Calls made where the brief left room, each made for a calm ten minutes that two small players can share. Newest at the bottom.

## Board and layout

1. **The whole road is on one screen.** The board is a fixed hillside (far at the top, near at the bottom) rather than a scrolling world. The road and how far is left are always visible, nothing pans, and the ending never surprises.
2. **Home sits at the bottom centre, between the two players.** It is nobody's side of the screen. The road starts far away at the top left and winds towards the players.
3. **One fixed play field (694 x 390 units) on every phone.** Controls sit in the same place on every device; wide phones just show more scenery at the ends. That keeps buttons clear of the notch without per-device layouts and leaves a place for hands to hold the phone.
4. **The convoy leapfrogs.** The leader stands on the convoy's space and the follower one space behind. When the turn changes, the new leader hops over the other on its first hop, so "whoever's turn it is leads" needs no separate swap.
5. **The roll lives on the player's own button.** After the tap the button grows to show the roll, then keeps it as a tracker: each hop turns one dot (or jewel) gold. The big count also pops above the convoy.
6. **Star stops are coloured by owner** (each player's colour, two-tone for the shared one) so a player who cannot read can see whose star is next.

## Rules

7. **The whole trip is drawn up front.** Spaces, star stops, activities and every roll come from one seed and are re-drawn until the trip takes 9-12 rolls. Activities never change movement, so this is invisible to the players and makes trips reproducible (`?seed=`).
8. **Roll sizes.** Player two rolls 1-3 dots. Player one rolls two groups that add to 2-4. The "sums to 10" setting applies to the add-up activity, not to the roll.
9. **Mixed ride order.** Each player gets one learning star and one delight; which comes first is drawn per trip.
10. **Solo ride.** All five stars belong to the rider (two learning and two delight in mixed style, then the breath, which needs only one button). The other character still rides along, takes its turns by itself and still gives the hints.
11. **Adaptation** is per player and activity, levels 1-3. Three unassisted in a row steps up; two assisted since the last change steps down. A fixed level in the grown-up panel switches adaptation off for that player.
12. **Trips per sitting.** After the last allowed trip the road rests for 10 minutes; the title shows a sleeping road with no buttons and no countdown. A grown-up can wake it from the panel. A gap of 30 minutes starts a new sitting.
13. **After "All done"** the scene rests for at least 30 seconds, then quietly returns to the title (where buckling up starts the next trip if the sitting allows one). There is never a play-again button.
14. **Nothing waits for ever except the players' own buttons.** Hops, activities, arrival taps and pickers all help and then advance by themselves; only the GO button and buckling up wait for a tap.
15. **Resume.** A trip resumes in the same turn; an activity that was open restarts from its beginning. After 30 minutes away the game starts fresh at the title, keeping settings, levels, rides and keepsakes.

## Content

16. **Voice lines are also the captions.** `voice-lines.json` is the single source for child-facing text. If a grown-up changes a name, captions use the new name and clips that speak the old name are skipped.
17. **First-sound pictures.** Emoji are used only where a child would say the intended word. Drawn pictures cover the rest. A letter needs three clear pictures to be asked about; letters with fewer (for now `u`, `z`) appear only as wrong choices. The pictures for `i` (igloo, ink, iguana) and two for `o` (ostrich, otter) are the least certain and are worth checking with the players; they are easy to remove in `curriculum.json`.
18. **CVC words.** `dot` and `cot` are used only as wrong choices because neither can be drawn unmistakably. Wrong choices prefer words that differ from the answer by one letter.
19. **The bank looks ahead.** `curriculum.json` already holds pictures and words for letters not yet taught, so adding a letter in the grown-up panel is enough to bring them in.

## Platform and process

20. **Grown-up controls are 44 px or larger**; the 72 px / 96 px rule is for children's targets. The lock is a small icon with a larger invisible hold area.
21. **Tests run in real WebKit.** Playwright's WebKit build is used for the bots and screenshots, with Chromium for the true multi-touch run (WebKit's automation cannot press several fingers at once).
22. **`?fast=1` scales time, not behaviour.** Animations and idle timers shrink; the same code paths run.

## Added while building

23. **Look: a soft toy world.** Three art directions were drawn as full style frames (cut paper, soft toy, storybook). The soft toy look won: chunky one-piece shapes with a flat highlight and shade patch, the clearest characters at token size and the warmest dusk.
24. **The house stands just right of the road's end**, so the arriving convoy has a clear forecourt and does not cover the tower.
25. **Mixed style keeps the players in step.** One draw sets the order for both, so in each round both players get the same kind of stop (learning or delight): nobody plays while the other works.
26. **Resume is strict and inclusive.** Only a state the game could have produced resumes; anything else starts fresh at the title. A save exactly 30 minutes old still resumes.
27. **Trip planning cannot fail.** Rolls are re-drawn up to 200 times; after that a guided draw only picks values that keep a 9-12 roll finish reachable.
28. **Sound in fast mode.** Voice resolves at once and music never starts, so tests never wait on audio. Effects are data (tones and noise puffs) with their summed peak held under the limiter.
29. **The star that is won is the one on the road.** After an activity the star standing at the stop turns gold and flies to the rail; the activity's own celebration is only praise.
30. **The garage door comes down like a sleepy eyelid**: far enough to tuck the truck in, not so far that its face and the blanket on its hood are hidden.
31. **Captions sit in one place**, a paper pill just under the star rail, on the board and in activities. The turn banner, lock and star rail stay visible above every scene.
32. **Changing ride later** is done from the player's own name banner on the title screen; the first time, the first tap on the big button opens the picker and the pick also buckles up.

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
12. **Trips per sitting.** After the last allowed trip the road rests for 10 minutes; the title shows a sleeping road with no buttons and no countdown. A grown-up can wake it from the panel. (Off by default since 144.) A gap of 30 minutes starts a new sitting.
13. **After "All done"** the scene rests for at least 30 seconds, then quietly returns to the title (where buckling up starts the next trip if the sitting allows one). There is never a play-again button. (Replaced by 141.)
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

## Added with the director

33. **Captions step aside.** The standard place is still the pill under the star rail. While the convoy stands on the far road the caption rests just below that road instead, and at the house it rests on the path between the two buttons, so a caption never covers the characters, the roof or its stars. The title's "buckle up" follows the same rule.
34. **The hop count never enters the sky band.** It pops above the leader's head; on the far road, where that would cover the star rail, it pops just ahead of the leader instead.
35. **The title shows the road of the trip to come.** One seed is drawn per trip, so the road on the title screen is the road that is driven. A solo ride keeps that road and only recolours the stars.
36. **A lone rider rolls first**, and a solo ride leaves the alternating starter alone. (Since 138 the rider makes every roll.)
37. **The button that shows the roll hops too.** It lies in its player's half, and a small player taps what glows. The waiting player's sleeping button only tilts, at most once every half second however many fingers land on it.
38. **Only your own character answers your tap**, so nobody can set off the other player's truck or unicorn.
39. **A ride picker that closes by itself changes nothing.** The next tap on the big button buckles up with the usual ride, and the picker is offered again on the next trip.
40. **A trip counts once the convoy is home**, not after the ritual: the sitting limit holds even if the phone is put down during the arrival.
41. **"Almost home." is said once, as the convoy leaves the fourth star.**
42. **`?fresh=1` wipes everything on the device** (saved trip, rides, levels, sitting count), so every bot run starts as a first run. Half an hour with the page hidden but not closed also starts fresh at the title.

## Added after the director review

43. **Nobody who is here is left behind.** A ride alone is offered only after six seconds with no sign of the other player: an open ride picker, or any touch on their own button or banner, starts that wait again. The glow must have been up for a second before a tap on it counts, and while it is up the hand still shows the empty seat's button too. (Replaced by 137.)
44. **Hop taps are kept, not dropped.** Taps by the roller while a hop is playing become the next hops of the same roll (never more than the roll has left, never into the next roll), so tapping "one, two, three" at counting pace gives three hops.
45. **The waiting player's character answers its tap anywhere**, with a small hop on the spot, and such a tap never spends the roller's hop. This narrows decision 38: on the roller's side a tap on the other character is treated as the waiting player's.
46. **A trip saved during its last hop is counted when it resumes**, so decision 40 holds across a reload.
47. **One caption size.** Board captions use the same large pill as the activities. The announcement card also steps down a little while the convoy is on the far road.
48. **Corner portraits in activities are not cushions.** The characters stand on the ground with a soft shadow, so nothing that cannot be pressed looks like the big buttons.
49. **The moon keeps out of the star rail's row** (high in the gap on the board, low over the garage at the house), and a star that flies home takes its rail slot with it, so the rail never shows un-earned outlines at the end.
50. **"High five!" has a picture**: two open hands meet on the path above the line.
51. **A pressed button that has nothing to do stays silent** unless it is asleep, in which case it tilts ("not now").

## Added with the grown-up panel

52. **The panel acts on release, not on press.** It is the one screen that scrolls, so its controls use ordinary clicks: a grown-up starting a scroll never flips a switch. Everything a child touches still acts on pointer down.
53. **Adding a letter makes it the newest.** That is the usual reason to add one ("this week's letter"); any taught letter can be marked newest again, and removing a letter takes it out of the wrong choices too.
54. **Leaving a trip and resetting reload the page.** The panel marks what to clear and reloads; the clear happens on the next load before anything is read, so the save the old page makes while closing cannot bring the trip back.
55. **Photo badges are a 160 px centre square**, made on the phone with a canvas and kept only in local storage. The picked file itself is never stored.
56. **The photo badge is shown big where a child looks for their own button.** On the GO button it is a round photo about 46 units across on the cushion's outer top corner (clear of the character's face; it fades while the roll is shown, when the small portrait takes that corner), and a 34-unit photo sits beside the portrait in the name banner. There the tiny badge inside the character drawing is left out; elsewhere (board, activities) the character keeps its small badge.
57. **The panel warns, but does not block, when the week gets too small**: fewer than three letters that can be asked about, or fewer than three sight words, gets a plain note, so a grown-up can still swap words around. Sight words are one word of up to six letters, the longest that fits on a word-stop plank.
58. **The demo hand hangs towards the middle.** On the left half of the field it hangs down and to the right of its fingertip, on the right half it is mirrored, and near the bottom edge it leans over sideways, so it always stays inside the field. It taps low on a choice and to one side, so the letter or picture stays visible, and it taps the big buttons at their inner edge, off the character's face and the "GO".
59. **Help in activities has one rhythm, in the kit.** About 2 s with no input the hand shows how without giving the answer away (it glides over the choices, taps a crate, makes the first scrub, presses the breath button); 2 misses or 8 s idle: the teammate's character hints, the answer glows and the hand taps it; one more miss or 8 s: "Let's do it together", the hand does it and it counts. A choice tapped while the scene is still arriving is answered at once and counts when it is right; a wrong one then is never a miss. A demonstration is never interrupted by a hint gesture, and its result always arrives (a hand cut short still settles, with a timed fallback behind it), so the star is always awarded. When counting, "Let's do it together" loads every remaining crate in one calm series of taps, one counting beat apart, instead of one crate at a time.
60. **The licence plate in "Find your name" shows the printed name; without one it follows the display name.** A printed name the grown-up set always wins. When none is set, the plate shows player two's display name in capitals if it is 2-8 plain letters (A-Z), so renaming the child never leaves the old name on the plate; otherwise the curriculum default. The caption keeps using the display name. The panel's printed-name field may want to show this same effective value.

## Added with the second wave of activities

61. **The panel's printed-name field shows what the plate really says.** With no printed name set it shows the effective plate name (decision 60) instead of the curriculum default, so the grown-up sees the name player two will look for.
62. **Colour garage pairs colours a child can tell apart.** Level 1 has two doors two or three steps apart on the colour wheel, never red with green or orange with green; level 2 has three doors far from the car's colour and no red-green look-alike; level 3 uses the car colour's two wheel neighbours. A car whose door is on its left turns round before it drives in.
63. **"Find your name" reads the name back.** After the right plate the name turns player two's blue one letter at a time, left to right. Every plate in a round uses one letter size, so a longer word looks longer, and wrong plates come from a bank of everyday words: never a personal name, never the name itself or an anagram of it.
64. **Fix the truck: the answer shape is drawn evenly from the curriculum first.** Only when it is a circle is it a wheel or a round window (half and half). The box truck wears the player's ride colours, and in a wheel round the truck's own window is a shape that is not on offer. Square and rectangle never appear together below level 3; level 3 may offer the right shape in the wrong size.
65. **Dump it uses his own dump truck when that is his ride**, and a plain dump truck for the fire and tow rides. When the big truck is his own ride, his corner portrait steps aside while it plays, so there are never two identical trucks side by side.
66. **The flag hill stands on open grass near where it was made.** It keeps clear of trees, bushes, the pond, the house, yard, start, GO buttons, the rainbow, the convoy and the star stops still to come, and of the spots that fit takes the nearest one, preferring ahead. A trip has one hill: a second dump moves it.
67. **Word bridge: two planks at level 1, three after.** Sight-word rounds lean early and picture-word rounds later, using only taught letters. From level 2 the word rests (a small star takes its place) once the opening hand has finished; bringing it back is the first hint and counts as assisted, so in these rounds the glow waits 10 s instead of 8 s. A picture round shows no separate word after the answer: the plank carries it.
68. **Word pictures a child would name differently are never targets**: sad, can, pin, bat, mat and top (they can still be wrong words). Words with the same picture are never offered against each other (cap/hat, pot/pan, cup/mug, mat/rug, bus/van, bed/cot, dog/pup), and unfamiliar words (cod, pod, dab, sub, tot, cop, tab, bud, cob, dim, nod, sip) are never wrong choices.
69. **Royal add-up keeps the numerals in order but moves the answer.** Its place (left, middle, right) is drawn first and evenly, so position never gives it away. The hint counts the jewels with a number on each jewel; the "?" stays a question until the answer, then the jewels are counted once together.
70. **Crown pattern gems differ in shape and colour** (pink heart, blue square, yellow star, green circle, violet triangle), so the pattern reads without colour. With two gaps, a demonstration of the first carries straight on into the second under the same "Let's do it together".
71. **Paint the rainbow cycles each stripe's colour on tap** rather than pick-a-pot-then-paint: one action, nothing to explain on mute. The first tap on a stripe gives its classic colour, so one tap per stripe always makes a rainbow, and a tap near an unpainted stripe paints it. The hand paints the first stripe after about 2 s; unpainted stripes fill themselves 15 s after the first tap.
72. **The painted rainbow stands over the road two spaces ahead**, clouds on the far kerb, and the convoy drives past in front of it. It is not a bridge the convoy passes under, which keeps the board's layering and the stop signs clear.
73. **The keepsake card stands at the picker's end, in their colour**, in place of their big button. Players take turns from trip to trip; on a solo ride the rider picks without changing the turn order. Fewer tiles are offered as the house fills, and at twelve keepsakes the step is skipped. The pick is saved in the same moment the game moves on to the rest, so a reload can never pick twice; with no tap the hand picks the middle tile after 15 s. Keepsakes already in the garden under the card fade out while it is open.
74. **Reset and leaving a trip show a brief blank flash** while the page reloads from the offline cache (decision 54). On phones the panel's sections run Players, Ride style, Level, Trips, Motion, This week at school, Sound, Start over: the order that balances its two columns on a big screen.
75. **Decorate's helping hand comes later than in chosen-answer stops**: a hint gesture at 8 s and an automatic pick at 14 s, because every choice there is right and there is nothing to rescue.

## Added with the first round of fixes from the suite and the testers

76. **A solo ride that has not started yet still takes the other player in.** In the short beat after the second tap, the empty seat's button still glows and the caption still says "Buckle up". A tap there now buckles that player up, and the trip starts as a normal two-player trip with their usual ride. Before this, the tap was ignored, which broke decision 43. (Replaced by 137.)
77. **An open ride picker holds the start.** When both players are buckled while one of them is still choosing a ride from the name banner, the trip waits for that picker to close. It closes when the child picks, or softly by itself after 12 s. It is never pulled away mid-choice.
78. **On a solo ride the empty seat never asks to be pressed.** On its automatic turn the absent player's button stays in the quiet buckled look, with no glow or bob. A child who arrives late and presses it is never told "not now": their character on the road gives a small hop instead (decision 45's answer). Joining a trip that has already started is not offered, because the stars and turns are already planned for one rider. (Replaced by 138.)
79. **The roller's own character hops them from either half.** A tap on your own truck or unicorn counts as a hop wherever the convoy stands, including the other player's half. This narrows decision 38 the same way decision 45 does for the waiting player.
80. **A stop that this week's curriculum cannot fill is never planned.** Each activity can say whether the week gives it enough to ask. The planner leaves out any that cannot be filled, and falls back to the owner's other kind of stop as it already does for an empty pool. Sound gems only ever shows this week's letters: a target needs two other known letters beside it, and there is no fallback alphabet any more (decision 53). Word bridge steps down a level, to two planks, rather than open empty when the week is too small for three.
81. **"Find your name" says the name only when the plate spells it.** When the plate shows the printed or default name instead of the display name (decision 60), the caption is "Find your name." so the child is never asked to find a name that is not on any plate.
82. **Captions are written in sentence case.** "Lowercase by default" in CLAUDE.md is about the letters and words children are taught to read: gems, planks, word pills and plates follow the curriculum's case. The narrator's captions are ordinary short sentences, starting with a capital letter and capitalising names, so they read like the books a grown-up reads aloud.
83. **Every voice line is 6 words or fewer**, not just the captions: the star card shows a line too. "This star is for both of you." is now "This star is for you both." A unit test checks every line.
84. **First-sound pictures must be friendly and named one way.** Ninja (a masked face with a sword), ax (a weapon-like tool, often called a hammer) and milk (read as a glass or a cup) are gone. Letters a and n still have three clear pictures each.
85. **The trips-per-sitting limit applies at once, and a rest can never be longer than a rest.** If a grown-up lowers the limit to a number this sitting has already reached, the road rests now for the usual 10 minutes. A rest that claims more than 10 minutes left was set while the device clock ran ahead, and it ends once the clock is put right.
86. **A damaged save never breaks start-up.** When saved settings, progress or curriculum changes are loaded, any value with the wrong shape is left out and its default is kept: null where an object belongs, a number where a name belongs, a string where a list belongs. Levels may be 'auto' or a number.
87. **Arrival characters keep 14 units of air from the field's edges**, so on the smallest screen, where the field is the full width, a tail or ladder is never flush with the glass.
88. **The tap press runs 300 ms**, the bottom of the calm range, instead of 260 ms.
89. **The trip slows as the day winds down.** Hops take 480 ms at noon and 600 ms at home, which stays inside the calm range. The follower's delay, the landing beat and the handover between turns lengthen with the road too. The star card and "A star for the road home." stay up a little longer, the roll stays on the button long enough to count it aloud (1.7 s), and the arrival steps get a longer beat. These are pauses inside the story, never a visible wait. All of them go through the game clock, so `?fast=1` keeps the tests fast. The aim is a 5-6 minute trip at a child's pace without adding rules or turns.
90. **Unpainted rainbow stripes show a faint wash of the colour their first tap gives** over a soft lilac band, so the stripes read as something to colour in from the first moment rather than cream on cream. There are still no outlines.
91. **An arrival step's ask leaves with the button's glow.** Once the step's tap lands, the "park the truck" or "walk your unicorn home" caption goes too, so nothing invites a second tap while the scene plays.
92. **A stop is a little project, not a question.** Three to six steps, 30 to 60 seconds, ending with the result being used or shown off; a trip becomes about 8 to 10 minutes. This replaces the 10-20 second activity and the 5-6 minute aim of decision 89. Learning moves inside the job.
93. **A finger may also drag or turn, but a tap always works.** Turning a bolt round, sliding a cloth and dragging a part are pleasant and quick to discover, so they are offered as a second way. Nothing asks for them and nothing goes wrong when they are done badly: turning counts in either direction, a part let go anywhere near its place fits, and elsewhere it glides back.
94. **Creations live in `Progress`, not in the trip.** They have to outlive a trip and be drawn everywhere, so `characterSvg` reads them from the saved state itself and no scene has to pass them along. The trip's own decor still wins while it has any, and is remembered as the last choice when it is made.
95. **Everything made is a `Piece`: a shape, a fabric and a trim.** One vocabulary for garments, truck parts and the build at home means one loader, one set of drawings and swatches that work for all of them.
96. **Creations are loaded piece by piece.** The general loader only checks the outline of a save. A piece with an unknown colour is left out; any other unknown value falls back to the plainest one; the rest of the save is untouched. Patches from activities go through the same check.
97. **What is made is saved when the def finishes, before the celebration**, and may be saved earlier with `ctx.keep`. Merging the same patch twice changes nothing, so a reload in the middle that plays the stop again is harmless.
98. **A hat takes the little crown's place**, and a crown newly chosen in Decorate takes the hat off, because a choice that cannot be seen feels ignored. At home the hat or crown hangs on the hook.
99. **Paint changes the livery, not a layer over it.** The body's light, main and deep patches are recomputed from the new colour, so a painted truck keeps its shape. The pattern goes on the main patch only, and wheels keep flat caps.
100. **Rate limits, not locks.** One thing takes a step at most every 130 ms and a region a coat every 110 ms, so ten fingers landing together are one tap, and steady mashing simply works fast. State changes at the touch and the picture catches up from wherever it is.
101. **The waiting player's character is a button only when somebody is there to tap it.** On its cushion, wide awake, 98 units, at most about once a second. In a solo ride it stays the small companion who gives the hints. Before a hint is given its light falls on the middle of the scene, so it never gives an answer away.
102. **An empty room finishes sooner.** Once the game has had to do something itself and nobody joined in, later steps wait 2.5 s instead of 8 s before helping. One touch brings back the full patience.
103. **The done button appears only when there is something to be done with**, ignores the first moment after it appears (a finger may already be on its way), and after 75 seconds of making the hand presses it.
104. **Progress is shown as pictures of the steps**, each with a small star when it is finished. There is no number, bar or clock.
105. **Voice lines may now number up to 160** (it was 60), because every step of every project has a caption. Each is still six words or fewer.

## Added with the deeper stops

106. **One fixing stop sits in each of player two's pools**, `fix-it-wheel` (learning) and `fix-it-panel` (delight), so the shop comes up often. The workbench is learning, so its level adapts; the truck workshop is a delight.
107. **A repair never replaces a part that was chosen.** Mending the player's own truck adds something in a free place on it; when the truck has everything there is no gift.
108. **Visitors to the shop are remembered** with `ctx.draw` (keys like `v.bus`), and the photo wall reads them back. Beginners also get a colour cue in the empty place; higher levels match by outline and size only. On the flat tyre the hole shows only once the mud covers it, so finding it is real.
109. **Truck parts on offer always differ in shape and colour**, and never in the colour already fitted. A stripe that would vanish into new paint turns white.
110. **Work buttons are 80 to 88 units** where several stand side by side: that is the size that leaves 18 units between them.
111. **Paint mixing starts with a free guess.** Any colour is accepted and shown, then the real mix. The "find the paint" round shares a paint with the mix just seen, and a wrong pot puffs the colour it would really make, so it teaches something.
112. **At the dressing table a tap anywhere on the figure goes to the nearest part.** Tapping the same pattern or trim again changes its colour. An ink in the cloth's own colour prints in white. Low contrast is otherwise the player's own choice.
113. **Decorate is gone.** Its mane colours and stickers live in the outfit studio (this replaces decision 75; decision 98's crown rule still holds for saves that have one).
114. **The treehouse replaces the keepsake pick** (decision 73). Every trip ends with one more piece: player two picks and fixes it, player one paints it, both light it. Keepsakes chosen earlier stay where they were put.

## Added with the last pass over the deeper stops

115. **Every trip has a favourite for each player.** Defs carry `favourite: true` (fixing and building for player two; dressing, cloth and paint for player one). The planner chooses a player's stops together: no repeats, then at least one favourite, then whatever was played longest ago. On a school trip player one's cape, saddle and crown stops (`favourite: 'near'`) count too, because there is only one other to offer.
116. **Cozy trips also open the learning stops that are making first** (`cozy: true`: paint mixing, the crown, the wheel shop, the bench). With delights alone half of every trip came back on the next one. The grown-up panel says "no letters, words or sums".
117. **Twelve stops per player are remembered, not six, and the breath is not one of them.** In mixed style no stop comes back on the next trip, and all are seen within ten.
118. **Making stands between the questions.** A won gem goes exactly where the player puts it; every plank gets a paint and the bridge something pretty on top; the counted treats go on a cake. In return add-up has two guests instead of three and word building two words.
119. **Things may be put anywhere** (`place-free.ts`): a touch beside the shape comes in to its edge, one on top of something moves over, nothing is refused. The places are saved with the gems (`gemAt`). The letters are shown on the worn gems only in the show: on the board the unicorn also faces left, and letters must never appear mirrored.
120. **What was made stands in the world** (`scenes/yard.ts`): the last three things from the bench on the lawn (board, title, home), the hill with its own shape and toppers, the painted bridge over the pond, the wooden toy in the window, and the last dressed friend at the door. A hill made on this trip stands near where it was made (decision 66); on later trips it has one fixed place.
121. **The newest work comes last in the save**, also when it replaces something, so "the last three" is what was really made last.
122. **The waiting player's help never does the same trick twice running**: hand something over, light up the work, play a little tune. What is handed over changes with the step. Each help hangs a flag on a string of bunting that stays until the stop ends. Six flags fill it; more taps make them wave. It is never counted or mentioned. Help never shows the answer to a question: during a choice only a bubble or a sparkle is handed over.
123. **A stop closed in the middle goes on after its last finished step** where the stop keeps a draft: outfit studio, print shop, truck workshop and bench, the four where the most would be lost. The others start again from their beginning. The draft is one small record tied to this trip, star and level, and it is thrown away when the stop ends. A damaged one starts the stop again.
124. **Nobody is on the screen twice.** When the player's own unicorn or truck is on the stage, the small one in their corner steps aside. This widens decision 65 to every stop.
125. **After two things done for an empty room, the hand finishes a whole step in one go**, and questions stop waiting the full eight seconds. A stop nobody touches ends in about a minute and a half at most. One touch brings back the full patience.
126. **The bench has five steps**: fit, hammer, paint, try, and one of saw, sand or screw. At most three nails.
127. **Until the player picks a gem or a treat, the next one comes into the hand by itself** (own crown, party cake), so tapping the obvious places makes a pattern and not a row of the same.
128. **The first treehouse choice is a flat deck with a railing or a round woven basket**, two shapes nobody can mistake for each other.
129. **A trip is not padded to reach eight minutes.** The scripted child-paced players take 7.2 to 8.3 minutes; they never linger, try a third colour or watch the bubbles. Making is where real players spend longer, and the done button leaves that to them.

## Added so that every hand motion works

130. **Any honest effort moves the work forward.** Turning counted the angle round the middle of the button, so twisting to and fro cancelled out, the middle was dead and a swipe did nothing. Now the distance a finger travels counts, in any direction, and staying down works too. The picture always turns the right way for in or out and never goes back. This widens decision 93.
131. **A finger may start up to 60 units beside the work**, and the nearest unfinished thing takes it, unless another control is nearer.
132. **Three steps are enough for a screw, bolt or nail**, at every level. Levels change how many there are and what has to be worked out, never how long one takes. One good movement can finish one.
133. **A part let go anywhere goes to its place.** It no longer glides back: a drop that falls short is a drag that was meant. It is carried above the finger. The same goes for a drag the phone interrupts, and for a colour carried part of the way to the picture. Let go short of every place, a colour prefers one that is still pale. The other colours often lie on the way, so letting go over one of them counts too, unless the finger only slipped (less than 80 units).
134. **A sliding brush colours only what has no colour yet.** A slip over the neighbour must not undo a choice; a new touch does change it.
135. **A ring of soft arcs shows round a screw, bolt or nail while a finger covers it**, one arc for each step. It is gone when the finger is, and it is not a clock: it only ever moves with the hand.
136. **Hold-to-turn is a kindness, not a hold.** Nothing asks for it (the only holds that are asked for are still the breath and the lock), and it stops when that one thing is finished.

## Added for one or two players, and for playing again

137. **The title asks who is playing, with pictures.** A ride alone used to be hidden behind a wait and a second tap, and nobody finds that. Now the first question is the unicorn, both, or the truck. The last choice glows but is never taken for granted. A lone rider still taps one belt, which leaves a moment for a change of mind; the arrow back works until the trip starts.
138. **One player is a whole game.** The rider takes every roll, hop, star and job at home. The friend is company: no turns to sit through, no button of its own. The road is drawn for one rider, with five different stops and the same 9 to 12 rolls. Both halves of the screen hop, and there are no turn cards.
139. **The menu button sits right of the lock**, in the middle of the top edge, out of reach of the big buttons. It is 46 units on purpose: easy for a grown-up, not a toy. Its choices are full size.
140. **One stray tap in the menu loses nothing.** Taps are ignored for half a second after each page appears. Going to the start keeps the trip for 24 hours, until another trip starts. Starting again is the only choice that loses the way, so it asks once more, and the yes is not where the first tap was. Start again keeps the road; play again draws a new one.
141. **Play again is offered after about six calm seconds of rest**, together with changing who is playing. The goodnight still comes first, and with no tap the house goes on resting; it no longer returns to the title by itself. When a limit has been reached nothing is offered and the title shows the resting road after 30 seconds, as before. This replaces 13.
142. **A trip that waits on the title glows instead of the last choice**, so there is one thing to look at.
143. **Old one-player saves are handed to the rider**: the turns of the absent player become theirs at the same place on the road.
144. **No trip limit unless a grown-up chooses one.** Being locked out for ten minutes after two trips was a surprise nobody could explain. Saves that hold the old default of 2 move to no limit once (saved-data version 2) and a resting road wakes. A 2 cannot be told from a 2 chosen by hand, so those move too; 1, 3 and 4 were choices and are kept. A resting road now says in words how to wake it.
145. **A finger that starts on finished work may slide on to the next.** It does nothing to the finished bolt and does not count as a tap on its neighbour, so extra taps never spill over, but the slide itself is meant.
146. **The menu says "Stop or change players."** "Go to the start" sat beside "Start again" and read like the same thing.
147. **Opening the menu takes away the one that is still fading.** The open menu stops the game clock, and the fading one with it, so quick taps could leave two or three dim layers behind each other.
148. **Easier hands make a trip a little shorter, and that is accepted for now.** With three steps for a screw, one scripted child-paced trip took 6.9 minutes (129 has 7.2 to 8.3 from before). More places and games are the answer, not more turns of a screw.

## Added for the five places

149. **A place is chosen on a map of pictures, after who is playing.** One picture glows, so a tap on the big bright thing is always enough. The order (who, where, belts) lets every step be taken back one at a time.
150. **What is not open yet is a cloud, and nothing says when it will be.** Snow opens with the first finished trip and the city with the second, so something new comes at the end of two sittings, and every family sees all five soon. Trips finished before there were places count.
151. **The place that has just opened glows first**, before other places not seen yet: what was shown at the end of a trip is what comes next. After that, the one left out longest.
152. **Home is the same house from everywhere**, and the road always begins and ends at the same two points. What was made stands in the same yard whichever way one came.
153. **Six stops: two each, one done together, then the breath.** The game done together comes fifth, when both have had their own turns, and the breath stays last, near the house. The road is 24-27 spaces with 10-13 rolls, so there are still one or two turns between stops.
154. **A trip saved with five stops finishes with five stops.** It is not stretched: the rail and the roof show as many stars as the trip has.
155. **Every def names its own places.** The list is in the game's file and not in the place's, so that new games never meet in one file. A special stop is met only in its places; that is what makes going there worth it.
156. **Making grows by playing, learning by succeeding.** A delight has nothing to get wrong, so it opens up by visits and by trips (the numbers are in 164). Learning stops keep the old rule (some alone up, two with help down) with five levels instead of three. Old levels 1 to 3 stay what they were, and old delights start from the visits that are remembered.
157. **Things come into reach by a level or by finished trips, whichever is first**, so a child who always meets different games still finds new cloth and tools. A new thing sparkles once. What is still to come is never shown.
158. **Two jobs side by side get two complete halves**, each with its own help. That is why neither child can hold the other up, and why nobody has to do anything special for a child who only watches.
159. **Games done together stand in golden light** of their own (`backdropSvg`), so the fifth stop feels like the end of the afternoon in every place.
160. **At the end "go on" is the big picture and the other two are smaller.** All of them come after the goodnight, and with no tap the house still goes on resting.
161. **The test matrix picks its own seeds** so that every def on disk is played, and wrong-first where it has wrong answers. Written-down seeds would have to be found again with every new game.
162. **Six stops bring a scripted child-paced trip to 7.8-8.4 minutes** on a fresh save, with the title about 8.1-8.7. That is inside what was asked for without padding (129 still holds), and it grows with the levels.
163. **A place's own stop comes at once to a child who has not met it, then takes its turn.** When every child had to have one on every trip, those stops took player one's only delight star and pushed the dressing and making games out. Now the trip as a whole holds one, and a stop left out for ten of a player's stops counts as a favourite. In 200 simulated runs of ten two-player trips every new game was met, and no stop was missed in more than 1% of runs.
164. **Levels come sooner: one per visit, or by finished trips (2, 5, 9, 14), whichever is further.** Levels 4 and 5 used to be 20 to 30 trips away. A first visit still opens at 3 at most. Learning steps up after two alone instead of three. This replaces the numbers in 156.
165. **Free making inside a learning stop grows with the trips** (`ctx.making`), also when the letters or sums stay where they are.
166. **School style lets a special stop in.** Going to the farm has to mean the farm, whatever the style. The panel says so.
167. **A phone call loses nothing.** Every new game keeps a draft, the games done together one for each half.
168. **What was made is shown for variety, not only the newest.** Seven things at home and four on the board: the newest of each game, some from both players, and older ones take turns. At home a tap makes one hop, so there is something quiet to do beside the goodnight.
169. **Home keeps its house and changes its land.** Snow, sea, fields, city lights or the valley lie round the same house, so having been somewhere lasts to the end.
170. **The praise is drawn from a few lines about time, care and teamwork**, never the same twice running. "You kept trying." is kept for when there was help.
171. **The result stays for the praise.** The tractor stops in the doorway, the mended vehicle on its mat, the cars in lit garages, the unicorn in its crown.
172. **Games done together are made in a room** with one end in each child's colour, and each half has its own strip of steps. Floating on a meadow, nothing said whose half was whose.
173. **A trip may take about 11 minutes once the projects have grown.** The turns are what the children share, and the longer projects are what makes it richer; neither is cut for the sake of a minute.
174. **The valley keeps no stop of its own.** It is the road everybody knows, and the planner brings the new everywhere stops there first.
175. **Levels 4 and 5 add a kind of step, not a harder question**: a string of lights with real hooks in the room, painted cheeks in the salon, buds that open under a spray in the flower studio, scenes, scattering and trims in the older games. In print-shop a longer pattern shows one whole repeat before the first gap; deliveries stay at eight things or fewer.
176. **What moves in a place is at most two small sprites**, slower towards home. The tram runs on a bridge far behind the road, and the lighthouse glows instead of sweeping: a beam would be the liveliest thing on a calm evening board. Farm, seaside and city have their own dusk so that straw and sand do not turn brown.
177. **The big machines grow by parts and kinds of job, never by less help** (`big-fix.ts`). A pipe locks once it is right and water runs through it at once; a gear turns only when it is joined to the motor. Painting the boat is nobody's business but the painter's.
178. **The ground at the digger site is cut open**, so the hole and the coloured layers stay in sight, and the arm always reaches the lump that was touched. A rebuilt thing replaces the last of its kind.
179. **On the railway any track fits any gap.** Only the next wagon can be wrong, and the picture stays up for it. Every tap in the ride puffs, and while the train comes home a tap blows the whistle.
180. **Snow is cleared forwards only**, whichever way the finger goes, and the keepsake is a snow globe, which makes sense on the lawn of any place.
181. **What is cut out is what is worn.** The tailor uses the outlines of `art/friends.ts` and `art/wear.ts`; if those change, the copies in `draw-tailor.ts` follow. Stitches show on the table only, because a saved garment has no place for them.
182. **Every jewel colour is also its own shape**, and beads fill the string from the charm outwards in any order.
183. **Little things go exactly where the finger lands** and move over only so as not to cover each other or a face. When there is no more room the oldest makes way.
184. **A new swatch waits in the hand after every part until the child picks one**, then that one stays. Quick tapping gives a lively result and choosing is respected.
185. **The player's own unicorn is always one of the guests** in the salon, and its new colours become its mane on the road. The picture at the end has a gold frame and no flash; pigtails get a wider one.
186. **Saved things are small coded words** (40 characters at most) and a few pieces, one of which stands for the whole. A word that cannot be read draws nothing.

## Two games on one site

187. **The islands are the main game and the board becomes the classic.** The islands lie at the address the family already has, so nobody has to install anything again; the board moves to `classic/` and is reached from the panel for grown-ups, so that children do not switch games by accident.
188. **The classic shows the way back in its own panel.** An app on the Home Screen has no back button. The link is there only where the page says that islands lie beside it.
189. **One service worker for the whole site, written by hand, at the old address.** Two workers would update at different times and store things twice. It lies at `/road-home/sw.js` because that is the only place where an installed phone looks.
190. **The first time, an open page is moved on to the islands; later never.** The old page cannot know that it is old, and a parent who sees the board again would think that nothing happened. After that an update must not take a game out of a child's hands, so it waits for the next start.
191. **Every file is checked against its hash before a version counts.** A release seen half way, or a lost connection, leaves the version before whole.
192. **The release is one word in the workflow** (`SITE: board` or `islands`). The preparation can be merged and looked at without anything going out, and the way back is as short.
193. **The private preview stays one self-contained page.** The site is another mode of the same build, so the preview has no tag, file or worker that its strict page would refuse.
194. **The icon is a picture from the game**: the unicorn and the truck side by side under a low sun. A child looks for the two friends, not for a name.

/** What each step says on its card: three words at most, for a child who begins to read and for the grown-up on the sofa. */

/** By the picture of the step: the same picture is the same job in every workshop. */
const SAY: Readonly<Record<string, string>> = {
  'bn:sponge': 'wash it clean', hammer: 'tap it flat', 'bn:torch': 'mend the crack', 'bn:screw': 'turn the screws', 'bn:gear': 'fit the gears',
  'bn:wrench': 'turn the nuts', 'bn:wheel': 'put wheels on', 'bn:pump': 'pump it up', 'bn:saw': 'saw the wood', 'bn:block': 'sand it smooth',
  'bn:horn': 'add the parts', 'bn:spray': 'spray it', 'bn:go': 'try it out', 'bn:pots': 'paint it', 'bn:crank': 'turn the crank',
  'bn:pipes': 'join the pipes', 'bn:spring': 'choose a seat', 'bn:hitch': 'add the tools', 'bn:planks': 'lay the planks', 'bn:plane': 'plane the wood',
  'bn:mallet': 'tap, tap, tap', 'bn:mast': 'raise the mast', 'bn:sail': 'choose a sail', 'bn:chock': 'let it slide', 'bn:wave': 'make some waves',
  'bn:tower': 'build it up', 'bn:rivet': 'press the rivets', 'bn:scales': 'add the weights', 'bn:boom': 'add the arms', 'bn:grab': 'hang the hooks',
  tallcrane: 'lift it up', 'bn:broom': 'brush it off', 'bn:cord': 'pull the cord', 'bn:links': 'join the links', 'bn:wires': 'light the lamps', 'bn:blade': 'add the tool',
  'bn:idea': 'choose one', 'bn:parts': 'put it together', 'bn:nail': 'join the parts', 'bn:odds': 'decorate it',
  'bn:egg': 'crack the eggs', 'bn:mix': 'mix the colours', 'bn:tin': 'choose a tin', 'bn:oven': 'bake it', 'bn:layers': 'stack the cake', 'bn:spread': 'spread the cream',
  'bn:icing': 'draw with icing', 'bn:berry': 'decorate it', 'bn:candle': 'add the candles', 'bn:slice': 'cut the cake', 'bn:eat': 'eat together',
  'bn:comb': 'comb it', 'bn:braid': 'braid the mane', 'bn:dye': 'dip in colour', 'bn:cape': 'choose a cape', 'bn:scissors': 'cut the cloth',
  'bn:fabric': 'choose the cloth', 'bn:print': 'print the cloth', 'bn:stamp': 'stamp the cloth', 'bn:needle': 'sew it', 'bn:button': 'add the buttons',
  'bn:sock': 'choose the socks', 'bn:crown': 'choose a crown', 'bn:gem': 'add the gems', 'bn:twirl': 'twirl around',
  'bn:who': 'choose a friend', 'bn:tape': 'measure', 'bn:draw': 'draw the shape', 'bn:machine': 'sew it', 'bn:lace': 'add the lace', 'bn:hatshoe': 'hats and shoes',
  'bn:runway': 'show it off', 'bn:knitcap': 'choose one', 'bn:needles': 'knit it', 'bn:wool': 'wind the wool', 'bn:pompom': 'snip the pompom', 'bn:snow': 'try it on',
  'bn:woven': 'choose one', 'bn:loom': 'weave it', 'bn:cross': 'stitch a picture', 'bn:tassel': 'add the tassels',
  'bn:geode': 'open the stone', 'bn:polish': 'polish it', 'bn:medal': 'choose a shape', 'bn:wire': 'bend the wire', 'bn:beads': 'thread the beads', 'bn:engrave': 'draw on it',
};
/** Where the same picture means something else. By the step's own name and its picture. */
const BY_STEP: Readonly<Record<string, string>> = {
  'spin|bn:wheel': 'spin the wool', 'batter|bn:mix': 'mix the batter', 'winch|bn:mast': 'raise the mast', 'outfit|bn:sail': 'add the sail',
};

export const sayStep = (s: { id: string; icon: string }): string => BY_STEP[`${s.id}|${s.icon}`] ?? SAY[s.icon] ?? '';

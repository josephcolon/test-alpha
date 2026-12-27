/**
 * Pictures and captions for wishes that nobody wrote an adventure for. Three words at most: for a
 * child who begins to read, and for the grown-up on the sofa.
 */
import type { IsleId } from '../isles/types.ts';
import { addIcon } from '../ui/icons.ts';
import type { Wish } from '../life/wishes.ts';

/** By the picture of the wish (the whole name first, then each frame of it). */
const SAY: Readonly<Record<string, string>> = {
  'greyhouse|house': 'paint the house', 'brush|house': 'paint the house', brush: 'paint it', 'greyflower|flower': 'wake the flowers',
  ball: 'bring the ball', scoop: 'dig a hole', tip: 'make a heap', 'jump|heart': 'hop together', 'seek|heart': 'find your friend', seek: 'look for it',
  'ride|heart': 'give a ride', 'egg|nest': 'hatch the egg', 'treehouse|heart': 'to the treehouse', 'treehouse|teddy': 'up the treehouse',
  'table|heart': 'fill the table', 'scoop|p:pumpkin': 'grow a pumpkin', 'p:tulip|windowbox': 'plant the windows', 'p:pumpkin|house': 'bring a pumpkin',
  'mudsheep|sheep': 'wash the sheep', 'sheep|pinksheep': 'colour the sheep', 'sheep|train': 'sheep on board', 'carrot|feedpig': 'feed the pig',
  'train|heart': 'drive the train', 'yarn|flags': 'make some yarn', 'wheat|sack': 'grind the flour', 'hay|haystack': 'stack the hay', 'apple|pie': 'bake a pie',
  'scoop|muddy': 'make some mud', 'pumpkin|table': 'bring a pumpkin', 'rain|pumpkin': 'water the pumpkin', 'scoop|belltower': 'fix the tower',
  'puffinride|lighthouse': 'fly him home', wakelight: 'wake the light', ducklings: 'help the ducks', pool: 'dig a pool', castle: 'build a castle', 'hat:wreath': 'share a hat',
  snowman: 'build a snowman', sled: 'ride the sled', curling: 'slide the stone', aurora: 'light the sky', carousel: 'ride the carousel', 'icecut|sled': 'bring the ice',
  icelamp: 'light the lamps', icehouse: 'build with ice', fishing: 'catch a fish', bath: 'a warm bath', bed: 'time for bed', 'bed|ferry': 'home to bed', flags: 'hang the flags',
  tram: 'drive the tram', parade: 'join the parade', mural: 'paint the wall', band: 'play the music', wheel: 'ride the wheel', dance: 'come and dance', song: 'sing a song',
  'twirl|heart': 'draw on ice', 'mud|spray': 'wash it clean', 'mud|soap': 'a bubble bath', 'jetturn|heart': 'turn the fountain', 'wetelephant|heart': 'wash the elephant', wetelephant: 'wash the elephant', 'brush|bath': 'wash and shine',
  'crane|house': 'build a house', 'crane|highbridge': 'build a bridge', 'crane|tower': 'build a tower', 'wheel|heart': 'ride the wheel', 'tram|switch': 'turn the switch', 'tram|peg': 'bring the passengers', 'band|heart': 'play the music',
  'snowman|horn': 'a snow unicorn', 'snowman|hat': 'dress the snowman', 'snowman|brush': 'colour the snowman', 'moon|aurora': 'light the sky', 'curling|heart': 'slide the stones', 'fishing|catch': 'catch a fish', 'bath|heart': 'a warm bath', 'gift|heart': 'bring a gift',
  window: 'paint the window', jetturn: 'turn the fountain', shapes: 'match the shape', stamp: 'match the shape', letters: 'find the letter', heart: 'hop together',
  boat: 'take the boat', cloud: 'fetch the cloud', plate: 'find the plate', crane: 'use the crane', bell: 'ring the bell', lift: 'lift it up', sheep: 'help the sheep',
  'p:strawberry': 'grow a strawberry', 'p:tulip': 'grow a tulip', 'p:carrot': 'grow a carrot', 'p:corn': 'grow some corn', 'p:sunflower': 'grow a sunflower', 'p:pumpkin': 'grow a pumpkin',
};

/** The last frame says what comes of it, the first what it is about. */
export const frames = (name: string): string[] => name.split('|');

export function sayWish(w: Wish): string {
  const all = frames(w.icon);
  return SAY[w.icon] ?? all.map((n) => SAY[n]).find((s) => s) ?? (w.by ? 'help the ' + w.by.kind : 'come and look');
}

/** One big thing for each isle, as it is seen on the picture map. */
export const ISLE: Readonly<Record<IsleId, { picture: string; say: string }>> = {
  home: { picture: 'house', say: 'sail back home' },
  farm: { picture: 'isle:farm', say: 'to the farm' },
  seaside: { picture: 'lighthouse', say: 'to the beach' },
  city: { picture: 'isle:city', say: 'to the city' },
  snow: { picture: 'isle:snow', say: 'to the snow' },
};
addIcon('isle:farm', '<path d="M8 30h48v26H8z" fill="#ff8a7a"/><path d="M4 31 14 14h36l10 17z" fill="#c9705f"/><path d="M22 56V38h20v18z" fill="#fffaf0"/><path d="m23 39 18 16M41 39 23 55" stroke="#ff8a7a" stroke-width="4"/><circle cx="32" cy="22" r="5" fill="#ffe28a"/>');
addIcon('isle:city', '<rect x="6" y="24" width="20" height="33" rx="4" fill="#ffb9d6"/><rect x="38" y="30" width="20" height="27" rx="4" fill="#8fdcb4"/><rect x="21" y="9" width="22" height="48" rx="5" fill="#8fc7ee"/><g fill="#fff3c4"><rect x="26" y="16" width="5" height="7" rx="2"/><rect x="34" y="16" width="5" height="7" rx="2"/><rect x="26" y="28" width="5" height="7" rx="2"/><rect x="34" y="28" width="5" height="7" rx="2"/><rect x="10" y="31" width="5" height="7" rx="2"/><rect x="48" y="37" width="5" height="7" rx="2"/></g><rect x="27" y="43" width="10" height="14" rx="4" fill="#fffaf0"/>');
addIcon('isle:snow', '<circle cx="32" cy="42" r="17" fill="#fff" /><circle cx="32" cy="20" r="12" fill="#fff"/><path d="M8 58c8-7 40-7 48 0z" fill="#cfe6f7"/><circle cx="28" cy="18" r="2" fill="#4a4060"/><circle cx="36" cy="18" r="2" fill="#4a4060"/><path d="M32 22l10 2-10 3z" fill="#ffb35e"/><path d="M21 29c6 5 16 5 22 0l1 5c-7 5-17 5-24 0z" fill="#ff8a7a"/><path d="M42 31l5 11h-6z" fill="#ff8a7a"/>');
addIcon('hello', '<path d="M8 12h48a6 6 0 0 1 6 6v20a6 6 0 0 1-6 6H32L19 56V44H8a6 6 0 0 1-6-6V18a6 6 0 0 1 6-6z" fill="#8fdcb4"/><path d="M32 39C17 30 18 19 25 18c4 0 6 2 7 5 1-3 3-5 7-5 7 1 8 12-7 21z" fill="#fffaf0"/>');
addIcon('face:dog', '<ellipse cx="11" cy="30" rx="9" ry="17" fill="#a9785a"/><ellipse cx="53" cy="30" rx="9" ry="17" fill="#a9785a"/><circle cx="32" cy="32" r="23" fill="#e6bd8e"/><ellipse cx="32" cy="42" rx="13" ry="10" fill="#fff6e4"/><circle cx="23" cy="28" r="4" fill="#4a4060"/><circle cx="41" cy="28" r="4" fill="#4a4060"/><ellipse cx="32" cy="37" rx="5" ry="4" fill="#4a4060"/><path d="M27 45c3 4 7 4 10 0" stroke="#4a4060" stroke-width="3" stroke-linecap="round" fill="none"/>');
addIcon('face:sheep', '<g fill="#e3d6c8"><circle cx="17" cy="20" r="12"/><circle cx="32" cy="14" r="13"/><circle cx="47" cy="20" r="12"/><circle cx="13" cy="36" r="11"/><circle cx="51" cy="36" r="11"/><circle cx="32" cy="46" r="15"/></g><ellipse cx="13" cy="33" rx="8" ry="5" fill="#cdb7a6"/><ellipse cx="51" cy="33" rx="8" ry="5" fill="#cdb7a6"/><ellipse cx="32" cy="36" rx="15" ry="18" fill="#e4d2c2"/><circle cx="25" cy="32" r="3.500" fill="#4a4060"/><circle cx="39" cy="32" r="3.500" fill="#4a4060"/><path d="M27 44c3 4 7 4 10 0" stroke="#4a4060" stroke-width="3" stroke-linecap="round" fill="none"/>');
addIcon('party', '<path d="M4 14c18 12 38 12 56 0" stroke="#c4925f" stroke-width="4" fill="none" stroke-linecap="round"/><rect x="7" y="21" width="14" height="18" rx="7" fill="#ff9fb4"/><rect x="25" y="26" width="14" height="18" rx="7" fill="#ffd267"/><rect x="43" y="21" width="14" height="18" rx="7" fill="#8fd2f5"/><path d="M14 44l2 5 5 2-5 2-2 5-2-5-5-2 5-2zM50 44l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#ffc94d"/>');
addIcon('truck', '<rect x="4" y="20" width="32" height="25" rx="6" fill="#ffc94d"/><path d="M34 26h13c3 0 5 2 6 4l6 9v8H34z" fill="#ff9a86"/><path d="M41 31h6l5 8H41z" fill="#cfe8fb"/><rect x="4" y="43" width="56" height="6" rx="3" fill="#8a7fa0"/><g fill="#5b5470"><circle cx="18" cy="50" r="8"/><circle cx="46" cy="50" r="8"/></g><g fill="#fffaf0"><circle cx="18" cy="50" r="3.500"/><circle cx="46" cy="50" r="3.500"/></g>');
addIcon('unicorn', '<path d="M8 40C2 26 8 10 22 8l-4 34z" fill="#8fc7f2"/><path d="M14 20l5-14 9 9zM50 20 45 6l-9 9z" fill="#fff" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><path d="M28 15 32 1l4 14z" fill="#ffc94d"/><ellipse cx="32" cy="35" rx="21" ry="22" fill="#fff"/><ellipse cx="32" cy="47" rx="15" ry="11" fill="#ffd9e6"/><path d="M20 14c4-6 20-7 25 1-3 6-8 8-13 7-5 0-9-3-12-8z" fill="#ff9fc4"/><circle cx="22" cy="33" r="4.4" fill="#4a4060"/><circle cx="42" cy="33" r="4.4" fill="#4a4060"/><circle cx="23.400" cy="31.400" r="1.500" fill="#fff"/><circle cx="43.400" cy="31.400" r="1.500" fill="#fff"/><circle cx="27" cy="47" r="1.800" fill="#e58bab"/><circle cx="37" cy="47" r="1.800" fill="#e58bab"/>');
addIcon('water', '<path d="M32 5C44 21 51 30 51 40a19 19 0 0 1-38 0C13 30 20 21 32 5z" fill="#5fb7ea"/><path d="M22 40c0 6 4 10 9 11" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none"/>');

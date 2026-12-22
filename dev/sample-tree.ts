/** Development only: the first `n` pieces of a treehouse, in random fabrics (`?tree=n` on the board and scenes pages). */
import { piece, randomFabric } from '../src/core/creations';
import type { Rng } from '../src/core/rng';
import { TREE_PARTS, TREE_PLACES, treeId } from '../src/core/treehouse';
import type { HomePiece } from '../src/core/types';

export const sampleTree = (rng: Rng, n: number = TREE_PLACES.length, shape: (i: number) => 0 | 1 = (i) => (i % 2) as 0 | 1): HomePiece[] =>
  TREE_PLACES.slice(0, n).map((place, i) => ({ id: treeId(place), by: 'both', ...piece(TREE_PARTS[place].styles[shape(i)], randomFabric(rng)) }));

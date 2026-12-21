import { boot } from './boot';
import { startGame } from './game';

void boot().then(startGame);

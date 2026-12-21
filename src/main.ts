import { boot } from './boot';
import { startGame } from './game';
import { registerServiceWorker } from './pwa';

registerServiceWorker();
void boot().then(startGame);

/** The broken bridge, and the boats that go round it. */
import type { InstallToy } from '../island.ts';
import { installBoat } from './build/boat.ts';
import { installSpan } from './build/span.ts';
import { together } from './build/shared.ts';
declare module '../core/events.ts' { interface IslandEvents { 'bridge:mended': { again: boolean }; /** One more piece holds. */ 'bridge:piece': { n: number } } }
export const installBridge: InstallToy = together('bridge', ['span', installSpan], ['boat', installBoat]);

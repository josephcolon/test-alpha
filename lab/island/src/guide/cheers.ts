/** The end of an adventure, short and seen by everybody. */
import { WHO } from '../core/types.ts';
import type { Island } from '../island.ts';
import type { Friend } from '../life/friends.ts';

/** Everybody is glad, and hearts rise from the friend it was for. */
export function gladly(is: Island, f: Friend | null): void {
  f?.joy(3);
  f?.say(1.2);
  for (const w of WHO) if (!is.heroes[w].busy) is.heroes[w].cheer();
  const at = f ?? is.heroes[is.party.lead].pos;
  is.fx.burst('heart', at.x, at.y + 2, at.z, { n: 14, color: [0xff8dbd, 0xffc94d, 0xb99aee], size: 0.24, up: 3, out: 2, fall: 0.2, life: 1.5 });
}

/** A lantern is won. */
export function shine(is: Island): void {
  is.sound.play('sparkle');
  for (let i = 0; i < 3; i++) is.tasks.after(0.3 + i * 0.4, () => {
    const p = is.heroes[is.party.lead].pos;
    is.fx.burst('star', p.x, p.y + 2.6, p.z, { n: 14, color: [0xffd267, 0xff9f5a, 0xffffff], size: 0.24, out: 3, up: 3.4, fall: 0.2, life: 1.5 });
  });
}

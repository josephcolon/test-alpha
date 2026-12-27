// Nobody gets stuck: a hero is put down all over an isle, bridges and piers included, and has to get away from there by a tap or by a finger.
//   PORT=6011 node tests/traps.mjs [isle ...] [step=1.7]      about a minute an isle; a finer step finds more and takes longer
import { chromium } from 'playwright';

const args = process.argv.slice(2), step = +(args.find((a) => a.startsWith('step='))?.slice(5) ?? 1.7), isles = args.filter((a) => !a.startsWith('step='));
if (!isles.length) isles.push('home', 'seaside', 'farm', 'snow', 'city');
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = 0;
for (const isle of isles) {
  const p = await b.newPage({ viewport: { width: 480, height: 240 } }), bad = [];
  let checked = 0;
  const open = async () => {
    await p.goto(`http://127.0.0.1:${process.env.PORT ?? 6011}/?isle=${isle}&manual&nosave&q=0.3&seed=5`);
    await p.waitForFunction(() => window.__island);
    await p.evaluate(() => {
      const I = __island;
      I.start(1, 'truck');
      I.app.settings.set({ way: 'never' });
      while (I.island.grow.bloom()) I.step(12);
    });
  };
  await open();
  for (let z = -33; z <= 33; z += step) for (let from = -46; ;) {
    const r = await p.evaluate(([from, z, step]) => {
      const I = __island, is = I.island, H = is.heroes.truck, g = is.ground, bad = [];
      let checked = 0;
      /** The farthest it gets within a second and a half, in one of four directions. */
      const far = (x, z, tap) => {
        let best = 0;
        for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          H.put(x, z);
          I.step(0.3);
          const x0 = H.pos.x, z0 = H.pos.z;
          if (tap) H.goTo(x + a * 9, z + c * 9);
          for (let k = 0; k < 14; k++) {
            H.idle = 0;
            if (!tap) H.steer(a, c, 1);
            I.step(0.1);
            best = Math.max(best, Math.hypot(H.pos.x - x0, H.pos.z - z0));
          }
          if (best > 1.8) break;
        }
        return best;
      };
      for (let x = from; x <= 46; x += step) {
        // Through a door or onto the ferry: that is a way out as well. A new page, and on behind it.
        if (I.shop.phase !== 'out' || I.trip.phase !== 'home' || is.ui.choosing) { bad.pop(); return { bad, checked, again: x }; }
        const y = g.height(x, z);
        if (y < -0.9 || !g.open(x, z, y, H.feel.r * 0.8) || g.porches.some((q) => Math.hypot(q.x - x, q.z - z) < 5)) continue;
        checked++;
        if (far(x, z, true) < 1.8) bad.push([+x.toFixed(1), +z.toFixed(1), 'by finger ' + far(x, z, false).toFixed(1)]);
      }
      return { bad, checked };
    }, [from, z, step]);
    checked += r.checked;
    bad.push(...r.bad);
    if (r.again === undefined) break;
    from = r.again;
    await open();
  }
  if (bad.length || checked < 300) failed++;
  console.log(bad.length || checked < 300 ? 'FAIL' : 'ok  ', `${isle}: away from everywhere by a tap`, `${checked} places`, JSON.stringify(bad.slice(0, 12)));
  await p.close();
}
await b.close();
process.exit(failed ? 1 : 0);

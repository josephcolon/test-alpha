import test from 'node:test';
import assert from 'node:assert/strict';
import { Rng } from '../src/core/rng.ts';
import { Events } from '../src/core/events.ts';
import { Ground, WADE } from '../src/world/ground.ts';
import { SAND, baseH, sampleBase, setLand } from '../src/world/land.ts';
import { PLACES, land } from '../src/isles/seaside/land.ts';
import { Ripples } from '../src/world/ripples.ts';
import { SandField } from '../src/world/sand.ts';
import { waveHeight } from '../src/world/waves.ts';
import { Physics } from '../src/play/physics.ts';

/** The seaside's own field; index.ts brings three.js along, which the unit tests do without. */
setLand({ land, places: PLACES, field: { x0: -20, z0: 6, stuff: { kind: 'sand', color: 0, deep: 0, dust: 0, track: 0, slope: 0.68, wet: true, depth: 9 } } });

const run = (s: SandField, sec: number): void => { for (let i = 0; i < sec * 60; i++) s.update(1 / 60); };
test('the main places are dry and the channel to the isle is deep', () => {
  const g = new Ground(new SandField());
  for (const p of ['start', 'square', 'bridgeWest', 'bridgeEast', 'isle', 'hill', 'beach'] as const) assert.ok(g.land(PLACES[p].x, PLACES[p].z) > 0.3, p);
  let deep = 0; for (let x = 17; x < 29; x += 0.25) if (g.depth(x, -4) > WADE) deep++;
  assert.ok(deep * 0.25 > 2, 'gap ' + deep * 0.25);
});
test('the isle can only be reached over the bridge', () => {
  const g = new Ground(new SandField()), out = new Float32Array(220), a = PLACES.bridgeWest, b = PLACES.bridgeEast;
  const d = g.addDeck({ id: 'b', ax: a.x, az: a.z, bx: b.x, bz: b.z, ya: 0.8, yb: 0.8, half: 1.4, on: false });
  g.path(PLACES.start.x, PLACES.start.z, PLACES.isle.x, PLACES.isle.z, out); assert.equal(g.reached, false);
  d.on = true; const n = g.path(PLACES.start.x, PLACES.start.z, PLACES.isle.x, PLACES.isle.z, out); assert.equal(g.reached, true); assert.ok(n > 20);
});
test('sand edges meet the base land', () => {
  const s = new SandField();
  for (let x = SAND.x0; x <= SAND.x1; x += 0.25) for (const z of [SAND.z0, SAND.z1]) assert.ok(Math.abs(s.sample(s.h, x, z) - sampleBase(baseH, x, z)) < 0.02);
});
test('digging and pouring keep the sand, and piles rest at a slope one can drive', () => {
  const s = new SandField(), v0 = s.volume(), dug = s.dig(-6, 12, 1.5, 0.6);
  assert.ok(dug > 0.8, 'dug ' + dug); const put = s.pour(-12, 12, 1.4, dug); assert.ok(Math.abs(put - dug) < dug * 0.15, `${put} ${dug}`);
  run(s, 3); assert.ok(Math.abs(s.volume() - v0 - put + dug) < 0.02);
  for (let k = 0; k < 6; k++) s.pour(-12, 12, 1.2, 2); run(s, 6);
  let steep = 0; for (let x = -16; x < -8; x += 0.25) steep = Math.max(steep, Math.abs(s.sample(s.h, x + 0.25, 12) - s.sample(s.h, x, 12)) / 0.25);
  assert.ok(steep < 0.95, 'steep ' + steep);
});
test('the sea runs into a channel, and a lonely hole fills slowly', () => {
  const s = new SandField(); let shore = 10; while (s.sample(s.h, -6, shore) > 0.02) shore += 0.1;
  for (let z = shore + 0.8; z > shore - 4; z -= 0.4) for (let k = 0; k < 3; k++) s.dig(-6, z, 0.9, 0.5);
  assert.ok(s.sample(s.w, -6, shore - 3.4) < 0.05); run(s, 5); assert.ok(s.sample(s.w, -6, shore - 3.4) > 0.2, 'channel ' + s.sample(s.w, -6, shore - 3.4));
  for (let k = 0; k < 4; k++) s.dig(2, 10, 1.4, 0.6); run(s, 2); const a = s.sample(s.w, 2, 10); run(s, 25); const b = s.sample(s.w, 2, 10); assert.ok(a < 0.3 && b > a + 0.15, `${a} ${b}`);
  for (let x = -19; x < 7; x += 0.5) for (let z = 7; z < 23; z += 0.5) if (sampleBase(baseH, x, z) > 0) assert.ok(s.sample(s.w, x, z) < WADE, 'never too deep where there was land');
});
test('sand survives saving', () => { const s = new SandField(); s.dig(-6, 12, 1.5, 0.6); const t = new SandField(); t.load(s.save()); assert.ok(Math.abs(s.sample(s.h, -6, 12) - t.sample(t.h, -6, 12)) < 0.03); });
test('things float on the very wave that is drawn, and stay in the world', () => {
  const g = new Ground(new SandField()), p = new Physics(g, new Ripples(), new Events()), rng = new Rng(5);
  for (let i = 0; i < 12; i++) p.add({ id: 'b' + i, x: rng.range(-44, 44), z: rng.range(-32, 32), y: 1, r: 0.5, shape: i % 2 ? 'ball' : 'float', sink: 0.4 });
  for (let i = 0; i < 60 * 90; i++) { p.time += 1 / 60; p.step(1 / 60); }
  for (const b of p.bodies) { assert.ok(Math.abs(b.x) < 48 && Math.abs(b.z) < 36 && Number.isFinite(b.y), b.id); if (b.wet) assert.ok(Math.abs(b.y - p.water(b.x, b.z)) < 0.5, b.id + ' ' + (b.y - p.water(b.x, b.z))); }
  assert.ok(Math.abs(waveHeight(3, 40, 2, 1)) < 0.4);
});

/** Road Home Island (demo): puts the world together and runs it. */
import { Color, Group, NoToneMapping, PCFShadowMap, PerspectiveCamera, SRGBColorSpace, Scene, Vector3, WebGLRenderer, type IUniform } from 'three';
import { Events } from './core/events.ts'; import { clamp } from './core/math.ts'; import { Rng } from './core/rng.ts'; import { Save, packBytes, unpackBytes } from './core/save.ts'; import { Tasks } from './core/tasks.ts'; import { other, type Who } from './core/types.ts';
import type { InstallToy, Island, Toy } from './island.ts';
import { installCoast } from './life/coast.ts'; import { installEnding } from './life/ending.ts'; import { installPulls } from './life/pulls.ts'; import { installResidents } from './life/residents.ts'; import { Wishes } from './life/wishes.ts';
import { CameraRig } from './play/camera.ts'; import { Character, type Echo } from './play/character.ts'; import { Input } from './play/input.ts'; import { Interact } from './play/interact.ts'; import { truckRig, unicornRig, type Rig } from './play/models.ts'; import { Stage } from './ui/stage.ts'; import { Marker } from './play/marker.ts'; import { Party } from './play/party.ts'; import { Physics } from './play/physics.ts'; import { Ribbon } from './play/ribbon.ts'; import { Props } from './play/props.ts';
import { Day } from './render/day.ts'; import { Fx, Tracks } from './render/fx.ts'; import { GroundPaint } from './render/groundpaint.ts'; import { noiseTexture } from './render/noise.ts'; import { Quality } from './render/quality.ts'; import { TerrainView, heightTexture } from './render/terrain.ts'; import { seeScale, shared } from './render/toy.ts'; import { WaterView } from './render/water.ts';
import { Sound } from './sound/sound.ts';
import { installBridge } from './toys/bridge.ts'; import { installDig } from './toys/dig.ts'; import { installDress } from './toys/dress.ts'; import { installPaint } from './toys/paint.ts';
import { Ui } from './ui/ui.ts'; import { Ground } from './world/ground.ts'; import { PLACES, SX, SZ, baseH, sampleBase } from './world/land.ts'; import { Paintables } from './world/paintable.ts'; import { Ripples } from './world/ripples.ts'; import { SandField } from './world/sand.ts'; import { buildProps, buildScenery } from './world/scenery.ts';

const query = new URLSearchParams(location.search), num = (k: string): number | null => { const v = Number(query.get(k)); return query.has(k) && Number.isFinite(v) ? v : null; };
const media = window.matchMedia('(prefers-reduced-motion: reduce)'); let reduced = media.matches || query.has('calm'); media.addEventListener?.('change', (e) => { reduced = e.matches; });
const stage = document.getElementById('stage')!, canvas = document.getElementById('view') as HTMLCanvasElement;

const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false, stencil: false });
renderer.outputColorSpace = SRGBColorSpace; renderer.toneMapping = NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap; renderer.info.autoReset = false;
const scene = new Scene(), events = new Events(), save = new Save(!query.has('nosave')), tasks = new Tasks(), seed = num('seed') ?? 7, rng = new Rng(seed);
const day = new Day(scene, events), fx = new Fx(scene, rng.fork(1), () => reduced), tracks = new Tracks(scene), sound = new Sound(), camera = new CameraRig(), dye = new GroundPaint();
const sand = new SandField(), ground = new Ground(sand), ripples = new Ripples(), physics = new Physics(ground, ripples, events), props = new Props(scene, physics), paint = new Paintables(events, save);
{ const s = unpackBytes(save.get<unknown>('sand', null), SX * SZ); if (s) sand.load(s); const g = unpackBytes(save.get<unknown>('ground', null), GroundPaint.savedLength); if (g) dye.load(g); }
let sandTouched = save.get<unknown>('sand', null) !== null; events.on('sand', () => { sandTouched = true; save.touch(); });
save.onWrite(() => { if (sandTouched) save.set('sand', packBytes(sand.save())); save.set('ground', packBytes(dye.save())); });
const uNoise: IUniform = { value: noiseTexture() }, terrain = new TerrainView(sand, { uPaint: { value: dye.texture }, uNoise, uCloud: day.cloud, uWaterTint: { value: new Color() } }), water = new WaterView(ripples, heightTexture(), terrain.sandTexture, uNoise, { color: day.waterSun, fog: day.fog, fogRange: day.fogRange }); scene.add(terrain.group, water.mesh);

// ---- What the world answers when the heroes move ----
const wadeT: Record<Who, number> = { truck: 0, unicorn: 0 }; const nrm = { x: 0, z: 0 }, pipe = new Vector3();
const echo: Echo = {
  step(c, x, z, side) {
    const y = ground.height(x, z, c.pos.y + 0.3); if (c.depth > 0.05) return;
    if (c.surface === 'sand' || c.surface === 'path') { ground.slope(x, z, y + 0.3, nrm); const l = 1 / Math.hypot(nrm.x, 1, nrm.z); tracks.stamp(c.who === 'truck' ? 'tyre' : 'hoof', x, y + 0.02, z, c.heading, -nrm.x * l, l, -nrm.z * l); }
    if (side > 0 && c.speed > 4 && c.surface !== 'wood') fx.burst('dot', x, y + 0.12, z, { n: 1, color: c.surface === 'grass' ? 0xd9efb4 : 0xf8e4bb, size: 0.2, out: 0.5, up: 0.8, fall: 0.1, life: 0.5 });
    if (c.who === 'unicorn') sound.play(c.surface === 'wood' ? 'hoof' : 'pad', { gain: clamp(c.speed / 6, 0.2, 1), pitch: side > 0 ? 1 : 1.12, x, z }); else if (c.surface === 'wood' && side > 0) sound.play('hoof', { gain: 0.5, pitch: 0.7, x, z });
  },
  wade(c, dt) {
    const s = c.speed, k = wadeT[c.who] + dt * (0.4 + s); wadeT[c.who] = k; if (s > 0.6) { ripples.poke(c.pos.x + c.fx * 1.2, c.pos.z + c.fz * 1.2, 0.03 * Math.min(1, s / 4), 1.0); ripples.poke(c.pos.x - c.fx * 0.9, c.pos.z - c.fz * 0.9, -0.028 * Math.min(1, s / 4), 1.0); }
    if (k > 0.75) { wadeT[c.who] = 0; const y = physics.water(c.pos.x, c.pos.z) + 0.05; if (s > 1.2) { for (const e of [-1, 1]) fx.burst('drop', c.pos.x + c.fx * 0.9 + c.fz * e * 0.85, y, c.pos.z + c.fz * 0.9 - c.fx * e * 0.85, { n: 2, color: [0xffffff, 0xd6f6fb], size: 0.1, out: 1.2, up: 1.3 + s * 0.28, fall: 0.8, life: 0.55 }); fx.burst('ring', c.pos.x - c.fx * 0.8, y, c.pos.z - c.fz * 0.8, { n: 1, size: 0.75, life: 1.1 }); } }
  },
  splash(c, f) { const y = physics.water(c.pos.x, c.pos.z) + 0.05; fx.burst('drop', c.pos.x + c.fx, y, c.pos.z + c.fz, { n: 14, color: [0xffffff, 0xcdf3fa], size: 0.15, out: 2 + f * 0.25, up: 3 + f * 0.3, fall: 0.9, life: 0.8, spread: 0.8 }); fx.burst('ring', c.pos.x, y, c.pos.z, { n: 1, size: 1.3, life: 1.2 }); ripples.poke(c.pos.x, c.pos.z, -0.16, 1.5); sound.play('splash', { x: c.pos.x, z: c.pos.z, gain: clamp(f / 4, 0.4, 1) }); events.emit('splash', { x: c.pos.x, z: c.pos.z, force: f }); },
  land(c, f) { if (c.depth < 0.1) { fx.burst('dot', c.pos.x, c.pos.y + 0.15, c.pos.z, { n: Math.round(4 + f), color: c.surface === 'grass' ? 0xe0f2c0 : 0xf8e4bb, size: 0.26, out: 2.4, up: 0.8, fall: 0.1, life: 0.55, spread: 0.8 }); sound.play('boop', { pitch: 0.75, gain: clamp(f / 6, 0.2, 0.8), x: c.pos.x, z: c.pos.z }); } },
  puff(c, big) { const a = rigs.truck.slots.pipe!.getWorldPosition(pipe); fx.burst('dot', a.x, a.y, a.z, { n: big ? 3 : 1, color: 0xffffff, size: big ? 0.3 : 0.2, out: 0.5, up: 1.3, fall: -0.02, life: 1.1, spread: 0.1 }); if (big) c.jolt(-0.5); },
  leap(c) { sound.play('whoosh', { x: c.pos.x, z: c.pos.z, gain: 0.5, pitch: 1.5 }); fx.burst('star', c.pos.x, c.pos.y + 0.4, c.pos.z, { n: 5, color: [0xffe28a, 0xffb9d6, 0xb9e4ff], size: 0.14, out: 1.2, up: 1.6, fall: 0.3, life: 0.8 }); },
  wave(c, dx, dz) { const x = c.pos.x + dx * 1.7, z = c.pos.z + dz * 1.7, y = physics.water(x, z) + 0.1; ripples.poke(x + dx, z + dz, 0.3, 2.2); for (let k = -1; k <= 1; k++) fx.burst('drop', x - dz * k * 0.9, y, z + dx * k * 0.9, { n: 5, color: [0xffffff, 0xcdf3fa, 0xa9e6f2], size: 0.17, out: 1.3, up: 3.8, fall: 0.8, life: 0.9, spread: 0.6 }); fx.burst('ring', x, y, z, { n: 1, size: 1.8, life: 1.2 }); sound.play('splash', { x, z, gain: 0.7, pitch: 0.9 }); scenery.greet(x + dx * 4, z + dz * 4); },
  bump(c, id, f) { events.emit('bump', { who: c.who, id, force: f }); },
};
const wake2 = rng.fork(2), rigs: Record<Who, Rig> = { truck: truckRig(), unicorn: unicornRig() };
const heroes: Record<Who, Character> = { truck: new Character('truck', rigs.truck, ground, physics, wake2.fork(1), echo), unicorn: new Character('unicorn', rigs.unicorn, ground, physics, wake2.fork(2), echo) };
scene.add(rigs.truck.root, rigs.unicorn.root); heroes.truck.mate = heroes.unicorn; heroes.unicorn.mate = heroes.truck; heroes.truck.put(PLACES.start.x + 1.9, PLACES.start.z, -0.35); heroes.unicorn.put(PLACES.start.x - 1.9, PLACES.start.z, 0.35);
for (const w of ['truck', 'unicorn'] as const) for (const s of rigs[w].skins) paint.add({ id: `${w}:${s.id}`, mesh: s.mesh, model: s.model, parts: Object.keys(s.model.parts), reach: 0 });
buildProps(props);
const leafCol: Record<string, readonly number[]> = { tree: [0x8fdc8c, 0x6cc47c], pine: [0x6fc99b, 0x52b087], palm: [0x74cb82, 0xd9b27e], bush: [0x8fdb8e, 0x6fca83], house: [0xfff6e4, 0xffe3c2], lamp: [0xffe6a0] };
const scenery = buildScenery(scene, ground, paint, props, physics, fx, rng.fork(3), (kind, x, y, z, f) => { const soft = kind !== 'house' && kind !== 'lamp'; fx.burst(soft ? 'petal' : 'star', x, y, z, { n: 5 + Math.round(f), color: leafCol[kind] ?? 0xffffff, size: soft ? 0.15 : 0.12, out: 1.7, up: 1.4, fall: soft ? 0.16 : 0.4, life: 1.2, spread: 0.7 }); sound.play(soft ? 'rustle' : 'knock', { x, z, gain: clamp(f / 5, 0.3, 1) }); });
physics.onKnock = (b, f) => sound.play(b.shape === 'ball' ? 'boop' : b.shape === 'barrel' ? 'knock' : 'pop', { x: b.x, z: b.z, gain: clamp(f / 7, 0.12, 0.8), pitch: b.shape === 'float' ? 1.6 : 0.85 + 0.35 / b.r });
physics.onSplash = (b, f) => { fx.burst('drop', b.x, physics.water(b.x, b.z), b.z, { n: 5, color: [0xffffff, 0xcdf3fa], size: 0.11, out: 1.4, up: 1.6 + f * 0.3, fall: 0.9, life: 0.6 }); sound.play('plip', { x: b.x, z: b.z }); };

// ---- Hands, buttons, friends ----
const input = new Input(canvas, camera, heroes), interact = new Interact(heroes, camera, physics), party = new Party(scene, heroes, ground, events); interact.groundY = (x, z) => ground.height(x, z);
const faces = { truck: portrait(rigs.truck, -0.5), unicorn: portrait(rigs.unicorn, 0.42) };
let paused = true, evening = false;
const ui = new Ui(document.getElementById('ui')!, camera, faces, {
  act(who, down) { sound.unlock(); if (down) interact.press(who); else interact.release(who); },
  swap() { sound.play('pop'); input.clear(); party.swap(); heroes[party.lead].cheer(); hello(party.lead); },
  start(count, lead) { sound.unlock(); camera.shot = null; input.count = count; input.lead = lead; party.set(count, lead); party.on = true; heroes.truck.idle = heroes.unicorn.idle = 0; ui.showTitle(false); if (count === 2) { heroes.truck.cheer(); heroes.unicorn.cheer(); } else heroes[lead].cheer(); sound.play('chime'); },
  menu(open) { paused = open; input.on = !open; input.clear(); interact.release('truck'); interact.release('unicorn'); save.flush(); },
  finger(kind, id, x, y) { const r = canvas.getBoundingClientRect(); if (!input.on) return; if (kind === 'down') input.down(id, x - r.left, y - r.top); else if (kind === 'move') input.move(id, x - r.left, y - r.top); else input.up(id, true); },
  mute() { sound.unlock(); sound.setMuted(!sound.muted); return sound.muted; },
  dusk() { evening = !(day.t > 0.6); day.to(evening ? 1 : 0, reduced ? 4 : 9); return evening; },
  fresh() { save.clear(); location.reload(); },
});
events.on('players', (e) => { input.count = e.count; input.lead = e.lead; ui.players(e.count, e.lead); }); events.on('dusk', (e) => ui.setDusk(e.on));
const hello = (who: Who): void => { const h = heroes[who]; sound.play(who === 'truck' ? 'honk' : 'whinny', { x: h.pos.x, z: h.pos.z }); h.mate?.gaze(h.pos.x, h.pos.z); events.emit('hello', { who, x: h.pos.x, z: h.pos.z }); fx.burst(who === 'truck' ? 'star' : 'heart', h.pos.x, h.pos.y + 2.6, h.pos.z, { n: 5, color: who === 'truck' ? 0xffd86e : 0xff9fc4, size: 0.2, up: 2.2, out: 1, fall: 0.15, life: 1 }); };
input.onTouch = () => sound.unlock(); input.onTap = (who, x, y) => interact.tap(who, x, y); input.onKeyAct = (who, down) => { if (down) interact.press(who); else interact.release(who); };
interact.onGo = (who, x, z) => { fx.burst('ring', x, ground.height(x, z) + 0.12, z, { n: 1, size: 0.8, life: 0.7, color: who === 'truck' ? 0xffe08a : 0xffb9d6 }); sound.play('tap'); }; interact.onHello = (who) => { heroes[who].cheer(); hello(who); scenery.greet(heroes[who].pos.x, heroes[who].pos.z); };
// Riding together, and a button that is never empty: the unicorn can always jump, the truck can always say hello.
interact.onFriend = (who) => { if (who === 'unicorn' || party.count === 1) party.climb(); else { hello(who); heroes.unicorn.cheer(); } };
const seatThing = interact.add({ id: 'ride', x: 0, y: 1, z: 0, size: 0, reach: 3.2, rank: 0.05, acts: { unicorn: { icon: 'ride', can: () => party.canBoard && heroes.truck.speed < 2.5, run: () => party.climb() } } });
interact.addVerb({ id: 'off', who: 'unicorn', icon: 'off', aboard: true, run: () => party.hopOff() });
interact.addVerb({ id: 'jump', who: 'unicorn', icon: 'jump', rank: 0, run: () => { heroes.unicorn.hop(5.4); sound.play('pop', { pitch: 1.2 }); const p = heroes.unicorn.pos; scenery.greet(p.x, p.z); } });
interact.addVerb({ id: 'horn', who: 'truck', icon: 'horn', rank: 0, run: () => { heroes.truck.jolt(1.2, 0, 1.4); hello('truck'); const p = heroes.truck.pos; scenery.greet(p.x, p.z); } });
const marker = new Marker(scene, ground); input.onLead = (who, x, z) => marker.lead(who, x, z);
const ribbon = new Ribbon(scene); party.onStretch = (k) => sound.play('hum', { gain: 0.35 + 0.3 * k, pitch: 0.8 + k * 0.5, x: heroes.truck.pos.x, z: heroes.truck.pos.z }); party.onSpring = (x, y, z) => { sound.play('boing', { x, z }); fx.burst('heart', x, y, z, { n: 5, color: [0xff9fc4, 0xffd86e, 0x8fd2f5], size: 0.24, out: 2, up: 2.2, fall: 0.2, life: 1.2 }); };
ui.learnt = input.used; party.onBubble = (_w, on) => sound.play(on ? 'whoosh' : 'pop');
const wishes = new Wishes(save, events, ui); wishes.onGrant = (x, y, z) => { sound.play('chime'); fx.burst('heart', x, y, z, { n: 12, color: [0xff8dbd, 0xffc94d, 0xb99aee], size: 0.24, up: 3, out: 1.8, fall: 0.2, life: 1.5 }); };

let time = 0;
const island: Island = { scene, renderer, camera, day, fx, tracks, sound, ui, input, interact, party, heroes, physics, props, ground, sand, ripples, paint, dye, scenery, wishes, events, save, tasks, rng: rng.fork(9), get time() { return time; }, get reduced() { return reduced; } };
const toys: Toy[] = []; const broken: string[] = [];
for (const [name, f] of [['bridge', installBridge], ['dig', installDig], ['paint', installPaint], ['dress', installDress], ['residents', installResidents], ['coast', installCoast], ['pulls', installPulls], ['ending', installEnding]] as [string, InstallToy][]) { try { toys.push(f(island)); } catch (e) { broken.push(name); console.error('toy ' + name + ' did not install', e); } }

// ---- The live cards of the title ----
const cards = new Stage(document.getElementById('ui')!, heroes, day.sun, day.hemi, (h) => ground.height(h.pos.x, h.pos.z, h.pos.y));

// ---- One step of the world, and one picture ----
let sea = 0, cpu = 0;
function step(dt: number): void {
  time += dt; (shared.uTime as IUniform).value = time; physics.time = time; camera.reduced = reduced; shared.uWind.value = reduced ? 0.35 : 1;
  seatThing.x = heroes.truck.pos.x; seatThing.z = heroes.truck.pos.z; input.update(dt); marker.update(dt, time); party.update(dt); ribbon.update(dt, time, party, heroes.truck, heroes.unicorn, reduced); interact.update(dt); heroes.truck.update(dt); heroes.unicorn.update(dt); apart(dt); physics.step(dt); sand.update(dt); ripples.step(); tasks.update(dt);
  for (let i = 0; i < toys.length; i++) toys[i]!.update?.(dt);
  scenery.update(dt, time, day.night); paint.update(dt); wishes.update(dt); fx.update(dt); day.update(dt); save.update(dt); if (ui.choosing) cards.update(dt, reduced);
  const l = heroes[party.lead], o = heroes[other(party.lead)]; camera.follow(l.pos.x, l.pos.y, l.pos.z, l.vx, l.vz, o.pos.x, o.pos.y, o.pos.z, o.vx, o.vz, party.count === 2 ? 0.5 : 0.22, dt); ripples.focus(camera.focus.x, camera.focus.z);
}
/** The two heroes are soft to each other: they squeeze past and never block a bridge. */
let boop = 0;
function apart(dt: number): void {
  const a = heroes.truck, b = heroes.unicorn; boop -= dt; if (a.carried || b.carried) return; const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz) || 0.01, near = ground.deckAt(a.pos.x, a.pos.z, a.pos.y) ? 1.5 : 2.15, over = near - d; if (over <= 0 || Math.abs(a.pos.y - b.pos.y) > 1.5) return;
  const nx = dx / d, nz = dz / d, k = over * Math.min(1, dt * 9), ka = a.idle < b.idle ? 0.15 : 0.6; const ax = a.pos.x - nx * k * ka, az = a.pos.z - nz * k * ka, bx = b.pos.x + nx * k * (1 - ka), bz = b.pos.z + nz * k * (1 - ka);
  if (ground.open(ax, az, a.pos.y, a.feel.r * 0.8) && !a.busy) { a.pos.x = ax; a.pos.z = az; } if (ground.open(bx, bz, b.pos.y, b.feel.r * 0.8) && !b.busy) { b.pos.x = bx; b.pos.z = bz; }
  const hit = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; if (hit > 3 && boop <= 0) { boop = 1.2; a.jolt(1.2); b.jolt(-1.5, 0, 1); sound.play('boop', { x: a.pos.x, z: a.pos.z }); fx.burst('heart', (a.pos.x + b.pos.x) / 2, a.pos.y + 2.2, (a.pos.z + b.pos.z) / 2, { n: 3, color: 0xff9fc4, size: 0.18, up: 1.8, out: 0.8, fall: 0.1, life: 0.9 }); }
}
const see = { x: 0, y: 0, z: 0 }; let drawn = 0;
function draw(): void {
  const T = heroes.truck, U = heroes.unicorn, f = camera.focus, r = quality.ratio; for (let i = 0; i < toys.length; i++) toys[i]!.draw?.();
  { const far = ui.choosing ? 0.8 : clamp((camera.dist - 25) / 6, 0, 1); terrain.detail(camera.dist > (terrain.isFar ? 27 : 28.5)); scenery.tufts.keep = 1 - far; scenery.flowers.keep = 1 - far * 0.45; for (const b of scenery.decor.batches) b.keep = 1 - far; const rr = camera.dist * Math.tan((camera.cam.fov * Math.PI) / 360) * camera.cam.aspect * 1.32 + 2; for (let i = 0; i < scenery.batches.length; i++) scenery.batches[i]!.cull(f.x, f.z, rr); props.sync(f.x, f.z, rr); }
  terrain.sync(); dye.sync(); water.sync(f.x, f.z - 2); day.follow(f.x, f.z - 2, clamp(camera.dist * 0.82, 18, 36));
  (shared.uPushA.value as Vector3).set(T.pos.x, T.pos.z, T.air ? 0 : 1); (shared.uPushB.value as Vector3).set(U.pos.x, U.pos.z, U.air ? 0 : 1);
  camera.toScreen(T.pos.x, T.pos.y + 1, T.pos.z, see); (shared.uSeeA.value as Vector3).set(see.x * r, (camera.height - see.y) * r, see.z); camera.toScreen(U.pos.x, U.pos.y + 1, U.pos.z, see); (shared.uSeeB.value as Vector3).set(see.x * r, (camera.height - see.y) * r, see.z);
  seeScale.value = (1.75 * camera.height * r) / (2 * Math.tan((camera.cam.fov * Math.PI) / 360));
  const g = sampleBase(baseH, f.x, f.z); sea += (clamp(1 - g / 1.7, 0.15, 1) - sea) * 0.05; sound.listen(f.x, f.z); sound.hum(paused ? 0 : clamp(Math.abs(T.speed) / T.feel.max, 0, 1), sea, Math.max(T.wading ? T.speed / 7 : 0, U.wading ? U.speed / 7 : 0), time);
  { const a = ui.faceAt[0]!, b = ui.faceAt[1]!; camera.toScreen(T.pos.x, T.pos.y + 1.7, T.pos.z, a); camera.toScreen(U.pos.x, U.pos.y + 2, U.pos.z, b); } ui.update(interact.offer, Math.min(0.1, Math.max(0, time - drawn))); drawn = time; renderer.info.reset(); if (ui.choosing) cards.hide(true); renderer.render(scene, camera.cam); if (ui.choosing) cards.draw(renderer, time, reduced);
}
const quality = new Quality(renderer, num('q'), () => size());
function size(): void { const w = Math.max(1, stage.clientWidth), h = Math.max(1, stage.clientHeight); renderer.setSize(w, h, false); camera.resize(w, h); }
new ResizeObserver(() => size()).observe(stage); size();

/** A picture of a hero for the cards, drawn by the game itself. */
function portrait(rig: Rig, turn: number): HTMLCanvasElement {
  const S = 256, out = document.createElement('canvas'); out.width = out.height = S; const sc = new Scene(), g = new Group(), cam = new PerspectiveCamera(24, 1, 1, 50), par = rig.root.parent; const sun = day.sun.clone(), hemi = day.hemi.clone(); sun.castShadow = false; sun.position.set(-4, 8, 8); sun.target.position.set(0, 0, 0); sc.add(g, sun, sun.target, hemi); const p = rig.root.position.clone(), ry = rig.root.rotation.y; g.add(rig.root); rig.root.position.set(0, 0, 0); rig.root.rotation.y = turn; cam.position.set(0, 3.1, 8.4); cam.lookAt(0, 1.18, 0);
  renderer.setPixelRatio(1); renderer.setSize(S, S, false); renderer.setClearColor(0x000000, 0); sc.background = null; const x = out.getContext('2d')!; renderer.render(sc, cam); x.drawImage(canvas, 0, 0, S, S); const px = x.getImageData(0, 0, S, S); // the canvas is opaque: clear what is still black
  for (let i = 0; i < px.data.length; i += 4) if (px.data[i]! + px.data[i + 1]! + px.data[i + 2]! < 12) px.data[i + 3] = 0; x.putImageData(px, 0, 0); rig.root.position.copy(p); rig.root.rotation.y = ry; par?.add(rig.root); return out;
}

// ---- The loop ----
let odd = 1; let last = 0, raf = 0, lost = false, manual = query.has('manual');
const debug = query.has('debug') ? document.createElement('pre') : null; if (debug) { debug.style.cssText = 'position:absolute;left:8px;top:8px;margin:0;padding:6px 8px;font:11px/1.35 monospace;background:rgba(255,255,255,.75);border-radius:8px;pointer-events:none;color:#4a4060'; stage.append(debug); } let dbg = 0;
function advance(dt: number): void { const n = Math.max(1, Math.ceil(dt * 60 - 0.25)), h = dt / n; for (let i = 0; i < n; i++) step(h); }
function frame(now: number): void {
  raf = requestAnimationFrame(frame); if (lost || manual) { last = now; return; } const ms = Math.min(1000, now - last || 16.7); last = now; quality.frame(ms); const a = performance.now(); advance(Math.min(ms / 1000, 0.1)); cpu += (performance.now() - a - cpu) * 0.05;
  // Behind the cards the island needs no more than every other picture, and its shadows hardly move.
  if (ui.choosing) { odd++; if (odd % 2 && ms < 30) return; renderer.shadowMap.autoUpdate = odd % 12 < 2; } else renderer.shadowMap.autoUpdate = true; draw();
  if (debug && (dbg += ms) > 300) { dbg = 0; const i = renderer.info.render; debug.textContent = `${quality.fps.toFixed(0)} fps  x${quality.ratio}\n${i.calls} calls\n${(i.triangles / 1000).toFixed(1)}k tris\nstep ${cpu.toFixed(2)} ms`; }
}
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; }); canvas.addEventListener('webglcontextrestored', () => { lost = false; dye.texture.clearUpdateRanges(); last = 0; });
const hide = (): void => { input.clear(); interact.release('truck'); interact.release('unicorn'); save.touch(); save.flush(); sound.sleep(true); cancelAnimationFrame(raf); raf = 0; };
document.addEventListener('visibilitychange', () => { if (document.hidden) hide(); else if (!raf) { last = 0; sound.sleep(false); raf = requestAnimationFrame(frame); } }); window.addEventListener('pagehide', () => { save.touch(); save.flush(); });
for (const t of ['contextmenu', 'gesturestart', 'dblclick', 'selectstart', 'dragstart']) document.addEventListener(t, (e) => e.preventDefault()); document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

camera.shot = { x: -4.4, y: 1.7, z: 3.8, dist: 19, pitch: 0.2, yaw: 0.1 }; camera.snap(-4.4, 1.7, 3.8, 23, 0.26, 0.28); party.set(1, 'truck'); ui.showTitle(true); const dusk0 = num('t'); if (dusk0 !== null) day.to(dusk0, 0.01);
declare global { interface Window { __island: unknown } }
window.__island = {
  island, step(sec: number) { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) step(1 / 60); }, draw, set manual(v: boolean) { manual = v; }, broken,
  start(count: 1 | 2 = 1, lead: Who = 'truck') { party.set(count, lead); party.on = true; camera.shot = null; ui.showTitle(false); heroes.truck.idle = heroes.unicorn.idle = 0; },
  /** Time `sec` of game steps without drawing: ms per step, and heap growth where the browser tells. */
  measure(sec: number) { const mem = (): number => (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0, n = Math.round(sec * 60), m0 = mem(), a = performance.now(); for (let i = 0; i < n; i++) step(1 / 60); return { ms: (performance.now() - a) / n, bytes: (mem() - m0) / n }; },
  get state() { const h = (c: Character) => ({ x: +c.pos.x.toFixed(2), y: +c.pos.y.toFixed(2), z: +c.pos.z.toFixed(2), speed: +c.speed.toFixed(2), depth: +c.depth.toFixed(2), air: c.air, busy: c.busy, going: c.going, surface: c.surface, carried: c.carried }); return { time, paused, players: party.count, lead: party.lead, truck: h(heroes.truck), unicorn: h(heroes.unicorn), offer: { truck: interact.offer.truck?.icon ?? null, unicorn: interact.offer.unicorn?.icon ?? null }, day: day.t, granted: wishes.granted, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ratio: quality.ratio, rows: terrain.rowsSent }; },
  get toys() { return Object.fromEntries(toys.map((t) => [t.id, t.state?.() ?? null])); },
};
raf = requestAnimationFrame(frame);

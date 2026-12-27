/**
 * One isle, alive: everything that is made when an isle opens and thrown away when the ferry leaves.
 *
 * Only one World may exist at a time, because the land itself (world/land.ts) is one set of grids.
 * It is built in pieces, one per frame, so that the ferry on the picture map never stutters:
 *
 *   const w = new World(app, def); for (const _ of w.build()) await nextFrame; ... w.dispose();
 */
import { Color, InstancedMesh, Mesh, Scene, Vector3, type DataTexture, type IUniform, type Material, type Object3D, type Texture } from 'three';
import { Events } from '../core/events.ts';
import { clamp } from '../core/math.ts';
import { Rng } from '../core/rng.ts';
import { packBytes, unpackBytes } from '../core/save.ts';
import { Tasks } from '../core/tasks.ts';
import { WHO, other, type Who } from '../core/types.ts';
import { Adventures } from '../guide/adventures.ts';
import { Guide } from '../guide/guide.ts';
import type { Island, Toy } from '../island.ts';
import type { IsleDef } from '../isles/types.ts';
import { toss } from '../life/asks.ts';
import { installLessons } from '../learn/lessons.ts';
import { Learn } from '../learn/learn.ts';
import { Folk } from '../life/folk.ts';
import { Grow } from '../life/grow.ts';
import { HeroLooks } from '../life/looks.ts';
import { bake } from '../render/bake.ts';
import { FarModels } from '../render/far.ts';
import { MadeBox } from '../life/made.ts';
import { Wishes } from '../life/wishes.ts';
import { Character } from '../play/character.ts';
import { Interact } from '../play/interact.ts';
import { Marker } from '../play/marker.ts';
import { truckRig, unicornRig, type Rig } from '../play/models.ts';
import { Party } from '../play/party.ts';
import { Together } from '../play/together.ts';
import { Physics } from '../play/physics.ts';
import { Props } from '../play/props.ts';
import { Ribbon } from '../play/ribbon.ts';
import { Day } from '../render/day.ts';
import { Fx, Tracks } from '../render/fx.ts';
import { GroundPaint } from '../render/groundpaint.ts';
import { buildSky } from '../render/sky.ts';
import { TerrainView, heightTexture } from '../render/terrain.ts';
import { isShared, seeScale, shared } from '../render/toy.ts';
import { WaterView } from '../render/water.ts';
import { aboard, resetShared } from '../toys/build/shared.ts';
import { Doors } from '../world/doors.ts';
import { installFerry, type Ferry } from '../world/ferry.ts';
import { Ground } from '../world/ground.ts';
import { PLACES, STUFF, SX, SZ, baseH, sampleBase, setLand } from '../world/land.ts';
import { Paintables } from '../world/paintable.ts';
import { Ripples } from '../world/ripples.ts';
import { SandField } from '../world/sand.ts';
import { defineProps } from '../world/toybox.ts';
import type { App } from './app.ts';
import { makeEcho } from './echo.ts';
import { IsleBench } from './workshop.ts';

type Building = { -readonly [K in keyof Island]: Island[K] };

export class World {
  readonly is: Island;
  readonly def: IsleDef;
  readonly toys: Toy[] = [];
  /** Names of toys that threw while they were installed. */
  readonly broken: string[] = [];
  readonly rigs: Record<Who, Rig>;
  ferry!: Ferry;
  terrain!: TerrainView;
  /** Set when it is built; nothing may step or draw it before. */
  ready = false;
  /** Coarser models for far pictures. */
  private models!: FarModels;

  private readonly app: App;
  private readonly b: Building;
  private readonly leaving: (() => void)[] = [];
  private water!: WaterView;
  private heights!: DataTexture;
  private ribbon!: Ribbon;
  private marker!: Marker;
  /** The bird, the trail and the card (DESIGN 9). */
  guide!: Guide;
  private seat!: { x: number; z: number };
  private time = 0;
  private drawn = 0;
  private sea = 0;
  private boop = 0;
  private readonly see = { x: 0, y: 0, z: 0 };

  constructor(app: App, def: IsleDef) {
    this.app = app;
    this.def = def;
    this.rigs = { truck: truckRig(), unicorn: unicornRig() };
    const world = this;
    this.b = {
      renderer: app.renderer, camera: app.camera, sound: app.sound, ui: app.ui, input: app.input, session: app.session, global: app.book.global, settings: app.settings,
      id: def.id, def, look: def.look,
      get time() { return world.time; },
      get reduced() { return app.reduced; },
      openMap: () => app.trip.board(),
      onLeave: (fn: () => void) => { world.leaving.push(fn); },
    } as unknown as Building;
    this.is = this.b;
  }

  /** Makes the isle, piece by piece. */
  *build(): Generator<void> {
    const { b, app, def, rigs } = this, rng = new Rng(app.seed);
    resetShared();
    setLand(def);
    // Shovel, castle and hooves on the buttons show what the ground is made of here.
    app.ui.stuff(STUFF.color);
    yield;

    // ---- Ground, water, light ----
    const scene = (b.scene = new Scene()), events = (b.events = new Events()), save = (b.save = app.book.isle(def.id));
    b.tasks = new Tasks();
    b.day = new Day(scene, events, def.look.light);
    buildSky(scene, def.look);
    b.fx = new Fx(scene, rng.fork(1), () => app.reduced);
    b.tracks = new Tracks(scene, STUFF.track);
    b.dye = new GroundPaint();
    b.sand = new SandField();
    b.ground = new Ground(b.sand);
    b.ripples = new Ripples();
    b.physics = new Physics(b.ground, b.ripples, events);
    b.props = new Props(scene, b.physics);
    b.paint = new Paintables(events, save, b.global);
    this.restoreGround();
    yield;
    this.heights = heightTexture();
    this.terrain = new TerrainView(b.sand, { uPaint: { value: b.dye.texture }, uNoise: app.noise, uCloud: b.day.cloud, uWaterTint: { value: new Color() } }, def.look);
    yield;
    this.water = new WaterView(b.ripples, this.heights, this.terrain.sandTexture, app.noise, { color: b.day.waterSun, fog: b.day.fog, fogRange: b.day.fogRange }, def.look.water);
    scene.add(this.terrain.group, this.water.mesh);
    yield;

    // ---- The two heroes, and who listens to them ----
    this.makeHeroes(rng.fork(2));
    defineProps(b.props);
    this.answerThings();
    b.wishes = new Wishes(save, events, b.ui);
    b.grow = new Grow(b, def);
    b.wishes.stage = () => b.grow.stage;
    b.made = new MadeBox(b.global, events, def.id);
    b.learn = new Learn(b.global, app.settings, rng.fork(77));
    b.folk = new Folk(b);
    b.wishes.onGrant = (x, y, z) => {
      b.sound.play('chime');
      b.fx.burst('heart', x, y, z, { n: 12, color: [0xff8dbd, 0xffc94d, 0xb99aee], size: 0.24, up: 3, out: 1.8, fall: 0.2, life: 1.5 });
    };
    b.looks = new HeroLooks(b);
    b.bench = new IsleBench(b, app.shop);
    b.together = new Together(b);
    b.doors = new Doors(b);
    b.door = (s) => b.doors.add(s);
    yield;

    // ---- The place itself ----
    b.rng = rng.fork(3);
    // The jetty comes first, so that no bush grows on it.
    this.ferry = installFerry(b);
    this.ferry.onBoard = () => app.trip.board();
    b.adventures = new Adventures(b);
    b.scenery = def.build(b);
    b.rng = rng.fork(9);
    yield;
    // Every isle has the learning wishes; its own folder need not know.
    for (const [name, install] of [...def.toys, ['lessons', installLessons] as const]) {
      try {
        this.toys.push(install(b));
      } catch (e) {
        this.broken.push(name);
        console.error('toy ' + name + ' did not install', e);
      }
      yield;
    }
    this.toys.push(this.ferry);
    b.grow.ready();
    this.guide = new Guide(b, this.marker);
    b.ground.collidersChanged();
    bake(b.scene);
    this.models = new FarModels(b.scene, WHO.map((w) => this.rigs[w].root));
    b.save.onWrite(() => this.keepSpots());
    this.ready = true;
  }

  /** Where both stand, for the next time the page is opened. */
  private keepSpots(): void {
    const { heroes, save, ground } = this.is, out: Record<string, number[]> = {};
    for (const w of WHO) {
      const h = heroes[w], { x, z } = h.pos;
      // Not from inside a house, from a boat or out at sea: then the last good place counts.
      if (!h.carried && !h.busy && ground.open(x, z, h.pos.y, h.feel.r * 0.8)) out[w] = [+x.toFixed(1), +z.toFixed(1), +h.heading.toFixed(2)];
    }
    if (Object.keys(out).length) save.set('heroes', { ...save.record('heroes'), ...out });
  }

  /** Opened again: they stand where they were left. After a trip they come from the ferry instead. */
  restoreSpots(): void {
    const { heroes, save, ground } = this.is, had = save.record<unknown>('heroes'), near = { x: 0, z: 0 };
    for (const w of WHO) {
      const v = had[w], at = Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === 'number' && Number.isFinite(n)) ? (v as number[]) : null;
      if (!at) continue;
      // Left leaning against a tree or a wall, or something has been built there since: just beside it is as good.
      ground.nearestOpen(at[0]!, at[1]!, heroes[w].feel.r, near);
      if (Math.hypot(near.x - at[0]!, near.z - at[1]!) < 3) heroes[w].put(near.x, near.z, at[2]!);
    }
    // Together, however far apart the last visit ended for a child who played alone.
    const lead = heroes[this.is.party.lead].pos, mate = heroes[other(this.is.party.lead)], spot = { x: 0, z: 0 };
    if (Math.hypot(mate.pos.x - lead.x, mate.pos.z - lead.z) < 14) return;
    ground.nearestOpen(lead.x - 2.6, lead.z + 1, mate.feel.r, spot);
    mate.put(spot.x, spot.z);
  }

  private restoreGround(): void {
    const { b } = this, sand = unpackBytes(b.save.get<unknown>('sand', null), SX * SZ), dye = unpackBytes(b.save.get<unknown>('ground', null), GroundPaint.savedLength);
    if (sand) b.sand.load(sand);
    if (dye) b.dye.load(dye);
    let touched = sand !== null;
    b.events.on('sand', () => { touched = true; b.save.touch(); });
    b.save.onWrite(() => {
      if (touched) b.save.set('sand', packBytes(b.sand.save()));
      b.save.set('ground', packBytes(b.dye.save()));
    });
  }

  private makeHeroes(rng: Rng): void {
    const { b, rigs, app } = this, echo = makeEcho(() => b, rigs), { scene, ground, physics, events, sound, fx } = b;
    const truck = new Character('truck', rigs.truck, ground, physics, rng.fork(1), echo), unicorn = new Character('unicorn', rigs.unicorn, ground, physics, rng.fork(2), echo);
    b.heroes = { truck, unicorn };
    scene.add(rigs.truck.root, rigs.unicorn.root);
    truck.mate = unicorn;
    unicorn.mate = truck;
    truck.put(PLACES.start.x + 1.9, PLACES.start.z, -0.35);
    unicorn.put(PLACES.start.x - 1.9, PLACES.start.z, 0.35);
    for (const w of WHO) for (const s of rigs[w].skins) b.paint.add({ id: `${w}:${s.id}`, mesh: s.mesh, model: s.model, parts: Object.keys(s.model.parts), reach: 0 });

    const interact = (b.interact = new Interact(b.heroes, b.camera, physics)), party = (b.party = new Party(scene, b.heroes, ground, events));
    party.atWork = aboard;
    interact.groundY = (x, z) => ground.height(x, z);
    interact.onGo = (who, x, z) => {
      fx.burst('ring', x, ground.height(x, z) + 0.12, z, { n: 1, size: 0.8, life: 0.7, color: who === 'truck' ? 0xffe08a : 0xffb9d6 });
      sound.play('tap');
    };
    interact.onHello = (who) => { b.heroes[who].cheer(); this.hello(who); b.scenery.greet(b.heroes[who].pos.x, b.heroes[who].pos.z); };
    // Riding together, and a button that is never empty: the unicorn can always jump, the truck can always say hello.
    interact.onFriend = (who) => {
      if (who === 'unicorn' || party.count === 1) party.climb();
      else { this.hello(who); unicorn.cheer(); }
    };
    this.seat = interact.add({ id: 'ride', x: 0, y: 1, z: 0, size: 0, reach: 3.2, rank: 0.05, acts: { unicorn: { icon: 'ride', can: () => party.canBoard && truck.speed < 2.5, run: () => party.climb() } } });
    interact.addVerb({ id: 'off', who: 'unicorn', icon: 'off', aboard: true, run: () => party.hopOff() });
    interact.addVerb({ id: 'jump', who: 'unicorn', icon: 'jump', rank: 0, run: () => { unicorn.hop(5.4); sound.play('pop', { pitch: 1.2 }); b.scenery.greet(unicorn.pos.x, unicorn.pos.z); } });
    interact.addVerb({ id: 'horn', who: 'truck', icon: 'horn', rank: 0, run: () => { truck.jolt(1.2, 0, 1.4); this.hello('truck'); b.scenery.greet(truck.pos.x, truck.pos.z); } });

    this.marker = new Marker();
    this.ribbon = new Ribbon(scene);
    party.onStretch = (k) => sound.play('hum', { gain: 0.35 + 0.3 * k, pitch: 0.8 + k * 0.5, x: truck.pos.x, z: truck.pos.z });
    party.onSpring = (x, y, z) => {
      sound.play('boing', { x, z });
      fx.burst('heart', x, y, z, { n: 5, color: [0xff9fc4, 0xffd86e, 0x8fd2f5], size: 0.24, out: 2, up: 2.2, fall: 0.2, life: 1.2 });
    };
    party.onBubble = (_w, on) => sound.play(on ? 'whoosh' : 'pop');
    events.on('players', (e) => { app.input.count = e.count; app.input.lead = e.lead; app.ui.players(e.count, e.lead); });
    events.on('dusk', (e) => app.ui.setDusk(e.on));
  }

  /** Knocks and splashes of loose things. */
  private answerThings(): void {
    const { physics, sound, fx } = this.b;
    physics.onLost = (b) => toss(this.b, b, b.hx, b.hz, 1.6);
    physics.onKnock = (b, f) => sound.play(b.shape === 'ball' ? 'boop' : b.shape === 'barrel' ? 'knock' : 'pop', { x: b.x, z: b.z, gain: clamp(f / 7, 0.12, 0.8), pitch: b.shape === 'float' ? 1.6 : 0.85 + 0.35 / b.r });
    physics.onSplash = (b, f) => {
      fx.burst('drop', b.x, physics.water(b.x, b.z), b.z, { n: 5, color: [0xffffff, 0xcdf3fa], size: 0.11, out: 1.4, up: 1.6 + f * 0.3, fall: 0.9, life: 0.6 });
      sound.play('plip', { x: b.x, z: b.z });
    };
  }

  /** Honk or whinny; the other hero and all friends near by answer. */
  hello(who: Who): void {
    const { b } = this, h = b.heroes[who], truck = who === 'truck';
    b.sound.play(truck ? 'honk' : 'whinny', { x: h.pos.x, z: h.pos.z });
    h.mate?.gaze(h.pos.x, h.pos.z);
    b.events.emit('hello', { who, x: h.pos.x, z: h.pos.z });
    b.fx.burst(truck ? 'star' : 'heart', h.pos.x, h.pos.y + 2.6, h.pos.z, { n: 5, color: truck ? 0xffd86e : 0xff9fc4, size: 0.2, up: 2.2, out: 1, fall: 0.15, life: 1 });
  }

  /** The hands of the children belong to this isle now. */
  takeHands(): void {
    const { app, is, marker } = this, { input } = app;
    input.steerWith(is.heroes);
    input.onTap = (who, x, y) => is.interact.tap(who, x, y);
    input.onKeyAct = (who, down) => { if (down) is.interact.press(who); else is.interact.release(who); };
    input.onLead = (who, x, z) => marker.lead(who, x, z);
  }

  // ---- One step, and one picture ----

  step(dt: number): void {
    const { b, app } = this, { truck, unicorn } = b.heroes, { camera, party } = b;
    this.time += dt;
    (shared.uTime as IUniform).value = this.time;
    shared.uWind.value = app.reduced ? 0.35 : 1;
    b.physics.time = this.time;
    camera.reduced = app.reduced;
    this.seat.x = truck.pos.x;
    this.seat.z = truck.pos.z;
    app.input.update(dt);
    party.update(dt);
    this.ribbon.update(dt, this.time, party, truck, unicorn, app.reduced);
    b.interact.update(dt);
    this.guide.hands();
    truck.update(dt);
    unicorn.update(dt);
    b.looks.update(dt);
    this.apart(dt);
    b.physics.step(dt);
    b.sand.update(dt);
    b.ripples.step();
    b.tasks.update(dt);
    b.folk.update(dt);
    for (let i = 0; i < this.toys.length; i++) this.toys[i]!.update?.(dt);
    b.doors.update(dt);
    b.together.update(dt);
    b.scenery.update(dt, this.time, b.day.night);
    b.paint.update(dt);
    b.wishes.update(dt);
    b.grow.update(dt);
    this.guide.update(dt);
    b.fx.update(dt);
    b.day.update(dt);
    const l = b.heroes[party.lead], o = b.heroes[other(party.lead)];
    this.lean(l, o, dt);
    camera.follow(l.pos.x, l.pos.y, l.pos.z, l.vx, l.vz, o.pos.x, o.pos.y, o.pos.z, o.vx, o.vz, party.count === 2 ? 0.5 : 0.22, dt);
    b.ripples.focus(camera.focus.x, camera.focus.z);
  }

  /**
   * Where the picture leans while nobody steers: out at sea back to the land, in front of a workshop up to the sign over
   * its door. Under a finger it only ever goes back to the middle: a picture that moves with the place
   * would move the ground under the finger, and lead it round in circles.
   */
  private lean(l: Character, o: Character, dt: number): void {
    const { b } = this, { lean } = b.camera, two = b.party.count === 2, x = two ? (l.pos.x + o.pos.x) / 2 : l.pos.x, z = two ? (l.pos.z + o.pos.z) / 2 : l.pos.z;
    let gx = 0, gz = 0, dist = 0;
    const led = l.idle < 0.5 || (two && o.idle < 0.5);
    const out = clamp((0.5 - sampleBase(baseH, x, z)) / 1.3, 0, 1);
    if (led) gx = 0;
    else if (out > 0 && !b.ground.deckAt(x, z, l.pos.y)) {
      const start = this.def.places.start!, dx = start.x - x, dz = start.z - z, d = Math.hypot(dx, dz) || 1;
      gx = (dx / d) * 7 * out;
      gz = (dz / d) * 3.6 * out;
      dist = 27 * out;
    } else {
      const near = b.doors.ahead(x, z);
      gz = -3.4 * near;
      dist = 25.5 * near;
    }
    const k = 1 - Math.exp(-1.6 * dt);
    lean.x += (gx - lean.x) * k;
    lean.z += (gz - lean.z) * k;
    lean.dist += (dist - lean.dist) * k;
  }

  /** The two heroes are soft to each other: they squeeze past and never block a bridge. */
  private apart(dt: number): void {
    const { is } = this, a = is.heroes.truck, b = is.heroes.unicorn, { ground } = is;
    this.boop -= dt;
    if (a.carried || b.carried) return;
    const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz) || 0.01;
    const over = (ground.deckAt(a.pos.x, a.pos.z, a.pos.y) ? 1.5 : 2.15) - d;
    if (over <= 0 || Math.abs(a.pos.y - b.pos.y) > 1.5) return;
    // Whoever is being led gives way less.
    const nx = dx / d, nz = dz / d, k = over * Math.min(1, dt * 9), ka = a.idle < b.idle ? 0.15 : 0.6;
    const ax = a.pos.x - nx * k * ka, az = a.pos.z - nz * k * ka, bx = b.pos.x + nx * k * (1 - ka), bz = b.pos.z + nz * k * (1 - ka);
    if (ground.open(ax, az, a.pos.y, a.feel.r * 0.8) && !a.busy) { a.pos.x = ax; a.pos.z = az; }
    if (ground.open(bx, bz, b.pos.y, b.feel.r * 0.8) && !b.busy) { b.pos.x = bx; b.pos.z = bz; }
    const hit = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
    if (hit <= 3 || this.boop > 0) return;
    this.boop = 1.2;
    a.jolt(1.2);
    b.jolt(-1.5, 0, 1);
    is.sound.play('boop', { x: a.pos.x, z: a.pos.z });
    is.fx.burst('heart', (a.pos.x + b.pos.x) / 2, a.pos.y + 2.2, (a.pos.z + b.pos.z) / 2, { n: 3, color: 0xff9fc4, size: 0.18, up: 1.8, out: 0.8, fall: 0.1, life: 0.9 });
  }

  /** Everything up to the picture itself, which the app draws. */
  draw(): void {
    const { b, app, terrain, see } = this, { camera, scenery, sound, ui } = b, T = b.heroes.truck, U = b.heroes.unicorn, f = camera.focus, r = app.quality.ratio;
    for (let i = 0; i < this.toys.length; i++) this.toys[i]!.draw?.();
    b.folk.draw();
    this.guide.draw();

    // Far away: coarser ground, fewer small plants, and nothing outside the picture.
    const half = Math.tan((camera.cam.fov * Math.PI) / 360), low = camera.pitch < 0.6, far = ui.choosing ? 0.8 : Math.max(low ? 0.6 : 0, clamp((camera.dist - 23) / 6, 0, 1)), round = camera.dist * half * Math.max(1, camera.cam.aspect) * 1.32 + 2;
    terrain.detail(camera.dist > (terrain.isFar ? 19.5 : 21));
    // Wider still, with two at work far apart, nearly the whole isle is in the picture: one land instead of its tiles.
    terrain.wide(camera.dist > (terrain.isWide ? 24 : 25));
    // Low over the ground (the lanterns) the picture reaches to the horizon: that is far, too.
    this.models.set(camera.dist > 26 ? 2 : terrain.isFar || low ? 1 : 0);
    b.looks.far(terrain.isFar);
    scenery.tufts.keep = 1 - far;
    scenery.flowers.keep = terrain.isWide ? 0 : 1 - far * 0.65;
    for (let i = 0; i < scenery.small.length; i++) scenery.small[i]!.keep = 1 - far;
    for (let i = 0; i < scenery.batches.length; i++) scenery.batches[i]!.cull(f.x, f.z, round);
    b.props.sync(f.x, f.z, round);

    terrain.sync();
    b.dye.sync();
    this.water.sync(f.x, f.z - 2);
    b.day.follow(f.x, f.z - 2, clamp(camera.dist * 0.82, 18, 36));

    // Grass bends away from the heroes, and trees in front of them open a window.
    (shared.uPushA.value as Vector3).set(T.pos.x, T.pos.z, T.air ? 0 : 1);
    (shared.uPushB.value as Vector3).set(U.pos.x, U.pos.z, U.air ? 0 : 1);
    camera.toScreen(T.pos.x, T.pos.y + 1, T.pos.z, see);
    (shared.uSeeA.value as Vector3).set(see.x * r, (camera.height - see.y) * r, see.z);
    camera.toScreen(U.pos.x, U.pos.y + 1, U.pos.z, see);
    (shared.uSeeB.value as Vector3).set(see.x * r, (camera.height - see.y) * r, see.z);
    seeScale.value = (1.75 * camera.height * r) / (2 * half);

    const land = sampleBase(baseH, f.x, f.z);
    this.sea += (clamp(1 - land / 1.7, 0.15, 1) - this.sea) * 0.05;
    sound.listen(f.x, f.z);
    sound.hum(app.paused ? 0 : clamp(Math.abs(T.speed) / T.feel.max, 0, 1), this.sea, Math.max(T.wading ? T.speed / 7 : 0, U.wading ? U.speed / 7 : 0), this.time);
    camera.toScreen(T.pos.x, T.pos.y + 1.7, T.pos.z, ui.faceAt[0]!);
    camera.toScreen(U.pos.x, U.pos.y + 2, U.pos.z, ui.faceAt[1]!);
    ui.update(b.interact.offer, Math.min(0.1, Math.max(0, this.time - this.drawn)));
    this.drawn = this.time;
  }

  // ---- Good bye ----

  /**
   * Forget everything. Returns a last job: throw away the materials. Call it when the next isle has
   * been drawn once, because it shares most shader programs with this one and would have to build
   * them again otherwise.
   */
  dispose(): () => void {
    const { b, app } = this, materials = new Set<Material>(), textures = new Set<Texture>();
    this.ready = false;
    for (const fn of this.leaving) fn();
    // Before anything else is thrown away: the heroes get their own materials back.
    b.looks.dispose();
    app.input.steerWith(null);
    b.interact.release('truck');
    b.interact.release('unicorn');
    b.save.touch();
    b.save.release();
    b.global.release();
    b.events.clear();
    b.tasks.clear();
    b.together.drop();
    app.ui.clearBubbles();
    app.sound.forget();
    b.day.dispose();
    this.models?.dispose();
    this.terrain.dispose();
    this.water.dispose();
    this.heights.dispose();
    b.dye.texture.dispose();
    const throwAway = (o: Object3D): void => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      if (o instanceof InstancedMesh) o.dispose();
      const list: Material[] = Array.isArray(o.material) ? o.material : [o.material];
      if (o.customDepthMaterial) list.push(o.customDepthMaterial);
      for (const m of list) if (!isShared(m)) materials.add(m);
    };
    b.scene.traverse(throwAway);
    for (const w of WHO) this.rigs[w].root.traverse(throwAway);
    for (const m of materials) for (const v of Object.values({ ...m, ...((m as unknown as { uniforms?: object }).uniforms ?? {}) })) {
      const t = (v as { value?: unknown } | null)?.value ?? v;
      if ((t as Texture | null)?.isTexture && t !== app.noise.value) textures.add(t as Texture);
    }
    for (const t of textures) t.dispose();
    b.scene.clear();
    this.toys.length = 0;
    resetShared();
    return () => { for (const m of materials) m.dispose(); };
  }
}

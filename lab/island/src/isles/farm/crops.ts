/**
 * The field: turned soil, seeds, water, plants that visibly grow, and the harvest.
 *
 * Plants stand on a loose grid, so that rows look like rows wherever a child sows. Nothing can go
 * wrong here: seeds grow by themselves too (only slowly), nothing wilts, and what is ripe waits.
 */
import { Color, Object3D, type InstancedMesh } from 'three';
import { clamp, damp } from '../../core/math.ts';
import { WHO, type Who } from '../../core/types.ts';
import type { InstallToy, Island } from '../../island.ts';
import { stayPut } from '../../render/bake.ts';
import { instances, leafMat } from '../../render/toy.ts';
import { aboard, inView, ink } from '../../toys/build/shared.ts';
import { addIcon } from '../../ui/icons.ts';
import { CROPS, cropModels, type Crop } from './cropmodels.ts';
import { natural } from './goods.ts';
import { farmOf } from './hub.ts';

const STEP = 1.45, COLS = 16, ROWS = 7, N = COLS * ROWS, X0 = -28, Z0 = 4;
/** Below this it is a seedling, from here on it looks like itself. */
const LEAFY = 1.25, RIPE = 2.9;
/** Seconds for one step of growing: dry, and with water at the roots. */
const DRY = 45, MOIST = 2.6;
const o = new Object3D(), c = new Color(), spot = { x: 0, z: 0 };
const SOIL = 0x9a6d52;

addIcon('carrot', '<path d="M40 24c6 6-14 32-26 34-3 0-5-2-4-5 3-13 24-35 30-29z" fill="#ff9d4d"/><path d="M38 26c-2-10 2-18 8-20 1 5 0 8-1 11 4-4 9-5 13-3-2 6-8 12-18 14z" fill="#6fba68"/><path d="m24 40 6 5M18 48l5 4" stroke="#e8843a" stroke-width="3" stroke-linecap="round"/>');
addIcon('pumpkin', '<path d="M32 18c-22-4-28 10-26 22 2 14 16 18 26 15 10 3 24-1 26-15 2-12-4-26-26-22z" fill="#ffa64a"/><path d="M32 18c-9 8-9 30 0 37 9-7 9-29 0-37z" fill="#ffbd70"/><path d="M31 19c-1-7 1-11 6-13" stroke="#6fba68" stroke-width="6" fill="none" stroke-linecap="round"/>');
addIcon('corn', '<path d="M32 6c12 6 14 30 0 48-14-18-12-42 0-48z" fill="#ffd95e"/><path d="M32 60C18 56 12 42 16 30c8 4 14 14 16 30zm0 0c14-4 20-18 16-30-8 4-14 14-16 30z" fill="#7cc46a"/><g fill="#f2bd3f"><circle cx="32" cy="16" r="2.500"/><circle cx="28" cy="23" r="2.500"/><circle cx="36" cy="23" r="2.500"/><circle cx="32" cy="30" r="2.500"/></g>');
addIcon('sunflower', '<path d="M32 34v26" stroke="#6fba68" stroke-width="6" stroke-linecap="round"/><g fill="#ffcf3f"><circle cx="32" cy="9" r="8"/><circle cx="46" cy="17" r="8"/><circle cx="47" cy="32" r="8"/><circle cx="33" cy="41" r="8"/><circle cx="18" cy="33" r="8"/><circle cx="17" cy="17" r="8"/></g><circle cx="32" cy="25" r="11" fill="#a9785a"/>');
addIcon('wheat', '<path d="M32 60V22M20 60 26 28M44 60 38 28" stroke="#d9b45a" stroke-width="4" stroke-linecap="round"/><g fill="#f3cf6a"><ellipse cx="32" cy="14" rx="7" ry="12"/><ellipse cx="20" cy="22" rx="6" ry="11" transform="rotate(-18 20 22)"/><ellipse cx="44" cy="22" rx="6" ry="11" transform="rotate(18 44 22)"/></g><path d="M20 46h24" stroke="#ff8a7a" stroke-width="6" stroke-linecap="round"/>');

export class Crops {
  readonly kind = new Int8Array(N).fill(-1);
  readonly tilled = new Uint8Array(N);
  /** How big it is: 0 a seed, 1 a seedling, 3 ripe. */
  readonly size = new Float32Array(N);
  private readonly shown = new Float32Array(N);
  readonly wet = new Float32Array(N);
  private readonly hex = new Float64Array(N);
  /** Seconds of rain a ripe pumpkin has had: more and more, and it becomes a giant. */
  readonly giant = new Float32Array(N);
  private readonly wob = new Float32Array(N);
  /** What the next handful of seeds will be. -1: something else every time. */
  readonly bag: Record<Who, number> = { truck: -1, unicorn: -1 };
  private readonly now: Record<Who, number> = { truck: 0, unicorn: 3 };
  private readonly sprouts: InstancedMesh;
  private readonly plants: InstancedMesh[];
  private dirty = true;
  private tick = 0;
  private bumps = 0;
  private bumpT = 0;
  /** Cells that got their water from a dug channel. */
  canal = 0;
  private readonly is: Island;

  constructor(is: Island) {
    this.is = is;
    this.sprouts = instances(cropModels.sprout(), N, leafMat, false);
    this.plants = CROPS.map((k) => instances(cropModels[k](), N, leafMat, false));
    for (const m of [this.sprouts, ...this.plants]) {
      stayPut(m, -17, 1.5, 8.4, 14);
      m.name = 'crop';
      is.scene.add(m);
    }
    for (const w of WHO) this.sowing(w);
    // Whoever digs, turns the soil.
    is.events.on('sand', (e) => { if (e.volume < 0) this.till(e.x, e.z, 1.1, false); });
  }

  // ---- Cells ----

  x(i: number): number { return X0 + (i % COLS) * STEP + (((i / COLS) | 0) % 2) * 0.4; }
  z(i: number): number { return Z0 + ((i / COLS) | 0) * STEP; }
  get size0(): number { return N; }
  /** Soft ground, not under water and not the bottom of a pit. */
  private usable(i: number): boolean {
    const { sand } = this.is, x = this.x(i), z = this.z(i);
    return sand.sample(sand.loose, x, z) > 0.6 && sand.sample(sand.w, x, z) < 0.05 && sand.sample(sand.h, x, z) > 0.12;
  }

  /** Turn the soil round a point. `shape` really moves it; a plough does that itself. */
  till(x: number, z: number, r: number, shape: boolean): number {
    let n = 0;
    for (let i = 0; i < N; i++) {
      const dx = this.x(i) - x, dz = this.z(i) - z;
      if (this.tilled[i] || dx * dx + dz * dz > r * r) continue;
      this.tilled[i] = 1;
      n++;
      const cx = this.x(i), cz = this.z(i);
      this.is.dye.dab(cx, cz, 1.05, SOIL, 0.42);
      if (shape) { this.is.sand.pile(cx, cz, 0.95, 0.2); this.is.sand.dig(cx, cz + STEP / 2, 0.75, 0.2); this.is.sand.dig(cx + 0.7, cz + STEP / 2, 0.75, 0.1); }
    }
    if (n) this.is.save.touch();
    return n;
  }

  /** Put seeds in the free turned soil round a point. Returns how many. */
  sow(x: number, z: number, r: number, kind: number, hex: number, w: Who | null): number {
    const { is } = this;
    let n = 0;
    for (let i = 0; i < N; i++) {
      const cx = this.x(i), cz = this.z(i);
      if (!this.tilled[i] || this.kind[i]! >= 0 || (cx - x) ** 2 + (cz - z) ** 2 > r * r || !this.usable(i)) continue;
      this.kind[i] = kind;
      this.size[i] = 0.25;
      this.shown[i] = 0;
      this.hex[i] = hex;
      this.giant[i] = 0;
      n++;
      is.fx.burst('drop', cx, is.ground.height(cx, cz) + 0.7, cz, { n: 3, color: hex || natural(CROPS[kind]!), size: 0.1, out: 0.7, up: 1.2, fall: 0.9, life: 0.5 });
      is.sound.play('plip', { x: cx, z: cz, pitch: 0.8 + (i % 5) * 0.12 });
    }
    if (n) {
      this.dirty = true;
      is.save.touch();
      is.events.emit('farm', { what: 'sown', kind: CROPS[kind]!, who: w, hex, x, z });
    }
    return n;
  }

  /** Rain, a hose, a bucket: everything round a point drinks. `sec` is how long. */
  water(x: number, z: number, r: number, sec: number, who: Who | null): number {
    let n = 0;
    for (let i = 0; i < N; i++) {
      if ((this.x(i) - x) ** 2 + (this.z(i) - z) ** 2 > r * r) continue;
      if (this.wet[i]! < 0.4) this.is.dye.dab(this.x(i), this.z(i), 0.9, 0x7d5542, 0.3);
      this.wet[i] = 1;
      if (this.kind[i]! < 0) continue;
      n++;
      this.wob[i] = Math.max(this.wob[i]!, 0.25);
      if (this.kind[i] === 1 && this.size[i]! >= RIPE && (this.giantAt < 0 || this.giantAt === i) && !this.is.physics.find('giant-0')?.on) this.giant[i] = Math.min(8, this.giant[i]! + sec);
    }
    if (n) this.is.events.emit('farm', { what: 'watered', kind: '', who, hex: 0, x, z });
    return n;
  }

  /** The pumpkin that is becoming a giant, or -1. */
  get giantAt(): number {
    for (let i = 0; i < N; i++) if (this.kind[i] === 1 && this.giant[i]! > 0.8) return i;
    return -1;
  }

  /** The nearest cell for which `fits` is true, or -1. */
  find(x: number, z: number, fits: (i: number) => boolean, r = 99): number {
    let best = -1, bd = r;
    for (let i = 0; i < N; i++) {
      if (!fits(i)) continue;
      const d = Math.hypot(this.x(i) - x, this.z(i) - z);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  ripe(i: number, kind: Crop | null = null): boolean { return this.kind[i]! >= 0 && this.size[i]! >= RIPE && this.giant[i]! < 0.8 && (!kind || CROPS[this.kind[i]!] === kind); }
  empty(i: number): boolean { return this.tilled[i] === 1 && this.kind[i]! < 0 && this.usable(i); }
  thirsty(i: number): boolean { return this.kind[i]! >= 0 && this.size[i]! < RIPE; }
  /** So many of this one stand ripe: a story that needs a carrot does not wait for the rain. */
  stand(kind: Crop, n: number): void {
    const k = CROPS.indexOf(kind);
    let have = this.count((i) => this.ripe(i, kind));
    for (const fresh of [false, true]) for (let i = 0; i < N && have < n; i++) {
      if (fresh ? !this.empty(i) : this.kind[i] !== k || this.size[i]! >= RIPE) continue;
      if (fresh) { this.kind[i] = k; this.hex[i] = this.giant[i] = 0; }
      this.size[i] = RIPE;
      this.dirty = true;
      have++;
    }
  }
  count(fits: (i: number) => boolean): number { let n = 0; for (let i = 0; i < N; i++) if (fits(i)) n++; return n; }

  /** It pops out of the ground: onto the hero who came through, or just beside. */
  pick(i: number, w: Who | null): boolean {
    const { is } = this, goods = farmOf(is).goods, kind = CROPS[this.kind[i]!]!, x = this.x(i), z = this.z(i), hex = this.hex[i]!;
    const g = goods.make(kind, x, z, hex);
    if (!g) return false;
    this.kind[i] = -1;
    this.dirty = true;
    is.fx.burst('petal', x, g.body.y + 0.3, z, { n: 6, color: [hex || natural(kind), 0x9ad07a], size: 0.15, out: 1.6, up: 2.2, fall: 0.4, life: 0.8 });
    if (w && goods.fits(w, kind)) goods.pick(w, g); else goods.free(g, is.rng.range(-0.8, 0.8), 3.4, is.rng.range(-0.8, 0.8));
    is.events.emit('farm', { what: 'picked', kind, who: w, hex, x, z });
    return true;
  }

  // ---- By hand ----

  private sowing(w: Who): void {
    const { is } = this, h = is.heroes[w];
    let left = 0;
    const throwSeeds = (): void => {
      const kind = this.now[w], hex = ink[w].left > 0 ? ink[w].hex : 0;
      h.ahead(0.5, spot);
      if (this.sow(spot.x, spot.z, 1.75, kind, hex, w)) h.jolt(-0.5);
      is.fx.burst('drop', h.pos.x + h.fx, h.pos.y + (w === 'truck' ? 1.2 : 1.9), h.pos.z + h.fz, { n: 4, color: hex || natural(CROPS[kind]!), size: 0.11, out: 1.8, up: 2, fall: 0.8, life: 0.6 });
    };
    is.interact.addVerb({
      id: 'sow', who: w, rank: 1.2,
      icon: () => CROPS[this.bag[w] >= 0 ? this.bag[w] : (this.now[w] + 1) % 5]!,
      can: () => !aboard[w] && !h.air && this.find((h.ahead(0.5, spot), spot.x), spot.z, (i) => this.empty(i), 1.7) >= 0,
      run: () => {
        this.now[w] = this.bag[w] >= 0 ? this.bag[w] : (this.now[w] + 1) % 5;
        left = 0;
        throwSeeds();
      },
      // Keep pressing and on she trots, and a whole row is sown.
      held: (_w, dt) => {
        if (!is.input.touching(w) || h.speed < 0.4) h.steer(h.fx, h.fz, 0.5);
        h.limit = Math.min(h.limit, 0.55);
        if ((left += dt) > 0.22) { left = 0; throwSeeds(); }
      },
    });
  }

  /** Ripe things jump up to whoever runs through them, as long as there is room. */
  private harvest(w: Who): void {
    const { is } = this, h = is.heroes[w], goods = farmOf(is).goods;
    if (h.carried || h.mount || aboard[w] || h.pos.z < Z0 - 2 || h.pos.x > -4 || (!is.party.steered(w) && !is.folk.onErrand(w))) return;
    if (h.speed < 0.6 && !h.air) return;
    const i = this.find(h.pos.x, h.pos.z, (k) => this.size[k]! >= LEAFY && this.kind[k]! >= 0, 1.15);
    if (i < 0) return;
    if (this.giant[i]! > 0.8) { this.nudgeGiant(i, w); return; }
    if (this.ripe(i) && goods.fits(w, CROPS[this.kind[i]!]!)) { this.pick(i, w); return; }
    if (this.wob[i]! < 0.1) { this.wob[i] = 1; is.sound.play('rustle', { x: this.x(i), z: this.z(i), gain: 0.4 }); }
  }

  /** Somebody nibbles at it: it shakes, and that is all. */
  rustle(i: number): void { this.wob[i] = 1; this.is.sound.play('rustle', { x: this.x(i), z: this.z(i), gain: 0.4 }); }

  /** The giant sits tight. Three good pushes, and it rolls. */
  private nudgeGiant(i: number, w: Who): void {
    const { is } = this, h = is.heroes[w], x = this.x(i), z = this.z(i), d = Math.hypot(h.pos.x - x, h.pos.z - z) || 1;
    if (this.bumpT > 0) return;
    this.bumpT = 0.6;
    this.wob[i] = 1.6;
    h.shove(((h.pos.x - x) / d) * 4, ((h.pos.z - z) / d) * 4);
    is.sound.play('boing', { x, z, pitch: 0.8 + this.bumps * 0.2 });
    is.fx.burst('dot', x, is.ground.height(x, z) + 0.3, z, { n: 8, color: 0xddb08c, size: 0.3, out: 2.2, up: 1.2, life: 0.6 });
    if (this.giant[i]! < 5 || ++this.bumps < 3) return;
    this.release(i, w);
  }

  release(i: number, w: Who | null): void {
    const { is } = this, x = this.x(i), z = this.z(i), hex = this.hex[i]!;
    this.bumps = 0;
    this.kind[i] = -1;
    this.giant[i] = 0;
    this.dirty = true;
    const g = farmOf(is).goods.make('giant', x, z, hex);
    if (g) farmOf(is).goods.free(g, 0, 4, -1.5);
    is.sound.play('chime', { x, z });
    is.fx.burst('star', x, 2, z, { n: 22, color: [0xffe28a, 0xffa64a, 0xffffff], size: 0.24, out: 3.4, up: 3.4, fall: 0.4, life: 1.2 });
    is.events.emit('farm', { what: 'giant', kind: 'pumpkin', who: w, hex, x, z });
  }

  // ---- Every step ----

  update(dt: number): void {
    const { is } = this;
    this.bumpT = Math.max(0, this.bumpT - dt);
    for (let k = 0; k < 2; k++) this.harvest(WHO[k]!);
    let moving = false;
    for (let i = 0; i < N; i++) {
      if (this.wet[i]! > 0) this.wet[i] = Math.max(0, this.wet[i]! - dt / 22);
      if (this.wob[i]! > 0) { this.wob[i] = Math.max(0, this.wob[i]! - dt * 1.4); moving = true; }
      if (this.kind[i]! < 0) continue;
      const was = this.size[i]!;
      if (was < 3) {
        const s = (this.size[i] = Math.min(3, was + dt / (this.wet[i]! > 0.05 ? MOIST : DRY)));
        // Each step is a little jump one can see and hear.
        if ((s | 0) !== (was | 0) || (was < RIPE && s >= RIPE)) {
          this.wob[i] = 0.9;
          is.sound.play('pop', { x: this.x(i), z: this.z(i), pitch: 0.8 + s * 0.25, gain: 0.35 });
          if (s >= RIPE) {
            is.fx.burst('star', this.x(i), is.ground.height(this.x(i), this.z(i)) + 1.2, this.z(i), { n: 3, color: 0xffe28a, size: 0.17, out: 0.8, up: 1.2, fall: 0.1, life: 0.8 });
            is.events.emit('farm', { what: 'grown', kind: CROPS[this.kind[i]!]!, who: null, hex: this.hex[i]!, x: this.x(i), z: this.z(i) });
          }
        }
      }
      const goal = this.giant[i]! > 0.8 ? 3 + Math.min(5.2, this.giant[i]!) : this.size[i]!;
      if (Math.abs(this.shown[i]! - goal) > 0.004) { this.shown[i] = damp(this.shown[i]!, goal, 5, dt); moving = true; }
    }
    if (moving) this.dirty = true;
    this.tick += dt;
    if (this.tick > 1) { this.tick = 0; this.soak(); }
  }

  /** Water in a ditch reaches the roots beside it. */
  private soak(): void {
    const { sand } = this.is;
    let n = 0;
    for (let i = 0; i < N; i++) {
      if (this.kind[i]! < 0) continue;
      const x = this.x(i), z = this.z(i);
      let near = false;
      for (let k = 0; k < 16 && !near; k++) { const r = k < 8 ? 1.1 : 2; near = sand.sample(sand.w, x + Math.sin(k * 0.785) * r, z + Math.cos(k * 0.785) * r) > 0.04; }
      if (near) { this.wet[i] = 1; n++; }
    }
    this.canal = n;
  }

  /** The ground moved: everything stands on it again. */
  lie(): void { this.dirty = true; }

  draw(): void {
    const { is } = this;
    if (!this.dirty || !inView(is, -17, 8.4, 13)) return;
    this.dirty = false;
    let s = 0;
    for (const m of this.plants) m.count = 0;
    for (let i = 0; i < N; i++) {
      const k = this.kind[i]!;
      if (k < 0) continue;
      const x = this.x(i), z = this.z(i), g = this.shown[i]!, w = this.wob[i]!, j = Math.sin(w * 15) * w * 0.16, young = g < LEAFY;
      const grown = clamp(g / 3, 0, 1), big = young ? 0.45 + g * 0.55 : g > 3.05 ? 1 + (g - 3) * 0.42 : 0.35 + grown * grown * 0.72;
      o.position.set(x, is.sand.sample(is.sand.h, x, z) - 0.03, z);
      o.rotation.set(j, i * 2.4, j * 0.6);
      o.scale.set(big * (1 + j), big * (1 - j), big * (1 + j));
      o.updateMatrix();
      const m = young ? this.sprouts : this.plants[k]!, n = young ? s++ : m.count++;
      m.setMatrixAt(n, o.matrix);
      m.setColorAt(n, c.setHex(young ? 0xffffff : this.hex[i] || natural(CROPS[k]!)));
    }
    this.sprouts.count = s;
    this.show(this.sprouts);
    for (const m of this.plants) this.show(m);
  }
  private show(m: InstancedMesh): void {
    m.visible = m.count > 0;
    m.instanceMatrix.needsUpdate = true;
    m.instanceColor!.needsUpdate = true;
  }

  // ---- Kept for the next visit ----

  save(): unknown {
    const plants: number[][] = [];
    for (let i = 0; i < N; i++) if (this.kind[i]! >= 0) plants.push([i, this.kind[i]!, +this.size[i]!.toFixed(1), this.hex[i]!, +this.giant[i]!.toFixed(1)]);
    return { tilled: Array.from(this.tilled).join(''), plants };
  }
  load(raw: unknown): boolean {
    const r = raw as { tilled?: unknown; plants?: unknown } | null;
    if (!r || typeof r !== 'object' || typeof r.tilled !== 'string' || !Array.isArray(r.plants)) return false;
    for (let i = 0; i < Math.min(N, r.tilled.length); i++) this.tilled[i] = r.tilled[i] === '1' ? 1 : 0;
    for (const p of r.plants as unknown[]) {
      if (!Array.isArray(p) || !p.every((v) => Number.isFinite(v)) || !(p[0] >= 0 && p[0] < N) || !(p[1] >= 0 && p[1] < 5)) continue;
      const i = p[0] | 0;
      this.kind[i] = p[1] | 0;
      this.size[i] = this.shown[i] = clamp(p[2] as number, 0.2, 3);
      this.hex[i] = ((p[3] as number) ?? 0) & 0xffffff;
      this.giant[i] = this.kind[i] === 1 ? clamp((p[4] as number) ?? 0, 0, 8) : 0;
    }
    return true;
  }
  /** The first visit: a piece of the field is ready and some of it is nearly ripe; the rest waits for the plough. */
  begin(): void {
    for (let i = 0; i < N; i++) {
      const col = i % COLS, row = (i / COLS) | 0;
      if (col < 8 || row > 3) continue;
      this.till(this.x(i), this.z(i), 0.1, true);
      const kind = [0, 2, 1, 3][row]!;
      if (row === 3 && col > 11) continue;
      if (col > 9 && row !== 2) { this.kind[i] = kind; this.size[i] = this.shown[i] = row === 0 ? 3 : row === 1 ? 1.6 : 0.6; }
      if (row === 2 && col > 10) { this.kind[i] = kind; this.size[i] = this.shown[i] = col > 13 ? 3 : 1.5; }
    }
    this.is.events.emit('sand', { x: this.x(0), z: this.z(0), volume: 0 });
  }
  state(): unknown {
    return { tilled: this.count((i) => this.tilled[i] === 1), planted: this.count((i) => this.kind[i]! >= 0), ripe: this.count((i) => this.ripe(i)), canal: this.canal, giant: this.giantAt < 0 ? 0 : +this.giant[this.giantAt]!.toFixed(1) };
  }
}

export const installCrops: InstallToy = (is) => {
  const f = (farmOf(is).crops = new Crops(is));
  if (!f.load(is.save.get<unknown>('crops', null))) f.begin();
  is.save.onWrite(() => is.save.set('crops', f.save()));
  is.events.on('sand', () => f.lie());
  return { id: 'crops', update: (dt) => f.update(dt), draw: () => f.draw(), state: () => f.state() };
};

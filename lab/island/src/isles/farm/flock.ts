/**
 * Six sheep. They drift away softly from whoever comes close, so they can be herded; they follow a
 * whinny or a horn for a while; mud from the field sticks to them and the river washes it off; the
 * wool takes any colour (puddle, brush, coloured rain, a burst sack), and shorn it becomes a ball of
 * yarn in that very colour. Then it grows again. At night they jump over a little fence, one by one.
 */
import { Color, Object3D, type InstancedMesh } from 'three';
import { clamp, damp, turn } from '../../core/math.ts';
import { WHO, type Who } from '../../core/types.ts';
import type { InstallToy, Island } from '../../island.ts';
import type { Thing } from '../../play/interact.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, instances, toyMat } from '../../render/toy.ts';
import { inView, ink } from '../../toys/build/shared.ts';
import { MIX } from '../../toys/paint/brush.ts';
import { addIcon } from '../../ui/icons.ts';
import { farmOf } from './hub.ts';
import { HURDLE, PLACES } from './land.ts';

export const SHEEP = 6;
const o = new Object3D(), c = new Color(), mud = new Color(0xa57f63), white = new Color(0xfffaf2), spot = { x: 0, z: 0 };
/** Paint lies here (index.ts puts the puddles there). */
const PUDDLES = [[PLACES.paint.x - 1.2, PLACES.paint.z + 0.65, MIX[1]!], [PLACES.paint.x + 1.25, PLACES.paint.z + 0.7, MIX[2]!], [PLACES.paint.x, PLACES.paint.z - 0.85, MIX[4]!]] as const;

const WOOL = '<g fill="W"><circle cx="20" cy="30" r="11"/><circle cx="32" cy="24" r="12"/><circle cx="44" cy="30" r="11"/><circle cx="26" cy="40" r="11"/><circle cx="40" cy="40" r="11"/></g><path d="M22 48v9M42 48v9" stroke="#8a7484" stroke-width="5" stroke-linecap="round"/><ellipse cx="32" cy="34" rx="9" ry="10" fill="#f3d2bf"/><circle cx="29" cy="33" r="2" fill="#4a4060"/><circle cx="35" cy="33" r="2" fill="#4a4060"/>';
addIcon('sheep', WOOL.replace('W', '#fffaf2'));
addIcon('mudsheep', WOOL.replace('W', '#b08d72'));
addIcon('pinksheep', WOOL.replace('W', '#ff9fc4'));
addIcon('shears', '<path d="M22 6c10 12 14 24 14 34M44 6C34 18 30 30 30 40" stroke="#b9bfd2" stroke-width="7" fill="none" stroke-linecap="round"/><circle cx="22" cy="48" r="9" fill="none" stroke="#ff8a7a" stroke-width="7"/><circle cx="44" cy="48" r="9" fill="none" stroke="#ff8a7a" stroke-width="7"/>');
addIcon('yarn', '<circle cx="30" cy="34" r="23" fill="#ff9fc4"/><path d="M12 24c14 2 28 12 34 26M22 13c14 5 26 16 30 28M9 38c10 0 20 7 26 18" stroke="#e86f9e" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M48 50c6 4 8 6 13 5" stroke="#ff9fc4" stroke-width="5" fill="none" stroke-linecap="round"/>');

/** A sheep on four short legs, looking along +z. White takes the colour of the wool. */
function sheepModel(shorn: boolean): Builder {
  const face = 0xf3d2bf, b = new Builder(), r = shorn ? 0.36 : 0.5;
  if (shorn) b.ball(0.44, 0xffffff, { at: [0, 0.62, -0.05], scale: [0.9, 0.86, 1.25], seg: 12 }).ring(0.37, 0.06, PAL.sky, { at: [0, 0.68, 0.36], rot: [0.35, 0, 0], seg: 12, pat: 'fixed' });
  else {
    b.ball(r, 0xffffff, { at: [0, 0.72, -0.05], scale: [1, 0.92, 1.25], seg: 10 });
    for (let i = 0; i < 11; i++) { const a = i * 2.4, k = (i + 0.5) / 11, q = Math.sin(k * Math.PI); b.ball(0.26, i % 3 ? 0xffffff : 0xf4ece2, { at: [Math.cos(a) * q * 0.4, 0.46 + Math.abs(Math.sin(a)) * q * 0.48, -0.66 + k * 1.2], seg: 6, rings: 4 }); }
  }
  for (const x of [-0.24, 0.24]) for (const z of [-0.42, 0.3]) b.tube(0.085, 0.1, 0.36, 0x9a8494, { at: [x, 0.18, z], seg: 6, pat: 'fixed' });
  b.ball(0.33, face, { at: [0, 0.98, 0.68], scale: [0.92, 0.95, 1.05], seg: 9, pat: 'fixed' });
  if (!shorn) for (let i = 0; i < 5; i++) b.ball(0.17, 0xffffff, { at: [Math.cos(i * 1.26) * 0.18, 1.24 + (i % 2) * 0.05, 0.56 + Math.sin(i * 1.26) * 0.15], seg: 6, rings: 4 });
  else b.ball(0.13, 0xffffff, { at: [0, 1.28, 0.6], scale: [1, 1.2, 1], seg: 6 });
  for (const s of [-1, 1]) b.ball(0.13, face, { at: [s * 0.37, 1.02, 0.56], scale: [1.4, 0.55, 0.7], rot: [0, 0, -s * 0.4], seg: 6, pat: 'fixed' }).ball(0.068, 0x4a4060, { at: [s * 0.15, 1.04, 0.98], scale: [0.85, 1.15, 0.5], seg: 7, pat: 'fixed' }).ball(0.07, 0xffb3a8, { at: [s * 0.21, 0.9, 0.92], scale: [0.8, 0.6, 0.5], seg: 5, pat: 'fixed' });
  return b.ball(0.055, 0xe88ba4, { at: [0, 0.92, 1.02], scale: [1.5, 0.8, 0.7], seg: 6, pat: 'fixed' });
}

export interface Sheep {
  x: number; z: number; y: number; heading: number; speed: number;
  /** 0 or the colour the wool was dyed in; how much mud is on it; how much wool there is. */
  hex: number; mud: number; wool: number; wet: number;
  tx: number; tz: number; wait: number; follow: Who | null; followT: number;
  /** In the n-th wagon, or -1. */
  wagon: number;
  hop: number; gait: number; said: number; blocked: number; jump: number;
}

export class Flock {
  readonly all: Sheep[] = [];
  private readonly things: Thing[] = [];
  private readonly woolly: InstancedMesh;
  private readonly shorn: InstancedMesh;
  private turnN = 0;
  private night = 0;
  counted = 0;
  /** While a story is about them they stand still and let everybody come near: nobody has to chase a sheep. */
  calm = false;
  private readonly is: Island;

  constructor(is: Island) {
    this.is = is;
    this.woolly = instances(sheepModel(false).build(), SHEEP, toyMat, false);
    this.shorn = instances(sheepModel(true).build(), SHEEP, toyMat, false);
    this.woolly.name = this.shorn.name = 'sheep';
    is.scene.add(this.woolly, this.shorn);
    is.sound.define('baa', (k, t, g) => { for (let i = 0; i < 4; i++) k.tone(t + i * 0.075, (430 + (i % 2) * 34) * g.pitch, 0.09, 0.055 * g.gain, 'triangle', 400 * g.pitch); });
    is.sound.define('snip', (k, t, g) => { for (let i = 0; i < 3; i++) k.tone(t + i * 0.09, 1500 * g.pitch, 0.04, 0.05 * g.gain, 'triangle', 1100); });
    is.events.on('hello', (e) => { for (const s of this.all) if (Math.hypot(s.x - e.x, s.z - e.z) < 15) { s.follow = e.who; s.followT = 15; is.tasks.after(is.rng.range(0.2, 0.9), () => { s.hop = 1; this.say(s); }); } });
  }

  add(x: number, z: number, hex = 0, dirt = 0, wool = 1): void {
    const { is } = this, i = this.all.length;
    is.ground.nearestOpen(x, z, 0.6, spot);
    const s: Sheep = { x: spot.x, z: spot.z, y: 0, heading: is.rng.range(-1.5, 1.5), speed: 0, hex, mud: dirt, wool, wet: 0, tx: spot.x, tz: spot.z, wait: is.rng.range(1, 6), follow: null, followT: 0, wagon: -1, hop: 0, gait: i, said: 0, blocked: 0, jump: 0 };
    s.y = is.ground.height(s.x, s.z);
    this.all.push(s);
    const act = {
      icon: (w: Who): string => (this.paints(s, w) ? 'brush' : 'shears'),
      can: (w: Who): boolean => s.wagon < 0 && (this.paints(s, w) || (s.wool > 0.85 && s.mud < 0.3)),
      run: (w: Who): void => { if (this.paints(s, w)) this.dye(s, ink[w].hex, w); else this.shear(s, w); },
    };
    this.things.push(is.interact.add({ id: 'sheep' + i, x: s.x, y: 1, z: s.z, size: 0.8, reach: 2.8, rank: 1.6, acts: { truck: act, unicorn: act } }));
    is.props.stand({ get visible() { return s.wagon < 0; }, get position() { return o.position.set(s.x, s.y, s.z); }, quaternion: o.quaternion, scale: o.scale } as unknown as Object3D, [0, 0.6, 0], [0.5, 0.5, 0.6]);
  }

  say(s: Sheep, pitch = 1): void {
    if (s.said > 0) return;
    s.said = 1.2;
    this.is.sound.play('baa', { x: s.x, z: s.z, pitch: pitch * (0.85 + (this.all.indexOf(s) % 6) * 0.09) });
  }

  // ---- What can be done with them ----

  private paints(s: Sheep, w: Who): boolean { return ink[w].left > 0 && s.hex !== ink[w].hex && s.wool > 0.4; }

  dye(s: Sheep, hex: number, w: Who | null): void {
    const { is } = this;
    if (s.hex === hex) return;
    s.hex = hex;
    this.rinse(s, 1, w);
    s.hop = 1;
    this.say(s, 1.2);
    is.sound.play('squelch', { x: s.x, z: s.z, pitch: 1.2 });
    is.fx.burst('drop', s.x, s.y + 1, s.z, { n: 12, color: hex, size: 0.17, out: 2, up: 2.6, fall: 0.7, life: 0.8 });
    is.events.emit('farm', { what: 'dyed', kind: 'sheep', who: w, hex, x: s.x, z: s.z });
    is.save.touch();
  }

  /** The fleece comes off in three soft puffs and winds itself up into a ball of yarn. */
  shear(s: Sheep, w: Who | null): void {
    const { is } = this, hex = s.hex, cream = hex || 0xfffaf2;
    s.wool = 0.84;
    s.wait = 2.4;
    s.speed = 0;
    if (w) { is.heroes[w].jolt(-1); is.heroes[w].gaze(s.x, s.z, 1.5); }
    for (let i = 0; i < 3; i++) is.tasks.after(i * 0.3, () => {
      s.wool = 0.7 - i * 0.35;
      is.sound.play('snip', { x: s.x, z: s.z, pitch: 0.9 + i * 0.12 });
      is.fx.burst('dot', s.x, s.y + 0.9, s.z, { n: 9, color: cream, size: 0.34, out: 1.5, up: 1.6, fall: 0.12, life: 1.1 });
    });
    is.tasks.after(0.95, () => {
      s.wool = 0;
      s.hex = 0;
      s.mud = 0;
      s.hop = 3;
      this.say(s, 1.3);
      const g = farmOf(is).goods.make('yarn', s.x, s.z, hex, s.y + 1.5);
      if (g) farmOf(is).goods.free(g, Math.sin(s.heading + 1.6) * 1.6, 3.6, Math.cos(s.heading + 1.6) * 1.6);
      is.events.emit('farm', { what: 'sheared', kind: 'yarn', who: w, hex, x: s.x, z: s.z });
      is.save.touch();
    });
  }

  /** Rain from the cloud or out of the truck: clean, or coloured. It makes the wool grow too. */
  shower(x: number, z: number, r: number, hex: number, w: Who | null): void {
    for (const s of this.all) {
      if (Math.hypot(s.x - x, s.z - z) > r + 0.5) continue;
      s.wool = Math.min(1, s.wool + 0.06);
      if (hex) this.dye(s, hex, w); else this.rinse(s, 0.35, w);
    }
  }

  private rinse(s: Sheep, k: number, w: Who | null): void {
    s.wet = 1;
    if (s.mud <= 0) return;
    const was = s.mud;
    s.mud = Math.max(0, s.mud - k);
    if (s.mud > 0 || was < 0.02) return;
    const { is } = this;
    s.hop = 2;
    this.say(s, 1.2);
    is.sound.play('sparkle', { x: s.x, z: s.z });
    is.fx.burst('star', s.x, s.y + 1.1, s.z, { n: 9, color: [0xffffff, 0xcdf3fa], size: 0.2, out: 1.6, up: 2, fall: 0.2, life: 1 });
    is.events.emit('farm', { what: 'washed', kind: 'sheep', who: w, hex: 0, x: s.x, z: s.z });
  }

  nearest(x: number, z: number, fits: (s: Sheep) => boolean = () => true): Sheep | null {
    let best: Sheep | null = null, bd = 1e9;
    for (const s of this.all) { if (!fits(s)) continue; const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; best = s; } }
    return best;
  }

  // ---- Every step ----

  private walk(s: Sheep, dir: number, speed: number, dt: number): void {
    const { ground } = this.is;
    s.heading += turn(s.heading, dir) * Math.min(1, dt * 7);
    s.speed = damp(s.speed, speed, 5, dt);
    const step = s.speed * dt, x = s.x + Math.sin(s.heading) * step, z = s.z + Math.cos(s.heading) * step;
    // Colliders are asked for a little ahead, one sheep at a time.
    if (this.turnN === this.all.indexOf(s)) {
      const ax = s.x + Math.sin(s.heading) * 0.8, az = s.z + Math.cos(s.heading) * 0.8, before = s.blocked;
      s.blocked = ground.open(ax, az, s.y, 0.42) && ground.depth(ax, az) < 0.75 ? 0 : before || (this.is.rng.next() < 0.5 ? 1 : -1);
    }
    if (s.blocked) { s.heading += s.blocked * dt * 6; s.wait = Math.min(s.wait, 0.5); return; }
    s.x = clamp(x, -44, 44);
    s.z = clamp(z, -32, 32);
  }

  private live(s: Sheep, dt: number): void {
    const { is } = this;
    s.said = Math.max(0, s.said - dt);
    s.hop = Math.max(0, s.hop - dt * 2);
    s.wool = Math.min(1, s.wool + dt / 55);
    s.wet = Math.max(0, s.wet - dt * 0.4);
    if (s.wagon >= 0) return;
    let px = 0, pz = 0, close = 0;
    for (let k = 0; k < 2; k++) {
      const h = is.heroes[WHO[k]!], dx = s.x - h.pos.x, dz = s.z - h.pos.z, d = Math.hypot(dx, dz) || 1;
      if (h.carried || h.mount || Math.abs(h.pos.y - s.y) > 2) continue;
      // Someone who stands still may come quite near; someone who runs is followed at a distance.
      const room = s.follow === h.who || h.speed < 1.2 ? 1.7 : 4.4;
      if (d < (this.calm ? 1.1 : room)) { const f = this.calm ? 0.12 : (room - d) / room; px += (dx / d) * f; pz += (dz / d) * f; close = Math.max(close, f); }
    }
    for (let i = 0; i < this.all.length; i++) {
      const q = this.all[i]!;
      if (q === s || q.wagon >= 0) continue;
      const dx = s.x - q.x, dz = s.z - q.z, d = Math.hypot(dx, dz) || 0.1;
      if (d < 1.5) { px += (dx / d) * (1.5 - d) * 0.5; pz += (dz / d) * (1.5 - d) * 0.5; }
    }
    if (this.calm) { s.follow = null; s.wait = Math.max(s.wait, 1); }
    const push = Math.hypot(px, pz);
    if (close > 0.02) {
      if (close > 0.5 && s.hop <= 0) { s.hop = 1; this.say(s, 1.15); }
      this.walk(s, Math.atan2(px, pz), 1.4 + close * 5.4, dt);
      s.wait = 1.2;
      s.tx = s.x;
      s.tz = s.z;
    } else if (s.follow) {
      s.followT -= dt;
      const h = is.heroes[s.follow], n = this.all.indexOf(s), gx = h.pos.x - h.fx * (2.6 + (n >> 1) * 1.3) + h.fz * (n % 2 ? 0.9 : -0.9), gz = h.pos.z - h.fz * (2.6 + (n >> 1) * 1.3) - h.fx * (n % 2 ? 0.9 : -0.9), d = Math.hypot(gx - s.x, gz - s.z);
      if (s.followT <= 0 || h.carried) { s.follow = null; s.tx = s.x; s.tz = s.z; }
      if (d > 0.8) this.walk(s, Math.atan2(gx - s.x + px, gz - s.z + pz), Math.min(6.4, d * 1.6), dt); else s.speed = damp(s.speed, 0, 6, dt);
    } else if ((s.wait -= dt) <= 0) {
      const d = Math.hypot(s.tx - s.x, s.tz - s.z);
      if (d < 0.5 || s.blocked) {
        s.wait = is.rng.range(2.5, 7);
        const far = Math.hypot(s.x - PLACES.meadow.x, s.z - PLACES.meadow.z) > 13, a = is.rng.range(0, 6.28), r = is.rng.range(1, 3.4);
        // Whoever strayed far strolls back, a little at a time.
        const home = far ? Math.atan2(PLACES.meadow.x - s.x, PLACES.meadow.z - s.z) : a;
        s.tx = s.x + Math.sin(home) * r;
        s.tz = s.z + Math.cos(home) * r;
        s.blocked = 0;
        s.speed = 0;
        if (is.rng.next() < 0.15) this.say(s);
      } else this.walk(s, Math.atan2(s.tx - s.x + px, s.tz - s.z + pz), 1.1, dt);
    } else s.speed = push > 0.15 ? (this.walk(s, Math.atan2(px, pz), 0.8, dt), s.speed) : damp(s.speed, 0, 6, dt);
    this.touches(s, dt);
  }

  /** What the ground does to the wool. */
  private touches(s: Sheep, dt: number): void {
    const { is } = this, depth = is.ground.depth(s.x, s.z);
    s.y = depth > 0.1 ? -Math.min(depth, 0.5) : is.ground.height(s.x, s.z, s.y + 0.6);
    if (depth > 0.12) {
      if (s.mud > 0 && is.rng.next() < dt * 9) is.fx.burst('drop', s.x, 0.4, s.z, { n: 2, color: [0xffffff, 0xcdf3fa], size: 0.16, out: 1, up: 1.8, fall: 0.6, life: 0.6 });
      this.rinse(s, dt * 0.8, null);
    } else if (s.wet > 0.96 && depth <= 0) {
      s.wet = 0.9;
      is.fx.burst('drop', s.x, s.y + 0.9, s.z, { n: 10, color: 0xd7f2fb, size: 0.12, out: 2.6, up: 1.6, fall: 0.8, life: 0.6 });
    }
    if (s.speed > 0.6 && s.wool > 0.3 && !s.hex && is.ground.surface(s.x, s.z) === 'sand' && s.x < -4 && s.z > 1) s.mud = Math.min(1, s.mud + dt * 0.12);
    for (let i = 0; i < 3; i++) { const p = PUDDLES[i]!; if (s.wool > 0.4 && (s.x - p[0]) ** 2 + (s.z - p[1]) ** 2 < 1) this.dye(s, p[2], null); }
  }

  /** Night: they line up, and one after the other jumps over the little fence. Somebody may count them. */
  private dream(dt: number): void {
    const { is } = this, n = this.all.length;
    this.night += dt;
    for (let i = 0; i < n; i++) {
      const s = this.all[i]!;
      if (s.wagon >= 0) continue;
      s.said = Math.max(0, s.said - dt);
      s.follow = null;
      // An oval round the fence: 0 is the take-off.
      const t = (this.night / 13 + i / n) % 1, a = t * Math.PI * 2, gx = HURDLE.x + Math.sin(a) * 4.2, gz = HURDLE.z + 2.1 - Math.cos(a) * 2.1, d = Math.hypot(gx - s.x, gz - s.z);
      const air = Math.min(t, 1 - t);
      if (d > 1.3) { this.walk(s, Math.atan2(gx - s.x, gz - s.z), Math.min(6, 2 + d), dt); s.y = is.ground.height(s.x, s.z); s.jump = 0; continue; }
      s.heading += turn(s.heading, Math.atan2(Math.cos(a), Math.sin(a))) * Math.min(1, dt * 6);
      s.x = damp(s.x, gx, 6, dt);
      s.z = damp(s.z, gz, 6, dt);
      s.speed = 2;
      const was = s.jump;
      s.jump = air < 0.065 ? Math.cos((air / 0.065) * Math.PI * 0.5) * 1.25 : 0;
      if (was === 0 && s.jump > 0) { this.counted++; is.sound.play('plip', { x: s.x, z: s.z, pitch: 0.7 + (this.counted % 6) * 0.1 }); is.fx.burst('star', s.x, s.y + 1.6, s.z, { n: 3, color: 0xffe9b0, size: 0.18, out: 0.7, up: 1, fall: 0.05, life: 1.1 }); }
      s.y = is.ground.height(s.x, s.z);
    }
  }

  update(dt: number): void {
    this.turnN = (this.turnN + 1) % Math.max(1, this.all.length);
    const asleep = this.is.day.night > 0.6;
    if (asleep) this.dream(dt); else this.night = 0;
    for (let i = 0; i < this.all.length; i++) {
      const s = this.all[i]!, t = this.things[i]!;
      if (!asleep) { s.jump = 0; this.live(s, dt); }
      s.gait += s.speed * dt * 3.2;
      t.x = s.x;
      t.z = s.z;
      t.y = s.y + 0.8;
    }
  }

  draw(): void {
    const { is } = this;
    let a = 0, b = 0;
    for (const s of this.all) {
      if (!inView(is, s.x, s.z, 1)) continue;
      const run = Math.min(1, s.speed / 3), hop = Math.abs(Math.sin(s.gait)) * 0.16 * run + Math.abs(Math.sin(s.hop * Math.PI)) * 0.45 + s.jump, full = s.wool > 0.4, k = full ? 0.82 + s.wool * 0.2 : 0.95;
      o.position.set(s.x, s.y + hop, s.z);
      o.rotation.set(run * Math.sin(s.gait * 2) * 0.06 - s.jump * 0.12, s.heading, Math.sin(s.gait) * 0.07 * run);
      o.scale.set(k, k, k);
      o.updateMatrix();
      const m = full ? this.woolly : this.shorn, n = full ? a++ : b++;
      m.setMatrixAt(n, o.matrix);
      c.copy(white);
      if (s.hex) c.set(s.hex).lerp(white, full ? 0.12 : 0.6);
      m.setColorAt(n, c.lerp(mud, s.mud * 0.8));
    }
    this.woolly.count = a;
    this.shorn.count = b;
    this.woolly.visible = a > 0;
    this.shorn.visible = b > 0;
    this.woolly.instanceMatrix.needsUpdate = this.shorn.instanceMatrix.needsUpdate = true;
    this.woolly.instanceColor!.needsUpdate = this.shorn.instanceColor!.needsUpdate = true;
  }

  save(): unknown { return this.all.map((s) => [+s.x.toFixed(1), +s.z.toFixed(1), s.hex, +s.mud.toFixed(2), +s.wool.toFixed(2)]); }
  state(): unknown { return { counted: this.counted, sheep: this.all.map((s) => ({ x: +s.x.toFixed(1), z: +s.z.toFixed(1), hex: s.hex, mud: +s.mud.toFixed(2), wool: +s.wool.toFixed(2), wagon: s.wagon, follow: s.follow })) }; }
}

export const installFlock: InstallToy = (is) => {
  const f = (farmOf(is).flock = new Flock(is)), kept = is.save.get<unknown>('flock', null);
  // Two of them have found the mud already.
  const first = [[21, 9.4, 0, 0], [23.4, 5.2, 0, 1], [25.8, 3.4, 0, 0], [27, 0.4, 0xffc3dc, 0], [22.8, -0.6, 0, 1], [25.2, -2.6, 0, 0]] as const;
  for (let i = 0; i < SHEEP; i++) {
    const s = Array.isArray(kept) ? (kept[i] as unknown) : null, d = first[i]!;
    if (Array.isArray(s) && s.length === 5 && s.every((n) => Number.isFinite(n))) f.add(clamp(s[0] as number, -40, 40), clamp(s[1] as number, -26, 26), (s[2] as number) & 0xffffff, clamp(s[3] as number, 0, 1), clamp(s[4] as number, 0, 1));
    else f.add(d[0], d[1], d[2], d[3]);
  }
  is.save.onWrite(() => is.save.set('flock', f.save()));
  return { id: 'flock', update: (dt) => f.update(dt), draw: () => f.draw(), state: () => f.state() };
};

/**
 * The frozen lake. Whoever comes onto the ice glides: the wheels point one way, the rest follows
 * later. Everything that slides draws a line, in white or in the colour it carries, and the big
 * button turns a pirouette that leaves a flower. The drawing stays, and glows softly at night.
 */
import { CircleGeometry, Color, DataTexture, LinearFilter, Mesh, MeshStandardMaterial, RGBAFormat, SRGBColorSpace, UnsignedByteType } from 'three';
import { clamp, clamp01, damp, smoothstep } from '../../core/math.ts';
import { packBytes } from '../../core/save.ts';
import { WHO, type Who } from '../../core/types.ts';
import type { InstallToy } from '../../island.ts';
import { fixed } from '../../render/bake.ts';
import { toyMat } from '../../render/toy.ts';
import { aboard, ink } from '../../toys/build/shared.ts';
import { addIcon } from '../../ui/icons.ts';
import { SOFT, hubOf } from './hub.ts';
import { LAKE } from './land.ts';
import { lakeRim } from './models.ts';

addIcon('twirl', '<ellipse cx="32" cy="48" rx="28" ry="11" fill="#cfe9fb"/><path d="M12 46c4-9 36-9 40 1-3 8-30 8-32 0 2-5 20-5 22 0" stroke="#ff9fc4" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M32 4c2 9 5 12 14 14-9 2-12 5-14 14-2-9-5-12-14-14 9-2 12-5 14-14z" fill="#ffc94d"/>');

/** Where the curling rings are drawn. */
export const TARGET = { x: 11.4, z: 3.2, r: 1.7 } as const;

export interface Lake {
  on(x: number, z: number): boolean;
  /** A pen moves here. 0 and 1 are the wheels, 2 the hooves, 3 and 4 the sled, 5 balls, 6 stones, 7 the flowers. */
  trace(pen: number, x: number, z: number, hex: number): void;
  /** Lift the pen: the next line begins somewhere else. */
  lift(pen: number): void;
  spin(w: Who): void;
  /** Units drawn by the heroes themselves, and flowers turned. */
  drawn: number;
  spins: number;
}

const W = 304, H = 190, N = 1800, PENS = 8;
/** A point is five bytes: x, z, pen (with 128 for a new line), and which colour. */
const PALETTE = [0xffffff, 0xff6b6b, 0xffd23a, 0x4fb4f2, 0xff9a3d, 0xa77cf0, 0x5fcf6e, ...SOFT] as const;

export const installLake: InstallToy = (is) => {
  const { x: X, z: Z, rx, rz, y: Y } = LAKE, data = new Uint8Array(W * H * 4), base = new Uint8Array(W * H * 4), c = new Color();
  const tex = new DataTexture(data, W, H, RGBAFormat, UnsignedByteType);
  tex.magFilter = tex.minFilter = LinearFilter;
  tex.colorSpace = SRGBColorSpace;

  // ---- The empty ice: pale blue, deeper in the middle, with the rings of the curling game ----
  const hex = (h: number): readonly [number, number, number] => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
  const [far, deep] = [hex(0xd6eefb), hex(0xa4d6f2)], RINGS = [hex(0xffa9b8), hex(0xf4fbff), hex(0x93cdf6), hex(0xf4fbff)];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = X + rx * ((i + 0.5) / (W / 2) - 1), z = Z - rz * ((j + 0.5) / (H / 2) - 1), e = Math.hypot((x - X) / rx, (z - Z) / rz);
    const swirl = 0.08 * Math.sin(x * 1.1 + Math.sin(z * 1.4) * 1.3) + 0.05 * Math.sin(z * 2.3 - x * 0.6), k = clamp01(1 - smoothstep(0.2, 1, e + swirl)), n = (j * W + i) * 4, d = Math.hypot(x - TARGET.x, z - TARGET.z);
    const ring = d < TARGET.r ? RINGS[Math.min(3, Math.floor((d / TARGET.r) * 4))]! : null;
    for (let q = 0; q < 3; q++) { const v = far[q]! + (deep[q]! - far[q]!) * k; base[n + q] = ring ? v * 0.3 + ring[q]! * 0.7 : v; }
    base[n + 3] = 255;
  }
  data.set(base);
  const ice = new MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.42 }), sheet = new Mesh(new CircleGeometry(1, 56), ice);
  sheet.scale.set(rx * 1.02, rz * 1.02, 1);
  sheet.rotation.x = -Math.PI / 2;
  sheet.position.set(X, Y + 0.02, Z);
  sheet.receiveShadow = true;
  sheet.name = 'lake';
  is.scene.add(sheet, fixed(lakeRim((x, z) => is.ground.land(x, z)).mesh(toyMat, false)));
  tex.needsUpdate = true;

  // ---- Lines ----
  const ring = new Uint8Array(N * 4), lastX = new Float32Array(PENS).fill(1e9), lastZ = new Float32Array(PENS).fill(1e9);
  let head = 0, count = 0, dirty = false, fresh = 0;
  const px = (x: number): number => ((x - X) / rx + 1) * (W / 2), pz = (z: number): number => (1 - (z - Z) / rz) * (H / 2);
  const dot = (fx: number, fz: number, r: number, k: number): void => {
    for (let j = Math.max(0, Math.ceil(fz - r)); j <= Math.min(H - 1, fz + r); j++) for (let i = Math.max(0, Math.ceil(fx - r)); i <= Math.min(W - 1, fx + r); i++) {
      const a = clamp01((r - Math.hypot(i - fx, j - fz)) * 1.1) * k, n = (j * W + i) * 4;
      data[n] = data[n]! + (cr - data[n]!) * a;
      data[n + 1] = data[n + 1]! + (cg - data[n + 1]!) * a;
      data[n + 2] = data[n + 2]! + (cb - data[n + 2]!) * a;
    }
  };
  let cr = 255, cg = 255, cb = 255;
  const line = (x0: number, z0: number, x1: number, z1: number, pen: number, col: number): void => {
    c.setHex(PALETTE[col] ?? 0xffffff).convertLinearToSRGB();
    cr = c.r * 255;
    cg = c.g * 255;
    cb = c.b * 255;
    const a = px(x0), b = pz(z0), d = px(x1) - a, e = pz(z1) - b, n = Math.max(1, Math.ceil(Math.hypot(d, e) / 0.9)), r = pen === 7 || pen === 5 ? 2.5 : pen === 2 ? 2.1 : 1.8;
    for (let i = 1; i <= n; i++) dot(a + (d * i) / n, b + (e * i) / n, r, col ? 0.85 : 0.75);
    dirty = true;
  };
  const redraw = (): void => {
    data.set(base);
    lastX.fill(1e9);
    for (let k = 0; k < count; k++) {
      const n = ((head - count + k + N) % N) * 4, pen = ring[n + 2]! & 7, x = X + (ring[n]! / 127.5 - 1) * rx, z = Z + (ring[n + 1]! / 127.5 - 1) * rz;
      if (!(ring[n + 2]! & 128) && lastX[pen]! < 1e8) line(lastX[pen]!, lastZ[pen]!, x, z, pen, ring[n + 3]!);
      lastX[pen] = x;
      lastZ[pen] = z;
    }
    lastX.fill(1e9);
    dirty = true;
  };
  const colourOf = (h: number): number => Math.max(0, (PALETTE as readonly number[]).indexOf(h));

  const api: Lake = {
    drawn: 0, spins: 0,
    on: (x, z) => ((x - X) / rx) ** 2 + ((z - Z) / rz) ** 2 < 0.97,
    lift(pen) { lastX[pen] = 1e9; },
    trace(pen, x, z, h) {
      if (!api.on(x, z)) { lastX[pen] = 1e9; return; }
      const d = Math.hypot(x - lastX[pen]!, z - lastZ[pen]!), starts = d > 1.6;
      if (d < 0.3) return;
      const n = head * 4, col = colourOf(h);
      ring[n] = Math.round(((x - X) / rx + 1) * 127.5);
      ring[n + 1] = Math.round(((z - Z) / rz + 1) * 127.5);
      ring[n + 2] = pen | (starts ? 128 : 0);
      ring[n + 3] = col;
      head = (head + 1) % N;
      count = Math.min(N, count + 1);
      if (!starts) line(lastX[pen]!, lastZ[pen]!, x, z, pen, col);
      lastX[pen] = x;
      lastZ[pen] = z;
      is.save.touch();
      // Very old lines go, a few at a time, or the ice would be white all over.
      if (++fresh > 500) { fresh = 0; if (count === N) { count -= 300; redraw(); } }
    },
    spin(w) {
      const h = is.heroes[w];
      if (h.busy) return;
      const x0 = h.pos.x, z0 = h.pos.z, a0 = h.heading, truck = w === 'truck', tint = ink[w].left > 0 ? ink[w].hex : SOFT[api.spins % 6]!, was = { truck: 0, unicorn: 0 };
      api.spins++;
      sv[w].x = sv[w].z = 0;
      h.hold();
      api.lift(7);
      is.sound.play('whoosh', { x: x0, z: z0, pitch: 1.3 });
      is.tasks.tween(1.5, (k) => {
        const a = k * Math.PI * 2;
        h.heading = a0 + a * 2;
        // The unicorn leaves a flower with six petals, the truck a star.
        const r = truck ? 0.62 + 0.62 * Math.abs(Math.cos(a * 2.5)) : 0.35 + 1.05 * Math.abs(Math.sin(a * 3));
        // Small steps, however long this step of the game was.
        for (let q = was[w]; q < k; q += 0.004) { const b = q * Math.PI * 2, s = truck ? 0.62 + 0.62 * Math.abs(Math.cos(b * 2.5)) : 0.35 + 1.05 * Math.abs(Math.sin(b * 3)); api.trace(7, x0 + Math.sin(b) * s, z0 + Math.cos(b) * s, tint); }
        was[w] = k;
        is.fx.burst('dot', x0 + Math.sin(a) * r, Y + 0.15, z0 + Math.cos(a) * r, { n: 1, color: [0xffffff, tint], size: 0.18, out: 0.8, up: 1.2, fall: 0.4, life: 0.6 });
      }, () => {
        h.release();
        h.cheer();
        api.lift(7);
        is.sound.play('sparkle', { x: x0, z: z0 });
        is.fx.burst('star', x0, Y + 1.5, z0, { n: 9, color: [tint, 0xffffff], size: 0.2, out: 2, up: 2, fall: 0.3, life: 0.9 });
      }, (t) => t);
    },
  };
  hubOf(is).lake = api;

  // What was drawn before.
  const kept: unknown = is.save.get('ice', null);
  if (typeof kept === 'string') try {
    const s = atob(kept);
    count = Math.min(N, s.length >> 2);
    for (let i = 0; i < count * 4; i++) ring[i] = s.charCodeAt(i);
    head = count % N;
    redraw();
  } catch { count = head = 0; }
  is.save.onWrite(() => {
    const out = new Uint8Array(count * 4);
    for (let k = 0; k < count; k++) { const n = ((head - count + k + N) % N) * 4; for (let q = 0; q < 4; q++) out[k * 4 + q] = ring[n + q]!; }
    is.save.set('ice', packBytes(out));
  });

  // ---- Gliding: a slow second speed that follows the wheels ----
  const sv: Record<Who, { x: number; z: number }> = { truck: { x: 0, z: 0 }, unicorn: { x: 0, z: 0 } };
  is.sound.define('skate', (k, t, o) => k.hiss(t, 0.28, 0.04 * o.gain, 4200 * o.pitch, 1.6, 2600));
  const hiss = { truck: 0, unicorn: 0 };
  const glide = (w: Who, dt: number): void => {
    const h = is.heroes[w], v = sv[w], p = h.pos;
    if (aboard[w] || h.carried || h.mount || !api.on(p.x, p.z) || h.busy) { v.x = h.vx; v.z = h.vz; return; }
    if (h.air) return;
    // On an errand it keeps closer to its way, so that it stops where it is wanted.
    const grip = h.going ? 3.4 : 1.6;
    v.x = damp(v.x, h.vx, grip, dt);
    v.z = damp(v.z, h.vz, grip, dt);
    const nx = p.x + (v.x - h.vx) * dt, nz = p.z + (v.z - h.vz) * dt;
    if (is.ground.open(nx, nz, p.y, h.feel.r * 0.82)) { p.x = nx; p.z = nz; } else { v.x *= -0.3; v.z *= -0.3; }
    const speed = Math.hypot(v.x, v.z), slip = Math.abs(v.x * h.fz - v.z * h.fx);
    if (speed < 0.35) return;
    const col = ink[w].left > 0 ? ink[w].hex : 0xffffff;
    if (w === 'truck') { api.trace(0, p.x + h.fz * 0.7, p.z - h.fx * 0.7, col); api.trace(1, p.x - h.fz * 0.7, p.z + h.fx * 0.7, col); } else api.trace(2, p.x - h.fx * 0.4, p.z - h.fz * 0.4, col);
    if (h.idle < 3 || h.going) api.drawn += speed * dt;
    if ((hiss[w] += dt * (0.5 + slip)) > 0.55) {
      hiss[w] = 0;
      is.sound.play('skate', { x: p.x, z: p.z, gain: clamp(speed / 7, 0.2, 1), pitch: 0.8 + slip * 0.08 });
      is.fx.burst('dot', p.x, p.y + 0.1, p.z, { n: slip > 2 ? 4 : 1, color: 0xffffff, size: 0.2, out: 1.4, up: 0.9, life: 0.5 });
    }
  };
  for (const w of WHO) is.interact.addVerb({ id: 'twirl', who: w, rank: 0.8, icon: 'twirl', can: () => { const p = is.heroes[w].pos; return !aboard[w] && !is.heroes[w].air && api.on(p.x, p.z); }, run: () => api.spin(w) });

  return {
    id: 'lake',
    update(dt) { glide('truck', dt); glide('unicorn', dt); },
    draw() {
      ice.emissiveIntensity = is.day.night * 0.34;
      if (dirty) { dirty = false; tex.needsUpdate = true; }
    },
    state: () => ({ drawn: +api.drawn.toFixed(1), spins: api.spins, points: count }),
  };
};

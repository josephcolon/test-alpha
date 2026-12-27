/**
 * The painting wall: whitewashed, as broad as two trucks, and nobody says what belongs on it. The
 * finger is the roller. A tap prints a stamp, the button dips into the next pot. Whoever comes with a
 * colour on the tyres goes on with that one, whoever is muddy paints brown. Water washes it off again.
 */
import { Color, DataTexture, InstancedMesh, LinearFilter, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, RGBAFormat, SRGBColorSpace, Vector3 } from 'three';
import { clamp } from '../../core/math.ts';
import { packBytes, unpackBytes } from '../../core/save.ts';
import { WHO, type Who } from '../../core/types.ts';
import { DYES, PAL } from '../../render/palette.ts';
import { Builder, instances, toyMat } from '../../render/toy.ts';
import { note } from '../../sound/sound.ts';
import { ink } from '../../toys/build/shared.ts';
import { addIcon } from '../../ui/icons.ts';
import type { City, Part } from './city.ts';
import type { Post } from './posts.ts';

export const WALL = { x: -22.4, z: 5.4, w: 8.4, h: 3.6 } as const;
const TW = 168, TH = 72, N = TW * TH;
/** Leans back a little, towards the light and the camera. */
const TILT = -0.34;
const FOOT = 0.75;
/** 0 is the bare wall, then the six pots, then what comes with a hero: mixtures, and mud. */
const INKS = [0xfffaf0, ...DYES.map((d) => d.hex), 0xffa04d, 0x5fc6a0, 0x9d7be0, 0xa87b58] as const;
const POTS = DYES.length, BROWN = INKS.length - 1;

DYES.forEach((d, i) => addIcon('pot' + (i + 1), `<path d="M12 24h40l-4 34H16z" fill="#fff6e4"/><ellipse cx="32" cy="24" rx="20" ry="8" fill="#${d.hex.toString(16).padStart(6, '0')}"/><path d="M40 28c0 10 8 8 8 0" fill="#${d.hex.toString(16).padStart(6, '0')}"/><path d="M34 22 50 5" stroke="#dcae7c" stroke-width="6" stroke-linecap="round"/>`));

interface Hand { u: number; v: number; ink: number; at: number; stamp: number; shown: number }
const eye = new Vector3(), dir = new Vector3(), m = new Matrix4(), q = new Quaternion(), s = new Vector3(1, 1, 1), p = new Vector3(), c = new Color(), X = new Vector3(1, 0, 0);
const hit = { u: 0, v: 0 };
const RGB = INKS.map((h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255] as const);

export class Mural implements Part, Post {
  readonly id = 'mural';
  /** Colour number of every dot; row 0 is at the bottom. */
  readonly dots = new Uint8Array(N);
  readonly texture: DataTexture;
  readonly material: MeshStandardMaterial;
  readonly root: Mesh;
  private readonly city: City;
  private readonly rgba = new Uint8Array(N * 4);
  private readonly rollers: InstancedMesh;
  private readonly hands: Record<Who, Hand> = { truck: { u: 0.4, v: 0.5, ink: 1, at: -9, stamp: 0, shown: 0 }, unicorn: { u: 0.6, v: 0.5, ink: 6, at: -9, stamp: 1, shown: 0 } };
  private readonly y: number;
  private dirty = false;
  private strokes = 0;
  private stamps = 0;
  /** Prints with the button since somebody began. */
  prints = 0;
  private sound = 0;
  private framed = false;
  private readonly shot = { x: WALL.x, y: 2.1, z: WALL.z + 2.2, dist: 16, pitch: 0.56, yaw: 0 };

  constructor(city: City) {
    this.city = city;
    const { is } = city, y = (this.y = is.ground.height(WALL.x, WALL.z));
    this.load(is.save.get<unknown>('mural', ''));
    this.texture = new DataTexture(this.rgba, TW, TH, RGBAFormat);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.magFilter = this.texture.minFilter = LinearFilter;
    this.fill();
    this.material = new MeshStandardMaterial({ map: this.texture, roughness: 0.8 });

    const frame = new Builder(), w = WALL.w, h = WALL.h;
    frame.box(w + 0.7, h + 0.7, 0.3, 0.14, PAL.lilac, { at: [0, FOOT + h / 2, -0.2], seg: 2 });
    for (const k of [-1, 1]) frame.box(0.34, h + 1.9, 0.34, 0.12, PAL.wood, { at: [k * (w / 2 + 0.36), h / 2 + 0.3, -0.12] }).ball(0.3, PAL.sun, { at: [k * (w / 2 + 0.36), h + 1.5, -0.12], seg: 10 });
    // The tray with the pots.
    frame.box(w - 0.2, 0.14, 0.7, 0.06, PAL.wood, { at: [0, FOOT - 0.28, 0.3] });
    for (let i = 0; i < POTS; i++) { const x = (i - (POTS - 1) / 2) * 1.2; frame.tube(0.28, 0.23, 0.4, PAL.cream, { at: [x, FOOT - 0.02, 0.34], seg: 12 }).tube(0.24, 0.24, 0.06, DYES[i]!.hex, { at: [x, FOOT + 0.19, 0.34], seg: 12 }); }
    this.root = frame.mesh(toyMat, false);
    this.root.position.set(WALL.x, y, WALL.z);
    this.root.rotation.x = TILT;
    const board = new Mesh(new PlaneGeometry(w, h), this.material);
    board.position.set(0, FOOT + h / 2, 0);
    // The wall leans back out of its own shadow's way.
    board.receiveShadow = false;
    this.root.add(board);
    is.scene.add(this.root);
    this.rollers = instances(new Builder().tube(0.2, 0.2, 0.86, 0xffffff, { rot: [0, 0, Math.PI / 2], seg: 12 }).box(0.08, 0.7, 0.08, 0.03, PAL.wood, { at: [0, -0.5, 0.16], rot: [-0.3, 0, 0], pat: 'fixed' }).build(), 2, toyMat, false);
    is.scene.add(this.rollers);

    for (let i = 0; i < 6; i++) is.ground.addCollider({ id: 'mural', x: WALL.x + (i - 2.5) * 1.5, z: WALL.z - 0.6, r: 0.9, top: 4 });
    const act = { icon: 'mural', can: (v: Who) => city.posts.free(v), run: (v: Who) => { this.begin(v); } };
    for (const k of [-2, 2]) is.interact.add({ id: 'mural', x: WALL.x + k, y: y + 2, z: WALL.z + 0.6, size: 2, reach: 4.4, rank: 1.72, acts: { truck: act, unicorn: act } });
    is.sound.define('roller', (k, t, o) => k.hiss(t, 0.16, 0.035 * o.gain, 700 * o.pitch, 0.9, 1000 * o.pitch));
    is.save.onWrite(() => is.save.set('mural', this.pack()));
    // A jet from a hero washes a clean stripe down the wall.
    city.onWet.push((x, z, r, who) => {
      if (!who || Math.abs(z - WALL.z) > 2.4 || Math.abs(x - WALL.x) > WALL.w / 2 + 1) return;
      const u = clamp((x - WALL.x) / WALL.w + 0.5, 0, 1);
      for (let i = 0; i < 6; i++) this.dab(u + (is.rng.next() - 0.5) * (r / WALL.w), 1 - i / 5, 8, 0);
    });
  }

  begin(w: Who): void {
    const h = this.hands[w];
    if (!this.city.posts.take(w, this)) return;
    // Whatever is on the tyres goes on the wall.
    if (this.city.mud.on[w] > 0.45) h.ink = BROWN;
    else if (ink[w].left > 0) h.ink = this.nearest(ink[w].hex);
    h.u = clamp((this.city.is.heroes[w].pos.x - WALL.x) / WALL.w + 0.5, 0.1, 0.9);
    h.v = 0.5;
    h.at = -9;
    this.prints = 0;
  }

  private nearest(hex: number): number {
    let best = 1, bd = 1e9;
    for (let i = 1; i < INKS.length; i++) { const d = Math.abs(RGB[i]![0] - ((hex >> 16) & 255)) + Math.abs(RGB[i]![1] - ((hex >> 8) & 255)) + Math.abs(RGB[i]![2] - (hex & 255)); if (d < bd) { bd = d; best = i; } }
    return best;
  }

  // ---- Post ----

  /** Where the line from the eye through this ground point meets the wall. */
  private onWall(x: number, y: number, z: number): boolean {
    const sn = Math.sin(TILT), cs = Math.cos(TILT);
    eye.copy(this.city.is.camera.cam.position);
    dir.set(x, y, z).sub(eye);
    // The wall in its own space: up is (0, cs, sn), out of it is (0, -sn, cs).
    const ny = -sn, nz = cs, oy = eye.y - this.y, oz = eye.z - WALL.z, k = -(oy * ny + oz * nz) / (dir.y * ny + dir.z * nz);
    if (!(k > 0)) return false;
    hit.u = (eye.x + dir.x * k - WALL.x) / WALL.w + 0.5;
    hit.v = ((oy + dir.y * k) * cs + (oz + dir.z * k) * sn - FOOT) / WALL.h;
    return hit.u > -0.06 && hit.u < 1.06 && hit.v > -0.12 && hit.v < 1.1;
  }

  lead(w: Who, dx: number, dz: number, stick: boolean): void {
    const h = this.hands[w], pos = this.city.is.heroes[w].pos, now = this.city.is.time;
    let u: number, v: number;
    if (stick) {
      const l = Math.hypot(dx, dz) || 1;
      u = h.u + ((dx / l) * 3.6) / 60 / WALL.w;
      v = h.v - ((dz / l) * 3.6) / 60 / WALL.h;
    } else {
      if (!this.onWall(pos.x + dx, pos.y + 0.5, pos.z + dz)) {
        // Held well away from the wall: the child wants to go.
        h.shown += 1 / 60;
        if (h.shown > 0.7) { h.shown = 0; this.city.posts.leave(w); }
        return;
      }
      u = hit.u;
      v = hit.v;
    }
    h.shown = 0;
    u = clamp(u, 0, 1);
    v = clamp(v, 0, 1);
    const far = Math.hypot((u - h.u) * TW, (v - h.v) * TH), fresh = now - h.at > 0.2, n = fresh ? 0 : Math.ceil(far / 3);
    for (let i = 0; i <= n; i++) { const k = n ? i / n : 1; this.dab(h.u + (u - h.u) * k, h.v + (v - h.v) * k, 7.4, h.ink); }
    if (fresh) this.strokes++;
    h.u = u;
    h.v = v;
    h.at = now;
    if (far > 0.6 && now - this.sound > 0.13) { this.sound = now; this.city.is.sound.play('roller', { x: WALL.x, z: WALL.z, pitch: 0.8 + v * 0.7 }); }
  }

  tap(w: Who, x: number, z: number): boolean {
    const { is } = this.city, h = this.hands[w];
    if (!this.onWall(x, is.ground.height(x, z), z) || hit.v < -0.05) return false;
    h.u = clamp(hit.u, 0.04, 0.96);
    h.v = clamp(hit.v, 0.08, 0.92);
    this.stamp(h.u, h.v, h.stamp++ % 4, h.ink);
    return true;
  }

  icon(): string {
    return 'stamp';
  }

  /** Into the next pot, and one big print beside the last one: every press is something to see on the wall. */
  press(w: Who): void {
    const h = this.hands[w], { is } = this.city;
    h.ink = (h.ink % POTS) + 1;
    h.stamp++;
    this.prints++;
    // Steps of the golden section never land on the same place twice.
    h.u = 0.1 + ((h.u + 0.618 * 0.8) % 0.8);
    h.v = 0.24 + ((h.stamp * 0.382) % 1) * 0.52;
    this.stamp(h.u, h.v, h.stamp % 4, h.ink, 15);
    const x = WALL.x + (h.ink - 1 - (POTS - 1) / 2) * 1.2;
    is.sound.play('plip', { x, z: WALL.z, pitch: note(h.ink) / note(0) });
    is.fx.burst('dot', x, this.y + FOOT + 0.3, WALL.z + 0.5, { n: 9, color: INKS[h.ink]!, size: 0.2, out: 1.2, up: 2.4, fall: 1, life: 0.6 });
  }

  hold(w: Who, dt: number): void {
    const { is } = this.city, h = is.heroes[w], u = this.hands[w].u, other = this.city.posts.at[w === 'truck' ? 'unicorn' : 'truck'] === this;
    // It stands low before the wall and drives along with the roller, leaving room for the friend.
    let x = WALL.x + (u - 0.5) * WALL.w * 0.9;
    if (other) x = w === 'truck' ? Math.min(x, WALL.x + 2.4) : Math.max(x, WALL.x - 2.4);
    h.pos.x += (x - h.pos.x) * Math.min(1, dt * 5);
    h.pos.z += (WALL.z + 3 - h.pos.z) * Math.min(1, dt * 5);
    h.pos.y = is.ground.height(h.pos.x, h.pos.z);
    h.face(WALL.x + (u - 0.5) * WALL.w, WALL.z, dt, 5);
  }

  left(_w: Who, spot: { x: number; z: number }): void {
    spot.z = WALL.z + 3.6;
  }

  // ---- Paint ----

  private dab(u: number, v: number, r: number, k: number): void {
    const cx = u * TW, cy = v * TH;
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(TH - 1, cy + r); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(TW - 1, cx + r); x++) if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 < r * r) this.dot(x, y, k);
  }

  private dot(x: number, y: number, k: number): void {
    const i = y * TW + x, rgb = RGB[k]!;
    if (this.dots[i] === k) return;
    this.dots[i] = k;
    // A breath of unevenness, so that it looks rolled on and not filled in.
    const g = 1 - (((x * 7 + y * 13) ^ (x * y)) & 7) * 0.006;
    this.rgba[i * 4] = rgb[0] * g;
    this.rgba[i * 4 + 1] = rgb[1] * g;
    this.rgba[i * 4 + 2] = rgb[2] * g;
    this.dirty = true;
  }

  /** A star, a heart, a flower, a ring. */
  stamp(u: number, v: number, kind: number, k: number, R = 11): void {
    const { is } = this.city, cx = u * TW, cy = v * TH;
    this.stamps++;
    for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) {
      if (x < 0 || y < 0 || x >= TW || y >= TH) continue;
      const a = (x - cx) / R, b = (y - cy) / R, d = Math.hypot(a, b), t = Math.atan2(a, b);
      const on = kind === 0 ? d < 0.62 + 0.34 * Math.cos(t * 5) : kind === 1 ? (a * a + b * b - 0.42) ** 3 - a * a * b * b * b * 1.4 < 0 : kind === 2 ? d < 0.7 + 0.28 * Math.cos(t * 6) && d > 0.24 : d < 0.95 && d > 0.55;
      if (on) this.dot(x, y, k);
      else if (kind === 2 && d <= 0.24) this.dot(x, y, 2);
    }
    const sn = Math.sin(TILT), h = FOOT + v * WALL.h, y = this.y + h * Math.cos(TILT), z = WALL.z + h * sn;
    is.sound.play('squelch', { x: WALL.x, z: WALL.z, pitch: 1.1 + v * 0.6 });
    is.fx.burst('star', WALL.x + (u - 0.5) * WALL.w, y, z + 0.4, { n: 7, color: [INKS[k]!, 0xffffff], size: 0.2, out: 1.8, up: 1.4, fall: 0.5, life: 0.7 });
    is.save.touch();
  }

  /** Share of the wall that is painted, and in how many colours. */
  look(): { full: number; colours: number } {
    let n = 0, bits = 0;
    for (let i = 0; i < N; i++) if (this.dots[i]) { n++; bits |= 1 << this.dots[i]!; }
    let colours = 0;
    for (; bits; bits >>= 1) colours += bits & 1;
    return { full: n / N, colours };
  }

  /** The hero paints a hill, a sun and flowers by itself: for a tap on the wish. */
  show(w: Who): void {
    const { is } = this.city, h = this.hands[w];
    const mine = (): boolean => this.city.posts.at[w] === this && is.heroes[w].idle > 0.2;
    is.folk.stay(w, 8);
    is.tasks.tween(2.6, (k) => { if (!mine()) return; h.u = k; h.v = 0.16 + Math.sin(k * 6.5) * 0.09; for (let v = 0; v <= h.v; v += 0.07) this.dab(k, v, 7.4, 3); }, () => { if (mine()) [[0.8, 0.76, 3, 2], [0.2, 0.5, 2, 6], [0.44, 0.62, 0, 1], [0.62, 0.42, 2, 5]].forEach((o, i) => is.tasks.after(i * 0.45, () => { if (mine()) { h.u = o[0]!; h.v = o[1]!; this.stamp(o[0]!, o[1]!, o[2]!, o[3]!); } })); });
  }

  private fill(): void {
    for (let i = 0; i < N; i++) { const k = this.dots[i]!; this.dots[i] = 255; this.dot(i % TW, (i / TW) | 0, k); this.rgba[i * 4 + 3] = 255; }
  }

  /** Runs of the same colour, two bytes each. */
  private pack(): string {
    const out: number[] = [];
    for (let i = 0; i < N;) { let n = 1; while (n < 255 && i + n < N && this.dots[i + n] === this.dots[i]) n++; out.push(n, this.dots[i]!); i += n; }
    return out.length > 2 * N * 0.5 ? '' : `${out.length}:${packBytes(new Uint8Array(out))}`;
  }

  private load(v: unknown): void {
    if (typeof v !== 'string') return;
    const cut = v.indexOf(':'), len = Number(v.slice(0, cut)), a = cut > 0 && len > 0 && len <= N ? unpackBytes(v.slice(cut + 1), len) : null;
    if (!a) return;
    let i = 0;
    for (let k = 0; k + 1 < a.length; k += 2) for (let n = 0; n < a[k]! && i < N; n++) this.dots[i++] = a[k + 1]! < INKS.length ? a[k + 1]! : 0;
  }

  // ---- Every step, every picture ----

  update(): void {
    const { camera, party } = this.city.is, { at } = this.city.posts, want = party.count === 1 ? at[party.lead] === this : at.truck === this && at.unicorn === this;
    if (want && !this.framed && !camera.shot) { camera.shot = this.shot; this.framed = true; }
    if (!want && this.framed) { if (camera.shot === this.shot) camera.shot = null; this.framed = false; }
  }

  draw(): void {
    this.city.casters.put(0, WALL.x, this.y + (FOOT + WALL.h) / 2 + 0.3, WALL.z - 0.5, WALL.w + 0.7, WALL.h + 0.8, 0.3);
    if (this.dirty) { this.dirty = false; this.texture.needsUpdate = true; this.city.is.save.touch(); }
    let n = 0;
    for (let i = 0; i < 2; i++) {
      const w = WHO[i]!, h = this.hands[w];
      if (this.city.posts.at[w] !== this) continue;
      const hh = FOOT + h.v * WALL.h, y = this.y + hh * Math.cos(TILT), z = WALL.z + hh * Math.sin(TILT);
      this.rollers.setColorAt(n, c.set(INKS[h.ink]!));
      this.rollers.setMatrixAt(n++, m.compose(p.set(WALL.x + (h.u - 0.5) * WALL.w, y, z + 0.26), q.setFromAxisAngle(X, TILT), s));
    }
    this.rollers.count = n;
    this.rollers.visible = n > 0;
    if (n) this.rollers.instanceMatrix.needsUpdate = this.rollers.instanceColor!.needsUpdate = true;
  }

  state(): unknown {
    const { full, colours } = this.look();
    return { full: +full.toFixed(3), colours, strokes: this.strokes, stamps: this.stamps, by: WHO.filter((w) => this.city.posts.at[w] === this) };
  }
}

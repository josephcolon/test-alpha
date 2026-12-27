/**
 * The picture map: five little isles in the sea, drawn live. Each is made from the very same land()
 * as the real one, with small signs of how far it has grown: more trees, more flowers, its own
 * buildings. Nothing is locked and nothing is counted.
 *
 * It only lives while somebody looks at it: open() builds it, close() throws it away.
 */
import { BufferGeometry, Color, DirectionalLight, DoubleSide, Float32BufferAttribute, Group, HemisphereLight, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PerspectiveCamera, PlaneGeometry, RingGeometry, Scene, ShapeGeometry, Shape, Vector3, type WebGLRenderer } from 'three';
import { clamp01, easeInOut, lerp, smoothstep, turn } from '../core/math.ts';
import { Rng } from '../core/rng.ts';
import { isleOf } from '../isles/index.ts';
import { ISLES, type IsleDef, type IsleId, type LandSample, type Stage } from '../isles/types.ts';
import { DYES, PAL } from '../render/palette.ts';
import { Builder, toyMat } from '../render/toy.ts';
import { ferryMesh } from '../world/ferry.ts';

/** Where the isles lie: x, z of their middle. Free water in the centre, so that every way leads over it. */
const SPOTS: Record<IsleId, readonly [number, number]> = { farm: [-8, -8.4], snow: [8, -8.4], seaside: [-14, 1], home: [0, 5.2], city: [14, 1] };
/** Every isle fills about this much of the map, whatever its real size, and hills look steeper. */
const WIDE = 12.6;
const DEEP = 8.4;
const STEEP = 2.1;
/** Coarse grid the little land is made of, in real units. */
const STEP = 2;
const WAVES = 46;
const GULLS = 4;
export const SAIL = 3.4;

interface Mini { id: IsleId; group: Group; size: number; hop: number }

const point = new Vector3(), sample: LandSample = { h: 0, grass: 0, path: 0 };

/** One little isle. */
function miniIsle(def: IsleDef, stage: Stage): Group {
  const g = new Group(), nx = 96 / STEP + 1, nz = 72 / STEP + 1, pos = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3), index: number[] = [];
  const { shore, turf } = def.look, { stuff, x0, z0 } = def.field, c = new Color(), d = new Color(), n = new Float32Array(nx * nz);
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    const x = ix * STEP - 48, z = iz * STEP - 36, i = iz * nx + ix, s = def.land(x, z, sample);
    n[i] = s.h;
    pos[i * 3] = x;
    pos[i * 3 + 1] = Math.max(-1.6, s.h) * (s.h > 0 ? STEEP : 1);
    pos[i * 3 + 2] = z;
    const field = x > x0 + 1 && x < x0 + 27 && z > z0 + 1 && z < z0 + 17 && s.h > -0.3;
    c.setHex(field ? stuff.color : shore.flat);
    if (s.h < 0.2) c.lerp(d.setHex(shore.wet), clamp01((0.2 - s.h) * 1.6));
    c.lerp(d.setHex(s.h > 1.6 ? turf.high : turf.base), smoothstep(0.25, 0.75, s.grass));
    c.lerp(d.setHex(turf.path), clamp01(s.path * 1.3));
    col.set([c.r, c.g, c.b], i * 3);
  }
  for (let iz = 0; iz < nz - 1; iz++) for (let ix = 0; ix < nx - 1; ix++) {
    const a = iz * nx + ix, b = a + 1, e = a + nx, f = e + 1;
    if (Math.max(n[a]!, n[b]!, n[e]!, n[f]!) < -1.1) continue;
    index.push(a, e, b, b, e, f);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new Float32BufferAttribute(col, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  g.add(new Mesh(geo, new MeshStandardMaterial({ vertexColors: true, roughness: 1 })));
  g.add(shallows(def, n, nx, nz));

  // Trees and flowers where there is turf: more of them the further it has grown.
  const b = new Builder(), rng = new Rng(11 + ISLES.indexOf(def.id) * 7), high = (x: number, z: number): number => { const s = def.land(x, z, sample); return Math.max(0, s.h) * STEEP; };
  const { round, pine } = def.look.leaves, want = 16 + stage * 9;
  for (let tries = 0, k = 0; tries < 700 && k < want; tries++) {
    const x = rng.range(-40, 40), z = rng.range(-30, 30), s = def.land(x, z, sample), big = rng.range(0.85, 1.3);
    if (s.grass < 0.8 || s.path > 0.02 || s.h < 0.4 || Object.values(def.places).some((p) => Math.hypot(p.x - x, p.z - z) < 6)) continue;
    const y = s.h * STEEP;
    k++;
    if (def.id === 'snow' || rng.next() < 0.3) for (let t = 0; t < 3; t++) b.cone(2.1 - t * 0.5, 2.6, pine[t]!, { at: [x, y + 1.7 + t * 1.5, z], scale: [big, big, big], seg: 8 });
    else b.ball(2.1, round[1], { at: [x, y + 2.7, z], scale: [big, big, big], seg: 9, rings: 6 }).ball(1.4, round[2], { at: [x + 0.7, y + 4, z + 0.5], seg: 8, rings: 5 }).tube(0.45, 0.55, 2, PAL.woodDark, { at: [x, y + 0.8, z], seg: 6 });
  }
  for (let k = 0, tries = 0; tries < 500 && k < stage * 22; tries++) {
    const x = rng.range(-40, 40), z = rng.range(-30, 30), s = def.land(x, z, sample);
    if (s.grass < 0.7 || s.path > 0.1 || s.h < 0.3) continue;
    k++;
    b.ball(0.75, DYES[k % DYES.length]!.hex, { at: [x, s.h * STEEP + 0.4, z], scale: [1, 0.6, 1], seg: 6, rings: 4 });
  }
  def.mini(b, high, stage);
  const { dock } = def, dx = Math.sin(dock.yaw), dz = Math.cos(dock.yaw);
  b.box(3, 0.7, dock.length + 5, 0.2, PAL.wood, { at: [dock.x + (dx * dock.length) / 2, 1, dock.z + (dz * dock.length) / 2], rot: [0, dock.yaw, 0] });
  g.add(b.mesh(toyMat, false));
  // Fit it into its place on the map, by what really is land.
  let x1 = 99, x2 = -99, z1 = 99, z2 = -99;
  for (let i = 0; i < n.length; i++) if (n[i]! > 0) { const x = pos[i * 3]!, z = pos[i * 3 + 2]!; x1 = Math.min(x1, x); x2 = Math.max(x2, x); z1 = Math.min(z1, z); z2 = Math.max(z2, z); }
  const size = Math.min(WIDE / (x2 - x1), DEEP / (z2 - z1)), whole = new Group();
  g.position.set(-(x1 + x2) / 2, 0, -(z1 + z2) / 2);
  whole.add(g);
  whole.userData.size = size;
  return whole;
}

/** The light water round the shore: the outline of the isle, a little wider, lying flat on the sea. */
function shallows(def: IsleDef, h: Float32Array, nx: number, nz: number): Mesh {
  // The furthest land in every direction from the middle, softened.
  const N = 48, far = new Float32Array(N), shape = new Shape();
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    for (let r = 4; r < 58; r += 1.5) {
      const ix = Math.round((Math.cos(a) * r + 48) / STEP), iz = Math.round((Math.sin(a) * r + 36) / STEP);
      if (ix >= 0 && iz >= 0 && ix < nx && iz < nz && h[iz * nx + ix]! > -0.35) far[i] = r;
    }
  }
  for (let i = 0; i <= N; i++) {
    let r = 0;
    for (let k = -2; k <= 2; k++) r += far[(i + k + N) % N]! / 5;
    const a = (i / N) * Math.PI * 2, x = Math.cos(a) * (r + 5), y = Math.sin(a) * (r + 5);
    if (i) shape.lineTo(x, y);
    else shape.moveTo(x, y);
  }
  const m = new Mesh(new ShapeGeometry(shape), new MeshBasicMaterial({ color: new Color(def.look.water.shallow).lerp(new Color(0xffffff), 0.25), transparent: true, opacity: 0.6, side: DoubleSide }));
  m.rotation.x = Math.PI / 2;
  m.position.y = 0.12;
  return m;
}

/** The two of them on the deck, small and simple. */
function passengers(): Mesh {
  const b = new Builder(), t = [1, 0, -0.7] as const, u = [-1.1, 0, -0.5] as const;
  b.box(1.5, 0.9, 1.1, 0.25, 0xffc94d, { at: [t[0], 0.95, t[2] + 0.75] }).box(1.5, 0.3, 1.2, 0.12, 0xfffaf0, { at: [t[0], 1.5, t[2] + 0.75] }).box(1.5, 0.7, 1.6, 0.16, 0xff8a7a, { at: [t[0], 0.75, t[2] - 0.7] });
  for (const x of [-0.75, 0.75]) for (const z of [-0.9, 0.8]) b.tube(0.42, 0.42, 0.34, PAL.tyre, { at: [t[0] + x, 0.42, t[2] + z], rot: [0, 0, Math.PI / 2], seg: 12 });
  b.ball(0.62, 0xffffff, { at: [u[0], 1.0, u[2]], scale: [0.85, 0.9, 1.25], seg: 12 }).ball(0.5, 0xffffff, { at: [u[0], 1.85, u[2] + 0.75], seg: 12 }).cone(0.13, 0.6, PAL.sun, { at: [u[0], 2.5, u[2] + 0.9], rot: [0.25, 0, 0], seg: 8 });
  for (let i = 0; i < 4; i++) b.ball(0.3, [PAL.pink, PAL.sun, PAL.mint, PAL.lilac][i]!, { at: [u[0], 2.15 - i * 0.32, u[2] + 0.35 - i * 0.16], seg: 9 });
  for (const x of [-0.28, 0.28]) for (const z of [-0.4, 0.4]) b.tube(0.14, 0.17, 0.7, 0xffffff, { at: [u[0] + x, 0.35, u[2] + z], seg: 7 });
  return b.mesh(toyMat, false);
}

export class PictureMap {
  readonly scene = new Scene();
  readonly cam = new PerspectiveCamera(30, 1.8, 1, 200);
  private readonly minis: Mini[] = [];
  private ferry: Mesh | null = null;
  private here: Mesh | null = null;
  private waves: InstancedMesh | null = null;
  private wings: InstancedMesh | null = null;
  private readonly o = new Object3D();
  private readonly wave = new Float32Array(WAVES * 3);
  private t = 0;
  private nudge = 0;
  /** Where the bird sits: only this isle hops then. Null: each in turn. */
  next: IsleId | null = null;
  private width = 1;
  private height = 1;
  /** On the way: from, to, 0..1. */
  private from: IsleId = 'home';
  private to: IsleId | null = null;
  private way = 0;

  /** `day` 0..1 is the time of day on the isle they come from: the map has the same light. */
  open(at: IsleId, grown: (id: IsleId) => Stage, day = 0): void {
    const { scene } = this, late = smoothstep(0.3, 1, day), tint = new Color(0xffffff).lerp(new Color(0x9a86cc), late);
    scene.background = new Color(0x7fd0ec).multiply(tint);
    const sun = new DirectionalLight(new Color(0xfff0d4).lerp(new Color(0xffc9b4), late), 2.7 - late * 1.2);
    sun.position.set(-8, 16, 10);
    scene.add(sun, new HemisphereLight(new Color(0xdcf2ff).lerp(new Color(0xb9a8ec), late), new Color(0xf4dcb8).lerp(new Color(0xb98fbf), late), 1.45 - late * 0.25));

    const sea = new PlaneGeometry(220, 160, 1, 24), n = sea.attributes.position!.count, col = new Float32Array(n * 3), a = new Color(0x57bde6), b = new Color(0x8fdcf0), c = new Color();
    for (let i = 0; i < n; i++) { c.copy(b).lerp(a, clamp01((sea.attributes.position!.getY(i) + 26) / 60)); col.set([c.r, c.g, c.b], i * 3); }
    sea.setAttribute('color', new Float32BufferAttribute(col, 3));
    const floor = new Mesh(sea, new MeshBasicMaterial({ vertexColors: true, color: tint }));
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    for (const id of ISLES) {
      const group = miniIsle(isleOf(id), grown(id));
      group.position.set(SPOTS[id][0], 0, SPOTS[id][1]);
      group.traverse((o) => { if (o instanceof Mesh && o.material instanceof MeshBasicMaterial) o.material.color.multiply(tint); });
      scene.add(group);
      this.minis.push({ id, group, size: group.userData.size as number, hop: 0 });
    }

    // Little white crests that come and go, and gulls.
    const crest = new Shape();
    crest.absarc(0, 0, 0.5, 0.5, Math.PI - 0.5, false);
    crest.absarc(0, 0.09, 0.42, Math.PI - 0.62, 0.62, true);
    this.waves = new InstancedMesh(new ShapeGeometry(crest), new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, side: DoubleSide }), WAVES);
    const rng = new Rng(5);
    for (let i = 0; i < WAVES; i++) this.wave.set([rng.range(-26, 26), rng.range(-17, 14), rng.range(0, 6.28)], i * 3);
    const wing = new Shape();
    wing.moveTo(0, -0.12);
    wing.quadraticCurveTo(0.5, 0.05, 1, -0.16);
    wing.quadraticCurveTo(0.5, 0.32, 0, 0.14);
    this.wings = new InstancedMesh(new ShapeGeometry(wing), new MeshBasicMaterial({ color: 0xfffdf6, side: DoubleSide }), GULLS * 2);
    this.waves.frustumCulled = this.wings.frustumCulled = false;
    scene.add(this.waves, this.wings);

    this.ferry = ferryMesh();
    this.ferry.scale.setScalar(0.52);
    this.ferry.add(passengers());
    scene.add(this.ferry);
    // You are here: a soft bright ring on the water round this isle.
    const round = new Mesh(new RingGeometry(6.5, 7.1, 48), new MeshBasicMaterial({ color: 0xfffaf0, transparent: true, opacity: 0.9 }));
    round.rotation.x = -Math.PI / 2;
    round.position.set(SPOTS[at][0], 0.16, SPOTS[at][1]);
    round.scale.set(1, 0.74, 1);
    scene.add(round);
    this.here = round;
    this.from = at;
    this.to = null;
    this.way = this.t = 0;
    this.resize(this.width, this.height);
    this.update(0, true);
  }

  close(): void {
    this.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      if (o instanceof InstancedMesh) o.dispose();
      if (o.material !== toyMat) (o.material as MeshBasicMaterial).dispose();
    });
    this.scene.clear();
    this.minis.length = 0;
    this.here = this.ferry = this.waves = this.wings = null;
  }

  resize(w: number, h: number): void {
    this.width = w;
    this.height = h;
    const { cam } = this, half = Math.tan((cam.fov * Math.PI) / 360), pitch = 0.86;
    cam.aspect = w / h;
    const d = Math.max(47 / (2 * half * cam.aspect), 30 * Math.sin(pitch) / (2 * half));
    cam.position.set(0, Math.sin(pitch) * d, Math.cos(pitch) * d - 0.4);
    cam.lookAt(0, 0, -1);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }

  /** The middle of a little isle on the screen, and how wide it is there (CSS px). */
  place(id: IsleId): { x: number; y: number; w: number; h: number } {
    const [x, z] = SPOTS[id], at = (px: number, pz: number): { x: number; y: number } => {
      point.set(px, 0.3, pz).project(this.cam);
      return { x: (point.x * 0.5 + 0.5) * this.width, y: (0.5 - point.y * 0.5) * this.height };
    };
    const c = at(x, z), l = at(x - 6.2, z), r = at(x + 6.2, z), t = at(x, z - 4.4), b = at(x, z + 4);
    return { x: c.x, y: (t.y + b.y) / 2, w: r.x - l.x, h: b.y - t.y };
  }

  /** Off we go. */
  sail(to: IsleId): void {
    this.to = to;
    this.way = 0;
    const m = this.minis.find((k) => k.id === to);
    if (m) m.hop = 1;
  }

  get arrived(): boolean {
    return this.to !== null && this.way >= 1;
  }

  /** Where the ferry lies at an isle: on the side of the free water. */
  private berth(id: IsleId, out: Vector3): void {
    const [x, z] = SPOTS[id], tx = -x, tz = -0.4 - z, l = Math.hypot(tx, tz) || 1, r = Math.abs(tz / l) * 4.6 + Math.abs(tx / l) * 5.9;
    out.set(x + (tx / l) * r, 0, z + (tz / l) * r);
  }

  private readonly a = new Vector3();
  private readonly z = new Vector3();

  update(dt: number, calm: boolean): void {
    this.t += dt;
    const { t, o } = this, still = calm ? 0 : 1;
    // The next isle makes a little hop: touch me. Without a guide one after the other does.
    if (this.to === null && (this.nudge += dt) > 1.5) {
      this.nudge = 0;
      let next = this.minis[Math.floor(t / 1.5) % this.minis.length];
      if (this.next) for (const m of this.minis) if (m.id === this.next) next = m;
      if (next && !calm && next.id !== this.from) next.hop = 1;
    }
    if (this.here) (this.here.material as MeshBasicMaterial).opacity = this.to ? 0 : 0.6 + Math.sin(t * 2.2) * 0.3 * still;
    for (const m of this.minis) {
      m.hop = Math.max(0, m.hop - dt * 1.5);
      const k = Math.sin(m.hop * Math.PI) * 0.06;
      m.group.scale.set(m.size * (1 + k), m.size * (1 + k * 2.2), m.size * (1 + k));
    }
    if (this.waves) {
      for (let i = 0; i < WAVES; i++) {
        const p = this.wave[i * 3 + 2]! + t * 0.8, up = Math.max(0.001, Math.sin(p));
        o.position.set(this.wave[i * 3]! + p * 0.12, 0.03, this.wave[i * 3 + 1]!);
        o.rotation.set(-Math.PI / 2, 0, 0);
        o.scale.setScalar(up * 0.95);
        o.updateMatrix();
        this.waves.setMatrixAt(i, o.matrix);
      }
      this.waves.instanceMatrix.needsUpdate = true;
    }
    if (this.wings) {
      for (let i = 0; i < GULLS; i++) {
        const a = t * (0.22 + i * 0.03) + i * 1.9, r = 5 + i * 2.6, x = Math.cos(a) * r * 1.5, z = Math.sin(a) * r * 0.75 - 1, flap = Math.sin(t * 5 + i * 2) * 0.45 * still + 0.15;
        for (let s = 0; s < 2; s++) {
          o.position.set(x, 3.4 + i * 0.4, z);
          o.rotation.set(-1.1, 0, 0);
          o.rotation.y = (s ? 1 : -1) * flap;
          o.scale.set(s ? 0.75 : -0.75, 0.75, 0.75);
          o.updateMatrix();
          this.wings.setMatrixAt(i * 2 + s, o.matrix);
        }
      }
      this.wings.instanceMatrix.needsUpdate = true;
    }
    this.steer(dt, still);
  }

  private steer(dt: number, still: number): void {
    const { ferry, a, z, t } = this;
    if (!ferry) return;
    this.berth(this.from, a);
    let head = Math.atan2(-a.x, -a.z);
    if (this.to) {
      this.way = Math.min(1, this.way + dt / SAIL);
      this.berth(this.to, z);
      // A bow over the free water in the middle.
      const k = easeInOut(this.way), mx = (a.x + z.x) * 0.22, mz = (a.z + z.z) * 0.22 - 0.4, u = 1 - k;
      const x = u * u * a.x + 2 * u * k * mx + k * k * z.x, y = u * u * a.z + 2 * u * k * mz + k * k * z.z;
      head = Math.atan2(2 * u * (mx - a.x) + 2 * k * (z.x - mx), 2 * u * (mz - a.z) + 2 * k * (z.z - mz));
      ferry.position.set(x, 0, y);
    } else ferry.position.copy(a);
    ferry.position.y = 0.32 + Math.sin(t * 2.1) * 0.07 * still;
    ferry.rotation.y += turn(ferry.rotation.y, head) * (dt === 0 ? 1 : Math.min(1, dt * 5));
    ferry.rotation.z = lerp(0, Math.sin(t * 1.7) * 0.05, still);
  }

  draw(r: WebGLRenderer): void {
    r.render(this.scene, this.cam);
  }
}

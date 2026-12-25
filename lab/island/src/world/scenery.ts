/** Everything that stands on the islands at the start. Built once from the seed. */
import { AdditiveBlending, Color, ConeGeometry, DoubleSide, ExtrudeGeometry, Group, Mesh, ShaderMaterial, Shape, SphereGeometry, type BufferGeometry, type Scene } from 'three';
import type { Rng } from '../core/rng.ts';
import type { Fx } from '../render/fx.ts';
import { PAL } from '../render/palette.ts';
import { Builder, bigMat, leafMat, shadeMesh, toyMat, type Model, type V3 } from '../render/toy.ts';
import type { Physics, Body } from '../play/physics.ts';
import type { Props } from '../play/props.ts';
import type { Collider, Ground } from './ground.ts';
import { PLACES, SAND, baseGrass, basePath, sampleBase } from './land.ts';
import type { Paintable, Paintables } from './paintable.ts';
import { Scatter } from './scatter.ts';
import { bush, flower, leafy, palm, pine, plantShade, rock, tuft } from './plants.ts';
import { buildCritters } from './critters.ts';
import { buildDecor, type Decor } from './decor.ts';
import { buildSky } from '../render/sky.ts';

export interface Scenery {
  trees: Scatter[]; flowers: Scatter; tufts: Scatter; bushes: Scatter; rocks: Scatter; lamps: Scatter;
  houses: Paintable[]; lighthouse: Paintable; boats: { body: Body; paint: Paintable; root: Group }[];
  /** Turns the lighthouse lamp: 0 off .. 1 bright. Goes up by itself at dusk when `lit`. */
  beam: { lit: boolean };
  /** Every batch of plants and posts, for culling. */
  batches: Scatter[];
  /** The windmill on the hill (sails turn once it is awake) and the two parasols: paintable like the houses. */
  decor: Decor;
  /** Somebody called or jumped here: petals, leaves, crabs, a fish. */
  greet(x: number, z: number): void;
  update(dt: number, t: number, night: number): void;
}
function house(wall: number, roof: number, door: number, kind: number): Model {
  const b = new Builder(), w = 3.1, h = 1.75, g = 1.15, d = 2.5, s = new Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(0, h + g); s.lineTo(-w / 2, h); s.closePath();
  const ex = new ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 1, curveSegments: 1 }); ex.translate(0, 0, -d / 2);
  b.part('walls').add(ex, wall, { at: [0, 0.1, 0] });
  b.part('base').box(w + 0.45, 0.34, d + 0.5, 0.14, PAL.cream, { at: [0, 0.1, 0] });
  const a = Math.atan2(g, w / 2), len = Math.hypot(g, w / 2) + 0.62;
  b.part('roof'); for (const k of [-1, 1]) b.box(len, 0.26, d + 0.85, 0.12, roof, { at: [k * (w / 4 + 0.13), h + g / 2 + 0.2, 0], rot: [0, 0, -k * a] });
  for (const k of [-1, 1]) for (const u of [0.32, 0.7]) b.box(0.2, 0.1, d + 0.87, 0.045, roof, { at: [k * (w / 2 + 0.26) * u, h + g - (g + 0.2) * u + 0.385, 0], rot: [0, 0, -k * a] });
  b.pill(0.17, d + 0.5, roof, { at: [0, h + g + 0.3, 0], rot: [Math.PI / 2, 0, 0], seg: 7 });
  b.box(0.46, 0.95, 0.46, 0.1, PAL.cream, { at: [-0.85, h + g * 0.95, -0.5] }).box(0.6, 0.18, 0.6, 0.08, roof, { at: [-0.85, h + g * 0.95 + 0.5, -0.5] });
  const f = d / 2 + 0.13;
  b.part('door').box(0.82, 1.28, 0.16, 0.36, PAL.cream, { at: [kind === 1 ? -0.75 : 0, 0.86, f] }).box(0.62, 1.1, 0.2, 0.28, door, { at: [kind === 1 ? -0.75 : 0, 0.82, f + 0.03] }).ball(0.055, PAL.sun, { at: [(kind === 1 ? -0.75 : 0) + 0.19, 0.84, f + 0.15], seg: 8 });
  b.part('windows'); const win = kind === 1 ? [0.6] : [-1.02, 1.02];
  for (const x of win) { const ww = kind === 1 ? 1.15 : 0.62; b.box(ww + 0.18, 0.8, 0.14, 0.12, PAL.cream, { at: [x, 1.12, f] }).box(ww, 0.62, 0.18, 0.09, 0xbfe6f7, { at: [x, 1.12, f + 0.01], pat: 'glow', color2: 0xffcf74 }).box(ww + 0.26, 0.2, 0.3, 0.08, PAL.woodDark, { at: [x, 0.66, f + 0.12] }); for (let i = -1; i <= 1; i++) b.ball(0.11, [0xff9fc4, 0xffd35c, 0xffffff][i + 1]!, { at: [x + i * ww * 0.3, 0.8, f + 0.16], seg: 6, rings: 4 }); }
  b.tube(0.28, 0.28, 0.12, PAL.cream, { at: [0, h + 0.38, f - 0.01], rot: [Math.PI / 2, 0, 0], seg: 18 }).tube(0.2, 0.2, 0.16, 0xbfe6f7, { at: [0, h + 0.38, f], rot: [Math.PI / 2, 0, 0], seg: 18, pat: 'glow', color2: 0xffcf74 });
  if (kind === 1) { b.part('awning'); for (let i = 0; i < 5; i++) b.box(0.3, 0.12, 0.74, 0.05, i % 2 ? PAL.cream : door, { at: [0.0 + i * 0.3, 1.72, f + 0.3], rot: [0.5, 0, 0] }); }
  for (const x of [-w / 2 - 0.12, w / 2 + 0.12]) b.box(0.42, 0.42, 1.1, 0.1, PAL.cream, { at: [x, 1.05, 0] }).box(0.46, 0.5, 0.72, 0.1, 0xbfe6f7, { at: [x * 0.995, 1.12, 0], pat: 'glow', color2: 0xffcf74 });
  return b.build();
}
function lighthouse(): Model {
  const b = new Builder(), r = (y: number): number => 1.55 - 0.115 * y, cols = [0xff8a7a, 0xfff6e4, 0xff8a7a, 0xfff6e4, 0xff8a7a];
  b.part('base').tube(1.95, 2.15, 0.5, PAL.stone, { at: [0, 0.15, 0], seg: 24 });
  cols.forEach((c, i) => { const y = 0.38 + i * 1.12; b.part('band' + (i + 1)).tube(r(y + 1.12), r(y), 1.125, c, { at: [0, y + 0.56, 0], seg: 26 }); });
  const t = 0.38 + 5.6;
  b.part('balcony').tube(1.32, 1.12, 0.24, PAL.cream, { at: [0, t + 0.1, 0], seg: 24 }).ring(1.24, 0.05, PAL.cream, { at: [0, t + 0.62, 0], rot: [Math.PI / 2, 0, 0], seg: 28 });
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; b.tube(0.035, 0.035, 0.42, PAL.cream, { at: [Math.cos(a) * 1.24, t + 0.42, Math.sin(a) * 1.24], seg: 6 }); }
  b.part('lamp').tube(0.66, 0.66, 0.92, 0xd9f1fb, { at: [0, t + 0.66, 0], seg: 18, pat: 'glow', color2: 0xffd86e });
  b.part('dome').ball(0.86, 0xff8a7a, { at: [0, t + 1.1, 0], scale: [1, 0.72, 1], seg: 20 }).ball(0.16, PAL.sun, { at: [0, t + 1.78, 0], seg: 10 });
  b.part('door').box(0.98, 1.5, 0.3, 0.4, PAL.cream, { at: [0, 1.1, 1.42], rot: [-0.1, 0, 0], seg: 3 }).box(0.74, 1.28, 0.36, 0.32, PAL.sky, { at: [0, 1.04, 1.45], rot: [-0.1, 0, 0], seg: 3 });
  for (const y of [2.6, 4.2]) b.ball(0.24, PAL.cream, { at: [0, y, r(y) + 0.0], scale: [1, 1.2, 0.5], seg: 12 }).ball(0.18, 0xbfe6f7, { at: [0, y, r(y) + 0.07], scale: [1, 1.2, 0.45], seg: 12, pat: 'glow', color2: 0xffcf74 });
  return b.build();
}
function hull(): BufferGeometry { const g = new SphereGeometry(1, 20, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2); return g; }
function boat(color: number, sail: number | null): Model {
  const b = new Builder();
  b.part('hull').add(hull(), color, { at: [0, 0.42, 0], scale: [0.92, 0.82, 1.7] });
  b.part('rim').ring(1, 0.09, PAL.cream, { at: [0, 0.43, 0], rot: [Math.PI / 2, 0, 0], scale: [0.92, 1.7, 1.2], seg: 26 });
  b.part('deck').tube(0.88, 0.8, 0.1, PAL.wood, { at: [0, 0.3, 0], scale: [1, 1, 1.86], seg: 20 }).box(1.3, 0.12, 0.34, 0.05, PAL.woodDark, { at: [0, 0.45, -0.55] });
  b.eye(0.15, [-0.42, 0.24, 1.44], { rot: [0, -0.45, 0] }).eye(0.15, [0.42, 0.24, 1.44], { rot: [0, 0.45, 0] });
  if (sail !== null) {
    b.part('mast').tube(0.06, 0.08, 2.9, PAL.woodDark, { at: [0, 1.75, 0.2], seg: 8 }).ball(0.11, PAL.sun, { at: [0, 3.25, 0.2], seg: 8 });
    const s = new Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.8, 0.5, 1.45, 0.1); s.quadraticCurveTo(0.9, 1.2, 0, 2.2); s.closePath();
    const g = new ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1, curveSegments: 6 }); g.rotateY(Math.PI / 2);
    b.part('sail').add(g, sail, { at: [-0.03, 0.85, 0.1], pat: 'stripes', color2: PAL.cream });
  }
  return b.build();
}
const lamp = (): Model => new Builder().tube(0.06, 0.09, 1.9, 0x8a80a8, { at: [0, 0.95, 0], seg: 6 }).tube(0.16, 0.22, 0.2, 0x8a80a8, { at: [0, 0.08, 0], seg: 8 }).ball(0.24, 0xfff1cf, { at: [0, 2.04, 0], seg: 10, rings: 6, pat: 'glow', color2: 0xffcf6b }).cone(0.3, 0.2, 0x8a80a8, { at: [0, 2.3, 0], seg: 10 }).build();
function pier(b: Builder, x0: number, x1: number, z: number, y: number): void {
  const n = Math.round(Math.abs(x1 - x0) / 0.62);
  for (let i = 0; i < n; i++) b.box(0.54, 0.16, 2.9, 0.06, i % 3 ? PAL.wood : 0xeac596, { at: [x0 + ((x1 - x0) * (i + 0.5)) / n, y - 0.08, z + (i % 2 ? 0.05 : -0.04)] });
  for (let i = 0; i <= 4; i++) for (const s of [-1, 1]) { const x = x0 + ((x1 - x0) * i) / 4; b.tube(0.15, 0.17, 3.4, PAL.woodDark, { at: [x, y - 1.2, z + s * 1.45], seg: 8 }).ball(0.19, PAL.cream, { at: [x, y + 0.52, z + s * 1.45], seg: 8 }); }
}

export function buildScenery(scene: Scene, ground: Ground, paint: Paintables, props: Props, phys: Physics, fx: Fx, rng: Rng, onShake: (kind: string, x: number, y: number, z: number, force: number) => void): Scenery {
  const still = new Group(); scene.add(still); buildSky(scene);
  // Houses, all awake but one.
  const spots = [
    { x: -1.6, z: -2.9, yaw: 0.12, wall: 0xffe3c2, roof: 0xff8d7c, door: 0x7cc8ee, kind: 0, grey: false },
    { x: 6.4, z: -4.6, yaw: -0.16, wall: 0xd9efe0, roof: 0xffb95e, door: 0xff9fc4, kind: 1, grey: true },
    { x: -8.2, z: -4.0, yaw: 0.2, wall: 0xe6dcfa, roof: 0x7cc3ea, door: 0xffc94d, kind: 0, grey: true },
  ];
  const shade = new Builder();
  const houses = spots.map((s, i) => {
    const model = house(s.wall, s.roof, s.door, s.kind), m = new Mesh(model.geometry, bigMat); m.receiveShadow = true; m.position.set(s.x, ground.height(s.x, s.z) - 0.02, s.z); m.rotation.y = s.yaw; still.add(m);
    { const y = m.position.y, g = Math.atan2(1.15, 1.55), at = (lx: number, ly: number): V3 => [s.x + Math.cos(s.yaw) * lx, y + ly, s.z - Math.sin(s.yaw) * lx]; shade.crate(3.2, 1.8, 2.7, { at: at(0, 1), rot: [0, s.yaw, 0] }); for (const k of [-1, 1]) shade.crate(2.5, 0.26, 3.3, { at: at(k * 0.9, 2.52), rot: [0, s.yaw, -k * g] }); shade.crate(0.5, 1, 0.5, { at: at(-0.85, 3) }); }
    for (const k of [-0.75, 0.75]) ground.addCollider({ id: 'house' + i, x: s.x + Math.cos(s.yaw) * k, z: s.z - Math.sin(s.yaw) * k, r: 1.55, top: 3, onBump: (_w, _x, _z, f) => { squash(m, f); onShake('house', s.x, m.position.y + 3, s.z, f); } });
    fx.addLight(s.x + Math.sin(s.yaw) * 1.8, m.position.y + 0.12, s.z + Math.cos(s.yaw) * 2.4, 2.6, 0xff9440, true, 0.55);
    return paint.add({ id: 'house' + i, mesh: m, model, parts: s.kind === 1 ? ['walls', 'roof', 'awning', 'door'] : ['walls', 'roof', 'door'], grey: s.grey, reach: 4.3 });
  });
  const squashed: { m: Mesh; t: number; f: number }[] = [];
  function squash(m: Mesh, f: number): void { for (const s of squashed) if (s.m === m) { s.t = 0; return; } squashed.push({ m, t: 0, f: Math.min(1, f / 7) }); }
  // The lighthouse waits, grey, across the water.
  const L = PLACES.lighthouse, lm = lighthouse(), lh = new Mesh(lm.geometry, bigMat), ly = ground.height(L.x, L.z) - 0.1; lh.receiveShadow = true; lh.position.set(L.x, ly, L.z); still.add(lh);
  ground.addCollider({ id: 'lighthouse', x: L.x, z: L.z, r: 2.1, top: 7, onBump: (_w, _x, _z, f) => { squash(lh, f * 0.5); onShake('house', L.x, ly + 5, L.z, f); } });
  const lightP = paint.add({ id: 'lighthouse', mesh: lh, model: lm, parts: ['band1', 'band3', 'band5', 'band2', 'band4', 'dome'], grey: true, reach: 4.4 });
  const beamMat = new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { uOn: { value: 0 }, uC: { value: new Color(0xffe2a0) } },
    vertexShader: 'varying float vY, vE; void main(){ vY = uv.y; vec3 n = normalize(normalMatrix * normal), v = normalize(-(modelViewMatrix * vec4(position, 1.0)).xyz); vE = abs(dot(n, v)); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float uOn; uniform vec3 uC; varying float vY, vE; void main(){ gl_FragColor = vec4(uC * uOn * vY * vY * vE * vE * 0.6, 1.0); }' });
  const beams = new Group(); for (const s of [0, Math.PI]) { const g = new ConeGeometry(1.7, 13, 24, 1, true); g.translate(0, -6.5, 0); g.rotateX(-Math.PI / 2 - 0.12); g.rotateY(s); const m = new Mesh(g, beamMat); m.renderOrder = 9; beams.add(m); } beams.position.set(L.x, ly + 6.65, L.z); beams.visible = false; scene.add(beams);
  fx.addLight(L.x, ly + 6.65, L.z, 3.1, 0xffcf70, false, 0.62); fx.addLight(L.x, ground.height(L.x, L.z + 3) + 0.14, L.z + 3, 3.6, 0xff9440, true, 0.55);
  shade.tube(0.9, 1.65, 6.2, 0, { at: [L.x, ly + 3.1, L.z], seg: 12 }).ball(1.15, 0, { at: [L.x, ly + 6.7, L.z], seg: 10, rings: 6 });
  const beam = { lit: true }; let on = 0;

  // The pier, a deck to drive on from the first minute.
  const pa = PLACES.pierLand, pe = PLACES.pierEnd, py = ground.land(pa.x, pa.z) + 0.05, pb = new Builder(); pier(pb, pa.x + 0.4, pe.x, pa.z, py); const pm = pb.mesh(toyMat, false); still.add(pm); shade.crate(pa.x + 0.4 - pe.x, 0.16, 2.9, { at: [(pa.x + 0.4 + pe.x) / 2, py - 0.08, pa.z] });
  ground.addDeck({ id: 'pier', ax: pa.x + 0.6, az: pa.z, bx: pe.x, bz: pe.z, ya: py, yb: py, half: 1.45, on: true });

  const decor = buildDecor(still, ground, paint, props, phys, fx, rng, onShake, squash, spots, shade), life = buildCritters(scene, ground, fx, rng, onShake); for (const b of decor.batches) scene.add(b.mesh);
  // Plants.
  const trees = [new Scatter(leafy(0x5fbb72, 0x7bcf80, 0x9ce08f), 26, leafMat, false), new Scatter(pine(), 26, leafMat, false), new Scatter(palm(), 12, leafMat, false)];
  const flowers = new Scatter(flower(), 170, leafMat, false), tufts = new Scatter(tuft(), 240, leafMat, false), bushes = new Scatter(bush(), 40, leafMat, false), rocks = new Scatter(rock(), 26, toyMat, false), lamps = new Scatter(lamp(), 12, toyMat, false);
  for (const [n, s] of Object.entries({ leafy: trees[0]!, pine: trees[1]!, palm: trees[2]!, flowers, tufts, bushes, rocks, lamps })) { s.mesh.name = n; scene.add(s.mesh); }
  const roomy = (x: number, z: number, r: number): boolean => { for (const k in PLACES) { const p = PLACES[k as keyof typeof PLACES]; if (Math.hypot(p.x - x, p.z - z) < r) return false; } return true; };
  const free = (x: number, z: number, r: number): boolean => { for (const c of ground.colliders) if (Math.hypot(c.x - x, c.z - z) < c.r + r) return false; return true; };
  const tree = (k: number, x: number, z: number, size: number): void => {
    const y = ground.height(x, z), s = trees[k]!, yaw = rng.range(0, 6.28), i = s.add(x, y - 0.05, z, yaw, size), tint = new Color().setHSL(rng.range(0.2, 0.34), 0.35, rng.range(0.86, 0.95)); s.setTint(i, tint.getHex()); plantShade(shade, (['leafy', 'pine', 'palm'] as const)[k]!, x, y - 0.05, z, yaw, size);
    ground.addCollider({ id: 'tree', x, z, r: 0.34 * size, top: 3, onBump: (_w, dx, dz, f) => { s.shake(i, dx, dz, Math.min(1.6, f / 3.5)); onShake(k === 2 ? 'palm' : k === 1 ? 'pine' : 'tree', x, y + 2.1 * size, z, f); } });
  };
  for (const [x, z, s] of [[-13, 0, 1], [-11.6, -7.6, 1.15], [-3.8, -8.6, 1.05], [9.8, -9.2, 1.1], [10.6, 1.9, 1], [-24.8, -0.6, 1.1], [-28.4, -3.4, 1], [5.4, 4.9, 0.95], [-17.4, 0.6, 0.9], [14.6, 1.8, 0.9], [38.6, -3.0, 0.9]] as const) tree(0, x, z, s * 1.08);
  for (const [x, z, s] of [[-25.4, -10.4, 1.1], [-26.8, -7.4, 0.95], [-23.6, -13.4, 1.15], [-19.4, -14.2, 1], [-16.4, -12.6, 1.1], [-15.2, -8.9, 0.9], [-1.8, -14.4, 1.1], [-0.2, -17.2, 0.95], [4.6, -17.6, 1.05], [7.4, -14.8, 1.15], [-7.4, -13.4, 1.05], [-10.4, -15.4, 1], [39.4, -7.6, 1], [33.0, -11.4, 1.05], [-28.6, -8.4, 0.85]] as const) tree(1, x, z, s);
  for (const [x, z, s] of [[-17.8, 6.9, 1.1], [-15.9, 7.7, 0.9], [4.6, 8.6, 1.05], [7.2, 8.1, 0.9], [-25.4, 5.9, 1], [30.6, -1.7, 1], [38.6, -10.6, 0.9]] as const) tree(2, x, z, s * 1.12);
  for (const [x, z] of [[-0.9, 3.4], [4.6, -0.2], [-10.2, 0.9], [-21.8, 4.9], [11.6, -3.7], [16.2, -1.9], [30, -5.9], [-31.2, 5.0], [-31.2, 1.0]] as const) { const y = ground.height(x, z); lamps.add(x, y, z); plantShade(shade, 'lamp', x, y, z, 0, 1); ground.addCollider({ id: 'lamp', x, z, r: 0.14, top: 2.4, onBump: (_w, dx, dz, f) => { lamps.shake(lamps.x.indexOf(x), dx, dz, f / 6); onShake('lamp', x, y + 2, z, f); } }); fx.addLight(x, y + 2.04, z, 1.3, 0xffb050, false, 0.7); fx.addLight(x, y + 0.12, z, 3.0, 0xff9440, true, 0.55); }
  for (let n = 0, k = 0; n < 900 && k < 20; n++) { const x = rng.range(-33, 41), z = rng.range(-20, 12), g = sampleBase(baseGrass, x, z); if (g > 0.75 && sampleBase(basePath, x, z) < 0.05 && free(x, z, 1) && roomy(x, z, 5)) { const yaw = rng.range(0, 6), size = rng.range(0.75, 1.15); bushes.add(x, ground.height(x, z) - 0.04, z, yaw, size); plantShade(shade, 'bush', x, ground.height(x, z) - 0.04, z, yaw, size); k++; const i = bushes.count - 1; ground.addCollider({ id: 'bush', x, z, r: 0.4, top: 0.8, onBump: (_w, dx, dz, f) => { bushes.shake(i, dx, dz, f / 3); onShake('bush', x, ground.height(x, z) + 0.7, z, f); } }); } }
  for (let n = 0, k = 0; n < 900 && k < 18; n++) { const x = rng.range(-38, 44), z = rng.range(-22, 16), h = ground.land(x, z), sand = x > SAND.x0 - 1 && x < SAND.x1 + 1 && z > SAND.z0 - 1; if (h > -0.5 && h < 0.75 && !sand && !(x < -28 && Math.abs(z - 3) < 3.2) && Math.abs(z + 4) > 3 && free(x, z, 1.2) && decor.parasols.every((o) => Math.hypot(o.mesh.position.x - x, o.mesh.position.z - z) > 3.2)) { const s = rng.range(0.6, 1.25); rocks.add(x, h, z, rng.range(0, 6), s); k++; ground.addCollider({ id: 'rock', x, z, r: 0.62 * s, top: 0.6 * s }); } }
  const petals = [0xff9fc4, 0xffb35e, 0xffe066, 0x9fd6ff, 0xc9a8ff, 0xffffff];
  // Meadows of flowers: some bloom, some are still asleep.
  for (const [mx, mz, r, n, awake] of [[-5, 0.4, 2.6, 16, 1], [3.6, 4.0, 2.4, 14, 1], [-14.8, -4.6, 3.2, 26, 0], [-20.8, -5.6, 2.6, 18, 0], [11, -6.4, 2.6, 20, 0], [-26, 1.4, 2.6, 16, 0], [2.4, -11.4, 3, 20, 0], [34.6, -3.2, 2.8, 20, 0], [14.2, -0.4, 2, 10, 0]] as const) {
    const cols = mx === -5 ? [0xff9fc4, 0xffe066] : mx === 3.6 ? [0xffb35e, 0xff9fc4] : [rng.pick(petals), rng.pick(petals)];
    for (let i = 0; i < n; i++) { const a = rng.range(0, 6.28), d = Math.sqrt(rng.next()) * r, x = mx + Math.cos(a) * d, z = mz + Math.sin(a) * d; if (sampleBase(baseGrass, x, z) < 0.7 || sampleBase(basePath, x, z) > 0.2 || !free(x, z, 0.25) || flowers.count >= 170) continue; flowers.add(x, ground.height(x, z) - 0.02, z, rng.range(0, 6), rng.range(0.9, 1.35), rng.pick(cols), awake === 1); }
  }
  for (let n = 0; n < 2400 && tufts.count < 240; n++) { const x = rng.range(-35, 43), z = rng.range(-21, 12); if (sampleBase(baseGrass, x, z) > 0.62 && sampleBase(basePath, x, z) < 0.1 && free(x, z, 0.1)) tufts.add(x, ground.height(x, z) - 0.02, z, rng.range(0, 6), rng.range(0.7, 1.25)); }

  still.add(shadeMesh(shade));
  // Boats on their moorings, real floating bodies.
  const boats = ([[-37.5, 6.4, 0.5, 0xff9a86, 0xffc94d, false], [-41.2, -0.4, -0.3, 0x8fd2f5, null, true], [12.6, 14.4, 2.2, 0xc0a5f5, 0xff9fc4, true]] as const).map(([x, z, yaw, hullC, sail, grey], i) => {
    const model = boat(hullC, sail), root = new Group(), m = new Mesh(model.geometry, toyMat); m.receiveShadow = true; m.position.y = -0.12; root.add(m); scene.add(root); props.stand(root, [0, sail === null ? 0.3 : 0.9, 0], [0.9, sail === null ? 0.5 : 1.4, 1.6]);
    const body = phys.add({ id: 'boat' + i, x, z, y: 0, r: 1.15, shape: 'float', mass: 14, sink: 0.42, moored: true }); body.yaw = yaw;
    return { body, root, paint: paint.add({ id: 'boat' + i, mesh: m, model, parts: sail === null ? ['hull', 'rim'] : ['hull', 'sail', 'rim'], grey, reach: 3.8 }) };
  });
  return {
    batches: [...trees, flowers, tufts, bushes, rocks, lamps, ...decor.batches], decor, trees, flowers, tufts, bushes, rocks, lamps, houses, lighthouse: lightP, boats, beam,
    /** The place answers a hello: petals, leaves, crabs, a fish. */
    greet(x: number, z: number) { life.greet(x, z); let n = 0; flowers.each(x, z, 5.5, (i) => { flowers.shake(i, flowers.x[i]! - x, flowers.z[i]! - z, 0.5); if (flowers.awake[i] && n++ < 5) onShake('flower', flowers.x[i]!, flowers.y[i]! + 0.8, flowers.z[i]!, 1); }); bushes.each(x, z, 5, (i) => bushes.shake(i, bushes.x[i]! - x, bushes.z[i]! - z, 0.35)); for (const s of trees) s.each(x, z, 6, (i) => s.shake(i, s.x[i]! - x, s.z[i]! - z, 0.12)); },
    update(dt, t, night) {
      for (const s of trees) s.update(dt); flowers.update(dt); bushes.update(dt); lamps.update(dt); tufts.update(dt); rocks.update(dt); decor.update(dt); life.update(dt, t);
      for (let i = squashed.length - 1; i >= 0; i--) { const s = squashed[i]!; s.t += dt; const k = Math.sin(s.t * 16) * Math.exp(-s.t * 5) * 0.06 * s.f; s.m.scale.set(1 + k, 1 - k, 1 + k); if (s.t > 1.2) { s.m.scale.set(1, 1, 1); squashed.splice(i, 1); } }
      for (const b of boats) { const o = b.body; b.root.position.set(o.x, o.y, o.z); b.root.quaternion.set(o.qx, o.qy, o.qz, o.qw); }
      const goal = beam.lit && lightP.awake ? night : 0; on += (goal - on) * Math.min(1, dt * 1.5); beams.visible = on > 0.02; beamMat.uniforms.uOn!.value = on; beams.rotation.y = t * 0.35;
    },
  };
}

/** The loose toys lying about at the start. */
export function buildProps(props: Props): void {
  const wedge = [0xff8a7a, 0xfff6e4, 0xffc94d, 0xfff6e4, 0x7cc8ee, 0xfff6e4], bb = new Builder();
  wedge.forEach((c, i) => bb.add(new SphereGeometry(0.62, 3, 10, (i / 6) * Math.PI * 2, Math.PI / 3), c)); bb.ball(0.13, 0xffffff, { at: [0, 0.56, 0], scale: [1, 0.6, 1], seg: 8 }).ball(0.13, 0xffffff, { at: [0, -0.56, 0], scale: [1, 0.6, 1], seg: 8 });
  props.define('beachball', bb.build(), { r: 0.62, shape: 'ball', mass: 0.8, bounce: 0.62, sink: 0.2 }, 8);
  const br = new Builder(); br.lathe([[0, -0.62], [0.4, -0.62], [0.47, -0.56], [0.54, 0], [0.47, 0.56], [0.4, 0.62], [0, 0.62]], 0xe3a873, { rot: [0, 0, Math.PI / 2], seg: 14 }); for (const x of [-0.36, 0.36]) br.tube(0.535, 0.535, 0.11, 0x9d93b8, { at: [x, 0, 0], rot: [0, 0, Math.PI / 2], seg: 16 }); br.ball(0.1, 0xfff6e4, { at: [0, 0.51, 0], scale: [1, 0.4, 1], seg: 8 });
  props.define('barrel', br.build(), { r: 0.54, shape: 'barrel', mass: 1.6, bounce: 0.25, sink: 0.45 }, 8);
  const d = new Builder(); d.ball(0.42, 0xffd95e, { at: [0, 0.02, 0], scale: [0.92, 0.78, 1.15], seg: 9 }).ball(0.29, 0xffd95e, { at: [0, 0.44, 0.24], seg: 9 }).ball(0.14, 0xff9d57, { at: [0, 0.39, 0.52], scale: [1.15, 0.5, 1], seg: 6 }).ball(0.2, 0xffcb3d, { at: [0.36, 0.08, -0.04], scale: [0.45, 0.7, 1.2], seg: 6 }).ball(0.2, 0xffcb3d, { at: [-0.36, 0.08, -0.04], scale: [0.45, 0.7, 1.2], seg: 6 }).ball(0.15, 0xffd95e, { at: [0, 0.16, -0.5], rot: [0.6, 0, 0], scale: [0.9, 0.7, 1.2], seg: 6 }).ball(0.07, 0x4a4060, { at: [-0.17, 0.5, 0.45], rot: [0, -0.6, 0], scale: [0.82, 1.08, 0.42], seg: 8, rings: 5 }).ball(0.022, 0xffffff, { at: [-0.150, 0.528, 0.478], seg: 5, rings: 3 }).ball(0.07, 0x4a4060, { at: [0.17, 0.5, 0.45], rot: [0, 0.6, 0], scale: [0.82, 1.08, 0.42], seg: 8, rings: 5 }).ball(0.022, 0xffffff, { at: [0.190, 0.528, 0.478], seg: 5, rings: 3 });
  props.define('duck', d.build(), { r: 0.42, shape: 'float', mass: 0.7, bounce: 0.3, sink: 0.42 }, 10);
  const w = new Builder(); w.ball(0.44, 0xfff6e4, { at: [0, -0.1, 0], scale: [1, 0.86, 1], seg: 10 }).lathe([[0.42, 0], [0.36, 0.28], [0.24, 0.56], [0.13, 0.78], [0, 0.84]], 0xffffff, { at: [0, 0.02, 0], seg: 10 }).ring(0.36, 0.06, 0xfff6e4, { at: [0, 0.3, 0], rot: [Math.PI / 2, 0, 0], seg: 10 }).ball(0.075, 0x4a4060, { at: [-0.13, 0.46, 0.27], rot: [0, 0, 0], scale: [0.82, 1.08, 0.42], seg: 8, rings: 5 }).ball(0.024, 0xffffff, { at: [-0.109, 0.490, 0.300], seg: 5, rings: 3 }).ball(0.075, 0x4a4060, { at: [0.13, 0.46, 0.27], rot: [0, 0, 0], scale: [0.82, 1.08, 0.42], seg: 8, rings: 5 }).ball(0.024, 0xffffff, { at: [0.151, 0.490, 0.300], seg: 5, rings: 3 });
  props.define('wobbler', w.build(), { r: 0.44, shape: 'wobble', mass: 1.2, bounce: 0.2, sink: 0.5 }, 12);
  [[-9.4, 9.4], [-2, 8.4], [1.6, 12.4]].forEach((p, i) => props.spawn('beachball', { id: 'ball' + i, x: p[0]!, z: p[1]! }));
  [[-15.2, 9.6], [-13.8, 10.6], [-29.2, 6.0], [32.4, -1.4]].forEach((p, i) => { props.spawn('barrel', { id: 'barrel' + i, x: p[0]!, z: p[1]! }).yaw = i * 0.9; });
  [[-10.4, 19.5], [-8.6, 20.6], [-11.8, 21.3], [2.6, 18.6], [-36, 9]].forEach((p, i) => { props.spawn('duck', { id: 'duck' + i, x: p[0]!, z: p[1]!, y: 0, scale: i === 0 ? 1.35 : 1 }).yaw = i * 1.3; });
  const tints = [0xff9fc4, 0xffc94d, 0x8fdcb4, 0x8fd2f5, 0xc0a5f5, 0xffa98f]; [[2.6, 9.2], [3.4, 10.0], [1.8, 10.0], [2.6, 10.8], [-12.4, 4.7], [14.0, -5.6]].forEach((p, i) => props.spawn('wobbler', { id: 'wobbler' + i, x: p[0]!, z: p[1]!, tint: tints[i]! }));
}

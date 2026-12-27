/** Everything that stands at the seaside from the start. Built once per visit, from the seed. */
import { fixed } from '../../render/bake.ts';
import { AdditiveBlending, Color, ConeGeometry, DoubleSide, Group, Mesh, ShaderMaterial } from 'three';
import { Builder, bigMat, toyMat } from '../../render/toy.ts';
import { PAL } from '../../render/palette.ts';
import { hall } from '../../world/buildings.ts';
import { Kit, type Scenery } from '../../world/kit.ts';
import { lighthouse as lighthouseModel, pier } from '../../world/models.ts';
import type { Paintable } from '../../world/paintable.ts';
import type { BuildSite } from '../types.ts';
import { buildCritters } from './critters.ts';
import { buildDecor, type Decor } from './decor.ts';
import { PLACES } from './land.ts';

export interface SeasideScenery extends Scenery {
  lighthouse: Paintable;
  /** The lighthouse lamp goes on by itself at dusk when `lit` and awake. */
  beam: { lit: boolean; /** Seconds for which it turns by day as well: somebody has lit it. */ show: number };
  /** The windmill on the hill (its sails turn once it is awake) and the two parasols. */
  decor: Decor;
}

/** The houses round the square: one awake, two still grey. */
const HOUSES = [
  { x: -1.6, z: -2.9, yaw: 0.12, wall: 0xffe3c2, roof: 0xff8d7c, door: 0x7cc8ee, kind: 0, grey: false },
  { x: 6.4, z: -4.6, yaw: -0.16, wall: 0xd9efe0, roof: 0xffb95e, door: 0xff9fc4, kind: 1, grey: true },
  { x: -8.2, z: -4.0, yaw: 0.2, wall: 0xe6dcfa, roof: 0x7cc3ea, door: 0xffc94d, kind: 0, grey: true },
];
const ROUND_TREES = [[-11.6, -7.6, 1.15], [-3.8, -8.6, 1.05], [9.8, -9.2, 1.1], [-28.4, -3.4, 1], [5.4, 4.9, 0.95], [-17.4, 0.6, 0.9], [14.6, 1.8, 0.9], [38.6, -3.0, 0.9]];
const PINES = [[-25.4, -10.4, 1.1], [-26.8, -7.4, 0.95], [-19.4, -14.2, 1], [-16.4, -12.6, 1.1], [-15.2, -8.9, 0.9], [-1.8, -14.4, 1.1], [-0.2, -17.2, 0.95], [4.6, -17.6, 1.05], [-7.4, -13.4, 1.05], [-10.4, -15.4, 1], [39.4, -7.6, 1], [33.0, -11.4, 1.05], [-28.6, -8.4, 0.85]];
const PALMS = [[-17.8, 6.9, 1.1], [-15.9, 7.7, 0.9], [4.6, 8.6, 1.05], [7.2, 8.1, 0.9], [-29.6, 8.4, 1], [30.6, -1.7, 1], [38.6, -10.6, 0.9]];
const LAMPS = [[-20.6, 6.9], [11, -3.9], [16.2, -1.6], [30, -6.2], [-31.2, 5.2]];
/** x, z, radius, how many, 1 when they bloom already. */
const MEADOWS = [[-5, 0, 2, 7, 1], [3.6, 4.4, 2, 7, 1], [-16.6, -1.6, 2.2, 12, 0], [-20.8, -5.6, 2.6, 15, 0], [11, -6.4, 2.6, 15, 0], [-26, 1.4, 2.6, 16, 0], [2.4, -11.4, 3, 20, 0], [34.6, -3.2, 2.8, 20, 0], [14.2, -0.4, 2, 10, 0]];

export function buildSeaside(is: BuildSite): SeasideScenery {
  const kit = new Kit(is), { still, shade, rng } = kit, { scene, ground, paint, props, physics, fx } = is;
  HOUSES.forEach((h, i) => kit.house('house' + i, h));

  const G = PLACES.garage, shed = kit.building('garage', hall(0xcfe8fb, 0xffc94d, PAL.coral), { x: G.x, z: G.z });
  is.bench.at(is.door({ id: 'garage', ...shed.front, icon: 'hammer', color: PAL.coral }), ['boat-yard', 'jeweller']);

  // The lighthouse waits, grey, across the water.
  const L = PLACES.lighthouse, lm = lighthouseModel(), lh = new Mesh(lm.geometry, bigMat), ly = ground.height(L.x, L.z) - 0.1;
  lh.receiveShadow = true;
  lh.position.set(L.x, ly, L.z);
  still.add(lh);
  ground.addCollider({ id: 'lighthouse', x: L.x, z: L.z, r: 2.1, top: 7, onBump: (_w, _x, _z, f) => { kit.squash(lh, f * 0.5); kit.shake('house', L.x, ly + 5, L.z, f); } });
  const lighthouse = paint.add({ id: 'lighthouse', mesh: lh, model: lm, parts: ['band1', 'band3', 'band5', 'band2', 'band4', 'dome'], grey: true, reach: 4.4 });
  const beamMat = new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { uOn: { value: 0 }, uC: { value: new Color(0xffe2a0) } },
    vertexShader: 'varying float vY, vE; void main(){ vY = uv.y; vec3 n = normalize(normalMatrix * normal), v = normalize(-(modelViewMatrix * vec4(position, 1.0)).xyz); vE = abs(dot(n, v)); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float uOn; uniform vec3 uC; varying float vY, vE; void main(){ gl_FragColor = vec4(uC * uOn * vY * vY * vE * vE * 0.6, 1.0); }' });
  const beams = new Group(); for (const s of [0, Math.PI]) { const g = new ConeGeometry(1.7, 13, 24, 1, true); g.translate(0, -6.5, 0); g.rotateX(-Math.PI / 2 - 0.12); g.rotateY(s); const m = new Mesh(g, beamMat); m.renderOrder = 9; beams.add(m); } beams.position.set(L.x, ly + 6.65, L.z); beams.visible = false; scene.add(beams);
  fx.addLight(L.x, ly + 6.65, L.z, 3.1, 0xffcf70, false, 0.62);
  fx.addLight(L.x, ground.height(L.x, L.z + 3) + 0.14, L.z + 3, 3.6, 0xff9440, true, 0.55);
  shade.tube(0.9, 1.65, 6.2, 0, { at: [L.x, ly + 3.1, L.z], seg: 12 }).ball(1.15, 0, { at: [L.x, ly + 6.7, L.z], seg: 10, rings: 6 });
  const beam = { lit: true, show: 0 };
  let on = 0;

  // The pier, a deck to drive on from the first minute.
  const pa = PLACES.pierLand, pe = PLACES.pierEnd, py = ground.land(pa.x, pa.z) + 0.05, pb = new Builder();
  pier(pb, pa.x + 0.4, pe.x, pa.z, py);
  still.add(fixed(pb.mesh(toyMat, false)));
  shade.crate(pa.x + 0.4 - pe.x, 0.16, 2.9, { at: [(pa.x + 0.4 + pe.x) / 2, py - 0.08, pa.z] });
  ground.addDeck({ id: 'pier', ax: pa.x + 0.6, az: pa.z, bx: pe.x, bz: pe.z, ya: py, yb: py, half: 1.45, step: 1.5, on: true });

  const decor = buildDecor(still, ground, paint, props, physics, fx, rng, kit.shake, kit.squash, HOUSES, shade);
  const life = buildCritters(scene, ground, fx, rng, kit.shake);
  for (const b of decor.batches) scene.add(b.mesh);

  for (const [x, z, s] of ROUND_TREES) kit.tree(0, x, z, s * 1.08);
  for (const [x, z, s] of PINES) kit.tree(1, x, z, s);
  for (const [x, z, s] of PALMS) kit.tree(2, x, z, s * 1.12);
  for (const [x, z] of LAMPS) kit.lamp(x, z);
  // The arch and what is built later keep their room.
  kit.reserve([2.15, -7.4, 3.4], [8, -13, 4.6], [11, 4.6, 3], [-7.2, 5.6, 4]);
  const byParasol = (x: number, z: number): boolean => decor.parasols.some((o) => Math.hypot(o.mesh.position.x - x, o.mesh.position.z - z) <= 3.2);
  kit.scatterRocks(9, -38, -22, 44, 16, (x, z) => !(x < -28 && Math.abs(z - 3) < 3.2) && Math.abs(z + 4) > 3 && !(x > 9 && x < 23 && z > 2) && !byParasol(x, z));
  for (const [x, z, r, n, awake] of MEADOWS) kit.meadow(x, z, r, n, awake === 1, x === -5 ? [0xff9fc4, 0xffe066] : x === 3.6 ? [0xffb35e, 0xff9fc4] : null);
  kit.scatterTufts(-35, -21, 43, 12);

  kit.boat('boat0', -37.5, 6.4, 0.5, 0xff9a86, 0xffc94d);
  kit.boat('boat1', -41.2, -0.4, -0.3, 0x8fd2f5, null, true);
  kit.boat('boat2', 12.6, 14.4, 2.2, 0xc0a5f5, 0xff9fc4, true);
  putOutToys(props);

  const base = kit.finish({
    batches: decor.batches,
    greet: (x, z) => { life.greet(x, z); },
    update: (dt, t, night) => {
      decor.update(dt);
      life.update(dt, t);
      if (beam.show > 0) beam.show -= dt;
      const goal = beam.lit && lighthouse.awake ? Math.max(night, beam.show > 0 ? 1 : 0) : 0;
      on += (goal - on) * Math.min(1, dt * 1.5);
      beams.visible = on > 0.02;
      beamMat.uniforms.uOn!.value = on;
      beams.rotation.y = t * 0.35;
    },
  });
  return { ...base, lighthouse, beam, decor };
}

/** The loose toys lying about at the start. */
function putOutToys(props: BuildSite['props']): void {
  [[-9.4, 9.4], [-5, 9.4], [1.6, 12.4]].forEach((p, i) => props.spawn('beachball', { id: 'ball' + i, x: p[0]!, z: p[1]! }));
  [[-15.2, 9.6], [32.4, -1.4]].forEach((p, i) => { props.spawn('barrel', { id: 'barrel' + i, x: p[0]!, z: p[1]! }).yaw = i * 0.9; });
  [[-10.4, 19.5], [-8.6, 20.6], [-11.8, 21.3]].forEach((p, i) => { props.spawn('duck', { id: 'duck' + i, x: p[0]!, z: p[1]!, y: 0, scale: i === 0 ? 1.35 : 1 }).yaw = i * 1.3; });
  const tints = [0xff9fc4, 0xffc94d, 0x8fdcb4, 0x8fd2f5, 0xc0a5f5, 0xffa98f]; [[2.6, 9.2], [3.4, 10.0], [1.8, 10.0], [2.6, 10.8]].forEach((p, i) => props.spawn('wobbler', { id: 'wobbler' + i, x: p[0]!, z: p[1]!, tint: tints[i]! }));
}

/**
 * Ice lanterns: at the stall by the spring one gets a lantern full of pool water, in whatever colour
 * the pool has been mixed to. Carry up to three, set them down anywhere, pick them up again. They
 * stay where they are put, and glow in their own colour once it gets dark.
 */
import { Color, Object3D } from 'three';
import { WHO, type Who } from '../../core/types.ts';
import type { InstallToy } from '../../island.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, instances, toyMat } from '../../render/toy.ts';
import { aboard, ink, inView } from '../../toys/build/shared.ts';
import { stall } from '../../world/buildings.ts';
import { raiseBuilding } from '../../world/late.ts';
import { addIcon } from '../../ui/icons.ts';
import { SOFT, hubOf, numbers, whole } from './hub.ts';

addIcon('icelamp', '<circle cx="32" cy="34" r="27" fill="#fff0b8"/><path d="M18 20h28l5 32H13z" fill="#bfe6fb"/><path d="M24 26h16l3 20H21z" fill="#e9f8ff"/><path d="M32 26c7 8 7 18 0 18s-7-10 0-18z" fill="#ff9f5a"/><path d="M22 18c0-14 20-14 20 0" stroke="#c4925f" stroke-width="4" fill="none"/>');

export const LAMPS = { x: 20.4, z: -9 } as const;
const MANY = 12, HOLD = 3;
interface Lamp { x: number; z: number; y: number; hex: number; pop: number }
export interface Lanterns {
  readonly list: readonly Lamp[];
  carried: Record<Who, number[]>;
  /** Set down by the children, since the isle was opened. */
  set: number;
  readonly open: boolean;
  found(): Object3D[];
  take(w: Who): void;
  putDown(w: Who): void;
  setAt(x: number, z: number, hex: number): void;
}

export const installLanterns: InstallToy = (is) => {
  const hub = hubOf(is), list: Lamp[] = [], b = new Builder(), o = new Object3D(), c = new Color(), spot = { x: 0, z: 0 };
  // A bucket of ice, frozen round a small flame.
  b.lathe([[0, 0], [0.3, 0], [0.36, 0.08], [0.42, 0.62], [0.36, 0.7], [0, 0.66]], 0xffffff, { seg: 12, pat: 'paper', color2: 0xffffff }).ring(0.38, 0.055, 0xffffff, { at: [0, 0.68, 0], rot: [Math.PI / 2, 0, 0], seg: 12 }).ring(0.32, 0.03, PAL.wood, { at: [0, 0.68, 0], arc: Math.PI, seg: 8, pat: 'fixed' }).cone(0.09, 0.22, 0xfff0b0, { at: [0, 0.8, 0], pat: 'glow', color2: 0xffd070, seg: 6 });
  const mesh = instances(b.build(), MANY + HOLD * 2, toyMat, false), lights: number[] = [];
  mesh.name = 'lamps';
  is.scene.add(mesh);
  let open = false;
  const save = (): void => { is.save.set('lamps', list.map((l) => [+l.x.toFixed(2), +l.z.toFixed(2), l.hex])); };
  const add = (x: number, z: number, hex: number, pop = 0): void => {
    if (list.length >= MANY) list.shift();
    list.push({ x, z, y: is.ground.height(x, z), hex, pop });
    while (lights.length < list.length) lights.push(is.fx.addLight(0, -20, 0, 0.01, 0xffffff, true, 0.8));
  };
  const api: Lanterns = {
    list, carried: { truck: [], unicorn: [] }, set: 0,
    get open() { return open; },
    found() {
      if (open) return [];
      open = true;
      const s = raiseBuilding(is, 'lampstall', stall(0xffe9c9, 0x8fc7ee, 'cup'), LAMPS.x, LAMPS.z, -0.35);
      const act = { icon: 'icelamp', can: (w: Who) => !aboard[w] && api.carried[w].length < HOLD, run: (w: Who) => api.take(w) };
      is.interact.add({ id: 'lampstall', x: LAMPS.x, y: is.ground.height(LAMPS.x, LAMPS.z) + 1.4, z: LAMPS.z, size: 1.7, reach: 4.2, rank: 1.22, acts: { truck: act, unicorn: act } });
      return [s.mesh];
    },
    take(w) {
      const h = is.heroes[w], pool = hub.spring?.hex ?? 0x8fe3de;
      // The first is always the colour of the pool; colour on wheels and hooves counts for more.
      api.carried[w].push(ink[w].left > 0 ? ink[w].hex : api.carried[w].length ? SOFT[(api.set + api.carried[w].length) % 6]! : pool);
      h.face(LAMPS.x, LAMPS.z, 1);
      h.jolt(0, 0, 1.6);
      is.sound.play('lantern', { x: h.pos.x, z: h.pos.z });
      is.fx.burst('star', h.pos.x, h.pos.y + 2.6, h.pos.z, { n: 6, color: pool, size: 0.2, out: 1.2, up: 1.8, fall: 0.2, life: 0.8 });
    },
    putDown(w) {
      const h = is.heroes[w], hex = api.carried[w].pop();
      if (hex === undefined) return;
      const x = h.pos.x + h.fx * 1.9, z = h.pos.z + h.fz * 1.9;
      const free = (px: number, pz: number): boolean => is.ground.land(px, pz) > 0.3 && !list.some((l) => Math.hypot(l.x - px, l.z - pz) < 0.9);
      if (is.ground.open(x, z, h.pos.y, 0.5) && free(x, z)) { spot.x = x; spot.z = z; } else is.ground.nearestOpen(x, z, 0.6, spot);
      h.jolt(1.4);
      api.setAt(spot.x, spot.z, hex);
      api.set++;
    },
    setAt(x, z, hex) {
      add(x, z, hex, 1);
      is.sound.play('lantern', { x, z });
      is.fx.burst('star', x, is.ground.height(x, z) + 0.9, z, { n: 8, color: [hex, 0xffffff], size: 0.18, out: 1.4, up: 1.6, fall: 0.2, life: 0.9 });
      save();
    },
  };
  hub.lanterns = api;
  const kept: unknown = is.save.get('lamps', null);
  if (Array.isArray(kept)) for (const v of (kept as unknown[]).slice(0, MANY)) { const n = numbers(v, 3); if (n && is.ground.land(n[0]!, n[1]!) > 0) add(n[0]!, n[1]!, whole(n[2], 0, 0xffffff)); }

  for (const w of WHO) is.interact.addVerb({ id: 'setlamp', who: w, rank: 1.17, icon: 'icelamp', can: () => !aboard[w] && !is.heroes[w].air && api.carried[w].length > 0, run: () => api.putDown(w) });
  let n = 0;
  const put = (x: number, y: number, z: number, k: number, hex: number, yaw: number): void => {
    o.position.set(x, y, z);
    o.rotation.y = yaw;
    o.scale.setScalar(k);
    o.updateMatrix();
    mesh.setMatrixAt(n, o.matrix);
    mesh.setColorAt(n++, c.set(hex));
  };
  return {
    id: 'lanterns',
    update(dt) { for (let i = 0; i < list.length; i++) { const l = list[i]!; if (l.pop > 0) l.pop = Math.max(0, l.pop - dt * 2); } },
    draw() {
      n = 0;
      for (let i = 0; i < list.length; i++) {
        const l = list[i]!, k = 1 - l.pop;
        is.fx.light(lights[i]!, l.x, l.y + 0.1, l.z, 2.3 * k + 0.01, l.hex, true, 0.85);
        if (inView(is, l.x, l.z, 1)) put(l.x, l.y, l.z, 0.2 + 1.1 * Math.sin(Math.min(1, k * 1.25) * 2) * (k < 1 ? 1.1 : 1), l.hex, i);
      }
      for (let k = 0; k < 2; k++) {
        const w = WHO[k]!, h = is.heroes[w], mine = api.carried[w];
        for (let i = 0; i < mine.length; i++) {
          // On the rack of the truck, or in a row on her back.
          const back = (w === 'truck' ? -0.35 : 0.15) - i * 0.5;
          put(h.pos.x + h.fx * back, h.pos.y + (w === 'truck' ? 1.25 : 2), h.pos.z + h.fz * back, 0.72, mine[i]!, h.heading);
        }
      }
      mesh.count = n;
      mesh.visible = n > 0;
      if (n) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true; }
    },
    state: () => ({ open, lamps: list.length, set: api.set, carried: { truck: api.carried.truck.length, unicorn: api.carried.unicorn.length } }),
  };
};

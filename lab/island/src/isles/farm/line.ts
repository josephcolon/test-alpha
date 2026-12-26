/**
 * The wool house and its line. Every ball of yarn that is handed over is knitted, with a clack of
 * needles, into a flag of its own colour, and hangs in the wind between two poles. Seven of them,
 * then the oldest makes room and becomes a loose ball of yarn again.
 */
import { Color, Object3D, type InstancedMesh } from 'three';
import type { InstallToy, Island } from '../../island.ts';
import { PAL } from '../../render/palette.ts';
import { Builder, instances, toyMat } from '../../render/toy.ts';
import { inView } from '../../toys/build/shared.ts';
import { addIcon } from '../../ui/icons.ts';
import { farmOf } from './hub.ts';
import { PLACES } from './land.ts';

addIcon('flags', '<path d="M3 14c16 12 42 12 58 0" stroke="#c4925f" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M8 18l14 5-9 17z" fill="#ff8a7a"/><path d="M25 24h14l-7 19z" fill="#ffc94d"/><path d="M43 23l13-5-4 21z" fill="#7cc8ee"/>');

const MAX = 7, WIDE = 7.2, o = new Object3D(), c = new Color();

function flag(): Builder {
  const b = new Builder();
  // A knitted pennant: rows of soft stitches that get shorter, foot of the model on the rope.
  for (let r = 0; r < 5; r++) for (let i = 0; i < 5 - r; i++) b.ball(0.125, r % 2 ? 0xf1e9e4 : 0xffffff, { at: [(i - (4 - r) / 2) * 0.2, -0.14 - r * 0.19, 0], scale: [1, 0.95, 0.5], seg: 6, rings: 4 });
  return b.ball(0.08, PAL.wood, { at: [-0.4, 0.02, 0], scale: [0.6, 1.6, 0.8], seg: 5, pat: 'fixed' }).ball(0.08, PAL.wood, { at: [0.4, 0.02, 0], scale: [0.6, 1.6, 0.8], seg: 5, pat: 'fixed' });
}
export function poles(): Builder {
  const b = new Builder();
  for (const s of [-1, 1]) b.pill(0.12, 2.9, PAL.cream, { at: [(s * WIDE) / 2, 1.4, 0], seg: 8 }).ball(0.2, s < 0 ? PAL.coral : PAL.sky, { at: [(s * WIDE) / 2, 3, 0], seg: 9 });
  for (let i = 0; i < 12; i++) { const a = i / 12, k = (a + 1 / 24) * 2 - 1, y = 2.72 - (1 - k * k) * 0.55; b.pill(0.035, WIDE / 12, PAL.woodDark, { at: [(k * WIDE) / 2, y, 0], rot: [0, 0, Math.PI / 2 + k * 0.32], seg: 4 }); }
  return b;
}

export class Line {
  readonly hung: number[] = [];
  private readonly mesh: InstancedMesh; private readonly is: Island;
  readonly x: number; readonly z: number; private pop = 0;

  constructor(is: Island) {
    this.is = is;
    this.x = PLACES.wool.x - 1.4;
    this.z = PLACES.wool.z + 4.4;
    this.mesh = instances(flag().build(), MAX, toyMat, false);
    this.mesh.count = 0;
    is.scene.add(this.mesh);
    const y = is.ground.height(this.x, this.z);
    farmOf(is).takers.push({
      id: 'line', x: this.x, z: this.z, reach: 4.2, icon: 'flags', wants: (g) => g.kind === 'yarn',
      mouth: (p) => { p.x = this.x; p.y = y + 2.2; p.z = this.z; },
      take: (g, w) => {
        const hex = farmOf(is).goods.colour(g);
        farmOf(is).goods.gone(g);
        for (let i = 0; i < 4; i++) is.tasks.after(i * 0.13, () => is.sound.play('tap', { x: this.x, z: this.z, pitch: 1.3 + (i % 2) * 0.2 }));
        is.fx.burst('dot', this.x, y + 2.2, this.z, { n: 10, color: hex, size: 0.26, out: 1.8, up: 1, fall: 0.1, life: 0.9 });
        is.tasks.after(0.55, () => {
          if (this.hung.length >= MAX) { const old = this.hung.shift()!, back = farmOf(is).goods.make('yarn', this.x - 3, this.z + 1, old, y + 2); if (back) farmOf(is).goods.free(back, -1, 2, 1.5); }
          this.hung.push(hex);
          this.pop = 1;
          is.sound.play('chime', { x: this.x, z: this.z, pitch: 0.9 + this.hung.length * 0.06, gain: 0.6 });
          is.save.set('line', this.hung);
          is.events.emit('farm', { what: 'hung', kind: 'yarn', who: w, hex, x: this.x, z: this.z });
        });
      },
    });
    const kept = is.save.get<unknown>('line', null);
    if (Array.isArray(kept)) for (const h of kept.slice(0, MAX)) if (Number.isInteger(h)) this.hung.push((h as number) & 0xffffff);
  }
  /** How many different colours hang there. */
  get colours(): number { return new Set(this.hung).size; }

  draw(): void {
    const { is } = this, n = this.hung.length;
    this.pop = Math.max(0, this.pop - 0.025);
    this.mesh.visible = n > 0 && inView(is, this.x, this.z, 5);
    if (!this.mesh.visible) return;
    const y = is.ground.height(this.x, this.z), gust = 1 + farmOf(is).mills.spin;
    for (let i = 0; i < n; i++) {
      const k = ((i + 0.5) / MAX) * 2 - 1, big = i === n - 1 ? 1 + Math.sin(this.pop * 9) * this.pop * 0.3 : 1;
      o.position.set(this.x + (k * WIDE) / 2, y + 2.7 - (1 - k * k) * 0.55, this.z);
      o.rotation.set(Math.sin(is.time * 1.8 + i * 0.8) * 0.13 * gust, 0, k * 0.2);
      o.scale.setScalar(big);
      o.updateMatrix();
      this.mesh.setMatrixAt(i, o.matrix);
      this.mesh.setColorAt(i, c.setHex(this.hung[i]!));
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
}

/** The parts that come with the stages are moved and drawn from here. */
export const installLate: InstallToy = (is) => {
  const f = farmOf(is);
  return {
    id: 'late',
    update: (dt) => { f.orchard?.update(dt); f.table?.update(dt); },
    draw: () => { f.line?.draw(); f.orchard?.draw(); f.table?.draw(); },
    state: () => ({ line: f.line?.hung ?? null, orchard: f.orchard?.state() ?? null, table: f.table?.state() ?? null }),
  };
};

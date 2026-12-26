/**
 * The truck's own name: its letters lie about, and each knows its place on the board. When the name is
 * whole, a small plate with it rides on the truck, on every isle and from then on.
 */
import { BoxGeometry, CanvasTexture, Mesh, MeshStandardMaterial, SRGBColorSpace } from 'three';
import type { Island } from '../island.ts';
import { thanks, type Ask } from '../life/asks.ts';
import type { Friend } from '../life/friends.ts';
import { PAL } from '../render/palette.ts';
import { Builder } from '../render/toy.ts';
import { Job, clearing } from './job.ts';

const SLOT = 'plate';
/** So many different letters find room on one sheet, each once as a tile and once as its place. */
const MOST = 8;
const BACKS = ['#ffd9d2', '#d9eefc', '#fff0bd', '#dcf5df'];

export function namePlate(is: Island, f: Friend): Ask | null {
  const name = is.learn.name('truck').replace(/[^\p{L}]/gu, '').slice(0, MOST), n = name.length;
  if (n < 2) return null;
  const at = clearing(is, f.x, f.z, 1, { near: 4, far: 15, r: 0.6 + n * 0.42 })[0], spots = at && clearing(is, at.x, at.z + 2, n, { near: 4, far: 15, gap: 1.9, keep: [at] });
  if (!at || !spots || spots.length < n) return null;
  const step = 0.92, b = new Builder(), wide = n * step + 0.3;
  for (const s of [-1, 1]) b.tube(0.1, 0.12, 1.2, PAL.woodDark, { at: [s * (wide / 2 - 0.3), 0.6, -0.1], seg: 7 });
  b.box(wide, 1.3, 0.2, 0.1, PAL.sun, { at: [0, 1.45, -0.1] });
  const own = [...new Set(name)], tile = { kind: 'box', w: 0.8, h: 0.92, d: 0.26 } as const, pad = { kind: 'box', w: 0.82, h: 0.94, d: 0.05 } as const, letters = name.split('');
  // Never in the order of the word.
  const mixed = letters.map((l, i) => ({ l, k: (i * 3 + 1) % n + i * 0.01 })).sort((p, q) => p.k - q.k).map((v) => v.l);
  const job = new Job(is, 'truck', at, b, mixed.map((l, i) => ({ form: tile, cell: own.indexOf(l), at: spots[i]!, low: 0.46, height: 0.5, tag: l })), letters.map((l) => ({ form: pad, cell: MOST + own.indexOf(l) })));
  own.forEach((l, i) => {
    job.pieces.labels.set(i, { kind: 'text', text: l, back: BACKS[i % BACKS.length]! });
    job.pieces.labels.set(MOST + i, { kind: 'text', text: l, back: '#d9ccb4' });
  });
  const y = is.ground.height(at.x, at.z), x = (i: number): number => at.x + (i - (n - 1) / 2) * step, open = letters.map((_l, i) => i);
  job.signs.forEach((s, i) => s.put(x(i), y + 1.45, at.z + 0.01));
  let home = 0;
  job.post({
    x: at.x, z: at.z,
    fits: () => true,
    place: (c, o) => {
      const i = open.splice(open.findIndex((k) => letters[k] === c.tag), 1)[0]!;
      o.x = x(i); o.y = y + 1.45; o.z = at.z + 0.12; o.yaw = 0; o.tilt = 0; o.size = 1;
    },
    got: () => {
      is.sound.play('boop', { x: at.x, z: at.z, pitch: 0.9 + home * 0.13 });
      if (++home < n) return;
      job.finish();
      const tiles = job.cargo.map((c) => c.piece).sort((p, q) => p.x - q.x);
      tiles.forEach((p, i) => is.tasks.after(0.3 + i * 0.2, () => { is.sound.play('chime', { gain: 0.3, pitch: 1 + i * 0.1 }); is.tasks.tween(0.5, (k) => p.put(p.x, p.y, p.z, 0, 0, 1 + Math.sin(k * Math.PI) * 0.3)); }));
      is.tasks.after(0.8 + n * 0.2, () => {
        is.global.set(SLOT, name);
        wearPlate(is);
        const T = is.heroes.truck;
        T.cheer();
        is.fx.burst('star', T.pos.x, T.pos.y + 1.6, T.pos.z, { n: 14, color: [0xffe28a, 0xffffff], size: 0.22, out: 2.4, up: 2.6, fall: 0.25, life: 1.2 });
      });
    },
  }, { y: 1.4, size: 1.8, reach: 3.3, r: 0.4 });
  is.learn.jobs.push(job);
  return {
    icon: 'plate', by: f, at: is.folk.over(f),
    done: () => job.done,
    goal: (w, o) => job.goal(w, o, () => true),
    help: () => job.help(() => true),
    grant: thanks(is, f),
  };
}

/** Is there a plate already? Then the board comes less often. */
export const hasPlate = (is: Island): boolean => is.global.get<unknown>(SLOT, '') === is.learn.name('truck').replace(/[^\p{L}]/gu, '').slice(0, MOST);

/** Hang the plate on the back and the front of the truck, if it has been earned. */
export function wearPlate(is: Island): void {
  const name = is.global.get<unknown>(SLOT, ''), body = is.heroes.truck.rig.body;
  body.getObjectByName('plate')?.removeFromParent();
  if (typeof name !== 'string' || !name) return;
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = 256;
  c.height = 80;
  const paint = (): void => {
    g.fillStyle = '#ffc94d';
    g.fillRect(0, 0, 256, 80);
    g.fillStyle = '#fff8ea';
    g.fillRect(8, 8, 240, 64);
    g.fillStyle = '#4a4060';
    g.font = `700 ${Math.min(62, 330 / name.length)}px Andika, sans-serif`;
    g.textAlign = 'center';
    g.fillText(name, 128, 56);
    map.needsUpdate = true;
  };
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  paint();
  void document.fonts.load('700 60px Andika', 'a').then(paint).catch(() => {});
  const m = new Mesh(new BoxGeometry(1.1, 0.35, 0.06), new MeshStandardMaterial({ map, roughness: 0.6 }));
  m.name = 'plate';
  m.position.set(0, 0.62, -1.62);
  m.rotation.y = Math.PI;
  body.add(m);
}

/** The rainbow arch over the north road: whoever goes through comes out in a new coat. No button; it simply happens. */
import { fixed } from '../../render/bake.ts';
import type { Spot } from '../../isles/types.ts';
import type { Island } from '../../island.ts';
import type { Coat } from '../../world/paintable.ts';
import { BoxGeometry } from 'three';
import { Builder, shadeMesh } from '../../render/toy.ts';
import { PAL } from '../../render/palette.ts';
import type { Who } from '../../core/types.ts';
type Look = Record<string, Coat>;
/** `part@id` picks one part of one painted mesh. The last look of each list is the one they were born with. */
const LOOKS: Record<Who, (Look | null)[]> = {
  truck: [
    { 'cab@cab': { color: 0x7cc8ee, pattern: 'dots', color2: 0xffffff }, 'bed@bed': { color: 0xffd35c }, 'scoop@scoop': { color: 0xff9fc4 } },
    { 'cab@cab': { color: 0xff9fc4, pattern: 'stripes', color2: 0xfff6e4 }, 'bed@bed': { color: 0xb99aee }, 'scoop@scoop': { color: 0xffc94d } },
    { 'cab@cab': { color: 0x8fdc9c, pattern: 'stars', color2: 0xfff3b0 }, 'bed@bed': { color: 0x5fbdf0 }, 'scoop@scoop': { color: 0xffa652 } },
    { 'cab@cab': { color: 0xc3a8f5, pattern: 'waves', color2: 0xffd9ec }, 'bed@bed': { color: 0x8fdcb4 }, 'scoop@scoop': { color: 0xff8a7a } },
    { 'cab@cab': { color: 0xff8a7a, pattern: 'checks', color2: 0xffe3a8 }, 'bed@bed': { color: 0x7cc8ee }, 'scoop@scoop': { color: 0xffc94d } }, null],
  unicorn: [
    { 'coat@torso': { color: 0xffe9f4, pattern: 'dots', color2: 0xffa9d0 }, 'hoof@legs': { color: 0xff8dbd }, 'mane@head': { color: 0xff9fc4, pattern: 'stripes', color2: 0xffe0ee }, 'tail@tail': { color: 0xff9fc4, pattern: 'stripes', color2: 0xffe0ee } },
    { 'coat@torso': { color: 0xe8f7ff, pattern: 'stars', color2: 0x8fd2f5 }, 'hoof@legs': { color: 0x7cc8ee }, 'mane@head': { color: 0x7cc8ee, pattern: 'waves', color2: 0xd9f2ff }, 'tail@tail': { color: 0x7cc8ee, pattern: 'waves', color2: 0xd9f2ff } },
    { 'coat@torso': { color: 0xfff6d8, pattern: 'stripes', color2: 0xffe08a }, 'hoof@legs': { color: 0xffa652 }, 'mane@head': { color: 0xffc94d, pattern: 'stripes', color2: 0xff9f7a }, 'tail@tail': { color: 0xffc94d, pattern: 'stripes', color2: 0xff9f7a } },
    { 'coat@torso': { color: 0xf0e8ff, pattern: 'waves', color2: 0xcbb3fa }, 'hoof@legs': { color: 0x8fdcb4 }, 'mane@head': { color: 0xb99aee, pattern: 'dots', color2: 0xc9f5dc }, 'tail@tail': { color: 0xb99aee, pattern: 'dots', color2: 0xc9f5dc } }, null],
};
const RAIN = [0xff8f9e, 0xffb566, 0xffe07a, 0x8fdc9c, 0x7cc8ee, 0xb99aee], GAP = 2.05;
export function addArch(is: Island, at: Spot): { update(dt: number): void; state(): unknown } {
  const X = at.x, Z = at.z;
  const y = is.ground.height(X, Z), b = new Builder(), sh = new Builder();
  RAIN.forEach((c, i) => b.ring(GAP + 0.32 - i * 0.125, 0.085, c, { at: [0, 1.15, 0], scale: [1, 1, 1.9], seg: 13, arc: Math.PI }).add(new BoxGeometry(0.15, 1.25, 0.32), c, { at: [-(GAP + 0.32 - i * 0.125), 0.58, 0] }).add(new BoxGeometry(0.15, 1.25, 0.32), c, { at: [GAP + 0.32 - i * 0.125, 0.58, 0] }));
  for (const s of [-1, 1]) b.ball(0.5, 0xffffff, { at: [s * (GAP + 0.05), 0.2, 0], scale: [1, 0.8, 1.1], seg: 9 }).ball(0.36, 0xf3ecff, { at: [s * (GAP + 0.5), 0.16, 0.1], seg: 8 }).ball(0.34, 0xffffff, { at: [s * (GAP + 0.24), 0.14, 0.36], seg: 8 });
  sh.ring(GAP, 0.36, 0, { at: [0, 1.15, 0], seg: 12, arc: Math.PI }).box(0.7, 1.2, 0.4, 0.05, 0, { at: [GAP, 0.6, 0] }).box(0.7, 1.2, 0.4, 0.05, 0, { at: [-GAP, 0.6, 0] });
  const m = b.mesh(undefined, false); m.position.set(X, y - 0.02, Z); m.add(fixed(shadeMesh(sh))); is.scene.add(m);
  for (const s of [-1, 1]) is.ground.addCollider({ id: 'arch', x: X + s * (GAP + 0.12), z: Z, r: 0.42, onBump: () => { boing = 1; } });
  let boing = 0; const was: Record<Who, number> = { truck: 0, unicorn: 0 }, n = is.global.get<Record<Who, number>>('arch', { truck: 0, unicorn: 0 }); const turn: Record<Who, number> = { truck: Number(n?.truck) || 0, unicorn: Number(n?.unicorn) || 0 };
  const dress = (who: Who): void => {
    const h = is.heroes[who], look = LOOKS[who][turn[who]! % LOOKS[who].length]!, from = { x: h.pos.x + h.fx * 1.3, y: h.pos.y + 1, z: h.pos.z + h.fz * 1.3 }; turn[who] = (turn[who]! + 1) % LOOKS[who].length; is.global.set('arch', turn);
    if (look) for (const [k, c] of Object.entries(look)) { const [part, id] = k.split('@'), o = is.paint.get(`${who}:${id}`); if (o) is.paint.paint(o, c, null, part!, from); }
    else for (const s of h.rig.skins) { const o = is.paint.get(`${who}:${s.id}`); if (!o) continue; for (const k of Object.keys(o.coats)) delete o.coats[k]; o.run(from, 0.9); const all = is.global.record<unknown>('coats'); delete all[o.id]; is.global.set('coats', all); }
    boing = 1; h.jolt(-0.8, 0, 1.4); is.sound.play('sparkle', { x: X, z: Z }); is.fx.burst('star', h.pos.x, h.pos.y + 1.6, h.pos.z, { n: 14, color: RAIN, size: 0.18, out: 2.4, up: 3, fall: 0.35, life: 1 }); is.fx.burst('dot', X, y + 2.6, Z, { n: 10, color: RAIN, size: 0.22, out: 1.2, up: 0.2, fall: 0.2, life: 0.9, spread: 1.4 }); is.events.emit('dressed', { who, slot: 'coat', item: look ? 'arch' : null });
  };
  return {
    update(dt) {
      if (boing > 0) { boing = Math.max(0, boing - dt * 1.4); const k = Math.sin(boing * 19) * boing * 0.07; m.scale.set(1 + k, 1 - k, 1 + k); }
      for (let i = 0; i < 2; i++) { const who: Who = i ? 'unicorn' : 'truck', h = is.heroes[who], dx = h.pos.z - Z, side = Math.abs(dx) < 0.1 ? 0 : Math.sign(dx), at = Math.abs(h.pos.x - X) < GAP && Math.abs(dx) < 3 && !(h.carried && !h.mount); if (!at) { was[who] = 0; continue; } if (was[who] && side && side !== was[who]) dress(who); if (side) was[who] = side; }
    }, state: () => ({ ...turn }),
  };
}

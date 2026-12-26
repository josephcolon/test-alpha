/**
 * "Who is playing?" The three cards are windows: behind each one the game draws
 * the real heroes, alive, on a little hill of their own.
 */
import { Color, DirectionalLight, Group, HemisphereLight, Mesh, PerspectiveCamera, Scene, type WebGLRenderer } from 'three';
import { WHO, type Who } from '../core/types.ts';
import type { Character } from '../play/character.ts';
import { DYES, PAL } from '../render/palette.ts';
import { Builder, toyMat } from '../render/toy.ts';
interface Window3 { el: HTMLElement; cast: readonly Who[]; sky: Color }
export class Stage {
  private readonly scene = new Scene(); private readonly cam = new PerspectiveCamera(24, 1, 1, 60); private readonly spot = new Group(); private readonly windows: Window3[] = [];
  private t = 0; private turn = 0;
  private heroes!: Record<Who, Character>; private floor!: (h: Character) => number;
  private readonly sun: DirectionalLight; private readonly hemi: HemisphereLight;
  /** The heroes of the isle that is open now. `floor` tells how high a hero's ground is, so that hops show in the cards too. */
  show(heroes: Record<Who, Character>, floor: (h: Character) => number): void { this.heroes = heroes; this.floor = floor; }
  constructor(root: HTMLElement) {
    const s = (this.sun = new DirectionalLight(0xfff0d4, 2.8)); this.hemi = new HemisphereLight(0xcdebff, 0xf4dcb8, 1.32); s.position.set(-4, 9, 8); this.scene.add(s, s.target, this.hemi, this.spot);
    const b = new Builder(); b.ball(1, PAL.leaf, { at: [0, -0.52, 0], scale: [9, 0.5, 5], seg: 40, rings: 8 }).ball(1, 0x8ccf86, { at: [-6, -0.9, -5], scale: [7, 2.1, 2.4], seg: 24, rings: 8 }).ball(1, 0x7fc685, { at: [6.5, -1, -6], scale: [8, 2.6, 2.4], seg: 24, rings: 8 });
    [[-2.9, 1.2], [2.8, 1.3], [-3.3, -0.6], [3.3, -0.5], [-0.2, 1.9], [4.6, 0.8], [-4.7, 0.7]].forEach(([x, z], i) => { const y = 0.02 - (x! * x!) * 0.012; for (let k = 0; k < 5; k++) b.ball(0.11, DYES[i % DYES.length]!.hex, { at: [x! + Math.cos(k * 1.257) * 0.12, y + 0.16, z! + Math.sin(k * 1.257) * 0.12], scale: [1, 0.5, 1], seg: 6 }); b.ball(0.08, PAL.sun, { at: [x!, y + 0.2, z!], seg: 6 }); });
    this.scene.add(new Mesh(b.build().geometry, toyMat));
    const add = (sel: string, cast: Who[], sky: number): void => { const el = root.querySelector<HTMLElement>(sel); if (el) this.windows.push({ el, cast, sky: new Color(sky) }); }; add('.card.unicorn', ['unicorn'], 0xffcfe4); add('.card.both', ['unicorn', 'truck'], 0xbfe6fa); add('.card.truck', ['truck'], 0xffe08f);
  }
  /** Now and then one of them hops, so that the pictures ask to be touched. */
  update(dt: number, calm: boolean): void { this.t += dt; if (!calm && this.t > 2.6) { this.t = 0; this.turn ^= 1; this.heroes[WHO[this.turn]!].cheer(); } }
  /** Out of the big picture while they stand in the cards. */
  hide(on: boolean): void { for (let i = 0; i < 2; i++) { const o = this.heroes[WHO[i]!].rig.root; o.visible = !on; } }

  draw(r: WebGLRenderer, time: number, calm: boolean): void {
    const box = r.domElement.getBoundingClientRect(), T = this.heroes.truck.rig.root, U = this.heroes.unicorn.rig.root, back = T.parent; if (!back) return; this.hide(false);
    const ay = T.position.y - this.floor(this.heroes.truck), by = U.position.y - this.floor(this.heroes.unicorn), ax = T.position.x, az = T.position.z, bx = U.position.x, bz = U.position.z, a0 = T.position.y, b0 = U.position.y, ar = T.rotation.y, br = U.rotation.y;
    r.setScissorTest(true);
    for (let i = 0; i < this.windows.length; i++) {
      const w = this.windows[i]!, q = w.el.getBoundingClientRect(), e = w.el.clientLeft, x = q.left - box.left + e, h = q.height - e * 2, wd = q.width - e * 2, y = box.height - (q.top - box.top) - e - h, two = w.cast.length > 1, s = calm ? 0 : Math.sin(time * 0.9 + i) * 0.16; if (wd < 4 || h < 4) continue;
      for (let k = 0; k < w.cast.length; k++) { const o = w.cast[k] === 'truck' ? T : U, truck = o === T; this.spot.add(o); o.position.set(two ? (truck ? 1.55 : -1.75) : truck ? 0.25 : 0, truck ? ay : by, 0); o.rotation.y = (truck ? -0.52 : 0.32) + s; }
      this.cam.aspect = wd / h; this.cam.position.set(0, 3.0, two ? 11.6 : 10.4); this.cam.lookAt(0, 1.45, 0); this.cam.updateProjectionMatrix(); this.scene.background = w.sky; r.setViewport(x, y, wd, h); r.setScissor(x, y, wd, h); r.render(this.scene, this.cam);
      for (let k = 0; k < w.cast.length; k++) back.add(w.cast[k] === 'truck' ? T : U);
    }
    r.setScissorTest(false); r.setViewport(0, 0, box.width, box.height); T.position.set(ax, a0, az); U.position.set(bx, b0, bz); T.rotation.y = ar; U.rotation.y = br;
  }
}

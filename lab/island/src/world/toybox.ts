/** Loose toys that can be bumped, pushed and floated on every isle. */
import { SphereGeometry } from 'three';
import type { Props } from '../play/props.ts';
import { Builder } from '../render/toy.ts';

/** Beach ball, barrel, duck and wobbler: known on every isle, put out with props.spawn() or kit.loose(). */
export function defineProps(props: Props): void {
  const wedge = [0xff8a7a, 0xfff6e4, 0xffc94d, 0xfff6e4, 0x7cc8ee, 0xfff6e4], bb = new Builder();
  wedge.forEach((c, i) => bb.add(new SphereGeometry(0.62, 3, 10, (i / 6) * Math.PI * 2, Math.PI / 3), c)); bb.ball(0.13, 0xffffff, { at: [0, 0.56, 0], scale: [1, 0.6, 1], seg: 8 }).ball(0.13, 0xffffff, { at: [0, -0.56, 0], scale: [1, 0.6, 1], seg: 8 });
  props.define('beachball', bb.build(), { r: 0.62, shape: 'ball', mass: 0.8, bounce: 0.62, sink: 0.2 }, 8);
  const br = new Builder(); br.lathe([[0, -0.62], [0.4, -0.62], [0.47, -0.56], [0.54, 0], [0.47, 0.56], [0.4, 0.62], [0, 0.62]], 0xe3a873, { rot: [0, 0, Math.PI / 2], seg: 11 }); for (const x of [-0.36, 0.36]) br.tube(0.535, 0.535, 0.11, 0x9d93b8, { at: [x, 0, 0], rot: [0, 0, Math.PI / 2], seg: 16 }); br.ball(0.1, 0xfff6e4, { at: [0, 0.51, 0], scale: [1, 0.4, 1], seg: 8 });
  props.define('barrel', br.build(), { r: 0.54, shape: 'barrel', mass: 1.6, bounce: 0.25, sink: 0.45 }, 8);
  const d = new Builder(); d.ball(0.42, 0xffd95e, { at: [0, 0.02, 0], scale: [0.92, 0.78, 1.15], seg: 8 }).ball(0.29, 0xffd95e, { at: [0, 0.44, 0.24], seg: 8 }).ball(0.14, 0xff9d57, { at: [0, 0.39, 0.52], scale: [1.15, 0.5, 1], seg: 6 }).ball(0.2, 0xffcb3d, { at: [0.36, 0.08, -0.04], scale: [0.45, 0.7, 1.2], seg: 6 }).ball(0.2, 0xffcb3d, { at: [-0.36, 0.08, -0.04], scale: [0.45, 0.7, 1.2], seg: 6 }).ball(0.15, 0xffd95e, { at: [0, 0.16, -0.5], rot: [0.6, 0, 0], scale: [0.9, 0.7, 1.2], seg: 6 }).ball(0.07, 0x4a4060, { at: [-0.17, 0.5, 0.45], rot: [0, -0.6, 0], scale: [0.82, 1.08, 0.42], seg: 8, rings: 5 }).ball(0.022, 0xffffff, { at: [-0.150, 0.528, 0.478], seg: 5, rings: 3 }).ball(0.07, 0x4a4060, { at: [0.17, 0.5, 0.45], rot: [0, 0.6, 0], scale: [0.82, 1.08, 0.42], seg: 8, rings: 5 }).ball(0.022, 0xffffff, { at: [0.190, 0.528, 0.478], seg: 5, rings: 3 });
  props.define('duck', d.build(), { r: 0.42, shape: 'float', mass: 0.7, bounce: 0.3, sink: 0.42 }, 10);
  const w = new Builder(); w.ball(0.44, 0xfff6e4, { at: [0, -0.1, 0], scale: [1, 0.86, 1], seg: 9 }).lathe([[0.42, 0], [0.36, 0.28], [0.24, 0.56], [0.13, 0.78], [0, 0.84]], 0xffffff, { at: [0, 0.02, 0], seg: 10 }).lathe([[0.36, 0.23], [0.43, 0.3], [0.36, 0.37]], 0xfff6e4, { seg: 10 }).ball(0.075, 0x4a4060, { at: [-0.13, 0.46, 0.27], rot: [0, 0, 0], scale: [0.82, 1.08, 0.42], seg: 7, rings: 4 }).ball(0.024, 0xffffff, { at: [-0.109, 0.490, 0.300], seg: 5, rings: 3 }).ball(0.075, 0x4a4060, { at: [0.13, 0.46, 0.27], rot: [0, 0, 0], scale: [0.82, 1.08, 0.42], seg: 7, rings: 4 }).ball(0.024, 0xffffff, { at: [0.151, 0.490, 0.300], seg: 5, rings: 3 });
  props.define('wobbler', w.build(), { r: 0.44, shape: 'wobble', mass: 1.2, bounce: 0.2, sink: 0.5 }, 12);
}

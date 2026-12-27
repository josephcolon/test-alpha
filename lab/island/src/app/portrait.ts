/** A picture of a hero for the buttons, drawn by the game itself, with today's hat and colours. */
import { DirectionalLight, Group, HemisphereLight, PerspectiveCamera, Scene, type WebGLRenderer } from 'three';
import type { Rig } from '../play/models.ts';

const SIZE = 256;

export function blankFace(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  return c;
}

/** Leaves the renderer at another size: call the app's own resize afterwards. */
export function portrait(renderer: WebGLRenderer, rig: Rig, turn: number, out: HTMLCanvasElement): void {
  const scene = new Scene(), group = new Group(), cam = new PerspectiveCamera(24, 1, 1, 50), root = rig.root, home = root.parent;
  const sun = new DirectionalLight(0xfff0d4, 2.8), hemi = new HemisphereLight(0xcdebff, 0xf4dcb8, 1.32);
  sun.position.set(-4, 8, 8);
  scene.add(group, sun, sun.target, hemi);
  const p = root.position.clone(), yaw = root.rotation.y, seen = root.visible;
  group.add(root);
  // Also while it is inside a house.
  root.visible = true;
  root.position.set(0, 0, 0);
  root.rotation.y = turn;
  cam.position.set(0, 3.1, 8.4);
  cam.lookAt(0, 1.18, 0);
  renderer.setPixelRatio(1);
  renderer.setSize(SIZE, SIZE, false);
  renderer.setClearColor(0x000000, 0);
  const x = out.getContext('2d', { willReadFrequently: true })!;
  renderer.render(scene, cam);
  x.clearRect(0, 0, SIZE, SIZE);
  x.drawImage(renderer.domElement, 0, 0, SIZE, SIZE);
  // The canvas is opaque: clear what is still black.
  const px = x.getImageData(0, 0, SIZE, SIZE);
  for (let i = 0; i < px.data.length; i += 4) if (px.data[i]! + px.data[i + 1]! + px.data[i + 2]! < 12) px.data[i + 3] = 0;
  x.putImageData(px, 0, 0);
  root.position.copy(p);
  root.rotation.y = yaw;
  root.visible = seen;
  home?.add(root);
}

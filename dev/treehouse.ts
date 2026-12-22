/**
 * Contact sheet of the treehouse (development only): every piece in both
 * shapes, the build growing piece by piece, and the evening lights.
 * Open /road-home/dev/treehouse.html while a dev server is running.
 */
import { treehouseLightsSvg, treehouseSvg, treePartSvg } from '../src/art';
import { fabric, piece } from '../src/core/creations';
import { makeRng } from '../src/core/rng';
import { TREE_PARTS, TREE_PLACES, treehouseOf } from '../src/core/treehouse';
import { sampleTree } from './sample-tree';

const main = document.getElementById('all') as HTMLElement;
const cell = (w: number, h: number, html: string, bg = '#d9eefa'): void => {
  const d = document.createElement('div');
  d.style.cssText = `position:relative;width:${w}px;height:${h}px;background:${bg};border-radius:12px`;
  d.innerHTML = html.replace(/<svg /g, `<svg style="position:absolute;inset:0;width:${w}px;height:${h}px" `);
  main.append(d);
};
const rng = makeRng(Number(new URLSearchParams(location.search).get('seed')) || 3);

for (const k of [0, 1] as const) {
  const t = treehouseOf(sampleTree(rng, TREE_PLACES.length, () => k));
  cell(400, 500, treehouseSvg(t));
  cell(400, 500, treehouseSvg(t, { evening: 0.2 }) + treehouseLightsSvg(t), '#9c7fcb');
}
const grown = sampleTree(rng);
for (let i = 0; i <= grown.length; i += 1) cell(200, 250, treehouseSvg(treehouseOf(grown.slice(0, i))));
for (const p of TREE_PLACES) for (const s of TREE_PARTS[p].styles) cell(96, 96, treePartSvg(p, piece(s, fabric('brown'))), '#fffaf0');

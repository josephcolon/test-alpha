/**
 * Pictures, letters and numerals as one texture for a handful of things. A sheet has 16 squares; each
 * is painted with the 2d canvas in Andika, the letters children learn, or from an icon. Everything
 * that is on one sheet can be drawn in one call (pieces.ts).
 */
import { CanvasTexture, LinearMipmapLinearFilter, SRGBColorSpace } from 'three';
import { icon } from '../ui/icons.ts';
import { SHAPE_PATH, dotAt, hexOf } from './pictures.ts';

export const SIDE = 4;
const CELL = 128, INK = '#4a4060', PAPER = '#fff8ea';

export type Label =
  | { kind: 'plain'; back?: string }
  /** An icon by name, on paper or on a colour. */
  | { kind: 'icon'; icon: string; back?: string }
  /** Letters or a short word, lowercase. */
  | { kind: 'text'; text: string; back?: string }
  /** A letter and a picture that begins with it. */
  | { kind: 'sound'; letter: string; icon: string; back?: string }
  /** A numeral over its dots; the first `full` dots are coloured, the others still open. `split` colours the dots of a second load differently. */
  | { kind: 'number'; n: number; full: number; split?: number; back?: string }
  | { kind: 'shape'; shape: string; color: number; /** A hole: darker than what is round it. */ hole?: boolean; back?: string };

export class Labels {
  readonly texture: CanvasTexture;
  private readonly canvas = document.createElement('canvas');
  private readonly g: CanvasRenderingContext2D;
  private readonly cells: (Label | null)[] = new Array<Label | null>(SIDE * SIDE).fill(null);
  private gone = false;

  constructor() {
    this.canvas.width = this.canvas.height = CELL * SIDE;
    this.g = this.canvas.getContext('2d')!;
    this.texture = new CanvasTexture(this.canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.minFilter = LinearMipmapLinearFilter;
    this.texture.anisotropy = 4;
    // The letters may still be on their way into the page: then paint once more.
    void document.fonts.load('700 80px Andika', 'a1').then(() => { if (!this.gone) this.cells.forEach((l, i) => { if (l) this.set(i, l); }); }).catch(() => {});
  }

  /** Paint one square. */
  set(i: number, l: Label): void {
    this.cells[i] = l;
    const { g } = this, x = (i % SIDE) * CELL, y = Math.floor(i / SIDE) * CELL;
    g.save();
    g.beginPath();
    g.rect(x, y, CELL, CELL);
    g.clip();
    g.fillStyle = l.back ?? PAPER;
    g.fillRect(x, y, CELL, CELL);
    g.translate(x, y);
    if (l.kind === 'icon') this.icon(i, l, icon(l.icon), 16, 16, 96);
    else if (l.kind === 'text') this.text(l.text, 64, 66, l.text.length > 1 ? Math.min(92, 176 / l.text.length) : 104);
    else if (l.kind === 'sound') {
      this.text(l.letter, 36, 60, 76);
      this.icon(i, l, icon(l.icon), 58, 48, 66);
    } else if (l.kind === 'number') this.number(l);
    else if (l.kind === 'shape') {
      const fill = l.hole ? '#5d5278' : hexOf(l.color);
      this.icon(i, l, `<svg viewBox="0 0 64 64"><g fill="${fill}">${SHAPE_PATH[l.shape]}</g></svg>`, 14, 14, 100);
    }
    g.restore();
    this.texture.needsUpdate = true;
  }

  private text(text: string, x: number, y: number, size: number): void {
    const { g } = this;
    g.fillStyle = INK;
    g.font = `700 ${size}px Andika, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    // Set by the height of a small letter, so that a, m and p stand on the same line.
    g.fillText(text, x, y + size * 0.26);
  }

  private number(l: Extract<Label, { kind: 'number' }>): void {
    const { g } = this, r = l.n > 5 ? 8 : 10, k = l.n > 5 ? 23 : 25;
    this.text(String(l.n), 64, 38, 74);
    for (let i = 0; i < l.n; i++) {
      const [dx, dy] = dotAt(i, l.n);
      g.beginPath();
      g.arc(64 + dx * k, 101 + dy * 15, r, 0, Math.PI * 2);
      g.fillStyle = i < l.full ? (l.split !== undefined && i >= l.split ? '#58b4f2' : '#ff8a6a') : '#d3c4de';
      g.fill();
    }
  }

  /** An svg becomes a picture a moment later. */
  private icon(cell: number, l: Label, svg: string, x: number, y: number, size: number): void {
    const img = new Image(), text = svg.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${size * 2}" height="${size * 2}" `);
    img.onload = () => {
      if (this.gone || this.cells[cell] !== l) return;
      this.g.drawImage(img, (cell % SIDE) * CELL + x, Math.floor(cell / SIDE) * CELL + y, size, size);
      this.texture.needsUpdate = true;
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(text);
  }

  dispose(): void {
    this.gone = true;
    this.texture.dispose();
  }
}

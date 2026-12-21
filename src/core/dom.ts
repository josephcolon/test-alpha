/**
 * Tiny DOM helpers. Layout uses "design units": the play field is 694 x 390
 * units and 1rem = 10 units (see stage.ts), so U(96) === "9.6rem".
 */

/** Design units -> CSS length. */
export const U = (n: number): string => `${Math.round(n * 100) / 1000}rem`;

type Attrs = Record<string, string | number | boolean | null | undefined>;

/** Create an HTML element. `class`, `data-*`, `aria-*` and `style` (string) are plain attributes. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  children: Array<Node | string | null | undefined> = [],
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    node.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) {
    if (c === null || c === undefined) continue;
    node.append(c);
  }
  return node;
}

/** Parse one root element from trusted markup (our own SVG / HTML strings). */
export function fromHtml<T extends Element = HTMLElement>(markup: string): T {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  return t.content.firstElementChild as T;
}

/**
 * A positioned sprite: an absolutely positioned div at the field origin that
 * holds SVG markup and is moved with a transform (GPU friendly).
 * (x, y) is where the sprite's anchor sits, in design units.
 */
export function sprite(markup: string, w: number, h: number, anchorX = 0.5, anchorY = 1): HTMLDivElement {
  const d = el('div', { class: 'sprite' });
  d.style.width = U(w);
  d.style.height = U(h);
  d.style.marginLeft = U(-w * anchorX);
  d.style.marginTop = U(-h * anchorY);
  // Scale and flip about the anchor, so a scaled sprite stays on its spot.
  d.style.transformOrigin = `${anchorX * 100}% ${anchorY * 100}%`;
  d.innerHTML = markup;
  return d;
}

/** Transform string that places a sprite at design coordinates. */
export const at = (x: number, y: number, scale = 1, flip = false): string =>
  `translate(${U(x)}, ${U(y)}) scale(${flip ? -scale : scale}, ${scale})`;

/** Place a sprite immediately (no animation). */
export function place(node: HTMLElement, x: number, y: number, scale = 1, flip = false): void {
  node.style.transform = at(x, y, scale, flip);
}

/** Escape text for safe insertion into markup. */
export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
}

let uidCounter = 0;
/** Unique id for SVG gradients / clip paths (ids must be unique per document). */
export const uid = (prefix = 'rh'): string => `${prefix}${(uidCounter++).toString(36)}`;
